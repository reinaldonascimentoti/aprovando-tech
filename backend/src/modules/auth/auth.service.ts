import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { SupabaseService } from '../../services/supabase.service';

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  fullName: string;
  photoURL?: string;
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private firebaseCertsCache: { certs: Record<string, string>; expiresAt: number } | null = null;

  constructor(private readonly supabaseService: SupabaseService) {}

  async login(email: string, pass: string) {
    const client = this.supabaseService.getClient();
    if (!client) {
      throw new UnauthorizedException('Supabase não está configurado no servidor.');
    }

    const { data, error } = await client.auth.signInWithPassword({
      email,
      password: pass,
    });

    if (error || !data.user) {
      throw new UnauthorizedException(error?.message || 'Credenciais inválidas.');
    }

    // Busca perfil do usuário
    const adminClient = this.supabaseService.getAdminClient();
    const { data: profile } = adminClient
      ? await adminClient
          .from('profiles')
          .select('full_name, role')
          .eq('id', data.user.id)
          .single()
      : { data: null };

    return {
      token: data.session?.access_token,
      refresh_token: data.session?.refresh_token,
      user: {
        id: data.user.id,
        email: data.user.email,
        full_name: profile?.full_name ?? data.user.email?.split('@')[0],
        role: profile?.role ?? 'user',
      },
    };
  }

  async signup(email: string, pass: string, fullName: string, role = 'user') {
    const client = this.supabaseService.getClient();
    if (!client) {
      throw new UnauthorizedException('Supabase não está configurado no servidor.');
    }

    const { data, error } = await client.auth.signUp({
      email,
      password: pass,
      options: {
        data: { full_name: fullName || email.split('@')[0] },
      },
    });

    if (error || !data.user) {
      throw new UnauthorizedException(error?.message || 'Erro ao criar conta.');
    }

    // Define role via admin se diferente de 'user'
    if (role === 'admin') {
      const adminClient = this.supabaseService.getAdminClient();
      if (adminClient) {
        await adminClient.auth.admin.updateUserById(data.user.id, {
          app_metadata: { role: 'admin' },
        });
        await adminClient
          .from('profiles')
          .update({ role: 'admin' })
          .eq('id', data.user.id);
      }
    }

    return {
      token: data.session?.access_token ?? null,
      user: {
        id: data.user.id,
        email: data.user.email,
        full_name: fullName || email.split('@')[0],
        role,
      },
      message: data.session
        ? 'Conta criada com sucesso.'
        : 'Conta criada. Verifique seu e-mail para confirmar o cadastro.',
    };
  }

  /**
   * Busca e faz cache dos certificados públicos X.509 do Firebase Auth.
   */
  private async getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
    const now = Date.now();
    if (!forceRefresh && this.firebaseCertsCache && this.firebaseCertsCache.expiresAt > now) {
      return this.firebaseCertsCache.certs;
    }

    const res = await fetch(FIREBASE_CERTS_URL);
    if (!res.ok) {
      throw new UnauthorizedException('Falha ao obter chaves públicas do Firebase.');
    }

    const certs = (await res.json()) as Record<string, string>;
    const cacheControl = res.headers.get('cache-control') || '';
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
    const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

    this.firebaseCertsCache = {
      certs,
      expiresAt: now + maxAgeSec * 1000,
    };

    return certs;
  }

  /**
   * Valida criptograficamente um Firebase ID Token (RS256) conforme especificação oficial.
   */
  private async verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser> {
    if (!idToken || typeof idToken !== 'string') {
      throw new UnauthorizedException('Token Firebase não informado.');
    }

    const parts = idToken.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Token Firebase com formato inválido.');
    }

    const [headerB64, payloadB64, signatureB64] = parts;

    let header: any;
    let payload: any;
    try {
      header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
      payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    } catch {
      throw new UnauthorizedException('Não foi possível decodificar o token Firebase.');
    }

    if (header?.alg !== 'RS256' || typeof header?.kid !== 'string' || !header.kid) {
      throw new UnauthorizedException('Cabeçalho do token Firebase inválido.');
    }

    let certs = await this.getFirebasePublicCerts(false);
    let cert = certs[header.kid];
    if (!cert) {
      certs = await this.getFirebasePublicCerts(true);
      cert = certs[header.kid];
    }
    if (!cert) {
      throw new UnauthorizedException('Chave pública do token Firebase não encontrada.');
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();

    const isValidSig = verifier.verify(cert, Buffer.from(signatureB64, 'base64url'));
    if (!isValidSig) {
      throw new UnauthorizedException('Assinatura do token Firebase inválida.');
    }

    const projectId = process.env.FIREBASE_PROJECT_ID || 'aprovandotech';
    const expectedIssuer = `https://securetoken.google.com/${projectId}`;
    const nowSec = Math.floor(Date.now() / 1000);

    if (payload.aud !== projectId) {
      throw new UnauthorizedException('Audience do token Firebase inválida.');
    }
    if (payload.iss !== expectedIssuer) {
      throw new UnauthorizedException('Issuer do token Firebase inválido.');
    }
    if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
      throw new UnauthorizedException('Subject do token Firebase inválido.');
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      throw new UnauthorizedException('Token Firebase expirado.');
    }
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
      throw new UnauthorizedException('Data de emissão do token Firebase inválida.');
    }
    if (!payload.email || typeof payload.email !== 'string') {
      throw new UnauthorizedException('A conta Google não possui e-mail associado.');
    }
    if (payload.email_verified !== true) {
      throw new UnauthorizedException('O e-mail da conta Google precisa estar verificado.');
    }

    const email = payload.email.trim().toLowerCase();
    return {
      uid: payload.sub,
      email,
      fullName: (typeof payload.name === 'string' && payload.name.trim())
        ? payload.name.trim()
        : email.split('@')[0],
      photoURL: typeof payload.picture === 'string' ? payload.picture : undefined,
    };
  }

  /**
   * Valida o Firebase ID Token e sincroniza/emite sessão Supabase real para o usuário.
   */
  async loginWithFirebase(idToken: string) {
    const adminClient = this.supabaseService.getAdminClient();
    if (!adminClient) {
      throw new UnauthorizedException('Supabase não está configurado no servidor.');
    }

    const fbUser = await this.verifyFirebaseIdToken(idToken);

    // 1. Verifica se já existe profile para este e-mail; caso contrário garante criação no Supabase Auth
    const { data: existingProfile } = await adminClient
      .from('profiles')
      .select('id, full_name, role')
      .eq('email', fbUser.email)
      .maybeSingle();

    if (!existingProfile) {
      const { error: createErr } = await adminClient.auth.admin.createUser({
        email: fbUser.email,
        email_confirm: true,
        user_metadata: {
          full_name: fbUser.fullName,
          avatar_url: fbUser.photoURL,
          firebase_uid: fbUser.uid,
        },
      });

      // Ignora erro caso o usuário já exista em auth.users (ex.: cadastrado antes sem profile)
      if (createErr && !/already|exists|registered/i.test(createErr.message || '')) {
        this.logger.error(`Erro ao criar usuário Supabase para login Firebase: ${createErr.message}`);
        throw new UnauthorizedException('Não foi possível sincronizar a conta com o Supabase.');
      }
    }

    // 2. Gera link mágico server-side para obter token_hash de uso único e autenticar no client Supabase
    const { data: linkData, error: linkErr } = await adminClient.auth.admin.generateLink({
      type: 'magiclink',
      email: fbUser.email,
    });

    if (linkErr || !linkData?.user || !linkData?.properties?.hashed_token) {
      this.logger.error(`Erro ao gerar sessão Supabase (generateLink): ${linkErr?.message}`);
      throw new UnauthorizedException('Não foi possível iniciar a sessão no Supabase.');
    }

    const supaUser = linkData.user;

    // 3. Garante que o e-mail do usuário esteja confirmado e metadados sociais atualizados (sem alterar role)
    if (!supaUser.email_confirmed_at || !supaUser.user_metadata?.firebase_uid) {
      await adminClient.auth.admin.updateUserById(supaUser.id, {
        email_confirm: true,
        user_metadata: {
          ...supaUser.user_metadata,
          full_name: supaUser.user_metadata?.full_name || fbUser.fullName,
          avatar_url: fbUser.photoURL || supaUser.user_metadata?.avatar_url,
          firebase_uid: fbUser.uid,
        },
      });
    }

    // 4. Carrega perfil oficial do banco (preservando role de admin se existente)
    let { data: profile } = await adminClient
      .from('profiles')
      .select('full_name, role')
      .eq('id', supaUser.id)
      .maybeSingle();

    if (!profile) {
      const { data: inserted } = await adminClient
        .from('profiles')
        .upsert(
          {
            id: supaUser.id,
            email: supaUser.email ?? fbUser.email,
            full_name: fbUser.fullName,
            role: 'user',
          },
          { onConflict: 'id' },
        )
        .select('full_name, role')
        .single();
      profile = inserted;
    }

    const role = (profile?.role || supaUser.app_metadata?.role || 'user') as 'admin' | 'user';

    return {
      token_hash: linkData.properties.hashed_token,
      verification_type: linkData.properties.verification_type || 'magiclink',
      user: {
        id: supaUser.id,
        email: supaUser.email ?? fbUser.email,
        full_name: profile?.full_name || fbUser.fullName,
        role,
        photoURL: fbUser.photoURL || supaUser.user_metadata?.avatar_url,
      },
    };
  }
}

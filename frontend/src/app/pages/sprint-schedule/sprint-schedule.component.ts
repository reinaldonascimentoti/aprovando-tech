import { Component, OnInit, OnDestroy, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { AuthService, UserProfile } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { SupabaseService } from '../../services/supabase.service';
import { PomodoroStateService } from '../../services/pomodoro-state.service';
import { getBancaLogo, getBancaInfo, BancaInfo } from '../../utils/banca.utils';

@Component({
  selector: 'app-sprint-schedule',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="min-h-screen bg-[var(--background)] text-[var(--on-surface)] transition-colors duration-300 p-4 md:p-8 max-w-7xl mx-auto">
      <!-- Back Navigation Header -->
      <div class="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div class="flex items-center gap-3">
          <button (click)="goBack()" class="btn-neo px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
            <span class="material-symbols-outlined !text-[18px]">arrow_back</span>
            <span>Voltar ao Painel</span>
          </button>
          <button (click)="themeService.toggle()" class="btn-neo px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 text-[var(--on-surface)] transition-all cursor-pointer" [title]="themeService.isDark() ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'">
            <span class="material-symbols-outlined !text-[16px] text-[var(--primary)]">{{ themeService.isDark() ? 'light_mode' : 'dark_mode' }}</span>
            <span>{{ themeService.isDark() ? 'Claro' : 'Escuro' }}</span>
          </button>
        </div>
        <span class="bg-[var(--primary-container)]/20 text-[var(--primary)] border border-[var(--primary)]/30 text-xs font-extrabold px-3 py-1 rounded-full">
          Cronograma Semanal Inteligente
        </span>
      </div>

      <!-- Main Header Card -->
      <div class="neo-raised rounded-3xl p-6 md:p-8 mb-8 space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="flex-1 min-w-0">
            <h1 class="text-2xl md:text-3xl font-black text-[var(--on-surface)] mb-2">
              Cronograma de Estudos - {{ edital?.title || 'Edital Concurso' }}
            </h1>
            <!-- Concurso Info Badges -->
            <div class="flex flex-wrap gap-2 mb-2" *ngIf="concursoInfo">
              <span *ngIf="concursoInfo.concurso" class="inline-flex items-center gap-1 bg-[var(--primary-container)]/20 text-[var(--primary)] border border-[var(--primary)]/30 text-[11px] font-extrabold px-3 py-1 rounded-full">
                <span class="material-symbols-outlined !text-[13px]">emoji_events</span>
                {{ concursoInfo.concurso }}
              </span>
              <span *ngIf="concursoInfo.cargo" class="inline-flex items-center gap-1 bg-[var(--secondary-container)]/20 text-[var(--secondary)] border border-[var(--secondary)]/30 text-[11px] font-extrabold px-3 py-1 rounded-full">
                <span class="material-symbols-outlined !text-[13px]">badge</span>
                {{ concursoInfo.cargo }}
              </span>
              <span *ngIf="concursoInfo.data_prova" class="inline-flex items-center gap-1 bg-[var(--tertiary-container)]/20 text-[var(--tertiary)] border border-[var(--tertiary)]/30 text-[11px] font-extrabold px-3 py-1 rounded-full">
                <span class="material-symbols-outlined !text-[13px]">event</span>
                Prova: {{ concursoInfo.data_prova }}
              </span>
              <span *ngIf="concursoInfo.banca" class="inline-flex items-center gap-1.5 bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[11px] font-extrabold px-3 py-1 rounded-full shadow-xs">
                <span *ngIf="getBanca(concursoInfo.banca)" class="h-4 w-7 flex items-center justify-center bg-white rounded px-0.5 shadow-xs">
                  <img [src]="getBanca(concursoInfo.banca)?.logo" [alt]="concursoInfo.banca" class="max-h-full max-w-full object-contain" />
                </span>
                <span *ngIf="!getBanca(concursoInfo.banca)" class="material-symbols-outlined !text-[13px]">shield</span>
                {{ concursoInfo.banca }}
              </span>
            </div>
            <p class="text-xs text-[var(--on-surface-variant)]">
              Organizado por subtópico com proporção 30% Teoria / 50% Exercícios / 20% Revisão. Marque os itens concluídos.
            </p>
          </div>

          <div class="neo-pressed p-4 rounded-2xl flex items-center gap-4 shrink-0">
            <div class="w-12 h-12 rounded-xl neo-raised flex items-center justify-center text-[var(--primary)] font-bold">
              <span class="material-symbols-outlined !text-[28px]">speed</span>
            </div>
            <div>
              <p class="text-xs font-bold text-[var(--on-surface-variant)]">Progresso Geral</p>
              <h3 class="text-xl font-extrabold text-[var(--primary)]">{{ overallProgress }}% Concluído</h3>
            </div>
          </div>
        </div>

        <!-- Overall Progress Bar -->
        <div class="w-full h-3 neo-pressed rounded-full overflow-hidden p-0.5">
          <div class="h-full bg-gradient-to-r from-[var(--primary)] via-[var(--secondary)] to-[#8455ef] rounded-full transition-all duration-500" [style.width.%]="overallProgress"></div>
        </div>

        <!-- Proportion Legend -->
        <div class="flex flex-wrap gap-4 pt-2">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-sm bg-[#3b82f6]"></div>
            <span class="text-[11px] font-bold text-[var(--on-surface-variant)]">Teoria (30%)</span>
          </div>
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-sm bg-[#8b5cf6]"></div>
            <span class="text-[11px] font-bold text-[var(--on-surface-variant)]">Exercícios (50%)</span>
          </div>
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-sm bg-[#22c55e]"></div>
            <span class="text-[11px] font-bold text-[var(--on-surface-variant)]">Revisão (20%)</span>
          </div>
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-sm bg-[#f59e0b]"></div>
            <span class="text-[11px] font-bold text-[var(--on-surface-variant)]">Revisão Espaçada</span>
          </div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════════ -->
      <!-- BANCO DE HORAS DE ESTUDO                                  -->
      <!-- ═══════════════════════════════════════════════════════════ -->
      <div class="neo-raised rounded-3xl p-5 md:p-6 mb-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 class="text-sm font-extrabold text-[var(--on-surface)] flex items-center gap-2">
            <span class="material-symbols-outlined !text-[18px] text-[var(--primary)]">schedule</span>
            Horas de Estudo — {{ edital?.title | slice:0:30 }}{{ (edital?.title?.length || 0) > 30 ? '…' : '' }}
          </h2>
          <button (click)="openPomodoro()" class="btn-mesh px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0">
            <span class="text-base">🍅</span>
            Iniciar Pomodoro
          </button>
        </div>

        <div class="grid grid-cols-3 gap-3 mb-4">
          <div class="neo-pressed rounded-2xl p-3 text-center">
            <div class="text-xl font-black text-[var(--primary)]">{{ formatHorasMin(studyMinTotal) }}</div>
            <div class="text-[10px] font-bold text-[var(--on-surface-variant)] mt-0.5">Total Estudado</div>
          </div>
          <div class="neo-pressed rounded-2xl p-3 text-center">
            <div class="text-xl font-black text-[var(--tertiary-container)]">{{ formatHorasMin(studyMinWeek) }}</div>
            <div class="text-[10px] font-bold text-[var(--on-surface-variant)] mt-0.5">Esta Semana</div>
          </div>
          <div class="neo-pressed rounded-2xl p-3 text-center">
            <div class="text-xl font-black text-[var(--secondary)]">{{ studySessions }}</div>
            <div class="text-[10px] font-bold text-[var(--on-surface-variant)] mt-0.5">Sessões</div>
          </div>
        </div>

        <!-- Weekly mini chart -->
        <div *ngIf="studyMinTotal > 0" class="flex items-end gap-1 h-10 mb-1">
          <div *ngFor="let day of studyWeeklyChart" class="flex-1 flex flex-col items-center gap-0.5">
            <div class="w-full rounded-t transition-all duration-500"
              [style.height.%]="day.heightPct"
              [style.min-height.px]="day.total > 0 ? 3 : 1"
              [style.background]="day.isToday ? '#3b82f6' : 'var(--surface-container-highest)'"
              [title]="day.label + ': ' + formatHorasMin(day.total)">
            </div>
            <span class="text-[8px] font-bold text-[var(--on-surface-variant)]" [class.text-[var(--primary)]]="day.isToday">{{ day.short }}</span>
          </div>
        </div>
        <div *ngIf="studyMinTotal === 0" class="text-center py-2">
          <p class="text-xs text-[var(--on-surface-variant)]">Nenhuma hora registrada para este edital ainda. Use o Pomodoro! 🍅</p>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════════ -->
      <!-- CRONOGRAMA POR SEMANAS (from cronograma_estudos)          -->
      <!-- ═══════════════════════════════════════════════════════════ -->
      <div *ngIf="semanas.length" class="space-y-6 mb-8">
        <div *ngFor="let semana of semanas; let si = index" class="neo-raised rounded-3xl p-6 md:p-8 space-y-5">
          
          <!-- Semana Header -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--outline-variant)]/40 pb-4">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-2xl neo-pressed flex items-center justify-center text-[var(--primary)] font-extrabold text-sm">
                S{{ semana.numero }}
              </div>
              <div>
                <h2 class="text-base font-bold text-[var(--on-surface)]">{{ semana.titulo }}</h2>
                <span class="text-[11px] text-[var(--on-surface-variant)]">{{ semana.blocos?.length || 0 }} blocos de estudo</span>
              </div>
            </div>

            <!-- Semana Proportion Bars -->
            <div class="flex items-center gap-3">
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] font-bold text-[var(--on-surface-variant)]">T/E/R:</span>
                <div class="w-24 h-2 rounded-full overflow-hidden flex bg-[var(--surface-container)]">
                  <div class="h-full bg-[#3b82f6]" [style.width.%]="getProportionForSemana(semana, 'teoria')"></div>
                  <div class="h-full bg-[#8b5cf6]" [style.width.%]="getProportionForSemana(semana, 'exercicios')"></div>
                  <div class="h-full bg-[#22c55e]" [style.width.%]="getProportionForSemana(semana, 'revisao')"></div>
                </div>
              </div>
              <span class="text-[11px] font-bold text-[var(--primary)]">{{ getSemanaProgress(si) }}%</span>
            </div>
          </div>

          <!-- Blocos de Estudo -->
          <div class="space-y-2.5">
            <div *ngFor="let bloco of semana.blocos; let bi = index" 
              (click)="toggleBloco(si, bi)"
              class="rounded-2xl p-4 flex items-center justify-between gap-4 cursor-pointer transition-all hover:scale-[1.001] border-l-4"
              [class.neo-pressed]="!isBlocoCompleted(si, bi)"
              [ngClass]="{
                'bg-emerald-500/15': isBlocoCompleted(si, bi),
                'border-[#3b82f6]': bloco.tipo_atividade === 'teoria',
                'border-[#8b5cf6]': bloco.tipo_atividade === 'exercicios',
                'border-[#22c55e]': bloco.tipo_atividade === 'revisao' && !bloco.semana_revisao_espacada,
                'border-[#f59e0b]': bloco.tipo_atividade === 'revisao' && bloco.semana_revisao_espacada
              }">

              <div class="flex items-center gap-3 flex-1 min-w-0">
                <!-- Checkbox -->
                <div class="w-5 h-5 rounded-md neo-raised flex items-center justify-center transition-colors shrink-0"
                     [class.bg-[#22c55e]]="isBlocoCompleted(si, bi)" [class.text-white]="isBlocoCompleted(si, bi)">
                  <span *ngIf="isBlocoCompleted(si, bi)" class="material-symbols-outlined !text-[14px]">check</span>
                </div>

                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-xs font-bold text-[var(--on-surface)] truncate" 
                          [class.line-through]="isBlocoCompleted(si, bi)" 
                          [class.opacity-60]="isBlocoCompleted(si, bi)">
                      {{ bloco.subtopico }}
                    </span>
                  </div>
                  <div class="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span class="text-[10px] text-[var(--on-surface-variant)]">{{ bloco.disciplina }}</span>
                    <span *ngIf="bloco.semana_revisao_espacada" 
                          class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      ↻ Revisão espaçada na S{{ bloco.semana_revisao_espacada }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-2 sm:gap-3 shrink-0 flex-wrap justify-end">
                <!-- Carga horária -->
                <span class="neo-pressed px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-[var(--on-surface)]">
                  {{ bloco.carga_horaria }}
                </span>

                <!-- Tipo badge -->
                <span class="text-[10px] font-extrabold px-2.5 py-1 rounded-full whitespace-nowrap"
                      [ngClass]="{
                        'bg-[var(--primary-container)]/20 text-[var(--primary)]': bloco.tipo_atividade === 'teoria',
                        'bg-[var(--secondary-container)]/20 text-[var(--secondary)]': bloco.tipo_atividade === 'exercicios',
                        'bg-[var(--tertiary-container)]/20 text-[var(--tertiary)]': bloco.tipo_atividade === 'revisao'
                      }">
                  {{ bloco.tipo_atividade === 'teoria' ? '📖 Teoria' : (bloco.tipo_atividade === 'exercicios' ? '✍️ Exercícios' : '🔄 Revisão') }}
                </span>

                <!-- Botão Pomodoro para este tópico -->
                <button
                  type="button"
                  (click)="openPomodoroForBloco(bloco, $event)"
                  class="btn-neo px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1 text-[var(--primary)] hover:scale-105 transition-all cursor-pointer shrink-0"
                  [title]="'Iniciar Pomodoro para: ' + bloco.subtopico">
                  <span class="text-xs leading-none">🍅</span>
                  <span class="hidden sm:inline">Pomodoro</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════════ -->
      <!-- SPRINTS (backward compatible — fallback view)             -->
      <!-- ═══════════════════════════════════════════════════════════ -->
      <div *ngIf="!semanas.length && sprints.length" class="space-y-8 mb-8">
        <div *ngFor="let sprint of sprints; let i = index" class="neo-raised rounded-3xl p-6 md:p-8 space-y-6">
          
          <!-- Sprint Header -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--outline-variant)]/40 pb-4">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-2xl neo-pressed flex items-center justify-center text-[var(--primary)] font-extrabold text-sm">
                S{{ i + 1 }}
              </div>
              <div>
                <h2 class="text-lg font-bold text-[var(--on-surface)]">{{ sprint.title }}</h2>
                <span class="text-xs text-[var(--on-surface-variant)]">Duração recomendada: <strong>{{ sprint.duration }}</strong></span>
              </div>
            </div>

            <div class="flex items-center gap-3">
              <span class="text-xs font-bold text-[var(--on-surface-variant)]">Progresso da Sprint:</span>
              <span class="text-sm font-extrabold text-[var(--primary)]">{{ sprint.progress }}%</span>
              <div class="w-24 h-2.5 neo-pressed rounded-full overflow-hidden p-0.5">
                <div class="h-full bg-[var(--primary)] rounded-full transition-all duration-300" [style.width.%]="sprint.progress"></div>
              </div>
            </div>
          </div>

          <!-- Sprint Topics Checkbox List -->
          <div class="space-y-3">
            <div *ngFor="let topic of sprint.topics" 
              (click)="toggleTopic(topic)"
              [ngClass]="{
                'bg-emerald-500/15 border-l-4 border-[#22c55e]': topic.completed,
                'neo-pressed': !topic.completed
              }"
              class="rounded-2xl p-4 flex items-center justify-between gap-4 cursor-pointer transition-all hover:scale-[1.002]">
              
              <div class="flex items-center gap-4">
                <!-- Neomorphic Checkbox Box -->
                <div class="w-6 h-6 rounded-lg neo-raised flex items-center justify-center transition-colors shrink-0"
                     [class.bg-[#22c55e]]="topic.completed" [class.text-white]="topic.completed">
                  <span *ngIf="topic.completed" class="material-symbols-outlined !text-[18px]">check</span>
                </div>

                <div>
                  <div class="flex items-center gap-2 flex-wrap mb-1">
                    <span class="text-xs font-bold text-[var(--on-surface)]" [class.line-through]="topic.completed" [class.opacity-60]="topic.completed">
                      {{ topic.name }}
                    </span>
                    <span *ngIf="topic.is_pareto" class="bg-[var(--primary-container)]/20 text-[var(--primary)] text-[10px] font-extrabold px-2 py-0.5 rounded">
                      Foco Pareto 80/20
                    </span>
                  </div>
                  <span class="text-xs text-[var(--on-surface-variant)]">Disciplina: <strong>{{ topic.subject }}</strong> • Peso: {{ topic.weight }}</span>
                </div>
              </div>

              <div class="flex items-center gap-2 flex-wrap justify-end">
                <span *ngIf="topic.usa_banco_questoes" class="inline-flex items-center gap-1 bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                  <span class="material-symbols-outlined !text-[12px]">quiz</span>
                  Banco de Questões
                </span>
                <span 
                  [ngClass]="{
                    'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400': topic.completed,
                    'bg-[var(--surface-container)] text-[var(--on-surface-variant)]': !topic.completed
                  }"
                  class="text-[11px] font-bold px-3 py-1 rounded-full whitespace-nowrap">
                  {{ topic.completed ? 'Concluído' : 'Pendente' }}
                </span>
                <button
                  type="button"
                  (click)="openPomodoroForTopic(topic, $event)"
                  class="btn-neo px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1 text-[var(--primary)] hover:scale-105 transition-all cursor-pointer shrink-0"
                  [title]="'Iniciar Pomodoro para: ' + topic.name">
                  <span class="text-xs leading-none">🍅</span>
                  <span class="hidden sm:inline">Pomodoro</span>
                </button>
              </div>

            </div>
          </div>

        </div>
      </div>

    </div>
  `
})
export class SprintScheduleComponent implements OnInit, OnDestroy {
  public themeService = inject(ThemeService);
  private supabaseService = inject(SupabaseService);
  private pomodoroService = inject(PomodoroStateService);
  private subs: Subscription[] = [];
  @Input() editalId = 'ed-1';
  edital: any = null;
  paretoData: any = null;
  sprints: any[] = [];
  semanas: any[] = [];
  user: UserProfile | null = null;
  completedBlocos = new Set<string>();
  private progressMap: Record<string, boolean> = {};
  private dirtyKeys = new Set<string>();

  // Study hours
  studyMinTotal = 0;
  studyMinWeek = 0;
  studySessions = 0;
  studyWeeklyChart: { label: string; short: string; total: number; heightPct: number; isToday: boolean }[] = [];

  constructor(
    private route: ActivatedRoute,
    private apiService: ApiService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit() {
    this.user = this.authService.getCurrentUser();
    const idFromRoute = this.route.snapshot.paramMap.get('id');
    if (idFromRoute) {
      this.editalId = idFromRoute;
    }

    this.subs.push(
      this.authService.currentUser$.subscribe(user => {
        if (user) {
          this.user = user;
        }
      })
    );

    this.loadLocalProgress();
    this.loadEditalSprints();
    this.loadRemoteProgress();
    this.loadStudyHours();
  }

  ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
    this.subs = [];
  }

  async loadStudyHours() {
    const [sessions, weekly] = await Promise.all([
      this.supabaseService.getStudySessions({ editalId: this.editalId }),
      this.supabaseService.getWeeklyStudyHours(),
    ]);
    this.studySessions = sessions.length;
    this.studyMinTotal = sessions.reduce((s, r) => s + r.duracao_min, 0);
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);
    this.studyMinWeek = sessions
      .filter(s => new Date(s.started_at) >= weekStart)
      .reduce((sum, s) => sum + s.duracao_min, 0);

    const todayStr = new Date().toISOString().slice(0, 10);
    const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const chart = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const found = weekly.find(w => w.day_date === dateStr);
      chart.push({
        label: d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }),
        short: dayNames[d.getDay()],
        total: found?.total_min || 0,
        heightPct: 0,
        isToday: dateStr === todayStr,
      });
    }
    const maxMin = Math.max(...chart.map(d => d.total), 1);
    chart.forEach(d => d.heightPct = Math.round((d.total / maxMin) * 100));
    this.studyWeeklyChart = chart;
  }

  formatHorasMin(totalMin: number): string {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h === 0) return `${m}min`;
    if (m === 0) return `${h}h`;
    return `${h}h${String(m).padStart(2, '0')}min`;
  }

  openPomodoro() {
    this.pomodoroService.setSelectedEditalId(this.editalId);
    this.router.navigate(['/pomodoro', this.editalId]);
  }

  openPomodoroForBloco(bloco: any, event: Event) {
    event.stopPropagation();
    const disciplina = bloco?.disciplina || '';
    const topico = bloco?.subtopico || '';
    this.pomodoroService.setSessionContext({
      editalId: this.editalId,
      disciplina,
      topico,
    });
    this.router.navigate(['/pomodoro', this.editalId], {
      queryParams: { disciplina, topico }
    });
  }

  openPomodoroForTopic(topic: any, event: Event) {
    event.stopPropagation();
    const disciplina = topic?.subject || '';
    const topico = topic?.name || '';
    this.pomodoroService.setSessionContext({
      editalId: this.editalId,
      disciplina,
      topico,
    });
    this.router.navigate(['/pomodoro', this.editalId], {
      queryParams: { disciplina, topico }
    });
  }

  private getLocalStorageKey(): string {
    const uid = this.user?.id || this.supabaseService.currentUser?.id || 'anon';
    return `cronograma_progress_${uid}_${this.editalId || 'default'}`;
  }

  private getBlocoProgressKey(semanaIndex: number, blocoIndex: number): string {
    return `cronograma::${semanaIndex}-${blocoIndex}`;
  }

  private loadLocalProgress() {
    try {
      const stored = localStorage.getItem(this.getLocalStorageKey());
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object') {
          this.progressMap = { ...parsed };
          this.applyProgressMap();
        }
      }
    } catch (e) {
      console.error('Erro ao carregar progresso local do cronograma:', e);
    }
  }

  private saveLocalProgress() {
    try {
      localStorage.setItem(this.getLocalStorageKey(), JSON.stringify(this.progressMap));
    } catch (e) {
      console.error('Erro ao salvar progresso local do cronograma:', e);
    }
  }

  private mergeRemoteProgress(remoteMap: Record<string, boolean>) {
    let changed = false;
    for (const [key, val] of Object.entries(remoteMap)) {
      if (this.dirtyKeys.has(key)) continue;
      if (this.progressMap[key] !== !!val) {
        this.progressMap[key] = !!val;
        changed = true;
      }
    }
    if (changed) {
      this.applyProgressMap();
      this.saveLocalProgress();
    }
  }

  private async loadRemoteProgress() {
    if (!this.editalId) return;
    try {
      const remoteMap = await this.supabaseService.getUserEditalChecklist(this.editalId);
      if (remoteMap && Object.keys(remoteMap).length > 0) {
        this.mergeRemoteProgress(remoteMap);
      }
    } catch (e) {
      console.error('Erro ao sincronizar progresso do cronograma no Supabase:', e);
    }
  }

  private applyProgressMap() {
    const nextCompleted = new Set<string>();
    for (const [key, completed] of Object.entries(this.progressMap)) {
      if (completed && key.startsWith('cronograma::')) {
        nextCompleted.add(key.slice('cronograma::'.length));
      }
    }
    this.completedBlocos = nextCompleted;

    if (this.sprints?.length) {
      for (const sprint of this.sprints) {
        if (!Array.isArray(sprint.topics)) continue;
        for (const topic of sprint.topics) {
          if (topic.id && this.progressMap[topic.id] !== undefined) {
            topic.completed = !!this.progressMap[topic.id];
          }
        }
        const total = sprint.topics.length;
        const done = sprint.topics.filter((t: any) => t.completed).length;
        sprint.progress = total > 0 ? Math.round((done / total) * 100) : 0;
      }
    }
  }

  loadEditalSprints() {
    const userId = this.user?.id || this.supabaseService.currentUser?.id;
    this.apiService.getEditalDetails(this.editalId, userId).subscribe(res => {
      const ed = res?.data || res;
      this.edital = ed;
      let pd = ed?.pareto_data || ed;
      if (typeof pd === 'string') {
        try { pd = JSON.parse(pd); } catch (e) {}
      }
      this.paretoData = pd;
      this.semanas = pd?.cronograma_estudos?.semanas || [];
      this.sprints = pd?.sprints || [];

      if (ed?.user_progress && typeof ed.user_progress === 'object') {
        this.mergeRemoteProgress(ed.user_progress);
      }
      this.applyProgressMap();
    });
  }

  get concursoInfo(): any {
    return this.paretoData?.concurso_info || null;
  }

  get usaBancoQuestoes(): boolean {
    return this.paretoData?.usa_banco_questoes || false;
  }

  get overallProgress(): number {
    if (this.semanas.length > 0) {
      let totalBlocos = 0;
      let completedCount = 0;
      for (let si = 0; si < this.semanas.length; si++) {
        for (let bi = 0; bi < (this.semanas[si].blocos?.length || 0); bi++) {
          totalBlocos++;
          if (this.isBlocoCompleted(si, bi)) completedCount++;
        }
      }
      return totalBlocos > 0 ? Math.round((completedCount / totalBlocos) * 100) : 0;
    }

    // Fallback to sprints
    if (!this.sprints || this.sprints.length === 0) return 0;
    let totalTopics = 0;
    let completedTopics = 0;
    for (const sprint of this.sprints) {
      for (const t of sprint.topics) {
        totalTopics++;
        if (t.completed) completedTopics++;
      }
    }
    return totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
  }

  getSemanaProgress(semanaIndex: number): number {
    const semana = this.semanas[semanaIndex];
    if (!semana?.blocos?.length) return 0;
    let completed = 0;
    for (let bi = 0; bi < semana.blocos.length; bi++) {
      if (this.isBlocoCompleted(semanaIndex, bi)) completed++;
    }
    return Math.round((completed / semana.blocos.length) * 100);
  }

  getProportionForSemana(semana: any, tipo: string): number {
    if (!semana?.blocos?.length) return 0;
    const total = semana.blocos.length;
    const count = semana.blocos.filter((b: any) => b.tipo_atividade === tipo).length;
    return Math.round((count / total) * 100);
  }

  async toggleBloco(semanaIndex: number, blocoIndex: number) {
    const key = `${semanaIndex}-${blocoIndex}`;
    const progressKey = this.getBlocoProgressKey(semanaIndex, blocoIndex);
    const isNowCompleted = !this.completedBlocos.has(key);

    if (isNowCompleted) {
      this.completedBlocos.add(key);
    } else {
      this.completedBlocos.delete(key);
    }

    this.dirtyKeys.add(progressKey);
    this.progressMap[progressKey] = isNowCompleted;
    this.saveLocalProgress();

    const saved = await this.supabaseService.saveUserTopicProgress(
      this.editalId,
      progressKey,
      isNowCompleted
    );

    if (!saved) {
      const userId = this.user?.id || this.supabaseService.currentUser?.id;
      if (userId) {
        this.apiService.toggleTopic(this.editalId, progressKey, userId, isNowCompleted).subscribe({
          error: (err) => console.error('Erro ao salvar bloco no backend:', err)
        });
      }
    }
  }

  isBlocoCompleted(semanaIndex: number, blocoIndex: number): boolean {
    return this.completedBlocos.has(`${semanaIndex}-${blocoIndex}`);
  }

  async toggleTopic(topic: any) {
    if (!topic?.id) return;
    const isNowCompleted = !topic.completed;
    topic.completed = isNowCompleted;
    this.dirtyKeys.add(topic.id);
    this.progressMap[topic.id] = isNowCompleted;
    this.applyProgressMap();
    this.saveLocalProgress();

    const saved = await this.supabaseService.saveUserTopicProgress(
      this.editalId,
      topic.id,
      isNowCompleted
    );

    const userId = this.user?.id || this.supabaseService.currentUser?.id;
    if (!saved && userId) {
      this.apiService.toggleTopic(this.editalId, topic.id, userId, isNowCompleted).subscribe({
        next: (res) => {
          if (res?.data?.user_progress) {
            this.progressMap = { ...this.progressMap, ...res.data.user_progress };
            this.applyProgressMap();
            this.saveLocalProgress();
          }
        },
        error: (err) => console.error('Erro ao salvar tópico no backend:', err)
      });
    }
  }

  goBack() {
    window.history.back();
  }

  getBanca(text: string | null | undefined): BancaInfo | null {
    return getBancaInfo(text);
  }
}

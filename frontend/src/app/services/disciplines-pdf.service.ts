import { Injectable } from '@angular/core';

export interface TacticalSubtopic {
  nome: string;
  custo_beneficio?: string;
  dificuldade?: string;
  justificativa?: string;
}

export interface TacticalTopic {
  nome: string;
  temperatura?: string;
  frequencia_historica?: string;
  camada_3_subtopicos?: TacticalSubtopic[];
}

export interface TacticalDiscipline {
  nome: string;
  isBasica: boolean;
  prioridade?: string;
  percentual_questoes?: number | string;
  percentual_tempo?: number | string;
  camada_2_topicos?: TacticalTopic[];
}

export interface DisciplinesPdfMetadata {
  concursoName: string;
  cargoName?: string;
  bancaName?: string;
  dataProva?: string | null;
  coveragePercentage?: number;
  highPrioritySubjects?: number;
  totalHotTopics?: number;
  activeFilterSummary?: string;
}

export type PdfOrientation = 'landscape' | 'portrait';

export interface DisciplinesPdfOptions {
  /** Orientação da página A4: 'landscape' (Horizontal 297×210 mm) ou 'portrait' (Vertical 210×297 mm) */
  orientation: PdfOrientation;
  /** 'progress' mostra os itens marcados atualmente; 'blank' gera checklist limpo para impressão */
  checklistMode: 'progress' | 'blank';
  /** Incluir tabela-resumo executiva por disciplina no início */
  includeSummary: boolean;
  /** Incluir justificativas/observações dos subtópicos quando existirem */
  includeJustifications: boolean;
  /** Incluir colunas extras de controle impresso (Teoria, Rev. 1, Rev. 2, Questões) */
  includeStudyColumns: boolean;
  /** Iniciar cada disciplina em uma nova página horizontal */
  pageBreakPerDiscipline: boolean;
  /** Filtro de status aplicado aos itens */
  statusFilter: 'todos' | 'pendentes' | 'concluidos';
  /** Ação final: baixar arquivo ou abrir pré-visualização em nova aba */
  outputAction: 'download' | 'preview';
}

export interface DisciplinesPdfInput {
  disciplines: TacticalDiscipline[];
  checkedItems: Record<string, boolean>;
  metadata: DisciplinesPdfMetadata;
  options: DisciplinesPdfOptions;
}

type RGB = [number, number, number];

interface RowMeta {
  kind: 'discipline' | 'subtopic';
  discName: string;
  isBasica?: boolean;
  prioridade?: string;
  percentualQuestoes?: number | string;
  percentualTempo?: number | string;
  discCompleted?: number;
  discTotal?: number;
  discPct?: number;
  topicUid?: string;
  topicName?: string;
  topicTemperatura?: string;
  topicFreq?: string;
  topicCompleted?: number;
  topicTotal?: number;
  topicPct?: number;
  isFirstInTopic?: boolean;
  isLastInTopic?: boolean;
  isTopicChecked?: boolean;
  subName?: string;
  justificativa?: string;
  custoBeneficio?: string;
  dificuldade?: string;
  isChecked?: boolean;
}

const COLORS = {
  primary: [67, 63, 229] as RGB,        // #433fe5
  primaryDark: [49, 46, 129] as RGB,    // #312e81
  primarySoft: [238, 242, 255] as RGB,  // #eef2ff
  secondary: [107, 56, 212] as RGB,     // #6b38d4
  secondarySoft: [245, 243, 255] as RGB,// #f5f3ff
  emerald: [5, 150, 105] as RGB,        // #059669
  emeraldSoft: [236, 253, 245] as RGB,  // #ecfdf5
  amber: [217, 119, 6] as RGB,          // #d97706
  amberSoft: [255, 251, 235] as RGB,    // #fffbeb
  crimson: [220, 38, 38] as RGB,        // #dc2626
  crimsonSoft: [254, 242, 242] as RGB,  // #fef2f2
  sky: [2, 132, 199] as RGB,            // #0284c7
  skySoft: [240, 249, 255] as RGB,      // #f0f9ff
  slate900: [15, 23, 42] as RGB,        // #0f172a
  slate800: [30, 41, 59] as RGB,        // #1e293b
  slate700: [51, 65, 85] as RGB,        // #334155
  slate600: [71, 85, 105] as RGB,       // #475569
  slate500: [100, 116, 139] as RGB,     // #64748b
  slate400: [148, 163, 184] as RGB,     // #94a3b8
  slate300: [203, 213, 225] as RGB,     // #cbd5e1
  slate200: [226, 232, 240] as RGB,     // #e2e8f0
  slate100: [241, 245, 249] as RGB,     // #f1f5f9
  slate50: [248, 250, 252] as RGB,      // #f8fafc
  white: [255, 255, 255] as RGB,
  doneRowBg: [244, 253, 247] as RGB,
};

@Injectable({
  providedIn: 'root'
})
export class DisciplinesPdfService {

  /**
   * Gera o PDF estruturado (A4 Horizontal ou Vertical) do Mapa das Disciplinas (Tabela Tática).
   */
  async generateTacticalTablePdf(input: DisciplinesPdfInput): Promise<{ filename: string; totalPages: number; totalItems: number }> {
    const [{ jsPDF }, autoTableMod] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable')
    ]);
    const autoTable = (autoTableMod as any).default || (autoTableMod as any).autoTable;

    const orientation: PdfOrientation = input.options.orientation || 'landscape';
    const isPortrait = orientation === 'portrait';

    const doc = new jsPDF({
      orientation,
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    const pageWidth = doc.internal.pageSize.getWidth();   // 297mm (landscape) ou 210mm (portrait)
    const pageHeight = doc.internal.pageSize.getHeight(); // 210mm (landscape) ou 297mm (portrait)
    const marginX = isPortrait ? 10 : 12;
    const contentWidth = pageWidth - marginX * 2;         // 190mm (portrait) ou 273mm (landscape)

    const { metadata, options, checkedItems } = input;
    const filteredDisciplines = this.applyStatusFilter(input.disciplines, checkedItems, options.statusFilter);
    const stats = this.computeStats(filteredDisciplines, checkedItems, metadata);
    const logoAsset = await this.loadLogoImage('assets/logo.png');
    const generatedAt = this.formatDateTime(new Date());

    // Metadados do documento PDF
    doc.setProperties({
      title: `Mapa das Disciplinas - ${this.clean(metadata.concursoName)}`,
      subject: 'Mapa Geral das Disciplinas - Tabela Tática (3 Camadas)',
      author: 'Aprovando Tech',
      creator: 'Aprovando Tech'
    });

    // ════════════════════════════════════════════════════════════════
    // PÁGINA 1: CABEÇALHO EXECUTIVO + KPI STRIP + LEGENDA
    // ════════════════════════════════════════════════════════════════
    let cursorY = this.drawCoverHeader(doc, {
      marginX,
      contentWidth,
      pageWidth,
      metadata,
      options,
      stats,
      logoAsset,
      generatedAt
    });

    // ════════════════════════════════════════════════════════════════
    // SEÇÃO 1 (OPCIONAL): RESUMO ESTRATÉGICO POR DISCIPLINA
    // ════════════════════════════════════════════════════════════════
    if (options.includeSummary && filteredDisciplines.length > 0) {
      cursorY = this.drawExecutiveSummarySection(doc, autoTable, {
        startY: cursorY + 3,
        marginX,
        contentWidth,
        disciplines: filteredDisciplines,
        checkedItems,
        options
      });
    }

    // ════════════════════════════════════════════════════════════════
    // SEÇÃO 2: TABELA TÁTICA DAS DISCIPLINAS (3 CAMADAS)
    // ════════════════════════════════════════════════════════════════
    const summaryBreakLimit = pageHeight - 90;
    const flowBreakLimit = pageHeight - 62;

    if (filteredDisciplines.length === 0) {
      this.drawEmptyNotice(doc, marginX, cursorY + 8, contentWidth);
    } else if (options.pageBreakPerDiscipline) {
      filteredDisciplines.forEach((disc, idx) => {
        if (idx === 0) {
          // Se o resumo ocupou bastante espaço, começa a primeira disciplina em página nova limpa
          if (cursorY > summaryBreakLimit) {
            doc.addPage();
            cursorY = 20;
          } else {
            cursorY = this.drawSectionTitle(doc, marginX, cursorY + 6, contentWidth, 'TABELA TÁTICA DAS DISCIPLINAS (3 CAMADAS)');
          }
        } else {
          doc.addPage();
          cursorY = 20;
        }
        this.drawTacticalTable(doc, autoTable, {
          startY: cursorY,
          marginX,
          contentWidth,
          disciplines: [disc],
          checkedItems,
          options
        });
      });
    } else {
      if (cursorY > flowBreakLimit) {
        doc.addPage();
        cursorY = 20;
      } else {
        cursorY += 5;
      }
      cursorY = this.drawSectionTitle(doc, marginX, cursorY, contentWidth, 'TABELA TÁTICA DAS DISCIPLINAS (3 CAMADAS)');
      this.drawTacticalTable(doc, autoTable, {
        startY: cursorY,
        marginX,
        contentWidth,
        disciplines: filteredDisciplines,
        checkedItems,
        options
      });
    }

    // ════════════════════════════════════════════════════════════════
    // CABEÇALHO CONTÍNUO (PÁGINAS 2+) E RODAPÉ (TODAS AS PÁGINAS)
    // ════════════════════════════════════════════════════════════════
    const totalPages = doc.getNumberOfPages();
    for (let page = 1; page <= totalPages; page++) {
      doc.setPage(page);
      if (page > 1) {
        this.drawRunningHeader(doc, {
          pageWidth,
          marginX,
          contentWidth,
          metadata,
          isPortrait
        });
      }
      this.drawRunningFooter(doc, {
        pageWidth,
        pageHeight,
        marginX,
        contentWidth,
        page,
        totalPages,
        generatedAt,
        checklistMode: options.checklistMode,
        orientation
      });
    }

    const filename = this.buildFilename(metadata.concursoName, metadata.cargoName);

    if (options.outputAction === 'preview') {
      const blobUrl = doc.output('bloburl');
      window.open(String(blobUrl), '_blank', 'noopener,noreferrer');
    } else {
      doc.save(filename);
    }

    return {
      filename,
      totalPages,
      totalItems: stats.totalSubtopics
    };
  }

  // ══════════════════════════════════════════════════════════════════
  // CABEÇALHO DA PÁGINA 1 + KPI CARDS + LEGENDA
  // ══════════════════════════════════════════════════════════════════

  private drawCoverHeader(
    doc: any,
    ctx: {
      marginX: number;
      contentWidth: number;
      pageWidth: number;
      metadata: DisciplinesPdfMetadata;
      options: DisciplinesPdfOptions;
      stats: ReturnType<DisciplinesPdfService['computeStats']>;
      logoAsset: { dataUrl: string; ratio: number } | null;
      generatedAt: string;
    }
  ): number {
    const { marginX, contentWidth, pageWidth, metadata, options, stats, logoAsset, generatedAt } = ctx;
    const isPortrait = options.orientation === 'portrait';

    // Barra superior de identidade visual (Indigo + Violeta)
    doc.setFillColor(...COLORS.primary);
    doc.rect(0, 0, pageWidth * 0.65, 2.8, 'F');
    doc.setFillColor(...COLORS.secondary);
    doc.rect(pageWidth * 0.65, 0, pageWidth * 0.35, 2.8, 'F');

    const cardY = 7.5;
    const cardH = isPortrait ? 33.5 : 30;
    const progW = isPortrait ? 45 : 55;

    // Container principal do cabeçalho
    doc.setFillColor(...COLORS.slate50);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, cardY, contentWidth, cardH, 3, 3, 'FD');

    // Faixa vertical esquerda de destaque
    doc.setFillColor(...COLORS.primary);
    doc.roundedRect(marginX, cardY, 2.2, cardH, 1.1, 1.1, 'F');

    // Logo + título à esquerda
    let titleStartX = marginX + 5.5;
    if (logoAsset) {
      try {
        const logoH = isPortrait ? 9.5 : 11;
        const logoW = Math.min(isPortrait ? 20 : 26, logoH * logoAsset.ratio);
        doc.addImage(logoAsset.dataUrl, 'PNG', marginX + 5.5, cardY + 4.5, logoW, logoH);
        titleStartX = marginX + 5.5 + logoW + 3.5;
      } catch {
        titleStartX = marginX + 5.5;
      }
    }

    // Eyebrow
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isPortrait ? 6.8 : 7.5);
    doc.setTextColor(...COLORS.primary);
    const orientTag = isPortrait ? 'A4 VERTICAL' : 'A4 HORIZONTAL';
    doc.text(`APROVANDO TECH  •  MAPA ESTRATÉGICO DE ESTUDOS (${orientTag})`, titleStartX, cardY + 6.5);

    // Título Principal
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isPortrait ? 13 : 15.5);
    doc.setTextColor(...COLORS.slate900);
    doc.text('Mapa Geral das Disciplinas — Tabela Tática', titleStartX, cardY + (isPortrait ? 12.6 : 13.8));

    // Linha(s) de badges de metadados (Concurso, Cargo, Banca, Prova)
    let pillX = titleStartX;
    let pillY = cardY + (isPortrait ? 15.6 : 18.2);
    const maxPillRight = marginX + contentWidth - progW - 6;
    const pillH = isPortrait ? 5.0 : 5.6;

    const metaPills: { label: string; value: string; bg: RGB; fg: RGB }[] = [];
    if (metadata.concursoName) {
      metaPills.push({ label: 'CONCURSO', value: this.clean(metadata.concursoName), bg: COLORS.primarySoft, fg: COLORS.primaryDark });
    }
    if (metadata.cargoName) {
      metaPills.push({ label: 'CARGO', value: this.clean(metadata.cargoName), bg: COLORS.secondarySoft, fg: COLORS.secondary });
    }
    if (metadata.bancaName) {
      metaPills.push({ label: 'BANCA', value: this.clean(metadata.bancaName), bg: COLORS.amberSoft, fg: COLORS.amber });
    }
    if (metadata.dataProva) {
      metaPills.push({ label: 'PROVA', value: this.formatDateOnly(metadata.dataProva), bg: COLORS.emeraldSoft, fg: COLORS.emerald });
    }

    let pillRow = 0;
    for (const pill of metaPills) {
      const fullText = `${pill.label}: ${pill.value}`;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isPortrait ? 6.4 : 7);
      const maxChars = isPortrait ? 34 : 48;
      const clipped = fullText.length > maxChars ? fullText.slice(0, maxChars - 1) + '...' : fullText;
      const textW = doc.getTextWidth(clipped);
      const w = textW + (isPortrait ? 4.5 : 5.5);

      if (pillX + w > maxPillRight) {
        if (isPortrait && pillRow === 0) {
          pillRow = 1;
          pillX = titleStartX;
          pillY += pillH + 1.5;
        } else {
          break;
        }
      }

      doc.setFillColor(...pill.bg);
      doc.roundedRect(pillX, pillY, w, pillH, 1.4, 1.4, 'F');
      doc.setTextColor(...pill.fg);
      doc.text(clipped, pillX + (isPortrait ? 2.25 : 2.75), pillY + (isPortrait ? 3.5 : 3.9));
      pillX += w + 1.8;
    }

    // Sub-nota de filtros ativos (se houver)
    const noteY = cardY + cardH - 2.3;
    if (metadata.activeFilterSummary) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(isPortrait ? 6.3 : 6.8);
      doc.setTextColor(...COLORS.slate500);
      doc.text(`Filtros aplicados: ${this.clean(metadata.activeFilterSummary)}`, titleStartX, noteY);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isPortrait ? 6.3 : 6.8);
      doc.setTextColor(...COLORS.slate500);
      const subtitleText = isPortrait
        ? 'Estrutura em 3 camadas: Disciplina (C1), Tópico (C2) e Subtópico (C3).'
        : 'Estrutura programática em 3 camadas: Disciplina (Camada 1), Tópico (Camada 2) e Subtópico/Assunto (Camada 3).';
      doc.text(subtitleText, titleStartX, noteY);
    }

    // Card de Progresso à Direita do Cabeçalho
    const progX = marginX + contentWidth - progW - 3.2;
    const progY = cardY + 3.2;
    const progH = cardH - 6.4;

    doc.setFillColor(...COLORS.white);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.3);
    doc.roundedRect(progX, progY, progW, progH, 2.2, 2.2, 'FD');

    if (options.checklistMode === 'progress') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isPortrait ? 6.2 : 6.8);
      doc.setTextColor(...COLORS.slate500);
      doc.text('PROGRESSO GERAL', progX + progW / 2, progY + 5.0, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isPortrait ? 14 : 15);
      doc.setTextColor(...COLORS.primary);
      doc.text(`${stats.progressPct}%`, progX + progW / 2, progY + (isPortrait ? 12.8 : 11.8), { align: 'center' });

      // Barra de progresso vetorial
      const barX = progX + 4.5;
      const barY = progY + (isPortrait ? 15.6 : 14.3);
      const barW = progW - 9;
      const barH = 2.6;
      doc.setFillColor(...COLORS.slate200);
      doc.roundedRect(barX, barY, barW, barH, 1.3, 1.3, 'F');
      if (stats.progressPct > 0) {
        const fillW = Math.max(2.4, (barW * stats.progressPct) / 100);
        doc.setFillColor(...COLORS.emerald);
        doc.roundedRect(barX, barY, Math.min(barW, fillW), barH, 1.3, 1.3, 'F');
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isPortrait ? 6.4 : 6.8);
      doc.setTextColor(...COLORS.slate600);
      doc.text(`${stats.completedSubtopics} de ${stats.totalSubtopics} assuntos`, progX + progW / 2, progY + progH - 2.6, { align: 'center' });
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isPortrait ? 5.8 : 6.8);
      doc.setTextColor(...COLORS.primary);
      doc.text(isPortrait ? 'MODO IMPRESSÃO' : 'CHECKLIST PARA IMPRESSÃO', progX + progW / 2, progY + 5.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isPortrait ? 11.5 : 13);
      doc.setTextColor(...COLORS.slate900);
      doc.text(`${stats.totalSubtopics} Assuntos`, progX + progW / 2, progY + (isPortrait ? 13.0 : 12.2), { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isPortrait ? 6.0 : 6.8);
      doc.setTextColor(...COLORS.slate500);
      doc.text(isPortrait ? 'Checklist em branco' : 'Caixas em branco para marcação', progX + progW / 2, progY + (isPortrait ? 18.0 : 16.8), { align: 'center' });
      doc.text(`Emitido em ${generatedAt.split(' ')[0]}`, progX + progW / 2, progY + progH - 2.6, { align: 'center' });
    }

    // ── KPI Summary Strip (5 cards horizontais) ──
    const kpiY = cardY + cardH + 3.2;
    const kpiH = isPortrait ? 14 : 14.5;
    const gap = isPortrait ? 2.2 : 3;
    const kpiCount = 5;
    const kpiW = (contentWidth - gap * (kpiCount - 1)) / kpiCount;

    const kpis: { label: string; value: string; sub: string; accent: RGB }[] = [
      {
        label: isPortrait ? 'DISCIPLINAS' : 'DISCIPLINAS MAPEADAS',
        value: String(stats.totalDisciplines),
        sub: isPortrait
          ? `${stats.specificCount} Esp. • ${stats.basicCount} Bás.`
          : `${stats.specificCount} Específicas  •  ${stats.basicCount} Básicas`,
        accent: COLORS.primary
      },
      {
        label: isPortrait ? 'TÓPICOS (C2)' : 'TÓPICOS (CAMADA 2)',
        value: String(stats.totalTopics),
        sub: isPortrait ? 'Blocos temáticos' : 'Blocos temáticos do edital',
        accent: COLORS.secondary
      },
      {
        label: isPortrait ? 'ASSUNTOS (C3)' : 'SUBTÓPICOS / ASSUNTOS',
        value: String(stats.totalSubtopics),
        sub: options.checklistMode === 'progress'
          ? `${stats.totalSubtopics - stats.completedSubtopics} pendentes`
          : 'Unidades de estudo',
        accent: COLORS.slate700
      },
      {
        label: isPortrait ? 'PRIORITÁRIAS' : 'PRIORITÁRIAS (20% PARETO)',
        value: String(stats.priorityCount),
        sub: isPortrait ? `Cobertura: ${stats.coveragePct}%` : `Cobertura estimada: ${stats.coveragePct}%`,
        accent: COLORS.emerald
      },
      {
        label: isPortrait ? 'TÓP. QUENTES' : 'TÓPICOS QUENTES',
        value: String(stats.hotTopicsCount),
        sub: isPortrait ? 'Alta incidência' : 'Alta incidência histórica',
        accent: COLORS.crimson
      }
    ];

    kpis.forEach((kpi, idx) => {
      const x = marginX + idx * (kpiW + gap);
      doc.setFillColor(...COLORS.white);
      doc.setDrawColor(...COLORS.slate200);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, kpiY, kpiW, kpiH, 2, 2, 'FD');

      // Barra superior colorida
      doc.setFillColor(...kpi.accent);
      doc.roundedRect(x, kpiY, kpiW, 1.3, 0.7, 0.7, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isPortrait ? 5.6 : 6.2);
      doc.setTextColor(...COLORS.slate500);
      doc.text(kpi.label, x + 2.6, kpiY + 4.7);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isPortrait ? 11.2 : 12);
      doc.setTextColor(...kpi.accent);
      doc.text(kpi.value, x + 2.6, kpiY + 9.9);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isPortrait ? 5.8 : 6.3);
      doc.setTextColor(...COLORS.slate500);
      doc.text(kpi.sub, x + 2.6, kpiY + 12.8);
    });

    // ── Legenda Visual Compacta ──
    const legY = kpiY + kpiH + 2.6;
    const legH = isPortrait ? 11 : 6.5;
    doc.setFillColor(...COLORS.slate50);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, legY, contentWidth, legH, 1.5, 1.5, 'FD');

    const legendItems: { label: string; bg: RGB; fg: RGB; border?: RGB }[] = [
      { label: 'QUENTE', bg: COLORS.crimsonSoft, fg: COLORS.crimson },
      { label: 'MORNO', bg: COLORS.amberSoft, fg: COLORS.amber },
      { label: 'ESSENCIAL', bg: COLORS.primarySoft, fg: COLORS.primary },
      { label: 'FRIO', bg: COLORS.skySoft, fg: COLORS.sky }
    ];

    if (isPortrait) {
      // Linha 1: Legenda + Temperatura
      let lx = marginX + 3;
      const r1TextY = legY + 4.1;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(...COLORS.slate600);
      doc.text('LEGENDA:', lx, r1TextY);
      lx += 14;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.0);
      doc.setTextColor(...COLORS.slate500);
      doc.text('Temperatura:', lx, r1TextY);
      lx += 15.5;

      for (const item of legendItems) {
        lx = this.drawMiniInlinePill(doc, lx, legY + 1.2, item.label, item.bg, item.fg) + 1.8;
      }

      // Linha 2: Custo-Benefício + Dificuldade
      let lx2 = marginX + 3;
      const r2TextY = legY + 9.1;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.0);
      doc.setTextColor(...COLORS.slate500);
      doc.text('Custo-Benefício (CB):', lx2, r2TextY);
      lx2 += 23.5;

      lx2 = this.drawMiniInlinePill(doc, lx2, legY + 6.2, 'ALTO', COLORS.primary, COLORS.white) + 1.6;
      lx2 = this.drawMiniInlinePill(doc, lx2, legY + 6.2, 'MÉDIO', COLORS.amber, COLORS.white) + 1.6;
      lx2 = this.drawMiniInlinePill(doc, lx2, legY + 6.2, 'BAIXO', COLORS.sky, COLORS.white) + 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.0);
      doc.setTextColor(...COLORS.slate500);
      doc.text('Dificuldade:', lx2, r2TextY);
      lx2 += 13.5;

      lx2 = this.drawMiniInlinePill(doc, lx2, legY + 6.2, 'FÁCIL', COLORS.emeraldSoft, COLORS.emerald, COLORS.emerald) + 1.6;
      lx2 = this.drawMiniInlinePill(doc, lx2, legY + 6.2, 'MÉDIO', COLORS.skySoft, COLORS.sky, COLORS.sky) + 1.6;
      this.drawMiniInlinePill(doc, lx2, legY + 6.2, 'DIFÍCIL', COLORS.crimsonSoft, COLORS.crimson, COLORS.crimson);
    } else {
      let lx = marginX + 3.5;
      const lyText = legY + 4.3;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...COLORS.slate600);
      doc.text('LEGENDA:', lx, lyText);
      lx += 14.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(...COLORS.slate500);
      doc.text('Temp.:', lx, lyText);
      lx += 9;

      for (const item of legendItems) {
        lx = this.drawMiniInlinePill(doc, lx, legY + 1.4, item.label, item.bg, item.fg) + 1.8;
      }

      lx += 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(...COLORS.slate500);
      doc.text('Custo-Benefício (CB):', lx, lyText);
      lx += 24.5;

      lx = this.drawMiniInlinePill(doc, lx, legY + 1.4, 'ALTO', COLORS.primary, COLORS.white) + 1.8;
      lx = this.drawMiniInlinePill(doc, lx, legY + 1.4, 'MÉDIO', COLORS.amber, COLORS.white) + 1.8;
      lx = this.drawMiniInlinePill(doc, lx, legY + 1.4, 'BAIXO', COLORS.sky, COLORS.white) + 5.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(...COLORS.slate500);
      doc.text('Dificuldade:', lx, lyText);
      lx += 14;

      lx = this.drawMiniInlinePill(doc, lx, legY + 1.4, 'FÁCIL', COLORS.emeraldSoft, COLORS.emerald, COLORS.emerald) + 1.8;
      lx = this.drawMiniInlinePill(doc, lx, legY + 1.4, 'MÉDIO', COLORS.skySoft, COLORS.sky, COLORS.sky) + 1.8;
      this.drawMiniInlinePill(doc, lx, legY + 1.4, 'DIFÍCIL', COLORS.crimsonSoft, COLORS.crimson, COLORS.crimson);
    }

    return legY + legH;
  }

  // ══════════════════════════════════════════════════════════════════
  // SEÇÃO 1: RESUMO EXECUTIVO POR DISCIPLINA
  // ══════════════════════════════════════════════════════════════════

  private drawExecutiveSummarySection(
    doc: any,
    autoTable: any,
    ctx: {
      startY: number;
      marginX: number;
      contentWidth: number;
      disciplines: TacticalDiscipline[];
      checkedItems: Record<string, boolean>;
      options: DisciplinesPdfOptions;
    }
  ): number {
    const { startY, marginX, contentWidth, disciplines, checkedItems, options } = ctx;
    const isPortrait = options.orientation === 'portrait';
    const tableStartY = this.drawSectionTitle(doc, marginX, startY, contentWidth, 'VISÃO MACRO — RESUMO POR DISCIPLINA');

    const bodyRows = disciplines.map((disc, idx) => {
      const topicsCount = (disc.camada_2_topicos || []).length;
      const total = this.getDisciplineTotalCount(disc);
      const completed = options.checklistMode === 'progress' ? this.getDisciplineCompletedCount(disc, checkedItems) : 0;
      const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
      const priorityLabel = disc.prioridade === 'PRIORITÁRIA'
        ? '20% PARETO'
        : this.clean(disc.prioridade || (disc.isBasica ? 'COMPLEMENTAR' : 'PRIORITÁRIA'));

      return {
        cells: [
          String(idx + 1).padStart(2, '0'),
          this.clean(disc.nome),
          disc.isBasica ? 'Básica' : 'Específica',
          priorityLabel,
          String(topicsCount),
          String(total),
          disc.percentual_questoes ? `~${disc.percentual_questoes}%` : '—',
          disc.percentual_tempo ? `${disc.percentual_tempo}%` : '—',
          options.checklistMode === 'progress' ? `${completed}/${total} (${pct}%)` : `0/${total} (___%)`
        ],
        pct,
        isBasica: disc.isBasica,
        prioridade: disc.prioridade
      };
    });

    const summaryHead = isPortrait
      ? [[
          '#',
          'Disciplina',
          'Categ.',
          'Prioridade',
          'Tóp.',
          'Ass.',
          '% Qst.',
          '% Tmp.',
          options.checklistMode === 'progress' ? 'Progresso' : 'Controle'
        ]]
      : [[
          '#',
          'Disciplina',
          'Categoria',
          'Prioridade',
          'Tópicos',
          'Assuntos',
          '% Questões',
          '% Tempo',
          options.checklistMode === 'progress' ? 'Progresso Atual' : 'Controle'
        ]];

    const summaryColumnStyles: Record<number, any> = isPortrait
      ? {
          0: { cellWidth: 8, halign: 'center', fontStyle: 'bold', textColor: COLORS.slate500 },
          1: { cellWidth: 56, fontStyle: 'bold', textColor: COLORS.slate900 },
          2: { cellWidth: 19, halign: 'center' },
          3: { cellWidth: 23, halign: 'center' },
          4: { cellWidth: 11, halign: 'center' },
          5: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
          6: { cellWidth: 14.5, halign: 'center' },
          7: { cellWidth: 14.5, halign: 'center' },
          8: { cellWidth: 32, halign: 'center' }
        }
      : {
          0: { cellWidth: 10, halign: 'center', fontStyle: 'bold', textColor: COLORS.slate500 },
          1: { cellWidth: 94, fontStyle: 'bold', textColor: COLORS.slate900 },
          2: { cellWidth: 24, halign: 'center' },
          3: { cellWidth: 30, halign: 'center' },
          4: { cellWidth: 18, halign: 'center' },
          5: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
          6: { cellWidth: 22, halign: 'center' },
          7: { cellWidth: 20, halign: 'center' },
          8: { cellWidth: 35, halign: 'center' }
        };

    autoTable(doc, {
      startY: tableStartY,
      margin: { left: marginX, right: marginX, top: 20, bottom: 14 },
      tableWidth: contentWidth,
      head: summaryHead,
      body: bodyRows.map(r => r.cells),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: isPortrait ? 7.0 : 7.5,
        cellPadding: isPortrait
          ? { top: 2.0, right: 1.8, bottom: 2.0, left: 1.8 }
          : { top: 2.2, right: 2.8, bottom: 2.2, left: 2.8 },
        textColor: COLORS.slate800,
        lineColor: COLORS.slate200,
        lineWidth: 0.2,
        valign: 'middle'
      },
      headStyles: {
        fillColor: COLORS.slate900,
        textColor: COLORS.white,
        fontStyle: 'bold',
        fontSize: isPortrait ? 6.6 : 7.2,
        halign: 'left',
        cellPadding: isPortrait
          ? { top: 2.4, right: 1.5, bottom: 2.4, left: 1.5 }
          : { top: 2.6, right: 2.8, bottom: 2.6, left: 2.8 }
      },
      alternateRowStyles: {
        fillColor: COLORS.slate50
      },
      columnStyles: summaryColumnStyles,
      didParseCell: (data: any) => {
        if (data.section === 'head' && [0, 2, 3, 4, 5, 6, 7, 8].includes(data.column.index)) {
          data.cell.styles.halign = 'center';
        }
      },
      willDrawCell: (data: any) => {
        if (data.section === 'body' && (data.column.index === 2 || data.column.index === 3 || (data.column.index === 8 && options.checklistMode === 'progress'))) {
          data.cell.text = [];
        }
      },
      didDrawCell: (data: any) => {
        if (data.section !== 'body') return;
        const rowInfo = bodyRows[data.row.index];
        if (!rowInfo) return;

        if (data.column.index === 2) {
          const bg = rowInfo.isBasica ? COLORS.primarySoft : COLORS.secondarySoft;
          const fg = rowInfo.isBasica ? COLORS.primary : COLORS.secondary;
          this.drawCenteredPill(doc, data.cell, rowInfo.isBasica ? 'BÁSICA' : 'ESPECÍFICA', bg, fg);
        } else if (data.column.index === 3) {
          const p = String(rowInfo.prioridade || '').toUpperCase();
          if (p === 'PRIORITÁRIA') {
            this.drawCenteredPill(doc, data.cell, '20% PARETO', COLORS.emeraldSoft, COLORS.emerald);
          } else if (p === 'COMPLEMENTAR') {
            this.drawCenteredPill(doc, data.cell, 'COMPLEMENTAR', COLORS.secondarySoft, COLORS.secondary);
          } else if (p === 'RESIDUAL') {
            this.drawCenteredPill(doc, data.cell, 'RESIDUAL', COLORS.slate100, COLORS.slate600);
          } else {
            this.drawCenteredPill(doc, data.cell, this.clean(p || 'GERAL'), COLORS.slate100, COLORS.slate600);
          }
        } else if (data.column.index === 8 && options.checklistMode === 'progress') {
          const { x, y, width, height } = data.cell;
          const label = rowInfo.cells[8];
          const barW = width - 6;
          const barX = x + 3;
          const barY = y + height - 2.6;

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.6);
          doc.setTextColor(...(rowInfo.pct === 100 ? COLORS.emerald : COLORS.slate700));
          doc.text(label, x + width / 2, y + 3.4, { align: 'center' });

          doc.setFillColor(...COLORS.slate200);
          doc.roundedRect(barX, barY, barW, 1.5, 0.75, 0.75, 'F');
          if (rowInfo.pct > 0) {
            doc.setFillColor(...(rowInfo.pct === 100 ? COLORS.emerald : COLORS.primary));
            doc.roundedRect(barX, barY, Math.max(1.5, (barW * rowInfo.pct) / 100), 1.5, 0.75, 0.75, 'F');
          }
        }
      }
    });

    return (doc as any).lastAutoTable?.finalY ?? tableStartY + 20;
  }

  // ══════════════════════════════════════════════════════════════════
  // SEÇÃO 2: TABELA TÁTICA COMPLETA (3 CAMADAS)
  // ══════════════════════════════════════════════════════════════════

  private drawTacticalTable(
    doc: any,
    autoTable: any,
    ctx: {
      startY: number;
      marginX: number;
      contentWidth: number;
      disciplines: TacticalDiscipline[];
      checkedItems: Record<string, boolean>;
      options: DisciplinesPdfOptions;
    }
  ): number {
    const { startY, marginX, contentWidth, disciplines, checkedItems, options } = ctx;
    const isPortrait = options.orientation === 'portrait';
    const includeStudyCols = options.includeStudyColumns;
    const colCount = includeStudyCols ? 9 : 5;

    const rowsData: any[] = [];
    const rowMetas: RowMeta[] = [];

    disciplines.forEach((disc, dIdx) => {
      const discTotal = this.getDisciplineTotalCount(disc);
      const discCompleted = options.checklistMode === 'progress' ? this.getDisciplineCompletedCount(disc, checkedItems) : 0;
      const discPct = discTotal > 0 ? Math.round((discCompleted / discTotal) * 100) : 0;

      // Linha Camada 1: Banner da Disciplina
      rowsData.push([
        {
          content: '',
          colSpan: colCount,
          styles: {
            minCellHeight: 11.5,
            fillColor: disc.isBasica ? COLORS.primarySoft : COLORS.secondarySoft,
            cellPadding: 0
          }
        }
      ]);
      rowMetas.push({
        kind: 'discipline',
        discName: this.clean(disc.nome),
        isBasica: disc.isBasica,
        prioridade: disc.prioridade,
        percentualQuestoes: disc.percentual_questoes,
        percentualTempo: disc.percentual_tempo,
        discCompleted,
        discTotal,
        discPct
      });

      const topics = disc.camada_2_topicos || [];
      topics.forEach((topic, tIdx) => {
        const subs = topic.camada_3_subtopicos && topic.camada_3_subtopicos.length > 0
          ? topic.camada_3_subtopicos
          : [{ nome: 'Estudo completo do tópico', custo_beneficio: '', dificuldade: '', justificativa: '' }];

        const topicTotal = subs.length;
        const topicCompleted = options.checklistMode === 'progress'
          ? this.getTopicCompletedCount(disc.nome, topic, checkedItems)
          : 0;
        const topicPct = topicTotal > 0 ? Math.round((topicCompleted / topicTotal) * 100) : 0;
        const topicDone = options.checklistMode === 'progress'
          ? this.isTopicChecked(disc.nome, topic, checkedItems)
          : false;
        const topicUid = `${dIdx}::${tIdx}::${disc.nome}::${topic.nome}`;

        subs.forEach((sub, sIdx) => {
          const isFirst = sIdx === 0;
          const isLast = sIdx === subs.length - 1;
          const isChecked = options.checklistMode === 'progress'
            ? this.isSubtopicChecked(disc.nome, topic, sub.nome, checkedItems)
            : false;

          const cleanTopicName = this.clean(topic.nome);
          const cleanFreq = topic.frequencia_historica ? this.clean(topic.frequencia_historica) : '';
          const cleanSubName = this.clean(sub.nome);
          const cleanJust = options.includeJustifications && sub.justificativa
            ? this.clean(sub.justificativa)
            : '';

          // Conteúdo textual da coluna Tópico (usado para auto-cálculo exato de altura na primeira linha)
          let topicCellContent = '';
          if (isFirst) {
            topicCellContent = cleanFreq
              ? `${cleanTopicName}\nFreq.: ${cleanFreq}`
              : cleanTopicName;
          }

          // Conteúdo textual da coluna Subtópico (usado para auto-cálculo exato de altura)
          const subCellContent = cleanJust ? `${cleanSubName}\n${cleanJust}` : cleanSubName;

          const row: any[] = [
            '',                 // Col 0: Checkbox vetorial
            topicCellContent,   // Col 1: Tópico (Camada 2)
            subCellContent,     // Col 2: Subtópico / Assunto (Camada 3)
            '',                 // Col 3: Custo-Benefício (pill vetorial)
            ''                  // Col 4: Dificuldade (pill vetorial)
          ];

          if (includeStudyCols) {
            row.push('', '', '', ''); // Cols 5..8: Teoria, Rev. 1, Rev. 2, Questões
          }

          rowsData.push(row);
          rowMetas.push({
            kind: 'subtopic',
            discName: this.clean(disc.nome),
            topicUid,
            topicName: cleanTopicName,
            topicTemperatura: this.clean(topic.temperatura || 'GERAL').toUpperCase(),
            topicFreq: cleanFreq,
            topicCompleted,
            topicTotal,
            topicPct,
            isFirstInTopic: isFirst,
            isLastInTopic: isLast,
            isTopicChecked: topicDone,
            subName: cleanSubName,
            justificativa: cleanJust,
            custoBeneficio: this.clean(sub.custo_beneficio || ''),
            dificuldade: this.clean(sub.dificuldade || ''),
            isChecked
          });
        });
      });
    });

    const head = includeStudyCols
      ? isPortrait
        ? [['St.', 'Tópico (Camada 2)', 'Subtópico / Assunto (Camada 3)', 'CB', 'Dific.', 'Teo.', 'R1', 'R2', 'Quest.']]
        : [['Status', 'Tópico (Camada 2)', 'Subtópico / Assunto (Camada 3)', 'CB', 'Dific.', 'Teoria', 'Rev. 1', 'Rev. 2', 'Questões']]
      : isPortrait
        ? [['Status', 'Tópico (Camada 2)', 'Subtópico / Assunto (Camada 3)', 'CB', 'Dific.']]
        : [['Status', 'Tópico (Camada 2)', 'Subtópico / Assunto (Camada 3)', 'Custo-Benef.', 'Dificuldade']];

    // Soma exata: 273mm (Landscape) ou 190mm (Portrait)
    const columnStyles: Record<number, any> = isPortrait
      ? includeStudyCols
        ? {
            0: { cellWidth: 10.5, halign: 'center' },
            1: { cellWidth: 40, halign: 'left' },
            2: { cellWidth: 64.5, halign: 'left' },
            3: { cellWidth: 15.5, halign: 'center' },
            4: { cellWidth: 15.5, halign: 'center' },
            5: { cellWidth: 10, halign: 'center' },
            6: { cellWidth: 10, halign: 'center' },
            7: { cellWidth: 10, halign: 'center' },
            8: { cellWidth: 14, halign: 'center' }
          }
        : {
            0: { cellWidth: 11.5, halign: 'center' },
            1: { cellWidth: 48, halign: 'left' },
            2: { cellWidth: 92.5, halign: 'left' },
            3: { cellWidth: 19, halign: 'center' },
            4: { cellWidth: 19, halign: 'center' }
          }
      : includeStudyCols
        ? {
            0: { cellWidth: 13.5, halign: 'center' },
            1: { cellWidth: 60, halign: 'left' },
            2: { cellWidth: 103.5, halign: 'left' },
            3: { cellWidth: 20, halign: 'center' },
            4: { cellWidth: 20, halign: 'center' },
            5: { cellWidth: 13, halign: 'center' },
            6: { cellWidth: 13, halign: 'center' },
            7: { cellWidth: 13, halign: 'center' },
            8: { cellWidth: 17, halign: 'center' }
          }
        : {
            0: { cellWidth: 14, halign: 'center' },
            1: { cellWidth: 71, halign: 'left' },
            2: { cellWidth: 140, halign: 'left' },
            3: { cellWidth: 24, halign: 'center' },
            4: { cellWidth: 24, halign: 'center' }
          };

    const col1Width = columnStyles[1].cellWidth;
    const col2Width = columnStyles[2].cellWidth;
    const topicFontSize = isPortrait ? 7.3 : 7.8;
    const subFontSize = isPortrait ? 7.5 : 8.0;
    const justFontSize = isPortrait ? 6.4 : 6.8;

    // Controla qual tópico já foi rotulado em cada página para exibir "(cont.)" após quebras de página
    const lastTopicOnPage = new Map<number, string>();

    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX, top: 20, bottom: 14 },
      tableWidth: contentWidth,
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      head,
      body: rowsData,
      theme: 'plain',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        textColor: COLORS.slate800,
        valign: 'top',
        overflow: 'linebreak',
        lineColor: COLORS.slate200,
        lineWidth: 0
      },
      headStyles: {
        fillColor: COLORS.slate900,
        textColor: COLORS.white,
        fontStyle: 'bold',
        fontSize: 7.2,
        valign: 'middle',
        cellPadding: { top: 3, right: 1.5, bottom: 3, left: 1.5 }
      },
      columnStyles,
      didParseCell: (data: any) => {
        if (data.section === 'head') {
          if (data.column.index === 1 || data.column.index === 2) {
            data.cell.styles.cellPadding = { top: 3, right: 3, bottom: 3, left: 3 };
          } else {
            data.cell.styles.halign = 'center';
          }
          return;
        }
        if (data.section !== 'body') return;

        const meta = rowMetas[data.row.index];
        if (!meta) return;

        if (meta.kind === 'discipline') {
          data.cell.styles.minCellHeight = 11.5;
          return;
        }

        // Fundo suave para tópico concluído (cols 0-1) ou subtópico concluído (cols 2+)
        const rowDoneBg = data.column.index <= 1 ? !!meta.isTopicChecked : !!meta.isChecked;
        if (rowDoneBg) {
          data.cell.styles.fillColor = COLORS.doneRowBg;
        } else {
          data.cell.styles.fillColor = COLORS.white;
        }

        // Cálculo exato de minCellHeight usando as mesmas medidas do didDrawCell (garante 0% de clipping)
        if (data.column.index === 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fontSize = topicFontSize;
          if (meta.isFirstInTopic) {
            data.cell.styles.cellPadding = { top: 7.5, right: 3, bottom: 2.5, left: 3.5 };
            const availW = col1Width - 6.5;
            const topicLineStep = topicFontSize * 0.352778 * 1.15;
            const freqLineStep = justFontSize * 0.352778 * 1.15;

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(topicFontSize);
            const topicLines = doc.splitTextToSize(meta.topicName || '', availW);

            let neededH = 7.5 + topicLines.length * topicLineStep + 2.6;
            if (meta.topicFreq) {
              doc.setFont('helvetica', 'italic');
              doc.setFontSize(justFontSize);
              const freqLines = doc.splitTextToSize(`Freq.: ${meta.topicFreq}`, availW);
              neededH += 0.8 + freqLines.length * freqLineStep;
            }
            data.cell.styles.minCellHeight = Math.max(13, neededH);
          } else {
            data.cell.styles.cellPadding = { top: 2.2, right: 3, bottom: 2.2, left: 3.5 };
          }
        } else if (data.column.index === 2) {
          data.cell.styles.fontSize = subFontSize;
          data.cell.styles.fontStyle = meta.isChecked ? 'normal' : 'bold';
          data.cell.styles.cellPadding = { top: 2.8, right: 3, bottom: 2.8, left: 8.5 };

          const availW = col2Width - 11.5;
          const subLineStep = subFontSize * 0.352778 * 1.15;
          const justLineStep = justFontSize * 0.352778 * 1.15;

          doc.setFont('helvetica', meta.isChecked ? 'normal' : 'bold');
          doc.setFontSize(subFontSize);
          const subLines = doc.splitTextToSize(meta.subName || '', availW);

          let neededH = 3.0 + subLines.length * subLineStep + 2.6;
          if (meta.justificativa) {
            doc.setFont('helvetica', 'italic');
            doc.setFontSize(justFontSize);
            const justLines = doc.splitTextToSize(meta.justificativa, availW);
            neededH += 0.7 + justLines.length * justLineStep;
          }
          data.cell.styles.minCellHeight = Math.max(meta.isFirstInTopic ? 11.5 : 8, neededH);
        } else {
          data.cell.styles.cellPadding = { top: 2.4, right: 1.5, bottom: 2.4, left: 1.5 };
        }
      },
      willDrawCell: (data: any) => {
        if (data.section !== 'body') return;
        const meta = rowMetas[data.row.index];
        if (!meta) return;

        if (meta.kind === 'discipline') {
          data.cell.text = [];
          return;
        }

        // Coluna 1 (Tópico) e Coluna 2 (Subtópico) serão desenhadas com tipografia rica no didDrawCell
        if (data.column.index === 1 || data.column.index === 2) {
          data.cell.text = [];
        }
      },
      didDrawCell: (data: any) => {
        if (data.section !== 'body') return;
        const meta = rowMetas[data.row.index];
        if (!meta) return;

        const { x, y, width, height } = data.cell;
        const currentPage = doc.internal.getCurrentPageInfo().pageNumber;

        // ── CAMADA 1: BANNER DA DISCIPLINA ──
        if (meta.kind === 'discipline') {
          this.drawDisciplineBanner(doc, data.cell, meta, options.checklistMode);
          return;
        }

        // ── BORDAS ESTRUTURADAS DAS CÉLULAS ──
        // Borda vertical externa esquerda/direita da tabela
        if (data.column.index === 0) {
          doc.setDrawColor(...COLORS.slate300);
          doc.setLineWidth(0.25);
          doc.line(x, y, x, y + height);
        }
        if (data.column.index === colCount - 1) {
          doc.setDrawColor(...COLORS.slate300);
          doc.setLineWidth(0.25);
          doc.line(x + width, y, x + width, y + height);
        }
        // Divisória vertical sutil entre colunas
        if (data.column.index > 0) {
          doc.setDrawColor(...COLORS.slate200);
          doc.setLineWidth(0.18);
          doc.line(x, y, x, y + height);
        }

        // Borda superior forte no início de cada tópico (Camada 2)
        if (meta.isFirstInTopic) {
          doc.setDrawColor(...COLORS.slate300);
          doc.setLineWidth(0.32);
          doc.line(x, y, x + width, y);
        } else if (data.column.index !== 0 && data.column.index !== 1) {
          // Divisória horizontal leve entre subtópicos do mesmo tópico (exceto nas cols. de Tópico para manter agrupamento visual)
          doc.setDrawColor(...COLORS.slate200);
          doc.setLineWidth(0.16);
          doc.line(x, y, x + width, y);
        }

        // Borda inferior do último subtópico do tópico
        if (meta.isLastInTopic) {
          doc.setDrawColor(...COLORS.slate300);
          doc.setLineWidth(0.28);
          doc.line(x, y + height, x + width, y + height);
        }

        // ── COLUNA 0: CHECKBOX VETORIAL DO TÓPICO (CAMADA 2) ──
        if (data.column.index === 0) {
          if (meta.isFirstInTopic) {
            this.drawVectorCheckbox(doc, x + width / 2, y + 7.5, !!meta.isTopicChecked, 4.0);
          }
          return;
        }

        // ── COLUNA 1: TÓPICO (CAMADA 2) ──
        if (data.column.index === 1) {
          const topicUid = meta.topicUid || '';
          const alreadyShownOnPage = lastTopicOnPage.get(currentPage) === topicUid;

          // Linha-guia lateral esquerda indicando agrupamento do tópico
          doc.setFillColor(...this.getTempColors(meta.topicTemperatura).fg);
          doc.rect(x + 0.6, y + (meta.isFirstInTopic ? 1 : 0), 0.9, height - (meta.isFirstInTopic ? 1 : 0) - (meta.isLastInTopic ? 1 : 0), 'F');

          if (meta.isFirstInTopic) {
            lastTopicOnPage.set(currentPage, topicUid);
            const tempColors = this.getTempColors(meta.topicTemperatura);
            const tempLabel = meta.topicTemperatura || 'GERAL';

            // Badge de temperatura no topo esquerdo
            this.drawMiniInlinePill(doc, x + 3.4, y + 1.8, tempLabel, tempColors.bg, tempColors.fg);

            // Mini indicador de progresso do tópico no topo direito (modo progresso)
            if (options.checklistMode === 'progress') {
              const progText = isPortrait && includeStudyCols
                ? `${meta.topicPct}%`
                : `${meta.topicCompleted}/${meta.topicTotal} (${meta.topicPct}%)`;
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(isPortrait ? 5.8 : 6.2);
              doc.setTextColor(...(meta.topicPct === 100 ? COLORS.emerald : COLORS.slate500));
              doc.text(progText, x + width - 2.2, y + 4.4, { align: 'right' });
            }

            // Nome do Tópico
            const availW = width - 6.5;
            const topicLineStep = topicFontSize * 0.352778 * 1.15;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(topicFontSize);
            doc.setTextColor(...COLORS.slate900);
            const topicLines = doc.splitTextToSize(meta.topicName || '', availW);
            let ty = y + 9.7;
            doc.text(topicLines, x + 3.5, ty);

            // Frequência histórica (se houver)
            if (meta.topicFreq) {
              ty += topicLines.length * topicLineStep + 0.6;
              doc.setFont('helvetica', 'italic');
              doc.setFontSize(justFontSize);
              doc.setTextColor(...COLORS.slate500);
              const freqLines = doc.splitTextToSize(`Freq.: ${meta.topicFreq}`, availW);
              doc.text(freqLines, x + 3.5, ty);
            }
          } else if (!alreadyShownOnPage) {
            // Quebra de página no meio de um tópico: exibe rótulo de continuação!
            lastTopicOnPage.set(currentPage, topicUid);
            const availW = width - 6.5;
            doc.setFont('helvetica', 'italic');
            doc.setFontSize(6.8);
            doc.setTextColor(...COLORS.slate500);
            const contLabel = `(cont.) ${meta.topicName || ''}`;
            const contLines = doc.splitTextToSize(contLabel, availW);
            doc.text(contLines.slice(0, 2), x + 3.4, y + 4.6);
          }
          return;
        }

        // ── COLUNA 2: SUBTÓPICO / ASSUNTO (CAMADA 3) COM CHECKBOX AO LADO ──
        if (data.column.index === 2) {
          const textX = x + 8.5;
          const availW = width - 11.5;
          const subLineStep = subFontSize * 0.352778 * 1.15;

          // Checkbox vetorial do subtópico alinhado com a primeira linha do texto
          this.drawVectorCheckbox(doc, x + 4.7, y + 4.4, !!meta.isChecked, 3.4);

          doc.setFont('helvetica', meta.isChecked ? 'normal' : 'bold');
          doc.setFontSize(subFontSize);
          doc.setTextColor(...(meta.isChecked ? COLORS.slate500 : COLORS.slate800));

          const subLines = doc.splitTextToSize(meta.subName || '', availW);
          const startTextY = y + 5.2;
          doc.text(subLines, textX, startTextY);

          // Risco discreto se concluído
          if (meta.isChecked && subLines.length > 0) {
            doc.setDrawColor(...COLORS.slate400);
            doc.setLineWidth(0.2);
            subLines.forEach((line: string, lineIdx: number) => {
              const lw = Math.min(availW, doc.getTextWidth(line));
              const strikeY = startTextY + lineIdx * subLineStep - 0.9;
              doc.line(textX, strikeY, textX + lw, strikeY);
            });
          }

          if (meta.justificativa) {
            const justY = startTextY + subLines.length * subLineStep + 0.5;
            doc.setFont('helvetica', 'italic');
            doc.setFontSize(justFontSize);
            doc.setTextColor(...COLORS.slate500);
            const justLines = doc.splitTextToSize(meta.justificativa, availW);
            doc.text(justLines, textX, justY);
          }
          return;
        }

        // ── COLUNA 3: CUSTO-BENEFÍCIO (CB) ──
        if (data.column.index === 3) {
          if (meta.custoBeneficio) {
            const cb = meta.custoBeneficio.toUpperCase();
            if (cb.includes('ALT')) {
              this.drawCenteredPill(doc, data.cell, 'ALTO', COLORS.primary, COLORS.white);
            } else if (cb.includes('MÉD') || cb.includes('MED')) {
              this.drawCenteredPill(doc, data.cell, 'MÉDIO', COLORS.amber, COLORS.white);
            } else if (cb.includes('BAIX')) {
              this.drawCenteredPill(doc, data.cell, 'BAIXO', COLORS.sky, COLORS.white);
            } else {
              this.drawCenteredPill(doc, data.cell, cb, COLORS.slate100, COLORS.slate700);
            }
          }
          return;
        }

        // ── COLUNA 4: DIFICULDADE ──
        if (data.column.index === 4) {
          if (meta.dificuldade) {
            const dif = meta.dificuldade.toLowerCase();
            if (dif.includes('fácil') || dif.includes('facil') || dif.includes('baix')) {
              this.drawCenteredPill(doc, data.cell, 'FÁCIL', COLORS.emeraldSoft, COLORS.emerald, COLORS.emerald);
            } else if (dif.includes('difícil') || dif.includes('dificil') || dif.includes('alt') || dif.includes('complex')) {
              this.drawCenteredPill(doc, data.cell, 'DIFÍCIL', COLORS.crimsonSoft, COLORS.crimson, COLORS.crimson);
            } else {
              this.drawCenteredPill(doc, data.cell, 'MÉDIO', COLORS.skySoft, COLORS.sky, COLORS.sky);
            }
          }
          return;
        }

        // ── COLUNAS EXTRAS DE IMPRESSÃO (Teoria, Rev. 1, Rev. 2, Questões) ──
        if (includeStudyCols) {
          if (data.column.index >= 5 && data.column.index <= 7) {
            this.drawVectorCheckbox(doc, x + width / 2, y + height / 2, false, 3.3);
          } else if (data.column.index === 8) {
            // Campo discreto para anotar acertos/total de questões (ex: ___/___)
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7);
            doc.setTextColor(...COLORS.slate400);
            doc.text('___/___', x + width / 2, y + height / 2 + 1, { align: 'center' });
          }
        }
      }
    });

    return (doc as any).lastAutoTable?.finalY ?? startY + 20;
  }

  // ══════════════════════════════════════════════════════════════════
  // PRIMITIVAS DE DESENHO VETORIAL
  // ══════════════════════════════════════════════════════════════════

  private drawSectionTitle(doc: any, x: number, y: number, width: number, title: string): number {
    doc.setFillColor(...COLORS.primary);
    doc.roundedRect(x, y, 2, 4.6, 0.8, 0.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.slate900);
    doc.text(title, x + 4.2, y + 3.6);

    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.25);
    doc.line(x, y + 6, x + width, y + 6);

    return y + 7.5;
  }

  private drawDisciplineBanner(
    doc: any,
    cell: { x: number; y: number; width: number; height: number },
    meta: RowMeta,
    checklistMode: 'progress' | 'blank'
  ): void {
    const { x, y, width, height } = cell;
    const accent = meta.isBasica ? COLORS.primary : COLORS.secondary;
    const bg = meta.isBasica ? COLORS.primarySoft : COLORS.secondarySoft;

    // Fundo do banner + bordas
    doc.setFillColor(...bg);
    doc.setDrawColor(...COLORS.slate300);
    doc.setLineWidth(0.32);
    doc.rect(x, y, width, height, 'FD');

    // Faixa esquerda espessa de destaque
    doc.setFillColor(...accent);
    doc.rect(x, y, 2.6, height, 'F');

    // Pills de Categoria e Prioridade à esquerda
    let cx = x + 5;
    const pillY = y + (height - 4.4) / 2;

    cx = this.drawMiniInlinePill(
      doc,
      cx,
      pillY,
      meta.isBasica ? 'BÁSICA' : 'ESPECÍFICA',
      accent,
      COLORS.white
    ) + 2;

    if (meta.prioridade) {
      const p = String(meta.prioridade).toUpperCase();
      if (p === 'PRIORITÁRIA') {
        cx = this.drawMiniInlinePill(doc, cx, pillY, '20% PARETO', COLORS.emerald, COLORS.white) + 2.5;
      } else if (p === 'COMPLEMENTAR') {
        cx = this.drawMiniInlinePill(doc, cx, pillY, 'COMPLEMENTAR', COLORS.white, COLORS.secondary, COLORS.secondary) + 2.5;
      } else if (p === 'RESIDUAL') {
        cx = this.drawMiniInlinePill(doc, cx, pillY, 'RESIDUAL', COLORS.white, COLORS.slate600, COLORS.slate400) + 2.5;
      }
    }

    // Métricas alinhadas à direita
    const compact = width < 210;
    const rightParts: string[] = [];
    if (meta.percentualQuestoes) rightParts.push(compact ? `~${meta.percentualQuestoes}% qst.` : `~${meta.percentualQuestoes}% questões`);
    if (meta.percentualTempo) rightParts.push(compact ? `${meta.percentualTempo}% tmp.` : `${meta.percentualTempo}% tempo`);

    const progressBadge = checklistMode === 'progress'
      ? compact
        ? `${meta.discCompleted}/${meta.discTotal} (${meta.discPct}%)`
        : `${meta.discCompleted}/${meta.discTotal} assuntos (${meta.discPct}%)`
      : `${meta.discTotal} assuntos`;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(compact ? 6.6 : 7.2);
    const badgeW = doc.getTextWidth(progressBadge) + (compact ? 4.8 : 6);
    const badgeX = x + width - badgeW - 3.2;
    const badgeY = y + (height - 5.4) / 2;

    doc.setFillColor(...COLORS.white);
    doc.setDrawColor(...COLORS.slate300);
    doc.setLineWidth(0.22);
    doc.roundedRect(badgeX, badgeY, badgeW, 5.4, 1.4, 1.4, 'FD');
    doc.setTextColor(...accent);
    doc.text(progressBadge, badgeX + badgeW / 2, badgeY + 3.7, { align: 'center' });

    let rightBoundary = badgeX - 2.6;
    if (rightParts.length > 0) {
      const metricsText = rightParts.join(' • ');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(compact ? 6.4 : 7);
      doc.setTextColor(...COLORS.slate600);
      const mw = doc.getTextWidth(metricsText);
      doc.text(metricsText, rightBoundary, y + height / 2 + 1, { align: 'right' });
      rightBoundary -= mw + 3.2;
    }

    // Nome da Disciplina (com truncamento seguro se muito longo)
    const maxTitleW = Math.max(30, rightBoundary - cx - 2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(compact ? 8.4 : 9.5);
    doc.setTextColor(...COLORS.primaryDark);

    let title = meta.discName;
    while (doc.getTextWidth(title) > maxTitleW && title.length > 8) {
      title = title.slice(0, -4) + '...';
    }
    doc.text(title, cx + 1, y + height / 2 + 1.3);
  }

  private drawVectorCheckbox(doc: any, centerX: number, centerY: number, checked: boolean, size: number = 3.8): void {
    const bx = centerX - size / 2;
    const by = centerY - size / 2;

    if (checked) {
      doc.setFillColor(...COLORS.emerald);
      doc.setDrawColor(...COLORS.emerald);
      doc.setLineWidth(0.3);
      doc.roundedRect(bx, by, size, size, 0.7, 0.7, 'FD');

      // Checkmark vetorial branco nítido
      doc.setDrawColor(...COLORS.white);
      doc.setLineWidth(0.55);
      doc.line(bx + size * 0.22, by + size * 0.52, bx + size * 0.43, by + size * 0.74);
      doc.line(bx + size * 0.43, by + size * 0.74, bx + size * 0.80, by + size * 0.27);
    } else {
      doc.setFillColor(...COLORS.white);
      doc.setDrawColor(...COLORS.slate400);
      doc.setLineWidth(0.32);
      doc.roundedRect(bx, by, size, size, 0.7, 0.7, 'FD');
    }
  }

  private drawMiniInlinePill(
    doc: any,
    x: number,
    y: number,
    text: string,
    bg: RGB,
    fg: RGB,
    border?: RGB
  ): number {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    const tw = doc.getTextWidth(text);
    const pw = tw + 3.6;
    const ph = 3.8;

    doc.setFillColor(...bg);
    if (border) {
      doc.setDrawColor(...border);
      doc.setLineWidth(0.2);
      doc.roundedRect(x, y, pw, ph, 1.1, 1.1, 'FD');
    } else {
      doc.roundedRect(x, y, pw, ph, 1.1, 1.1, 'F');
    }

    doc.setTextColor(...fg);
    doc.text(text, x + pw / 2, y + 2.75, { align: 'center' });
    return x + pw;
  }

  private drawCenteredPill(
    doc: any,
    cell: { x: number; y: number; width: number; height: number },
    text: string,
    bg: RGB,
    fg: RGB,
    border?: RGB
  ): void {
    const narrow = cell.width < 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(narrow ? 5.5 : 6.2);
    const tw = doc.getTextWidth(text);
    const pw = Math.min(cell.width - 2, Math.max(narrow ? 11.5 : 14.5, tw + (narrow ? 3.2 : 4.4)));
    const ph = narrow ? 3.9 : 4.2;
    const px = cell.x + (cell.width - pw) / 2;
    const py = cell.y + (cell.height - ph) / 2;

    doc.setFillColor(...bg);
    if (border) {
      doc.setDrawColor(...border);
      doc.setLineWidth(0.22);
      doc.roundedRect(px, py, pw, ph, 1.2, 1.2, 'FD');
    } else {
      doc.roundedRect(px, py, pw, ph, 1.2, 1.2, 'F');
    }

    doc.setTextColor(...fg);
    doc.text(text, px + pw / 2, py + (narrow ? 2.75 : 2.95), { align: 'center' });
  }

  private drawRunningHeader(
    doc: any,
    ctx: { pageWidth: number; marginX: number; contentWidth: number; metadata: DisciplinesPdfMetadata; isPortrait: boolean }
  ): void {
    const { pageWidth, marginX, contentWidth, metadata, isPortrait } = ctx;

    // Linha superior sutil
    doc.setFillColor(...COLORS.primary);
    doc.rect(0, 0, pageWidth, 1.4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isPortrait ? 7.0 : 7.5);
    doc.setTextColor(...COLORS.primary);
    doc.text('APROVANDO TECH', marginX, 10.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.slate400);
    doc.text('|', marginX + (isPortrait ? 25.5 : 27.5), 10.5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.slate800);
    doc.text(isPortrait ? 'Mapa das Disciplinas' : 'Mapa das Disciplinas — Tabela Tática', marginX + (isPortrait ? 28.2 : 30.5), 10.5);

    const rightMeta = [this.clean(metadata.concursoName), this.clean(metadata.cargoName || '')]
      .filter(Boolean)
      .join('  •  ');
    if (rightMeta) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isPortrait ? 6.8 : 7.2);
      doc.setTextColor(...COLORS.slate500);
      const maxChars = isPortrait ? 45 : 75;
      const clipped = rightMeta.length > maxChars ? rightMeta.slice(0, maxChars - 3) + '...' : rightMeta;
      doc.text(clipped, marginX + contentWidth, 10.5, { align: 'right' });
    }

    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.25);
    doc.line(marginX, 13.2, marginX + contentWidth, 13.2);
  }

  private drawRunningFooter(
    doc: any,
    ctx: {
      pageWidth: number;
      pageHeight: number;
      marginX: number;
      contentWidth: number;
      page: number;
      totalPages: number;
      generatedAt: string;
      checklistMode: 'progress' | 'blank';
      orientation: PdfOrientation;
    }
  ): void {
    const { pageHeight, marginX, contentWidth, page, totalPages, generatedAt, checklistMode, orientation } = ctx;
    const isPortrait = orientation === 'portrait';
    const yLine = pageHeight - 10.5;
    const yText = pageHeight - 6.5;

    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.25);
    doc.line(marginX, yLine, marginX + contentWidth, yLine);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isPortrait ? 6.3 : 6.8);
    doc.setTextColor(...COLORS.slate500);
    doc.text(`Aprovando Tech • ${generatedAt}`, marginX, yText);

    const orientLabel = isPortrait ? 'A4 Vertical' : 'A4 Horizontal';
    const centerText = checklistMode === 'progress'
      ? `${orientLabel}  •  Tabela Tática com Progresso`
      : `${orientLabel}  •  Checklist para Impressão`;
    doc.text(centerText, marginX + contentWidth / 2, yText, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.slate700);
    doc.text(`Página ${page} de ${totalPages}`, marginX + contentWidth, yText, { align: 'right' });
  }

  private drawEmptyNotice(doc: any, x: number, y: number, width: number): void {
    doc.setFillColor(...COLORS.slate50);
    doc.setDrawColor(...COLORS.slate200);
    doc.roundedRect(x, y, width, 24, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.slate700);
    doc.text('Nenhum item corresponde aos filtros selecionados.', x + width / 2, y + 10.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.slate500);
    doc.text('Ajuste os filtros de categoria, status ou busca para incluir disciplinas neste PDF.', x + width / 2, y + 16.5, { align: 'center' });
  }

  // ══════════════════════════════════════════════════════════════════
  // HELPERS DE DADOS, FILTROS E FORMATAÇÃO
  // ══════════════════════════════════════════════════════════════════

  private applyStatusFilter(
    disciplines: TacticalDiscipline[],
    checkedItems: Record<string, boolean>,
    statusFilter: 'todos' | 'pendentes' | 'concluidos'
  ): TacticalDiscipline[] {
    if (statusFilter === 'todos') {
      return disciplines;
    }

    const result: TacticalDiscipline[] = [];
    for (const disc of disciplines) {
      const filteredTopics: TacticalTopic[] = [];
      for (const topic of disc.camada_2_topicos || []) {
        const subs = topic.camada_3_subtopicos || [];
        if (subs.length === 0) {
          const done = this.isTopicChecked(disc.nome, topic, checkedItems);
          if ((statusFilter === 'concluidos' && done) || (statusFilter === 'pendentes' && !done)) {
            filteredTopics.push({ ...topic });
          }
        } else {
          const matchingSubs = subs.filter(sub => {
            const done = this.isSubtopicChecked(disc.nome, topic, sub.nome, checkedItems);
            return statusFilter === 'concluidos' ? done : !done;
          });
          if (matchingSubs.length > 0) {
            filteredTopics.push({ ...topic, camada_3_subtopicos: matchingSubs });
          }
        }
      }
      if (filteredTopics.length > 0) {
        result.push({ ...disc, camada_2_topicos: filteredTopics });
      }
    }
    return result;
  }

  private computeStats(
    disciplines: TacticalDiscipline[],
    checkedItems: Record<string, boolean>,
    metadata: DisciplinesPdfMetadata
  ) {
    let totalTopics = 0;
    let totalSubtopics = 0;
    let completedSubtopics = 0;
    let hotTopicsComputed = 0;

    for (const disc of disciplines) {
      const topics = disc.camada_2_topicos || [];
      totalTopics += topics.length;
      for (const topic of topics) {
        const temp = String(topic.temperatura || '').toUpperCase().trim();
        if (temp === 'QUENTE' || temp === 'ALTO' || temp === 'PRIORITÁRIA') {
          hotTopicsComputed++;
        }
        const subs = topic.camada_3_subtopicos || [];
        if (subs.length === 0) {
          totalSubtopics += 1;
          if (this.isTopicChecked(disc.nome, topic, checkedItems)) {
            completedSubtopics += 1;
          }
        } else {
          totalSubtopics += subs.length;
          for (const sub of subs) {
            if (this.isSubtopicChecked(disc.nome, topic, sub.nome, checkedItems)) {
              completedSubtopics += 1;
            }
          }
        }
      }
    }

    const basicCount = disciplines.filter(d => d.isBasica).length;
    const specificCount = disciplines.filter(d => !d.isBasica).length;
    const priorityFromDiscs = disciplines.filter(d => String(d.prioridade || '').toUpperCase() === 'PRIORITÁRIA').length;

    return {
      totalDisciplines: disciplines.length,
      basicCount,
      specificCount,
      totalTopics,
      totalSubtopics,
      completedSubtopics,
      progressPct: totalSubtopics > 0 ? Math.round((completedSubtopics / totalSubtopics) * 100) : 0,
      priorityCount: priorityFromDiscs || metadata.highPrioritySubjects || specificCount,
      coveragePct: metadata.coveragePercentage || 80,
      hotTopicsCount: hotTopicsComputed || metadata.totalHotTopics || 0
    };
  }

  private getItemKey(discName: string, topicName: string, subName: string): string {
    return `${discName}::${topicName}::${subName}`;
  }

  private getTopicKey(discName: string, topicName: string): string {
    return `${discName}::${topicName}::__TOPIC__`;
  }

  private isTopicChecked(discName: string, topic: TacticalTopic, checkedItems: Record<string, boolean>): boolean {
    if (checkedItems[this.getTopicKey(discName, topic.nome)]) return true;
    const subs = topic.camada_3_subtopicos || [];
    if (subs.length > 0) {
      return subs.every(s => !!checkedItems[this.getItemKey(discName, topic.nome, s.nome)]);
    }
    return false;
  }

  private isSubtopicChecked(
    discName: string,
    topic: TacticalTopic,
    subName: string,
    checkedItems: Record<string, boolean>
  ): boolean {
    if (checkedItems[this.getItemKey(discName, topic.nome, subName)]) return true;
    if (subName === 'Estudo completo do tópico') {
      return this.isTopicChecked(discName, topic, checkedItems);
    }
    return false;
  }

  private getTopicCompletedCount(discName: string, topic: TacticalTopic, checkedItems: Record<string, boolean>): number {
    const subs = topic.camada_3_subtopicos || [];
    if (subs.length === 0) {
      return this.isTopicChecked(discName, topic, checkedItems) ? 1 : 0;
    }
    return subs.filter(s => !!checkedItems[this.getItemKey(discName, topic.nome, s.nome)]).length;
  }

  private getDisciplineTotalCount(disc: TacticalDiscipline): number {
    let total = 0;
    for (const t of disc.camada_2_topicos || []) {
      const subs = t.camada_3_subtopicos || [];
      total += subs.length > 0 ? subs.length : 1;
    }
    return total;
  }

  private getDisciplineCompletedCount(disc: TacticalDiscipline, checkedItems: Record<string, boolean>): number {
    let done = 0;
    for (const t of disc.camada_2_topicos || []) {
      done += this.getTopicCompletedCount(disc.nome, t, checkedItems);
    }
    return done;
  }

  private getTempColors(temperatura?: string): { bg: RGB; fg: RGB } {
    const val = String(temperatura || '').toUpperCase().trim();
    if (val === 'QUENTE' || val === 'PRIORITÁRIA' || val === 'ALTO') {
      return { bg: COLORS.crimsonSoft, fg: COLORS.crimson };
    }
    if (val === 'MORNO' || val === 'COMPLEMENTAR' || val === 'MÉDIO') {
      return { bg: COLORS.amberSoft, fg: COLORS.amber };
    }
    if (val === 'ESSENCIAL' || val === 'BÁSICA') {
      return { bg: COLORS.primarySoft, fg: COLORS.primary };
    }
    return { bg: COLORS.skySoft, fg: COLORS.sky };
  }

  /**
   * Remove emojis / glifos não suportados pela fonte Helvetica do jsPDF preservando acentuação PT-BR.
   */
  private clean(text: string | null | undefined): string {
    if (!text) return '';
    return String(text)
      .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private formatDateOnly(dateStr: string): string {
    const cleanStr = String(dateStr).trim();
    const isoMatch = cleanStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    }
    const parsed = new Date(cleanStr);
    if (!isNaN(parsed.getTime())) {
      const dd = String(parsed.getDate()).padStart(2, '0');
      const mm = String(parsed.getMonth() + 1).padStart(2, '0');
      const yyyy = parsed.getFullYear();
      return `${dd}/${mm}/${yyyy}`;
    }
    return this.clean(cleanStr);
  }

  private formatDateTime(date: Date): string {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    const hh = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
  }

  private buildFilename(concurso: string, cargo?: string): string {
    const slug = (v: string) =>
      this.clean(v)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);

    const parts = ['Mapa-Disciplinas', slug(concurso || 'Edital')];
    if (cargo) {
      const cargoSlug = slug(cargo);
      if (cargoSlug) parts.push(cargoSlug);
    }
    return `${parts.join('-')}.pdf`;
  }

  private async loadLogoImage(url: string): Promise<{ dataUrl: string; ratio: number } | null> {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const blob = await response.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const ratio = await new Promise<number>(resolve => {
        const img = new Image();
        img.onload = () => resolve(img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1);
        img.onerror = () => resolve(1);
        img.src = dataUrl;
      });

      return { dataUrl, ratio };
    } catch {
      return null;
    }
  }
}

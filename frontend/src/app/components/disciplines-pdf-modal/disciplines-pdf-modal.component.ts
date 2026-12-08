import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  DisciplinesPdfService,
  DisciplinesPdfMetadata,
  DisciplinesPdfOptions,
  TacticalDiscipline
} from '../../services/disciplines-pdf.service';

export type ScopeOption = 'todas' | 'tela' | 'especificas' | 'basicas';

@Component({
  selector: 'app-disciplines-pdf-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div *ngIf="isOpen"
         class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn"
         style="background: rgba(10, 12, 20, 0.70); backdrop-filter: blur(8px);"
         (click)="close()">
      <div class="neo-raised rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden bg-white dark:bg-[#1e293b] border border-[var(--outline-variant)] dark:border-[#334155] my-auto flex flex-col max-h-[92vh]"
           (click)="$event.stopPropagation()">

        <!-- ================= HEADER ================= -->
        <div class="flex items-center justify-between px-5 sm:px-6 pt-5 pb-4 border-b border-[var(--outline-variant)]/50 dark:border-[#334155] bg-slate-50 dark:bg-[#1e293b] shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#433fe5] to-[#7c3aed] text-white flex items-center justify-center shadow-md shrink-0">
              <span class="material-symbols-outlined !text-[22px]">picture_as_pdf</span>
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h2 class="text-sm sm:text-base font-black text-[var(--on-surface)]">
                  Gerador de PDF — Tabela Tática
                </h2>
                <span class="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] inline-flex items-center gap-1">
                  <span class="material-symbols-outlined !text-[12px]">
                    {{ options.orientation === 'landscape' ? 'crop_landscape' : 'crop_portrait' }}
                  </span>
                  {{ options.orientation === 'landscape' ? 'A4 Horizontal' : 'A4 Vertical' }}
                </span>
              </div>
              <p class="text-[11px] font-semibold text-[var(--on-surface-variant)] mt-0.5">
                Configure a orientação e a estrutura do Mapa das Disciplinas (3 camadas)
              </p>
            </div>
          </div>

          <button (click)="close()" [disabled]="isGenerating"
                  class="w-8 h-8 rounded-full neo-raised flex items-center justify-center text-[var(--on-surface-variant)] hover:text-red-500 transition-colors cursor-pointer disabled:opacity-40"
                  title="Fechar">
            <span class="material-symbols-outlined !text-[18px]">close</span>
          </button>
        </div>

        <!-- ================= BODY ================= -->
        <div class="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">

          <!-- Live Preview Strip -->
          <div class="rounded-2xl p-4 bg-gradient-to-r from-[#433fe5]/8 via-[#7c3aed]/8 to-transparent border border-[var(--primary)]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <div class="rounded-lg border-2 border-[var(--primary)]/60 bg-white dark:bg-[#0f172a] flex flex-col justify-center items-center px-1 shadow-xs shrink-0 transition-all duration-200"
                   [ngClass]="options.orientation === 'landscape' ? 'w-12 h-9' : 'w-9 h-12'">
                <div class="w-full h-1 bg-[var(--primary)] rounded-full mb-1"></div>
                <div class="w-full grid grid-cols-4 gap-0.5">
                  <div class="h-1 bg-slate-300 dark:bg-slate-600 rounded-xs"></div>
                  <div class="h-1 bg-slate-300 dark:bg-slate-600 rounded-xs col-span-2"></div>
                  <div class="h-1 bg-slate-300 dark:bg-slate-600 rounded-xs"></div>
                </div>
                <div class="w-full grid grid-cols-4 gap-0.5 mt-0.5">
                  <div class="h-1 bg-slate-200 dark:bg-slate-700 rounded-xs"></div>
                  <div class="h-1 bg-slate-200 dark:bg-slate-700 rounded-xs col-span-2"></div>
                  <div class="h-1 bg-slate-200 dark:bg-slate-700 rounded-xs"></div>
                </div>
              </div>
              <div>
                <p class="text-xs font-extrabold text-[var(--on-surface)]">
                  {{ options.orientation === 'landscape' ? 'Orientação Horizontal (Paisagem • 297 × 210 mm)' : 'Orientação Vertical (Retrato • 210 × 297 mm)' }}
                </p>
                <p class="text-[11px] text-[var(--on-surface-variant)] font-medium">
                  {{ previewCounts.disciplines }} disciplinas • {{ previewCounts.topics }} tópicos • {{ previewCounts.subtopics }} assuntos selecionados
                </p>
              </div>
            </div>

            <span class="text-[10px] font-black px-2.5 py-1 rounded-lg bg-white dark:bg-[#0f172a] border border-[var(--outline-variant)]/60 text-[var(--primary)] self-start sm:self-center shrink-0">
              {{ options.includeStudyColumns ? '9 colunas (Impressão)' : '5 colunas (Padrão)' }}
            </span>
          </div>

          <!-- 0. Orientação da Página (Horizontal vs Vertical) -->
          <div class="space-y-2">
            <label class="text-xs font-extrabold text-[var(--on-surface)] flex items-center gap-1.5">
              <span class="material-symbols-outlined !text-[16px] text-[var(--primary)]">screen_rotation</span>
              Orientação da Página
            </label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button type="button" (click)="options.orientation = 'landscape'"
                      [ngClass]="options.orientation === 'landscape' ? 'border-[var(--primary)] bg-[var(--primary)]/10 ring-1 ring-[var(--primary)]/30' : 'border-[var(--outline-variant)]/60 hover:border-[var(--primary)]/40'"
                      class="p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3">
                <span class="material-symbols-outlined !text-[20px] mt-0.5"
                      [ngClass]="options.orientation === 'landscape' ? 'text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'">
                  crop_landscape
                </span>
                <div>
                  <span class="text-xs font-extrabold text-[var(--on-surface)] block">Horizontal (Paisagem)</span>
                  <span class="text-[11px] text-[var(--on-surface-variant)] leading-snug block mt-0.5">
                    297 × 210 mm • Mais largura para colunas e leitura da tabela.
                  </span>
                </div>
              </button>

              <button type="button" (click)="options.orientation = 'portrait'"
                      [ngClass]="options.orientation === 'portrait' ? 'border-[var(--primary)] bg-[var(--primary)]/10 ring-1 ring-[var(--primary)]/30' : 'border-[var(--outline-variant)]/60 hover:border-[var(--primary)]/40'"
                      class="p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3">
                <span class="material-symbols-outlined !text-[20px] mt-0.5"
                      [ngClass]="options.orientation === 'portrait' ? 'text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'">
                  crop_portrait
                </span>
                <div>
                  <span class="text-xs font-extrabold text-[var(--on-surface)] block">Vertical (Retrato)</span>
                  <span class="text-[11px] text-[var(--on-surface-variant)] leading-snug block mt-0.5">
                    210 × 297 mm • Ideal para fichários, pranchetas e leitura em pé.
                  </span>
                </div>
              </button>
            </div>
          </div>

          <!-- 1. Escopo & Filtro de Status -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <!-- Escopo de Disciplinas -->
            <div class="space-y-2">
              <label class="text-xs font-extrabold text-[var(--on-surface)] flex items-center gap-1.5">
                <span class="material-symbols-outlined !text-[16px] text-[var(--primary)]">filter_list</span>
                Escopo das Disciplinas
              </label>
              <div class="grid grid-cols-2 gap-2">
                <button type="button" (click)="scope = 'todas'"
                        [ngClass]="scope === 'todas' ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]' : 'border-[var(--outline-variant)]/60 text-[var(--on-surface-variant)] hover:border-[var(--primary)]/40'"
                        class="px-3 py-2 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer">
                  <span class="block">Todas</span>
                  <span class="text-[10px] opacity-75">{{ allDisciplines.length }} disc.</span>
                </button>

                <button type="button" *ngIf="hasScreenFilter" (click)="scope = 'tela'"
                        [ngClass]="scope === 'tela' ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]' : 'border-[var(--outline-variant)]/60 text-[var(--on-surface-variant)] hover:border-[var(--primary)]/40'"
                        class="px-3 py-2 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer">
                  <span class="block">Filtro Atual</span>
                  <span class="text-[10px] opacity-75">{{ screenFilteredDisciplines.length }} disc.</span>
                </button>

                <button type="button" (click)="scope = 'especificas'"
                        [ngClass]="scope === 'especificas' ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]' : 'border-[var(--outline-variant)]/60 text-[var(--on-surface-variant)] hover:border-[var(--primary)]/40'"
                        class="px-3 py-2 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer">
                  <span class="block">Específicas</span>
                  <span class="text-[10px] opacity-75">{{ specificCount }} disc.</span>
                </button>

                <button type="button" (click)="scope = 'basicas'"
                        [ngClass]="scope === 'basicas' ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]' : 'border-[var(--outline-variant)]/60 text-[var(--on-surface-variant)] hover:border-[var(--primary)]/40'"
                        class="px-3 py-2 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer">
                  <span class="block">Básicas</span>
                  <span class="text-[10px] opacity-75">{{ basicCount }} disc.</span>
                </button>
              </div>
            </div>

            <!-- Filtro de Status dos Assuntos -->
            <div class="space-y-2">
              <label class="text-xs font-extrabold text-[var(--on-surface)] flex items-center gap-1.5">
                <span class="material-symbols-outlined !text-[16px] text-[var(--primary)]">checklist</span>
                Status dos Assuntos
              </label>
              <div class="space-y-1.5">
                <button type="button" (click)="options.statusFilter = 'todos'"
                        [ngClass]="options.statusFilter === 'todos' ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]' : 'border-[var(--outline-variant)]/60 text-[var(--on-surface-variant)] hover:border-[var(--primary)]/40'"
                        class="w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer">
                  <span>Todos os assuntos</span>
                  <span class="material-symbols-outlined !text-[16px]" *ngIf="options.statusFilter === 'todos'">check_circle</span>
                </button>
                <button type="button" (click)="options.statusFilter = 'pendentes'"
                        [ngClass]="options.statusFilter === 'pendentes' ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]' : 'border-[var(--outline-variant)]/60 text-[var(--on-surface-variant)] hover:border-[var(--primary)]/40'"
                        class="w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer">
                  <span>Apenas pendentes (a estudar)</span>
                  <span class="material-symbols-outlined !text-[16px]" *ngIf="options.statusFilter === 'pendentes'">check_circle</span>
                </button>
                <button type="button" (click)="options.statusFilter = 'concluidos'"
                        [ngClass]="options.statusFilter === 'concluidos' ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]' : 'border-[var(--outline-variant)]/60 text-[var(--on-surface-variant)] hover:border-[var(--primary)]/40'"
                        class="w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer">
                  <span>Apenas concluídos</span>
                  <span class="material-symbols-outlined !text-[16px]" *ngIf="options.statusFilter === 'concluidos'">check_circle</span>
                </button>
              </div>
            </div>
          </div>

          <!-- 2. Modo do Checklist -->
          <div class="space-y-2">
            <label class="text-xs font-extrabold text-[var(--on-surface)] flex items-center gap-1.5">
              <span class="material-symbols-outlined !text-[16px] text-[var(--primary)]">fact_check</span>
              Modo do Checklist
            </label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button type="button" (click)="options.checklistMode = 'progress'"
                      [ngClass]="options.checklistMode === 'progress' ? 'border-[var(--primary)] bg-[var(--primary)]/10 ring-1 ring-[var(--primary)]/30' : 'border-[var(--outline-variant)]/60 hover:border-[var(--primary)]/40'"
                      class="p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3">
                <span class="material-symbols-outlined !text-[20px] mt-0.5"
                      [ngClass]="options.checklistMode === 'progress' ? 'text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'">
                  task_alt
                </span>
                <div>
                  <span class="text-xs font-extrabold text-[var(--on-surface)] block">Com Progresso Atual</span>
                  <span class="text-[11px] text-[var(--on-surface-variant)] leading-snug block mt-0.5">
                    Exibe itens concluídos marcados em verde e percentuais de avanço.
                  </span>
                </div>
              </button>

              <button type="button" (click)="options.checklistMode = 'blank'"
                      [ngClass]="options.checklistMode === 'blank' ? 'border-[var(--primary)] bg-[var(--primary)]/10 ring-1 ring-[var(--primary)]/30' : 'border-[var(--outline-variant)]/60 hover:border-[var(--primary)]/40'"
                      class="p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3">
                <span class="material-symbols-outlined !text-[20px] mt-0.5"
                      [ngClass]="options.checklistMode === 'blank' ? 'text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'">
                  print
                </span>
                <div>
                  <span class="text-xs font-extrabold text-[var(--on-surface)] block">Em Branco para Impressão</span>
                  <span class="text-[11px] text-[var(--on-surface-variant)] leading-snug block mt-0.5">
                    Caixas limpas sem marcações para imprimir e preencher à caneta.
                  </span>
                </div>
              </button>
            </div>
          </div>

          <!-- 3. Estrutura & Detalhes do Layout -->
          <div class="space-y-2">
            <label class="text-xs font-extrabold text-[var(--on-surface)] flex items-center gap-1.5">
              <span class="material-symbols-outlined !text-[16px] text-[var(--primary)]">tune</span>
              Estrutura e Colunas do PDF
            </label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label class="flex items-start gap-2.5 p-3 rounded-xl border border-[var(--outline-variant)]/60 hover:border-[var(--primary)]/40 cursor-pointer transition-all bg-[var(--surface-container-low)]/50">
                <input type="checkbox" [(ngModel)]="options.includeSummary"
                       class="w-4 h-4 mt-0.5 accent-[var(--primary)] rounded cursor-pointer shrink-0">
                <div>
                  <span class="text-xs font-bold text-[var(--on-surface)] block">Resumo Executivo Inicial</span>
                  <span class="text-[10px] text-[var(--on-surface-variant)] block">Tabela macro com peso, tempo e progresso por disciplina.</span>
                </div>
              </label>

              <label class="flex items-start gap-2.5 p-3 rounded-xl border border-[var(--outline-variant)]/60 hover:border-[var(--primary)]/40 cursor-pointer transition-all bg-[var(--surface-container-low)]/50">
                <input type="checkbox" [(ngModel)]="options.includeStudyColumns"
                       class="w-4 h-4 mt-0.5 accent-[var(--primary)] rounded cursor-pointer shrink-0">
                <div>
                  <span class="text-xs font-bold text-[var(--on-surface)] block">Colunas de Controle Impresso</span>
                  <span class="text-[10px] text-[var(--on-surface-variant)] block">Adiciona Teoria, Rev. 1, Rev. 2 e Questões na tabela.</span>
                </div>
              </label>

              <label class="flex items-start gap-2.5 p-3 rounded-xl border border-[var(--outline-variant)]/60 hover:border-[var(--primary)]/40 cursor-pointer transition-all bg-[var(--surface-container-low)]/50">
                <input type="checkbox" [(ngModel)]="options.includeJustifications"
                       class="w-4 h-4 mt-0.5 accent-[var(--primary)] rounded cursor-pointer shrink-0">
                <div>
                  <span class="text-xs font-bold text-[var(--on-surface)] block">Justificativas dos Assuntos</span>
                  <span class="text-[10px] text-[var(--on-surface-variant)] block">Exibe observações e notas estratégicas dos subtópicos.</span>
                </div>
              </label>

              <label class="flex items-start gap-2.5 p-3 rounded-xl border border-[var(--outline-variant)]/60 hover:border-[var(--primary)]/40 cursor-pointer transition-all bg-[var(--surface-container-low)]/50">
                <input type="checkbox" [(ngModel)]="options.pageBreakPerDiscipline"
                       class="w-4 h-4 mt-0.5 accent-[var(--primary)] rounded cursor-pointer shrink-0">
                <div>
                  <span class="text-xs font-bold text-[var(--on-surface)] block">Nova Página por Disciplina</span>
                  <span class="text-[10px] text-[var(--on-surface-variant)] block">Ideal para organizar separadamente em fichário ou caderno.</span>
                </div>
              </label>
            </div>
          </div>

          <!-- Mensagem de Status / Feedback -->
          <div *ngIf="feedbackMessage"
               [ngClass]="feedbackType === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'"
               class="rounded-xl p-3 border text-xs font-bold flex items-center gap-2">
            <span class="material-symbols-outlined !text-[18px]">
              {{ feedbackType === 'error' ? 'error' : 'check_circle' }}
            </span>
            <span>{{ feedbackMessage }}</span>
          </div>
        </div>

        <!-- ================= FOOTER ================= -->
        <div class="px-5 sm:px-6 py-4 border-t border-[var(--outline-variant)]/50 dark:border-[#334155] bg-slate-50/70 dark:bg-[#0f172a]/50 flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <button type="button" (click)="close()" [disabled]="isGenerating"
                  class="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold border border-[var(--outline-variant)] text-[var(--on-surface-variant)] hover:border-[var(--primary)] transition-all cursor-pointer disabled:opacity-50">
            Fechar
          </button>

          <div class="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
            <button type="button"
                    (click)="generate('preview')"
                    [disabled]="isGenerating || previewCounts.subtopics === 0"
                    class="w-full sm:w-auto btn-neo px-4 py-2.5 rounded-xl text-xs font-extrabold text-[var(--on-surface)] hover:text-[var(--primary)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50">
              <span class="material-symbols-outlined !text-[17px]" [class.animate-spin]="isGenerating && activeAction === 'preview'">
                {{ isGenerating && activeAction === 'preview' ? 'sync' : 'open_in_new' }}
              </span>
              <span>{{ isGenerating && activeAction === 'preview' ? 'Gerando...' : 'Visualizar PDF' }}</span>
            </button>

            <button type="button"
                    (click)="generate('download')"
                    [disabled]="isGenerating || previewCounts.subtopics === 0"
                    class="w-full sm:w-auto btn-mesh px-5 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-md hover:scale-[1.01] transition-all cursor-pointer disabled:opacity-50">
              <span class="material-symbols-outlined !text-[18px]" [class.animate-spin]="isGenerating && activeAction === 'download'">
                {{ isGenerating && activeAction === 'download' ? 'sync' : 'download' }}
              </span>
              <span>
                {{ isGenerating && activeAction === 'download'
                    ? 'Gerando PDF...'
                    : (options.orientation === 'landscape' ? 'Baixar PDF Horizontal' : 'Baixar PDF Vertical') }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class DisciplinesPdfModalComponent implements OnChanges {
  private pdfService = inject(DisciplinesPdfService);

  @Input() isOpen = false;
  @Input() allDisciplines: TacticalDiscipline[] = [];
  @Input() screenFilteredDisciplines: TacticalDiscipline[] = [];
  @Input() checkedItems: Record<string, boolean> = {};
  @Input() metadata: DisciplinesPdfMetadata = { concursoName: 'Edital Oficial' };
  @Input() currentCategoryFilter: 'todas' | 'basicas' | 'especificas' = 'todas';
  @Input() currentStatusFilter: 'todos' | 'pendentes' | 'concluidos' = 'todos';
  @Input() currentSearchQuery = '';

  @Output() closed = new EventEmitter<void>();

  scope: ScopeOption = 'todas';
  options: DisciplinesPdfOptions = {
    orientation: 'landscape',
    checklistMode: 'progress',
    includeSummary: true,
    includeJustifications: true,
    includeStudyColumns: false,
    pageBreakPerDiscipline: false,
    statusFilter: 'todos',
    outputAction: 'download'
  };

  isGenerating = false;
  activeAction: 'download' | 'preview' = 'download';
  feedbackMessage = '';
  feedbackType: 'success' | 'error' = 'success';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen']?.currentValue === true) {
      this.feedbackMessage = '';
      this.options.statusFilter = this.currentStatusFilter || 'todos';
      if (this.hasScreenFilter) {
        this.scope = 'tela';
      } else {
        this.scope = 'todas';
      }
    }
  }

  get hasScreenFilter(): boolean {
    return this.currentCategoryFilter !== 'todas' || !!this.currentSearchQuery.trim();
  }

  get basicCount(): number {
    return this.allDisciplines.filter(d => d.isBasica).length;
  }

  get specificCount(): number {
    return this.allDisciplines.filter(d => !d.isBasica).length;
  }

  private getSelectedDisciplines(): TacticalDiscipline[] {
    if (this.scope === 'tela') return this.screenFilteredDisciplines;
    if (this.scope === 'basicas') return this.allDisciplines.filter(d => d.isBasica);
    if (this.scope === 'especificas') return this.allDisciplines.filter(d => !d.isBasica);
    return this.allDisciplines;
  }

  get previewCounts(): { disciplines: number; topics: number; subtopics: number } {
    const selected = this.getSelectedDisciplines();
    let disciplines = 0;
    let topics = 0;
    let subtopics = 0;

    for (const disc of selected) {
      let discTopics = 0;
      for (const topic of disc.camada_2_topicos || []) {
        const subs = topic.camada_3_subtopicos || [];
        if (subs.length === 0) {
          const done = this.isTopicDone(disc.nome, topic);
          if (this.matchesStatus(done)) {
            discTopics++;
            subtopics++;
          }
        } else {
          const matching = subs.filter(s => this.matchesStatus(!!this.checkedItems[`${disc.nome}::${topic.nome}::${s.nome}`]));
          if (matching.length > 0) {
            discTopics++;
            subtopics += matching.length;
          }
        }
      }
      if (discTopics > 0) {
        disciplines++;
        topics += discTopics;
      }
    }

    return { disciplines, topics, subtopics };
  }

  private isTopicDone(discName: string, topic: any): boolean {
    if (this.checkedItems[`${discName}::${topic.nome}::__TOPIC__`]) return true;
    const subs = topic.camada_3_subtopicos || [];
    return subs.length > 0 && subs.every((s: any) => !!this.checkedItems[`${discName}::${topic.nome}::${s.nome}`]);
  }

  private matchesStatus(done: boolean): boolean {
    if (this.options.statusFilter === 'pendentes') return !done;
    if (this.options.statusFilter === 'concluidos') return done;
    return true;
  }

  private buildFilterSummary(): string | undefined {
    const parts: string[] = [];
    if (this.scope === 'basicas') parts.push('Apenas Básicas');
    else if (this.scope === 'especificas') parts.push('Apenas Específicas');
    else if (this.scope === 'tela') {
      if (this.currentCategoryFilter === 'basicas') parts.push('Apenas Básicas');
      if (this.currentCategoryFilter === 'especificas') parts.push('Apenas Específicas');
      if (this.currentSearchQuery.trim()) parts.push(`Busca: "${this.currentSearchQuery.trim()}"`);
    }

    if (this.options.statusFilter === 'pendentes') parts.push('Apenas Pendentes');
    if (this.options.statusFilter === 'concluidos') parts.push('Apenas Concluídos');

    return parts.length > 0 ? parts.join(' • ') : undefined;
  }

  async generate(action: 'download' | 'preview'): Promise<void> {
    if (this.isGenerating || this.previewCounts.subtopics === 0) return;

    this.isGenerating = true;
    this.activeAction = action;
    this.feedbackMessage = '';

    try {
      const result = await this.pdfService.generateTacticalTablePdf({
        disciplines: this.getSelectedDisciplines(),
        checkedItems: this.checkedItems,
        metadata: {
          ...this.metadata,
          activeFilterSummary: this.buildFilterSummary()
        },
        options: {
          ...this.options,
          outputAction: action
        }
      });

      this.feedbackType = 'success';
      this.feedbackMessage = action === 'download'
        ? `PDF gerado com sucesso (${result.totalPages} ${result.totalPages === 1 ? 'página' : 'páginas'} • ${result.totalItems} assuntos): ${result.filename}`
        : `Pré-visualização aberta em nova aba (${result.totalPages} ${result.totalPages === 1 ? 'página' : 'páginas'} • ${result.totalItems} assuntos).`;
    } catch (err) {
      console.error('Erro ao gerar PDF do Mapa das Disciplinas:', err);
      this.feedbackType = 'error';
      this.feedbackMessage = 'Não foi possível gerar o PDF. Tente novamente em instantes.';
    } finally {
      this.isGenerating = false;
    }
  }

  close(): void {
    if (!this.isGenerating) {
      this.closed.emit();
    }
  }
}

import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { APP_CONFIG } from '../../../core/services/config/config.token';
import { ExportService } from '../../../core/services/export/export.service';
import { DateTimeService } from '../../../core/services/datetime/datetime.service';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

interface ModelPricing {
  provider: string;
  model: string;
  inputPer1M: number;
  outputPer1M: number;
  notes?: string;
}

@Component({
  selector: 'app-ai-usage',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    InputTextModule,
    InputNumberModule,
    TagModule,
    ToastModule
  ],
  providers: [MessageService],
  templateUrl: './ai-usage.component.html',
  styleUrl: './ai-usage.component.scss'
})
export class AiUsageComponent implements OnInit {
  private http = inject(HttpClient);
  private config: any = inject(APP_CONFIG);
  private exportService = inject(ExportService);
  private dateTimeService = inject(DateTimeService);
  private messageService = inject(MessageService);

  loading = signal<boolean>(false);
  activeTab = signal<'models' | 'operations' | 'logs' | 'calculator'>('models');
  reportRunDate = signal<string>('');

  // Filters
  startDate = signal<string>('');
  endDate = signal<string>('');
  selectedProvider = signal<string>('all');
  selectedModel = signal<string>('all');
  selectedOperation = signal<string>('all');

  // Data from API
  activeConfig = signal<{
    provider: string;
    modelName: string;
    embedModelName: string;
    usdToInrRate: number;
    pricing: ModelPricing;
  } | null>(null);

  pricingTable = signal<ModelPricing[]>([]);

  totals = signal({
    totalRequests: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    totalCostUsd: 0,
    totalCostInr: 0,
    avgTokensPerRequest: 0,
    avgCostPerRequestUsd: 0,
    avgCostPerRequestInr: 0
  });

  historicalEstimate = signal<{
    processedCirculars: number;
    aiTasks: number;
    estimatedPromptTokens: number;
    estimatedCompletionTokens: number;
    estimatedTotalTokens: number;
    estimatedCostUsd: number;
    estimatedCostInr: number;
    note: string;
  } | null>(null);

  byModel = signal<any[]>([]);
  byOperation = signal<any[]>([]);
  logs = signal<any[]>([]);

  // Interactive Cost Calculator
  calcProvider = signal<string>('openai');
  calcModel = signal<string>('gpt-4o-mini');
  calcCircularCount = signal<number>(100);
  calcInputTokensPerCircular = signal<number>(3500);
  calcOutputTokensPerCircular = signal<number>(450);
  calcUsdRate = signal<number>(84.5);

  // Dynamic lists from backend API
  availableProviders = signal<string[]>([]);
  availableOperations = signal<string[]>([]);

  providerOptions = computed(() => {
    const labelMap: Record<string, string> = {
      openai: 'OpenAI',
      groq: 'Groq',
      ollama: 'Ollama (Local)',
      gemini: 'Google Gemini',
      anthropic: 'Anthropic'
    };
    return [
      { label: 'All Providers', value: 'all' },
      ...this.availableProviders().map((p) => ({
        label: labelMap[p.toLowerCase()] || p.toUpperCase(),
        value: p.toLowerCase()
      }))
    ];
  });

  calcProviderOptions = computed(() => {
    const labelMap: Record<string, string> = {
      openai: 'OpenAI',
      groq: 'Groq',
      ollama: 'Ollama (Local)',
      gemini: 'Google Gemini',
      anthropic: 'Anthropic'
    };
    return this.availableProviders().map((p) => ({
      label: labelMap[p.toLowerCase()] || p.toUpperCase(),
      value: p.toLowerCase()
    }));
  });

  operationOptions = computed(() => [
    { label: 'All Operations', value: 'all' },
    ...this.availableOperations().map((op) => ({
      label: this.formatOperation(op),
      value: op
    }))
  ]);

  modelFilterOptions = computed(() => {
    const prov = this.selectedProvider().toLowerCase();
    const models = new Set<string>();
    for (const p of this.pricingTable()) {
      if (prov === 'all' || String(p.provider || '').toLowerCase() === prov) {
        models.add(p.model);
      }
    }
    for (const m of this.byModel()) {
      if (m.modelName && (prov === 'all' || String(m.provider || '').toLowerCase() === prov)) {
        models.add(m.modelName);
      }
    }
    return [
      { label: 'All Models', value: 'all' },
      ...Array.from(models).map((m) => ({ label: m, value: m }))
    ];
  });

  calcModelOptions = computed(() => {
    const prov = this.calcProvider().toLowerCase();
    return this.pricingTable()
      .filter((p) => !prov || String(p.provider || '').toLowerCase() === prov)
      .map((p) => ({
        label: `${p.model} ($${p.inputPer1M} / $${p.outputPer1M} per 1M)`,
        value: p.model
      }));
  });

  calcResult = computed(() => {
    const selected = this.pricingTable().find((p) => p.model === this.calcModel()) || {
      provider: 'openai',
      model: this.calcModel(),
      inputPer1M: 0.15,
      outputPer1M: 0.6
    };
    const count = Math.max(0, Number(this.calcCircularCount() || 0));
    const inPer = Math.max(0, Number(this.calcInputTokensPerCircular() || 0));
    const outPer = Math.max(0, Number(this.calcOutputTokensPerCircular() || 0));
    const rate = Math.max(1, Number(this.calcUsdRate() || 84.5));

    const totalInput = count * inPer;
    const totalOutput = count * outPer;
    const totalTokens = totalInput + totalOutput;
    const usd = (totalInput / 1_000_000) * selected.inputPer1M + (totalOutput / 1_000_000) * selected.outputPer1M;
    const inr = usd * rate;
    const perCircularInr = count > 0 ? inr / count : 0;

    return {
      pricing: selected,
      totalInput,
      totalOutput,
      totalTokens,
      costUsd: Number(usd.toFixed(6)),
      costInr: Number(inr.toFixed(2)),
      perCircularInr: Number(perCircularInr.toFixed(4))
    };
  });

  ngOnInit() {
    this.reportRunDate.set(this.dateTimeService.formatDateTimeDisplay(new Date()));
    this.loadSummary();
  }

  loadSummary() {
    this.loading.set(true);
    let params = new HttpParams().set('_t', String(Date.now()));
    if (this.startDate()) params = params.set('startDate', this.startDate());
    if (this.endDate()) params = params.set('endDate', this.endDate());
    if (this.selectedProvider() !== 'all') params = params.set('provider', this.selectedProvider());
    if (this.selectedModel() !== 'all') params = params.set('model', this.selectedModel());
    if (this.selectedOperation() !== 'all') params = params.set('operation', this.selectedOperation());

    this.http.get<any>(`${this.config.apiUrl}/ai-usage/summary`, { params }).subscribe({
      next: (res) => {
        this.activeConfig.set(res.config || null);
        this.pricingTable.set(Array.isArray(res.pricingTable) ? res.pricingTable : []);
        this.availableProviders.set(Array.isArray(res.providers) ? res.providers : []);
        this.availableOperations.set(Array.isArray(res.operations) ? res.operations : []);
        this.totals.set(res.totals || this.totals());
        this.historicalEstimate.set(res.historicalEstimate || null);
        this.byModel.set(Array.isArray(res.byModel) ? res.byModel : []);
        this.byOperation.set(Array.isArray(res.byOperation) ? res.byOperation : []);
        this.logs.set(Array.isArray(res.logs) ? res.logs : []);

        // Initialize calculator defaults once from active backend config
        if (this.calcModel() === 'gpt-4o-mini' && res.config?.provider) {
          this.calcProvider.set(String(res.config.provider).toLowerCase());
        }
        if (res.config?.modelName && !this.pricingTable().some((p) => p.model === this.calcModel() && p.provider.toLowerCase() === this.calcProvider().toLowerCase())) {
          this.calcModel.set(res.config.modelName);
        }
        if (res.config?.usdToInrRate) {
          this.calcUsdRate.set(Number(res.config.usdToInrRate));
        }

        this.reportRunDate.set(this.dateTimeService.formatDateTimeDisplay(new Date()));
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to load AI usage report.'
        });
      }
    });
  }

  onProviderFilterChange(provider: string) {
    const nextProv = String(provider || 'all').toLowerCase();
    this.selectedProvider.set(nextProv);
    // Reset model if current model doesn't belong to newly selected provider
    const validModel = this.pricingTable().some(
      (p) => (nextProv === 'all' || p.provider.toLowerCase() === nextProv) && p.model === this.selectedModel()
    );
    if (!validModel) {
      this.selectedModel.set('all');
    }
    this.loadSummary();
  }

  onCalcProviderChange(provider: string) {
    const nextProv = String(provider || '').toLowerCase();
    this.calcProvider.set(nextProv);
    const firstModel = this.pricingTable().find((p) => p.provider.toLowerCase() === nextProv);
    if (firstModel) {
      this.calcModel.set(firstModel.model);
    }
  }

  resetFilters() {
    this.startDate.set('');
    this.endDate.set('');
    this.selectedProvider.set('all');
    this.selectedModel.set('all');
    this.selectedOperation.set('all');
    this.loadSummary();
  }

  formatDate(val: any): string {
    if (!val) return '-';
    try {
      return this.dateTimeService.formatDateTimeDisplay(val);
    } catch {
      return String(val);
    }
  }

  formatOperation(op: string): string {
    return String(op || '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  exportExcel() {
    const logRows = this.logs();
    const modelRows = this.byModel();
    const t = this.totals();

    if (logRows.length > 0) {
      this.exportService.exportToExcel(
        logRows.map((r, idx) => ({
          sr_no: idx + 1,
          date: this.formatDate(r.createdAt),
          circular_ref: r.circularRef || '-',
          provider: String(r.provider || '').toUpperCase(),
          model: r.modelName,
          operation: this.formatOperation(r.operation),
          prompt_tokens: r.promptTokens,
          completion_tokens: r.completionTokens,
          total_tokens: r.totalTokens,
          cost_usd: r.costUsd,
          cost_inr: r.costInr,
          source: r.isEstimated ? 'Estimated' : 'Exact Usage'
        })),
        [
          { field: 'sr_no', header: 'SR. NO.' },
          { field: 'date', header: 'DATE & TIME' },
          { field: 'circular_ref', header: 'CIRCULAR REF.' },
          { field: 'provider', header: 'PROVIDER' },
          { field: 'model', header: 'MODEL' },
          { field: 'operation', header: 'OPERATION' },
          { field: 'prompt_tokens', header: 'INPUT TOKENS' },
          { field: 'completion_tokens', header: 'OUTPUT TOKENS' },
          { field: 'total_tokens', header: 'TOTAL TOKENS' },
          { field: 'cost_usd', header: 'COST (USD)' },
          { field: 'cost_inr', header: 'COST (INR)' },
          { field: 'source', header: 'SOURCE' }
        ],
        'ai_usage_and_cost_report',
        [
          'AI Model Usage & Cost Report',
          `Total Requests: ${t.totalRequests} | Total Tokens: ${t.totalTokens.toLocaleString()} | Cost: $${t.totalCostUsd.toFixed(4)} / Rs. ${t.totalCostInr.toFixed(2)}`,
          `Report Run Date: ${this.reportRunDate()}`
        ]
      );
      return;
    }

    // Export historical baseline if no live logs yet
    const h = this.historicalEstimate();
    if (h) {
      this.exportService.exportToExcel(
        [
          {
            provider: String(this.activeConfig()?.provider || '').toUpperCase(),
            model: this.activeConfig()?.modelName || '-',
            processed_circulars: h.processedCirculars,
            ai_tasks: h.aiTasks,
            est_prompt_tokens: h.estimatedPromptTokens,
            est_completion_tokens: h.estimatedCompletionTokens,
            est_total_tokens: h.estimatedTotalTokens,
            est_cost_usd: h.estimatedCostUsd,
            est_cost_inr: h.estimatedCostInr
          }
        ],
        [
          { field: 'provider', header: 'PROVIDER' },
          { field: 'model', header: 'MODEL' },
          { field: 'processed_circulars', header: 'PROCESSED CIRCULARS' },
          { field: 'ai_tasks', header: 'AI TASKS' },
          { field: 'est_prompt_tokens', header: 'EST. INPUT TOKENS' },
          { field: 'est_completion_tokens', header: 'EST. OUTPUT TOKENS' },
          { field: 'est_total_tokens', header: 'EST. TOTAL TOKENS' },
          { field: 'est_cost_usd', header: 'EST. COST (USD)' },
          { field: 'est_cost_inr', header: 'EST. COST (INR)' }
        ],
        'ai_usage_baseline_estimate',
        [
          'AI Model Usage & Cost Report (Historical Estimate)',
          h.note,
          `Report Run Date: ${this.reportRunDate()}`
        ]
      );
    } else if (modelRows.length === 0) {
      this.messageService.add({ severity: 'info', summary: 'No Data', detail: 'No AI usage records to export.' });
    }
  }

  printReport() {
    const t = this.totals();
    const cfg = this.activeConfig();
    const h = this.historicalEstimate();
    const escapeHtml = (v: any) =>
      String(v ?? '-').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const rowsHtml = this.logs().length > 0
      ? this.logs().map((r, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td>${escapeHtml(this.formatDate(r.createdAt))}</td>
            <td>${escapeHtml(r.circularRef)}</td>
            <td>${escapeHtml(String(r.provider || '').toUpperCase())} / ${escapeHtml(r.modelName)}</td>
            <td>${escapeHtml(this.formatOperation(r.operation))}</td>
            <td style="text-align:right;">${Number(r.promptTokens).toLocaleString()}</td>
            <td style="text-align:right;">${Number(r.completionTokens).toLocaleString()}</td>
            <td style="text-align:right;font-weight:700;">${Number(r.totalTokens).toLocaleString()}</td>
            <td style="text-align:right;">$${Number(r.costUsd).toFixed(5)}</td>
            <td style="text-align:right;font-weight:700;">₹${Number(r.costInr).toFixed(2)}</td>
          </tr>
        `).join('')
      : h
        ? `<tr>
            <td colspan="5"><strong>Historical Baseline Estimate</strong> (${h.processedCirculars} processed circulars, ${h.aiTasks} tasks)</td>
            <td style="text-align:right;">${h.estimatedPromptTokens.toLocaleString()}</td>
            <td style="text-align:right;">${h.estimatedCompletionTokens.toLocaleString()}</td>
            <td style="text-align:right;font-weight:700;">${h.estimatedTotalTokens.toLocaleString()}</td>
            <td style="text-align:right;">$${h.estimatedCostUsd.toFixed(4)}</td>
            <td style="text-align:right;font-weight:700;">₹${h.estimatedCostInr.toFixed(2)}</td>
          </tr>`
        : '';

    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>AI Usage & Cost Report</title>
          <style>
            @page { size: A4 landscape; margin: 10mm; }
            * { box-sizing: border-box; }
            body { font-family: Arial, sans-serif; color: #0f172a; margin: 0; font-size: 9.5px; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .brand-row { display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid #cbd8e5; padding-bottom: 8px; margin-bottom: 8px; }
            .brand-box { background: #09233d !important; color: #fff !important; border: 2px solid #09233d; font-weight: 800; font-size: 14px; padding: 9px 16px; letter-spacing: 0.6px; box-shadow: inset 0 0 0 1000px #09233d; -webkit-text-fill-color: #fff; }
            .bank-meta { text-align: right; font-size: 9.5px; line-height: 1.45; }
            .meta { margin-bottom: 8px; font-size: 9.5px; line-height: 1.5; }
            table { width: 100%; border-collapse: collapse; table-layout: fixed; }
            thead { display: table-header-group; }
            tr { page-break-inside: avoid; break-inside: avoid; }
            th { background: #f1f5f9 !important; color: #09233d; font-size: 8.2px; font-weight: 800; text-transform: uppercase; border: 1px solid #cbd8e5; padding: 6px 4px; text-align: left; }
            td { border: 1px solid #cbd8e5; padding: 5px 4px; font-size: 8.5px; }
          </style>
        </head>
        <body>
          <div class="brand-row">
            <div class="brand-box">COMPLIANCEPRO</div>
            <div class="bank-meta">
              <div><strong>Report Date:</strong> ${escapeHtml(this.reportRunDate())}</div>
              <div><strong>Active Model:</strong> ${escapeHtml((cfg?.provider || '').toUpperCase())} &bull; ${escapeHtml(cfg?.modelName || '-')}</div>
            </div>
          </div>
          <div class="meta">
            <div><strong>Report:</strong> AI Model Usage, Token &amp; Cost Report</div>
            <div><strong>Live Totals:</strong> Requests: ${t.totalRequests} | Total Tokens: ${t.totalTokens.toLocaleString()} | Cost: $${t.totalCostUsd.toFixed(4)} (₹${t.totalCostInr.toFixed(2)})</div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:4%;text-align:center;">SR.</th>
                <th style="width:12%;">DATE &amp; TIME</th>
                <th style="width:10%;">CIRCULAR</th>
                <th style="width:15%;">PROVIDER / MODEL</th>
                <th style="width:13%;">OPERATION</th>
                <th style="width:9%;text-align:right;">INPUT</th>
                <th style="width:9%;text-align:right;">OUTPUT</th>
                <th style="width:10%;text-align:right;">TOTAL</th>
                <th style="width:9%;text-align:right;">USD</th>
                <th style="width:9%;text-align:right;">INR</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </body>
      </html>`;

    const win = window.open('', '_blank', 'width=1200,height=800');
    if (!win) {
      this.messageService.add({ severity: 'warn', summary: 'Popup Blocked', detail: 'Please allow popups to print this report.' });
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  }
}

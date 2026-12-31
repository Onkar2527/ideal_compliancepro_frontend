import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { DrawerModule } from 'primeng/drawer';
import { TooltipModule } from 'primeng/tooltip';
import { ToastModule } from 'primeng/toast';
import { DialogModule } from 'primeng/dialog';
import { Textarea } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { APP_CONFIG } from '../../core/services/config/config.token';
import { ComplianceApiService, Authority } from '../../core/services/api/compliance-api.service';

export interface CircularObligation {
  id: number;
  circular_id: number;
  obligation_code?: string | null;
  title?: string | null;
  obligation_text: string;
  source_paragraph?: string | null;
  source_page?: number | null;
  source_excerpt?: string | null;
  citation_verified: boolean;
  department_header_id?: number | null;
  header_name?: string | null;
  priority?: string | null;
  frequency?: string | null;
  deadline_text?: string | null;
  applicability_scope?: string | null;
  requires_cbs_change?: boolean;
  verification_status: 'AI_EXTRACTED' | 'CO_VERIFIED' | 'NEEDS_CLARIFICATION' | 'SUPERSEDED' | string;
  verified_by?: string | null;
  verified_at?: string | null;
  circular_title?: string | null;
  circular_reference_no?: string | null;
  circular_published_date?: string | null;
  circular_pdf_url?: string | null;
  authority_name?: string | null;
  task_count?: number;
}

@Component({
  selector: 'app-obligations',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    TagModule,
    DrawerModule,
    TooltipModule,
    ToastModule,
    DialogModule,
    Textarea
  ],
  providers: [MessageService],
  templateUrl: './obligations.component.html',
  styleUrls: ['./obligations.component.scss']
})
export class ObligationsComponent implements OnInit {
  private http = inject(HttpClient);
  private config: any = inject(APP_CONFIG);
  private api = inject(ComplianceApiService);
  private router = inject(Router);
  private messageService = inject(MessageService);

  loading = signal<boolean>(false);
  backfilling = signal<boolean>(false);
  isCco = signal<boolean>(false);
  isAdminOrCco = signal<boolean>(false);
  obligations = signal<CircularObligation[]>([]);
  totalRecords = signal<number>(0);
  page = 1;
  limit = 20;

  stats = signal({
    total: 0,
    citation_verified: 0,
    co_verified: 0,
    needs_review: 0,
    cbs_changes: 0
  });

  authorities = signal<Authority[]>([]);
  taskHeaders = signal<any[]>([]);
  circularOptions = signal<{ id: number; label: string }[]>([]);

  // Filters
  search = '';
  selectedAuthorityId: number | null = null;
  selectedCircularId: number | null = null;
  selectedHeaderId: number | null = null;
  selectedStatus: string | null = null;
  selectedPriority: string | null = null;
  onlyCbsChanges = false;

  statusOptions = [
    { label: 'AI Extracted', value: 'AI_EXTRACTED' },
    { label: 'CCO Verified', value: 'CCO_VERIFIED' },
    { label: 'Needs Clarification', value: 'NEEDS_CLARIFICATION' },
    { label: 'Superseded', value: 'SUPERSEDED' }
  ];

  priorityOptions = [
    { label: 'Critical', value: 'Critical' },
    { label: 'High', value: 'High' },
    { label: 'Medium', value: 'Medium' },
    { label: 'Low', value: 'Low' }
  ];

  // Source Drawer
  sourceDrawerOpen = signal<boolean>(false);
  selectedObligation = signal<CircularObligation | null>(null);

  // Add/Edit Dialog
  editDialogOpen = signal<boolean>(false);
  editingId: number | null = null;
  formModel: Partial<CircularObligation> = {
    priority: 'Medium',
    frequency: 'One-time',
    requires_cbs_change: false
  };

  ngOnInit(): void {
    try {
      const user = JSON.parse(sessionStorage.getItem('user') || '{}');
      const role = String(user?.role || '').toLowerCase().trim();
      const cco = role === 'cco' || role === 'cco_reviewer';
      this.isCco.set(cco);
      this.isAdminOrCco.set(cco || role === 'admin');
    } catch {
      this.isCco.set(false);
      this.isAdminOrCco.set(false);
    }
    this.loadMasters();
    this.loadStats();
    this.loadObligations();
  }

  loadMasters(): void {
    this.api.getAuthorities().subscribe({ next: (res) => this.authorities.set(res || []), error: () => {} });
    this.api.getTaskHeaders().subscribe({ next: (res) => this.taskHeaders.set(res || []), error: () => {} });
    this.api.getCirculars({ page: 1, limit: 100 }).subscribe({
      next: (res: any) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        this.circularOptions.set(
          list.map((c: any) => ({
            id: Number(c.id),
            label: `${c.reference_no ? c.reference_no + ' — ' : ''}${c.title}`
          }))
        );
      },
      error: () => {}
    });
  }

  loadStats(): void {
    this.http.get<any>(`${this.config.apiUrl}/obligations/stats`).subscribe({
      next: (res) => {
        if (res) this.stats.set(res);
      },
      error: () => {}
    });
  }

  loadObligations(): void {
    this.loading.set(true);
    let params = new HttpParams().set('page', String(this.page)).set('limit', String(this.limit));
    if (this.search.trim()) params = params.set('search', this.search.trim());
    if (this.selectedAuthorityId) params = params.set('authority_id', String(this.selectedAuthorityId));
    if (this.selectedCircularId) params = params.set('circular_id', String(this.selectedCircularId));
    if (this.selectedHeaderId) params = params.set('header_id', String(this.selectedHeaderId));
    if (this.selectedStatus) params = params.set('verification_status', this.selectedStatus);
    if (this.selectedPriority) params = params.set('priority', this.selectedPriority);
    if (this.onlyCbsChanges) params = params.set('requires_cbs_change', 'true');

    this.http.get<{ data: CircularObligation[]; total: number }>(`${this.config.apiUrl}/obligations`, { params }).subscribe({
      next: (res) => {
        this.obligations.set(res?.data || []);
        this.totalRecords.set(res?.total || 0);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'warn',
          summary: 'Backend Update Pending',
          detail: 'Could not reach /obligations API yet. Restart/deploy the updated backend build.'
        });
      }
    });
  }

  applyFilters(): void {
    this.page = 1;
    this.loadObligations();
  }

  filterByStat(mode: 'all' | 'verified' | 'review' | 'cbs'): void {
    this.selectedStatus = null;
    this.onlyCbsChanges = false;
    if (mode === 'verified') this.selectedStatus = 'CCO_VERIFIED';
    if (mode === 'review') this.selectedStatus = 'NEEDS_CLARIFICATION';
    if (mode === 'cbs') this.onlyCbsChanges = true;
    this.applyFilters();
  }

  clearFilters(): void {
    this.search = '';
    this.selectedAuthorityId = null;
    this.selectedCircularId = null;
    this.selectedHeaderId = null;
    this.selectedStatus = null;
    this.selectedPriority = null;
    this.onlyCbsChanges = false;
    this.applyFilters();
  }

  openSourceDrawer(obl: CircularObligation): void {
    this.selectedObligation.set(obl);
    this.sourceDrawerOpen.set(true);
  }

  openPdfAtPage(obl: CircularObligation | null): void {
    if (!obl?.circular_pdf_url) return;
    const base = this.api.resolveFileUrl(obl.circular_pdf_url);
    if (!base) return;
    const url = obl.source_page ? `${base}#page=${obl.source_page}` : base;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  askAiAboutObligation(obl: CircularObligation): void {
    this.sourceDrawerOpen.set(false);
    this.router.navigate([`/circulars/${obl.circular_id}/chat`]);
  }

  verifyObligation(obl: CircularObligation, status: 'CCO_VERIFIED' | 'NEEDS_CLARIFICATION' = 'CCO_VERIFIED'): void {
    if (!this.isCco()) {
      this.messageService.add({ severity: 'warn', summary: 'Restricted', detail: 'Only CCO can verify obligations.' });
      return;
    }
    this.http.patch<CircularObligation>(`${this.config.apiUrl}/obligations/${obl.id}/verify`, { status }).subscribe({
      next: (updated) => {
        this.obligations.update((list) => list.map((item) => (item.id === obl.id ? { ...item, ...updated } : item)));
        if (this.selectedObligation()?.id === obl.id) {
          this.selectedObligation.set({ ...obl, ...updated });
        }
        this.loadStats();
        this.messageService.add({
          severity: 'success',
          summary: 'Updated',
          detail: status === 'CCO_VERIFIED' ? 'Obligation marked CCO Verified' : 'Flagged for clarification'
        });
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Could not update verification status'
        });
      }
    });
  }

  generateThisMonthObligations(): void {
    if (this.backfilling()) return;
    this.backfilling.set(true);
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    this.messageService.add({
      severity: 'info',
      summary: 'AI Extraction Started',
      detail: `Extracting obligations for up to 5 circulars from ${month}...`
    });
    this.http.post<any>(`${this.config.apiUrl}/obligations/backfill-month`, { month, limit: 5 }).subscribe({
      next: (res) => {
        this.backfilling.set(false);
        const totalCreated = (res?.results || []).reduce((acc: number, r: any) => acc + (r?.created || 0), 0);
        this.loadStats();
        this.loadObligations();
        this.messageService.add({
          severity: 'success',
          summary: 'AI Obligations Generated',
          detail: `Processed ${res?.processed || 0} circular(s), added ${totalCreated} obligation(s).`
        });
      },
      error: (err) => {
        this.backfilling.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Generation Failed',
          detail: err?.error?.message || 'Could not run AI obligation extraction.'
        });
      }
    });
  }

  openCreateDialog(): void {
    this.editingId = null;
    this.formModel = {
      circular_id: this.selectedCircularId || undefined,
      priority: 'Medium',
      frequency: 'One-time',
      requires_cbs_change: false
    };
    this.editDialogOpen.set(true);
  }

  openEditDialog(obl: CircularObligation): void {
    this.editingId = obl.id;
    this.formModel = { ...obl };
    this.editDialogOpen.set(true);
  }

  saveObligation(): void {
    if (!this.formModel.circular_id || !this.formModel.obligation_text?.trim()) {
      this.messageService.add({ severity: 'warn', summary: 'Required', detail: 'Select a circular and enter the obligation text.' });
      return;
    }
    const req = this.editingId
      ? this.http.patch<CircularObligation>(`${this.config.apiUrl}/obligations/${this.editingId}`, this.formModel)
      : this.http.post<CircularObligation>(`${this.config.apiUrl}/obligations`, this.formModel);

    req.subscribe({
      next: () => {
        this.editDialogOpen.set(false);
        this.loadStats();
        this.loadObligations();
        this.messageService.add({
          severity: 'success',
          summary: this.editingId ? 'Obligation Updated' : 'Obligation Added',
          detail: 'Saved to Obligation Library.'
        });
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Save Failed', detail: 'Could not save obligation.' });
      }
    });
  }

  prevPage(): void {
    if (this.page > 1) {
      this.page--;
      this.loadObligations();
    }
  }

  nextPage(): void {
    if (this.page * this.limit < this.totalRecords()) {
      this.page++;
      this.loadObligations();
    }
  }

  getPrioritySeverity(priority?: string | null): 'danger' | 'warn' | 'info' | 'secondary' {
    const p = String(priority || '').toLowerCase();
    if (p === 'critical' || p === 'high') return 'danger';
    if (p === 'medium') return 'warn';
    return 'info';
  }

  getStatusLabel(status?: string): string {
    switch (status) {
      case 'CCO_VERIFIED':
      case 'CO_VERIFIED': return 'CCO Verified';
      case 'NEEDS_CLARIFICATION': return 'Needs Review';
      case 'SUPERSEDED': return 'Superseded';
      default: return 'AI Extracted';
    }
  }

  getStatusSeverity(status?: string): 'success' | 'warn' | 'danger' | 'info' {
    switch (status) {
      case 'CCO_VERIFIED':
      case 'CO_VERIFIED': return 'success';
      case 'NEEDS_CLARIFICATION': return 'warn';
      case 'SUPERSEDED': return 'danger';
      default: return 'info';
    }
  }
}

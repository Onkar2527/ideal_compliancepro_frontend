import { Component, OnInit, signal, computed, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { ActivatedRoute, Router } from "@angular/router";
import { APP_CONFIG } from "../../core/services/config/config.token";
import { AuthService } from "../../core/services/auth/auth.service";
import { ComplianceApiService } from "../../core/services/api/compliance-api.service";
import { NotificationService } from "../../core/services/notification/notification.service";
import { TableComponent, TableColumn, TableAction } from "../../shared/components/table/table.component";
import { getCompliancePeriodInfo } from "../../shared/utils/compliance-period.util";
import { SelectModule } from "primeng/select";
import { FormsModule } from "@angular/forms";

import { DialogModule } from "primeng/dialog";
import { TextareaModule } from "primeng/textarea";
import { ButtonModule } from "primeng/button";

@Component({
  selector: "app-co-review",
  standalone: true,
  imports: [CommonModule, TableComponent, SelectModule, FormsModule, DialogModule, TextareaModule, ButtonModule],
  template: `
    <div class="card co-review-card">
      <div class="co-review-header">
        <div class="co-review-title-group">
          <div class="co-review-icon" [class.is-circular]="taskSetType() === 'REGULAR'">
            <i class="pi" [ngClass]="taskSetType() === 'REGULAR' ? 'pi-file-pdf' : 'pi-check-circle'"></i>
          </div>
          <div>
            <h5 class="co-review-title">
              CO Review Queue {{ taskSetType() ? '(' + (taskSetType() === 'INTERNAL' ? 'Internal' : 'Circular Based') + ')' : '' }}
            </h5>
            <p class="co-review-subtitle">
              Track each task set's active compliance cycle, validity period, progress, and review status
            </p>
          </div>
        </div>
      </div>

      <!-- Interactive Status Summary Strip -->
      <div class="co-kpi-strip">
        <button
          type="button"
          class="co-kpi-card co-kpi-total"
          [class.is-active]="!selectedStatusFilter() || selectedStatusFilter() === 'ALL'"
          (click)="toggleStatusCard('ALL')"
        >
          <div>
            <span class="co-kpi-label">Total Sets</span>
            <span class="co-kpi-value">{{ totalCount() }}</span>
          </div>
          <span class="co-kpi-icon icon-total"><i class="pi pi-layers"></i></span>
        </button>

        <button
          type="button"
          class="co-kpi-card co-kpi-overdue"
          [class.is-active]="selectedStatusFilter() === 'OVERDUE'"
          (click)="toggleStatusCard('OVERDUE')"
        >
          <div>
            <span class="co-kpi-label">Overdue</span>
            <span class="co-kpi-value">{{ overdueCount() }}</span>
          </div>
          <span class="co-kpi-icon icon-overdue"><i class="pi pi-exclamation-circle"></i></span>
        </button>

        <button
          type="button"
          class="co-kpi-card co-kpi-progress"
          [class.is-active]="selectedStatusFilter() === 'In_Progress'"
          (click)="toggleStatusCard('In_Progress')"
        >
          <div>
            <span class="co-kpi-label">In Progress</span>
            <span class="co-kpi-value">{{ inProgressCount() }}</span>
          </div>
          <span class="co-kpi-icon icon-progress"><i class="pi pi-spinner"></i></span>
        </button>

        <button
          type="button"
          class="co-kpi-card co-kpi-review"
          [class.is-active]="selectedStatusFilter() === 'REVIEW_PENDING'"
          (click)="toggleStatusCard('REVIEW_PENDING')"
        >
          <div>
            <span class="co-kpi-label">Review Pending</span>
            <span class="co-kpi-value">{{ reviewPendingCount() }}</span>
          </div>
          <span class="co-kpi-icon icon-review"><i class="pi pi-clock"></i></span>
        </button>

        <button
          type="button"
          class="co-kpi-card co-kpi-completed"
          [class.is-active]="selectedStatusFilter() === 'COMPLETED'"
          (click)="toggleStatusCard('COMPLETED')"
        >
          <div>
            <span class="co-kpi-label">Completed</span>
            <span class="co-kpi-value">{{ completedCount() }}</span>
          </div>
          <span class="co-kpi-icon icon-completed"><i class="pi pi-check"></i></span>
        </button>
      </div>

      <app-table
        [data]="assignments()"
        [columns]="tableColumns"
        [globalFilterFields]="['task_set_name', 'branch_name', 'frequency', 'status', 'due_schedule_text']"
        [actions]="tableActions"
        [loading]="loading()"
        [showAddButton]="false"
        [showRefreshButton]="true"
        [paginator]="true"
        [rows]="10"
        [tableStyle]="{ 'width': '100%' }"
        (onSearch)="handleSearch($event)"
        (onRefresh)="loadAssignments()"
      >
        <div toolbar-actions class="flex align-items-center gap-2">
          <p-select
            [options]="statusFilterOptions"
            [ngModel]="selectedStatusFilter()"
            (ngModelChange)="handleStatusChange($event)"
            placeholder="Filter by Status"
            [showClear]="true"
            optionLabel="label"
            optionValue="value"
            class="w-full sm:w-16rem"
            styleClass="h-2.5rem flex align-items-center"
          ></p-select>
          <p-select
            [options]="branchFilterOptions()"
            [ngModel]="selectedBranchFilter()"
            (ngModelChange)="selectedBranchFilter.set($event)"
            placeholder="Filter by Dept/Branch"
            [showClear]="true"
            optionLabel="label"
            optionValue="value"
            class="w-full sm:w-16rem"
            styleClass="h-2.5rem flex align-items-center"
          ></p-select>
          <p-select
            [options]="frequencyFilterOptions()"
            [ngModel]="selectedFrequencyFilter()"
            (ngModelChange)="selectedFrequencyFilter.set($event)"
            placeholder="Filter by Frequency"
            [showClear]="true"
            optionLabel="label"
            optionValue="value"
            class="w-full sm:w-16rem"
            styleClass="h-2.5rem flex align-items-center"
          ></p-select>
        </div>
      </app-table>
    </div>

    <!-- Notification Modal -->
    <p-dialog [(visible)]="showNotifyModal" header="Send Notification" [modal]="true" [style]="{width: '450px'}">
      <div class="flex flex-column gap-3 pt-3">
        <span class="text-600">Send a message to the branch regarding <b>{{selectedAssignment()?.task_set_name}}</b>.</span>
        <textarea pInputTextarea [(ngModel)]="notificationMessage" rows="4" placeholder="Type your message here..." class="w-full"></textarea>
      </div>
      <ng-template pTemplate="footer">
        <button pButton label="Cancel" icon="pi pi-times" class="p-button-text p-button-secondary" (click)="showNotifyModal = false"></button>
        <button pButton label="Send" icon="pi pi-send" (click)="sendNotification()" [disabled]="!notificationMessage.trim() || sendingNotification()"></button>
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .co-review-card {
      padding: 1.25rem;
    }

    .co-review-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1rem;
    }

    .co-review-title-group {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }

    .co-review-icon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: #eff6ff;
      color: #2563eb;
      border: 1px solid #bfdbfe;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.2rem;
      flex-shrink: 0;
    }

    .co-review-icon.is-circular {
      background: #f5f3ff;
      color: #7c3aed;
      border-color: #ddd6fe;
    }

    .co-review-title {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--text-color, #0f172a);
    }

    .co-review-subtitle {
      margin: 0.15rem 0 0;
      font-size: 0.82rem;
      color: var(--text-color-secondary, #64748b);
    }

    .co-kpi-strip {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 0.75rem;
      margin-bottom: 1.15rem;
    }

    .co-kpi-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.8rem 0.95rem;
      border-radius: 10px;
      border: 1px solid var(--surface-border, #e2e8f0);
      border-left: 4px solid #cbd5e1;
      background: var(--surface-card, #ffffff);
      cursor: pointer;
      text-align: left;
      transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }

    .co-kpi-card:hover {
      box-shadow: 0 3px 10px rgba(15, 23, 42, 0.06);
      background: var(--surface-hover, #f8fafc);
    }

    .co-kpi-card > div {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .co-kpi-label {
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--text-color-secondary, #64748b);
    }

    .co-kpi-value {
      font-size: 1.35rem;
      font-weight: 700;
      line-height: 1.2;
      color: var(--text-color, #0f172a);
    }

    .co-kpi-icon {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1rem;
      flex-shrink: 0;
    }

    .icon-total { background: #eff6ff; color: #2563eb; }
    .icon-overdue { background: #fef2f2; color: #dc2626; }
    .icon-progress { background: #f0f9ff; color: #0284c7; }
    .icon-review { background: #fff7ed; color: #ea580c; }
    .icon-completed { background: #f0fdf4; color: #16a34a; }

    .co-kpi-total.is-active { background: #eff6ff; border-color: #bfdbfe; border-left-color: #2563eb; }
    .co-kpi-overdue.is-active { background: #fef2f2; border-color: #fecaca; border-left-color: #dc2626; }
    .co-kpi-progress.is-active { background: #f0f9ff; border-color: #bae6fd; border-left-color: #0284c7; }
    .co-kpi-review.is-active { background: #fff7ed; border-color: #fed7aa; border-left-color: #ea580c; }
    .co-kpi-completed.is-active { background: #f0fdf4; border-color: #bbf7d0; border-left-color: #16a34a; }

    .co-kpi-card.is-active .co-kpi-label { color: #475569; }
    .co-kpi-card.is-active .co-kpi-value { color: #0f172a; }

    :host-context(.app-dark) .co-kpi-total.is-active { background: rgba(37, 99, 235, 0.16); border-color: rgba(96, 165, 250, 0.45); border-left-color: #3b82f6; }
    :host-context(.app-dark) .co-kpi-overdue.is-active { background: rgba(220, 38, 38, 0.16); border-color: rgba(248, 113, 113, 0.45); border-left-color: #ef4444; }
    :host-context(.app-dark) .co-kpi-progress.is-active { background: rgba(2, 132, 199, 0.16); border-color: rgba(56, 189, 248, 0.45); border-left-color: #0ea5e9; }
    :host-context(.app-dark) .co-kpi-review.is-active { background: rgba(234, 88, 12, 0.16); border-color: rgba(251, 146, 60, 0.45); border-left-color: #f97316; }
    :host-context(.app-dark) .co-kpi-completed.is-active { background: rgba(22, 163, 74, 0.16); border-color: rgba(74, 222, 128, 0.45); border-left-color: #22c55e; }
    :host-context(.app-dark) .co-kpi-card.is-active .co-kpi-label { color: #94a3b8; }
    :host-context(.app-dark) .co-kpi-card.is-active .co-kpi-value { color: #f8fafc; }

    :host ::ng-deep .co-taskset-cell {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      min-width: 180px;
      padding: 1px 0;
    }

    :host ::ng-deep .co-taskset-title {
      font-weight: 600;
      font-size: 0.84rem;
      line-height: 1.3;
      color: var(--text-color, #0f172a);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    :host ::ng-deep .co-branch-text {
      font-weight: 600;
      font-size: 0.79rem;
      line-height: 1.25;
      color: var(--text-color, #1e293b);
    }

    :host ::ng-deep .co-freq-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      padding: 0.14rem 0.5rem;
      border-radius: 999px;
      font-size: 0.68rem;
      font-weight: 700;
      white-space: nowrap;
      border: 1px solid transparent;
      flex-shrink: 0;
    }

    :host ::ng-deep .co-freq-daily { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
    :host ::ng-deep .co-freq-weekly { background: #f0fdfa; color: #0f766e; border-color: #99f6e4; }
    :host ::ng-deep .co-freq-fortnight { background: #faf5ff; color: #7e22ce; border-color: #e9d5ff; }
    :host ::ng-deep .co-freq-monthly { background: #eef2ff; color: #4338ca; border-color: #c7d2fe; }
    :host ::ng-deep .co-freq-quarterly { background: #fff7ed; color: #c2410c; border-color: #fed7aa; }
    :host ::ng-deep .co-freq-semi { background: #fdf2f8; color: #be185d; border-color: #fbcfe8; }
    :host ::ng-deep .co-freq-yearly { background: #f0fdf4; color: #15803d; border-color: #bbf7d0; }
    :host ::ng-deep .co-freq-once { background: #f1f5f9; color: #475569; border-color: #cbd5e1; }

    :host ::ng-deep .co-cycle-box {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding: 0.35rem 0.5rem;
      border-radius: 7px;
      background: var(--surface-ground, #f8fafc);
      border: 1px solid var(--surface-border, #e2e8f0);
      min-width: 170px;
    }

    :host ::ng-deep .co-cycle-top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.35rem;
    }

    :host ::ng-deep .co-cycle-main {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--text-color, #0f172a);
      white-space: nowrap;
    }

    :host ::ng-deep .co-cycle-main i {
      color: #2563eb;
      font-size: 0.7rem;
    }

    :host ::ng-deep .co-cycle-period {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      font-size: 0.68rem;
      color: var(--text-color-secondary, #64748b);
      white-space: nowrap;
    }

    :host ::ng-deep .co-cycle-track {
      height: 3px;
      border-radius: 999px;
      background: #e2e8f0;
      overflow: hidden;
    }

    :host ::ng-deep .co-cycle-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #3b82f6, #1d4ed8);
    }

    :host ::ng-deep .co-progress-cell {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.2rem;
      min-width: 72px;
    }

    :host ::ng-deep .co-progress-text {
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--text-color, #0f172a);
      white-space: nowrap;
    }

    :host ::ng-deep .co-progress-track {
      width: 100%;
      height: 4px;
      border-radius: 999px;
      background: #e2e8f0;
      overflow: hidden;
    }

    :host ::ng-deep .co-progress-fill {
      height: 100%;
      border-radius: 999px;
      background: #2563eb;
    }

    :host ::ng-deep .co-progress-fill.is-done {
      background: #16a34a;
    }

    :host ::ng-deep .co-progress-fill.is-empty {
      background: #cbd5e1;
    }

    :host ::ng-deep .co-due-cell {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--text-color, #0f172a);
      white-space: nowrap;
    }

    :host ::ng-deep .co-due-cell.is-overdue {
      color: #dc2626;
    }

    :host ::ng-deep .co-due-time {
      font-size: 0.68rem;
      font-weight: 500;
      color: var(--text-color-secondary, #64748b);
    }

    :host ::ng-deep .p-datatable-tbody > tr > td {
      padding: 0.55rem 0.6rem !important;
      vertical-align: middle;
    }

    :host ::ng-deep .p-datatable-thead > tr > th {
      padding: 0.6rem 0.6rem !important;
      font-size: 0.72rem;
    }

    @media (max-width: 1100px) {
      .co-kpi-strip {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    @media (max-width: 640px) {
      .co-kpi-strip {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `]
})
export class CoReviewComponent implements OnInit {
  rawAssignments = signal<any[]>([]);
  loading = signal<boolean>(true);
  searchQuery = signal<string>('');
  selectedStatusFilter = signal<string | null>(null);
  selectedBranchFilter = signal<string | null>(null);
  selectedFrequencyFilter = signal<string | null>(null);
  taskSetType = signal<string | null>(null);

  private config: any = inject(APP_CONFIG);
  private auth = inject(AuthService);
  private api = inject(ComplianceApiService);

  readonly frequencyMap: Record<string, string> = {
    '0': 'Daily',
    '7': 'Weekly',
    '1': 'Fortnight',
    '2': 'Monthly',
    '3': 'Quarterly',
    '4': 'Semi-Annually',
    '5': 'Yearly',
    '6': '1 Time Use'
  };

  tableColumns: TableColumn[] = [
    { field: 'task_set_display', header: 'Task Set', type: 'html', width: '30%', sortField: 'task_set_name' },
    { field: 'branch_display', header: 'Dept / Branch', type: 'html', width: '14%' },
    { field: 'cycle_display', header: 'Frequency & Cycle', type: 'html', width: '24%', sortField: 'frequency' },
    { field: 'progress_display', header: 'Progress', type: 'html', width: '11%', align: 'center' },
    { field: 'due_display', header: 'Due Schedule', type: 'html', width: '11%' },
    { field: 'status', header: 'Status', type: 'status', width: '10%' }
  ];

  statusFilterOptions = [
    { label: 'Review Pending', value: 'REVIEW_PENDING' },
    { label: 'Timeline Review', value: 'Timeline_Review' },
    { label: 'Pending Recompliance', value: 'PENDING_RECOMPLIANCE' },
    { label: 'In Progress', value: 'In_Progress' },
    { label: 'Completed', value: 'COMPLETED' },
    { label: 'Overdue', value: 'OVERDUE' },
    { label: 'All Statuses', value: 'ALL' }
  ];

  showNotifyModal = false;
  notificationMessage = '';
  selectedAssignment = signal<any>(null);
  sendingNotification = signal(false);

  // KPI counts from loaded assignments
  totalCount = computed(() => this.rawAssignments().length);
  overdueCount = computed(() => this.rawAssignments().filter((a: any) => a.status?.toUpperCase() === 'OVERDUE').length);
  inProgressCount = computed(() => this.rawAssignments().filter((a: any) => a.status?.toUpperCase() === 'IN_PROGRESS').length);
  reviewPendingCount = computed(() =>
    this.rawAssignments().filter((a: any) =>
      ['REVIEW_PENDING', 'TIMELINE_REVIEW', 'ESCALATED_TO_CCO'].includes(a.status?.toUpperCase())
    ).length
  );
  completedCount = computed(() => this.rawAssignments().filter((a: any) => a.status?.toUpperCase() === 'COMPLETED').length);

  assignments = computed(() => {
    let list = this.rawAssignments();

    // Filter by status selection if user selected one
    const status = this.selectedStatusFilter();
    if (status && status.toUpperCase() !== 'ALL') {
      if (status.toUpperCase() === 'PENDING_RECOMPLIANCE' || status.toUpperCase() === 'REJECTED') {
        list = list.filter((a: any) => {
          const s = a.status?.toUpperCase();
          return s === 'PENDING_RECOMPLIANCE' || s === 'REJECTED';
        });
      } else {
        list = list.filter((a: any) => a.status?.toUpperCase() === status?.toUpperCase());
      }
    }

    // Filter by branch selection
    const branch = this.selectedBranchFilter();
    if (branch) {
      list = list.filter((a: any) => a.branch_name?.toLowerCase() === branch?.toLowerCase());
    }

    // Filter by frequency selection
    const freq = this.selectedFrequencyFilter();
    if (freq) {
      list = list.filter((a: any) => a.frequency === freq);
    }

    // Filter by search query
    const query = this.searchQuery().trim().toLowerCase();
    if (query) {
      list = list.filter((a: any) =>
        (a.branch_name && a.branch_name.toLowerCase().includes(query)) ||
        (a.task_set_name && a.task_set_name.toLowerCase().includes(query)) ||
        (a.frequency && a.frequency.toLowerCase().includes(query)) ||
        (a.status && a.status.toLowerCase().includes(query)) ||
        (a.due_schedule_text && a.due_schedule_text.toLowerCase().includes(query))
      );
    }

    return list;
  });

  isInternalTaskSet(row: any): boolean {
    if (!row) return false;
    const type = (row.task_set_type || row.type || '').toUpperCase().trim();
    if (type === 'INTERNAL') return true;
    if (type === 'REGULAR') return false;
    if (row.circular_id || row.circular_name || row.circular_no || row.circular_title) return false;
    return false;
  }

  isBranchCreated(row: any): boolean {
    if (!row) return false;
    if (row.is_branch_created !== undefined) return !!row.is_branch_created;
    const role = (row.created_by_role || row.creator_role || '').toUpperCase().trim();
    if (['CO', 'CCO', 'ADMIN', 'SUPER_ADMIN', 'COMPLIANCE_OFFICER', 'CHIEF_COMPLIANCE_OFFICER'].includes(role)) return false;
    if (['BRANCH_USER', 'BRANCH', 'DEPARTMENT', 'DEPARTMENT_USER', 'SUB_DEPARTMENT', 'BRANCH USER'].includes(role)) return true;
    const name = String(row.created_by_username || row.created_by_name || row.creator_name || '').toLowerCase().trim();
    if (name.startsWith('co_') || name.startsWith('cco_') || name === 'co' || name === 'cco' || name === 'admin' || name.includes('compliance')) return false;
    if (name.includes('branch') || name.includes('department')) return true;
    return false;
  }

  tableActions: TableAction[] = [
    {
      label: "Review Timeline",
      icon: "pi pi-calendar-plus",
      visible: (row: any) => !this.isBranchCreated(row) && row.status?.toUpperCase() === 'TIMELINE_REVIEW',
      command: (row: any) => this.router.navigate(["/co-review", row.id], { queryParams: { type: this.taskSetType() } })
    },
    {
      label: "Review Compliance",
      icon: "pi pi-shield",
      visible: (row: any) => !this.isBranchCreated(row) && ['REVIEW_PENDING', 'ESCALATED_TO_CCO'].includes(row.status?.toUpperCase()),
      command: (row: any) => this.router.navigate(["/co-review", row.id], { queryParams: { type: this.taskSetType() } })
    },
    {
      label: "View Compliance",
      icon: "pi pi-eye",
      visible: (row: any) => this.isBranchCreated(row) || ['PENDING_TIMELINE', 'IN_PROGRESS', 'PENDING_RECOMPLIANCE', 'COMPLETED', 'REJECTED', 'OVERDUE'].includes(row.status?.toUpperCase()),
      command: (row: any) => this.router.navigate(["/co-review", row.id], { queryParams: { type: this.taskSetType() } })
    },
    {
      label: "Send Notification",
      icon: "pi pi-bell",
      styleClass: "text-blue-600",
      visible: (row: any) => ['PENDING_TIMELINE', 'IN_PROGRESS', 'PENDING_RECOMPLIANCE', 'OVERDUE'].includes(row.status?.toUpperCase()),
      command: (row: any) => this.openNotificationModal(row)
    }
  ];

  constructor(private http: HttpClient, public router: Router, private route: ActivatedRoute, private notification: NotificationService) { }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      if (params['type']) {
        this.taskSetType.set(params['type']);
      } else {
        this.taskSetType.set(null);
      }

      if (params['branch']) {
        this.selectedBranchFilter.set(params['branch']);
      } else {
        this.selectedBranchFilter.set(null);
      }

      if (params['status']) {
        this.selectedStatusFilter.set(params['status']);
      } else {
        this.selectedStatusFilter.set(null);
      }

      this.loadAssignments();
    });
  }

  loadAssignments() {
    this.loading.set(true);
    this.api.getBranches().subscribe({
      next: (branches) => {
        const user = this.auth.currentUser();
        let allowedBranchNames: string[] = [];

        if (user && user.role === 'CO') {
          const userManagedBranches = branches.filter((b: any) => String(b.co_user_id) === String(user.id));
          if (userManagedBranches.length > 0) {
            allowedBranchNames = userManagedBranches.map((b: any) => (b.name || '').trim().toLowerCase());
          } else if (user.managed_branch_ids && user.managed_branch_ids.length > 0) {
            const mappedIds = new Set(user.managed_branch_ids);
            allowedBranchNames = branches
              .filter((b: any) => mappedIds.has(b.id))
              .map((b: any) => (b.name || '').trim().toLowerCase());
          }
        } else if (user && user.role === 'CCO') {
          const userManagedBranches = branches.filter((b: any) => String(b.cco_user_id) === String(user.id));
          if (userManagedBranches.length > 0) {
            allowedBranchNames = userManagedBranches.map((b: any) => (b.name || '').trim().toLowerCase());
          } else if (user.managed_branch_ids && user.managed_branch_ids.length > 0) {
            const mappedIds = new Set(user.managed_branch_ids);
            allowedBranchNames = branches
              .filter((b: any) => mappedIds.has(b.id))
              .map((b: any) => (b.name || '').trim().toLowerCase());
          }
        }

        let url = `${this.config.apiUrl}/assignments?limit=1000`;
        const type = this.taskSetType();
        if (type) url += `&task_set_type=${type}`;

        import('rxjs').then(({ forkJoin, of, catchError }) => {
          forkJoin({
            assignments: this.http.get<any>(url),
            taskSets: this.api.getTaskSets().pipe(catchError(() => of([]))),
            users: this.api.getUsers().pipe(catchError(() => of([])))
          }).subscribe({
            next: ({ assignments: res, taskSets, users }: any) => {
              let data = res.data || res;
              if (!Array.isArray(data)) data = [];

              const taskSetMap = new Map<number, any>();
              (taskSets || []).forEach((ts: any) => taskSetMap.set(Number(ts.id), ts));

              const userMap = new Map<number, any>();
              (users || []).forEach((u: any) => userMap.set(Number(u.id), u));

              if (allowedBranchNames.length > 0) {
                const allowedSet = new Set(allowedBranchNames);
                data = data.filter((a: any) => a.branch_name && allowedSet.has(a.branch_name.trim().toLowerCase()));
              }

              const mappedData = data.map((a: any) => {
                const total = parseInt(a.total_tasks, 10) || 0;
                const completed = parseInt(a.completed_tasks, 10) || 0;
                const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

                const ts = taskSetMap.get(Number(a.task_set_id));
                const creatorUserId = ts?.created_by_id || ts?.created_by || a.created_by_user_id || a.created_by;
                const creatorUser = creatorUserId ? userMap.get(Number(creatorUserId)) : null;

                const role = (
                  a.created_by_role ||
                  a.creator_role ||
                  ts?.created_by_role ||
                  ts?.creator_role ||
                  creatorUser?.role ||
                  ''
                ).toUpperCase();

                const username = (
                  a.created_by_username ||
                  a.created_by_name ||
                  ts?.created_by_name ||
                  ts?.created_by_username ||
                  creatorUser?.username ||
                  creatorUser?.name ||
                  ''
                ).toLowerCase();

                const bName = (a.branch_name || '').toLowerCase();
                const tsName = (a.task_set_name || '').toLowerCase();

                const isCOOrAdmin = ['CO', 'CCO', 'ADMIN', 'SUPER_ADMIN', 'COMPLIANCE_OFFICER', 'CHIEF_COMPLIANCE_OFFICER'].includes(role);

                const isCOUserByName = (
                  username.startsWith('co_') ||
                  username.startsWith('cco_') ||
                  username.startsWith('co ') ||
                  username.startsWith('cco ') ||
                  username === 'co' ||
                  username === 'cco' ||
                  username === 'admin' ||
                  username.includes('(co)') ||
                  username.includes('(cco)') ||
                  username.includes('compliance')
                );

                const isBranch = !isCOOrAdmin && !isCOUserByName && (
                  role === 'BRANCH' ||
                  role === 'BRANCH_USER' ||
                  role === 'DEPARTMENT' ||
                  role === 'BRANCH USER' ||
                  role === 'SUB_DEPARTMENT' ||
                  username.includes('branch') ||
                  username.includes('dept')
                );

                // Format standard Date string dd MMM yyyy
                let dateStr = '';
                if (a.proposed_timeline) {
                  const d = new Date(a.proposed_timeline);
                  if (!isNaN(d.getTime())) {
                    dateStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                  }
                }

                // Combine Date with Time if available
                let dueScheduleText = dateStr || 'N/A';
                if (a.due_time) {
                  dueScheduleText += ` ${a.due_time}`;
                }

                const isOverdue = a.status?.toUpperCase() === 'OVERDUE';
                const dueDisplay = `
                  <div class="co-due-cell ${isOverdue ? 'is-overdue' : ''}">
                    <span>${dateStr || 'N/A'}</span>
                    ${a.due_time ? `<span class="co-due-time"><i class="pi pi-clock" style="font-size: 0.65rem;"></i> ${a.due_time}</span>` : ''}
                  </div>
                `;

                const { cycleLabel, periodRangeLabel } = getCompliancePeriodInfo({
                  frequency: a.frequency || ts?.frequency,
                  startDate: a.start_date || ts?.start_date,
                  endDate: a.end_date || ts?.end_date,
                  proposedTimeline: a.proposed_timeline,
                  createdAt: a.created_at
                });
                const baseName = a.task_set_name || ts?.name || 'Task Set';
                const taskSetDisplay = `
                  <div class="co-taskset-cell">
                    <span class="co-taskset-title" title="${baseName}">${baseName}</span>
                  </div>
                `;

                const freqName = this.frequencyMap[a.frequency] || a.frequency || '—';
                const freqClass = this.getFrequencyClass(freqName);
                const frequencyBadge = `<span class="co-freq-pill ${freqClass}">${freqName}</span>`;

                // Extract "Day X of Y" progress bar if applicable
                let cycleProgressHtml = '';
                const dayMatch = cycleLabel?.match(/Day\s+(\d+)\s+of\s+(\d+)/i);
                if (dayMatch) {
                  const currentDay = Number(dayMatch[1]);
                  const totalDays = Number(dayMatch[2]);
                  const cyclePct = totalDays > 0 ? Math.min(100, Math.max(0, Math.round((currentDay / totalDays) * 100))) : 0;
                  cycleProgressHtml = `
                    <div class="co-cycle-track" title="${cyclePct}% through task set period">
                      <div class="co-cycle-fill" style="width: ${cyclePct}%;"></div>
                    </div>
                  `;
                }

                const cleanPeriod = periodRangeLabel ? periodRangeLabel.replace('Period: ', '') : '';
                const cycleDisplay = `
                  <div class="co-cycle-box">
                    <div class="co-cycle-top">
                      ${frequencyBadge}
                      <span class="co-cycle-main">
                        <i class="pi pi-calendar-clock"></i>
                        <span>${cycleLabel || '—'}</span>
                      </span>
                    </div>
                    ${cycleProgressHtml}
                    ${cleanPeriod ? `<span class="co-cycle-period"><i class="pi pi-arrows-h" style="font-size: 0.62rem;"></i> ${cleanPeriod}</span>` : ''}
                  </div>
                `;

                const progressText = total > 0 ? `${completed} / ${total} (${pct}%)` : '—';
                const progressFillClass = pct >= 100 ? 'is-done' : (pct === 0 ? 'is-empty' : '');
                const progressDisplay = total > 0 ? `
                  <div class="co-progress-cell">
                    <span class="co-progress-text">${progressText}</span>
                    <div class="co-progress-track">
                      <div class="co-progress-fill ${progressFillClass}" style="width: ${pct}%;"></div>
                    </div>
                  </div>
                ` : '—';

                const branchDisplay = `<span class="co-branch-text">${a.branch_name || '—'}</span>`;

                return {
                  ...a,
                  task_set_display: taskSetDisplay,
                  frequency_badge: frequencyBadge,
                  cycle_display: cycleDisplay,
                  branch_display: branchDisplay,
                  progress_display: progressDisplay,
                  due_display: dueDisplay,
                  created_by_role: role,
                  created_by_username: username,
                  is_branch_created: isBranch,
                  frequency: freqName,
                  progress_text: progressText,
                  due_schedule_text: dueScheduleText
                };
              });
              this.rawAssignments.set(mappedData);
              this.loading.set(false);
            },
            error: (err: any) => {
              this.loading.set(false);
              this.notification.error("Failed to load assignments: " + (err.message || err.statusText));
            }
          });
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.notification.error("Failed to load branch data: " + (err.message || err.statusText));
      }
    });
  }

  handleSearch(query: string) {
    this.searchQuery.set(query);
  }

  handleStatusChange(status: string | null) {
    this.selectedStatusFilter.set(status);
  }

  toggleStatusCard(status: string) {
    if (status === 'ALL') {
      this.selectedStatusFilter.set(null);
      return;
    }
    this.selectedStatusFilter.set(this.selectedStatusFilter() === status ? null : status);
  }

  getFrequencyClass(freq: string): string {
    const f = (freq || '').toLowerCase();
    if (f.includes('daily')) return 'co-freq-daily';
    if (f.includes('weekly')) return 'co-freq-weekly';
    if (f.includes('fortnight')) return 'co-freq-fortnight';
    if (f.includes('month')) return 'co-freq-monthly';
    if (f.includes('quarter')) return 'co-freq-quarterly';
    if (f.includes('semi') || f.includes('half')) return 'co-freq-semi';
    if (f.includes('year') || f.includes('annual')) return 'co-freq-yearly';
    return 'co-freq-once';
  }

  branchFilterOptions = computed(() => {
    const list = this.rawAssignments();
    const branches = new Set(list.map((a: any) => a.branch_name).filter((b: any) => !!b));

    const selected = this.selectedBranchFilter();
    if (selected) {
      branches.add(selected);
    }

    return Array.from(branches).sort().map(b => ({ label: b, value: b }));
  });

  frequencyFilterOptions = computed(() => {
    const list = this.rawAssignments();
    const frequencies = new Set(list.map((a: any) => a.frequency).filter((f: any) => !!f));
    return Array.from(frequencies).sort().map(f => ({ label: f, value: f }));
  });

  openNotificationModal(row: any) {
    this.selectedAssignment.set(row);
    this.notificationMessage = '';
    this.showNotifyModal = true;
  }

  sendNotification() {
    if (!this.notificationMessage.trim() || !this.selectedAssignment()) return;
    this.sendingNotification.set(true);
    this.http.post<any>(`${this.config.apiUrl}/assignments/${this.selectedAssignment().id}/notify`, { message: this.notificationMessage }).subscribe({
      next: () => {
        this.notification.success('Notification sent to branch successfully');
        this.showNotifyModal = false;
        this.sendingNotification.set(false);
      },
      error: (err: any) => {
        this.notification.error('Failed to send notification: ' + (err.message || err.statusText));
        this.sendingNotification.set(false);
      }
    });
  }
}




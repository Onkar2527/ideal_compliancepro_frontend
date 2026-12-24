import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';

import { forkJoin, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { ComplianceApiService } from '../../core/services/api/compliance-api.service';
import { AuthService } from '../../core/services/auth/auth.service';
import { DateFieldComponent } from '../../shared/components/form/date-field/date-field.component';
import { TableComponent, TableColumn, TableAction } from '../../shared/components/table/table.component';
import { getCompliancePeriodInfo } from '../../shared/utils/compliance-period.util';

import { DialogModule } from 'primeng/dialog';
import { MultiSelectModule } from 'primeng/multiselect';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';

@Component({
  selector: 'app-assignments',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableComponent,
    DialogModule,
    MultiSelectModule,
    ButtonModule,
    DateFieldComponent,
    SelectModule
  ],
  template: `
    <div class="card asg-card">
      <div class="asg-header">
        <div class="asg-title-group">
          <div class="asg-icon">
            <i class="pi pi-book"></i>
          </div>
          <div>
            <h5 class="asg-title">{{ pageTitle() }}</h5>
            <p class="asg-subtitle">
              Track each task set's active compliance cycle, validity period, progress, and due schedule
            </p>
          </div>
        </div>
      </div>

      <!-- Interactive Status Summary Strip -->
      <div class="asg-kpi-strip" *ngIf="activeTab() === 'ASSIGNMENTS'">
        <button
          type="button"
          class="asg-kpi-card asg-kpi-total"
          [class.is-active]="!selectedStatusFilter()"
          (click)="toggleStatusCard(null)"
        >
          <div>
            <span class="asg-kpi-label">Total Records</span>
            <span class="asg-kpi-value">{{ kpiTotalCount() }}</span>
          </div>
          <span class="asg-kpi-icon icon-total"><i class="pi pi-layers"></i></span>
        </button>

        <button
          type="button"
          class="asg-kpi-card asg-kpi-overdue"
          [class.is-active]="selectedStatusFilter() === 'OVERDUE'"
          (click)="toggleStatusCard('OVERDUE')"
        >
          <div>
            <span class="asg-kpi-label">Overdue</span>
            <span class="asg-kpi-value">{{ overdueCount() }}</span>
          </div>
          <span class="asg-kpi-icon icon-overdue"><i class="pi pi-exclamation-circle"></i></span>
        </button>

        <button
          type="button"
          class="asg-kpi-card asg-kpi-progress"
          [class.is-active]="selectedStatusFilter() === 'In_Progress'"
          (click)="toggleStatusCard('In_Progress')"
        >
          <div>
            <span class="asg-kpi-label">In Progress</span>
            <span class="asg-kpi-value">{{ inProgressCount() }}</span>
          </div>
          <span class="asg-kpi-icon icon-progress"><i class="pi pi-spinner"></i></span>
        </button>

        <button
          type="button"
          class="asg-kpi-card asg-kpi-review"
          [class.is-active]="selectedStatusFilter() === 'REVIEW_PENDING'"
          (click)="toggleStatusCard('REVIEW_PENDING')"
        >
          <div>
            <span class="asg-kpi-label">In Review</span>
            <span class="asg-kpi-value">{{ reviewPendingCount() }}</span>
          </div>
          <span class="asg-kpi-icon icon-review"><i class="pi pi-clock"></i></span>
        </button>

        <button
          type="button"
          class="asg-kpi-card asg-kpi-completed"
          [class.is-active]="selectedStatusFilter() === 'COMPLETED'"
          (click)="toggleStatusCard('COMPLETED')"
        >
          <div>
            <span class="asg-kpi-label">Completed</span>
            <span class="asg-kpi-value">{{ completedCount() }}</span>
          </div>
          <span class="asg-kpi-icon icon-completed"><i class="pi pi-check"></i></span>
        </button>
      </div>

        <!-- ASSIGNMENTS TAB -->
        <div *ngIf="activeTab() === 'ASSIGNMENTS'">
          <app-table
              [data]="assignments()"
              [columns]="assignmentColumns"
              [globalFilterFields]="['task_set_name', 'branch_name', 'frequency_label', 'status', 'due_schedule_text', 'created_by_display']"
              [actions]="assignmentActions"
              [loading]="loading()"
              [showAddButton]="false"
              [showRefreshButton]="true"
              [paginator]="true"
              [rows]="limit"
              [totalRecords]="totalRecords()"
              [lazy]="true"
              [tableStyle]="{ 'width': '100%' }"
              (onLazyLoad)="handleLazyLoad($event)"
              (onRefresh)="loadAssignments()"
              (onSearch)="handleSearch($event)"
          >
            <!-- Project the Status filter inside the toolbar-actions slot -->
            <div toolbar-actions class="flex align-items-center gap-2">
              <p-select
                *ngIf="isBranchUser"
                [options]="subDeptFilterOptions"
                [ngModel]="selectedSubDeptFilter()"
                (ngModelChange)="onSubDeptFilterChange($event)"
                placeholder="Filter Sub-Dept"
                [showClear]="true"
                optionLabel="label"
                optionValue="value"
                class="w-full sm:w-13rem"
                styleClass="h-2.5rem flex align-items-center"
              ></p-select>
              <p-select
                [options]="taskSetTypeFilterOptions"
                [ngModel]="selectedTaskSetTypeFilter()"
                (ngModelChange)="onTaskSetTypeFilterChange($event)"
                placeholder="Filter by Type"
                [showClear]="true"
                optionLabel="label"
                optionValue="value"
                class="w-full sm:w-12rem"
                styleClass="h-2.5rem flex align-items-center"
              ></p-select>
              <p-select
                [options]="branchFilterOptions()"
                [ngModel]="selectedBranchFilter()"
                (ngModelChange)="onBranchFilterChange($event)"
                placeholder="Filter by Dept/Branch"
                [showClear]="true"
                optionLabel="label"
                optionValue="value"
                class="w-full sm:w-13rem"
                styleClass="h-2.5rem flex align-items-center"
              ></p-select>
              <p-select
                [options]="frequencyFilterOptions"
                [ngModel]="selectedFrequencyFilter()"
                (ngModelChange)="onFrequencyFilterChange($event)"
                placeholder="Filter by Frequency"
                [showClear]="true"
                optionLabel="label"
                optionValue="value"
                class="w-full sm:w-12rem"
                styleClass="h-2.5rem flex align-items-center"
              ></p-select>
              <p-select
                [options]="statusFilterOptions"
                [ngModel]="selectedStatusFilter()"
                (ngModelChange)="onStatusFilterChange($event)"
                placeholder="Filter by Status"
                [showClear]="true"
                optionLabel="label"
                optionValue="value"
                class="w-full sm:w-12rem"
                styleClass="h-2.5rem flex align-items-center"
              ></p-select>
            </div>
          </app-table>
        </div>

        <!-- TASK SETS TAB REMOVED (Moved to Task Sets Master) -->
      </div>

    <!-- Propose Timeline Modal -->
    <p-dialog [visible]="showProposeModal()" (visibleChange)="showProposeModal.set($event)" [style]="{ width: '100%', 'max-width': '450px', 'margin': '1rem' }" header="Propose Timeline" [modal]="true" class="p-fluid">
      <ng-template pTemplate="content">
        <div class="flex flex-column gap-4 mt-3" *ngIf="selectedAssignment()">
          <p class="text-gray-700">Set a proposed completion date for <strong>{{ selectedAssignment()?.task_set_name }}</strong>.</p>
          
          <app-date-field
            label="Proposed Date"
            [field]="proposedDate"
            [required]="true"
            dateFormat="yy-mm-dd">
          </app-date-field>
        </div>
      </ng-template>
      <ng-template pTemplate="footer">
        <button pButton pRipple label="Cancel" icon="pi pi-times" class="p-button-text" (click)="showProposeModal.set(false)"></button>
        <button pButton pRipple label="Propose" icon="pi pi-check" class="p-button-text" [disabled]="!proposedDate()" (click)="proposeTimeline()"></button>
      </ng-template>
    </p-dialog>

    <!-- Assign to Branches Modal -->
    <p-dialog [visible]="showAssignModal()" (visibleChange)="showAssignModal.set($event)" [style]="{ width: '100%', 'max-width': '500px', 'margin': '1rem' }" header="Assign Task Set" [modal]="true" class="p-fluid">
      <ng-template pTemplate="content">
        <div class="flex flex-column gap-4 mt-3" *ngIf="selectedTaskSet()">
          <div class="bg-indigo-50 text-indigo-700 p-3 rounded text-sm">
            Assigning Task Set: <strong>{{ selectedTaskSet()?.name }}</strong>
          </div>
          
          <div class="flex flex-column gap-2">
            <label class="font-medium text-sm text-gray-700">Select Branches <span class="text-red-500">*</span></label>
            <p-multiSelect 
              [options]="branches()" 
              [(ngModel)]="selectedBranchIds" 
              optionLabel="name" 
              optionValue="id" 
              placeholder="Select Branches" 
              styleClass="w-full">
            </p-multiSelect>
          </div>
          
          <div class="flex flex-column gap-1">
            <app-date-field
              label="Proposed Timeline (Due Date)"
              [field]="proposedTimeline"
              [required]="true"
              dateFormat="yy-mm-dd">
            </app-date-field>
            <div class="flex align-items-center gap-1 mt-1">
              <span class="text-xs text-gray-500 mr-1">Quick Presets:</span>
              <button pButton type="button" label="+10 Days" class="p-button-xs p-button-outlined p-button-secondary text-xs py-1 px-2" (click)="setTimelineDays(10)"></button>
              <button pButton type="button" label="+20 Days" class="p-button-xs p-button-outlined p-button-secondary text-xs py-1 px-2" (click)="setTimelineDays(20)"></button>
              <button pButton type="button" label="+30 Days" class="p-button-xs p-button-outlined p-button-secondary text-xs py-1 px-2" (click)="setTimelineDays(30)"></button>
            </div>
          </div>
        </div>
      </ng-template>
      <ng-template pTemplate="footer">
        <button pButton pRipple label="Cancel" icon="pi pi-times" class="p-button-text" (click)="showAssignModal.set(false)"></button>
        <button pButton pRipple label="Assign" icon="pi pi-check" class="p-button-text" [disabled]="selectedBranchIds.length === 0 || !proposedTimeline()" (click)="createAssignments()"></button>
      </ng-template>
    </p-dialog>

  `,
  styles: [`
    .asg-card {
      padding: 1.25rem;
    }

    .asg-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1rem;
    }

    .asg-title-group {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }

    .asg-icon {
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

    .asg-title {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--text-color, #0f172a);
    }

    .asg-subtitle {
      margin: 0.15rem 0 0;
      font-size: 0.82rem;
      color: var(--text-color-secondary, #64748b);
    }

    .asg-kpi-strip {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 0.75rem;
      margin-bottom: 1.15rem;
    }

    .asg-kpi-card {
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

    .asg-kpi-card:hover {
      box-shadow: 0 3px 10px rgba(15, 23, 42, 0.06);
      background: var(--surface-hover, #f8fafc);
    }

    .asg-kpi-card > div {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .asg-kpi-label {
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--text-color-secondary, #64748b);
    }

    .asg-kpi-value {
      font-size: 1.35rem;
      font-weight: 700;
      line-height: 1.2;
      color: var(--text-color, #0f172a);
    }

    .asg-kpi-icon {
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

    .asg-kpi-total.is-active { background: #eff6ff; border-color: #bfdbfe; border-left-color: #2563eb; }
    .asg-kpi-overdue.is-active { background: #fef2f2; border-color: #fecaca; border-left-color: #dc2626; }
    .asg-kpi-progress.is-active { background: #f0f9ff; border-color: #bae6fd; border-left-color: #0284c7; }
    .asg-kpi-review.is-active { background: #fff7ed; border-color: #fed7aa; border-left-color: #ea580c; }
    .asg-kpi-completed.is-active { background: #f0fdf4; border-color: #bbf7d0; border-left-color: #16a34a; }

    .asg-kpi-card.is-active .asg-kpi-label { color: #475569; }
    .asg-kpi-card.is-active .asg-kpi-value { color: #0f172a; }

    :host ::ng-deep .asg-taskset-cell {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      min-width: 180px;
      padding: 1px 0;
    }

    :host ::ng-deep .asg-taskset-title {
      font-weight: 600;
      font-size: 0.84rem;
      line-height: 1.3;
      color: var(--text-color, #0f172a);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    :host ::ng-deep .asg-taskset-meta {
      font-size: 0.72rem;
      color: var(--text-color-secondary, #64748b);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    :host ::ng-deep .asg-branch-text {
      font-weight: 600;
      font-size: 0.79rem;
      line-height: 1.25;
      color: var(--text-color, #1e293b);
    }

    :host ::ng-deep .asg-freq-pill {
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

    :host ::ng-deep .asg-freq-daily { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
    :host ::ng-deep .asg-freq-weekly { background: #f0fdfa; color: #0f766e; border-color: #99f6e4; }
    :host ::ng-deep .asg-freq-fortnight { background: #faf5ff; color: #7e22ce; border-color: #e9d5ff; }
    :host ::ng-deep .asg-freq-monthly { background: #eef2ff; color: #4338ca; border-color: #c7d2fe; }
    :host ::ng-deep .asg-freq-quarterly { background: #fff7ed; color: #c2410c; border-color: #fed7aa; }
    :host ::ng-deep .asg-freq-semi { background: #fdf2f8; color: #be185d; border-color: #fbcfe8; }
    :host ::ng-deep .asg-freq-yearly { background: #f0fdf4; color: #15803d; border-color: #bbf7d0; }
    :host ::ng-deep .asg-freq-once { background: #f1f5f9; color: #475569; border-color: #cbd5e1; }

    :host ::ng-deep .asg-cycle-box {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding: 0.35rem 0.5rem;
      border-radius: 7px;
      background: var(--surface-ground, #f8fafc);
      border: 1px solid var(--surface-border, #e2e8f0);
      min-width: 170px;
    }

    :host ::ng-deep .asg-cycle-top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.35rem;
    }

    :host ::ng-deep .asg-cycle-main {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--text-color, #0f172a);
      white-space: nowrap;
    }

    :host ::ng-deep .asg-cycle-main i {
      color: #2563eb;
      font-size: 0.7rem;
    }

    :host ::ng-deep .asg-cycle-period {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      font-size: 0.68rem;
      color: var(--text-color-secondary, #64748b);
      white-space: nowrap;
    }

    :host ::ng-deep .asg-cycle-track {
      height: 3px;
      border-radius: 999px;
      background: #e2e8f0;
      overflow: hidden;
    }

    :host ::ng-deep .asg-cycle-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #3b82f6, #1d4ed8);
    }

    :host ::ng-deep .asg-progress-cell {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.2rem;
      min-width: 72px;
    }

    :host ::ng-deep .asg-progress-text {
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--text-color, #0f172a);
      white-space: nowrap;
    }

    :host ::ng-deep .asg-progress-track {
      width: 100%;
      height: 4px;
      border-radius: 999px;
      background: #e2e8f0;
      overflow: hidden;
    }

    :host ::ng-deep .asg-progress-fill {
      height: 100%;
      border-radius: 999px;
      background: #2563eb;
    }

    :host ::ng-deep .asg-progress-fill.is-done {
      background: #16a34a;
    }

    :host ::ng-deep .asg-progress-fill.is-empty {
      background: #cbd5e1;
    }

    :host ::ng-deep .asg-due-cell {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--text-color, #0f172a);
      white-space: nowrap;
    }

    :host ::ng-deep .asg-due-cell.is-overdue {
      color: #dc2626;
    }

    :host ::ng-deep .asg-due-time {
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
      .asg-kpi-strip {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    @media (max-width: 640px) {
      .asg-kpi-strip {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `]
})
export class AssignmentsComponent implements OnInit {
  activeTab = signal<'ASSIGNMENTS' | 'TASK_SETS'>('ASSIGNMENTS');

  assignments = signal<any[]>([]);
  totalRecords = signal<number>(0);
  page = 1;
  limit = 10;
  searchQuery = '';

  // Sub-Department filter
  selectedSubDeptFilter = signal<string | null>(null);
  subDeptFilterOptions = [
    { label: 'All Sub-Dept Tasks', value: 'all' },
    { label: 'Sub-Dept Completed', value: 'COMPLETED' },
    { label: 'Sub-Dept Pending', value: 'PENDING' },
    { label: 'Sub-Dept Review Pending', value: 'REVIEW_PENDING' },
    { label: 'Direct Head Dept Only', value: 'direct' }
  ];

  // Status filter
  selectedStatusFilter = signal<string | null>(null);

  // True total KPI counts across all matching records (not just the current page)
  kpiTotalCount = signal<number>(0);
  overdueCount = signal<number>(0);
  inProgressCount = signal<number>(0);
  reviewPendingCount = signal<number>(0);
  completedCount = signal<number>(0);
  statusFilterOptions = [
    { label: 'Pending Timeline', value: 'Pending_Timeline' },
    { label: 'Timeline Review', value: 'Timeline_Review' },
    { label: 'In Progress', value: 'In_Progress' },
    { label: 'Review Pending', value: 'REVIEW_PENDING' },
    { label: 'Completed', value: 'COMPLETED' },
    { label: 'Escalated to CCO', value: 'ESCALATED_TO_CCO' },
    { label: 'Pending Recompliance', value: 'PENDING_RECOMPLIANCE' },
    { label: 'Overdue', value: 'OVERDUE' }
  ];

  selectedFrequencyFilter = signal<string | null>(null);
  frequencyFilterOptions = [
    { label: 'Daily', value: '0' },
    { label: 'Weekly', value: '7' },
    { label: 'Fortnightly', value: '1' },
    { label: 'Monthly', value: '2' },
    { label: 'Quarterly', value: '3' },
    { label: 'Semi-Annual', value: '4' },
    { label: 'Yearly', value: '5' },
    { label: '1-Time', value: '6' }
  ];

  pageTitle = signal<string>('Compliances & Task Sets');
  activeView = signal<'my_assignments' | 'dept_tasks' | null>(null);
  allBranches = signal<any[]>([]);

  selectedTaskSetTypeFilter = signal<string | null>(null);
  taskSetTypeFilterOptions = [
    { label: 'Internal', value: 'INTERNAL' },
    { label: 'Circular Based', value: 'REGULAR' }
  ];

  readonly frequencyLabelMap: Record<string, string> = {
    '0': 'Daily',
    '1': 'Fortnightly',
    '2': 'Monthly',
    '3': 'Quarterly',
    '4': 'Semi-Annual',
    '5': 'Yearly',
    '6': '1-Time',
    '7': 'Weekly'
  };

  taskSets = signal<any[]>([]);
  branches = signal<any[]>([]);
  loading = signal<boolean>(true);

  // Branch filter
  selectedBranchFilter = signal<string | null>(null);

  branchFilterOptions = computed(() => {
    const all = this.allBranches().length > 0 ? this.allBranches() : this.api.getCachedBranches();
    const current = this.branches().length > 0 ? this.branches() : all;
    
    let list: { label: string; value: string }[] = [];
    if (this.isBranchUser) {
      const user = this.auth.currentUser();
      const userBranchId = user?.branch_id ?? user?.branchId;
      const userBranchName = user?.branch_name || user?.branchName;
      
      const mySubDepts = (all || []).filter((b: any) => userBranchId && String(b.parent_id) === String(userBranchId));
      
      if (userBranchName) {
        list.push({ label: userBranchName, value: userBranchName });
      } else if (userBranchId) {
        const found = (all || []).find((b: any) => String(b.id) === String(userBranchId));
        if (found) list.push({ label: found.name, value: found.name });
      }
      
      mySubDepts.forEach((sub: any) => {
        if (!list.some(o => o.value.toLowerCase() === sub.name.toLowerCase())) {
          list.push({ label: sub.name, value: sub.name });
        }
      });

      // Also add any sub-department that appears in loaded assignments, strictly belonging to mySubDepts
      const mySubNames = new Set(mySubDepts.map((sub: any) => (sub.name || '').trim().toLowerCase()));
      (this.assignments() || []).forEach((a: any) => {
        (a.sub_dept_stats?.subDeptNames || []).forEach((sdn: string) => {
          if (mySubNames.has(sdn.trim().toLowerCase()) && !list.some(o => o.value.toLowerCase() === sdn.toLowerCase())) {
            list.push({ label: sdn, value: sdn });
          }
        });
      });
    } else {
      list = (current || []).map((b: any) => ({ label: b.name, value: b.name }));
    }

    if (list.length === 0) {
      const fromAsg = new Set(this.assignments().map((a: any) => a.branch_name).filter(Boolean));
      list = Array.from(fromAsg).sort().map(b => ({ label: b, value: b }));
    }

    const selected = this.selectedBranchFilter();
    if (selected && !list.some(o => o.value.toLowerCase() === selected.toLowerCase())) {
      list.push({ label: selected, value: selected });
    }

    return list;
  });

  // Propose Timeline Modal
  showProposeModal = signal<boolean>(false);
  selectedAssignment = signal<any>(null);
  proposedDate = signal<Date | null>(null);

  // Assign Modal
  showAssignModal = signal<boolean>(false);
  selectedTaskSet = signal<any>(null);
  selectedBranchIds: number[] = [];
  proposedTimeline = signal<Date | null>(null);

  setTimelineDays(days: number) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    this.proposedTimeline.set(d);
  }

  private auth = inject(AuthService);

  get userRole(): string {
    return this.auth.currentUser()?.role || '';
  }

  get isBranchUser(): boolean {
    return this.userRole === 'BRANCH' || this.userRole === 'BRANCH_USER' || this.userRole === 'DEPARTMENT';
  }

  get isReviewerUser(): boolean {
    return this.userRole === 'CCO' || this.userRole === 'CO' || this.userRole === 'ADMIN';
  }

  get isSubDepartmentUser(): boolean {
    const user: any = this.auth.currentUser();
    if (!user) return false;
    const role = (user.role || '').toLowerCase();
    if (user.is_sub_department || user.branch_parent_id || user.parent_id) return true;
    const userName = String(user.username || user.name || '').toLowerCase();
    if (role === 'sub_department' || role.includes('sub_dept') || role.includes('subdepartment')) return true;
    if (userName.includes('sub_') || userName.includes('subdept') || userName.includes('sub_dep')) return true;
    const userBId = user.branch_id || user.branchId;
    if (!userBId) return false;
    const branches = this.allBranches().length > 0 ? this.allBranches() : this.api.getCachedBranches();
    if (!branches.length) return false;
    const userBranch = branches.find((b: any) => String(b.id) === String(userBId));
    return !!(userBranch && userBranch.parent_id);
  }

  assignmentColumns: TableColumn[] = [
    { field: 'task_set_display', header: 'Task Set', type: 'html', width: '30%', sortField: 'task_set_name' },
    { field: 'branch_display', header: 'Dept / Branch', type: 'html', width: '14%' },
    { field: 'cycle_display', header: 'Frequency & Cycle', type: 'html', width: '24%', sortField: 'frequency' },
    { field: 'progress_display', header: 'Progress', type: 'html', width: '11%', align: 'center' },
    { field: 'due_display', header: 'Due Schedule', type: 'html', width: '11%' },
    { field: 'status', header: 'Status', type: 'badge', width: '10%' }
  ];

  taskSetColumns: TableColumn[] = [
    { field: 'name', header: 'Name', width: '40%' },
    { field: 'default_due_date', header: 'Default Due Date', type: 'date', pipeFormat: 'mediumDate', width: '20%' }
  ];

  assignmentActions: TableAction[] = [
    {
      label: 'View',
      icon: 'pi pi-eye',
      command: (row) => this.goToDetails(row)
    },
    {
      label: 'Propose Timeline',
      icon: 'pi pi-clock',
      visible: (row) => this.isPendingTimeline(row.status) && this.isBranchUser && !this.isRowInternal(row),
      command: (row) => this.openProposeModal(row)
    },
    {
      label: 'Timeline Review',
      icon: 'pi pi-pencil',
      visible: (row) => this.isPendingTimeline(row.status) && this.isBranchUser && !this.isRowInternal(row),
      command: (row) => this.goToDetails(row)
    },
    {
      label: 'Timeline Review',
      icon: 'pi pi-pencil',
      visible: (row) => this.isTimelineReview(row.status) && this.isReviewerUser && !this.isRowInternal(row),
      command: (row) => this.goToDetails(row)
    },
    {
      label: 'Review Submission',
      icon: 'pi pi-check',
      visible: (row) => !this.isRowInternal(row) && ((this.isPendingTimeline(row.status) && this.isBranchUser) || (this.isTimelineReview(row.status) && this.isReviewerUser)),
      command: (row) => this.goToDetails(row)
    },
    {
      label: 'Review Compliance',
      icon: 'pi pi-shield',
      visible: (row) => {
        if (this.isSubDepartmentUser) return false;
        const s = (row.status || '').toUpperCase();
        if (s !== 'REVIEW_PENDING' && s !== 'REVIEW PENDING') return false;

        // If created by CO (Regular Circular task set): ONLY Reviewers (CO/CCO) review compliance!
        // Branch user only views the submitted task set.
        if (!this.isBranchCreated(row)) {
          return this.isReviewerUser;
        }

        // If created by Branch / Internal: Branch user reviews sub-department compliance
        return this.isBranchUser;
      },
      command: (row) => this.goToDetails(row)
    },
    {
      label: 'Timeline Details',
      icon: 'pi pi-list',
      visible: (row) => {
        const s = (row.status || '').toUpperCase();
        if (s === 'REVIEW_PENDING' || s === 'REVIEW PENDING' || s === 'COMPLETED') return false;

        return row.status !== 'Pending_Timeline' && row.status !== 'Timeline_Review';
      },
      command: (row) => this.goToDetails(row)
    }
  ];

  isBranchCreated(row: any): boolean {
    if (!row) return false;
    const rawRole = (row.created_by_role || row.creator_role || '').toUpperCase();
    const rawName = (row.created_by_username || row.created_by_name || row.creator_name || '').toLowerCase();
    const createdByDisplay = row.created_by_display || '';

    // If explicitly created by CO, CCO or Admin:
    if (rawRole === 'CO' || rawRole === 'CCO' || rawRole === 'ADMIN') return false;
    if (rawName === 'co' || rawName === 'cco' || rawName === 'admin') return false;
    if (createdByDisplay.includes('(CO)') || createdByDisplay.includes('(CCO)')) return false;

    // If created by Branch / Department:
    if (['BRANCH_USER', 'BRANCH', 'DEPARTMENT', 'SUB_DEPARTMENT', 'BRANCH USER'].includes(rawRole)) return true;
    if (rawName.includes('branch') || rawName.includes('department') || rawName.includes('it_dept')) return true;
    if (createdByDisplay.includes('(Branch)')) return true;

    return false;
  }

  isPendingTimeline(status: string | undefined | null): boolean {
    const s = (status || '').toUpperCase();
    return s === 'PENDING_TIMELINE' || s === 'PENDING TIMELINE';
  }

  isTimelineReview(status: string | undefined | null): boolean {
    const s = (status || '').toUpperCase();
    return s === 'TIMELINE_REVIEW' || s === 'TIMELINE REVIEW';
  }

  isRowInternal(row: any): boolean {
    if (!row) return false;
    const taskSetType = (row.task_set_type || row.type || '').toUpperCase();
    if (taskSetType === 'INTERNAL') return true;
    if (taskSetType === 'REGULAR') return false;
    if (row.circular_id) return false;
    return false;
  }

  taskSetActions: TableAction[] = [
    {
      label: 'Assign to Branches',
      icon: 'pi pi-users',
      command: (row) => this.openAssignModal(row)
    }
  ];

  constructor(private api: ComplianceApiService, private router: Router, private route: ActivatedRoute) { }

  ngOnInit() {
    const cached = this.api.getCachedBranches();
    if (cached && cached.length > 0) {
      this.allBranches.set(cached);
    }

    this.loadTaskSets();

    this.route.queryParams.subscribe(params => {
      const view = params['view'];
      const type = params['type'];
      const status = params['status'];
      const freq = params['frequency'];
      const subDeptParam = params['sub_dept'];

      // Handle sub-department filter from URL
      if (subDeptParam) {
        this.selectedSubDeptFilter.set(subDeptParam);
      } else {
        this.selectedSubDeptFilter.set(null);
      }

      // Handle status filter from URL (only if not a sub_dept filter, to avoid conflicts)
      if (status && !subDeptParam) {
        const s = String(status).trim().toLowerCase();
        if (s === 'pending' || s === 'in_progress' || s === 'in progress') {
          this.selectedStatusFilter.set('In_Progress');
        } else if (s === 'completed' || s === 'complete') {
          this.selectedStatusFilter.set('COMPLETED');
        } else if (s === 'review_pending' || s === 'review pending') {
          this.selectedStatusFilter.set('REVIEW_PENDING');
        } else if (s === 'pending_timeline' || s === 'pending timeline') {
          this.selectedStatusFilter.set('Pending_Timeline');
        } else if (s === 'timeline_review' || s === 'timeline review') {
          this.selectedStatusFilter.set('Timeline_Review');
        } else if (s === 'overdue') {
          this.selectedStatusFilter.set('OVERDUE');
        } else if (s === 'rejected' || s === 'pending_recompliance' || s === 'pending recompliance') {
          this.selectedStatusFilter.set('PENDING_RECOMPLIANCE');
        } else {
          const matched = this.statusFilterOptions.find(o => o.value.toLowerCase() === s);
          this.selectedStatusFilter.set(matched ? matched.value : status);
        }
      } else {
        this.selectedStatusFilter.set(null);
      }

      // Handle frequency filter from URL
      if (freq) {
        this.selectedFrequencyFilter.set(freq);
      } else {
        this.selectedFrequencyFilter.set(null);
      }

      // Handle branch filter from URL
      const branchParam = params['branch'] || params['branch_id'] || params['dept'];
      if (branchParam) {
        const allList = this.allBranches().length > 0 ? this.allBranches() : this.api.getCachedBranches();
        const found = (allList || []).find((b: any) => String(b.id) === String(branchParam) || (b.name && b.name.toLowerCase() === String(branchParam).toLowerCase()));
        this.selectedBranchFilter.set(found ? found.name : branchParam);
      } else {
        this.selectedBranchFilter.set(null);
      }

      if (subDeptParam) {
        const sdUpper = String(subDeptParam).toUpperCase();
        if (sdUpper === 'COMPLETED') {
          this.pageTitle.set('Completed Sub-Department Tasks');
        } else if (sdUpper === 'PENDING') {
          this.pageTitle.set('Pending Sub-Department Tasks');
        } else if (sdUpper === 'REVIEW_PENDING') {
          this.pageTitle.set('Review-Pending Sub-Department Tasks');
        } else if (sdUpper === 'DIRECT' || sdUpper === 'HEAD' || sdUpper === 'MAIN') {
          this.pageTitle.set('Head Department Direct Tasks');
        } else {
          this.pageTitle.set('Sub-Department Tasks');
        }
        this.activeView.set('dept_tasks');
        this.selectedTaskSetTypeFilter.set(null);
      } else if (view === 'dept_tasks') {
        this.activeView.set('dept_tasks');
        this.pageTitle.set('Department Tasks');
        this.selectedTaskSetTypeFilter.set(null);
      } else if (view === 'my_assignments') {
        this.activeView.set('my_assignments');
        this.pageTitle.set('My Assignments');
        this.selectedTaskSetTypeFilter.set(null);
      } else if (type === 'INTERNAL') {
        this.activeView.set(null);
        this.selectedTaskSetTypeFilter.set('INTERNAL');
        this.pageTitle.set('Internal Compliances');
      } else if (type === 'REGULAR' || type === 'CIRCULAR_BASED') {
        this.activeView.set(null);
        this.selectedTaskSetTypeFilter.set('REGULAR');
        this.pageTitle.set('Circular Compliances');
      } else {
        this.activeView.set(null);
        this.selectedTaskSetTypeFilter.set(null);
        this.pageTitle.set('Compliances & Task Sets');
      }

      this.page = 1;
      this.loadAssignments();
    });

    this.api.getBranches().subscribe(data => {
      this.allBranches.set(data || []);
      const topLevelBranches = (data || []).filter((b: any) => !b.parent_id);
      const user = this.auth.currentUser();
      let managedBranches = topLevelBranches;
      if (user && user.role === 'CO') {
        const userMapped = topLevelBranches.filter((b: any) => String(b.co_user_id) === String(user.id));
        if (userMapped.length > 0) {
          managedBranches = userMapped;
        } else if (user.managed_branch_ids && user.managed_branch_ids.length > 0) {
          const ids = new Set(user.managed_branch_ids);
          const filtered = topLevelBranches.filter((b: any) => ids.has(b.id));
          if (filtered.length > 0) managedBranches = filtered;
        }
      } else if (user && user.role === 'CCO') {
        const userMapped = topLevelBranches.filter((b: any) => String(b.cco_user_id) === String(user.id));
        if (userMapped.length > 0) {
          managedBranches = userMapped;
        } else if (user.managed_branch_ids && user.managed_branch_ids.length > 0) {
          const ids = new Set(user.managed_branch_ids);
          const filtered = topLevelBranches.filter((b: any) => ids.has(b.id));
          if (filtered.length > 0) managedBranches = filtered;
        }
      }
      this.branches.set(managedBranches);
      this.loadAssignments();
    });
  }

  loadAssignments() {
    const params: any = {
      limit: 1000,
    };
    if (this.searchQuery) params.search = this.searchQuery;
    // Note: status filtering is applied client-side after computing true KPI totals across all records
    const frequency = this.selectedFrequencyFilter();
    if (frequency) params.frequency = frequency;
    const type = this.selectedTaskSetTypeFilter();
    if (type) params.task_set_type = type;

    const user = this.auth.currentUser();
    const currentBranches = this.branches();
    let allowedBranchNames: string[] = [];
    if (user && user.role === 'CO' && currentBranches.length > 0) {
      const userMapped = currentBranches.filter((b: any) => String(b.co_user_id) === String(user.id));
      if (userMapped.length > 0) {
        allowedBranchNames = userMapped.map((b: any) => (b.name || '').trim().toLowerCase());
      } else if (user.managed_branch_ids && user.managed_branch_ids.length > 0) {
        const ids = new Set(user.managed_branch_ids);
        allowedBranchNames = currentBranches.filter((b: any) => ids.has(b.id)).map((b: any) => (b.name || '').trim().toLowerCase());
      }
    } else if (user && user.role === 'CCO' && currentBranches.length > 0) {
      const userMapped = currentBranches.filter((b: any) => String(b.cco_user_id) === String(user.id));
      if (userMapped.length > 0) {
        allowedBranchNames = userMapped.map((b: any) => (b.name || '').trim().toLowerCase());
      } else if (user.managed_branch_ids && user.managed_branch_ids.length > 0) {
        const ids = new Set(user.managed_branch_ids);
        allowedBranchNames = currentBranches.filter((b: any) => ids.has(b.id)).map((b: any) => (b.name || '').trim().toLowerCase());
      }
    }

    this.loading.set(true);
    this.api.getAssignments(params).subscribe({
      next: (res) => {
        let data = res.data || [];
        if (allowedBranchNames.length > 0) {
          const allowedSet = new Set(allowedBranchNames);
          data = data.filter((r: any) => r.branch_name && allowedSet.has(r.branch_name.trim().toLowerCase()));
        }

        const user = this.auth.currentUser();
        const userBranchId = user?.branch_id ?? user?.branchId;
        const userBranchName = (user?.branch_name || user?.branchName || '').trim().toLowerCase();
        const allBranchesList = this.allBranches().length > 0 ? this.allBranches() : this.api.getCachedBranches();
        const userBranchObj = (allBranchesList || []).find((b: any) => userBranchId && String(b.id) === String(userBranchId));
        const userBranchActualName = (userBranchObj?.name || '').trim().toLowerCase();

        // Sub-departments belonging to this user's branch/department
        const mySubDepts = allBranchesList.filter((b: any) => userBranchId && String(b.parent_id) === String(userBranchId));
        const subDeptIds = new Set(mySubDepts.map((b: any) => Number(b.id)));
        const subDeptNames = new Set(mySubDepts.map((b: any) => (b.name || '').trim().toLowerCase()));

        const view = this.activeView();
        const isSubDeptUser = this.isSubDepartmentUser;

        if (isSubDeptUser) {
          // Check for any task sets where this sub-department has delegated tasks but no assignment row was returned by API
          (this.taskSets() || []).forEach((ts: any) => {
            const matchingSubTasks = (ts.tasks || []).filter((t: any) =>
              (t.sub_dept_id && userBranchId && String(t.sub_dept_id) === String(userBranchId)) ||
              (t.sub_dept_name && userBranchName && t.sub_dept_name.trim().toLowerCase() === userBranchName)
            );
            if (matchingSubTasks.length > 0) {
              const alreadyPresent = data.some((a: any) => Number(a.task_set_id) === Number(ts.id));
              if (!alreadyPresent) {
                const totalT = matchingSubTasks.length;
                const completedT = matchingSubTasks.filter((t: any) => t.compliance_status === 'COMPLIED' || t.compliance_status === 'NOT_COMPLIED' || t.status === 'COMPLETED' || !!t.remarks?.trim() || t.has_evidence).length;
                data.push({
                  id: -(ts.id * 1000 + Number(userBranchId || 1)),
                  task_set_id: ts.id,
                  task_set_name: ts.name,
                  task_set_type: ts.type || 'INTERNAL',
                  circular_id: ts.circular_id,
                  frequency: ts.frequency,
                  due_time: ts.due_time,
                  due_schedule: ts.due_schedule,
                  branch_id: userBranchId,
                  branch_name: user?.branch_name || user?.branchName,
                  is_overdue: false,
                  total_tasks: totalT,
                  completed_tasks: completedT,
                  proposed_timeline: ts.start_date || ts.default_due_date,
                  status: (totalT > 0 && completedT === totalT) ? 'COMPLETED' : 'In_Progress',
                  tasks: matchingSubTasks,
                  is_synthetic: true
                });
              }
            }
          });
        } else if (view === 'dept_tasks' || this.selectedSubDeptFilter() || this.isBranchUser) {
          // Department Tasks View / Sub-Department filter:
          // Keep all assignments belonging to this department, its sub-departments,
          // or containing delegated sub-department tasks!
          const filteredAssignments = data.filter((r: any) => {
            const rBranchName = (r.branch_name || '').trim().toLowerCase();
            const isForMyDept = (userBranchId && String(r.branch_id) === String(userBranchId)) ||
              (userBranchName && rBranchName === userBranchName) ||
              (userBranchActualName && rBranchName === userBranchActualName);
            const isForMySubDept = (r.branch_id && subDeptIds.has(Number(r.branch_id))) ||
              (rBranchName && subDeptNames.has(rBranchName));
            return isForMyDept || isForMySubDept || !userBranchId;
          });

          const syntheticAssignments: any[] = [];

          (this.taskSets() || []).forEach((ts: any) => {
            const bNamesList = (ts.branch_names || '')
              .split(',')
              .map((b: string) => b.trim().toLowerCase())
              .filter(Boolean);

            const isForDeptOrSub = bNamesList.includes(userBranchName) ||
              (userBranchActualName && bNamesList.includes(userBranchActualName)) ||
              (ts.created_by_name && userBranchName && ts.created_by_name.toLowerCase().includes(userBranchName)) ||
              String(ts.created_by) === String(user?.id) ||
              mySubDepts.some((sub: any) => bNamesList.includes((sub.name || '').trim().toLowerCase()));

            if (isForDeptOrSub) {
              const alreadyAssigned = filteredAssignments.some((a: any) =>
                Number(a.task_set_id) === Number(ts.id)
              );
              if (!alreadyAssigned) {
                const totalT = (ts.tasks || []).length;
                const completedT = (ts.tasks || []).filter((t: any) => t.compliance_status === 'COMPLIED' || t.status === 'COMPLETED').length;
                syntheticAssignments.push({
                  id: -(ts.id * 1000 + Number(userBranchId || 1)),
                  task_set_id: ts.id,
                  task_set_name: ts.name,
                  task_set_type: ts.type || 'INTERNAL',
                  circular_id: ts.circular_id,
                  frequency: ts.frequency,
                  due_time: ts.due_time,
                  due_schedule: ts.due_schedule,
                  branch_id: userBranchId,
                  branch_name: user?.branch_name || user?.branchName,
                  is_overdue: false,
                  total_tasks: totalT,
                  completed_tasks: completedT,
                  proposed_timeline: ts.start_date || ts.default_due_date,
                  status: (totalT > 0 && completedT === totalT) ? 'COMPLETED' : 'In_Progress',
                  tasks: ts.tasks || [],
                  is_synthetic: true
                });
              }
            }
          });

          data = [...filteredAssignments, ...syntheticAssignments];
        } else if (view === 'my_assignments') {
          // Show assignments assigned directly to this department (excludes sub-department assignments)
          data = data.filter((r: any) => {
            const rBranchName = (r.branch_name || '').trim().toLowerCase();
            const isSubDept = (r.branch_id && subDeptIds.has(r.branch_id)) ||
              (rBranchName && subDeptNames.has(rBranchName));
            return !isSubDept;
          });
        }

        // Fetch assignment tasks for all candidate real rows so sub-department delegations and actual task counts are 100% accurate
        const candidateRealRows = data.filter((r: any) => r.id && Number(r.id) > 0 && !r.is_synthetic);
        const taskRequests = candidateRealRows.map((r: any) =>
          this.api.getAssignmentTasks(Number(r.id)).pipe(
            map(tasks => ({ id: r.id, tasks })),
            catchError(() => of({ id: r.id, tasks: [] }))
          )
        );

        const processFilteredData = () => {
          // 1. Calculate sub_dept_stats for every row
          data.forEach((r: any) => {
            const rTasks = r.tasks || [];
            let aTotal = 0;
            let aCompleted = 0;
            let aPending = 0;
            let aReviewPending = 0;
            const subDeptNamesSet = new Set<string>();

            rTasks.forEach((t: any) => {
              const targetSubDeptId = t.sub_dept_id ? Number(t.sub_dept_id) : (r.branch_id ? Number(r.branch_id) : null);
              const targetSubDeptName = (t.sub_dept_name || '').trim().toLowerCase();

              const isAssignedSubDept =
                (targetSubDeptId !== null && subDeptIds.has(targetSubDeptId)) ||
                (targetSubDeptName && subDeptNames.has(targetSubDeptName));

              if (isAssignedSubDept) {
                aTotal++;
                if (targetSubDeptName && subDeptNames.has(targetSubDeptName)) {
                  subDeptNamesSet.add((t.sub_dept_name || '').trim());
                } else if (targetSubDeptId !== null && subDeptIds.has(targetSubDeptId)) {
                  const sObj = allBranchesList.find((b: any) => Number(b.id) === targetSubDeptId);
                  if (sObj?.name) subDeptNamesSet.add(sObj.name.trim());
                }

                const isApproved = t.review_status === 'APPROVED';
                const hasSubSubmission = !!(t.remarks?.trim() || t.has_evidence || t.evidence_url || t.compliance_status === 'COMPLIED' || t.status === 'COMPLETED');

                if (isApproved) {
                  aCompleted++;
                } else if (t.review_status === 'NEEDS_REDO') {
                  aPending++;
                } else if (hasSubSubmission || t.review_status === 'IN_REVIEW' || t.review_status === 'REVIEW_PENDING' || t.status === 'REVIEW_PENDING') {
                  aReviewPending++;
                } else {
                  aPending++;
                }
              }
            });

            r.sub_dept_stats = {
              total: aTotal,
              completed: aCompleted,
              pending: aPending,
              reviewPending: aReviewPending,
              subDeptNames: Array.from(subDeptNamesSet)
            };
          });

          // 2. Filter by sub_dept if filter is active
          const activeSubDept = this.selectedSubDeptFilter();
          if (activeSubDept) {
            const sdUpper = activeSubDept.toUpperCase();
            if (sdUpper === 'ALL' || sdUpper === 'TRUE') {
              data = data.filter((r: any) => (r.sub_dept_stats?.total || 0) > 0);
            } else if (sdUpper === 'COMPLETED') {
              data = data.filter((r: any) => (r.sub_dept_stats?.completed || 0) > 0);
            } else if (sdUpper === 'PENDING') {
              data = data.filter((r: any) => (r.sub_dept_stats?.pending || 0) > 0);
            } else if (sdUpper === 'REVIEW_PENDING') {
              data = data.filter((r: any) => (r.sub_dept_stats?.reviewPending || 0) > 0);
            } else if (sdUpper === 'DIRECT' || sdUpper === 'HEAD' || sdUpper === 'MAIN') {
              data = data.filter((r: any) => ((r.tasks || []).length - (r.sub_dept_stats?.total || 0)) > 0);
            }
          }

          // 3. Filter by branch if selected in dropdown or query params
          const activeBranch = this.selectedBranchFilter();
          if (activeBranch) {
            const bMatch = activeBranch.trim().toLowerCase();
            const matchedBranchObj = (allBranchesList || []).find(
              (b: any) => (b.name || '').trim().toLowerCase() === bMatch || String(b.id) === bMatch
            );
            const matchedBranchId = matchedBranchObj ? String(matchedBranchObj.id) : null;
            data = data.filter((r: any) => {
              const rName = (r.branch_name || '').trim().toLowerCase();
              const rId = String(r.branch_id || '');
              const hasSubDeptMatch =
                r.sub_dept_stats?.subDeptNames?.some((sdn: string) => sdn.toLowerCase() === bMatch) ||
                (r.tasks || []).some((t: any) => {
                  const tSubName = (t.sub_dept_name || '').trim().toLowerCase();
                  const tSubId = t.sub_dept_id != null ? String(t.sub_dept_id) : '';
                  return tSubName === bMatch || tSubId === bMatch || (matchedBranchId !== null && tSubId === matchedBranchId);
                });
              if (activeSubDept && (activeSubDept.toUpperCase() === 'DIRECT' || activeSubDept.toUpperCase() === 'HEAD' || activeSubDept.toUpperCase() === 'MAIN')) {
                return rName === bMatch || rId === bMatch;
              }
              if (view === 'dept_tasks' && (bMatch === userBranchName || bMatch === userBranchActualName)) {
                return rName === bMatch || subDeptNames.has(rName) || hasSubDeptMatch;
              }
              return rName === bMatch || rId === bMatch || hasSubDeptMatch;
            });
          }

          // 4. Filter by type if selected in dropdown
          const activeType = this.selectedTaskSetTypeFilter();
          if (activeType === 'INTERNAL') {
            data = data.filter((r: any) => (r.task_set_type || r.type || '').toUpperCase() === 'INTERNAL');
          } else if (activeType === 'REGULAR' || activeType === 'CIRCULAR_BASED') {
            data = data.filter((r: any) => (r.task_set_type || r.type || '').toUpperCase() !== 'INTERNAL');
          }

          // Compute accurate KPI counts across ALL matching rows before filtering by status card
          let kpiOverdue = 0;
          let kpiInProgress = 0;
          let kpiReview = 0;
          let kpiCompleted = 0;
          for (const r of data) {
            const rowStatus = String(r.status || '').toUpperCase();
            if (rowStatus === 'COMPLETED') {
              kpiCompleted++;
            } else if (r.is_overdue || rowStatus === 'OVERDUE') {
              kpiOverdue++;
            } else if (['REVIEW_PENDING', 'TIMELINE_REVIEW', 'ESCALATED_TO_CCO'].includes(rowStatus)) {
              kpiReview++;
            } else if (rowStatus === 'IN_PROGRESS' || rowStatus === 'IN PROGRESS') {
              kpiInProgress++;
            }
          }
          this.kpiTotalCount.set(data.length);
          this.overdueCount.set(kpiOverdue);
          this.inProgressCount.set(kpiInProgress);
          this.reviewPendingCount.set(kpiReview);
          this.completedCount.set(kpiCompleted);

          // 5. Filter by status if selected in dropdown or query params
          const activeStatus = this.selectedStatusFilter();
          if (activeStatus) {
            const sUpper = activeStatus.toUpperCase();
            data = data.filter((r: any) => {
              const rowStatus = String(r.status || '').toUpperCase();
              if (sUpper === 'OVERDUE') {
                return r.is_overdue && rowStatus !== 'COMPLETED';
              }
              if (sUpper === 'PENDING_RECOMPLIANCE' || sUpper === 'REJECTED') {
                return rowStatus === 'REJECTED' || rowStatus === 'PENDING_RECOMPLIANCE';
              }
              if (sUpper === 'IN_PROGRESS' || sUpper === 'IN PROGRESS') {
                return rowStatus === 'IN_PROGRESS' || rowStatus === 'IN PROGRESS';
              }
              return rowStatus === sUpper;
            });
          }

          const totalCount = data.length;
          this.totalRecords.set(totalCount);

          // Client-side paginate
          const startIndex = (this.page - 1) * this.limit;
          const paginatedData = data.slice(startIndex, startIndex + this.limit);

          this.assignments.set(this.transformAssignments(paginatedData));
          this.loading.set(false);
        };

        if (candidateRealRows.length > 0) {
          forkJoin(taskRequests).subscribe({
            next: (results) => {
              const tasksByAsgId = new Map<number, any[]>();
              results.forEach((res: any) => {
                if (res && res.id) {
                  tasksByAsgId.set(Number(res.id), res.tasks || []);
                }
              });

              data.forEach((r: any) => {
                if (r.id && tasksByAsgId.has(Number(r.id))) {
                  r.tasks = tasksByAsgId.get(Number(r.id));
                }
              });

              processFilteredData();
            },
            error: () => {
              processFilteredData();
            }
          });
        } else {
          processFilteredData();
        }
      },
      error: (err) => {
        console.error('Failed to load assignments:', err);
        this.loading.set(false);
      }
    });
  }

  formatCompliancePeriodInfo(row: any, ts: any): { cycleLabel: string; periodRangeLabel: string } {
    return getCompliancePeriodInfo({
      frequency: row.frequency || ts?.frequency,
      startDate: row.start_date || row.tasks?.[0]?.start_date || ts?.start_date,
      endDate: row.end_date || row.tasks?.[0]?.end_date || ts?.end_date,
      proposedTimeline: row.proposed_timeline,
      createdAt: row.created_at
    });
  }

  private transformAssignments(rows: any[]): any[] {
    const user: any = this.auth.currentUser();
    const userBranchId = user?.branch_id ?? user?.branchId;
    const userBranchName = (user?.branch_name || user?.branchName || '').trim().toLowerCase();
    const isSubDeptUser = this.isSubDepartmentUser;
    const view = this.activeView();
    const allBranchesList = this.allBranches().length > 0 ? this.allBranches() : this.api.getCachedBranches();
    const userBranchObj = (allBranchesList || []).find((b: any) => userBranchId && String(b.id) === String(userBranchId));
    const userBranchActualName = (userBranchObj?.name || '').trim().toLowerCase();
    const mySubDepts = allBranchesList.filter((b: any) => userBranchId && String(b.parent_id) === String(userBranchId));
    const subDeptIds = new Set(mySubDepts.map((b: any) => Number(b.id)));
    const subDeptNames = new Set(mySubDepts.map((b: any) => (b.name || '').trim().toLowerCase()));

    return rows.map(row => {
      const ts = (this.taskSets() || []).find((s: any) => Number(s.id) === Number(row.task_set_id));
      const tsTasks = (row.tasks && row.tasks.length > 0) ? row.tasks : (ts?.tasks || []);

      let total = parseInt(row.total_tasks, 10) || (tsTasks.length || 0);
      let completed = parseInt(row.completed_tasks, 10) || 0;

      // Calculate task count based on sub-department delegation
      if (isSubDeptUser && tsTasks.length > 0) {
        const mySubTasks = tsTasks.filter((t: any) => {
          // 1. Match on sub_dept_id
          if (t.sub_dept_id && userBranchId && String(t.sub_dept_id) === String(userBranchId)) {
            return true;
          }
          // 2. Match on sub_dept_name
          if (t.sub_dept_name) {
            const sdn = String(t.sub_dept_name).trim().toLowerCase();
            if (userBranchName && sdn === userBranchName) return true;
            if (userBranchActualName && sdn === userBranchActualName) return true;
            const cleanSdn = sdn.replace(/[^a-z0-9]/g, '');
            const cleanUbn = userBranchName.replace(/[^a-z0-9]/g, '');
            const cleanUban = userBranchActualName.replace(/[^a-z0-9]/g, '');
            if (cleanUbn && (cleanSdn.includes(cleanUbn) || cleanUbn.includes(cleanSdn))) return true;
            if (cleanUban && (cleanSdn.includes(cleanUban) || cleanUban.includes(cleanSdn))) return true;
          }
          // 3. If direct assignment created for this sub-department and not delegated to another sub-dept
          const taskBranchId = t.branch_id || (tsTasks.length > 0 ? tsTasks[0].branch_id : row.branch_id);
          if (taskBranchId && userBranchId && String(taskBranchId) === String(userBranchId)) {
            return !t.sub_dept_id || String(t.sub_dept_id) === String(userBranchId);
          }
          return false;
        });

        if (mySubTasks.length > 0) {
          total = mySubTasks.length;
          completed = mySubTasks.filter((t: any) =>
            t.compliance_status === 'COMPLIED' ||
            t.compliance_status === 'NOT_COMPLIED' ||
            t.status === 'COMPLETED' ||
            !!t.remarks?.trim() ||
            !!t.temp_remarks?.trim() ||
            t.has_evidence ||
            !!t.evidence_file_name
          ).length;
        }
      } else if (view === 'dept_tasks' && tsTasks.length > 0) {
        const targetSubId = row.branch_id;
        const targetSubName = (row.branch_name || '').trim().toLowerCase();
        if (subDeptIds.has(Number(targetSubId)) || subDeptNames.has(targetSubName)) {
          const subTasks = tsTasks.filter((t: any) =>
            (t.sub_dept_id && String(t.sub_dept_id) === String(targetSubId)) ||
            (t.branch_id && String(t.branch_id) === String(targetSubId)) ||
            (t.sub_dept_name && t.sub_dept_name.trim().toLowerCase() === targetSubName)
          );
          if (subTasks.length > 0) {
            total = subTasks.length;
            completed = subTasks.filter((t: any) =>
              t.compliance_status === 'COMPLIED' ||
              t.compliance_status === 'NOT_COMPLIED' ||
              t.status === 'COMPLETED' ||
              !!t.remarks?.trim() ||
              !!t.temp_remarks?.trim() ||
              t.has_evidence ||
              !!t.evidence_file_name
            ).length;
          }
        } else {
          total = tsTasks.length;
          completed = tsTasks.filter((t: any) =>
            t.compliance_status === 'COMPLIED' ||
            t.compliance_status === 'NOT_COMPLIED' ||
            t.status === 'COMPLETED' ||
            !!t.remarks?.trim() ||
            !!t.temp_remarks?.trim() ||
            t.has_evidence ||
            !!t.evidence_file_name
          ).length;
        }
      } else if (tsTasks.length > 0) {
        total = tsTasks.length;
        completed = tsTasks.filter((t: any) =>
          t.compliance_status === 'COMPLIED' ||
          t.compliance_status === 'NOT_COMPLIED' ||
          t.status === 'COMPLETED' ||
          !!t.remarks?.trim() ||
          !!t.temp_remarks?.trim() ||
          t.has_evidence ||
          !!t.evidence_file_name
        ).length;
      }

      const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
      const typeStr = (row.task_set_type || row.type || row.task_set?.type || '').toUpperCase();
      const isInternal = typeStr === 'INTERNAL' || (!row.circular_id && !row.circular_name && !row.circular_no);

      const isHeadUser = !isSubDeptUser && this.isBranchUser;
      const subDeptTasks = tsTasks.filter((t: any) =>
        (t.sub_dept_id && subDeptIds.has(Number(t.sub_dept_id))) ||
        (t.sub_dept_name && subDeptNames.has(String(t.sub_dept_name).trim().toLowerCase()))
      );
      const submittedSubDeptTasks = subDeptTasks.filter((t: any) =>
        (t.compliance_status === 'COMPLIED' || t.compliance_status === 'NOT_COMPLIED' || !!t.remarks?.trim() || !!t.temp_remarks?.trim() || t.has_evidence || !!t.evidence_file_name || t.status === 'COMPLETED') &&
        t.review_status !== 'APPROVED'
      );

      let rowStatus = row.status || (isInternal ? 'In_Progress' : 'Pending_Timeline');

      // Internal tasks do not require timeline proposals or CO review (completed directly within department):
      if (isInternal) {
        const uStatus = String(rowStatus).toUpperCase();
        if (uStatus === 'PENDING_TIMELINE' || uStatus === 'PENDING TIMELINE' || uStatus === 'PENDING' || uStatus === 'REVIEW_PENDING' || uStatus === 'REVIEW PENDING') {
          rowStatus = (row.status?.toUpperCase() === 'COMPLETED') ? 'COMPLETED' : 'REVIEW_PENDING';
        }
      } else if (tsTasks.length > 0 && isHeadUser) {
        // For circular task sets: if sub-department tasks are still pending Head review/acceptance, keep status In_Progress
        const hasUnapprovedSubTasks = subDeptTasks.some((t: any) => t.review_status !== 'APPROVED');
        if (hasUnapprovedSubTasks && (String(rowStatus).toUpperCase() === 'REVIEW_PENDING' || String(rowStatus).toUpperCase() === 'REVIEW PENDING')) {
          rowStatus = 'In_Progress';
        }
      }

      // Check delegated tasks status (re-compliance flags):
      if (tsTasks.length > 0) {
        const hasNeedsRedo = tsTasks.some((t: any) => t.review_status === 'NEEDS_REDO');
        if (hasNeedsRedo) {
          rowStatus = 'PENDING_RECOMPLIANCE';
        }
      }

      // If viewing filtered Sub-Dept view, align row status with sub-dept progress
      const hasSubDeptTasks = row.sub_dept_stats && row.sub_dept_stats.total > 0;
      if (this.selectedSubDeptFilter() && hasSubDeptTasks) {
        if (row.sub_dept_stats.completed === row.sub_dept_stats.total && row.sub_dept_stats.total > 0) {
          rowStatus = 'COMPLETED';
        } else if (row.sub_dept_stats.reviewPending > 0) {
          rowStatus = 'REVIEW_PENDING';
        } else if (row.sub_dept_stats.pending > 0) {
          rowStatus = 'In_Progress';
        }
      }

      // Format standard Date string dd/MM/yyyy
      let dateStr = '';
      if (row.proposed_timeline) {
        const d = new Date(row.proposed_timeline);
        if (!isNaN(d.getTime())) {
          dateStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        }
      }

      // Combine Date with Time if available
      let dueScheduleText = dateStr || 'N/A';
      if (row.due_time) {
        dueScheduleText += ` ${row.due_time}`;
      }

      // Format created_by with origin tag
      const rawRole = (row.created_by_role || row.creator_role || ts?.created_by_role || ts?.creator_role || '').toUpperCase();
      const rawName = row.created_by_username || row.created_by_name || row.creator_name || ts?.created_by_username || ts?.created_by_name || ts?.creator_name || (row.created_by ? `User #${row.created_by}` : '');

      const isExplicitBranch = ['BRANCH_USER', 'BRANCH', 'DEPARTMENT', 'SUB_DEPARTMENT', 'BRANCH USER'].includes(rawRole) ||
        rawName.toLowerCase().includes('branch') ||
        rawName.toLowerCase().includes('department') ||
        rawName.toLowerCase().includes('it_dept');
      const isCCO = rawRole === 'CCO' || rawName.toLowerCase().includes('cco');

      let originTag = 'CO';
      if (isCCO) {
        originTag = 'CCO';
      } else if (rawRole === 'CO' || rawName.toLowerCase() === 'co') {
        originTag = 'CO';
      } else if (isExplicitBranch) {
        originTag = 'Branch';
      } else if (isInternal) {
        originTag = 'Branch';
      } else {
        // Regular circular compliance tasks default to CO
        originTag = 'CO';
      }

      const createdByDisplay = rawName ? `${rawName} (${originTag})` : originTag;
      const hasSubDeptSubmission = isHeadUser && submittedSubDeptTasks.length > 0 && rowStatus !== 'COMPLETED';

      const baseName = row.task_set_name || ts?.name || 'Task Set';
      const { cycleLabel, periodRangeLabel } = this.formatCompliancePeriodInfo(row, ts);

      let taskSetDisplay = `
        <div class="asg-taskset-cell">
          <span class="asg-taskset-title" title="${baseName}">${baseName}</span>
          <span class="asg-taskset-meta">By: ${createdByDisplay}</span>
          ${hasSubDeptSubmission ? `
            <span class="subdept-pulse-badge" title="Sub-department compliance has been submitted and is awaiting your review">
              <span class="pulse-dot"></span>
              <span>${submittedSubDeptTasks.length === 1 ? 'Sub-Dept Submitted' : `${submittedSubDeptTasks.length} Sub-Depts Submitted`}</span>
            </span>
          ` : ''}
        </div>
      `;

      const freqName = this.frequencyLabelMap[String(row.frequency)?.trim()] ?? row.frequency ?? '—';
      const freqClass = this.getFrequencyClass(freqName);
      const frequencyBadge = `<span class="asg-freq-pill ${freqClass}">${freqName}</span>`;

      let cycleProgressHtml = '';
      const dayMatch = cycleLabel?.match(/Day\s+(\d+)\s+of\s+(\d+)/i);
      if (dayMatch) {
        const currentDay = Number(dayMatch[1]);
        const totalDays = Number(dayMatch[2]);
        const cyclePct = totalDays > 0 ? Math.min(100, Math.max(0, Math.round((currentDay / totalDays) * 100))) : 0;
        cycleProgressHtml = `
          <div class="asg-cycle-track" title="${cyclePct}% through task set period">
            <div class="asg-cycle-fill" style="width: ${cyclePct}%;"></div>
          </div>
        `;
      }

      const cleanPeriod = periodRangeLabel ? periodRangeLabel.replace('Period: ', '') : '';
      const cycleDisplay = `
        <div class="asg-cycle-box">
          <div class="asg-cycle-top">
            ${frequencyBadge}
            <span class="asg-cycle-main">
              <i class="pi pi-calendar-clock"></i>
              <span>${cycleLabel || '—'}</span>
            </span>
          </div>
          ${cycleProgressHtml}
          ${cleanPeriod ? `<span class="asg-cycle-period"><i class="pi pi-arrows-h" style="font-size: 0.62rem;"></i> ${cleanPeriod}</span>` : ''}
        </div>
      `;

      const isOverdue = String(rowStatus || '').toUpperCase() === 'OVERDUE';
      const dueDisplay = `
        <div class="asg-due-cell ${isOverdue ? 'is-overdue' : ''}">
          <span>${dateStr || 'N/A'}</span>
          ${row.due_time ? `<span class="asg-due-time"><i class="pi pi-clock" style="font-size: 0.65rem;"></i> ${row.due_time}</span>` : ''}
        </div>
      `;

      let branchDisplay = `<span class="asg-branch-text">${row.branch_name || '—'}</span>`;
      if (hasSubDeptTasks) {
        const subDeptNames = row.sub_dept_stats.subDeptNames || [];
        const subDeptNameStr = subDeptNames.length > 0 ? subDeptNames.join(', ') : 'Sub-Department';
        branchDisplay = `
          <div style="display: flex; flex-direction: column; gap: 3px; align-items: flex-start;">
            <span class="asg-branch-text">${row.branch_name || '—'}</span>
            <span class="sub-dept-chip" title="Delegated to Sub-Department: ${subDeptNameStr}">
              <i class="pi pi-users" style="font-size: 0.68rem;"></i> ${subDeptNameStr}
            </span>
          </div>
        `;
      }

      let progressText = total > 0 ? `${completed} / ${total} (${pct}%)` : '—';
      let effectivePct = pct;
      if (this.selectedSubDeptFilter() && hasSubDeptTasks) {
        const sTotal = row.sub_dept_stats.total;
        const sDone = row.sub_dept_stats.completed;
        const sPct = sTotal > 0 ? Math.round((sDone / sTotal) * 100) : 0;
        effectivePct = sPct;
        progressText = `${sDone} / ${sTotal} (${sPct}%)`;
      }

      const progressFillClass = effectivePct >= 100 ? 'is-done' : (effectivePct === 0 ? 'is-empty' : '');
      const progressDisplay = progressText !== '—' ? `
        <div class="asg-progress-cell">
          <span class="asg-progress-text">${progressText}</span>
          <div class="asg-progress-track">
            <div class="asg-progress-fill ${progressFillClass}" style="width: ${effectivePct}%;"></div>
          </div>
        </div>
      ` : '—';

      return {
        ...row,
        task_set_display: taskSetDisplay,
        status: rowStatus,
        task_set_type: isInternal ? 'INTERNAL' : (row.task_set_type || row.type || 'REGULAR'),
        created_by_display: createdByDisplay,
        frequency_label: freqName,
        frequency_badge: frequencyBadge,
        cycle_display: cycleDisplay,
        branch_display: branchDisplay,
        progress_display: progressDisplay,
        due_display: dueDisplay,
        progress_text: progressText,
        due_schedule_text: dueScheduleText
      };
    });
  }

  handleLazyLoad(event: any) {
    this.page = Math.floor(event.first / event.rows) + 1;
    this.limit = event.rows;
    if (event.globalFilter !== undefined) {
      this.searchQuery = event.globalFilter;
    }
    this.loadAssignments();
  }

  handlePageChange(event: any) {
    this.page = Math.floor(event.first / event.rows) + 1;
    this.limit = event.rows;
    this.loadAssignments();
  }

  handleSearch(query: string) {
    this.searchQuery = query;
    this.page = 1;
    this.loadAssignments();
  }

  onSubDeptFilterChange(value: string | null) {
    this.selectedSubDeptFilter.set(value);
    this.page = 1;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { sub_dept: value || null },
      queryParamsHandling: 'merge'
    });
    this.loadAssignments();
  }

  onBranchFilterChange(value: string | null) {
    this.selectedBranchFilter.set(value);
    this.page = 1;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { branch: value || null },
      queryParamsHandling: 'merge'
    });
    this.loadAssignments();
  }

  onStatusFilterChange(value: string | null) {
    this.selectedStatusFilter.set(value);
    this.page = 1;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { status: value || null },
      queryParamsHandling: 'merge'
    });
    this.loadAssignments();
  }

  toggleStatusCard(status: string | null) {
    const next = status === null ? null : (this.selectedStatusFilter() === status ? null : status);
    this.onStatusFilterChange(next);
  }

  getFrequencyClass(freq: string): string {
    const f = (freq || '').toLowerCase();
    if (f.includes('daily')) return 'asg-freq-daily';
    if (f.includes('weekly')) return 'asg-freq-weekly';
    if (f.includes('fortnight')) return 'asg-freq-fortnight';
    if (f.includes('month')) return 'asg-freq-monthly';
    if (f.includes('quarter')) return 'asg-freq-quarterly';
    if (f.includes('semi') || f.includes('half')) return 'asg-freq-semi';
    if (f.includes('year') || f.includes('annual')) return 'asg-freq-yearly';
    return 'asg-freq-once';
  }

  onFrequencyFilterChange(value: string | null) {
    this.selectedFrequencyFilter.set(value);
    this.page = 1;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { frequency: value || null },
      queryParamsHandling: 'merge'
    });
    this.loadAssignments();
  }

  onTaskSetTypeFilterChange(value: string | null) {
    this.selectedTaskSetTypeFilter.set(value);
    if (value === 'INTERNAL') {
      this.pageTitle.set('Department Tasks (Internal Compliances)');
    } else if (value === 'REGULAR' || value === 'CIRCULAR_BASED') {
      this.pageTitle.set('My Assignments (Circular Compliances)');
    } else {
      this.pageTitle.set('Compliances & Task Sets');
    }
    this.page = 1;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { type: value || null },
      queryParamsHandling: 'merge'
    });
    this.loadAssignments();
  }

  loadTaskSets() {
    this.api.getTaskSets().subscribe(data => {
      this.taskSets.set(data || []);
      this.loadAssignments();
    });
  }

  openProposeModal(assignment: any) {
    this.selectedAssignment.set(assignment);
    if (assignment.proposed_timeline) {
      this.proposedDate.set(new Date(assignment.proposed_timeline));
    } else {
      this.proposedDate.set(null);
    }
    this.showProposeModal.set(true);
  }

  proposeTimeline() {
    const asg = this.selectedAssignment();
    const dt = this.proposedDate();
    if (!asg || !dt) return;

    // Format date properly using local timezone to avoid day shift
    const year = dt.getFullYear();
    const month = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    this.api.proposeTimeline(asg.id, dateStr).subscribe(() => {
      this.showProposeModal.set(false);
      this.loadAssignments();
      alert('Timeline proposed successfully!');
    });
  }

  acceptTimeline(assignment: any) {
    this.api.acceptTimeline(assignment.id).subscribe(() => {
      this.loadAssignments();
    });
  }

  goToDetails(row: any) {
    const id = (row?.is_synthetic || (typeof row?.id === 'number' && row.id < 0)) ? (row.task_set_id || row.id) : (row?.id ?? row);
    if (id) {
      const queryParams: any = {};
      if (row?.branch_id) queryParams.branch_id = row.branch_id;
      if (row?.branch_name) queryParams.branch_name = row.branch_name;
      this.router.navigate(['/assignments', id], { queryParams: Object.keys(queryParams).length ? queryParams : undefined });
    }
  }

  goToTasks(assignmentId: number) {
    this.router.navigate(['/assignments', assignmentId]);
  }

  openAssignModal(ts: any) {
    this.selectedTaskSet.set(ts);
    this.selectedBranchIds = [];
    if (ts.default_due_date) {
      this.proposedTimeline.set(new Date(ts.default_due_date));
    } else {
      const d20 = new Date();
      d20.setDate(d20.getDate() + 20);
      this.proposedTimeline.set(d20);
    }
    this.showAssignModal.set(true);
  }

  createAssignments() {
    const ts = this.selectedTaskSet();
    const dt = this.proposedTimeline();

    if (this.selectedBranchIds.length === 0 || !dt || !ts) {
      return;
    }

    const year = dt.getFullYear();
    const month = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    const formattedTimeline = `${year}-${month}-${day}`;

    const user = this.auth.currentUser();
    const storedUser = JSON.parse(sessionStorage.getItem('user') || '{}');
    const userId = user?.id ?? storedUser?.id ?? storedUser?.user_id ?? storedUser?.userId;
    const userName = user?.name || user?.full_name || user?.fullName || user?.username || storedUser?.name || storedUser?.full_name || storedUser?.username;
    const userRole = user?.role || user?.designation || storedUser?.role || storedUser?.designation;

    const payload: any = {
      task_set_id: ts.id,
      branch_ids: this.selectedBranchIds,
      proposed_timeline: formattedTimeline,
      created_by: userId || undefined,
      created_by_id: userId || undefined,
      created_by_user_id: userId || undefined,
      user_id: userId || undefined,
      created_by_role: userRole || undefined,
      creator_role: userRole || undefined,
      created_by_name: userName || undefined,
      creator_name: userName || undefined,
      created_by_username: userName || undefined
    };

    this.api.createAssignment(payload).subscribe(() => {
      this.showAssignModal.set(false);
      this.loadAssignments();
      this.activeTab.set('ASSIGNMENTS');
      alert('Assignments created successfully!');
    });
  }
}

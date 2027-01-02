import { Component, OnInit, OnDestroy, inject, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ComplianceApiService, Circular, Authority } from '../../core/services/api/compliance-api.service';
import { AuthService } from '../../core/services/auth/auth.service';
import { ExportService } from '../../core/services/export/export.service';
import { DateTimeService } from '../../core/services/datetime/datetime.service';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '../../core/services/config/config.token';
import { Router, ActivatedRoute } from '@angular/router';
import { TableComponent, TableColumn, TableAction } from '../../shared/components/table/table.component';
import { getCompliancePeriodInfo } from '../../shared/utils/compliance-period.util';
import { TextFieldComponent } from '../../shared/components/form/text-field/text-field.component';
import { TextareaFieldComponent } from '../../shared/components/form/textarea-field/textarea-field.component';
import { SelectFieldComponent } from '../../shared/components/form/select-field/select-field.component';
import { CheckboxFieldComponent } from '../../shared/components/form/checkbox-field/checkbox-field.component';
import { DateRangeFieldComponent } from '../../shared/components/form/date-range-field/date-range-field.component';
import { PageComponent } from '../../shared/components/page/page.component';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { FloatLabelModule } from 'primeng/floatlabel';
import { DrawerModule } from 'primeng/drawer';
import { FileUploadModule } from 'primeng/fileupload';
import { ProgressBarModule } from 'primeng/progressbar';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { TagModule } from 'primeng/tag';
import { DatePickerModule } from 'primeng/datepicker';
import { MenuModule } from 'primeng/menu';
import { TooltipModule } from 'primeng/tooltip';

@Component({
  selector: 'app-circulars',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableComponent,
    TextFieldComponent,
    TextareaFieldComponent,
    SelectFieldComponent,
    CheckboxFieldComponent,
    ButtonModule,
    InputTextModule,
    FloatLabelModule,
    CheckboxModule,
    DrawerModule,
    FileUploadModule,
    ProgressBarModule,
    ConfirmDialogModule,
    ToastModule,
    DialogModule,
    SelectModule,
    TagModule,
    DatePickerModule,
    MenuModule,
    TooltipModule
  ],
  templateUrl: './circulars.component.html',
  styleUrl: './circulars.component.css'
})
export class CircularsComponent implements OnInit, OnDestroy {
  circulars = signal<Circular[]>([]);
  authorities = signal<Authority[]>([]);

  // Dynamic filter state
  activeFilters = signal<{ authority: boolean; dateRange: boolean; institution: boolean }>({
    authority: true,
    dateRange: true,
    institution: true
  });

  selectedDateRange = signal<Date[] | null>([
    new Date(new Date().getFullYear(), new Date().getMonth(), 1, 0, 0, 0, 0),
    new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate(), 0, 0, 0, 0)
  ]);
  selectedInstitution = signal<string>('');
  private filterInitialized = false;

  filterMenuItems: MenuItem[] = [
    {
      label: 'Authority',
      icon: 'pi pi-building',
      command: () => this.addFilter('authority')
    },
    {
      label: 'Date Range',
      icon: 'pi pi-calendar',
      command: () => this.addFilter('dateRange')
    },
    {
      label: 'Institution',
      icon: 'pi pi-university',
      command: () => this.addFilter('institution')
    }
  ];

  showCircularDrawer = signal<boolean>(false);
  uploading = signal<boolean>(false);
  selectedCircularFiles = signal<File[]>([]);
  processingState = signal<'idle' | 'uploading' | 'processing' | 'done' | 'error'>('idle');
  processingMessage = signal<string>('');
  lastTaskCount = signal<number>(0);

  totalRecords = signal<number>(0);
  page = 1;
  limit = 10;
  searchQuery = '';
  private allGroupedCirculars: any[] = [];
  private amendmentParentMap = new Map<number, number | null>();

  newAuthorityId = signal<any>(null);
  referenceNo = '';
  referenceNoField = signal<string>('');
  circularTitle = '';
  circularTitleField = signal<string>('');
  circularDate = signal<string>('');
  priority = signal<string>('Medium');
  circularType = signal<string>('6');
  description = '';
  descriptionField = signal<string>('');
  portalWebsite = '';
  portalWebsiteField = signal<string>('');
  isPenaltyApplicable = false;
  penaltyAmount: number | null = null;
  penaltyDescription = '';
  penaltyDescriptionField = signal<string>('');

  isApplicable = signal<boolean>(true);
  isActive = signal<boolean>(true);
  loading = signal<boolean>(true);
  editingCircularId = signal<number | null>(null);
  selectedAuthorityFilter = signal<number | null>(null);
  categories = signal<any[]>([]);
  selectedCategoryFilter = signal<string | null>(null);
  selectedApplicabilityFilter = signal<string | null>(null);
  applicabilityFilterOptions = [
    { label: 'Applicable Only', value: 'true' },
    { label: 'Not Applicable Only', value: 'false' },
  ];
  bankProfileLabel = signal<string>('');
  applyingBankRules = signal<boolean>(false);
  categoryField = signal<string>('');

  priorityOptions = [
    { label: 'Critical', value: 'Critical' },
    { label: 'High', value: 'High' },
    { label: 'Medium', value: 'Medium' },
    { label: 'Low', value: 'Low' },
  ];

  circularTypeOptions = [
    { label: 'Regulatory & Statutory Compliance', value: '1' },
    { label: 'Supervisory Compliance', value: '2' },
    { label: 'Compliances to Advisories', value: '3' },
    { label: 'Compliances to Custom Requirements', value: '4' },
    { label: 'Compliances to Policy Guidelines, SOPs', value: '5' },
    { label: 'General Compliances', value: '6' },
  ];

  showChatDrawer = signal<boolean>(false);
  chatCircular = signal<Circular | null>(null);
  chatMessages = signal<{ role: 'user' | 'ai', content: string }[]>([]);
  chatInput = signal<string>('');
  isTyping = signal<boolean>(false);

  showLogsModal = false;
  activeLogs = signal<any[]>([]);
  activeLogsCircularId: number | null = null;
  logsPollingInterval: any;
  eventSource: EventSource | null = null;
  streamingLogText = signal<string>('');
  streamingThinkingText = signal<string>('');

  showAmendmentChainModal = signal<boolean>(false);
  amendmentChainData = signal<{ original: Circular | null, amendments: any[], isOriginal: boolean } | null>(null);
  modalCircular = signal<any | null>(null);

  // ── Circular Overview Drawer (Tasks, Task Sets, Amendments & AI) ───────────
  showOverviewDrawer = signal<boolean>(false);
  overviewTab = signal<'tasks' | 'tasksets' | 'amendments' | 'ai'>('tasks');
  overviewCircularRow = signal<any | null>(null);
  editLoading = signal<boolean>(false);
  editTasks = signal<any[]>([]);
  editTaskSets = signal<any[]>([]);
  editAmendmentChain = signal<{ original: Circular | null; amendments: any[]; isOriginal: boolean } | null>(null);
  editAiMessages = signal<{ role: 'user' | 'ai'; content: string }[]>([]);
  editAiInput = signal<string>('');
  editAiTyping = signal<boolean>(false);
  approvingTaskId = signal<number | null>(null);
  approvingAllOverviewTasks = signal<boolean>(false);
  expandedTaskSetId = signal<number | null>(null);
  expandedTaskSetTasks = signal<any[]>([]);
  expandedTaskSetLoading = signal<boolean>(false);
  expandedTaskSetBranchFilter = signal<string | null>(null);
  expandedTaskSetCycleFilter = signal<string | null>(null);

  expandedTaskSetBranchOptions = computed(() => {
    const rows = this.expandedTaskSetTasks();
    const selectedCycle = this.expandedTaskSetCycleFilter();
    const scoped = selectedCycle ? rows.filter((r) => String(r.cycle_label || 'General') === selectedCycle) : rows;
    const counts = new Map<string, { name: string; total: number; done: number }>();
    for (const r of scoped) {
      const name = String(r.branch_name || 'Unassigned').trim();
      const entry = counts.get(name) || { name, total: 0, done: 0 };
      entry.total += 1;
      if (r.is_completed) entry.done += 1;
      counts.set(name, entry);
    }
    return Array.from(counts.values());
  });

  expandedTaskSetCycleOptions = computed(() => {
    const rows = this.expandedTaskSetTasks();
    const selectedBranch = this.expandedTaskSetBranchFilter();
    const scoped = selectedBranch ? rows.filter((r) => String(r.branch_name || 'Unassigned').trim() === selectedBranch) : rows;
    const counts = new Map<string, { label: string; total: number; done: number }>();
    for (const r of scoped) {
      const label = String(r.cycle_label || 'General').trim();
      const entry = counts.get(label) || { label, total: 0, done: 0 };
      entry.total += 1;
      if (r.is_completed) entry.done += 1;
      counts.set(label, entry);
    }
    return Array.from(counts.values());
  });

  expandedTaskSetCycleSelectOptions = computed(() => {
    return [
      { label: 'All Cycles', value: null },
      ...this.expandedTaskSetCycleOptions().map((c) => ({
        label: `${c.label} (${c.done}/${c.total})`,
        value: c.label
      }))
    ];
  });

  filteredExpandedTaskSetTasks = computed(() => {
    let rows = this.expandedTaskSetTasks();
    const selectedBranch = this.expandedTaskSetBranchFilter();
    const selectedCycle = this.expandedTaskSetCycleFilter();
    if (selectedBranch) {
      rows = rows.filter((r) => String(r.branch_name || 'Unassigned').trim() === selectedBranch);
    }
    if (selectedCycle) {
      rows = rows.filter((r) => String(r.cycle_label || 'General').trim() === selectedCycle);
    }
    return rows;
  });

  editApprovedTasksCount = computed(() => this.editTasks().filter((t: any) => !!t.is_approved).length);
  editPendingTasksCount = computed(() => this.editTasks().filter((t: any) => !t.is_approved).length);
  editOverallCompliancePct = computed(() => {
    const sets = this.editTaskSets();
    const total = sets.reduce((sum: number, s: any) => sum + (Number(s.total_tasks) || 0), 0);
    const done = sets.reduce((sum: number, s: any) => sum + (Number(s.completed_tasks) || 0), 0);
    if (total > 0) return Math.round((done / total) * 100);
    const taskCount = this.editTasks().length;
    if (taskCount > 0) return Math.round((this.editApprovedTasksCount() / taskCount) * 100);
    return 0;
  });
  editComplianceLabel = computed(() => {
    const sets = this.editTaskSets();
    const total = sets.reduce((sum: number, s: any) => sum + (Number(s.total_tasks) || 0), 0);
    return total > 0 ? 'Task Set Compliance' : 'Task Approval Rate';
  });
  editAmendmentsCount = computed(() => {
    const chain = this.editAmendmentChain();
    return chain?.amendments?.length || 0;
  });

  private readonly freqNameMap: Record<string, string> = {
    '0': 'Daily',
    '7': 'Weekly',
    '1': 'Fortnight',
    '2': 'Monthly',
    '3': 'Quarterly',
    '4': 'Semi-Annually',
    '5': 'Yearly',
    '6': '1 Time Use'
  };

  prioritySeverity(priority: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (priority?.toLowerCase()) {
      case 'critical': return 'danger';
      case 'high': return 'warn';
      case 'medium': return 'info';
      case 'low': return 'success';
      default: return 'secondary';
    }
  }

  getFileUrl(url: string | null | undefined): string {
    return this.api.getFileUrl(url);
  }

  private config: any = inject(APP_CONFIG);
  private exportService = inject(ExportService);
  private dateTimeService = inject(DateTimeService);

  // ── Task Set Pending Reminder Email Dialog ─────────────────────────────────
  showReminderDialog = signal<boolean>(false);
  reminderSending = signal<boolean>(false);
  reminderTaskSet = signal<any | null>(null);
  reminderTargetType = signal<'all' | 'branch' | 'custom'>('all');
  reminderSelectedBranch = signal<string | null>(null);
  reminderCustomEmails = signal<string>('');
  reminderSubject = signal<string>('');
  reminderMessage = signal<string>('');

  reminderBranchOptions = computed(() => {
    const names = new Set<string>();
    for (const r of this.expandedTaskSetTasks()) {
      const n = String(r.branch_name || '').trim();
      if (n) names.add(n);
    }
    return Array.from(names)
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ label: name, value: name }));
  });

  reminderPendingTasks = computed(() => {
    const target = this.reminderTargetType();
    const branch = this.reminderSelectedBranch();
    const selectedCycle = this.expandedTaskSetCycleFilter();
    return this.expandedTaskSetTasks().filter((t: any) => {
      if (t.is_completed) return false;
      if (selectedCycle && String(t.cycle_label || 'General') !== selectedCycle) return false;
      if (target === 'branch' && branch && String(t.branch_name || '').trim() !== branch) return false;
      return true;
    });
  });

  // ── Circular Compliance Report Drawer (Matches Existing Report Viewer) ─────
  showReportDrawer = signal<boolean>(false);
  reportLoading = signal<boolean>(false);
  reportRunDate = signal<string>('');
  reportRows = signal<any[]>([]);
  reportDeptFilter = signal<string>('all');
  reportCycleFilter = signal<string>('all');
  reportStatusFilter = signal<string>('all');

  reportStatusOptions = [
    { label: 'All Statuses', value: 'all' },
    { label: 'Completed', value: 'Completed' },
    { label: 'In Review', value: 'In Review' },
    { label: 'Pending', value: 'Pending' },
    { label: 'Needs Redo', value: 'Needs Redo' },
    { label: 'Not Assigned', value: 'Not Assigned' }
  ];

  reportDeptOptions = computed(() => {
    const depts = new Set<string>();
    for (const r of this.reportRows()) {
      const name = String(r.department_name || '').trim();
      if (name) depts.add(name);
    }
    return [
      { label: 'All Departments', value: 'all' },
      ...Array.from(depts)
        .sort((a, b) => a.localeCompare(b))
        .map((d) => ({ label: d, value: d }))
    ];
  });

  reportCycleOptions = computed(() => {
    const dept = this.reportDeptFilter();
    const scoped = dept && dept !== 'all'
      ? this.reportRows().filter((r) => String(r.department_name || '') === dept)
      : this.reportRows();
    const cycles = new Set<string>();
    for (const r of scoped) {
      const label = String(r.cycle_label || '').trim();
      if (label) cycles.add(label);
    }
    return [
      { label: 'All Cycles', value: 'all' },
      ...Array.from(cycles).map((c) => ({ label: c, value: c }))
    ];
  });

  filteredReportRows = computed(() => {
    const dept = this.reportDeptFilter();
    const cycle = this.reportCycleFilter();
    const status = this.reportStatusFilter();
    return this.reportRows().filter((r) => {
      if (dept && dept !== 'all' && String(r.department_name || '') !== dept) return false;
      if (cycle && cycle !== 'all' && String(r.cycle_label || '') !== cycle) return false;
      if (status && status !== 'all' && String(r.status_label || '') !== status) return false;
      return true;
    });
  });

  reportSummaryStats = computed(() => {
    const rows = this.filteredReportRows();
    const total = rows.length;
    const completed = rows.filter((r) => r.status_label === 'Completed').length;
    const pending = rows.filter((r) => r.status_label === 'Pending' || r.status_label === 'Not Assigned').length;
    const inReview = rows.filter((r) => r.status_label === 'In Review').length;
    const needsRedo = rows.filter((r) => r.status_label === 'Needs Redo').length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, pending, inReview, needsRedo, pct };
  });

  groupedReportData = computed(() => {
    const rows = this.filteredReportRows();
    const tsMap = new Map<string, {
      task_set_id: any;
      task_set_name: string;
      task_set_description: string;
      frequency_label: string;
      departments: Map<string, {
        department_name: string;
        frequency_label: string;
        cycle_label: string;
        done: number;
        total: number;
        tasks: any[];
      }>;
    }>();

    for (const r of rows) {
      const tsKey = `${r.task_set_id}_${r.task_set_name}`;
      if (!tsMap.has(tsKey)) {
        tsMap.set(tsKey, {
          task_set_id: r.task_set_id,
          task_set_name: r.task_set_name,
          task_set_description: r.task_set_description,
          frequency_label: r.frequency_label,
          departments: new Map()
        });
      }
      const tsGroup = tsMap.get(tsKey)!;
      const deptKey = `${r.department_name}__${r.cycle_label}`;
      if (!tsGroup.departments.has(deptKey)) {
        tsGroup.departments.set(deptKey, {
          department_name: r.department_name,
          frequency_label: r.frequency_label,
          cycle_label: r.cycle_label,
          done: 0,
          total: 0,
          tasks: []
        });
      }
      const deptGroup = tsGroup.departments.get(deptKey)!;
      deptGroup.total += 1;
      if (r.is_completed) deptGroup.done += 1;
      deptGroup.tasks.push({
        ...r,
        sr_no: deptGroup.tasks.length + 1
      });
    }

    return Array.from(tsMap.values()).map((ts) => {
      const departments = Array.from(ts.departments.values());
      const total = departments.reduce((s, d) => s + d.total, 0);
      const done = departments.reduce((s, d) => s + d.done, 0);
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      return {
        task_set_id: ts.task_set_id,
        task_set_name: ts.task_set_name,
        task_set_description: ts.task_set_description,
        frequency_label: ts.frequency_label,
        total,
        done,
        pct,
        departments
      };
    });
  });

  // Authority-wise KPI summary cards (persisted across authority card clicks)
  authoritySummaryCards = signal<{ id: number | null; name: string; shortName: string; count: number; colorClass: string }[]>([]);
  totalAllAuthorities = signal<number>(0);

  private readonly authorityColors = ['auth-blue', 'auth-purple', 'auth-teal', 'auth-orange', 'auth-green', 'auth-indigo'];

  private getShortAuthorityName(name: string): string {
    const match = name.match(/\(([^)]+)\)/);
    if (match && match[1]) return match[1].trim();
    return name.length > 22 ? name.slice(0, 20).trim() + '…' : name;
  }

  private updateAuthorityCountsFromList(list: any[]) {
    const counts = new Map<string, { id: number | null; name: string; count: number }>();
    for (const c of list) {
      const name = String(c.authority_name || 'Other').trim();
      const id = c.authority_id !== undefined && c.authority_id !== null ? Number(c.authority_id) : null;
      const key = id !== null ? `id_${id}` : `name_${name.toLowerCase()}`;
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { id, name, count: 1 });
      }
    }

    const cards = Array.from(counts.values())
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .map((entry, idx) => ({
        id: entry.id,
        name: entry.name,
        shortName: this.getShortAuthorityName(entry.name),
        count: entry.count,
        colorClass: this.authorityColors[idx % this.authorityColors.length]
      }));

    this.authoritySummaryCards.set(cards);
    this.totalAllAuthorities.set(list.length);
  }

  filterByAuthorityCard(authorityId: number | null) {
    if (authorityId === null) {
      this.selectedAuthorityFilter.set(null);
      this.handleAuthorityFilterChange();
      return;
    }
    const next = this.selectedAuthorityFilter() === authorityId ? null : authorityId;
    this.selectedAuthorityFilter.set(next);
    this.handleAuthorityFilterChange();
  }

  tableColumns: TableColumn[] = [
    { field: 'details_display', header: 'Circular Details', type: 'html', width: '38%', sortField: 'title' },
    { field: 'date_nature_display', header: 'Date & Nature', type: 'html', width: '15%', sortField: 'published_date' },
    { field: 'task_badge', header: 'Tasks', type: 'html', width: '8%', align: 'center', headerAlign: 'center', sortable: true, sortField: 'task_count' },
    {
      field: 'is_applicable',
      header: 'Applicable',
      type: 'boolean_toggle',
      width: '9%',
      align: 'center',
      headerAlign: 'center',
      sortable: false,
      booleanActionTrueIcon: 'pi-toggle-on',
      booleanActionFalseIcon: 'pi-toggle-off',
      booleanActionTrueLabel: 'Applicable',
      booleanActionFalseLabel: 'Not Applicable',
      booleanActionTrueClass: 'p-button-success',
      booleanActionFalseClass: 'p-button-secondary'
    },
    {
      field: 'is_active',
      header: 'Active',
      type: 'boolean_toggle',
      width: '8%',
      align: 'center',
      headerAlign: 'center',
      sortable: false,
      booleanActionTrueIcon: 'pi-toggle-on',
      booleanActionFalseIcon: 'pi-toggle-off',
      booleanActionTrueLabel: 'Active',
      booleanActionFalseLabel: 'Inactive',
      booleanActionTrueClass: 'p-button-success',
      booleanActionFalseClass: 'p-button-secondary'
    },
    { field: 'status_badge', header: 'Status', type: 'html', width: '12%', align: 'center', headerAlign: 'center' }
  ];

  private auth = inject(AuthService);

  tableActions: TableAction[] = [
    {
      label: 'View PDF',
      icon: 'pi pi-file-pdf',
      disabled: (row) => row?.ai_processing_status === 'QUEUED' || row?.ai_processing_status === 'PROCESSING',
      command: (row) => window.open(this.api.getFileUrl(row.pdf_url), '_blank')
    },
    {
      label: 'Edit',
      icon: 'pi pi-pencil',
      styleClass: 'text-primary-500',
      disabled: (row) => row?.ai_processing_status === 'QUEUED' || row?.ai_processing_status === 'PROCESSING',
      command: (row) => this.openEditModal(row)
    },
    {
      label: 'View Overview (Tasks, Task Sets, Amendments & AI)',
      icon: 'pi pi-eye',
      styleClass: 'text-teal-600',
      disabled: (row) => row?.ai_processing_status === 'QUEUED' || row?.ai_processing_status === 'PROCESSING',
      command: (row) => this.openCircularOverview(row)
    }
  ];

  highlightedCircularId = signal<number | null>(null);

  getCircularRowClass = (row: any) => {
    const classes: string[] = [];
    if (this.highlightedCircularId() === row.id) classes.push('highlighted-row');
    if (row?._isChildAmendment) classes.push('cm-table-row-amendment');
    return classes.join(' ');
  };

  constructor(
    private api: ComplianceApiService,
    private http: HttpClient,
    private router: Router,
    private confirmationService: ConfirmationService,
    private messageService: MessageService,
    private route: ActivatedRoute
  ) {
    // Reactively watch for date picker changes via signal effect
    effect(() => {
      const dates = this.selectedDateRange();
      this.handleDateRangeFilterChange();
    });
  }

  handleTableActionClick(event: { name: string; row: any }) {
    console.log('[handleTableActionClick] name:', event.name, 'row id:', event.row.id);
    if (event.name === 'is_applicable') {
      this.toggleCircularFlag(event.row, 'is_applicable');
    } else if (event.name === 'is_active') {
      this.toggleCircularFlag(event.row, 'is_active');
    }
  }

  toggleCircularFlag(row: any, field: 'is_applicable' | 'is_active') {
    const newValue = row[field]; // Already updated by two-way [(ngModel)] binding
    const fieldLabel = field === 'is_applicable' ? 'Applicable' : 'Active';

    this.api.updateCircular(row.id, { [field]: newValue }).subscribe({
      next: () => {
        this.messageService.add({
          severity: newValue ? 'success' : 'warn',
          summary: `Circular ${fieldLabel} ${newValue ? 'Enabled' : 'Disabled'}`,
          detail: `"${row.title}" is now marked as ${fieldLabel} = ${newValue ? 'Yes' : 'No'}.`,
          life: 3500
        });
      },
      error: (err) => {
        // Revert on failure
        row[field] = !newValue;
        this.circulars.update(list =>
          list.map(c => c.id === row.id ? { ...c, [field]: !newValue } : c)
        );
        this.messageService.add({
          severity: 'error',
          summary: 'Update Failed',
          detail: `Could not update ${fieldLabel} status. Please try again.`,
          life: 4000
        });
        console.error(err);
      }
    });
  }

  ngOnInit() {
    this.loadBankProfileLabel();
    this.route.queryParams.subscribe(params => {
      const highlightId = params['highlight_id'];
      this.highlightedCircularId.set(highlightId ? Number(highlightId) : null);

      const parentPage = params['page'];
      if (parentPage) {
        this.page = Number(parentPage);
      }

      const parentLimit = params['limit'];
      if (parentLimit) {
        this.limit = Number(parentLimit);
      }

      this.loadData();
    });
  }

  ngOnDestroy() {
    this.closeLogsModal();
  }

  addFilter(type: 'authority' | 'dateRange' | 'institution') {
    this.activeFilters.update(curr => ({ ...curr, [type]: true }));
  }

  removeFilter(type: 'authority' | 'dateRange' | 'institution') {
    this.activeFilters.update(curr => ({ ...curr, [type]: false }));
    if (type === 'authority') {
      this.selectedAuthorityFilter.set(null);
      this.handleAuthorityFilterChange();
    } else if (type === 'dateRange') {
      this.selectedDateRange.set(null);
    } else if (type === 'institution') {
      this.selectedInstitution.set('');
      this.page = 1;
      this.loadData();
    }
  }

  formatLocalDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private applyCurrentPage() {
    const start = (this.page - 1) * this.limit;
    const end = start + this.limit;
    const slice = this.allGroupedCirculars.slice(start, end);
    this.circulars.set(slice.map((c: any) => this.enrichCircularRow(c)));
    this.totalRecords.set(this.allGroupedCirculars.length);
  }

  private groupCircularsSequentially(rawList: any[]): any[] {
    const byId = new Map<number, any>();
    for (const c of rawList) {
      byId.set(Number(c.id), c);
    }

    const amendmentsByParent = new Map<number, any[]>();
    const linkedChildIds = new Set<number>();

    for (const c of rawList) {
      const id = Number(c.id);
      const isAmend = String(c.circular_nature || '').toUpperCase().includes('AMEND');
      if (!isAmend) continue;

      const parentId = this.amendmentParentMap.get(id) ?? (c.original_circular_id ? Number(c.original_circular_id) : null);
      if (parentId && parentId !== id && byId.has(parentId)) {
        const list = amendmentsByParent.get(parentId) || [];
        list.push(c);
        amendmentsByParent.set(parentId, list);
        linkedChildIds.add(id);
      }
    }

    const originalGroups: any[] = [];
    const unlinkedAmendments: any[] = [];

    for (const c of rawList) {
      const id = Number(c.id);
      if (linkedChildIds.has(id)) continue;

      const isAmend = String(c.circular_nature || '').toUpperCase().includes('AMEND');
      const kids = amendmentsByParent.get(id) || [];

      if (isAmend && kids.length === 0) {
        // Unlinked/standalone amendment (no original present in current list)
        unlinkedAmendments.push({
          ...c,
          _isChildAmendment: false,
          _totalAmendments: 0
        });
        continue;
      }

      // Emit Original circular first, followed immediately by all its linked Amendments
      originalGroups.push({
        ...c,
        _isChildAmendment: false,
        _totalAmendments: kids.length
      });

      if (kids.length > 0) {
        kids.sort((a, b) => {
          const da = a.published_date ? new Date(a.published_date).getTime() : 0;
          const db = b.published_date ? new Date(b.published_date).getTime() : 0;
          return da - db || Number(a.id) - Number(b.id);
        });
        kids.forEach((kid, idx) => {
          originalGroups.push({
            ...kid,
            _isChildAmendment: true,
            _amendmentIndex: idx + 1,
            _parentCircularId: id
          });
        });
      }
    }

    return [...originalGroups, ...unlinkedAmendments];
  }

  loadData(isRefresh = false) {
    const params: any = {
      page: 1,
      limit: 1000,
    };
    if (this.searchQuery) {
      params.search = this.searchQuery;
    }

    const authId = this.selectedAuthorityFilter();
    if (authId !== null && authId !== undefined) {
      params.authority_id = authId;
    }

    const cat = this.selectedCategoryFilter();
    if (cat) {
      params.category = cat;
    }

    const appFilter = this.selectedApplicabilityFilter();
    if (appFilter === 'true' || appFilter === 'false') {
      params.is_applicable = appFilter;
    }

    const dates = this.selectedDateRange();
    if (dates && dates.length > 0) {
      const startDate = dates[0];
      const endDate = dates[1];
      if (startDate) {
        params.start_date = this.formatLocalDate(startDate);
      }
      if (endDate) {
        params.end_date = this.formatLocalDate(endDate);
      }
    }

    this.loading.set(true);
    const fetchLimit = 1000;
    params.page = 1;
    params.limit = fetchLimit;

    this.api.getCirculars(params).subscribe({
      next: (res) => {
        const firstPageData = Array.isArray(res.data) ? res.data : [];
        const totalFromApi = Number(res.total) || firstPageData.length;

        const processAllRows = (combinedRaw: any[]) => {
          // Deduplicate by id in case backend pagination overlaps
          const seen = new Set<number>();
          const rawList = combinedRaw.filter((c: any) => {
            const id = Number(c?.id);
            if (!id || seen.has(id)) return false;
            seen.add(id);
            return true;
          });

          // Populate parent map directly from backend response to avoid N+1 /amendment-chain calls
          const uncachedAmendments = rawList.filter((c: any) => {
            const id = Number(c.id);
            const isAmend = String(c.circular_nature || '').toUpperCase().includes('AMEND');
            if (!isAmend) return false;
            if (Object.prototype.hasOwnProperty.call(c, 'original_circular_id')) {
              const origId = c.original_circular_id ? Number(c.original_circular_id) : null;
              this.amendmentParentMap.set(id, origId);
              return false;
            }
            return !this.amendmentParentMap.has(id);
          });

          const finalize = () => {
            this.allGroupedCirculars = this.groupCircularsSequentially(rawList);
            // Refresh authority card counts only when not narrowed to a single authority
            if (authId === null || authId === undefined) {
              this.updateAuthorityCountsFromList(this.allGroupedCirculars);
              if (totalFromApi > this.allGroupedCirculars.length) {
                this.totalAllAuthorities.set(totalFromApi);
              }
            }
            const maxPage = Math.max(1, Math.ceil(this.allGroupedCirculars.length / this.limit));
            if (this.page > maxPage) this.page = 1;
            this.applyCurrentPage();
            this.loading.set(false);
            if (isRefresh) {
              this.messageService.add({ severity: 'info', summary: 'Refreshed', detail: 'Circulars list refreshed', life: 2500 });
            }

            if (this.highlightedCircularId()) {
              setTimeout(() => {
                const el = document.querySelector('.highlighted-row');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }, 300);
            }

            // Reopen the exact Circular Overview drawer & tab when returning from Full AI Chat / Task Master / Task Sets
            this.restorePendingOverview();
          };

          if (uncachedAmendments.length === 0) {
            finalize();
            return;
          }

          const chainCalls = uncachedAmendments.map((c: any) =>
            this.api.getAmendmentChain(Number(c.id)).pipe(catchError(() => of(null)))
          );

          forkJoin(chainCalls).subscribe({
            next: (chains) => {
              uncachedAmendments.forEach((c: any, idx: number) => {
                const chain = chains[idx];
                const origId = chain?.original?.id ? Number(chain.original.id) : null;
                this.amendmentParentMap.set(Number(c.id), origId);
                if (origId && Array.isArray(chain?.amendments)) {
                  chain.amendments.forEach((am: any) => {
                    if (am?.id) this.amendmentParentMap.set(Number(am.id), origId);
                  });
                }
              });
              finalize();
            },
            error: () => finalize()
          });
        };

        // If backend has more rows than returned in page 1, automatically fetch remaining pages
        if (totalFromApi > firstPageData.length && firstPageData.length > 0) {
          const actualPageSize = firstPageData.length;
          const totalPages = Math.ceil(totalFromApi / actualPageSize);
          const remainingCalls = [];
          for (let p = 2; p <= totalPages; p++) {
            remainingCalls.push(
              this.api.getCirculars({ ...params, page: p, limit: actualPageSize }).pipe(catchError(() => of({ data: [] })))
            );
          }
          forkJoin(remainingCalls).subscribe({
            next: (pages) => {
              const allRows = [...firstPageData];
              for (const pg of pages) {
                if (Array.isArray(pg?.data)) allRows.push(...pg.data);
              }
              processAllRows(allRows);
            },
            error: () => processAllRows(firstPageData)
          });
        } else {
          processAllRows(firstPageData);
        }
      },
      error: (err) => {
        this.loading.set(false);
        console.error(err);
      }
    });
    this.api.getAuthorities().subscribe(data => this.authorities.set(data));
    this.api.getCategories().subscribe(data => this.categories.set(data));
  }

  handleCategoryFilterChange() {
    this.page = 1;
    this.loadData();
  }

  handleApplicabilityFilterChange() {
    this.page = 1;
    this.loadData();
  }

  loadBankProfileLabel() {
    this.http.get<any>(`${this.api.baseUrl}/bank-profile`).subscribe({
      next: (p) => {
        if (p?.bank_type) {
          const tier = p.bank_type === 'UCB' && p.ucb_tier ? ` · ${String(p.ucb_tier).replace('_', ' ')}` : '';
          const sched = p.schedule_status ? ` · ${p.schedule_status === 'SCHEDULED' ? 'Scheduled' : 'Non-Scheduled'}` : '';
          this.bankProfileLabel.set(`${p.bank_type}${tier}${sched}`);
        }
      },
      error: () => {}
    });
  }

  autoApplyBankRules() {
    if (this.applyingBankRules()) return;
    this.applyingBankRules.set(true);
    this.http.post<any>(`${this.api.baseUrl}/bank-profile/apply-applicability`, { force: true }).subscribe({
      next: (res) => {
        this.applyingBankRules.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Bank Rules Applied',
          detail: `${res?.applicable || 0} Applicable · ${res?.not_applicable || 0} Not Applicable`
        });
        this.loadData(true);
      },
      error: (err) => {
        this.applyingBankRules.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Failed',
          detail: err?.error?.message || 'Could not apply bank applicability rules.'
        });
      }
    });
  }

  clearAllFilters() {
    this.selectedCategoryFilter.set(null);
    this.selectedAuthorityFilter.set(null);
    this.selectedDateRange.set(null);
    this.page = 1;
    this.loadData();
  }

  handleAuthorityFilterChange() {
    this.page = 1;
    this.loadData();
  }

  handleDateRangeFilterChange() {
    if (!this.filterInitialized) {
      this.filterInitialized = true;
      return;
    }
    const dates = this.selectedDateRange();
    if (!dates || (dates[0] && dates[1]) || dates.length === 0) {
      this.page = 1;
      this.loadData();
    }
  }

  handleLazyLoad(event: any) {
    this.page = Math.floor(event.first / event.rows) + 1;
    this.limit = event.rows;
    if (event.globalFilter !== undefined && event.globalFilter !== this.searchQuery) {
      this.searchQuery = event.globalFilter;
      this.loadData();
      return;
    }
    if (this.allGroupedCirculars.length > 0) {
      this.applyCurrentPage();
      return;
    }
    this.loadData();
  }

  handleSearch(query: string) {
    this.searchQuery = query;
    this.page = 1;
    this.loadData();
  }

  openUploadModal() {
    this.showCircularDrawer.set(true);
    this.newAuthorityId.set(null);
    this.referenceNo = '';
    this.referenceNoField.set('');
    this.circularTitle = '';
    this.circularTitleField.set('');
    this.circularDate.set('');
    this.priority.set('Medium');
    this.circularType.set('6');
    this.description = '';
    this.descriptionField.set('');
    this.portalWebsite = '';
    this.portalWebsiteField.set('');
    this.isPenaltyApplicable = false;
    this.penaltyAmount = null;
    this.penaltyDescription = '';
    this.penaltyDescriptionField.set('');
    this.selectedCircularFiles.set([]);
    this.processingState.set('idle');
    this.processingMessage.set('');
    this.lastTaskCount.set(0);
    this.editingCircularId.set(null);
    this.isApplicable.set(true);
    this.isActive.set(true);
  }

  openEditModal(row: any) {
    this.editingCircularId.set(row.id);
    this.showCircularDrawer.set(true);

    this.newAuthorityId.set(row.authority_id);
    this.referenceNoField.set(row.reference_no || '');
    this.circularTitleField.set(row.title || '');
    this.circularDate.set(row.published_date ? new Date(row.published_date).toISOString().split('T')[0] : '');
    this.priority.set(row.priority || 'Medium');
    this.circularType.set(String(row.circular_type || '6'));
    this.descriptionField.set(row.description || '');
    this.portalWebsiteField.set(row.portal_website || '');
    this.isPenaltyApplicable = row.is_penalty_applicable || false;
    this.penaltyAmount = row.penalty_amount || null;
    this.penaltyDescriptionField.set(row.penalty_description || '');
    this.isApplicable.set(row.is_applicable !== false);
    this.isActive.set(row.is_active !== false);

    this.selectedCircularFiles.set([]);
    this.processingState.set('idle');
    this.processingMessage.set('');
  }

  openCircularOverview(row: any) {
    this.overviewCircularRow.set(row);
    this.overviewTab.set('tasks');
    this.showOverviewDrawer.set(true);
    this.loadCircular360Details(Number(row.id));
  }

  closeOverviewDrawer() {
    this.showOverviewDrawer.set(false);
    this.overviewCircularRow.set(null);
  }

  editFromOverview() {
    const row = this.overviewCircularRow();
    if (!row) return;
    this.closeOverviewDrawer();
    this.openEditModal(row);
  }

  private loadCircular360Details(circularId: number) {
    this.editLoading.set(true);
    this.editTasks.set([]);
    this.editTaskSets.set([]);
    this.editAmendmentChain.set(null);
    this.editAiMessages.set([
      {
        role: 'ai',
        content: 'Ask me anything about this circular — compliance requirements, key deadlines, penalties, or summary points.'
      }
    ]);
    this.editAiInput.set('');
    this.editAiTyping.set(false);

    forkJoin({
      tasks: this.api.getCircularTasks(circularId).pipe(catchError(() => of([]))),
      taskSets: this.api.getTaskSets().pipe(catchError(() => of([]))),
      assignmentsRes: this.http.get<any>(`${this.config.apiUrl}/assignments?limit=1000`).pipe(catchError(() => of({ data: [] }))),
      chain: this.api.getAmendmentChain(circularId).pipe(catchError(() => of(null))),
      branches: this.api.getBranches().pipe(catchError(() => of([]))),
      headers: this.api.getTaskHeaders().pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ tasks, taskSets, assignmentsRes, chain, branches, headers }) => {
        if (Array.isArray(branches) && branches.length > 0) {
          this.overviewBranches = branches;
        }
        const headerList = Array.isArray(headers) ? headers : (Array.isArray((headers as any)?.data) ? (headers as any).data : []);
        const headerMap = new Map<number, string>();
        headerList.forEach((h: any) => {
          const hName = h?.name || h?.header_name || h?.title;
          if (h?.id !== undefined && hName) headerMap.set(Number(h.id), String(hName));
        });
        const taskList = (Array.isArray(tasks) ? tasks : []).map((t: any) => {
          const hId = t.header_id ?? t.task_header_id ?? t.headerId;
          const resolvedHeader =
            t.header_name ||
            t.task_header_name ||
            t.task_header ||
            t.header?.name ||
            (hId !== undefined && hId !== null ? headerMap.get(Number(hId)) : null) ||
            null;
          return resolvedHeader ? { ...t, header_name: resolvedHeader } : t;
        });
        this.editTasks.set(taskList);
        this.editAmendmentChain.set(chain);

        const taskIdSet = new Set(taskList.map((t: any) => Number(t.id)));
        const allAssignments = Array.isArray(assignmentsRes?.data)
          ? assignmentsRes.data
          : (Array.isArray(assignmentsRes) ? assignmentsRes : []);

        const allSets = Array.isArray(taskSets) ? taskSets : [];
        const matchedSets = allSets.filter((ts: any) => {
          if (Number(ts.circular_id) === circularId || Number(ts.circularId) === circularId) return true;
          if (Array.isArray(ts.circular_ids) && ts.circular_ids.map(Number).includes(circularId)) return true;
          if (Array.isArray(ts.tasks) && ts.tasks.some((t: any) => taskIdSet.has(Number(t.id || t.task_id)))) return true;
          return false;
        });

        const enrichedSets = matchedSets.map((ts: any) => {
          const linkedAsgs = allAssignments.filter((a: any) => Number(a.task_set_id) === Number(ts.id));
          const totalTasks = linkedAsgs.reduce((s: number, a: any) => s + (parseInt(a.total_tasks, 10) || 0), 0);
          const completedTasks = linkedAsgs.reduce((s: number, a: any) => s + (parseInt(a.completed_tasks, 10) || 0), 0);
          const compliancePct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
          const branchNames = Array.from(new Set(linkedAsgs.map((a: any) => a.branch_name).filter(Boolean)));
          const freqRaw = String(ts.frequency ?? '').trim();
          const freqLabel = this.freqNameMap[freqRaw] || freqRaw || '—';

          return {
            ...ts,
            frequency_label: freqLabel,
            created_by_label: ts.created_by_name || ts.created_by_username || ts.creator_name || null,
            assignment_count: linkedAsgs.length,
            assignments: linkedAsgs,
            branch_names: branchNames,
            total_tasks: totalTasks,
            completed_tasks: completedTasks,
            compliance_pct: compliancePct
          };
        });

        this.editTaskSets.set(enrichedSets);
        this.expandedTaskSetId.set(null);
        this.expandedTaskSetTasks.set([]);
        this.editLoading.set(false);
      },
      error: () => {
        this.editLoading.set(false);
      }
    });
  }

  sendEditAiMessage(event?: Event) {
    if (event) event.preventDefault();
    const circId = this.overviewCircularRow()?.id;
    const question = this.editAiInput().trim();
    if (!circId || !question || this.editAiTyping()) return;

    this.editAiMessages.update(msgs => [...msgs, { role: 'user', content: question }]);
    this.editAiInput.set('');
    this.editAiTyping.set(true);

    this.http.post<any>(`${this.config.apiUrl}/circulars/${circId}/chat`, { question }).subscribe({
      next: (res) => {
        const answer = res?.answer || res?.response || res?.message || 'No response received from AI.';
        this.editAiMessages.update(msgs => [...msgs, { role: 'ai', content: String(answer) }]);
        this.editAiTyping.set(false);
      },
      error: (err) => {
        const msg = err?.error?.message || 'AI service is currently unavailable. Please try again.';
        this.editAiMessages.update(msgs => [...msgs, { role: 'ai', content: `Error: ${msg}` }]);
        this.editAiTyping.set(false);
      }
    });
  }

  private saveOverviewReturnState(tab?: 'tasks' | 'tasksets' | 'amendments' | 'ai') {
    const circId = this.overviewCircularRow()?.id;
    if (!circId || typeof sessionStorage === 'undefined') return;
    try {
      sessionStorage.setItem(
        'reopen_circular_overview',
        JSON.stringify({
          circularId: Number(circId),
          tab: tab || this.overviewTab()
        })
      );
    } catch {
      // ignore storage errors
    }
  }

  private restorePendingOverview() {
    if (typeof sessionStorage === 'undefined') return;
    const raw = sessionStorage.getItem('reopen_circular_overview');
    if (!raw) return;
    sessionStorage.removeItem('reopen_circular_overview');
    try {
      const parsed = JSON.parse(raw);
      const targetId = Number(parsed?.circularId);
      const targetTab = (parsed?.tab || 'tasks') as 'tasks' | 'tasksets' | 'amendments' | 'ai';
      if (!targetId) return;

      const matched = this.allGroupedCirculars.find((c: any) => Number(c.id) === targetId);
      if (matched) {
        this.overviewCircularRow.set(matched);
        this.overviewTab.set(targetTab);
        this.showOverviewDrawer.set(true);
        this.loadCircular360Details(targetId);
      }
    } catch {
      // ignore parse errors
    }
  }

  private overviewBranches: any[] = [];

  private resolveSubDeptName(task: any): string | null {
    if (task?.sub_dept_name && String(task.sub_dept_name).trim()) {
      return String(task.sub_dept_name).trim();
    }
    const subId = task?.sub_dept_id ?? task?.subDeptId;
    if (subId !== null && subId !== undefined && subId !== '') {
      const list = this.overviewBranches.length > 0 ? this.overviewBranches : this.api.getCachedBranches();
      const matched = (list || []).find((b: any) => Number(b.id) === Number(subId));
      if (matched?.name) return String(matched.name).trim();
    }
    return null;
  }

  toggleTaskSetExpand(ts: any) {
    const tsId = Number(ts?.id);
    if (!tsId) return;
    if (this.expandedTaskSetId() === tsId) {
      this.expandedTaskSetId.set(null);
      this.expandedTaskSetTasks.set([]);
      return;
    }

    this.expandedTaskSetId.set(tsId);
    this.expandedTaskSetTasks.set([]);
    this.expandedTaskSetBranchFilter.set(null);
    this.expandedTaskSetCycleFilter.set(null);
    this.expandedTaskSetLoading.set(true);

    const linkedAsgs: any[] = Array.isArray(ts.assignments) ? ts.assignments : [];

    if (linkedAsgs.length === 0) {
      const baseTasks = Array.isArray(ts.tasks) ? ts.tasks : [];
      this.expandedTaskSetTasks.set(
        baseTasks.map((t: any) => ({
          id: t.id || t.task_id,
          description: t.description || t.task_description || 'Task',
          branch_name: null,
          sub_dept_name: this.resolveSubDeptName(t),
          status_label: 'Not Assigned',
          status_class: 'ts-st-pending',
          status_icon: 'pi-clock',
          is_completed: false
        }))
      );
      this.expandedTaskSetLoading.set(false);
      return;
    }

    const calls = linkedAsgs.map((a: any) =>
      this.api.getAssignmentTasks(Number(a.id)).pipe(
        catchError(() => of([]))
      )
    );

    forkJoin(calls).subscribe({
      next: (results) => {
        const rows: any[] = [];
        results.forEach((taskList, idx) => {
          const asg = linkedAsgs[idx];
          const branchName = asg?.branch_name || null;
          const periodInfo = getCompliancePeriodInfo({
            frequency: asg?.frequency || ts.frequency,
            startDate: asg?.start_date || ts.start_date,
            endDate: asg?.end_date || ts.end_date,
            proposedTimeline: asg?.proposed_timeline,
            createdAt: asg?.created_at
          });
          const cycleLabel = periodInfo?.cycleLabel || 'Current Cycle';
          (Array.isArray(taskList) ? taskList : []).forEach((t: any) => {
            const rev = String(t.review_status || '').toUpperCase();
            const comp = String(t.compliance_status || '').toUpperCase();
            const st = String(t.status || '').toUpperCase();
            const subDeptName = this.resolveSubDeptName(t);

            let statusLabel = 'Pending';
            let statusClass = 'ts-st-pending';
            let statusIcon = 'pi-clock';
            let isCompleted = false;

            if (rev === 'APPROVED' || st === 'COMPLETED' || (comp === 'COMPLIED' && rev !== 'NEEDS_REDO' && rev !== 'REJECTED')) {
              statusLabel = 'Completed';
              statusClass = 'ts-st-done';
              statusIcon = 'pi-check-circle';
              isCompleted = true;
            } else if (rev === 'NEEDS_REDO' || rev === 'REJECTED' || comp === 'NOT_COMPLIED') {
              statusLabel = 'Needs Redo';
              statusClass = 'ts-st-redo';
              statusIcon = 'pi-times-circle';
            } else if (rev === 'IN_REVIEW' || rev === 'REVIEW_PENDING' || st === 'REVIEW_PENDING') {
              statusLabel = 'In Review';
              statusClass = 'ts-st-review';
              statusIcon = 'pi-eye';
            }

            rows.push({
              id: t.id || t.assignment_task_id || t.task_id,
              description: t.description || t.task_description || 'Task',
              branch_id: asg?.branch_id ? Number(asg.branch_id) : null,
              branch_name: branchName,
              sub_dept_id: t.sub_dept_id ? Number(t.sub_dept_id) : null,
              sub_dept_name: subDeptName,
              cycle_label: cycleLabel,
              status_label: statusLabel,
              status_class: statusClass,
              status_icon: statusIcon,
              is_completed: isCompleted
            });
          });
        });

        this.expandedTaskSetTasks.set(rows);
        this.expandedTaskSetLoading.set(false);
      },
      error: () => {
        this.expandedTaskSetLoading.set(false);
      }
    });
  }

  setExpandedTaskSetBranchFilter(branchName: string | null) {
    this.expandedTaskSetBranchFilter.set(branchName);
  }

  setExpandedTaskSetCycleFilter(cycleLabel: string | null) {
    this.expandedTaskSetCycleFilter.set(cycleLabel);
  }

  openReminderEmailDialog(ts: any) {
    if (!ts) return;
    const tsId = Number(ts.id);
    if (this.expandedTaskSetId() === tsId && this.expandedTaskSetTasks().length > 0 && !this.expandedTaskSetLoading()) {
      this.showReminderDialogForTaskSet(ts);
      return;
    }

    // Load exact tasks for THIS task set directly before opening dialog (no timer race condition)
    this.expandedTaskSetId.set(tsId);
    this.expandedTaskSetTasks.set([]);
    this.expandedTaskSetBranchFilter.set(null);
    this.expandedTaskSetCycleFilter.set(null);
    this.expandedTaskSetLoading.set(true);

    const linkedAsgs: any[] = Array.isArray(ts.assignments) ? ts.assignments : [];
    if (linkedAsgs.length === 0) {
      const baseTasks = Array.isArray(ts.tasks) ? ts.tasks : [];
      this.expandedTaskSetTasks.set(
        baseTasks.map((t: any) => ({
          id: t.id || t.task_id,
          description: t.description || t.task_description || 'Task',
          branch_id: null,
          branch_name: null,
          sub_dept_id: t.sub_dept_id ? Number(t.sub_dept_id) : null,
          sub_dept_name: this.resolveSubDeptName(t),
          cycle_label: 'Current Cycle',
          status_label: 'Not Assigned',
          status_class: 'ts-st-pending',
          status_icon: 'pi-clock',
          is_completed: false
        }))
      );
      this.expandedTaskSetLoading.set(false);
      this.showReminderDialogForTaskSet(ts);
      return;
    }

    const calls = linkedAsgs.map((a: any) =>
      this.api.getAssignmentTasks(Number(a.id)).pipe(catchError(() => of([])))
    );
    forkJoin(calls).subscribe({
      next: (results) => {
        const rows: any[] = [];
        results.forEach((taskList, idx) => {
          const asg = linkedAsgs[idx];
          const branchId = asg?.branch_id ? Number(asg.branch_id) : null;
          const branchName = asg?.branch_name || null;
          const periodInfo = getCompliancePeriodInfo({
            frequency: asg?.frequency || ts.frequency,
            startDate: asg?.start_date || ts.start_date,
            endDate: asg?.end_date || ts.end_date,
            proposedTimeline: asg?.proposed_timeline,
            createdAt: asg?.created_at
          });
          const cycleLabel = periodInfo?.cycleLabel || 'Current Cycle';
          (Array.isArray(taskList) ? taskList : []).forEach((t: any) => {
            const rev = String(t.review_status || '').toUpperCase();
            const comp = String(t.compliance_status || '').toUpperCase();
            const st = String(t.status || '').toUpperCase();
            const subDeptName = this.resolveSubDeptName(t);

            let statusLabel = 'Pending';
            let statusClass = 'ts-st-pending';
            let statusIcon = 'pi-clock';
            let isCompleted = false;

            if (rev === 'APPROVED' || st === 'COMPLETED' || (comp === 'COMPLIED' && rev !== 'NEEDS_REDO' && rev !== 'REJECTED')) {
              statusLabel = 'Completed';
              statusClass = 'ts-st-done';
              statusIcon = 'pi-check-circle';
              isCompleted = true;
            } else if (rev === 'NEEDS_REDO' || rev === 'REJECTED' || comp === 'NOT_COMPLIED') {
              statusLabel = 'Needs Redo';
              statusClass = 'ts-st-redo';
              statusIcon = 'pi-times-circle';
            } else if (rev === 'IN_REVIEW' || rev === 'REVIEW_PENDING' || st === 'REVIEW_PENDING') {
              statusLabel = 'In Review';
              statusClass = 'ts-st-review';
              statusIcon = 'pi-eye';
            }

            rows.push({
              id: t.id || t.assignment_task_id || t.task_id,
              description: t.description || t.task_description || 'Task',
              branch_id: branchId,
              branch_name: branchName,
              sub_dept_id: t.sub_dept_id ? Number(t.sub_dept_id) : null,
              sub_dept_name: subDeptName,
              cycle_label: cycleLabel,
              status_label: statusLabel,
              status_class: statusClass,
              status_icon: statusIcon,
              is_completed: isCompleted
            });
          });
        });

        this.expandedTaskSetTasks.set(rows);
        this.expandedTaskSetLoading.set(false);
        this.showReminderDialogForTaskSet(ts);
      },
      error: () => {
        this.expandedTaskSetLoading.set(false);
      }
    });
  }

  private showReminderDialogForTaskSet(ts: any) {
    this.reminderTaskSet.set(ts);
    const activeBranch = this.expandedTaskSetBranchFilter();
    if (activeBranch) {
      this.reminderTargetType.set('branch');
      this.reminderSelectedBranch.set(activeBranch);
    } else {
      this.reminderTargetType.set('all');
      this.reminderSelectedBranch.set(this.reminderBranchOptions()[0]?.value || null);
    }
    this.reminderCustomEmails.set('');
    const tsName = ts.name || ts.title || `Task Set #${ts.id}`;
    const pendingCount = this.reminderPendingTasks().length;
    this.reminderSubject.set(
      `[Reminder] ${pendingCount} Pending Compliance ${pendingCount === 1 ? 'Point' : 'Points'} - ${tsName}`
    );
    this.reminderMessage.set(
      `Dear Team,\n\nThis is a reminder to complete the remaining pending compliance points for "${tsName}" at the earliest and update the status in CompliancePro.`
    );
    this.showReminderDialog.set(true);
  }

  setReminderTargetType(mode: 'all' | 'branch' | 'custom') {
    this.reminderTargetType.set(mode);
    if (mode === 'branch' && !this.reminderSelectedBranch()) {
      this.reminderSelectedBranch.set(this.reminderBranchOptions()[0]?.value || null);
    }
    this.updateReminderSubjectCount();
  }

  onReminderBranchChange(branchName: string | null) {
    this.reminderSelectedBranch.set(branchName);
    this.updateReminderSubjectCount();
  }

  private updateReminderSubjectCount() {
    const ts = this.reminderTaskSet();
    if (!ts) return;
    const tsName = ts.name || ts.title || `Task Set #${ts.id}`;
    const count = this.reminderPendingTasks().length;
    this.reminderSubject.set(
      `[Reminder] ${count} Pending Compliance ${count === 1 ? 'Point' : 'Points'} - ${tsName}`
    );
  }

  sendReminderEmail() {
    const ts = this.reminderTaskSet();
    const row = this.overviewCircularRow();
    if (!ts || !row || this.reminderSending()) return;

    const targetType = this.reminderTargetType();
    const customEmails = this.reminderCustomEmails()
      .split(/[,;\s]+/)
      .map((e) => e.trim())
      .filter((e) => !!e);

    if (targetType === 'custom' && customEmails.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Email Required',
        detail: 'Please enter at least one valid email address.'
      });
      return;
    }

    if (targetType === 'branch' && !this.reminderSelectedBranch()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Branch Required',
        detail: 'Please select a branch / department.'
      });
      return;
    }

    const pendingTasks = this.reminderPendingTasks();
    if (pendingTasks.length === 0) {
      this.messageService.add({
        severity: 'info',
        summary: 'All Completed',
        detail: 'There are no remaining pending points for this selection.'
      });
      return;
    }

    const branchNames =
      targetType === 'branch' && this.reminderSelectedBranch()
        ? [this.reminderSelectedBranch()!]
        : this.reminderBranchOptions().map((b) => b.value);

    const linkedAsgs: any[] = Array.isArray(ts.assignments) ? ts.assignments : [];
    const branchIds = Array.from(
      new Set(
        linkedAsgs
          .filter((a) =>
            targetType === 'branch'
              ? String(a.branch_name || '').trim() === String(this.reminderSelectedBranch() || '').trim()
              : true
          )
          .map((a) => Number(a.branch_id))
          .filter((id) => Number.isFinite(id) && id > 0)
      )
    );

    this.reminderSending.set(true);
    this.http
      .post<any>(`${this.config.apiUrl}/notifications/send-taskset-reminder`, {
        circularTitle: row.title || '',
        circularRef: row.reference_no || '',
        taskSetId: Number(ts.id),
        taskSetName: ts.name || ts.title || `Task Set #${ts.id}`,
        targetType,
        branchIds,
        branchNames,
        customEmails,
        subject: this.reminderSubject().trim(),
        message: this.reminderMessage().trim(),
        pendingTasks: pendingTasks.map((t: any) => ({
          description: t.description,
          branch_id: t.branch_id || null,
          branch_name: t.branch_name || '-',
          sub_dept_name: t.sub_dept_name || null,
          cycle_label: t.cycle_label || '-',
          status_label: t.status_label || 'Pending'
        }))
      })
      .subscribe({
        next: (res) => {
          this.reminderSending.set(false);
          const sent = Number(res?.sentCount || 0);
          if (sent > 0) {
            this.messageService.add({
              severity: 'success',
              summary: 'Reminder Sent',
              detail: res?.message || `Reminder email sent to ${sent} recipient(s).`,
              life: 4000
            });
            this.showReminderDialog.set(false);
          } else {
            this.messageService.add({
              severity: 'warn',
              summary: 'No Recipients Found',
              detail: res?.message || 'No valid email addresses found for the selected branch.',
              life: 4500
            });
          }
        },
        error: (err) => {
          this.reminderSending.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Send Failed',
            detail: err?.error?.message || 'Failed to send reminder email.'
          });
        }
      });
  }

  openCircularReport() {
    const row = this.overviewCircularRow();
    if (!row) return;
    this.reportRunDate.set(this.dateTimeService.formatDateTimeDisplay(new Date()));
    this.reportDeptFilter.set('all');
    this.reportCycleFilter.set('all');
    this.reportStatusFilter.set('all');
    this.reportRows.set([]);
    // Close Overview drawer first so two PrimeNG modal drawers are never stacked
    this.showOverviewDrawer.set(false);
    setTimeout(() => {
      this.showReportDrawer.set(true);
      this.loadCircularReportData();
    }, 60);
  }

  backToOverviewFromReport() {
    this.showReportDrawer.set(false);
    setTimeout(() => {
      this.cleanupDrawerBodyLock();
      this.showOverviewDrawer.set(true);
    }, 80);
  }

  closeReportDrawer() {
    this.showReportDrawer.set(false);
    setTimeout(() => {
      this.cleanupDrawerBodyLock();
    }, 100);
  }

  private cleanupDrawerBodyLock() {
    if (typeof document === 'undefined') return;
    if (!this.showOverviewDrawer() && !this.showReportDrawer() && !this.showCircularDrawer()) {
      document.body.classList.remove('p-overflow-hidden');
      document.body.style.overflow = '';
    }
  }

  resetReportFilters() {
    this.reportDeptFilter.set('all');
    this.reportCycleFilter.set('all');
    this.reportStatusFilter.set('all');
  }

  onReportDeptFilterChange(val: string) {
    this.reportDeptFilter.set(val || 'all');
    this.reportCycleFilter.set('all');
  }

  formatReportDate(val: any): string {
    if (!val || val === 'N/A' || val === '-') return '-';
    try {
      return this.dateTimeService.formatDateDisplay(val);
    } catch {
      return String(val);
    }
  }

  reportStatusSeverity(status: string): 'success' | 'warn' | 'danger' | 'info' | 'secondary' {
    const val = String(status || '').toLowerCase().trim();
    if (val === 'completed' || val === 'approved' || val === 'complied') return 'success';
    if (val === 'needs redo' || val === 'rejected' || val === 'not complied') return 'danger';
    if (val === 'in review' || val === 'review pending') return 'info';
    if (val === 'pending') return 'warn';
    return 'secondary';
  }

  private loadCircularReportData() {
    this.reportLoading.set(true);
    const taskSets = this.editTaskSets();
    const headerLookup = new Map<number, string>();
    for (const t of this.editTasks()) {
      if (t?.id && t?.header_name) headerLookup.set(Number(t.id), String(t.header_name));
    }

    const requestEntries: { ts: any; asg: any | null }[] = [];
    for (const ts of taskSets) {
      const linkedAsgs: any[] = Array.isArray(ts.assignments) ? ts.assignments : [];
      if (linkedAsgs.length === 0) {
        requestEntries.push({ ts, asg: null });
      } else {
        for (const asg of linkedAsgs) {
          requestEntries.push({ ts, asg });
        }
      }
    }

    if (requestEntries.length === 0) {
      // Fall back to generated circular tasks so the report still shows content
      const fallbackRows = this.editTasks().map((t: any) => ({
        task_set_id: 'circular',
        task_set_name: 'Generated Circular Tasks (Not Yet in Task Set)',
        task_set_description: 'Tasks extracted from this circular awaiting task set assignment.',
        frequency_label: '—',
        department_name: 'Unassigned',
        sub_dept_name: null,
        cycle_label: 'Unassigned',
        header_name: t.header_name || 'General',
        observations: t.description || t.task_description || '-',
        priority: t.priority || this.overviewCircularRow()?.priority || 'Medium',
        compliance: t.is_approved ? 'Approved (Not Assigned)' : 'Pending Approval',
        reviewer_comment: '-',
        status_label: t.is_approved ? 'Pending' : 'Not Assigned',
        due_date: null,
        is_completed: false
      }));
      this.reportRows.set(fallbackRows);
      this.reportLoading.set(false);
      return;
    }

    const apiCalls = requestEntries.map((entry) =>
      entry.asg
        ? this.api.getAssignmentTasks(Number(entry.asg.id)).pipe(catchError(() => of([])))
        : of(Array.isArray(entry.ts.tasks) ? entry.ts.tasks : [])
    );

    forkJoin(apiCalls).subscribe({
      next: (results) => {
        const flatRows: any[] = [];
        results.forEach((taskList, idx) => {
          const { ts, asg } = requestEntries[idx];
          const freqLabel = ts.frequency_label || '—';
          const deptName = asg?.branch_name ? String(asg.branch_name).trim() : 'Unassigned';
          const periodInfo = asg
            ? getCompliancePeriodInfo({
                frequency: asg?.frequency || ts.frequency,
                startDate: asg?.start_date || ts.start_date,
                endDate: asg?.end_date || ts.end_date,
                proposedTimeline: asg?.proposed_timeline,
                createdAt: asg?.created_at
              })
            : null;
          const cycleLabel = periodInfo?.cycleLabel || 'Current Cycle';
          const dueDate = asg?.proposed_timeline || asg?.end_date || ts.end_date || null;

          (Array.isArray(taskList) ? taskList : []).forEach((t: any) => {
            const rev = String(t.review_status || '').toUpperCase();
            const comp = String(t.compliance_status || '').toUpperCase();
            const st = String(t.status || '').toUpperCase();
            const subDeptName = this.resolveSubDeptName(t);

            let statusLabel = asg ? 'Pending' : 'Not Assigned';
            let isCompleted = false;

            if (rev === 'APPROVED' || st === 'COMPLETED' || (comp === 'COMPLIED' && rev !== 'NEEDS_REDO' && rev !== 'REJECTED')) {
              statusLabel = 'Completed';
              isCompleted = true;
            } else if (rev === 'NEEDS_REDO' || rev === 'REJECTED' || comp === 'NOT_COMPLIED') {
              statusLabel = 'Needs Redo';
            } else if (rev === 'IN_REVIEW' || rev === 'REVIEW_PENDING' || st === 'REVIEW_PENDING') {
              statusLabel = 'In Review';
            }

            const baseTaskId = Number(t.task_id || t.compliance_task_id || t.id);
            const headerName =
              t.header_name ||
              t.task_header_name ||
              t.task_header ||
              (baseTaskId ? headerLookup.get(baseTaskId) : null) ||
              'General';

            const complianceText =
              t.compliance_remarks ||
              t.remarks ||
              t.user_remarks ||
              t.compliance_note ||
              t.response ||
              statusLabel;

            const reviewerComment =
              t.reviewer_comment ||
              t.review_comments ||
              t.co_comment ||
              t.cco_comment ||
              t.rejection_reason ||
              '-';

            flatRows.push({
              task_set_id: ts.id,
              task_set_name: ts.name || ts.title || `Task Set #${ts.id}`,
              task_set_description: ts.description || '-',
              frequency_label: freqLabel,
              department_name: deptName,
              sub_dept_name: subDeptName,
              cycle_label: cycleLabel,
              header_name: String(headerName),
              observations: t.description || t.task_description || '-',
              priority: t.priority || this.overviewCircularRow()?.priority || 'Medium',
              compliance: String(complianceText || '-'),
              reviewer_comment: String(reviewerComment || '-'),
              status_label: statusLabel,
              due_date: t.due_date || dueDate,
              is_completed: isCompleted
            });
          });
        });

        this.reportRows.set(flatRows);
        this.reportLoading.set(false);
      },
      error: () => {
        this.reportLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Report Error',
          detail: 'Failed to load circular compliance report data.'
        });
      }
    });
  }

  exportCircularReportExcel() {
    const row = this.overviewCircularRow();
    const rows = this.filteredReportRows();
    if (!row || rows.length === 0) return;

    const exportRows = rows.map((task, idx) => ({
      sr_no: idx + 1,
      issuing_authority: row.authority_name || '-',
      reference_no: row.reference_no || '-',
      circular_name: row.title || '-',
      task_set_name: task.task_set_name || '-',
      header_name: task.header_name || '-',
      observations: task.sub_dept_name
        ? `${task.observations} [Sub-Dept: ${task.sub_dept_name}]`
        : task.observations,
      department_name: task.department_name || '-',
      cycle_label: task.cycle_label || '-',
      priority: task.priority || 'Medium',
      status_label: task.status_label || '-',
      due_date: this.formatReportDate(task.due_date)
    }));

    const safeRef = String(row.reference_no || row.id || 'circular').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const deptLabel = this.reportDeptFilter() === 'all' ? 'All Departments' : this.reportDeptFilter();
    const cycleLabel = this.reportCycleFilter() === 'all' ? 'All Cycles' : this.reportCycleFilter();

    this.exportService.exportToExcel(
      exportRows,
      [
        { field: 'sr_no', header: 'SR. NO.' },
        { field: 'issuing_authority', header: 'ISSUING AUTHORITY' },
        { field: 'reference_no', header: 'CIRCULAR REFERENCE' },
        { field: 'circular_name', header: 'CIRCULAR NAME' },
        { field: 'task_set_name', header: 'TASK SET' },
        { field: 'observations', header: 'TASK DESCRIPTION' },
        { field: 'department_name', header: 'ASSIGNED BRANCH' },
        { field: 'cycle_label', header: 'CYCLE' },
        { field: 'priority', header: 'PRIORITY' },
        { field: 'status_label', header: 'STATUS' },
        { field: 'due_date', header: 'DUE DATE' }
      ],
      `circular_compliance_report_${safeRef}`,
      [
        'Circular Compliance Report',
        `Circular: ${row.reference_no || 'N/A'} - ${row.title || ''}`,
        `Filters: Dept = ${deptLabel} | Cycle = ${cycleLabel}`,
        `Report Run Date: ${this.reportRunDate()}`
      ]
    );
  }

  printCircularReport() {
    const row = this.overviewCircularRow();
    const rows = this.filteredReportRows();
    if (!row || rows.length === 0) return;

    const escapeHtml = (val: any) =>
      String(val ?? '-')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const deptLabel = this.reportDeptFilter() === 'all' ? 'All Departments' : this.reportDeptFilter();
    const cycleLabel = this.reportCycleFilter() === 'all' ? 'All Cycles' : this.reportCycleFilter();
    const bankName =
      (this.auth.currentUser() as any)?.organization_name ||
      (this.auth.currentUser() as any)?.bank_name ||
      'AHILYANAGAR DISTRICT CENTRAL CO-OPERATIVE BANK.';

    const bodyRowsHtml = rows.map((t: any, idx: number) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${escapeHtml(row.authority_name || '-')}</td>
        <td>${escapeHtml(row.reference_no || '-')}</td>
        <td>${escapeHtml(row.title || '-')}</td>
        <td>${escapeHtml(t.observations)}${t.sub_dept_name ? `<div class="subdept">Sub-Dept: ${escapeHtml(t.sub_dept_name)}</div>` : ''}</td>
        <td style="text-align:center;">${escapeHtml(t.department_name)}</td>
        <td style="text-align:center;">${escapeHtml(t.cycle_label)}</td>
        <td style="text-align:center;">${escapeHtml(t.priority || 'Medium')}</td>
        <td style="text-align:center;font-weight:700;">${escapeHtml(t.status_label)}</td>
        <td style="text-align:center;">${escapeHtml(this.formatReportDate(t.due_date))}</td>
      </tr>
    `).join('');

    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Circular Compliance Report - ${escapeHtml(row.reference_no || row.id)}</title>
          <style>
            @page { size: A4 landscape; margin: 10mm; }
            * { box-sizing: border-box; }
            html, body {
              font-family: Arial, Helvetica, sans-serif;
              color: #0f172a;
              margin: 0;
              padding: 0;
              font-size: 9.5px;
              background: #fff;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .page-wrap {
              padding: 6px;
            }
            .brand-row {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 1.5px solid #cbd8e5;
              padding-bottom: 8px;
              margin-bottom: 8px;
            }
            .brand-box {
              background-color: #09233d !important;
              color: #ffffff !important;
              border: 2px solid #09233d;
              font-weight: 800;
              font-size: 14px;
              letter-spacing: 0.6px;
              text-transform: uppercase;
              padding: 9px 16px;
              white-space: nowrap;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .bank-meta {
              text-align: right;
              font-size: 9.5px;
              line-height: 1.45;
              color: #0f172a;
            }
            .report-meta {
              font-size: 9.5px;
              line-height: 1.5;
              margin-bottom: 8px;
              color: #0f172a;
            }
            .report-meta strong { font-weight: 700; }
            table {
              width: 100%;
              border-collapse: collapse;
              table-layout: fixed;
            }
            thead { display: table-header-group; }
            tr {
              page-break-inside: avoid;
              break-inside: avoid;
            }
            th {
              background-color: #f1f5f9 !important;
              color: #09233d !important;
              font-weight: 800;
              font-size: 8.2px;
              text-transform: uppercase;
              letter-spacing: 0.02em;
              border: 1px solid #cbd8e5;
              padding: 6px 4px;
              text-align: left;
              word-wrap: break-word;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            td {
              border: 1px solid #cbd8e5;
              padding: 5px 4px;
              vertical-align: middle;
              font-size: 8.5px;
              line-height: 1.32;
              color: #1e293b;
              word-wrap: break-word;
              overflow-wrap: break-word;
            }
            .subdept {
              margin-top: 2px;
              color: #475569;
              font-size: 7.5px;
              font-style: italic;
            }
            @media print {
              .brand-box {
                background-color: #09233d !important;
                color: #09233d !important;
                box-shadow: inset 0 0 0 1000px #09233d;
                -webkit-text-fill-color: #ffffff;
              }
            }
          </style>
        </head>
        <body>
          <div class="page-wrap">
            <div class="brand-row">
              <div class="brand-box">COMPLIANCEPRO</div>
              <div class="bank-meta">
                <div><strong>Report Date:</strong> ${escapeHtml(this.reportRunDate())}</div>
                <div><strong>Bank:</strong> ${escapeHtml(bankName)}</div>
              </div>
            </div>
            <div class="report-meta">
              <div><strong>Report:</strong> Circular Compliance Report (${escapeHtml(deptLabel)} | ${escapeHtml(cycleLabel)})</div>
              <div><strong>Report Run Date:</strong> ${escapeHtml(this.reportRunDate())}</div>
            </div>
            <table>
              <colgroup>
                <col style="width:4%;" />
                <col style="width:10%;" />
                <col style="width:9%;" />
                <col style="width:14%;" />
                <col style="width:27%;" />
                <col style="width:9%;" />
                <col style="width:9%;" />
                <col style="width:6%;" />
                <col style="width:6%;" />
                <col style="width:6%;" />
              </colgroup>
              <thead>
                <tr>
                  <th style="text-align:center;">SR.<br>NO.</th>
                  <th>ISSUING<br>AUTHORITY</th>
                  <th>CIRCULAR<br>REF.</th>
                  <th>CIRCULAR NAME</th>
                  <th>TASK DESCRIPTION</th>
                  <th style="text-align:center;">ASSIGNED<br>BRANCH</th>
                  <th style="text-align:center;">CYCLE</th>
                  <th style="text-align:center;">PRIORITY</th>
                  <th style="text-align:center;">STATUS</th>
                  <th style="text-align:center;">DUE DATE</th>
                </tr>
              </thead>
              <tbody>${bodyRowsHtml}</tbody>
            </table>
          </div>
        </body>
      </html>`;

    const win = window.open('', '_blank', 'width=1200,height=820');
    if (!win) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Popup Blocked',
        detail: 'Please allow popups to print this report.'
      });
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  }

  approveOverviewTask(task: any) {
    if (!task?.id || task.is_approved || this.approvingTaskId() === Number(task.id)) return;
    const taskId = Number(task.id);
    this.approvingTaskId.set(taskId);
    this.api.approveTask(taskId).subscribe({
      next: () => {
        this.editTasks.update((list) =>
          list.map((t: any) => (Number(t.id) === taskId ? { ...t, is_approved: true, status: 'Approved' } : t))
        );
        this.approvingTaskId.set(null);
        this.messageService.add({
          severity: 'success',
          summary: 'Approved',
          detail: 'Task approved successfully',
          life: 2500
        });
      },
      error: (err) => {
        this.approvingTaskId.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to approve task'
        });
      }
    });
  }

  approveAllOverviewTasks() {
    const circId = this.overviewCircularRow()?.id;
    if (!circId || this.editPendingTasksCount() === 0 || this.approvingAllOverviewTasks()) return;
    this.approvingAllOverviewTasks.set(true);
    this.api.approveAllTasks(Number(circId)).subscribe({
      next: (res: any) => {
        const count = res?.count ?? this.editPendingTasksCount();
        this.editTasks.update((list) =>
          list.map((t: any) => ({ ...t, is_approved: true, status: 'Approved' }))
        );
        this.approvingAllOverviewTasks.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'All Approved',
          detail: `Successfully approved ${count} pending ${count === 1 ? 'task' : 'tasks'}!`,
          life: 3000
        });
      },
      error: (err) => {
        this.approvingAllOverviewTasks.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to approve pending tasks'
        });
      }
    });
  }

  sendQuickAiPrompt(prompt: string) {
    this.editAiInput.set(prompt);
    this.sendEditAiMessage();
  }

  openTasksFromOverview(circularId?: number) {
    const circId = circularId ?? this.overviewCircularRow()?.id;
    if (!circId) return;
    this.saveOverviewReturnState(this.overviewTab());
    this.closeOverviewDrawer();
    this.viewTasks(Number(circId));
  }

  openFullAiChat() {
    const circId = this.overviewCircularRow()?.id;
    if (!circId) return;
    this.saveOverviewReturnState('ai');
    this.closeOverviewDrawer();
    this.router.navigate(['/circulars', circId, 'chat']);
  }

  goToTaskSetForCircular() {
    const circId = this.overviewCircularRow()?.id;
    if (!circId) return;

    const totalTasks = this.editTasks().length;
    const approvedTasks = this.editApprovedTasksCount();
    const existingSets = this.editTaskSets().length;

    // 1. If no task set exists yet and tasks are not approved -> warn and switch to Generated Tasks tab
    if (existingSets === 0 && totalTasks > 0 && approvedTasks === 0) {
      this.overviewTab.set('tasks');
      this.messageService.add({
        severity: 'warn',
        summary: 'Approve Tasks First',
        detail: `Please approve at least one task (${totalTasks} pending) before creating a Task Set.`,
        life: 4000
      });
      return;
    }

    this.saveOverviewReturnState('tasksets');
    this.closeOverviewDrawer();

    // 2. If task sets already exist -> show the existing Task Set(s) filtered to this circular
    // 3. If no task set exists yet -> open New Task Set drawer with this circular pre-selected
    const queryParams: any = {
      circular_id: circId,
      parent_page: this.page,
      parent_limit: this.limit
    };
    if (existingSets === 0) {
      queryParams.open_create = '1';
    }

    this.router.navigate(['/task-sets'], { queryParams });
  }

  closeCircularDrawer() {
    this.showCircularDrawer.set(false);
  }

  onFileSelected(event: any) {
    // kept for template compatibility if a file is reintroduced later
  }

  onCircularFilesSelected(event: any) {
    console.log('onCircularFilesSelected', event);
    const files = event.currentFiles || event.files || [];
    this.selectedCircularFiles.set(files);

    if (files.length > 0) {
      const firstFile = files[0];
      const nameWithoutExt = firstFile.name.replace(/\.[^/.]+$/, ""); // strip extension

      // 1. Auto-populate local placeholders from filename instantly
      if (!this.circularTitleField().trim()) {
        const refRegex = /\b((?:rbi|dor|fidd|dos|fmd|idmd|dpss)[a-z0-9._\-/ ]*(?:\d{4}[-\/]\d{2,4}[-\/]\d{1,4}|\d+))\b/i;
        let titleClean = nameWithoutExt;
        const matchRef = nameWithoutExt.match(refRegex);
        if (matchRef) {
          titleClean = titleClean.replace(matchRef[0], '');
        }
        titleClean = titleClean.replace(/[_\-]/g, ' ').replace(/\s+/g, ' ').trim();
        this.circularTitleField.set(titleClean || nameWithoutExt.replace(/[_\-]/g, ' '));
      }

      if (!this.referenceNoField().trim()) {
        const refRegex = /\b((?:rbi|dor|fidd|dos|fmd|idmd|dpss)[a-z0-9._\-/ ]*(?:\d{4}[-\/]\d{2,4}[-\/]\d{1,4}|\d+))\b/i;
        const matchRef = firstFile.name.match(refRegex);
        if (matchRef) {
          let cleanRef = matchRef[1].replace(/_/g, '/').replace(/\s+/g, ' ').trim();
          cleanRef = cleanRef.replace(/[-\/]+$/, ''); // clean trailing chars
          this.referenceNoField.set(cleanRef.toUpperCase());
        }
      }

      // 2. Call backend to extract precise metadata from PDF contents using AI
      this.uploading.set(true);
      this.processingState.set('processing');
      this.processingMessage.set('Extracting reference number, title and date from PDF contents via AI...');

      const formData = new FormData();
      formData.append('files', firstFile, firstFile.name);

      this.api.extractMetadata(formData).subscribe({
        next: (res) => {
          this.uploading.set(false);
          this.processingState.set('idle');
          this.processingMessage.set('');

          if (res.reference_no) {
            this.referenceNoField.set(res.reference_no);
          }
          if (res.title) {
            this.circularTitleField.set(res.title);
          }
          if (res.published_date) {
            this.circularDate.set(res.published_date);
          }

          this.messageService.add({
            severity: 'success',
            summary: 'AI Extraction Complete',
            detail: 'Metadata successfully extracted from the circular PDF content.',
            life: 3000
          });
        },
        error: (err) => {
          this.uploading.set(false);
          this.processingState.set('idle');
          this.processingMessage.set('');
          console.warn('AI metadata extraction failed, relying on user inputs or file names', err);
        }
      });
    }
  }

  onCircularFileRemoved(event: any) {
    const removed = event.file;
    this.selectedCircularFiles.update(files => files.filter(file => file !== removed));
  }

  clearCircularFiles() {
    this.selectedCircularFiles.set([]);
  }

  onUpload(event: Event) {
    event.preventDefault();
    if (!this.newAuthorityId() || !this.circularTitleField().trim() || !this.circularDate()) {
      alert('Please fill all required fields');
      return;
    }

    const hasFiles = this.selectedCircularFiles().length > 0;
    const editingId = this.editingCircularId();

    if (!editingId && !hasFiles) {
      alert('PDF upload is mandatory for new circulars.');
      return;
    }

    this.uploading.set(true);
    this.processingState.set(hasFiles ? 'uploading' : 'processing');
    this.processingMessage.set(
      hasFiles
        ? 'Uploading PDFs to storage and queuing AI processing...'
        : 'Saving circular details...'
    );

    const payload = {
      authority_id: Number(this.newAuthorityId()),
      reference_no: this.referenceNoField().trim() || null,
      title: this.circularTitleField().trim(),
      published_date: this.circularDate(),
      priority: this.priority(),
      circular_type: Number(this.circularType()),
      description: this.descriptionField().trim() || null,
      portal_website: this.portalWebsiteField().trim() || null,
      is_penalty_applicable: this.isPenaltyApplicable,
      penalty_amount: this.isPenaltyApplicable && this.penaltyAmount !== null ? Number(this.penaltyAmount) : null,
      penalty_description: this.penaltyDescriptionField().trim() || null,
      is_applicable: this.isApplicable(),
      is_active: this.isActive(),
    };

    if (editingId) {
      this.api.updateCircular(editingId, payload).subscribe({
        next: (res) => {
          this.uploading.set(false);
          this.processingState.set('done');
          this.processingMessage.set('Circular updated successfully.');
          this.loadData();
          this.messageService.add({
            severity: 'success',
            summary: 'Circular Updated',
            detail: 'Circular details updated successfully.',
            life: 3000
          });
          window.setTimeout(() => {
            this.closeCircularDrawer();
          }, 400);
        },
        error: (err) => {
          this.uploading.set(false);
          this.processingState.set('error');
          this.processingMessage.set('Failed to update circular details.');
          console.error(err);
        }
      });
      return;
    }

    const request = hasFiles
      ? this.api.createCircularWithFiles(this.buildCircularFormData(payload))
      : this.api.createCircular(payload);

    request.subscribe({
      next: (res) => {
        this.uploading.set(false);
        this.lastTaskCount.set((res as any).task_count || 0);
        this.processingState.set('done');
        this.processingMessage.set(
          hasFiles
            ? `Files uploaded! AI is extracting compliance tasks in the background — refresh Tasks shortly.`
            : 'Circular saved successfully.'
        );
        this.loadData();
        this.messageService.add({
          severity: hasFiles ? 'info' : 'success',
          summary: hasFiles ? 'Circular created' : 'Saved',
          detail: hasFiles
            ? 'Files uploaded! AI is extracting compliance tasks in the background.'
            : 'Circular saved successfully.',
          life: 4000
        });
        window.setTimeout(() => {
          this.closeCircularDrawer();
        }, 400);
      },
      error: (err) => {
        this.uploading.set(false);
        this.processingState.set('error');
        this.processingMessage.set('Save failed. Check MinIO is running, OCR service is up, and Ollama is available.');
        console.error(err);
      }
    });
  }

  private buildCircularFormData(payload: any): FormData {
    const formData = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      if (value === null || value === undefined) return; // skip nulls — backend defaults handle them
      // booleans must be sent as strings; String(false) = "false" which toBoolean() handles correctly
      formData.append(key, String(value));
    });
    this.selectedCircularFiles().forEach(file => formData.append('files', file, file.name));
    return formData;
  }

  processingTitle(): string {
    switch (this.processingState()) {
      case 'uploading':
        return 'Uploading files';
      case 'processing':
        return 'AI preprocessing';
      case 'done':
        return 'Done';
      case 'error':
        return 'Processing failed';
      default:
        return '';
    }
  }

  processingIcon(): string {
    switch (this.processingState()) {
      case 'done':
        return 'pi pi-check-circle';
      case 'error':
        return 'pi pi-exclamation-triangle';
      case 'uploading':
      case 'processing':
        return 'pi pi-spin pi-spinner';
      default:
        return 'pi pi-info-circle';
    }
  }

  getCircularTypeLabel(value: string): string {
    return this.circularTypeOptions.find(option => option.value === value)?.label || 'General Compliances';
  }

  viewTasks(id: number) {
    this.router.navigate(['/tasks'], { queryParams: { circular_id: id, parent_page: this.page, parent_limit: this.limit } });
  }

  // confirmDelete(row: Circular) {
  //   this.confirmationService.confirm({
  //     message: `Delete circular "<strong>${row.title}</strong>"? This will also delete all associated tasks and files.`,
  //     header: 'Delete Circular',
  //     icon: 'pi pi-exclamation-triangle',
  //     acceptButtonStyleClass: 'p-button-danger',
  //     accept: () => {
  //       this.api.deleteCircular(row.id).subscribe({
  //         next: () => {
  //           this.circulars.update(list => list.filter(c => c.id !== row.id));
  //           this.messageService.add({ severity: 'success', summary: 'Deleted', detail: `"${row.title}" deleted successfully.`, life: 3000 });
  //         },
  //         error: () => {
  //           this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to delete circular.', life: 4000 });
  //         }
  //       });
  //     }
  //   });
  // }

  openChatModal(c: Circular) {
    this.chatCircular.set(c);
    this.showChatDrawer.set(true);
    this.chatMessages.set([{
      role: 'ai',
      content: `Hello! I am Qwen. I have read the "${c.title}" circular. How can I assist you with compliance today?`
    }]);
  }

  closeChatDrawer() {
    this.showChatDrawer.set(false);
    this.chatCircular.set(null);
    this.chatInput.set('');
  }

  sendMessage(event: Event) {
    event.preventDefault();
    const chatCircular = this.chatCircular();
    if (!this.chatInput().trim() || !chatCircular) return;

    const question = this.chatInput().trim();
    this.chatMessages.update(msgs => [...msgs, { role: 'user', content: question }]);
    this.chatInput.set('');
    this.isTyping.set(true);

    this.http.post<{ response: string }>(`${this.config.apiUrl}/circulars/${chatCircular.id}/chat`, { question })
      .subscribe({
        next: (res) => {
          this.isTyping.set(false);
          this.chatMessages.update(msgs => [...msgs, { role: 'ai', content: res.response }]);
        },
        error: (err) => {
          this.isTyping.set(false);
          this.chatMessages.update(msgs => [...msgs, { role: 'ai', content: 'Sorry, I encountered an error connecting to the AI service.' }]);
          console.error(err);
        }
      });
  }

  isPollingLogs() {
    return !!this.eventSource;
  }

  openLogsModal(row: Circular) {
    this.activeLogsCircularId = row.id;
    this.showLogsModal = true;
    this.streamingLogText.set('');
    this.streamingThinkingText.set('');
    this.fetchLogs();

    // Connect to SSE for real-time updates if still processing
    if (row.ai_processing_status === 'QUEUED' || row.ai_processing_status === 'PROCESSING') {
      this.connectToLogStream(row.id);
    }
  }

  connectToLogStream(circularId: number) {
    if (this.eventSource) {
      this.eventSource.close();
    }

    this.eventSource = new EventSource(`${this.config.apiUrl}/circulars/${circularId}/logs/stream`);

    this.eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.thinking) {
        // Real-time thinking tokens from the AI's chain of thought
        this.streamingThinkingText.update(text => text + data.thinking);
        this.scrollToBottom();
      } else if (data.chunk) {
        // Real-time content tokens (the actual JSON output)
        this.streamingLogText.update(text => text + data.chunk);
        this.scrollToBottom();
      } else if (data.status === 'START') {
        this.streamingLogText.set('');
        this.streamingThinkingText.set('');
      } else if (data.status === 'END') {
        this.streamingLogText.set('');
        this.streamingThinkingText.set('');
        this.fetchLogs(); // refresh DB logs to get the final extraction result
      } else if (data.status && data.message) {
        // Standard DB log entry
        this.activeLogs.update(logs => [...logs, {
          id: Date.now(),
          circular_id: circularId,
          status: data.status,
          message: data.message,
          created_at: new Date().toISOString()
        }]);
        this.scrollToBottom();

        if (data.status === 'COMPLETED' || data.status === 'FAILED') {
          if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
          }
          this.loadData();
        }
      }
    };

    this.eventSource.onerror = () => {
      if (this.eventSource) {
        this.eventSource.close();
        this.eventSource = null;
      }
    };
  }

  private scrollToBottom() {
    setTimeout(() => {
      const el = document.querySelector('.logs-container');
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 10);
  }

  closeLogsModal() {
    this.showLogsModal = false;
    this.activeLogsCircularId = null;
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.streamingLogText.set('');
    this.streamingThinkingText.set('');
  }

  fetchLogs() {
    if (!this.activeLogsCircularId) return;
    this.api.getCircularLogs(this.activeLogsCircularId).subscribe({
      next: (logs) => {
        this.activeLogs.set(logs);
        this.scrollToBottom();
      }
    });
  }

  // ── Amendment Chain ──────────────────────────────────────────────────────────

  private escapeHtml(val: any): string {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private enrichCircularRow(c: any): any {
    const title = this.escapeHtml(c.title || 'Untitled Circular');
    const refNo = c.reference_no ? this.escapeHtml(c.reference_no) : '';
    const authority = c.authority_name ? this.escapeHtml(c.authority_name) : '';
    const category = c.category ? this.escapeHtml(c.category) : '';

    const isChildAmendment = !!c._isChildAmendment;
    const totalAmendments = Number(c._totalAmendments) || 0;
    const amendSeqLabel = isChildAmendment && c._amendmentIndex ? `AMENDMENT ${c._amendmentIndex}` : '';

    const detailsDisplay = `
      <div class="cm-details-cell ${isChildAmendment ? 'cm-is-child-amendment' : ''}">
        <span class="cm-title" title="${title}">
          ${isChildAmendment ? `<span class="cm-branch-arrow" title="Amendment of original circular">&#8627;</span>` : ''}
          ${title}
        </span>
        <div class="cm-meta-row">
          ${refNo ? `<span class="cm-chip cm-chip-ref">${refNo}</span>` : ''}
          ${authority ? `<span class="cm-chip cm-chip-auth"><i class="pi pi-shield"></i> ${authority}</span>` : ''}
          ${category ? `<span class="cm-chip cm-chip-cat">${category}</span>` : ''}
          ${totalAmendments > 0 ? `<span class="cm-chip cm-chip-amend-count"><i class="pi pi-link"></i> ${totalAmendments} ${totalAmendments === 1 ? 'Amendment' : 'Amendments'}</span>` : ''}
        </div>
      </div>
    `;

    let dateLabel = '—';
    if (c.published_date) {
      const d = new Date(c.published_date);
      if (!isNaN(d.getTime())) {
        dateLabel = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    }

    const rawNature = String(c.circular_nature || 'ORIGINAL').toUpperCase();
    const isAmendment = rawNature.includes('AMEND');
    const natureLabel = amendSeqLabel || (isAmendment ? 'AMENDMENT' : (rawNature.includes('SUPERS') ? 'SUPERSEDES' : 'ORIGINAL'));
    const natureClass = isAmendment ? 'cm-nature-amend' : (rawNature.includes('SUPERS') ? 'cm-nature-super' : 'cm-nature-orig');
    const natureIcon = isAmendment ? 'pi-pencil' : 'pi-bookmark';

    const dateNatureDisplay = `
      <div class="cm-date-nature-cell">
        <span class="cm-date-text"><i class="pi pi-calendar"></i> ${dateLabel}</span>
        <span class="cm-nature-pill ${natureClass}"><i class="pi ${natureIcon}"></i> ${natureLabel}</span>
      </div>
    `;

    const taskCount = Number(c.task_count) || 0;
    const taskBadge = taskCount > 0
      ? `<span class="cm-task-pill has-tasks" title="${taskCount} linked compliance task(s)">${taskCount}</span>`
      : `<span class="cm-task-pill no-tasks">0</span>`;

    const rawStatus = String(c.ai_processing_status || 'PENDING').toUpperCase();
    let statusClass = 'cm-status-muted';
    let statusIcon = 'pi-clock';
    let statusText = rawStatus.charAt(0) + rawStatus.slice(1).toLowerCase();
    if (rawStatus === 'COMPLETED') {
      statusClass = 'cm-status-done';
      statusIcon = 'pi-check-circle';
    } else if (rawStatus === 'PROCESSING' || rawStatus === 'QUEUED') {
      statusClass = 'cm-status-proc';
      statusIcon = 'pi-spin pi-spinner';
    } else if (rawStatus === 'FAILED') {
      statusClass = 'cm-status-fail';
      statusIcon = 'pi-times-circle';
    } else if (rawStatus === 'SKIPPED') {
      statusClass = 'cm-status-muted';
      statusIcon = 'pi-minus-circle';
    }
    const statusBadge = `<span class="cm-status-pill ${statusClass}"><i class="pi ${statusIcon}"></i> ${statusText}</span>`;

    return {
      ...c,
      details_display: detailsDisplay,
      date_nature_display: dateNatureDisplay,
      task_badge: taskBadge,
      status_badge: statusBadge
    };
  }

  openAmendmentChainModal(row: any) {
    this.showAmendmentChainModal.set(true);
    this.modalCircular.set(row);
    this.amendmentChainData.set(null);
    this.api.getAmendmentChain(row.id).subscribe({
      next: (data) => {
        this.amendmentChainData.set(data);
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load amendment chain.',
        });
        this.showAmendmentChainModal.set(false);
      }
    });
  }

  closeAmendmentChainModal() {
    this.showAmendmentChainModal.set(false);
    this.amendmentChainData.set(null);
    this.modalCircular.set(null);
  }
}

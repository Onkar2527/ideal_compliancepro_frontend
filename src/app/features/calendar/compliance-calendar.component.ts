import { Component, OnInit, inject, signal, computed, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { Textarea } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { APP_CONFIG } from '../../core/services/config/config.token';

interface CalendarEvent {
  id: string;
  template_id?: number;
  template_code?: string;
  source: 'TEMPLATE' | 'TASK_SET';
  title: string;
  authority: string;
  department: string;
  frequency: string;
  due_date: string;
  holiday_shifted?: boolean;
  status: 'PAST' | 'DUE_SOON' | 'UPCOMING';
  days_left: number;
  notes?: string | null;
}

interface ApplicableCircular {
  id: number;
  reference_no?: string | null;
  title: string;
  published_date?: string | null;
  priority?: string;
  category?: string | null;
  authority_name?: string;
  ai_processing_status?: string;
  obligation_count: number;
}

interface DayCell {
  day: number | null;
  iso: string;
  isToday: boolean;
  isWeekendOff: boolean;
  holidayName?: string;
  events: CalendarEvent[];
}

type StatusFilter = 'ALL' | 'UPCOMING' | 'DUE_SOON' | 'PAST' | 'SHIFTED';
type CircularFilter = 'ALL' | 'COMPLETED' | 'PENDING' | 'WITH_OBLIGATIONS';
type ViewMode = 'month' | 'list' | 'circulars';

@Component({
  selector: 'app-compliance-calendar',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TagModule,
    SelectModule,
    InputTextModule,
    DialogModule,
    ToastModule,
    TooltipModule,
    Textarea
  ],
  providers: [MessageService],
  templateUrl: './compliance-calendar.component.html',
  styleUrls: ['./compliance-calendar.component.scss']
})
export class ComplianceCalendarComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);
  private config: any = inject(APP_CONFIG);
  private messageService = inject(MessageService);

  @ViewChild('contentSection') contentSection?: ElementRef<HTMLElement>;

  loading = signal<boolean>(false);
  viewMode = signal<ViewMode>('month');
  isAdminOrCco = signal<boolean>(false);
  detailsOpen = signal<boolean>(false);
  selectedEvent = signal<CalendarEvent | null>(null);

  currentYear = signal<number>(new Date().getFullYear());
  currentMonth = signal<number>(new Date().getMonth() + 1); // 1-12
  profileLabel = signal<string>('UCB');
  events = signal<CalendarEvent[]>([]);
  applicableCirculars = signal<ApplicableCircular[]>([]);
  holidays = signal<{ id: number; date: string; name: string }[]>([]);
  sla = signal({
    applicable_circulars: 0,
    summarized_within_1_day: 0,
    on_time_percent: 100,
    avg_hours: 0,
    target_label: '1 Working Day'
  });

  // Filters
  searchQuery = signal<string>('');
  selectedFrequency = signal<string | null>(null);
  selectedAuthority = signal<string | null>(null);
  selectedStatus = signal<StatusFilter>('ALL');
  selectedCircularFilter = signal<CircularFilter>('ALL');

  frequencyOptions = [
    { label: 'Fortnightly', value: 'FORTNIGHTLY' },
    { label: 'Monthly', value: 'MONTHLY' },
    { label: 'Quarterly', value: 'QUARTERLY' },
    { label: 'Half-Yearly', value: 'HALF_YEARLY' },
    { label: 'Yearly', value: 'YEARLY' }
  ];

  bankTypeOptions = [
    { label: 'UCB Only', value: 'UCB' },
    { label: 'DCCB Only', value: 'DCCB' },
    { label: 'UCB & DCCB', value: 'UCB,DCCB' },
    { label: 'Credit Society', value: 'CREDIT_SOCIETY' },
    { label: 'All (UCB, DCCB, SCB)', value: 'UCB,DCCB,SCB' }
  ];

  shiftOptions = [
    { label: 'Next Working Day', value: 'NEXT_WORKING_DAY' },
    { label: 'Previous Working Day', value: 'PREVIOUS_WORKING_DAY' }
  ];

  weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  addDialogOpen = signal<boolean>(false);
  newItem: any = {
    title: '',
    authority: 'RBI',
    bank_types: 'UCB,DCCB',
    department: 'Compliance & Legal',
    frequency: 'MONTHLY',
    due_day: 15,
    holiday_shift: 'NEXT_WORKING_DAY',
    notes: ''
  };

  monthTitle = computed(() => `${this.monthNames[this.currentMonth() - 1]} ${this.currentYear()}`);

  authorityOptions = computed(() => {
    const set = new Set<string>();
    for (const ev of this.events()) {
      if (ev.authority) set.add(ev.authority);
    }
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b))
      .map((a) => ({ label: a, value: a }));
  });

  // Base events filtered by frequency, authority, and search (used for status chip counts)
  baseFilteredEvents = computed(() => {
    const freq = this.selectedFrequency();
    const auth = this.selectedAuthority();
    const q = this.searchQuery().trim().toLowerCase();
    let list = this.events();

    if (freq) {
      list = list.filter((e) => String(e.frequency || '').toUpperCase() === freq);
    }
    if (auth) {
      list = list.filter((e) => e.authority === auth);
    }
    if (q) {
      list = list.filter((e) =>
        (e.title || '').toLowerCase().includes(q) ||
        (e.authority || '').toLowerCase().includes(q) ||
        (e.department || '').toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q)
      );
    }
    return list;
  });

  statusCounts = computed(() => {
    const list = this.baseFilteredEvents();
    return {
      ALL: list.length,
      UPCOMING: list.filter((e) => e.status === 'UPCOMING').length,
      DUE_SOON: list.filter((e) => e.status === 'DUE_SOON').length,
      PAST: list.filter((e) => e.status === 'PAST').length,
      SHIFTED: list.filter((e) => !!e.holiday_shifted).length
    };
  });

  filteredEvents = computed(() => {
    const st = this.selectedStatus();
    const list = this.baseFilteredEvents();
    if (st === 'ALL') return list;
    if (st === 'SHIFTED') return list.filter((e) => !!e.holiday_shifted);
    return list.filter((e) => e.status === st);
  });

  circularCounts = computed(() => {
    const list = this.applicableCirculars();
    return {
      ALL: list.length,
      COMPLETED: list.filter((c) => String(c.ai_processing_status || '').toUpperCase() === 'COMPLETED' || c.obligation_count > 0).length,
      PENDING: list.filter((c) => String(c.ai_processing_status || '').toUpperCase() !== 'COMPLETED' && c.obligation_count === 0).length,
      WITH_OBLIGATIONS: list.filter((c) => c.obligation_count > 0).length
    };
  });

  filteredCirculars = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const f = this.selectedCircularFilter();
    let list = this.applicableCirculars();

    if (f === 'COMPLETED') {
      list = list.filter((c) => String(c.ai_processing_status || '').toUpperCase() === 'COMPLETED' || c.obligation_count > 0);
    } else if (f === 'PENDING') {
      list = list.filter((c) => String(c.ai_processing_status || '').toUpperCase() !== 'COMPLETED' && c.obligation_count === 0);
    } else if (f === 'WITH_OBLIGATIONS') {
      list = list.filter((c) => c.obligation_count > 0);
    }

    if (q) {
      list = list.filter((c) =>
        (c.title || '').toLowerCase().includes(q) ||
        (c.reference_no || '').toLowerCase().includes(q) ||
        (c.authority_name || '').toLowerCase().includes(q) ||
        (c.category || '').toLowerCase().includes(q)
      );
    }
    return list;
  });

  hasActiveEventFilters = computed(() =>
    Boolean(this.selectedFrequency() || this.selectedAuthority() || this.searchQuery().trim() || this.selectedStatus() !== 'ALL')
  );

  calendarCells = computed<DayCell[]>(() => {
    const year = this.currentYear();
    const month = this.currentMonth();
    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const todayIso = this.toIso(new Date());

    const holidayMap = new Map<string, string>();
    for (const h of this.holidays()) {
      holidayMap.set(h.date, h.name);
    }

    const eventMap = new Map<string, CalendarEvent[]>();
    for (const ev of this.filteredEvents()) {
      const arr = eventMap.get(ev.due_date) || [];
      arr.push(ev);
      eventMap.set(ev.due_date, arr);
    }

    const cells: DayCell[] = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({ day: null, iso: '', isToday: false, isWeekendOff: false, events: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month - 1, d);
      const iso = this.toIso(dt);
      const dow = dt.getDay();
      const nthSat = dow === 6 ? Math.ceil(d / 7) : 0;
      const isWeekendOff = dow === 0 || nthSat === 2 || nthSat === 4;
      cells.push({
        day: d,
        iso,
        isToday: iso === todayIso,
        isWeekendOff,
        holidayName: holidayMap.get(iso),
        events: eventMap.get(iso) || []
      });
    }
    return cells;
  });

  ngOnInit(): void {
    try {
      const user = JSON.parse(sessionStorage.getItem('user') || '{}');
      const role = String(user?.role || '').toLowerCase().trim();
      this.isAdminOrCco.set(role === 'admin' || role === 'cco' || role === 'cco_reviewer');
    } catch {
      this.isAdminOrCco.set(false);
    }
    this.loadCalendar();
  }

  loadCalendar(): void {
    this.loading.set(true);
    const params = new HttpParams()
      .set('year', String(this.currentYear()))
      .set('month', String(this.currentMonth()));

    this.http.get<any>(`${this.config.apiUrl}/compliance-calendar`, { params }).subscribe({
      next: (res) => {
        this.profileLabel.set(res?.profile_label || res?.bank_type || 'UCB');
        this.events.set(res?.events || []);
        this.holidays.set(res?.holidays || []);
        this.applicableCirculars.set(res?.applicable_circulars || []);
        if (res?.sla) this.sla.set(res.sla);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'warn',
          summary: 'Calendar Pending',
          detail: 'Could not reach /compliance-calendar. Restart backend if newly updated.'
        });
      }
    });
  }

  // Interactive KPI card actions
  openAllDeadlinesList(): void {
    this.clearEventFilters();
    this.viewMode.set('list');
    this.scrollToContent();
  }

  openApplicableCircularsList(filter: CircularFilter = 'ALL'): void {
    this.searchQuery.set('');
    this.selectedCircularFilter.set(filter);
    this.viewMode.set('circulars');
    this.scrollToContent();
  }

  clearEventFilters(): void {
    this.selectedFrequency.set(null);
    this.selectedAuthority.set(null);
    this.selectedStatus.set('ALL');
    this.searchQuery.set('');
  }

  clearCircularFilters(): void {
    this.selectedCircularFilter.set('ALL');
    this.searchQuery.set('');
  }

  private scrollToContent(): void {
    setTimeout(() => {
      this.contentSection?.nativeElement?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }

  prevMonth(): void {
    if (this.currentMonth() === 1) {
      this.currentMonth.set(12);
      this.currentYear.update((y) => y - 1);
    } else {
      this.currentMonth.update((m) => m - 1);
    }
    this.loadCalendar();
  }

  nextMonth(): void {
    if (this.currentMonth() === 12) {
      this.currentMonth.set(1);
      this.currentYear.update((y) => y + 1);
    } else {
      this.currentMonth.update((m) => m + 1);
    }
    this.loadCalendar();
  }

  goToday(): void {
    const now = new Date();
    this.currentYear.set(now.getFullYear());
    this.currentMonth.set(now.getMonth() + 1);
    this.loadCalendar();
  }

  saveNewItem(): void {
    if (!this.newItem.title?.trim()) {
      this.messageService.add({ severity: 'warn', summary: 'Required', detail: 'Enter a compliance item title.' });
      return;
    }
    this.http.post(`${this.config.apiUrl}/compliance-calendar/templates`, this.newItem).subscribe({
      next: () => {
        this.addDialogOpen.set(false);
        this.newItem = {
          title: '',
          authority: 'RBI',
          bank_types: 'UCB,DCCB',
          department: 'Compliance & Legal',
          frequency: 'MONTHLY',
          due_day: 15,
          holiday_shift: 'NEXT_WORKING_DAY',
          notes: ''
        };
        this.loadCalendar();
        this.messageService.add({ severity: 'success', summary: 'Added', detail: 'Calendar item saved.' });
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Failed',
          detail: err?.error?.message || 'Only Admin or CCO can add calendar items.'
        });
      }
    });
  }

  openEventDetails(ev: CalendarEvent): void {
    this.selectedEvent.set(ev);
    this.detailsOpen.set(true);
  }

  goToTaskSets(): void {
    this.detailsOpen.set(false);
    this.router.navigate(['/task-sets']);
  }

  goToObligations(): void {
    this.detailsOpen.set(false);
    this.router.navigate(['/obligations']);
  }

  goToCirculars(): void {
    this.detailsOpen.set(false);
    this.router.navigate(['/circulars']);
  }

  formatFrequency(freq?: string | number | null): string {
    const map: Record<string, string> = {
      '0': 'Daily',
      '1': 'Fortnightly',
      '2': 'Monthly',
      '3': 'Quarterly',
      '4': 'Half-Yearly',
      '5': 'Yearly',
      '6': 'One-Time',
      '7': 'Weekly',
      DAILY: 'Daily',
      WEEKLY: 'Weekly',
      FORTNIGHTLY: 'Fortnightly',
      MONTHLY: 'Monthly',
      QUARTERLY: 'Quarterly',
      HALF_YEARLY: 'Half-Yearly',
      YEARLY: 'Yearly',
      ONE_TIME: 'One-Time'
    };
    const key = String(freq ?? '').trim().toUpperCase();
    return map[key] || String(freq || 'As Scheduled');
  }

  formatDaysLeft(daysLeft: number): string {
    if (daysLeft < 0) return `${Math.abs(daysLeft)}d ago`;
    if (daysLeft === 0) return 'Due Today';
    if (daysLeft === 1) return 'Tomorrow';
    return `In ${daysLeft}d`;
  }

  formatDayOfWeek(iso: string): string {
    if (!iso) return '';
    const d = new Date(`${iso}T00:00:00`);
    return d.toLocaleDateString('en-IN', { weekday: 'short' });
  }

  getStatusSeverity(status: string): 'danger' | 'warn' | 'info' {
    if (status === 'PAST') return 'danger';
    if (status === 'DUE_SOON') return 'warn';
    return 'info';
  }

  getPrioritySeverity(priority?: string): 'danger' | 'warn' | 'info' | 'secondary' {
    const p = String(priority || '').toUpperCase();
    if (p === 'HIGH' || p === 'CRITICAL') return 'danger';
    if (p === 'MEDIUM') return 'warn';
    if (p === 'LOW') return 'info';
    return 'secondary';
  }

  getAiStatusSeverity(status?: string): 'success' | 'warn' | 'info' | 'danger' | 'secondary' {
    const s = String(status || '').toUpperCase();
    if (s === 'COMPLETED') return 'success';
    if (s === 'PROCESSING' || s === 'QUEUED') return 'info';
    if (s === 'FAILED') return 'danger';
    return 'warn';
  }

  private toIso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}

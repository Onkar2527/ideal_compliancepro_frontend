import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { ComplianceApiService } from '../../../core/services/api/compliance-api.service';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

interface MonthHolidayItem {
  id?: number;
  date: string;
  day: number;
  weekday: string;
  name: string;
  type: 'WEEKEND' | 'BANK' | 'CUSTOM';
}

interface CalDayCell {
  day: number | null;
  iso: string;
  isToday: boolean;
  type: 'NORMAL' | 'WEEKEND' | 'BANK' | 'CUSTOM';
  label: string;
}

@Component({
  selector: 'app-holidays',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePickerModule,
    ButtonModule,
    DialogModule,
    TagModule,
    TooltipModule,
    InputTextModule,
    ToastModule
  ],
  providers: [MessageService],
  template: `
    <p-toast position="top-right"></p-toast>

    <div class="card hm-page-card">
      <!-- Header -->
      <div class="hm-header">
        <div class="hm-title-group">
          <div class="hm-header-icon">
            <i class="pi pi-calendar-times"></i>
          </div>
          <div>
            <h5 class="hm-title">Holiday Master</h5>
            <p class="hm-subtitle">
              Manage bank &amp; custom holidays — compliance due dates automatically shift around non-working days
            </p>
          </div>
        </div>
        <button
          pButton
          type="button"
          icon="pi pi-plus"
          label="Add Custom Holiday"
          class="p-button-sm"
          (click)="openAddDialog()"
        ></button>
      </div>

      <!-- KPI Strip -->
      <div class="hm-kpi-grid">
        <div class="hm-kpi-card is-total">
          <span class="hm-kpi-label">Off Days ({{ monthTitle() }})</span>
          <span class="hm-kpi-value">{{ monthHolidays().length }}</span>
        </div>
        <div class="hm-kpi-card is-weekend">
          <span class="hm-kpi-label">Weekends (Sun / 2nd &amp; 4th Sat)</span>
          <span class="hm-kpi-value">{{ weekendCount() }}</span>
        </div>
        <div class="hm-kpi-card is-bank">
          <span class="hm-kpi-label">Bank Holidays</span>
          <span class="hm-kpi-value">{{ bankHolidayCount() }}</span>
        </div>
        <div class="hm-kpi-card is-custom">
          <span class="hm-kpi-label">Custom Holidays</span>
          <span class="hm-kpi-value">{{ customHolidayCount() }}</span>
        </div>
      </div>

      <!-- 2-Column Main Layout -->
      <div class="hm-main-grid">
        <!-- Left: Clean Equal-Column Calendar -->
        <section class="hm-panel">
          <div class="hm-cal-toolbar">
            <div class="flex align-items-center gap-2">
              <button pButton type="button" icon="pi pi-chevron-left" class="p-button-sm p-button-outlined" (click)="prevMonth()"></button>
              <span class="hm-month-label">{{ monthTitle() }}</span>
              <button pButton type="button" icon="pi pi-chevron-right" class="p-button-sm p-button-outlined" (click)="nextMonth()"></button>
              <button pButton type="button" label="Today" class="p-button-sm p-button-text" (click)="goToday()"></button>
            </div>

            <div class="hm-legend">
              <span class="hm-legend-item"><i class="hm-dot is-weekend"></i> Weekend</span>
              <span class="hm-legend-item"><i class="hm-dot is-bank"></i> Bank Holiday</span>
              <span class="hm-legend-item"><i class="hm-dot is-custom"></i> Custom</span>
            </div>
          </div>

          <div class="hm-weekdays">
            <div *ngFor="let wd of weekDays" class="hm-weekday">{{ wd }}</div>
          </div>
          <div class="hm-grid">
            <button
              type="button"
              *ngFor="let cell of calendarCells()"
              class="hm-cell"
              [class.is-empty]="!cell.day"
              [class.is-today]="cell.isToday"
              [class.is-weekend]="cell.type === 'WEEKEND'"
              [class.is-bank]="cell.type === 'BANK'"
              [class.is-custom]="cell.type === 'CUSTOM'"
              [disabled]="!cell.day"
              (click)="onDayClick(cell)"
              [pTooltip]="cell.label || (cell.day ? 'Click to add holiday' : '')"
              tooltipPosition="top"
            >
              <span class="hm-day-num" *ngIf="cell.day">{{ cell.day }}</span>
              <span class="hm-cell-label" *ngIf="cell.label">{{ cell.label }}</span>
            </button>
          </div>
        </section>

        <!-- Right: Holidays This Month List -->
        <aside class="hm-panel hm-list-panel">
          <div class="hm-list-header">
            <h6 class="m-0 font-bold">Holidays in {{ monthTitle() }}</h6>
            <span class="hm-list-count">{{ monthHolidays().length }}</span>
          </div>

          <div class="hm-empty-list" *ngIf="monthHolidays().length === 0">
            <i class="pi pi-calendar"></i>
            <p>No holidays recorded for this month.</p>
          </div>

          <div class="hm-list" *ngIf="monthHolidays().length > 0">
            <div class="hm-list-item" *ngFor="let h of monthHolidays()" [ngClass]="'is-' + h.type.toLowerCase()">
              <div class="hm-date-badge">
                <span class="hm-date-day">{{ h.day }}</span>
                <span class="hm-date-wd">{{ h.weekday }}</span>
              </div>
              <div class="hm-item-body">
                <div class="hm-item-name">{{ h.name }}</div>
                <div class="hm-item-meta">
                  <p-tag
                    [value]="h.type === 'CUSTOM' ? 'Custom' : h.type === 'BANK' ? 'Bank Holiday' : 'Weekend'"
                    [severity]="h.type === 'CUSTOM' ? 'info' : h.type === 'BANK' ? 'warn' : 'danger'"
                  ></p-tag>
                  <span class="hm-item-date">{{ h.date }}</span>
                </div>
              </div>
              <button
                *ngIf="h.type === 'CUSTOM' && h.id"
                pButton
                type="button"
                icon="pi pi-trash"
                class="p-button-text p-button-danger p-button-sm"
                pTooltip="Delete custom holiday"
                (click)="deleteHoliday(h)"
              ></button>
            </div>
          </div>
        </aside>
      </div>
    </div>

    <!-- Centered Add Holiday Popup -->
    <p-dialog
      [visible]="showDialog()"
      (visibleChange)="showDialog.set($event)"
      [modal]="true"
      [dismissableMask]="true"
      [style]="{ width: '28rem', maxWidth: '94vw' }"
      header="Add Custom Holiday"
    >
      <div class="hm-form">
        <div class="hm-field">
          <label>Date *</label>
          <p-datepicker
            [(ngModel)]="newHolidayDate"
            dateFormat="yy-mm-dd"
            appendTo="body"
            styleClass="w-full"
            placeholder="Select holiday date"
          ></p-datepicker>
        </div>
        <div class="hm-field">
          <label>Holiday Name *</label>
          <input
            pInputText
            type="text"
            class="w-full"
            [(ngModel)]="newHolidayName"
            placeholder="e.g. Gudi Padwa, Diwali, Annual Closing"
          />
        </div>
      </div>
      <ng-template pTemplate="footer">
        <button pButton type="button" label="Cancel" class="p-button-text" (click)="showDialog.set(false)"></button>
        <button
          pButton
          type="button"
          label="Save Holiday"
          icon="pi pi-check"
          [disabled]="!newHolidayDate || !newHolidayName.trim()"
          (click)="saveHoliday()"
        ></button>
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .hm-page-card { padding: 1.25rem; }

    .hm-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1rem;
      flex-wrap: wrap;
    }
    .hm-title-group { display: flex; align-items: center; gap: 0.75rem; }
    .hm-header-icon {
      width: 2.5rem; height: 2.5rem; border-radius: 10px;
      background: linear-gradient(135deg, #0f2c4c, #1d4ed8);
      color: #fff; display: flex; align-items: center; justify-content: center;
      font-size: 1.1rem;
    }
    .hm-title { margin: 0; font-size: 1.15rem; font-weight: 700; }
    .hm-subtitle { margin: 0.15rem 0 0; font-size: 0.82rem; color: var(--text-color-secondary, #64748b); }

    .hm-kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0.75rem;
      margin-bottom: 1rem;
    }
    .hm-kpi-card {
      padding: 0.8rem 1rem;
      border-radius: 12px;
      border: 1px solid var(--surface-border, #e2e8f0);
      background: var(--surface-card, #ffffff);
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .hm-kpi-card.is-total { border-left: 4px solid #0f2c4c; }
    .hm-kpi-card.is-weekend { border-left: 4px solid #e11d48; }
    .hm-kpi-card.is-bank { border-left: 4px solid #2563eb; }
    .hm-kpi-card.is-custom { border-left: 4px solid #4f46e5; }
    .hm-kpi-label { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; color: var(--text-color-secondary, #64748b); }
    .hm-kpi-value { font-size: 1.45rem; font-weight: 700; color: var(--text-color, #0f172a); }

    .hm-main-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.75fr) minmax(280px, 1fr);
      gap: 1rem;
      align-items: start;
    }
    .hm-panel {
      border: 1px solid var(--surface-border, #e2e8f0);
      border-radius: 14px;
      padding: 1rem;
      background: var(--surface-card, #ffffff);
    }

    .hm-cal-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 0.85rem;
      flex-wrap: wrap;
    }
    .hm-month-label { font-size: 1rem; font-weight: 700; min-width: 145px; text-align: center; }

    .hm-legend { display: flex; align-items: center; gap: 0.85rem; flex-wrap: wrap; }
    .hm-legend-item { display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.74rem; color: var(--text-color-secondary, #475569); }
    .hm-dot { width: 11px; height: 11px; border-radius: 3px; display: inline-block; }
    .hm-dot.is-weekend { background: #ffe4e6; border: 1px solid #fb7185; }
    .hm-dot.is-bank { background: #dbeafe; border: 1px solid #60a5fa; }
    .hm-dot.is-custom { background: #e0e7ff; border: 1px solid #818cf8; }

    .hm-weekdays {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      background: var(--surface-ground, #f8fafc);
      border: 1px solid var(--surface-border, #e2e8f0);
      border-bottom: none;
      border-radius: 10px 10px 0 0;
    }
    .hm-weekday {
      padding: 0.5rem 0.25rem;
      text-align: center;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      color: var(--text-color-secondary, #64748b);
    }
    .hm-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      border-left: 1px solid var(--surface-border, #e2e8f0);
      border-top: 1px solid var(--surface-border, #e2e8f0);
      border-radius: 0 0 10px 10px;
      overflow: hidden;
    }
    .hm-cell {
      min-width: 0;
      min-height: 76px;
      padding: 0.45rem;
      border: none;
      border-right: 1px solid var(--surface-border, #e2e8f0);
      border-bottom: 1px solid var(--surface-border, #e2e8f0);
      background: var(--surface-card, #ffffff);
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: space-between;
      text-align: left;
      cursor: pointer;
      transition: background 0.12s ease;
    }
    .hm-cell:hover:not(:disabled) { background: #f8fafc; }
    .hm-cell.is-empty { background: var(--surface-ground, #f8fafc); cursor: default; }
    .hm-cell.is-weekend { background: #fff1f2; }
    .hm-cell.is-bank { background: #eff6ff; }
    .hm-cell.is-custom { background: #eef2ff; }
    .hm-cell.is-today { box-shadow: inset 0 0 0 2px #0f2c4c; }

    .hm-day-num { font-size: 0.82rem; font-weight: 700; color: var(--text-color, #0f172a); }
    .hm-cell.is-weekend .hm-day-num { color: #be123c; }
    .hm-cell.is-bank .hm-day-num { color: #1d4ed8; }
    .hm-cell.is-custom .hm-day-num { color: #4338ca; }
    .hm-cell-label {
      width: 100%;
      font-size: 0.64rem;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--text-color-secondary, #475569);
    }

    .hm-list-panel { display: flex; flex-direction: column; gap: 0.75rem; max-height: 540px; }
    .hm-list-header { display: flex; align-items: center; justify-content: space-between; padding-bottom: 0.5rem; border-bottom: 1px solid var(--surface-border, #e2e8f0); }
    .hm-list-count {
      font-size: 0.72rem; font-weight: 700; padding: 0.15rem 0.5rem; border-radius: 999px;
      background: #eff6ff; color: #1d4ed8;
    }
    .hm-list { display: flex; flex-direction: column; gap: 0.55rem; overflow-y: auto; }
    .hm-list-item {
      display: flex; align-items: center; gap: 0.7rem; padding: 0.65rem 0.75rem;
      border-radius: 10px; border: 1px solid var(--surface-border, #e2e8f0);
      background: var(--surface-ground, #f8fafc);
    }
    .hm-date-badge {
      width: 2.6rem; height: 2.6rem; border-radius: 9px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      flex-shrink: 0; font-weight: 700;
      background: #ffffff; border: 1px solid var(--surface-border, #cbd5e1);
    }
    .hm-list-item.is-weekend .hm-date-badge { background: #ffe4e6; border-color: #fda4af; color: #be123c; }
    .hm-list-item.is-bank .hm-date-badge { background: #dbeafe; border-color: #93c5fd; color: #1d4ed8; }
    .hm-list-item.is-custom .hm-date-badge { background: #e0e7ff; border-color: #a5b4fc; color: #4338ca; }
    .hm-date-day { font-size: 0.95rem; line-height: 1; }
    .hm-date-wd { font-size: 0.6rem; text-transform: uppercase; margin-top: 0.1rem; }
    .hm-item-body { flex: 1; min-width: 0; }
    .hm-item-name { font-size: 0.84rem; font-weight: 600; color: var(--text-color, #0f172a); }
    .hm-item-meta { display: flex; align-items: center; gap: 0.5rem; margin-top: 0.2rem; flex-wrap: wrap; }
    .hm-item-date { font-size: 0.7rem; color: var(--text-color-secondary, #64748b); }
    .hm-empty-list { padding: 2rem 1rem; text-align: center; color: var(--text-color-secondary, #64748b); }
    .hm-empty-list i { font-size: 1.75rem; opacity: 0.6; }

    .hm-form { display: flex; flex-direction: column; gap: 0.85rem; }
    .hm-field label { display: block; font-size: 0.78rem; font-weight: 600; margin-bottom: 0.3rem; }

    @media (max-width: 1024px) {
      .hm-main-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class HolidaysComponent implements OnInit {
  private api = inject(ComplianceApiService);
  private messageService = inject(MessageService);

  weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  currentYear = signal<number>(new Date().getFullYear());
  currentMonth = signal<number>(new Date().getMonth() + 1);
  customHolidays = signal<any[]>([]);

  showDialog = signal(false);
  newHolidayDate: Date | null = null;
  newHolidayName = '';

  bankHolidays: Record<string, string> = {
    '2026-01-26': 'Republic Day',
    '2026-03-25': 'Holi',
    '2026-04-10': 'Good Friday',
    '2026-04-14': 'Ambedkar Jayanti',
    '2026-05-01': 'May Day',
    '2026-08-15': 'Independence Day',
    '2026-10-02': 'Gandhi Jayanti',
    '2026-10-21': 'Dussehra',
    '2026-11-09': 'Diwali',
    '2026-11-15': 'Guru Nanak Jayanti',
    '2026-12-25': 'Christmas',
  };

  monthTitle = computed(() => `${this.monthNames[this.currentMonth() - 1]} ${this.currentYear()}`);

  calendarCells = computed<CalDayCell[]>(() => {
    const year = this.currentYear();
    const month = this.currentMonth();
    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const todayIso = this.toIso(new Date());
    const customList = this.customHolidays();

    const cells: CalDayCell[] = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({ day: null, iso: '', isToday: false, type: 'NORMAL', label: '' });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month - 1, d);
      const iso = this.toIso(dt);
      const custom = customList.find((h) => String(h.date || '').slice(0, 10) === iso);
      let type: CalDayCell['type'] = 'NORMAL';
      let label = '';

      if (custom) {
        type = 'CUSTOM';
        label = custom.name;
      } else if (this.bankHolidays[iso]) {
        type = 'BANK';
        label = this.bankHolidays[iso];
      } else {
        const dow = dt.getDay();
        if (dow === 0) {
          type = 'WEEKEND';
          label = 'Sunday';
        } else if (dow === 6 && ((d > 7 && d <= 14) || (d > 21 && d <= 28))) {
          type = 'WEEKEND';
          label = d <= 14 ? '2nd Sat' : '4th Sat';
        }
      }

      cells.push({ day: d, iso, isToday: iso === todayIso, type, label });
    }
    return cells;
  });

  monthHolidays = computed<MonthHolidayItem[]>(() => {
    const shortWd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const customList = this.customHolidays();
    return this.calendarCells()
      .filter((c) => c.day && c.type !== 'NORMAL')
      .map((c) => {
        const dt = new Date(this.currentYear(), this.currentMonth() - 1, c.day!);
        const match = customList.find((h) => String(h.date || '').slice(0, 10) === c.iso);
        return {
          id: match?.id,
          date: c.iso,
          day: c.day!,
          weekday: shortWd[dt.getDay()],
          name: c.label === '2nd Sat' ? '2nd Saturday' : c.label === '4th Sat' ? '4th Saturday' : c.label,
          type: c.type as 'WEEKEND' | 'BANK' | 'CUSTOM',
        };
      });
  });

  weekendCount = computed(() => this.monthHolidays().filter((h) => h.type === 'WEEKEND').length);
  bankHolidayCount = computed(() => this.monthHolidays().filter((h) => h.type === 'BANK').length);
  customHolidayCount = computed(() => this.monthHolidays().filter((h) => h.type === 'CUSTOM').length);

  ngOnInit(): void {
    this.loadHolidays();
  }

  loadHolidays(): void {
    this.api.getHolidays().subscribe({
      next: (data: any) => this.customHolidays.set(Array.isArray(data) ? data : []),
      error: () => this.customHolidays.set([])
    });
  }

  prevMonth(): void {
    if (this.currentMonth() === 1) {
      this.currentMonth.set(12);
      this.currentYear.update((y) => y - 1);
    } else {
      this.currentMonth.update((m) => m - 1);
    }
  }

  nextMonth(): void {
    if (this.currentMonth() === 12) {
      this.currentMonth.set(1);
      this.currentYear.update((y) => y + 1);
    } else {
      this.currentMonth.update((m) => m + 1);
    }
  }

  goToday(): void {
    const now = new Date();
    this.currentYear.set(now.getFullYear());
    this.currentMonth.set(now.getMonth() + 1);
  }

  openAddDialog(preselectedDate?: Date): void {
    this.newHolidayDate = preselectedDate || new Date(this.currentYear(), this.currentMonth() - 1, 1);
    this.newHolidayName = '';
    this.showDialog.set(true);
  }

  onDayClick(cell: CalDayCell): void {
    if (!cell.day) return;
    if (cell.type === 'CUSTOM') {
      const custom = this.customHolidays().find((h) => String(h.date || '').slice(0, 10) === cell.iso);
      if (custom) {
        this.deleteHoliday({
          id: custom.id,
          date: cell.iso,
          day: cell.day,
          weekday: '',
          name: custom.name,
          type: 'CUSTOM'
        });
      }
      return;
    }
    this.openAddDialog(new Date(this.currentYear(), this.currentMonth() - 1, cell.day));
  }

  deleteHoliday(item: MonthHolidayItem): void {
    if (!item.id) return;
    if (!confirm(`Delete custom holiday "${item.name}" (${item.date})?`)) return;
    this.api.deleteHoliday(item.id).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Deleted', detail: 'Custom holiday removed.' });
        this.loadHolidays();
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to delete holiday.' })
    });
  }

  saveHoliday(): void {
    if (!this.newHolidayDate || !this.newHolidayName.trim()) return;
    const iso = this.toIso(this.newHolidayDate);
    this.api.addHoliday(iso, this.newHolidayName.trim()).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Saved', detail: 'Custom holiday added.' });
        this.showDialog.set(false);
        this.newHolidayDate = null;
        this.newHolidayName = '';
        this.loadHolidays();
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to add holiday.' })
    });
  }

  private toIso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}

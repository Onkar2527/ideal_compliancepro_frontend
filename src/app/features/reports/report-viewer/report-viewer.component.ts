import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { RippleModule } from 'primeng/ripple';
import { SelectModule } from 'primeng/select';
import { ReportsService, ReportDefinition, ReportColumnDefinition } from '../services/reports.service';
import { ExportService } from '../../../core/services/export/export.service';
import { DateTimeService } from '../../../core/services/datetime/datetime.service';

@Component({
    selector: 'app-report-viewer',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, TagModule, RippleModule, SelectModule],
    templateUrl: './report-viewer.component.html',
    styleUrls: ['./report-viewer.component.scss'],
})
export class ReportViewerComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private reportsService = inject(ReportsService);
    private exportService = inject(ExportService);
    private dateTimeService = inject(DateTimeService);

    reportSlug = signal<string>('');
    definition = signal<ReportDefinition | null>(null);
    filters = signal<Record<string, any>>({});
    rows = signal<any[]>([]);
    loading = signal<boolean>(false);
    error = signal<string | null>(null);
    reportRunDate = signal<string>('');
    initialDataLoaded = signal<boolean>(false);

    ngOnInit() {
        this.reportRunDate.set(this.dateTimeService.formatDateTimeDisplay(new Date()));
        this.route.paramMap.subscribe(params => {
            const slug = params.get('reportSlug') || '';
            this.reportSlug.set(slug);
            this.loadReportDefinition(slug);
        });
    }

    loadReportDefinition(slug: string) {
        this.loading.set(true);
        this.error.set(null);
        this.initialDataLoaded.set(false);
        this.reportsService.getReportDefinition(slug).subscribe({
            next: (def) => {
                this.definition.set(def);
                // Initialize default filters
                const initialFilters = { ...def.defaultFilters };
                this.filters.set(initialFilters);
                if (['compliance-status-report', 'compliance-report', 'cco-compliance-report', 'compliance-circulars-report'].includes(slug)) {
                    this.loading.set(false);
                } else {
                    this.loadReportData(false);
                }
            },
            error: (err) => {
                this.error.set('Failed to load report definition.');
                this.loading.set(false);
            }
        });
    }

    loadReportData(isApplyFilter = false) {
        const slug = this.reportSlug();
        
        // Reset sub-filters if finding data again
        if (['compliance-status-report', 'compliance-report', 'cco-compliance-report', 'compliance-circulars-report'].includes(slug) && !isApplyFilter) {
            const def = this.definition();
            if (def) {
                const currentFilters = this.filters();
                this.filters.set({
                    ...def.defaultFilters,
                    authority_id: currentFilters['authority_id'] || 'all',
                    circular_id: currentFilters['circular_id'] || 'all',
                    task_set_id: currentFilters['task_set_id'] || 'all',
                    startDate: currentFilters['startDate'],
                    endDate: currentFilters['endDate']
                });
            }
        }

        const activeFilters = this.filters();
        this.loading.set(true);
        this.error.set(null);

        this.reportsService.getReportData(slug, activeFilters).subscribe({
            next: (data) => {
                this.rows.set(data);
                this.loading.set(false);
                if (['compliance-status-report', 'compliance-report', 'cco-compliance-report', 'compliance-circulars-report'].includes(slug)) {
                    this.initialDataLoaded.set(true);
                }
            },
            error: (err) => {
                this.error.set('Failed to retrieve report data.');
                this.loading.set(false);
            }
        });
    }

    findReport() {
        this.loadReportData(false);
    }

    applyFilter() {
        this.loadReportData(true);
    }

    showFilter(filter: any): boolean {
        const slug = this.reportSlug();
        if (!['compliance-status-report', 'compliance-report', 'cco-compliance-report', 'compliance-circulars-report'].includes(slug)) {
            return true;
        }
        if (!this.initialDataLoaded()) {
            if (slug === 'compliance-circulars-report') {
                return filter.key === 'authority_id' || filter.key === 'circular_id';
            }
            if (slug === 'compliance-report' || slug === 'cco-compliance-report') {
                return filter.key === 'authority_id' || filter.key === 'circular_id' || filter.key === 'task_set_id';
            }
            return filter.key === 'startDate' || filter.key === 'endDate';
        }
        return true;
    }

    reset() {
        const def = this.definition();
        if (def) {
            this.filters.set({ ...def.defaultFilters });
            const slug = this.reportSlug();
            if (['compliance-status-report', 'compliance-report', 'cco-compliance-report', 'compliance-circulars-report'].includes(slug)) {
                this.initialDataLoaded.set(false);
                this.rows.set([]);
            } else {
                this.loadReportData(false);
            }
        }
    }

  print() {
    const def = this.definition();
    const data = this.rows();
    if (!def || data.length === 0) return;

    const escapeHtml = (val: any) =>
      String(val ?? '-')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const bankName = def.brand?.bankName || 'AHILYANAGAR DISTRICT CENTRAL CO-OPERATIVE BANK.';
    const runDate = this.reportRunDate();
    const isSummary = this.reportSlug() === 'compliance-summary-report';
    const useLandscape = isSummary || def.page === 'A4L' || def.columns.length >= 6;

    const getColumnWeight = (col: ReportColumnDefinition): number => {
      const k = `${col.key} ${col.label}`.toLowerCase();
      if (k.includes('sr_no') || k.includes('sr.') || k === 'sr' || k.includes('serial')) return 4;
      if (k.includes('description') || k.includes('observation') || k.includes('task') || k.includes('remark') || k.includes('comment') || k.includes('compliance')) return 22;
      if (k.includes('title') || k.includes('circular name') || k.includes('name')) return 14;
      if (k.includes('authority') || k.includes('branch') || k.includes('department') || k.includes('dept')) return 10;
      if (k.includes('ref') || k.includes('cycle') || k.includes('period') || k.includes('header')) return 9;
      if (k.includes('date') || k.includes('timeline') || k.includes('due')) return 7.5;
      if (k.includes('priority') || k.includes('status') || k.includes('active') || k.includes('applicable') || k.includes('count')) return 6.5;
      return 9;
    };

    let contentHtml = '';

    if (isSummary) {
      contentHtml = data.map((group: any) => {
        const deptsHtml = (group.departments || []).map((dept: any) => {
          const rowsHtml = (dept.tasks || []).map((task: any) => `
            <tr>
              <td style="text-align:center;">${escapeHtml(task.sr_no)}</td>
              <td style="font-weight:600;">${escapeHtml(task.header)}</td>
              <td>${escapeHtml(task.observations)}</td>
              <td style="white-space:pre-line;">${escapeHtml(task.compliance || '-')}</td>
              <td style="white-space:pre-line;">${escapeHtml(task.reviewer_comment || '-')}</td>
            </tr>
          `).join('');

          return `
            <div style="margin-top:10px;page-break-inside:avoid;break-inside:avoid;">
              <div class="dept-band">
                ${escapeHtml(dept.department_name)} - ( BR. ${escapeHtml(dept.branch_code)} ) | ${escapeHtml(dept.frequency)} | Period: ${escapeHtml(dept.compliance_period)}
              </div>
              <table>
                <colgroup>
                  <col style="width:5%;" />
                  <col style="width:15%;" />
                  <col style="width:28%;" />
                  <col style="width:26%;" />
                  <col style="width:26%;" />
                </colgroup>
                <thead>
                  <tr>
                    <th style="text-align:center;">SR.<br>NO.</th>
                    <th>HEADER</th>
                    <th>OBSERVATIONS</th>
                    <th>COMPLIANCE</th>
                    <th>REVIEWER COMMENT</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          `;
        }).join('');

        return `
          <div style="margin-bottom:14px;">
            <table style="margin-bottom:6px;">
              <thead>
                <tr><th colspan="4" style="text-align:center;font-size:9.5px;">CIRCULAR DETAILS</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td style="width:15%;font-weight:700;background:#f8fafc;">Circular Authority</td>
                  <td style="width:35%;">${escapeHtml(group.circular_authority)}</td>
                  <td style="width:15%;font-weight:700;background:#f8fafc;">Circular Date</td>
                  <td style="width:35%;">${escapeHtml(this.formatDate(group.circular_date))}</td>
                </tr>
                <tr>
                  <td style="font-weight:700;background:#f8fafc;">Circular Name</td>
                  <td colspan="3" style="font-weight:600;">${escapeHtml(group.circular_name)}</td>
                </tr>
                <tr>
                  <td style="font-weight:700;background:#f8fafc;">Circular Description</td>
                  <td colspan="3">${escapeHtml(group.circular_description)}</td>
                </tr>
                <tr>
                  <td style="font-weight:700;background:#f8fafc;">Task Set</td>
                  <td colspan="3"><strong>${escapeHtml(group.task_set_name)}</strong>${group.task_set_description ? ` &mdash; ${escapeHtml(group.task_set_description)}` : ''}</td>
                </tr>
              </tbody>
            </table>
            ${deptsHtml}
          </div>
        `;
      }).join('');
    } else {
      const cols = def.columns || [];
      const weights = cols.map(getColumnWeight);
      const totalWeight = weights.reduce((s, w) => s + w, 0) || 1;
      const colgroupHtml = weights
        .map((w) => `<col style="width:${((w / totalWeight) * 100).toFixed(2)}%;" />`)
        .join('');

      const theadHtml = cols
        .map((col) => {
          const align = col.align === 'center' ? 'center' : col.align === 'right' ? 'right' : 'left';
          return `<th style="text-align:${align};">${escapeHtml(col.label)}</th>`;
        })
        .join('');

      const tbodyHtml = data
        .map((row: any, idx: number) => {
          const cells = cols
            .map((col) => {
              const align = col.align === 'center' ? 'center' : col.align === 'right' ? 'right' : 'left';
              let value = row[col.key];
              if (col.key === 'sr_no' && (value === undefined || value === null || value === '')) {
                value = idx + 1;
              } else if (col.type === 'date') {
                value = this.formatDate(value);
              }
              const boldStyle = col.type === 'status' ? 'font-weight:700;' : '';
              return `<td style="text-align:${align};${boldStyle}">${escapeHtml(value ?? '-')}</td>`;
            })
            .join('');
          return `<tr>${cells}</tr>`;
        })
        .join('');

      contentHtml = `
        <table>
          <colgroup>${colgroupHtml}</colgroup>
          <thead><tr>${theadHtml}</tr></thead>
          <tbody>${tbodyHtml}</tbody>
        </table>
      `;
    }

    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(def.title)}</title>
          <style>
            @page { size: A4 ${useLandscape ? 'landscape' : 'portrait'}; margin: 10mm; }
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
            .page-wrap { padding: 6px; }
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
            .dept-band {
              background-color: #f1f5f9 !important;
              border: 1px solid #cbd8e5;
              border-bottom: none;
              padding: 5px 8px;
              font-weight: 800;
              font-size: 8.5px;
              text-transform: uppercase;
              text-align: center;
              color: #09233d;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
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
                <div><strong>Report Date:</strong> ${escapeHtml(runDate)}</div>
                <div><strong>Bank:</strong> ${escapeHtml(bankName)}</div>
              </div>
            </div>
            <div class="report-meta">
              <div><strong>Report:</strong> ${escapeHtml(def.title)}</div>
              <div><strong>Report Run Date:</strong> ${escapeHtml(runDate)}</div>
            </div>
            ${contentHtml}
          </div>
        </body>
      </html>`;

    const win = window.open('', '_blank', 'width=1200,height=820');
    if (!win) {
      this.error.set('Please allow popups in your browser to print this report.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  }

    exportExcel() {
        const def = this.definition();
        const data = this.rows();
        if (!def || data.length === 0) return;

        if (this.reportSlug() === 'compliance-summary-report') {
            const flatRows: any[] = [];
            for (const group of data) {
                for (const dept of group.departments || []) {
                    for (const task of dept.tasks || []) {
                        flatRows.push({
                            circular_authority: group.circular_authority,
                            circular_name: group.circular_name,
                            task_set_name: group.task_set_name,
                            department_name: `${dept.department_name} (BR. ${dept.branch_code})`,
                            sr_no: task.sr_no,
                            header: task.header,
                            observations: task.observations,
                            compliance: task.compliance,
                            reviewer_comment: task.reviewer_comment
                        });
                    }
                }
            }

            this.exportService.exportToExcel(
                flatRows,
                [
                    { field: 'circular_authority', header: 'Authority' },
                    { field: 'circular_name', header: 'Circular Name' },
                    { field: 'task_set_name', header: 'Task Set' },
                    { field: 'department_name', header: 'Department' },
                    { field: 'sr_no', header: 'Sr. No.' },
                    { field: 'header', header: 'Header' },
                    { field: 'observations', header: 'Observations' },
                    { field: 'compliance', header: 'Compliance' },
                    { field: 'reviewer_comment', header: 'Reviewer Comment' }
                ],
                def.fileName || 'compliance-summary-report',
                [
                    def.title,
                    `Report Run Date: ${this.reportRunDate()}`
                ]
            );
            return;
        }

        const exportCols = def.columns
            .filter(col => col.key !== 'sr_no')
            .map(col => ({
                field: col.key,
                header: col.label
            }));

        const dataToExport = data.map((row, index) => {
            const item: Record<string, any> = { sr_no: index + 1 };
            def.columns.forEach(col => {
                item[col.key] = row[col.key];
            });
            return item;
        });

        this.exportService.exportToExcel(
            dataToExport,
            exportCols,
            def.fileName || 'report',
            [
                def.title,
                `Report Run Date: ${this.reportRunDate()}`
            ]
        );
    }

    goBack() {
        this.router.navigate(['/reports']);
    }

    statusSeverity(row: any, column: ReportColumnDefinition): 'success' | 'warn' | 'danger' | 'info' | 'secondary' {
        const val = String(row[column.key] || '').toLowerCase().trim();
        if (val === 'yes' || val === 'active' || val === 'complied' || val === 'approved') {
            return 'success';
        }
        if (val === 'no' || val === 'withdrawn' || val === 'rejected' || val === 'needs redo') {
            return 'danger';
        }
        if (val === 'pending' || val === 'review pending') {
            return 'warn';
        }
        return 'secondary';
    }

    formatDate(val: any): string {
        if (!val || val === 'N/A' || val === '-') return val || '-';
        try {
            return this.dateTimeService.formatDateDisplay(val);
        } catch {
            return String(val);
        }
    }
}

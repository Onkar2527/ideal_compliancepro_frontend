import { Component, OnInit, signal, computed, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import * as XLSX from 'xlsx-js-style';
import { ComplianceApiService } from '../../core/services/api/compliance-api.service';
import { AuthService } from '../../core/services/auth/auth.service';
import { TableComponent, TableColumn, TableAction } from '../../shared/components/table/table.component';
import { PageComponent } from '../../shared/components/page/page.component';
import { DialogModule } from 'primeng/dialog';
import { DrawerModule } from 'primeng/drawer';
import { ButtonModule } from 'primeng/button';
import { MultiSelectModule } from 'primeng/multiselect';
import { PickListModule } from 'primeng/picklist';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { FieldsetModule } from 'primeng/fieldset';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { TableModule } from 'primeng/table';
import { SelectButtonModule } from 'primeng/selectbutton';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { FileUploadModule } from 'primeng/fileupload';

import { TextFieldComponent } from '../../shared/components/form/text-field/text-field.component';
import { TextareaFieldComponent } from '../../shared/components/form/textarea-field/textarea-field.component';
import { SelectFieldComponent } from '../../shared/components/form/select-field/select-field.component';
import { DateFieldComponent } from '../../shared/components/form/date-field/date-field.component';

@Component({
  selector: 'app-task-sets',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableComponent,
    DialogModule,
    DrawerModule,
    ButtonModule,
    MultiSelectModule,
    PickListModule,
    DateFieldComponent,
    TextFieldComponent,
    TextareaFieldComponent,
    SelectFieldComponent,
    ToastModule,
    ConfirmDialogModule,
    FieldsetModule,
    SelectModule,
    TagModule,
    TableModule,
    SelectButtonModule,
    InputTextModule,
    TooltipModule,
    IconFieldModule,
    InputIconModule,
    FileUploadModule,
  ],
  templateUrl: './task-sets.html',
  styles: [`
    ::ng-deep .circular-dropdown-panel {
      max-width: 560px !important;
      min-width: 380px !important;
    }
    ::ng-deep .circular-dropdown-panel .p-select-option,
    ::ng-deep .circular-dropdown-panel .p-dropdown-item {
      white-space: nowrap !important;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
      max-width: 540px !important;
      line-height: 1.4 !important;
      font-size: 0.825rem !important;
      display: block !important;
    }

    ::ng-deep .header-dropdown-panel {
      max-width: 320px !important;
      min-width: 180px !important;
      width: auto !important;
    }
    ::ng-deep .header-dropdown-panel .p-select-option,
    ::ng-deep .header-dropdown-panel .p-dropdown-item {
      font-size: 0.8rem !important;
      padding: 0.45rem 0.75rem !important;
      white-space: nowrap !important;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
      max-width: 300px !important;
    }

    ::ng-deep .subdept-dropdown-panel {
      max-width: 260px !important;
      min-width: 170px !important;
      width: auto !important;
    }
    ::ng-deep .subdept-dropdown-panel .p-select-option,
    ::ng-deep .subdept-dropdown-panel .p-dropdown-item {
      font-size: 0.78rem !important;
      padding: 0.35rem 0.65rem !important;
      white-space: nowrap !important;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
      max-width: 250px !important;
    }

    ::ng-deep .p-select-overlay {
      max-width: 480px !important;
      border-radius: 8px !important;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08) !important;
    }

    /* ── Drawer Modern Layout & Scrollbar ── */
    ::ng-deep .p-drawer {
      box-shadow: -8px 0 32px rgba(15, 23, 42, 0.12) !important;
    }
    ::ng-deep .p-drawer .p-drawer-header {
      padding: 1.1rem 1.5rem !important;
    }
    ::ng-deep .p-drawer .p-drawer-content {
      padding: 1.25rem 1.5rem !important;
      overflow-y: auto !important;
    }
    ::ng-deep .p-drawer .p-drawer-footer {
      padding: 0.9rem 1.5rem !important;
      box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.04) !important;
    }

    .drawer-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
    }
    .drawer-title-wrap {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .drawer-title-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.75rem;
      height: 2.75rem;
      border-radius: 10px;
      color: var(--primary-600, #2563eb);
      background: var(--primary-50, #eff6ff);
      border: 1px solid var(--primary-200, #bfdbfe);
      box-shadow: 0 2px 6px rgba(37, 99, 235, 0.08);
      flex: 0 0 auto;
      font-size: 1.15rem;
    }
    .drawer-content-shell {
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
      padding-bottom: 1rem;
    }
    .drawer-section {
      background: var(--surface-card, #ffffff);
      border: 1px solid var(--surface-border, #e2e8f0);
      border-radius: 12px;
      padding: 1.2rem 1.25rem 0.6rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
    }
    .section-heading {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1.1rem;
    }
    .section-kicker {
      color: var(--text-color, #334155);
      font-size: 0.8rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .section-line {
      flex: 1;
      height: 1px;
      background: var(--surface-border, #e2e8f0);
    }
    .drawer-form-grid {
      row-gap: 0.65rem;
    }
    .drawer-form-grid .field {
      margin-bottom: 0.85rem;
    }
    .drawer-footer-row {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 0.75rem;
      width: 100%;
    }
    .drawer-footer-row button {
      min-width: 9.5rem;
    }

    /* ── Unified Single-Table Task Mapper ── */
    .unified-row-added {
      background: #f0fdf4 !important;
    }
    .unified-row-added:hover {
      background: #dcfce7 !important;
    }
    :root[class*='app-dark'] .unified-row-added,
    .app-dark .unified-row-added {
      background: rgba(6, 78, 59, 0.25) !important;
    }
    .status-toggle-added {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.3rem;
      padding: 0.3rem 0.65rem;
      border-radius: 9999px;
      border: 1.5px solid #10b981;
      background: #ecfdf5;
      color: #047857;
      font-size: 0.74rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
      white-space: nowrap;
    }
    .status-toggle-added:hover {
      background: #fef2f2;
      border-color: #ef4444;
      color: #dc2626;
    }
    .status-toggle-add {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.3rem;
      padding: 0.3rem 0.75rem;
      border-radius: 9999px;
      border: 1.5px solid #2563eb;
      background: #2563eb;
      color: #ffffff;
      font-size: 0.74rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
      white-space: nowrap;
    }
    .status-toggle-add:hover {
      background: #1d4ed8;
      border-color: #1d4ed8;
    }
    /* ── Full-Width Step-Based Task Mapper ── */
    .task-mapper-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      flex-wrap: wrap;
      margin-bottom: 0.75rem;
    }
    .task-mapper-tabs {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.3rem;
      border-radius: 10px;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      flex-wrap: wrap;
    }
    .task-mapper-tab {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.48rem 0.95rem;
      border-radius: 8px;
      border: 1px solid transparent;
      background: transparent;
      color: #475569;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .task-mapper-tab:hover {
      color: #0f172a;
      background: rgba(255, 255, 255, 0.7);
    }
    .task-mapper-tab.active {
      background: #ffffff;
      color: #0f172a;
      border-color: #cbd5e1;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
    }
    .task-mapper-tab.active.tab-selected {
      border-color: #86efac;
      color: #065f46;
      background: #ffffff;
    }
    .tab-step-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.35rem;
      height: 1.35rem;
      border-radius: 9999px;
      font-size: 0.72rem;
      font-weight: 700;
      background: #e2e8f0;
      color: #334155;
    }
    .task-mapper-tab.active .tab-step-num {
      background: #2563eb;
      color: #ffffff;
    }
    .task-mapper-tab.active.tab-selected .tab-step-num {
      background: #059669;
      color: #ffffff;
    }
    .tab-count-pill {
      padding: 0.12rem 0.5rem;
      border-radius: 9999px;
      font-size: 0.72rem;
      font-weight: 700;
      background: #e2e8f0;
      color: #334155;
    }
    .task-mapper-tab.active .tab-count-pill {
      background: #dbeafe;
      color: #1d4ed8;
    }
    .task-mapper-tab.active.tab-selected .tab-count-pill {
      background: #dcfce7;
      color: #047857;
    }
    .task-mapper-helper {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.55rem 0.85rem;
      margin-bottom: 0.75rem;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      color: #475569;
      font-size: 0.78rem;
    }
    .bulk-action-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      flex-wrap: wrap;
      padding: 0.55rem 0.9rem;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    .bulk-action-strip.is-checked {
      background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
      border-bottom: 1.5px solid #93c5fd !important;
      border-left: 3px solid #2563eb !important;
    }
    :root[class*='app-dark'] .task-mapper-tabs,
    .app-dark .task-mapper-tabs {
      background: #0f172a;
      border-color: #334155;
    }
    :root[class*='app-dark'] .task-mapper-tab.active,
    .app-dark .task-mapper-tab.active {
      background: #1e293b;
      color: #f8fafc;
      border-color: #475569;
    }
    :root[class*='app-dark'] .task-mapper-helper,
    .app-dark .task-mapper-helper,
    :root[class*='app-dark'] .bulk-action-strip,
    .app-dark .bulk-action-strip {
      background: #0f172a;
      border-color: #334155;
      color: #cbd5e1;
    }
    .dual-transfer-grid {
      display: grid;
      grid-template-columns: minmax(320px, 0.72fr) minmax(500px, 1.28fr);
      gap: 1.25rem;
      width: 100%;
      align-items: start;
    }
    @media (max-width: 1200px) {
      .dual-transfer-grid {
        grid-template-columns: 1fr;
      }
    }
    .dual-panel {
      display: flex;
      flex-direction: column;
      min-width: 0;
      border: 1px solid var(--surface-border, #e2e8f0);
      border-radius: 10px;
      overflow: hidden;
      background: var(--surface-card, #ffffff);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
    }
    .dual-panel-header-available {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      padding: 0.65rem 0.85rem;
      background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
      border-bottom: 1px solid #e2e8f0;
      flex-wrap: wrap;
    }
    .dual-panel-header-selected {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      padding: 0.65rem 0.85rem;
      background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
      border-bottom: 1px solid #bbf7d0;
      flex-wrap: wrap;
    }
    .due-preset-btn {
      border: 1.5px solid #10b981;
      border-radius: 9999px;
      padding: 0.22rem 0.6rem;
      font-size: 0.72rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease-in-out;
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      line-height: 1.2;
      background: #ffffff;
      color: #065f46;
      box-shadow: 0 1px 2px rgba(0,0,0,0.04);
    }
    .due-preset-btn:hover {
      background: #047857 !important;
      color: #ffffff !important;
      border-color: #047857 !important;
      transform: translateY(-1px);
    }
    .chip-subtle {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      font-size: 0.68rem;
      font-weight: 600;
      padding: 0.12rem 0.45rem;
      border-radius: 4px;
      line-height: 1.3;
      white-space: nowrap;
    }

    /* Full-width responsive table layout inside task mapper */
    ::ng-deep .dual-panel .p-datatable-table {
      table-layout: auto !important;
      width: 100% !important;
    }
    ::ng-deep .dual-panel .p-datatable-thead > tr > th {
      background: #f8fafc !important;
      color: #475569 !important;
      font-size: 0.7rem !important;
      font-weight: 700 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.04em !important;
      border-bottom: 1px solid #e2e8f0 !important;
    }
    ::ng-deep .dual-panel .p-datatable-tbody > tr {
      transition: background-color 0.15s ease;
    }
    ::ng-deep .dual-panel .p-datatable-tbody > tr:hover {
      background: #f8fafc !important;
    }
    ::ng-deep .dual-panel .p-datatable-tbody > tr > td {
      border-bottom: 1px solid #f1f5f9 !important;
      overflow: hidden;
      vertical-align: middle;
    }

    /* ── Checkbox & Group Selection Styles ── */
    .task-row-checkbox {
      width: 1.05rem;
      height: 1.05rem;
      accent-color: #2563eb;
      border-radius: 4px;
      cursor: pointer;
      vertical-align: middle;
    }
    ::ng-deep .dual-panel .p-datatable-tbody > tr.row-checked {
      background: #eff6ff !important;
    }
    ::ng-deep .dual-panel .p-datatable-tbody > tr.row-checked:hover {
      background: #dbeafe !important;
    }
    :root[class*='app-dark'] ::ng-deep .dual-panel .p-datatable-tbody > tr.row-checked,
    .app-dark ::ng-deep .dual-panel .p-datatable-tbody > tr.row-checked {
      background: rgba(30, 58, 138, 0.3) !important;
    }
    .group-action-bar {
      background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
      border-bottom: 1.5px solid #93c5fd !important;
      border-left: 3px solid #2563eb !important;
      min-height: 2.75rem;
    }
    :root[class*='app-dark'] .group-action-bar,
    .app-dark .group-action-bar {
      background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%) !important;
      border-bottom: 1.5px solid #2563eb !important;
      border-left: 3px solid #60a5fa !important;
    }
    .group-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.22rem 0.65rem;
      border-radius: 9999px;
      background: #2563eb;
      color: #ffffff;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      box-shadow: 0 1px 3px rgba(37, 99, 235, 0.25);
      white-space: nowrap;
    }
    .due-custom-date-input {
      height: 1.7rem;
      font-size: 0.72rem;
      padding: 0 0.35rem;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      color: #334155;
      background: #ffffff;
      max-width: 125px;
    }
    :root[class*='app-dark'] .due-custom-date-input,
    .app-dark .due-custom-date-input {
      background: #1e293b;
      border-color: #475569;
      color: #e2e8f0;
    }
    ::ng-deep .task-set-form-drawer.p-drawer-full {
      width: 100vw !important;
      max-width: 100vw !important;
      height: 100vh !important;
      border-radius: 0 !important;
    }
    ::ng-deep .task-set-form-drawer .p-drawer-content {
      padding: 1.25rem 1.75rem 4.5rem 1.75rem !important;
      overflow-y: auto !important;
    }

    /* ── Bulk Upload Dialog ── */
    ::ng-deep .bulk-upload-dialog .p-dialog-content { padding: 1.25rem 1.5rem; }
    .bulk-upload-content { display: flex; flex-direction: column; gap: 1rem; }
    .bulk-dialog-icon {
      display: inline-flex; align-items: center; justify-content: center;
      width: 2.8rem; height: 2.8rem; border-radius: 10px;
      background: var(--green-50, #f0fdf4); border: 1.5px solid var(--green-200, #bbf7d0);
      color: var(--green-600, #16a34a); font-size: 1.25rem;
    }
    .bulk-drop-zone {
      border: 2px dashed var(--surface-border);
      border-radius: 12px;
      padding: 2.5rem 1.5rem;
      text-align: center;
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s;
      background: var(--surface-ground);
      display: flex; flex-direction: column; align-items: center; gap: 0.5rem;
    }
    .bulk-drop-zone:hover, .bulk-drop-zone.dragging {
      border-color: var(--primary-color);
      background: var(--primary-50, #f0f9ff);
    }
    .bulk-drop-zone.dragging { border-style: solid; }
    .drop-icon { font-size: 2.5rem; color: var(--primary-color); margin-bottom: 0.25rem; }
    .drop-title { font-size: 1rem; font-weight: 600; color: var(--text-color); }
    .drop-subtitle { font-size: 0.875rem; color: var(--text-color-secondary); }
    .drop-formats { font-size: 0.75rem; color: var(--text-color-secondary); margin-top: 0.25rem; }
    .bulk-actions-row { display: flex; align-items: center; gap: 1rem; padding: 0.5rem 0; }
    .bulk-preview { display: flex; flex-direction: column; gap: 0.75rem; }
    .preview-header {
      display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
      gap: 0.5rem; padding: 0.75rem 1rem;
      background: var(--green-50, #f0fdf4); border: 1px solid var(--green-200, #bbf7d0);
      border-radius: 8px;
    }
    .preview-table-wrap { border: 1px solid var(--surface-border); border-radius: 8px; overflow: hidden; }
    tr.preview-set-start td { border-top: 2px solid var(--primary-200, #bfdbfe) !important; }
    .badge-branch { background: #dbeafe; color: #1d4ed8; border-radius: 4px; padding: 2px 8px; font-size: 0.75rem; font-weight: 600; }
    .badge-dept { background: #fae8ff; color: #7e22ce; border-radius: 4px; padding: 2px 8px; font-size: 0.75rem; font-weight: 600; }

    /* ── Circular Recommendation Panel Styles ── */
    .circular-rec-card {
      background: linear-gradient(135deg, #f0fdf4 0%, #eff6ff 100%);
      border: 1.5px solid #86efac;
      border-radius: 12px;
      padding: 0.95rem 1.15rem;
      box-shadow: 0 4px 14px rgba(16, 185, 129, 0.09);
      margin-top: 0.5rem;
      margin-bottom: 0.75rem;
      transition: all 0.2s ease-in-out;
    }
    .rec-card-header {
      border-bottom: 1px dashed #cbd5e1;
      padding-bottom: 0.65rem;
      margin-bottom: 0.65rem;
    }
    .rec-sparkle-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.725rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 0.28rem 0.65rem;
      border-radius: 9999px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      color: #ffffff;
      box-shadow: 0 2px 6px rgba(16, 185, 129, 0.25);
    }
    .rec-header-title {
      font-size: 0.875rem;
      font-weight: 600;
      color: #0f172a;
      max-width: 560px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .rec-task-count-pill {
      font-size: 0.75rem;
      font-weight: 700;
      padding: 0.22rem 0.6rem;
      background: #e0f2fe;
      color: #0369a1;
      border: 1px solid #bae6fd;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }
    .rec-apply-btn {
      font-size: 0.75rem !important;
      padding: 0.3rem 0.75rem !important;
      font-weight: 600 !important;
    }
    .rec-data-box {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 0.7rem 0.85rem;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: center;
      box-shadow: 0 1px 2px rgba(0,0,0,0.02);
    }
    .rec-box-label {
      font-size: 0.725rem;
      font-weight: 700;
      color: #475569;
      display: flex;
      align-items: center;
      gap: 0.35rem;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .rec-pill {
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.2rem 0.55rem;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      line-height: 1.3;
    }
    .rec-pill-dept {
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
    }
    .rec-pill-freq {
      background: #fff7ed;
      color: #c2410c;
      border: 1px solid #fed7aa;
    }
    .rec-pill-critical {
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
      font-size: 0.7rem;
    }
    .rec-pill-high {
      background: #fffbeb;
      color: #b45309;
      border: 1px solid #fde68a;
      font-size: 0.7rem;
    }
    .rec-pill-medium {
      background: #f0fdf4;
      color: #15803d;
      border: 1px solid #bbf7d0;
      font-size: 0.7rem;
    }
    .rec-pill-subject {
      background: #f3e8ff;
      color: #7e22ce;
      border: 1px solid #e9d5ff;
      font-size: 0.7rem;
    }

    /* ── Create Task Mode Choice Modal ── */
    .task-create-choice-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.25rem;
      margin: 1rem 0 0.5rem;
    }
    @media (max-width: 640px) {
      .task-create-choice-grid {
        grid-template-columns: 1fr;
      }
    }
    .task-choice-card {
      border: 2px solid #e2e8f0;
      border-radius: 12px;
      padding: 1.5rem 1.25rem;
      background: #ffffff;
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      position: relative;
    }
    .task-choice-card:hover {
      border-color: #3b82f6;
      background: #f8faff;
      transform: translateY(-2px);
      box-shadow: 0 10px 25px -5px rgba(59, 130, 246, 0.15);
    }
    .task-choice-icon-wrap {
      width: 3.5rem;
      height: 3.5rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      margin-bottom: 1rem;
    }
    .task-choice-card.single .task-choice-icon-wrap {
      background: #eff6ff;
      color: #2563eb;
      border: 1px solid #bfdbfe;
    }
    .task-choice-card.bulk .task-choice-icon-wrap {
      background: #f0fdf4;
      color: #16a34a;
      border: 1px solid #bbf7d0;
    }

    /* ── Enhanced Bulk Task Import Modal UI ── */
    ::ng-deep .bulk-import-dialog .p-dialog-header {
      padding: 1.15rem 1.6rem !important;
      background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%) !important;
      border-bottom: 1px solid #e2e8f0 !important;
    }
    ::ng-deep .bulk-import-dialog .p-dialog-content {
      padding: 1.25rem 1.6rem !important;
      background: #fbfcfd !important;
    }
    ::ng-deep .bulk-import-dialog .p-dialog-footer {
      padding: 0.95rem 1.6rem !important;
      background: #ffffff !important;
      border-top: 1px solid #e2e8f0 !important;
      box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.03) !important;
    }

    .bulk-modal-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding-right: 1.5rem;
    }
    .bulk-modal-title-wrap {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .bulk-modal-header-icon {
      width: 2.65rem;
      height: 2.65rem;
      border-radius: 12px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      color: #ffffff;
      font-size: 1.25rem;
      box-shadow: 0 4px 12px rgba(16, 185, 129, 0.22);
      flex: 0 0 auto;
    }
    .bulk-template-card {
      background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 45%, #eff6ff 100%);
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      padding: 0.4rem 0.85rem;
      box-shadow: 0 1px 3px rgba(16, 185, 129, 0.05);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.6rem;
    }
    .bulk-template-icon-wrap {
      width: 1.85rem;
      height: 1.85rem;
      border-radius: 6px;
      background: #dcfce7;
      color: #15803d;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.95rem;
      flex-shrink: 0;
      border: 1px solid #bbf7d0;
    }
    .btn-download-template {
      background: #ffffff !important;
      color: #047857 !important;
      border: 1.2px solid #10b981 !important;
      border-radius: 6px !important;
      font-weight: 600 !important;
      font-size: 0.725rem !important;
      padding: 0.25rem 0.65rem !important;
      height: 1.85rem !important;
      box-shadow: 0 1px 2px rgba(16, 185, 129, 0.08) !important;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
      cursor: pointer;
      display: inline-flex !important;
      align-items: center !important;
    }
    .btn-download-template:hover {
      background: #10b981 !important;
      color: #ffffff !important;
      transform: translateY(-1px) !important;
      box-shadow: 0 4px 12px rgba(16, 185, 129, 0.28) !important;
    }
    .bulk-active-file-card {
      background: linear-gradient(90deg, #ecfdf5 0%, #f0fdf4 100%);
      border: 1.5px solid #86efac;
      border-radius: 12px;
      padding: 0.8rem 1.15rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
      box-shadow: 0 2px 6px rgba(16, 185, 129, 0.05);
    }
    .bulk-toolbar-panel {
      background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 0.75rem 1.15rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }
    .toolbar-label {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.775rem;
      font-weight: 700;
      color: #334155;
    }
    .due-preset-chip {
      background: #ffffff;
      border: 1.5px solid #cbd5e1;
      border-radius: 7px;
      font-size: 0.725rem;
      font-weight: 700;
      color: #334155;
      padding: 0.32rem 0.65rem;
      cursor: pointer;
      transition: all 0.15s ease-in-out;
      box-shadow: 0 1px 2px rgba(0,0,0,0.03);
    }
    .due-preset-chip:hover {
      background: #eff6ff;
      border-color: #3b82f6;
      color: #1d4ed8;
      transform: translateY(-1px);
    }
    .bulk-grid-container {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      overflow: hidden;
      background: #ffffff;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.03);
    }
    .bulk-grid-table th {
      background: #f8fafc !important;
      color: #475569 !important;
      font-size: 0.725rem !important;
      font-weight: 700 !important;
      letter-spacing: 0.05em !important;
      text-transform: uppercase !important;
      border-bottom: 2px solid #e2e8f0 !important;
      padding: 0.65rem 0.65rem !important;
    }
    .bulk-grid-table td {
      padding: 0.45rem 0.65rem !important;
      border-bottom: 1px solid #f1f5f9 !important;
      vertical-align: middle !important;
    }
    .bulk-grid-table tr:hover td {
      background: #f8faff !important;
    }
    .bulk-row-idx {
      width: 1.65rem;
      height: 1.65rem;
      border-radius: 50%;
      background: #f1f5f9;
      color: #64748b;
      font-weight: 700;
      font-size: 0.725rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .bulk-cell-input {
      width: 100%;
      height: 2.2rem;
      border: 1.5px solid #cbd5e1 !important;
      border-radius: 8px !important;
      padding: 0.35rem 0.65rem !important;
      font-size: 0.8rem !important;
      font-weight: 500 !important;
      color: #1e293b !important;
      background: #ffffff !important;
      transition: all 0.2s ease !important;
    }
    .bulk-cell-input:focus {
      border-color: #3b82f6 !important;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15) !important;
      outline: none !important;
    }
    .bulk-cell-date {
      width: 100%;
      height: 2.2rem;
      border: 1.5px solid #cbd5e1 !important;
      border-radius: 8px !important;
      padding: 0.35rem 0.55rem !important;
      font-size: 0.8rem !important;
      font-weight: 500 !important;
      color: #1e293b !important;
      background: #ffffff !important;
      font-family: inherit !important;
      transition: all 0.2s ease !important;
    }
    .bulk-cell-date:focus {
      border-color: #3b82f6 !important;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15) !important;
      outline: none !important;
    }
    .bulk-trash-btn {
      width: 2rem;
      height: 2rem;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #94a3b8;
      background: transparent;
      border: none;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .bulk-trash-btn:hover {
      background: #fef2f2;
      color: #ef4444;
      transform: scale(1.08);
    }
    .btn-submit-bulk {
      background: linear-gradient(135deg, #059669 0%, #047857 100%) !important;
      border: none !important;
      color: #ffffff !important;
      font-weight: 700 !important;
      border-radius: 9px !important;
      padding: 0.6rem 1.4rem !important;
      box-shadow: 0 4px 14px rgba(5, 150, 105, 0.3) !important;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
    }
    .btn-submit-bulk:hover:not(:disabled) {
      box-shadow: 0 6px 18px rgba(5, 150, 105, 0.45) !important;
      transform: translateY(-1px) !important;
    }

    .search-sub-bar-available {
      background: #f8fafc;
      border-color: #e2e8f0;
    }
    .search-sub-bar-selected {
      background: #f0fdf4;
      border-color: #bbf7d0;
    }
    .available-count-badge {
      background: #e2e8f0;
      color: #334155;
    }
    .selected-count-badge {
      background: #bbf7d0;
      color: #166534;
    }
    .due-preset-btn.preset-active {
      background: #047857 !important;
      color: #ffffff !important;
    }
    .due-custom-date-input {
      border: 1.5px solid #10b981;
      border-radius: 6px;
      padding: 0.15rem 0.35rem;
      font-size: 0.72rem;
      font-weight: 600;
      color: #065f46;
      background: #ffffff;
      height: 1.65rem;
      outline: none;
      transition: all 0.15s ease-in-out;
    }
    .due-custom-date-input:focus {
      border-color: #047857;
      box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.2);
    }
    ::ng-deep .bulk-assign-select.p-select {
      background: #ffffff !important;
      border: 1.5px solid #86efac !important;
      border-radius: 6px !important;
      box-shadow: 0 1px 2px rgba(16, 185, 129, 0.08) !important;
      transition: all 0.15s ease-in-out !important;
    }
    ::ng-deep .bulk-assign-select.p-select:hover {
      border-color: #10b981 !important;
      box-shadow: 0 2px 4px rgba(16, 185, 129, 0.15) !important;
    }
    ::ng-deep .bulk-assign-select .p-select-label {
      padding: 0.25rem 0.5rem !important;
      font-size: 0.75rem !important;
      font-weight: 600 !important;
      color: #0f172a !important;
    }

    .selected-tasks-count-pill {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }
    .task-desc-cell {
      color: #1e293b;
    }
    .task-tag-header {
      background: #f1f5f9;
      color: #334155;
      border: 1px solid #e2e8f0;
    }
    .task-tag-authority {
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
    }
  `]
})
export class TaskSetsComponent implements OnInit {
  currentCircular = signal<any | null>(null);

  // ── Bulk Upload Modal ──────────────────────────────────────────────────────
  showBulkUploadDialog = false;
  bulkPreviewRows = signal<any[]>([]);
  bulkSelectedFile = signal<File | null>(null);
  bulkSelectedFileName = signal<string>('');
  isDraggingOver = signal<boolean>(false);

  bulkPreviewSetCount = computed(() => {
    const seen = new Set<string>();
    for (const r of this.bulkPreviewRows()) {
      if (r.set_name) seen.add(String(r.set_name));
    }
    return seen.size;
  });

  openBulkUploadModal() {
    this.clearBulkFile();
    this.showBulkUploadDialog = true;
  }

  closeBulkUploadModal() {
    this.showBulkUploadDialog = false;
    this.clearBulkFile();
  }

  clearBulkFile() {
    this.bulkPreviewRows.set([]);
    this.bulkSelectedFile.set(null);
    this.bulkSelectedFileName.set('');
    this.isDraggingOver.set(false);
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(false);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.parseBulkFile(file);
  }

  onBulkFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.parseBulkFile(file);
    input.value = '';
  }

  parseBulkFile(file: File) {
    this.bulkSelectedFile.set(file);
    this.bulkSelectedFileName.set(file.name);
    const reader = new FileReader();
    reader.onload = (e: any) => {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { raw: false }) as any[];
      this.bulkPreviewRows.set(rows);
    };
    reader.readAsArrayBuffer(file);
  }

  downloadTemplate() {
    const templateRows = [
      {
        set_name: 'Example Set 1',
        task_name: 'Task A',
        task_header: 'Cash Management',
        department_branch_name: 'Main Branch',
        for_branch_or_department: 'branch',
        authority: 'RBI',
        priority: 'HIGH',
        frequency: 'DAILY',
        start_date: '01-09-2026',
        end_date: '31-12-2026',
        due: '17:00',
        reporting: '18:00',
      },
      {
        set_name: 'Example Set 1',
        task_name: 'Task B',
        task_header: 'Reporting',
        department_branch_name: 'HO Finance',
        for_branch_or_department: 'department',
        authority: 'RBI',
        priority: 'MEDIUM',
        frequency: 'DAILY',
        start_date: '01-09-2026',
        end_date: '31-12-2026',
        due: '17:00',
        reporting: '18:00',
      },
      {
        set_name: 'Example Set 2',
        task_name: 'KYC Review',
        task_header: 'KYC Ops',
        department_branch_name: 'Compliance Dept',
        for_branch_or_department: 'department',
        authority: 'NABARD',
        priority: 'CRITICAL',
        frequency: 'WEEKLY',
        start_date: '01-09-2026',
        end_date: '31-12-2026',
        due: 'fri',
        reporting: 'sat',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(templateRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TaskSets');
    XLSX.writeFile(wb, 'bulk_upload_template.xlsx');
  }

  submitBulkUpload() {
    const file = this.bulkSelectedFile();
    if (!file) return;
    
    this.saving.set(true);
    const user = this.auth.currentUser();
    const storedUser = JSON.parse(sessionStorage.getItem('user') || '{}');
    const userId = user?.id ?? storedUser?.id ?? storedUser?.user_id ?? storedUser?.userId;
    const userName = user?.name || user?.full_name || user?.fullName || user?.username || storedUser?.name || storedUser?.full_name || storedUser?.username;
    const userRole = user?.role || user?.designation || storedUser?.role || storedUser?.designation;

    const formData = new FormData();
    formData.append('file', file);
    if (userId) {
      formData.append('created_by', String(userId));
      formData.append('created_by_id', String(userId));
      formData.append('created_by_user_id', String(userId));
      formData.append('user_id', String(userId));
    }
    if (userRole) {
      formData.append('created_by_role', userRole);
      formData.append('creator_role', userRole);
    }
    if (userName) {
      formData.append('created_by_name', userName);
      formData.append('creator_name', userName);
      formData.append('created_by_username', userName);
    }
    
    this.api.bulkUploadTaskSets(formData).subscribe({
      next: (res: any) => {
        this.saving.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Bulk Upload Successful',
          detail: `${res.created} internal task set(s) created.`,
          life: 4000
        });
        this.loadData(true);
        this.showBulkUploadDialog = false;
        this.clearBulkFile();
      },
      error: (err: any) => {
        this.saving.set(false);
        console.error(err);
        this.messageService.add({ severity: 'error', summary: 'Upload Error', detail: 'Failed to process bulk upload.' });
      }
    });
  }


  getFileUrl(url: string | null | undefined): string {
    return this.api.getFileUrl(url);
  }

  prioritySeverity(priority: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (priority?.toLowerCase()) {
      case 'critical': return 'danger';
      case 'high': return 'warn';
      case 'medium': return 'info';
      case 'low': return 'success';
      default: return 'secondary';
    }
  }

  taskSets = signal<any[]>([]);
  loading = signal<boolean>(true);
  loadingRowIds = signal<Set<string>>(new Set());
  generatedTaskSetIds = new Set<number>();
  saving = signal<boolean>(false);

  tableColumns: TableColumn[] = [
    { field: 'type', header: 'Type', type: 'badge', width: '100px' },
    { field: 'circular_title', header: 'Circular / Authority', type: 'text', width: '20%' },
    { field: 'name', header: 'Task Set Name', type: 'text', width: '18%' },
    { field: 'branch_names', header: 'Dept/Branch', type: 'text', width: '16%' },
    { field: 'created_by_username', header: 'Created By', type: 'text', width: '120px' },
    { field: 'default_due_date', header: 'Due Date', type: 'date', width: '110px' },
    { field: 'start_date', header: 'Start Date', type: 'date', width: '110px' },
    { field: 'frequency', header: 'Frequency', type: 'text', width: '110px' },
    { field: 'created_at', header: 'Created', type: 'date', width: '110px' }
  ];

  tableActions: TableAction[] = [
    {
      label: 'Edit',
      icon: 'pi pi-pencil',
      command: (row) => this.openFormDrawer(row)
    },
    // {
    //   name: 'generate',
    //   label: 'Auto-Generate Assignments',
    //   icon: 'pi pi-cog',
    //   command: (row) => this.triggerAssignmentGeneration(row),
    //   styleClass: 'p-button-success'
    // },
    // {
    //   label: 'Reopen For Recompliance',
    //   icon: 'pi pi-refresh',
    //   command: (row) => this.reopenTaskSet(row),
    //   styleClass: 'p-button-warning'
    // },
    {
      label: 'Delete',
      icon: 'pi pi-trash',
      command: (row) => this.deleteTaskSet(row),
      styleClass: 'p-button-danger'
    }
  ];


  // Modals state
  showFormDrawer = signal(false);
  isDrawerFullScreen = signal(true);
  isEditMode = false;
  selectedTaskSet: any = null;
  showBranchAssignment = signal(false);
  mapTasksTab = signal<'available' | 'selected'>('available');
  unifiedViewFilter = signal<'all' | 'added' | 'unadded'>('all');

  toggleDrawerFullScreen() {
    this.isDrawerFullScreen.update(v => !v);
  }

  taskSetTypeOptions = [
    { label: 'Regular (Circular Based)', value: 'REGULAR' },
    { label: 'Internal (Daily / Operational Checklist)', value: 'INTERNAL' }
  ];

  // Form states as WritableSignals
  newTaskSetType = signal<string>('REGULAR');
  newTaskSetName = signal<string>('');
  newTaskSetCircularId = signal<number | null>(null);
  newTaskSetAuthorityId = signal<number | null>(null);
  newTaskSetStartDate = signal<Date | null>(null);
  newTaskSetEndDate = signal<Date | null>(null);
  newTaskSetFrequency = signal<string>('');

  // INTERNAL & REGULAR schedule fields
  newTaskSetReferenceNo              = signal<string>('');
  newTaskSetReportingTime            = signal<string>('');
  newTaskSetDueTime                  = signal<string>('');
  newTaskSetAssignmentTime           = signal<string>('');
  newTaskSetReportingDayOfWeek       = signal<number | null>(null);
  newTaskSetDueDayOfWeek             = signal<number | null>(null);
  newTaskSetAssignmentDayOfWeek      = signal<number | null>(null);
  newTaskSetReportingDaysOfMonth     = signal<string>('');
  newTaskSetDueDaysOfMonth           = signal<string>('');
  newTaskSetAssignmentDaysOfMonth    = signal<string>('');
  newTaskSetReportingSchedule        = signal<string>('');
  newTaskSetDueSchedule              = signal<string>('');
  newTaskSetAssignmentSchedule       = signal<string>('');

  frequencies = [
    { label: 'DAILY - Every Day', value: '0' },
    { label: 'WEEKLY - Every Week', value: '7' },
    { label: 'FORTNIGHT - Every 15 Days', value: '1' },
    { label: 'MONTHLY - Every Month', value: '2' },
    { label: 'QUARTERLY - Every Three Months', value: '3' },
    { label: 'SEMIANNUALLY - Every Six Months', value: '4' },
    { label: 'YEARLY - Every Year', value: '5' },
    { label: '1 Time Use', value: '6' }
  ];

  readonly frequencyMap: Record<string, string> = {
    '0': 'Daily',
    '1': 'Fortnight (Every 15 Days)',
    '2': 'Monthly',
    '3': 'Quarterly',
    '4': 'Semi-Annually',
    '5': 'Yearly',
    '6': '1 Time Use',
    '7': 'Weekly'
  };

  dayOfWeekOptions = [
    { label: 'Monday', value: 1 },
    { label: 'Tuesday', value: 2 },
    { label: 'Wednesday', value: 3 },
    { label: 'Thursday', value: 4 },
    { label: 'Friday', value: 5 },
    { label: 'Saturday', value: 6 },
    { label: 'Sunday', value: 7 }
  ];

  daysArray = Array.from({ length: 31 }, (_, i) => i + 1);

  toggleDayOfMonth(signalObj: any, day: number) {
    const current = signalObj() || '';
    let days = current.split(',').map((s: string) => parseInt(s.trim())).filter((n: number) => !isNaN(n));
    if (days.includes(day)) {
      days = days.filter((n: number) => n !== day);
    } else {
      days.push(day);
    }
    days.sort((a: number, b: number) => a - b);
    signalObj.set(days.join(', '));
  }
  
  isDayOfMonthSelected(signalObj: any, day: number): boolean {
    const current = signalObj() || '';
    const days = current.split(',').map((s: string) => parseInt(s.trim())).filter((n: number) => !isNaN(n));
    return days.includes(day);
  }

  monthOptions = [
    { label: 'January', value: 1 }, { label: 'February', value: 2 },
    { label: 'March', value: 3 }, { label: 'April', value: 4 },
    { label: 'May', value: 5 }, { label: 'June', value: 6 },
    { label: 'July', value: 7 }, { label: 'August', value: 8 },
    { label: 'September', value: 9 }, { label: 'October', value: 10 },
    { label: 'November', value: 11 }, { label: 'December', value: 12 }
  ];

  scheduleDayOptions = Array.from({ length: 31 }, (_, i) => ({ label: `${i + 1}`, value: i + 1 }));

  // Form & details loading states
  loadingFormDetails = signal<boolean>(false);

  // Inline Task Creation Signals (Full Task Master parity)
  showInlineTaskDrawer = signal<boolean>(false);
  showInlineTaskDialog = this.showInlineTaskDrawer; // alias for template compatibility
  inlineTaskDescription = signal<string>('');
  inlineTaskHeaderId = signal<number | null>(null);
  inlineTaskPriority = signal<string | null>(null);
  inlineTaskRiskCategory = signal<string | null>(null);
  inlineTaskBusinessRisk = signal<string | null>(null);
  inlineTaskControlRisk = signal<string | null>(null);
  inlineTaskAuditAreaId = signal<number | null>(null);
  inlineTaskAuthorityId = signal<number | null>(null);
  inlineTaskCircularId = signal<number | null>(null);
  inlineTaskFileUrl = signal<string | null>(null);
  inlineTaskFileName = signal<string>('');
  uploadingInlineTaskFile = signal<boolean>(false);
  savingInlineTask = signal<boolean>(false);

  // Choice modal between Single Task and Bulk by CSV
  showCreateTaskChoiceModal = signal<boolean>(false);

  // Inline Bulk Task CSV modal signals
  showInlineBulkTaskModal = signal<boolean>(false);
  inlineBulkFile = signal<File | null>(null);
  inlineBulkFileName = signal<string>('');
  inlineBulkPreviewRows = signal<any[]>([]);
  isInlineDraggingOver = signal<boolean>(false);
  savingInlineBulkTasks = signal<boolean>(false);
  bulkAssignDeptId = signal<number | null>(null);

  taskHeaders = signal<any[]>([]);
  auditAreas = signal<any[]>([]);
  loadingPreviousTasks = signal<boolean>(false);

  showAddHeaderModal = false;
  newHeaderName = '';

  newTaskSetMainHeaderId = signal<number | null>(null);

  mainHeadersList = computed(() => {
    const allHeaders = this.taskHeaders() || [];
    const branches = this.branches() || [];
    const branchMap = new Map<number, string>(branches.map((b: any) => [b.id, b.name]));

    const user = this.auth.currentUser();
    const userRole = String(user?.role || '').toUpperCase();
    const userBranchId = user?.branch_id ?? user?.branchId;
    const isBranchUser = ['BRANCH_USER', 'BRANCH', 'DEPARTMENT', 'SUB_DEPARTMENT', 'BRANCH USER'].includes(userRole);

    // Only main headers (where parent_id is null or empty)
    let mainHeaders = allHeaders.filter((h: any) => !h.parent_id);

    // If logged-in user belongs to a specific department/branch, show headers mapped to that department
    if (isBranchUser && userBranchId) {
      const branchMapped = mainHeaders.filter((h: any) => String(h.default_branch_id) === String(userBranchId));
      if (branchMapped.length > 0) {
        mainHeaders = branchMapped;
      }
    }

    return mainHeaders.map((h: any) => {
      const deptName = h.default_branch_id ? branchMap.get(h.default_branch_id) : null;
      return {
        ...h,
        display_name: deptName ? `${h.name} — (${deptName})` : h.name,
        department_name: deptName || 'Unassigned'
      };
    });
  });

  priorityOptions = [
    { label: 'Critical', value: 'Critical' },
    { label: 'High', value: 'High' },
    { label: 'Medium', value: 'Medium' },
    { label: 'Low', value: 'Low' }
  ];

  riskCategoryOptions = [
    { label: 'CREDIT RISK', value: 'CREDIT RISK' },
    { label: 'MARKET RISK', value: 'MARKET RISK' },
    { label: 'FINANCIAL RISK', value: 'FINANCIAL RISK' },
    { label: 'LIQUIDITY RISK', value: 'LIQUIDITY RISK' },
    { label: 'OPERATIONAL RISK', value: 'OPERATIONAL RISK' },
    { label: 'REGULATORY AND LEGAL RISK', value: 'REGULATORY AND LEGAL RISK' },
    { label: 'REPUTATIONAL RISK', value: 'REPUTATIONAL RISK' },
    { label: 'INFORMATION TECHNOLOGY RISK', value: 'INFORMATION TECHNOLOGY RISK' },
    { label: 'OTHER RESIDUAL RISK', value: 'OTHER RESIDUAL RISK' },
    { label: 'NOT APPLICABLE', value: 'NOT APPLICABLE' }
  ];

  businessRiskOptions = [
    { label: 'High', value: 'High' },
    { label: 'Medium', value: 'Medium' },
    { label: 'Low', value: 'Low' }
  ];

  controlRiskOptions = [
    { label: 'High', value: 'High' },
    { label: 'Medium', value: 'Medium' },
    { label: 'Low', value: 'Low' }
  ];

  // Inline task form validation signal
  isInlineTaskValid = computed(() => {
    return !!this.inlineTaskDescription()?.trim();
  });

  // Form validation signal
  isFormValid = computed(() => {
    const type = this.newTaskSetType();
    const name = this.newTaskSetName()?.trim();
    const frequency = this.newTaskSetFrequency();
    const startDate = this.newTaskSetStartDate();
    const endDate = this.newTaskSetEndDate();

    if (!type || !name || !frequency || !startDate || !endDate) return false;

    if (startDate > endDate) return false;

    if (type === 'REGULAR') {
      const circularId = this.newTaskSetCircularId();
      if (!circularId) return false;
    }

    // Schedule logic for both types if recurring
    if (frequency !== '6') {
      if (frequency === '0') {
        if (!this.newTaskSetAssignmentTime()?.trim()) return false;
        if (!this.newTaskSetReportingTime()?.trim() || !this.newTaskSetDueTime()?.trim()) return false;
      }
      if (frequency === '7') {
        if (!this.newTaskSetAssignmentDayOfWeek()) return false;
        if (!this.newTaskSetReportingDayOfWeek() || !this.newTaskSetDueDayOfWeek()) return false;
      }
      if (frequency === '1' || frequency === '2') {
        if (!this.newTaskSetAssignmentDaysOfMonth()?.trim()) return false;
        if (!this.newTaskSetReportingDaysOfMonth()?.trim() || !this.newTaskSetDueDaysOfMonth()?.trim()) return false;
      }
      if (['3', '4', '5'].includes(frequency)) {
        if (!this.newTaskSetAssignmentSchedule()?.trim()) return false;
        if (!this.newTaskSetReportingSchedule()?.trim() || !this.newTaskSetDueSchedule()?.trim()) return false;
      }
    }

    if (this.scheduleValidationError()) return false;

    return true;
  });

  scheduleValidationError = computed(() => {
    const freq = this.newTaskSetFrequency();
    if (!freq || freq === '6') return null;

    const extractFirstNum = (str: string | null) => {
      if (!str) return 0;
      const match = str.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    };

    if (freq === '0') {
      const aTime = this.newTaskSetAssignmentTime()?.trim();
      const dTime = this.newTaskSetDueTime()?.trim();
      const rTime = this.newTaskSetReportingTime()?.trim();
      if (aTime && dTime && rTime) {
        if (aTime >= dTime) return 'Assignment Time must be before Due Time.';
        if (dTime >= rTime) return 'Due Time must be before Reporting Time.';
      }
    } else if (freq === '7') {
      const aDay = this.newTaskSetAssignmentDayOfWeek();
      const dDay = this.newTaskSetDueDayOfWeek();
      const rDay = this.newTaskSetReportingDayOfWeek();
      if (aDay !== null && dDay !== null && rDay !== null) {
        if (Number(aDay) >= Number(dDay)) return 'Assignment Day must be before Due Day.';
        if (Number(dDay) >= Number(rDay)) return 'Due Day must be before Reporting Day.';
      }
    } else if (freq === '1' || freq === '2') {
      const aDays = this.newTaskSetAssignmentDaysOfMonth();
      const dDays = this.newTaskSetDueDaysOfMonth();
      const rDays = this.newTaskSetReportingDaysOfMonth();
      if (aDays && dDays && rDays) {
        if (extractFirstNum(aDays) >= extractFirstNum(dDays)) return 'Assignment Day must be before Due Day.';
        if (extractFirstNum(dDays) >= extractFirstNum(rDays)) return 'Due Day must be before Reporting Day.';
      }
    } else if (['3','4','5'].includes(freq)) {
      const aSched = this.newTaskSetAssignmentSchedule();
      const dSched = this.newTaskSetDueSchedule();
      const rSched = this.newTaskSetReportingSchedule();
      if (aSched && dSched && rSched) {
        if (extractFirstNum(aSched) >= extractFirstNum(dSched)) return 'Assignment Schedule must be before Due Schedule.';
        if (extractFirstNum(dSched) >= extractFirstNum(rSched)) return 'Due Schedule must be before Reporting Schedule.';
      }
    }
    return null;
  });

  // Mapping
  rawTasks = signal<any[]>([]);
  sessionCreatedTasks = signal<any[]>([]);
  internalPreviousTasksLoaded = signal<boolean>(false);
  authorities = signal<any[]>([]);
  selectedCircularFilter = signal<number | null>(null);
  formCircularFilter = signal<number | null>(null);
  circulars = signal<any[]>([]);

  openCreateTaskChoice() {
    this.showCreateTaskChoiceModal.set(true);
  }

  selectCreateTaskMode(mode: 'SINGLE' | 'BULK') {
    this.showCreateTaskChoiceModal.set(false);
    setTimeout(() => {
      if (mode === 'SINGLE') {
        this.openInlineTaskDialog();
      } else {
        this.openInlineBulkTaskDialog();
      }
    }, 150);
  }

  openInlineBulkTaskDialog() {
    this.loadBranches();
    this.api.getTaskHeaders().subscribe(data => this.taskHeaders.set(data || []));
    this.inlineBulkFile.set(null);
    this.inlineBulkFileName.set('');
    this.inlineBulkPreviewRows.set([]);
    this.bulkAssignDeptId.set(null);
    this.showInlineBulkTaskModal.set(true);
  }

  clearInlineBulkFile() {
    this.inlineBulkFile.set(null);
    this.inlineBulkFileName.set('');
    this.inlineBulkPreviewRows.set([]);
    this.isInlineDraggingOver.set(false);
  }

  onInlineDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isInlineDraggingOver.set(true);
  }

  onInlineDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isInlineDraggingOver.set(false);
  }

  onInlineDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isInlineDraggingOver.set(false);
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.handleInlineBulkFile(files[0]);
    }
  }

  onInlineCsvFileChange(event: any) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.handleInlineBulkFile(input.files[0]);
      input.value = '';
    }
  }

  downloadInlineTaskCsvTemplate() {
    const sampleRows = [
      {
        'Task Description': 'Verify daily cash drawer reconciliation and physical tally',
        'Priority': 'High',
        'Department': this.branches()[0]?.name || 'Operations',
        'Sub Header': 'Daily Cash Verification',
        'Due Date': new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0]
      },
      {
        'Task Description': 'Review and validate KYC documents for newly opened high-risk accounts',
        'Priority': 'Medium',
        'Department': this.branches()[1]?.name || 'Compliance',
        'Sub Header': 'KYC & AML Review',
        'Due Date': new Date(Date.now() + 20 * 86400000).toISOString().split('T')[0]
      },
      {
        'Task Description': 'Conduct quarterly backup recovery drill and system access log audit',
        'Priority': 'Low',
        'Department': this.branches()[2]?.name || 'IT Department',
        'Sub Header': 'IT Security & Access Controls',
        'Due Date': new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Tasks');
    XLSX.writeFile(workbook, 'task_set_tasks_template.xlsx');
  }

  handleInlineBulkFile(file: File) {
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!name.endsWith('.csv') && !name.endsWith('.xlsx') && !name.endsWith('.xls')) {
      this.messageService.add({
        severity: 'error',
        summary: 'Invalid File',
        detail: 'Please upload a CSV or Excel (.xlsx, .xls) file.',
        life: 4000
      });
      return;
    }

    this.inlineBulkFile.set(file);
    this.inlineBulkFileName.set(file.name);

    const reader = new FileReader();
    reader.onload = (e: any) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (!rawJson || rawJson.length === 0) {
          this.messageService.add({
            severity: 'warn',
            summary: 'Empty File',
            detail: 'No data rows found in the uploaded file.',
            life: 4000
          });
          this.inlineBulkPreviewRows.set([]);
          return;
        }

        const branchesList = this.branches() || [];
        const headersList = this.taskHeaders() || [];
        const mainHeaderId = this.newTaskSetMainHeaderId();

        const parsedRows = rawJson.map((row: any, index: number) => {
          const keys = Object.keys(row);
          const findVal = (possibleNames: string[]) => {
            const foundKey = keys.find(k => possibleNames.includes(k.trim().toLowerCase().replace(/[\s_-]+/g, '')));
            return foundKey ? String(row[foundKey]).trim() : '';
          };

          const desc = findVal(['taskdescription', 'description', 'task', 'taskname', 'name', 'title']);
          let priority = findVal(['priority', 'severity', 'level']) || 'Medium';
          const pLower = priority.toLowerCase();
          if (pLower === 'high' || pLower === 'critical') priority = 'High';
          else if (pLower === 'low') priority = 'Low';
          else priority = 'Medium';

          const deptStr = findVal(['department', 'dept', 'branch', 'subdepartment', 'subdept', 'assignee']);
          let matchedDeptId: number | null = null;
          if (deptStr) {
            const cleanDept = deptStr.toLowerCase();
            const matchedBranch = branchesList.find((b: any) => 
              b.name?.toLowerCase() === cleanDept || 
              b.name?.toLowerCase().includes(cleanDept) || 
              cleanDept.includes(b.name?.toLowerCase())
            );
            if (matchedBranch) {
              matchedDeptId = matchedBranch.id;
            }
          }

          const headerStr = findVal(['subheader', 'header', 'category', 'taskheader']);
          let matchedHeaderId: number | null = mainHeaderId;
          if (headerStr) {
            const cleanH = headerStr.toLowerCase();
            const matchedH = headersList.find((h: any) => 
              h.name?.toLowerCase() === cleanH || 
              h.name?.toLowerCase().includes(cleanH)
            );
            if (matchedH) {
              matchedHeaderId = matchedH.id;
            }
          }

          let dueDateStr = findVal(['duedate', 'due', 'date', 'targetdate']);
          if (dueDateStr && !isNaN(Number(dueDateStr)) && Number(dueDateStr) > 30000) {
            const d = XLSX.SSF.parse_date_code(Number(dueDateStr));
            if (d) {
              const mm = String(d.m).padStart(2, '0');
              const dd = String(d.d).padStart(2, '0');
              dueDateStr = `${d.y}-${mm}-${dd}`;
            }
          }

          return {
            rowId: index + 1,
            description: desc,
            priority: priority,
            header_id: matchedHeaderId,
            sub_dept_id: matchedDeptId,
            due_date: dueDateStr || ''
          };
        }).filter(r => !!r.description);

        if (parsedRows.length === 0) {
          this.messageService.add({
            severity: 'error',
            summary: 'Invalid Format',
            detail: 'Could not find any rows with "Task Description". Please check the template.',
            life: 5000
          });
          this.inlineBulkPreviewRows.set([]);
          return;
        }

        this.inlineBulkPreviewRows.set(parsedRows);
        this.messageService.add({
          severity: 'info',
          summary: 'File Parsed',
          detail: `Parsed ${parsedRows.length} tasks ready to review and assign.`,
          life: 3000
        });
      } catch (err) {
        console.error('Error parsing bulk task file:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Parsing Error',
          detail: 'Failed to parse file. Please verify file format and try again.',
          life: 5000
        });
      }
    };
    reader.readAsArrayBuffer(file);
  }

  applyBulkDeptToAll() {
    const deptId = this.bulkAssignDeptId();
    const rows = this.inlineBulkPreviewRows();
    const updated = rows.map(r => ({ ...r, sub_dept_id: deptId }));
    this.inlineBulkPreviewRows.set(updated);
    const deptName = deptId ? (this.branches().find(b => b.id === deptId)?.name || 'Selected Department') : 'Direct (Self-Compliance)';
    this.messageService.add({
      severity: 'info',
      summary: 'Department Applied',
      detail: `Assigned "${deptName}" to all ${rows.length} tasks.`,
      life: 2500
    });
  }

  applyBulkDueDaysToAll(days: number) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const dateStr = d.toISOString().split('T')[0];
    const rows = this.inlineBulkPreviewRows();
    const updated = rows.map(r => ({ ...r, due_date: dateStr }));
    this.inlineBulkPreviewRows.set(updated);
    this.messageService.add({
      severity: 'info',
      summary: 'Due Date Applied',
      detail: `Applied +${days} days (${dateStr}) to all ${rows.length} tasks.`,
      life: 2500
    });
  }

  removeInlineBulkRow(index: number) {
    const rows = [...this.inlineBulkPreviewRows()];
    rows.splice(index, 1);
    this.inlineBulkPreviewRows.set(rows);
  }

  submitInlineBulkTasks() {
    const rows = this.inlineBulkPreviewRows();
    const validRows = rows.filter(r => !!r.description?.trim());
    if (validRows.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Tasks',
        detail: 'Please provide at least one valid task description.',
        life: 3000
      });
      return;
    }

    this.savingInlineBulkTasks.set(true);

    const type = this.newTaskSetType();
    const circularId = type === 'REGULAR' ? (this.newTaskSetCircularId() || null) : null;
    const defaultHeaderId = type === 'INTERNAL' ? (this.newTaskSetMainHeaderId() || null) : null;

    const meta = this.api.getCurrentUserMetadata();
    const userId = meta.userId;
    const userName = meta.userName;
    const userRole = meta.userRole;

    const backendRows = validRows.map(r => ({
      description: r.description.trim(),
      priority: r.priority || 'Medium',
      header_id: r.header_id || defaultHeaderId,
      circular_id: circularId,
      created_by: userId,
      created_by_id: userId,
      created_by_user_id: userId,
      user_id: userId,
      created_by_role: userRole,
      creator_role: userRole,
      created_by_name: userName,
      creator_name: userName,
      created_by_username: userName
    }));

    this.api.bulkUploadTasks({
      rows: backendRows,
      created_by: userId,
      created_by_id: userId,
      created_by_role: userRole,
      created_by_name: userName
    }).subscribe({
      next: (res: any) => {
        this.savingInlineBulkTasks.set(false);
        this.showInlineBulkTaskModal.set(false);

        const createdList = res?.data || [];
        const taskHeadersList = this.taskHeaders() || [];

        const newTasksForSet = validRows.map((origRow, idx) => {
          const created = createdList[idx] || {};
          const headerId = created.header_id || origRow.header_id || defaultHeaderId;
          const headerName = (headerId ? taskHeadersList.find(h => h.id === headerId)?.name : null) || '-';

          return {
            ...created,
            id: created.id || Date.now() + idx,
            description: origRow.description.trim(),
            priority: origRow.priority || 'Medium',
            header_id: headerId,
            header_name: headerName,
            sub_dept_id: origRow.sub_dept_id || null,
            due_date: origRow.due_date || null
          };
        });

        // 1. Add directly to targetTasks (Selected Tasks)
        this.targetTasks = [...newTasksForSet, ...this.targetTasks];

        // 2. Also keep in sessionCreatedTasks and rawTasks
        this.sessionCreatedTasks.set([...newTasksForSet, ...this.sessionCreatedTasks()]);
        this.rawTasks.set([...newTasksForSet, ...this.rawTasks()]);

        // 3. Trigger selection reactivity and show Selected tab
        this.selectionTick.set(this.selectionTick() + 1);
        this.mapTasksTab.set('selected');

        this.messageService.add({
          severity: 'success',
          summary: 'Bulk Tasks Added',
          detail: `Successfully created and added ${newTasksForSet.length} task(s) with department assignments to this Task Set!`,
          life: 4000
        });

        this.clearInlineBulkFile();
      },
      error: (err: any) => {
        this.savingInlineBulkTasks.set(false);
        console.error('Error during bulk task upload:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Upload Failed',
          detail: err?.error?.message || 'Failed to bulk create tasks.',
          life: 5000
        });
      }
    });
  }

  openInlineTaskDialog() {
    this.ensureAuthoritiesLoaded();
    this.api.getTaskHeaders().subscribe(data => this.taskHeaders.set(data || []));
    this.api.getAuditAreas().subscribe(data => this.auditAreas.set(data || []));

    this.inlineTaskDescription.set('');
    this.inlineTaskHeaderId.set(null);
    this.inlineTaskPriority.set('Medium');
    this.inlineTaskRiskCategory.set(null);
    this.inlineTaskBusinessRisk.set(null);
    this.inlineTaskControlRisk.set(null);
    this.inlineTaskAuditAreaId.set(null);
    this.inlineTaskAuthorityId.set(this.newTaskSetAuthorityId() || null);
    this.inlineTaskCircularId.set(this.newTaskSetCircularId() || null);
    this.inlineTaskFileUrl.set(null);
    this.inlineTaskFileName.set('');
    this.showInlineTaskDrawer.set(true);
  }

  closeInlineTaskDrawer() {
    this.showInlineTaskDrawer.set(false);
  }

  onInlineTaskFileSelected(event: any) {
    const files = event.currentFiles || event.files || (event.target?.files ? Array.from(event.target.files) : []);
    const file = files[0];
    if (!file) return;

    this.uploadingInlineTaskFile.set(true);
    this.api.uploadTaskFile(file).subscribe({
      next: (res) => {
        this.inlineTaskFileUrl.set(res.file_url);
        this.inlineTaskFileName.set(res.filename);
        this.uploadingInlineTaskFile.set(false);
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'File uploaded successfully' });
      },
      error: (err) => {
        this.uploadingInlineTaskFile.set(false);
        this.messageService.add({ severity: 'error', summary: 'Upload Error', detail: err.error?.message || 'Failed to upload file' });
      }
    });
  }

  removeInlineTaskFile() {
    this.inlineTaskFileUrl.set(null);
    this.inlineTaskFileName.set('');
  }

  quickAddHeader() {
    if (!this.newHeaderName.trim()) return;
    this.api.createTaskHeader(this.newHeaderName).subscribe({
      next: (newHeader: any) => {
        this.api.getTaskHeaders().subscribe(data => {
          this.taskHeaders.set(data || []);
          if (newHeader?.id) {
            this.inlineTaskHeaderId.set(newHeader.id);
          }
        });
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Header added successfully' });
        this.showAddHeaderModal = false;
        this.newHeaderName = '';
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to create header' });
      }
    });
  }

  loadPreviousTasks() {
    this.loadingPreviousTasks.set(true);
    const type = this.newTaskSetType();
    const circularId = this.newTaskSetCircularId() || this.formCircularFilter();
    const mainHeaderId = this.newTaskSetMainHeaderId();
    const params: any = { limit: 1000 };

    if (type === 'REGULAR') {
      if (circularId) {
        params.circular_id = circularId;
      }
      params.is_internal = false;
    } else if (type === 'INTERNAL') {
      params.is_internal = true;
      if (mainHeaderId) {
        const subHeaderIds = (this.taskHeaders() || [])
          .filter((h: any) => h.parent_id === mainHeaderId || h.id === mainHeaderId)
          .map((h: any) => h.id);
        if (subHeaderIds.length > 0) {
          params.header_ids = subHeaderIds.join(',');
        } else {
          params.header_id = mainHeaderId;
        }
      }
    }

    this.api.getApprovedTasks(params).subscribe({
      next: (res: any) => {
        this.loadingPreviousTasks.set(false);
        let tasks = res?.data || [];

        if (type === 'INTERNAL' && mainHeaderId) {
          const subHeaderIds = new Set(
            (this.taskHeaders() || [])
              .filter((h: any) => h.parent_id === mainHeaderId || h.id === mainHeaderId)
              .map((h: any) => h.id)
          );
          const filtered = tasks.filter((t: any) => subHeaderIds.has(t.header_id) || t.header_id === mainHeaderId);
          tasks = filtered;
        }

        this.rawTasks.set(tasks);
        this.internalPreviousTasksLoaded.set(true);
        this.selectionTick.set(this.selectionTick() + 1);

        const headerName = mainHeaderId ? (this.mainHeadersList().find((h: any) => h.id === mainHeaderId)?.name || 'Selected Header') : null;
        this.messageService.add({
          severity: 'success',
          summary: 'Tasks Loaded',
          detail: headerName
            ? `Loaded ${tasks.length} task(s) under "${headerName}".`
            : `Loaded ${tasks.length} task(s) into Available Tasks.`,
          life: 3000
        });
      },
      error: () => {
        this.loadingPreviousTasks.set(false);
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load tasks.' });
      }
    });
  }

  saveInlineTask() {
    const desc = this.inlineTaskDescription()?.trim();
    if (!desc) {
      this.messageService.add({
        severity: 'error',
        summary: 'Required Field Missing',
        detail: 'Please enter a task description.',
        life: 4000
      });
      return;
    }

    this.savingInlineTask.set(true);
    const circularId = this.inlineTaskCircularId() || (this.newTaskSetType() === 'REGULAR' ? (this.newTaskSetCircularId() || undefined) : undefined);
    const meta = this.api.getCurrentUserMetadata();
    const userId = meta.userId;
    const userName = meta.userName;
    const userRole = meta.userRole;

    const payload: any = {
      description: desc,
      circular_id: circularId || undefined,
      header_id: this.inlineTaskHeaderId() || undefined,
      priority: this.inlineTaskPriority() || 'Medium',
      risk_category: this.inlineTaskRiskCategory() || undefined,
      business_risk: this.inlineTaskBusinessRisk() || undefined,
      control_risk: this.inlineTaskControlRisk() || undefined,
      audit_area_id: this.inlineTaskAuditAreaId() || undefined,
      authority_id: this.inlineTaskAuthorityId() || undefined,
      file_url: this.inlineTaskFileUrl() || null,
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

    this.api.createManualTask(payload).subscribe({
      next: (createdTask: any) => {
        this.savingInlineTask.set(false);
        this.showInlineTaskDrawer.set(false);

        const raw = createdTask?.data || createdTask || {};
        const headerId = this.inlineTaskHeaderId() || raw.header_id || null;
        const headerName = raw.header_name || (headerId ? this.taskHeaders().find(h => h.id === headerId)?.name : null) || '-';
        const authId = this.inlineTaskAuthorityId() || raw.authority_id || null;
        const authName = raw.authority_name || (authId ? this.authorities().find(a => a.id === authId)?.name : null) || 'Bank Internal';

        const normalizedTask: any = {
          ...raw,
          id: raw.id || Date.now(),
          description: desc,
          circular_id: circularId || null,
          header_id: headerId,
          header_name: headerName,
          authority_id: authId,
          authority_name: authName,
          priority: this.inlineTaskPriority() || raw.priority || 'Medium',
          due_date: null
        };

        const currentSession = this.sessionCreatedTasks();
        this.sessionCreatedTasks.set([normalizedTask, ...currentSession]);

        const currentRaw = this.rawTasks();
        this.rawTasks.set([normalizedTask, ...currentRaw]);

        // Add to targetTasks (Selected Tasks)
        this.targetTasks = [normalizedTask, ...this.targetTasks];

        this.selectionTick.set(this.selectionTick() + 1);
        this.mapTasksTab.set('selected');

        this.messageService.add({
          severity: 'success',
          summary: 'Task Created',
          detail: 'New task created and added to Selected Tasks.',
          life: 3000
        });
      },
      error: (err: any) => {
        this.savingInlineTask.set(false);
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message || 'Failed to create task' });
      }
    });
  }

  allTasks = computed(() => {
    const raw = this.rawTasks();
    const session = this.sessionCreatedTasks();
    const type = this.newTaskSetType();
    const circularId = this.formCircularFilter() || this.newTaskSetCircularId();
    const authorities = this.authorities();
    const authMap = new Map<number, string>(authorities.map(a => [a.id, a.name]));

    if (type === 'REGULAR') {
      const combined = [...session, ...raw];
      if (!circularId) return [];
      return combined.filter(t => t.circular_id === circularId);
    }

    if (type === 'INTERNAL') {
      let internalTasks: any[] = [];
      if (this.internalPreviousTasksLoaded()) {
        const seenIds = new Set<number>();
        const list: any[] = [];
        for (const t of [...session, ...raw]) {
          if (!t.circular_id) {
            const id = t.id;
            if (!id || !seenIds.has(id)) {
              if (id) seenIds.add(id);
              list.push(t);
            }
          }
        }
        internalTasks = list;
      } else {
        const seenIds = new Set<number>();
        const list: any[] = [];
        for (const t of [...session, ...this.targetTasks]) {
          if (!t.circular_id) {
            const id = t.id;
            if (!id || !seenIds.has(id)) {
              if (id) seenIds.add(id);
              list.push(t);
            }
          }
        }
        internalTasks = list;
      }

      return internalTasks.map(t => ({
        ...t,
        header_name: t.header_name || (t.header_id ? (this.taskHeaders().find(h => h.id === t.header_id)?.name || '-') : '-'),
        authority_name: t.authority_name || (t.authority_id ? (authMap.get(t.authority_id) || `Authority #${t.authority_id}`) : 'Bank Internal')
      }));
    }

    return raw;
  });

  selectedFrequencyFilter = signal<string | null>(null);
  selectedBranchFilter = signal<string | null>(null);

  /**
   * Visible Task Sets computed based on current user's role:
   * - Branch/Department Users: ONLY see task sets created by Branch/Department users (or their own). CCO/CO/Admin sets are hidden.
   * - CCO, CO, Admin: See ALL task sets across the organization (both Head-Office and Branch created).
   */
  visibleTaskSets = computed(() => {
    let sets = this.taskSets();

    const user = this.auth.currentUser();
    const role = String(user?.role || '').toUpperCase();
    const userId = user?.id;
    const userBranchName = user?.branch_name || user?.branchName || (user as any)?.department_name;

    const isBranchRole = ['BRANCH_USER', 'BRANCH', 'DEPARTMENT', 'SUB_DEPARTMENT', 'BRANCH USER'].includes(role);

    if (isBranchRole) {
      sets = sets.filter(s => {
        // If current user explicitly created it, always show
        if (userId && String(s.created_by) === String(userId)) {
          return true;
        }

        const origin = s.origin_tag || '';
        const creatorRole = (s.created_by_role || s.creator_role || '').toUpperCase();

        // Hide task sets created by CO, CCO, or ADMIN from branch master
        if (origin === 'CO' || origin === 'CCO' || creatorRole === 'CO' || creatorRole === 'CCO' || creatorRole === 'ADMIN') {
          return false;
        }

        // Show task sets created by Branch/Department
        if (origin === 'Branch' || ['BRANCH_USER', 'BRANCH', 'DEPARTMENT', 'SUB_DEPARTMENT', 'BRANCH USER'].includes(creatorRole)) {
          if (userBranchName && s.branch_names && s.branch_names !== '—') {
            return s.branch_names.toLowerCase().includes(userBranchName.toLowerCase());
          }
          return true;
        }

        return false;
      });
    }

    return sets;
  });

  frequencyFilterOptions = computed(() => {
    const list = this.visibleTaskSets();
    const freqs = new Set(list.map((s: any) => s.frequency).filter((f: any) => !!f));
    return Array.from(freqs).sort().map(f => ({ label: f, value: f }));
  });

  branchFilterOptions = computed(() => {
    const list = this.visibleTaskSets();
    const branches = new Set<string>();
    list.forEach(s => {
      if (s.branch_names && s.branch_names !== '—') {
        s.branch_names.split(',').forEach((b: string) => branches.add(b.trim()));
      }
    });
    return Array.from(branches).sort().map(b => ({ label: b, value: b }));
  });

  filteredTaskSets = computed(() => {
    let sets = this.visibleTaskSets();
    
    const filterId = this.selectedCircularFilter();
    if (filterId) {
      sets = sets.filter(s => s.circular_id === filterId);
    }
    
    const freq = this.selectedFrequencyFilter();
    if (freq) {
      sets = sets.filter(s => s.frequency === freq);
    }
    
    const branch = this.selectedBranchFilter();
    if (branch) {
      sets = sets.filter(s => s.branch_names && s.branch_names.includes(branch));
    }
    
    return sets;
  });

  selectedCircularLabel = computed(() => {
    const filterId = this.selectedCircularFilter();
    if (!filterId) return null;
    const found = (this.circulars() || []).find((c: any) => c.id === filterId);
    return found ? (found.reference_no ? `${found.reference_no} — ${found.title}` : found.title) : null;
  });

  circularFilterOptions = signal<{ label: string; value: any }[]>([]);

  /**
   * Computed Recommendation Details for the selected Circular
   * Evaluates Primary Department (Software Assignment), Frequency, Responsible Entities, and Priority breakdown.
   */
  circularRecommendation = computed(() => {
    const type = this.newTaskSetType();
    if (type !== 'REGULAR') return null;

    const circularId = this.newTaskSetCircularId() || this.formCircularFilter();
    if (!circularId) return null;

    const circulars = this.circulars() || [];
    const currentCirc = circulars.find((c: any) => c.id === circularId);

    // Look in rawTasks + sessionCreatedTasks + targetTasks
    const all = [...this.rawTasks(), ...this.sessionCreatedTasks(), ...this.targetTasks];
    const circTasks = all.filter(t => t.circular_id === circularId);

    // Unique Primary Departments (Software Assignment)
    const primaryDepts = Array.from(
      new Set(
        circTasks
          .map(t => (t.risk_category || '').trim())
          .filter((d) => !!d && d !== '—' && d !== '-')
      )
    );

    // Unique Frequencies
    const frequencies = Array.from(
      new Set(
        circTasks
          .map(t => (t.control_risk || '').trim())
          .filter((f) => !!f && f !== '—' && f !== '-')
      )
    );

    // Unique Responsible entities / stakeholders
    const responsibleDepts = Array.from(
      new Set(
        circTasks
          .map(t => (t.business_risk || '').trim())
          .filter((b) => !!b && b !== '—' && b !== '-')
      )
    );

    // Unique Headers / Subjects
    const headers = Array.from(
      new Set(
        circTasks
          .map(t => (t.header_name || '').trim())
          .filter((h) => !!h && h !== '—' && h !== '-')
      )
    );

    // Priority breakdown
    const priorityCount = { critical: 0, high: 0, medium: 0, low: 0 };
    circTasks.forEach(t => {
      const p = (t.priority || '').toUpperCase();
      if (p.includes('CRIT')) priorityCount.critical++;
      else if (p.includes('HIGH')) priorityCount.high++;
      else if (p.includes('MED')) priorityCount.medium++;
      else if (p.includes('LOW')) priorityCount.low++;
    });

    let suggestedFreq = null;
    if (frequencies.length > 0) {
      suggestedFreq = this.mapFrequencyStringToCode(frequencies[0]);
    }

    if (!circTasks.length && !currentCirc) return null;

    return {
      hasData: true,
      circularTitle: currentCirc?.title || 'Selected Circular',
      circularRef: currentCirc?.reference_no || '',
      circularCategory: currentCirc?.category || '',
      totalTasks: circTasks.length,
      primaryDepartments: primaryDepts,
      frequencies: frequencies,
      responsibleDepartments: responsibleDepts,
      headers: headers,
      priorityCount,
      suggestedFrequencyCode: suggestedFreq?.code || null,
      suggestedFrequencyLabel: suggestedFreq?.label || (frequencies.length ? frequencies[0] : null)
    };
  });

  mapFrequencyStringToCode(freqStr: string): { code: string; label: string } | null {
    if (!freqStr) return null;
    const s = freqStr.toLowerCase();
    if (s.includes('annual') || s.includes('year')) return { code: '5', label: 'Yearly / Annual' };
    if (s.includes('quarter')) return { code: '3', label: 'Quarterly' };
    if (s.includes('month')) return { code: '2', label: 'Monthly' };
    if (s.includes('fortnight')) return { code: '1', label: 'Fortnight (15 Days)' };
    if (s.includes('week')) return { code: '7', label: 'Weekly' };
    if (s.includes('dai')) return { code: '0', label: 'Daily' };
    if (s.includes('semi') || s.includes('half')) return { code: '4', label: 'Semi-Annually' };
    if (s.includes('event') || s.includes('1 time') || s.includes('one time')) return { code: '6', label: '1 Time Use' };
    return null;
  }

  applyRecommendedFrequency(code: string) {
    if (!code) return;
    this.newTaskSetFrequency.set(code);
    this.messageService.add({
      severity: 'success',
      summary: 'Frequency Applied',
      detail: `Applied recommended frequency: ${this.frequencyMap[code] || code}`,
      life: 2500
    });
  }

  onCircularSelected(circularId: any) {
    this.newTaskSetCircularId.set(circularId || null);
    this.formCircularFilter.set(circularId || null);

    if (circularId) {
      // Auto-load approved tasks for this circular into available tasks
      this.api.getApprovedTasks({ circular_id: circularId, limit: 1000 }).subscribe({
        next: (res: any) => {
          const tasks = res?.data || [];
          const currentRaw = this.rawTasks();
          const filteredOther = currentRaw.filter((t: any) => t.circular_id !== circularId);
          this.rawTasks.set([...tasks, ...filteredOther]);
          this.selectionTick.set(this.selectionTick() + 1);
        }
      });

      // Auto-suggest name if empty
      const found = (this.circulars() || []).find((c: any) => c.id === circularId);
      if (found && !this.newTaskSetName()?.trim()) {
        const titleStr = found.title || found.reference_no || '';
        this.newTaskSetName.set(titleStr);
      }
    }
  }

  onMainHeaderSelected(headerId: any) {
    this.newTaskSetMainHeaderId.set(headerId || null);
    if (headerId) {
      // Auto-suggest name and auto-assign department if mapped
      const found = this.mainHeadersList().find((h: any) => h.id === headerId);
      if (found) {
        if (!this.newTaskSetName()?.trim()) {
          this.newTaskSetName.set(found.name);
        }
        if (found.default_branch_id) {
          const matchingBranch = (this.branches() || []).find((b: any) => b.id === found.default_branch_id);
          if (matchingBranch) {
            this.selectedBranches = [matchingBranch];
            this.messageService.add({
              severity: 'info',
              summary: 'Department Auto-Assigned',
              detail: `Auto-assigned "${matchingBranch.name}" to this Task Set.`,
              life: 3000
            });
          }
        }
      }
      // Directly load tasks under this main category
      this.loadPreviousTasks();
    } else {
      if (this.newTaskSetType() === 'INTERNAL') {
        this.rawTasks.set([]);
        this.internalPreviousTasksLoaded.set(false);
        this.selectionTick.set(this.selectionTick() + 1);
      }
    }
  }

  targetTasks: any[] = [];
  selectionTick = signal<number>(0);
  availableSearchText = signal<string>('');
  selectedSearchText = signal<string>('');
  availableHeaderFilter = signal<string | null>(null);

  availableTasks = computed(() => {
    this.selectionTick();
    const all = this.allTasks();
    const selectedIds = new Set(this.targetTasks.map(t => t.id));
    return all.filter(t => !selectedIds.has(t.id));
  });

  taskHeaderOptions = computed(() => {
    this.selectionTick();
    const tasks = [...this.targetTasks, ...this.allTasks()];
    const headers = new Set<string>();
    tasks.forEach(t => {
      const h = (t.header_name || '').trim();
      if (h && h !== '-' && h !== '—' && h.toLowerCase() !== 'null') {
        headers.add(h);
      }
    });
    return Array.from(headers).sort().map(h => ({ label: h, value: h }));
  });

  unifiedTasks = computed(() => {
    this.selectionTick();
    const selectedMap = new Map<any, any>();
    for (const t of this.targetTasks) {
      t._isAdded = true;
      selectedMap.set(t.id, t);
    }

    const combined: any[] = [...this.targetTasks];
    for (const t of this.allTasks()) {
      if (!selectedMap.has(t.id)) {
        combined.push({ ...t, _isAdded: false, sub_dept_id: t.sub_dept_id ?? null, due_date: t.due_date ?? null });
      }
    }
    return combined;
  });

  filteredUnifiedTasks = computed(() => {
    const list = this.unifiedTasks();
    const view = this.unifiedViewFilter();
    const search = (this.availableSearchText() || '').toLowerCase().trim();
    const header = this.availableHeaderFilter();

    return list.filter(t => {
      if (view === 'added' && !t._isAdded) return false;
      if (view === 'unadded' && t._isAdded) return false;
      if (header && t.header_name !== header) return false;
      if (!search) return true;
      const desc = (t.description || '').toLowerCase();
      const hName = (t.header_name || '').toLowerCase();
      const auth = (t.authority_name || '').toLowerCase();
      const prio = (t.priority || '').toLowerCase();
      return desc.includes(search) || hName.includes(search) || auth.includes(search) || prio.includes(search);
    });
  });

  unifiedAllCount = computed(() => this.unifiedTasks().length);
  unifiedAddedCount = computed(() => {
    this.selectionTick();
    return this.targetTasks.length;
  });
  unifiedUnaddedCount = computed(() => this.unifiedTasks().filter(t => !t._isAdded).length);
  visibleAddedTasks = computed(() => this.filteredUnifiedTasks().filter(t => t._isAdded));
  visibleUnaddedTasks = computed(() => this.filteredUnifiedTasks().filter(t => !t._isAdded));
  hasActiveUnifiedFilter = computed(() =>
    this.unifiedViewFilter() !== 'all' ||
    !!(this.availableSearchText() || '').trim() ||
    !!this.availableHeaderFilter()
  );

  toggleUnifiedTask(task: any): void {
    if (!task) return;
    if (task._isAdded) {
      this.removeSingleTask(task);
    } else {
      this.addSingleTask(task);
    }
  }

  addAllVisibleUnifiedTasks(): void {
    const toAdd = this.visibleUnaddedTasks();
    if (toAdd.length === 0) return;
    const currentBulkDept = this.bulkSelectedSubDeptId();
    const tasksToAdd = toAdd.map(t => ({
      ...t,
      _isAdded: true,
      sub_dept_id: (t.sub_dept_id === undefined || t.sub_dept_id === null) ? (currentBulkDept ?? null) : t.sub_dept_id
    }));
    this.targetTasks = [...tasksToAdd, ...this.targetTasks];
    this.selectionTick.set(this.selectionTick() + 1);
  }

  onUnifiedTaskSubDeptChanged(task: any, deptId: any): void {
    if (!task._isAdded) {
      const added = { ...task, _isAdded: true, sub_dept_id: deptId };
      this.targetTasks = [added, ...this.targetTasks];
    } else {
      task.sub_dept_id = deptId;
    }
    if (deptId !== null && deptId !== undefined) {
      this.ensureBranchInSelectedBranches(deptId);
    }
    this.selectionTick.set(this.selectionTick() + 1);
  }

  onUnifiedTaskDueDateChanged(task: any, dueDate: any): void {
    if (!task._isAdded) {
      const added = { ...task, _isAdded: true, due_date: dueDate };
      this.targetTasks = [added, ...this.targetTasks];
    } else {
      task.due_date = dueDate;
    }
    this.selectionTick.set(this.selectionTick() + 1);
  }

  onUnifiedTaskFileUpload(event: any, task: any): void {
    let target = task;
    if (!task._isAdded) {
      target = { ...task, _isAdded: true };
      this.targetTasks = [target, ...this.targetTasks];
      this.selectionTick.set(this.selectionTick() + 1);
    }
    this.onSelectedTaskFileUpload(event, target);
  }

  applySubDeptToVisibleAdded(deptId: any): void {
    this.bulkSelectedSubDeptId.set(deptId);
    const visibleIds = new Set(this.visibleAddedTasks().map(t => t.id));
    if (visibleIds.size === 0) return;

    this.targetTasks = this.targetTasks.map(t =>
      visibleIds.has(t.id) ? { ...t, sub_dept_id: deptId } : t
    );
    this.selectionTick.set(this.selectionTick() + 1);

    if (deptId !== null && deptId !== undefined) {
      this.ensureBranchInSelectedBranches(deptId);
    }

    const deptName = (deptId === null || deptId === undefined)
      ? 'My Own Department'
      : (this.branches().find(b => b.id === deptId)?.name || 'Selected Sub-Department');

    this.messageService.add({
      severity: 'success',
      summary: 'Assigned',
      detail: `Assigned "${deptName}" to ${visibleIds.size} task(s).`,
      life: 2500
    });
  }

  applyDaysToVisibleAdded(days: number): void {
    const visibleIds = new Set(this.visibleAddedTasks().map(t => t.id));
    if (visibleIds.size === 0) return;
    this.activeDueDaysPreset.set(days);
    const d = new Date();
    d.setDate(d.getDate() + days);
    const dateStr = d.toISOString().split('T')[0];

    this.targetTasks = this.targetTasks.map(t =>
      visibleIds.has(t.id) ? { ...t, due_date: dateStr } : t
    );
    this.selectionTick.set(this.selectionTick() + 1);

    this.messageService.add({
      severity: 'success',
      summary: 'Last Date Updated',
      detail: `Set due date to ${dateStr} (+${days} days) for ${visibleIds.size} task(s).`,
      life: 2500
    });
  }

  applyCustomDueDateToVisibleAdded(dateVal: any): void {
    const dateStr = this.toDateString(dateVal);
    if (!dateStr) return;
    const visibleIds = new Set(this.visibleAddedTasks().map(t => t.id));
    if (visibleIds.size === 0) return;
    this.bulkSelectedDueDate.set(dateStr);
    this.activeDueDaysPreset.set(null);

    this.targetTasks = this.targetTasks.map(t =>
      visibleIds.has(t.id) ? { ...t, due_date: dateStr } : t
    );
    this.selectionTick.set(this.selectionTick() + 1);

    this.messageService.add({
      severity: 'success',
      summary: 'Last Date Updated',
      detail: `Set due date to ${dateStr} for ${visibleIds.size} task(s).`,
      life: 2500
    });
  }

  filteredAvailableTasks = computed(() => {
    const list = this.availableTasks();
    const search = (this.availableSearchText() || '').toLowerCase().trim();
    const header = this.availableHeaderFilter();

    return list.filter(t => {
      if (header && t.header_name !== header) return false;
      if (!search) return true;
      const desc = (t.description || '').toLowerCase();
      const hName = (t.header_name || '').toLowerCase();
      const auth = (t.authority_name || '').toLowerCase();
      const prio = (t.priority || '').toLowerCase();
      return desc.includes(search) || hName.includes(search) || auth.includes(search) || prio.includes(search);
    });
  });

  filteredSelectedTasks = computed(() => {
    this.selectionTick();
    const list = this.targetTasks;
    const search = (this.selectedSearchText() || '').toLowerCase().trim();
    if (!search) return list;

    return list.filter(t => {
      const desc = (t.description || '').toLowerCase();
      const hName = (t.header_name || '').toLowerCase();
      const auth = (t.authority_name || '').toLowerCase();
      const prio = (t.priority || '').toLowerCase();
      return desc.includes(search) || hName.includes(search) || auth.includes(search) || prio.includes(search);
    });
  });

  addAllAvailableTasks(): void {
    const toAdd = this.filteredAvailableTasks();
    if (toAdd.length === 0) return;
    const currentBulkDept = this.bulkSelectedSubDeptId();
    const tasksToAdd = currentBulkDept !== null && currentBulkDept !== undefined
      ? toAdd.map(t => ({ ...t, sub_dept_id: t.sub_dept_id ?? currentBulkDept }))
      : toAdd;
    this.targetTasks = [...tasksToAdd, ...this.targetTasks];
    this.selectionTick.set(this.selectionTick() + 1);
    this.mapTasksTab.set('selected');
  }

  removeAllSelectedTasks(): void {
    this.targetTasks = [];
    this.mapTasksTab.set('selected');
    this.unifiedViewFilter.set('all');
    this.availableSearchText.set('');
    this.availableHeaderFilter.set(null);
    this.bulkSelectedSubDeptId.set(null);
    this.bulkSelectedDueDate.set('');
    this.activeDueDaysPreset.set(null);
    this.clearCheckedTasks();
    this.selectionTick.set(this.selectionTick() + 1);
  }

  addSingleTask(task: any): void {
    if (!task) return;
    const currentBulkDept = this.bulkSelectedSubDeptId();
    const taskToAdd = (currentBulkDept !== null && currentBulkDept !== undefined && (task.sub_dept_id === undefined || task.sub_dept_id === null))
      ? { ...task, sub_dept_id: currentBulkDept }
      : task;
    this.targetTasks = [taskToAdd, ...this.targetTasks];
    this.selectionTick.set(this.selectionTick() + 1);
  }

  removeSingleTask(task: any): void {
    if (!task) return;
    this.targetTasks = this.targetTasks.filter(t => t.id !== task.id);
    if (this.checkedTaskIds().has(task.id)) {
      const set = new Set(this.checkedTaskIds());
      set.delete(task.id);
      this.checkedTaskIds.set(set);
    }
    this.selectionTick.set(this.selectionTick() + 1);
  }

  // Selected Task Reference Document Upload Signals & Methods
  uploadingTaskId = signal<number | string | null>(null);

  onSelectedTaskFileUpload(event: any, task: any): void {
    const file = event.target?.files?.[0];
    if (!file) return;

    this.uploadingTaskId.set(task.id);
    this.api.uploadTaskFile(file).subscribe({
      next: (res) => {
        this.uploadingTaskId.set(null);
        task.file_url = res.file_url;
        task.file_name = res.filename || file.name;

        // Persist to compliance_task in database if task has a valid number id
        if (task.id && typeof task.id === 'number') {
          this.api.updateTaskDescription(task.id, {
            description: task.description,
            header_id: task.header_id,
            priority: task.priority,
            file_url: res.file_url
          }).subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Document Attached',
                detail: `Reference document attached to task.`
              });
            },
            error: () => {
              this.messageService.add({
                severity: 'info',
                summary: 'Document Attached',
                detail: `Document attached to selected task.`
              });
            }
          });
        } else {
          this.messageService.add({
            severity: 'success',
            summary: 'Document Attached',
            detail: `Document attached to selected task.`
          });
        }
        this.selectionTick.set(this.selectionTick() + 1);
      },
      error: (err) => {
        this.uploadingTaskId.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Upload Failed',
          detail: err?.error?.message || 'Failed to upload document.'
        });
      }
    });
  }

  removeTaskFile(task: any): void {
    task.file_url = null;
    task.file_name = null;
    if (task.id && typeof task.id === 'number') {
      this.api.updateTaskDescription(task.id, {
        description: task.description,
        header_id: task.header_id,
        priority: task.priority,
        file_url: '__REMOVE__'
      }).subscribe();
    }
    this.selectionTick.set(this.selectionTick() + 1);
  }

  downloadTaskFile(fileUrl: string | null | undefined, fileName?: string): void {
    if (!fileUrl) return;
    this.api.downloadFile(fileUrl, fileName || this.cleanFileName(fileUrl));
  }

  cleanFileName(urlOrName?: string | null): string {
    if (!urlOrName) return 'Document';
    try {
      const normalized = urlOrName.replace(/\\/g, '/');
      const parts = normalized.split('/');
      const last = parts[parts.length - 1];
      const clean = last.split('?')[0];
      let decoded = decodeURIComponent(clean);
      decoded = decoded.replace(/^\d{10,14}[-_]/, '');
      decoded = decoded.replace(/_[0-9a-fA-F]{8,32}(\.[a-zA-Z0-9]+)$/, '$1');
      decoded = decoded.replace(/_[0-9a-fA-F]{8,32}$/, '');
      return decoded || 'Document';
    } catch {
      return urlOrName;
    }
  }

  getPrioritySeverity(priority: string | undefined): 'danger' | 'warn' | 'info' | 'secondary' {
    const p = (priority || '').toUpperCase();
    if (p === 'HIGH' || p === 'CRITICAL') return 'danger';
    if (p === 'MEDIUM' || p === 'MODERATE') return 'warn';
    if (p === 'LOW') return 'info';
    return 'secondary';
  }

  availableTaskColumns = computed<TableColumn[]>(() => {
    const isInternal = this.newTaskSetType() === 'INTERNAL';
    const cols: TableColumn[] = [
      { field: 'description', header: 'Description', type: 'text' },
      { field: 'priority', header: 'Priority', type: 'badge', width: '100px' }
    ];
    if (isInternal) {
      cols.splice(1, 0, { field: 'header_name', header: 'Task Header', type: 'text', width: '130px' });
      cols.push({ field: 'authority_name', header: 'Authority', type: 'text', width: '130px' });
    }
    cols.push({ field: 'add', actionName: 'add', header: 'Add', type: 'action', actionIcon: 'pi pi-arrow-right', width: '70px', align: 'center', cssClass: 'text-primary' });
    return cols;
  });

  selectedTaskColumns = computed<TableColumn[]>(() => {
    const isInternal = this.newTaskSetType() === 'INTERNAL';
    const cols: TableColumn[] = [
      { field: 'remove', actionName: 'remove', header: 'Remove', type: 'action', actionIcon: 'pi pi-times', width: '70px', align: 'center', cssClass: 'text-red-500' },
      { field: 'description', header: 'Description', type: 'text' },
      { field: 'priority', header: 'Priority', type: 'badge', width: '100px' }
    ];
    if (isInternal) {
      cols.splice(2, 0, { field: 'header_name', header: 'Task Header', type: 'text', width: '130px' });
      cols.push({ field: 'authority_name', header: 'Authority', type: 'text', width: '130px' });
      cols.push({ field: 'due_date', header: 'Due Date', type: 'date_input', width: '160px' });
    } else {
      cols.push({ field: 'due_date', header: 'Due Date', type: 'date_input', width: '160px' });
    }
    return cols;
  });

  activeDueDaysPreset = signal<number | null>(null);
  bulkSelectedSubDeptId = signal<any>(null);
  bulkSelectedDueDate = signal<string>('');

  // Checkbox multi-select for target tasks
  checkedTaskIds = signal<Set<number>>(new Set());
  checkedTaskCount = computed(() => this.checkedTaskIds().size);
  groupSelectedSubDeptId = signal<any>(null);

  isTaskChecked(id: number): boolean {
    return this.checkedTaskIds().has(id);
  }

  toggleTaskCheck(id: number): void {
    const set = new Set(this.checkedTaskIds());
    if (set.has(id)) {
      set.delete(id);
    } else {
      set.add(id);
    }
    this.checkedTaskIds.set(set);
  }

  isAllSelectedTasksChecked(): boolean {
    const visible = this.filteredSelectedTasks();
    if (!visible || visible.length === 0) return false;
    const set = this.checkedTaskIds();
    return visible.every(t => set.has(t.id));
  }

  toggleAllSelectedTasksCheck(): void {
    const visible = this.filteredSelectedTasks();
    if (!visible || visible.length === 0) return;
    const set = new Set(this.checkedTaskIds());
    const allChecked = visible.every(t => set.has(t.id));
    if (allChecked) {
      visible.forEach(t => set.delete(t.id));
    } else {
      visible.forEach(t => set.add(t.id));
    }
    this.checkedTaskIds.set(set);
  }

  clearCheckedTasks(): void {
    this.checkedTaskIds.set(new Set());
    this.groupSelectedSubDeptId.set(null);
  }

  ensureBranchInSelectedBranches(deptId: any): void {
    if (!deptId) return;
    const numId = Number(deptId);
    const matchingBranch = (this.branches() || []).find((b: any) => Number(b.id) === numId);
    if (matchingBranch && !this.selectedBranches.some((b: any) => Number(b.id) === numId)) {
      this.selectedBranches = [...this.selectedBranches, matchingBranch];
    }
  }

  applyGroupSubDeptToCheckedTasks(deptId: any): void {
    const checkedIds = this.checkedTaskIds();
    if (!checkedIds || checkedIds.size === 0) return;

    this.groupSelectedSubDeptId.set(deptId);

    this.targetTasks = this.targetTasks.map(t => {
      if (checkedIds.has(t.id)) {
        return {
          ...t,
          sub_dept_id: deptId
        };
      }
      return t;
    });
    this.selectionTick.set(this.selectionTick() + 1);

    if (deptId !== null && deptId !== undefined) {
      this.ensureBranchInSelectedBranches(deptId);
    }

    const deptName = (deptId === null || deptId === undefined)
      ? 'Direct (Self)'
      : (this.branches().find((b: any) => Number(b.id) === Number(deptId))?.name || 'Selected Department');

    const count = checkedIds.size;
    this.messageService.add({
      severity: 'success',
      summary: 'Group Assigned',
      detail: `Assigned "${deptName}" to ${count} task(s) and synced with Task Set branches.`,
      life: 3000
    });

    this.clearCheckedTasks();
  }

  onTaskSubDeptChanged(task: any, deptId: any): void {
    task.sub_dept_id = deptId;
    if (deptId !== null && deptId !== undefined) {
      this.ensureBranchInSelectedBranches(deptId);
    }
    this.selectionTick.set(this.selectionTick() + 1);
  }

  applyDaysToSelectedTasks(days: number): void {
    const checkedIds = this.checkedTaskIds();
    this.activeDueDaysPreset.set(days);
    const d = new Date();
    d.setDate(d.getDate() + days);
    const dateStr = d.toISOString().split('T')[0];

    if (checkedIds.size > 0) {
      this.targetTasks = this.targetTasks.map(t => {
        if (checkedIds.has(t.id)) {
          return { ...t, due_date: dateStr };
        }
        return t;
      });
      this.selectionTick.set(this.selectionTick() + 1);
      this.messageService.add({
        severity: 'success',
        summary: 'Due Date Applied',
        detail: `Applied +${days} days (${dateStr}) to ${checkedIds.size} checked task(s).`,
        life: 2500
      });
    } else {
      this.applyDaysToAllSelectedTasks(days);
    }
  }

  applyCustomDueDateToSelected(dateVal: any): void {
    const dateStr = this.toDateString(dateVal);
    if (!dateStr) return;
    this.bulkSelectedDueDate.set(dateStr);
    this.activeDueDaysPreset.set(null);
    const checkedIds = this.checkedTaskIds();

    if (checkedIds.size > 0) {
      this.targetTasks = this.targetTasks.map(t => {
        if (checkedIds.has(t.id)) {
          return { ...t, due_date: dateStr };
        }
        return t;
      });
      this.selectionTick.set(this.selectionTick() + 1);
      this.messageService.add({
        severity: 'success',
        summary: 'Due Date Applied',
        detail: `Applied due date (${dateStr}) to ${checkedIds.size} checked task(s).`,
        life: 2500
      });
    } else {
      this.applyCustomDueDateToAll(dateVal);
    }
  }

  removeCheckedTasks(): void {
    const checkedIds = this.checkedTaskIds();
    if (checkedIds.size === 0) return;
    this.targetTasks = this.targetTasks.filter(t => !checkedIds.has(t.id));
    this.selectionTick.set(this.selectionTick() + 1);
    this.clearCheckedTasks();
  }

  applyBulkSubDeptToSelectedTasks(deptId: any): void {
    this.bulkSelectedSubDeptId.set(deptId);
    this.targetTasks = this.targetTasks.map(t => ({
      ...t,
      sub_dept_id: deptId
    }));
    this.selectionTick.set(this.selectionTick() + 1);

    if (deptId !== null && deptId !== undefined) {
      this.ensureBranchInSelectedBranches(deptId);
    }

    const deptName = (deptId === null || deptId === undefined)
      ? 'Direct (Self)'
      : (this.branches().find(b => b.id === deptId)?.name || 'Selected Sub-Department');

    this.messageService.add({
      severity: 'success',
      summary: 'Assignee Applied to All',
      detail: `Assigned "${deptName}" to all ${this.targetTasks.length} selected tasks and synced with Task Set branches. Individual tasks can still be adjusted below.`,
      life: 3000
    });
  }

  applyCustomDueDateToAll(dateVal: any): void {
    const dateStr = this.toDateString(dateVal);
    if (!dateStr) return;
    this.bulkSelectedDueDate.set(dateStr);
    this.activeDueDaysPreset.set(null);
    this.targetTasks = this.targetTasks.map(t => ({
      ...t,
      due_date: dateStr
    }));
    this.selectionTick.set(this.selectionTick() + 1);
    this.messageService.add({
      severity: 'success',
      summary: 'Due Date Applied',
      detail: `Applied due date (${dateStr}) to all ${this.targetTasks.length} selected tasks.`,
      life: 2500
    });
  }

  applyDaysToAllSelectedTasks(days: number) {
    this.activeDueDaysPreset.set(days);
    const d = new Date();
    d.setDate(d.getDate() + days);
    const dateStr = d.toISOString().split('T')[0];
    this.targetTasks = this.targetTasks.map(t => ({
      ...t,
      due_date: dateStr
    }));
    this.selectionTick.set(this.selectionTick() + 1);
    this.messageService.add({
      severity: 'success',
      summary: 'Due Date Applied',
      detail: `Applied +${days} days (${dateStr}) to all ${this.targetTasks.length} selected tasks.`,
      life: 2500
    });
  }

  onAvailableTaskAction(event: { name: string, row: any }) {
    if (event.name === 'add') {
      this.addSingleTask(event.row);
    }
  }

  onSelectedTaskAction(event: { name: string, row: any }) {
    if (event.name === 'remove') {
      this.removeSingleTask(event.row);
    }
  }

  // Assigning
  branches = signal<any[]>([]);
  selectedBranches: any[] = [];
  branchDropdownOptions = computed(() => {
    const list = this.branches() || [];
    return [
      { label: 'Direct (Self)', value: null },
      ...list.map((b: any) => ({ label: b.name, value: b.id }))
    ];
  });
  isBranchUser = computed(() => {
    const role = String(this.auth.currentUser()?.role || '').toUpperCase();
    return ['BRANCH_USER', 'BRANCH', 'DEPARTMENT', 'SUB_DEPARTMENT', 'BRANCH USER'].includes(role);
  });
showDeptColumn = computed(() => {
  return this.isBranchUser();
  });

  proposedDate = signal<Date | null>(null);
  parentPage: number | null = null;
  parentLimit: number | null = null;
  cameFromCirculars = signal<boolean>(false);
  cameFromTasks = signal<boolean>(false);

  private auth = inject(AuthService);

  canAccessTaskSets = computed(() => {
    const role = String(this.auth.currentUser()?.role || '').toLowerCase();
    return role !== 'cco' || this.api.canCcoAccessTaskSets();
  });

  constructor(private api: ComplianceApiService, private messageService: MessageService, private confirmationService: ConfirmationService, private route: ActivatedRoute, private router: Router) {}

  private parseToDate(val: any): Date | null {
    if (!val) return null;
    if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return null;
      const parts = trimmed.split('T')[0].split('-');
      if (parts.length === 3 && parts[0].length === 4) {
        return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      }
      const d = new Date(trimmed);
      return isNaN(d.getTime()) ? null : d;
    }
    return null;
  }

  private toDateString(val: any): string {
    if (!val) return '';
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return '';
      return trimmed.split('T')[0];
    }
    if (val instanceof Date && !isNaN(val.getTime())) {
      const year = val.getFullYear();
      const month = String(val.getMonth() + 1).padStart(2, '0');
      const day = String(val.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    return '';
  }

  onTaskTableAction(event: any) {
    // Other task table actions if any
  }

  goBackToCirculars() {
    const queryParams: any = {};
    const circularId = this.selectedCircularFilter();
    if (circularId) {
      queryParams.highlight_id = circularId;
    }
    if (this.parentPage) {
      queryParams.page = this.parentPage;
    }
    if (this.parentLimit) {
      queryParams.limit = this.parentLimit;
    }
    this.router.navigate(['/circulars'], { queryParams });
  }

  goBackToTasks() {
    const queryParams: any = {};
    const circularId = this.selectedCircularFilter();
    if (circularId) {
      queryParams.circular_id = circularId;
    }
    if (this.parentPage) {
      queryParams.parent_page = this.parentPage;
    }
    if (this.parentLimit) {
      queryParams.parent_limit = this.parentLimit;
    }
    this.router.navigate(['/tasks'], { queryParams });
  }

  ngOnInit() {
    if (!this.canAccessTaskSets()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Access Restricted',
        detail: 'Task Set management is not enabled for CCO role in this institution configuration.',
        life: 5000
      });
      this.router.navigate(['/home']);
      return;
    }

    this.loadData();
    this.api.getApprovedTasks({ limit: 1000 }).subscribe(res => {
      const incoming = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      const existing = this.rawTasks() || [];
      if (existing.length === 0) {
        this.rawTasks.set(incoming);
      } else {
        const seen = new Set(existing.map((t: any) => t.id));
        this.rawTasks.set([...existing, ...incoming.filter((t: any) => !seen.has(t.id))]);
      }
    });
    this.loadBranches();
    this.loadAuthorities();
    this.api.getTaskHeaders().subscribe(data => this.taskHeaders.set(data || []));
    this.api.getAuditAreas().subscribe(data => this.auditAreas.set(data || []));

    // Auto-apply circular filter if navigated from Circular Master / Tasks
    this.route.queryParamMap.subscribe(params => {
      const circularId = params.get('circular_id');
      const cameFromTasks = params.get('came_from_tasks');
      const openCreate = params.get('open_create') === '1' || params.get('open_create') === 'true';
      const parentPage = params.get('parent_page');
      const parentLimit = params.get('parent_limit');

      this.parentPage = parentPage ? +parentPage : null;
      this.parentLimit = parentLimit ? +parentLimit : null;

      if (circularId) {
        const cId = +circularId;
        this.selectedCircularFilter.set(cId);
        this.cameFromCirculars.set(true);
        this.cameFromTasks.set(cameFromTasks === 'true' || cameFromTasks === '1');
        this.loadCirculars();
        this.api.getCircularById(cId).subscribe({
          next: (data) => {
            this.currentCircular.set(data);
            if (data) {
              // Ensure the circular exists in the dropdown list even if outside the first 1000
              const curList = this.circulars() || [];
              if (!curList.some((c: any) => Number(c.id) === Number(data.id))) {
                this.circulars.set([data, ...curList]);
              }
              const curOpts = this.circularFilterOptions() || [];
              if (!curOpts.some((o: any) => Number(o.value) === Number(data.id))) {
                const label = data.reference_no ? `${data.reference_no} - ${data.title}` : data.title;
                this.circularFilterOptions.set([{ label, value: data.id }, ...curOpts]);
              }
              if (openCreate) {
                this.newTaskSetCircularId.set(Number(data.id));
                this.formCircularFilter.set(Number(data.id));
                if (data.authority_id) {
                  this.newTaskSetAuthorityId.set(Number(data.authority_id));
                }
                if (data.title && !this.newTaskSetName()) {
                  this.newTaskSetName.set(data.title);
                }
              }
            }
          },
          error: (err) => console.error('Failed to load circular details in task sets:', err)
        });

        if (openCreate) {
          this.openCreateModal();
          this.newTaskSetType.set('REGULAR');
          this.newTaskSetCircularId.set(cId);
          this.formCircularFilter.set(cId);
          this.api.getApprovedTasks({ circular_id: cId, limit: 1000 }).subscribe({
            next: (res: any) => {
              const rows = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
              if (rows.length > 0) {
                const others = (this.rawTasks() || []).filter((t: any) => Number(t.circular_id) !== cId);
                this.rawTasks.set([...rows, ...others]);
              }
            },
            error: () => {}
          });
        }
      } else {
        this.selectedCircularFilter.set(null);
        this.cameFromCirculars.set(false);
        this.cameFromTasks.set(false);
        this.currentCircular.set(null);
      }
    });
  }

  loadBranches() {
    this.api.getBranches().subscribe(data => {
      const allBranches = data || [];
      const user = this.auth.currentUser();
      const userRole = String(user?.role || '').toUpperCase();
      const userBranchId = user?.branch_id ?? user?.branchId;

      let managed: any[] = [];

      if (['BRANCH_USER', 'BRANCH', 'DEPARTMENT', 'SUB_DEPARTMENT'].includes(userRole)) {
        // For branch/department users, strictly show ONLY sub-departments belonging to their department
        const mySubDepts = allBranches.filter((b: any) => userBranchId && String(b.parent_id) === String(userBranchId));
        managed = mySubDepts;
      } else {
        // Filter out sub-departments: show only top-level departments and branches for Admin/CO/CCO
        const topLevelBranches = allBranches.filter((b: any) => !b.parent_id);
        managed = topLevelBranches;

        if (user && userRole === 'CO') {
          const userMapped = topLevelBranches.filter((b: any) => String(b.co_user_id) === String(user.id));
          if (userMapped.length > 0) {
            managed = userMapped;
          } else if (user.managed_branch_ids && user.managed_branch_ids.length > 0) {
            const ids = new Set(user.managed_branch_ids);
            const filtered = topLevelBranches.filter((b: any) => ids.has(b.id));
            if (filtered.length > 0) managed = filtered;
          }
        } else if (user && userRole === 'CCO') {
          const userMapped = topLevelBranches.filter((b: any) => String(b.cco_user_id) === String(user.id));
          if (userMapped.length > 0) {
            managed = userMapped;
          } else if (user.managed_branch_ids && user.managed_branch_ids.length > 0) {
            const ids = new Set(user.managed_branch_ids);
            const filtered = topLevelBranches.filter((b: any) => ids.has(b.id));
            if (filtered.length > 0) managed = filtered;
          }
        }
      }

      const enriched = managed.map((b: any) => ({
        ...b,
        name: b.name,
        raw_name: b.name
      })).sort((a: any, b: any) => a.name.localeCompare(b.name));

      this.branches.set(enriched);
    });
  }

  loadData(isRefresh = false) {
    this.loading.set(true);
    if (isRefresh) {
      this.api.getApprovedTasks({ limit: 1000 }).subscribe(res => this.rawTasks.set(res.data));
      this.loadBranches();
      this.loadAuthorities();
    }

    this.api.getTaskSets().subscribe({
      next: (data) => {
        const mapped = data.map((row: any) => {
          const rawRole = (row.created_by_role || row.creator_role || '').toUpperCase();
          const rawName = row.created_by_username || row.created_by_name || row.creator_name || (row.created_by ? `User #${row.created_by}` : '');
          const isInternal = (row.type || 'REGULAR') === 'INTERNAL';
          const isExplicitBranch = ['BRANCH_USER', 'BRANCH', 'DEPARTMENT', 'SUB_DEPARTMENT', 'BRANCH USER'].includes(rawRole) || rawName.toLowerCase().includes('branch') || rawName.toLowerCase().includes('department') || rawName.toLowerCase().includes('it_dept');
          const isCCO = rawRole === 'CCO' || rawName.toLowerCase().includes('cco');

          let originTag = 'CO';
          if (isInternal) {
            originTag = 'Branch';
          } else if (isCCO) {
            originTag = 'CCO';
          } else if (isExplicitBranch) {
            originTag = 'Branch';
          } else {
            originTag = 'CO';
          }

          const createdByDisplay = rawName ? `${rawName} (${originTag})` : originTag;
          return {
            ...row,
            origin_tag: originTag,
            type: row.type || 'REGULAR',
            circular_title: isInternal
              ? (row.authority_name ? `Authority: ${row.authority_name}` : 'Internal / Operational')
              : (row.circular_title || '-'),
            branch_names: row.branch_names || '—',
            created_by_username: createdByDisplay,
            frequency: this.frequencyMap[row.frequency] ?? row.frequency
          };
        });
        this.taskSets.set(mapped);
        this.loading.set(false);
        if (isRefresh) {
          this.messageService.add({ severity: 'info', summary: 'Refreshed', detail: 'Task sets list refreshed', life: 2500 });
        }
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load task sets' });
      }
    });
  }

  ensureCircularsLoaded() {
    if (!this.circulars() || this.circulars().length === 0) {
      this.loadCirculars();
    }
  }

  loadCirculars() {
    this.api.getCirculars({ limit: 1000 }).subscribe(res => {
      const list = Array.isArray(res?.data) ? res.data : [];
      const active = this.currentCircular();
      const merged = active && !list.some((c: any) => Number(c.id) === Number(active.id))
        ? [active, ...list]
        : list;
      this.circulars.set(merged);
      this.circularFilterOptions.set(
        merged.map((c: any) => ({
          label: c.reference_no ? `${c.reference_no} - ${c.title}` : c.title,
          value: c.id
        }))
      );
    });
  }

  ensureAuthoritiesLoaded() {
    if (!this.authorities() || this.authorities().length === 0) {
      this.loadAuthorities();
    }
  }

  loadAuthorities() {
    this.api.getAuthorities().subscribe({
      next: (data) => {
        this.authorities.set(data || []);
      },
      error: (err) => {
        console.error('Failed to load authorities in task sets:', err);
      }
    });
  }

  onTypeChange(type: any) {
    this.targetTasks = [];
    this.newTaskSetFrequency.set('');  // reset frequency so schedule fields re-evaluate
    if (type === 'INTERNAL') {
      this.ensureAuthoritiesLoaded();
      this.newTaskSetCircularId.set(null);
      this.formCircularFilter.set(null);
      // clear REGULAR-only date fields
      this.newTaskSetEndDate.set(null);
      this.internalPreviousTasksLoaded.set(false);
    } else if (type === 'REGULAR') {
      this.ensureCircularsLoaded();
      this.newTaskSetAuthorityId.set(null);
      // clear INTERNAL-only fields
      this.resetInternalFields();
    }
    this.selectionTick.set(this.selectionTick() + 1);
  }

  private resetInternalFields() {
    this.newTaskSetReferenceNo.set('');
    this.newTaskSetReportingTime.set('');
    this.newTaskSetDueTime.set('');
    this.newTaskSetReportingDayOfWeek.set(null);
    this.newTaskSetDueDayOfWeek.set(null);
    this.newTaskSetReportingDaysOfMonth.set('');
    this.newTaskSetDueDaysOfMonth.set('');
    this.newTaskSetReportingSchedule.set('');
    this.newTaskSetDueSchedule.set('');
  }

  openCreateModal() { // Kept method name since html uses it, but it opens the form drawer
    this.isDrawerFullScreen.set(true);
    this.isEditMode = false;
    this.selectedTaskSet = null;
    this.clearCheckedTasks();
    this.activeDueDaysPreset.set(null);
    this.bulkSelectedSubDeptId.set(null);
    this.bulkSelectedDueDate.set('');
    this.newTaskSetType.set('REGULAR');
    this.newTaskSetName.set('');
    this.newTaskSetAuthorityId.set(null);
    this.newTaskSetCircularId.set(null);
    this.formCircularFilter.set(null);
    this.newTaskSetStartDate.set(null);
    this.newTaskSetEndDate.set(null);
    this.newTaskSetFrequency.set('');
    this.resetInternalFields();
    this.targetTasks = [];
    this.mapTasksTab.set('available');
    this.unifiedViewFilter.set('all');
    this.availableSearchText.set('');
    this.availableHeaderFilter.set(null);
    this.sessionCreatedTasks.set([]);
    this.internalPreviousTasksLoaded.set(false);
    if (this.isBranchUser()) {
      this.selectedBranches = [];
    } else if (this.branches().length === 1) {
      this.selectedBranches = [this.branches()[0]];
    } else {
      this.selectedBranches = [];
    }
    this.proposedDate.set(null);
    this.showBranchAssignment.set(true);

    // Clean any previous task due dates
    const cleanTasks = (this.rawTasks() || []).map((t: any) => ({
      ...t,
      due_date: null
    }));
    this.rawTasks.set(cleanTasks);

    // Open drawer immediately for instant response
    this.showFormDrawer.set(true);

    if (!this.rawTasks() || this.rawTasks().length === 0) {
      this.api.getApprovedTasks({ limit: 1000 }).subscribe(res => {
        const incoming = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
        const existing = this.rawTasks() || [];
        if (existing.length === 0) {
          this.rawTasks.set(incoming);
        } else {
          const seen = new Set(existing.map((t: any) => t.id));
          this.rawTasks.set([...existing, ...incoming.filter((t: any) => !seen.has(t.id))]);
        }
      });
    }
  }

  getFrequencyKeyByLabel(label: string): string {
    const entry = Object.entries(this.frequencyMap).find(([_, val]) => val === label);
    return entry ? entry[0] : label;
  }

  openFormDrawer(row: any) {
    this.isDrawerFullScreen.set(true);
    this.isEditMode = true;
    this.selectedTaskSet = row;
    this.clearCheckedTasks();
    this.sessionCreatedTasks.set([]);
    this.internalPreviousTasksLoaded.set(true);
    this.newTaskSetType.set(row.type || 'REGULAR');
    if ((row.type || 'REGULAR') === 'INTERNAL') {
      this.ensureAuthoritiesLoaded();
    }
    this.newTaskSetName.set(row.name || '');
    this.newTaskSetCircularId.set(row.circular_id || null);
    this.newTaskSetAuthorityId.set(row.authority_id || null);
    this.formCircularFilter.set(row.circular_id || null);

    const rawStartDate = row.start_date || row.startDate;
    const rawEndDate = row.end_date || row.endDate || row.due_date || row.dueDate;
    this.newTaskSetStartDate.set(this.parseToDate(rawStartDate));
    this.newTaskSetEndDate.set(this.parseToDate(rawEndDate));

    this.newTaskSetFrequency.set(this.getFrequencyKeyByLabel(row.frequency || ''));
    // INTERNAL & REGULAR schedule fields
    this.newTaskSetReferenceNo.set(row.reference_no || '');
    this.newTaskSetReportingTime.set(row.reporting_time || '');
    this.newTaskSetDueTime.set(row.due_time || '');
    this.newTaskSetAssignmentTime.set(row.assignment_time || '');
    this.newTaskSetReportingDayOfWeek.set(row.reporting_day_of_week || null);
    this.newTaskSetDueDayOfWeek.set(row.due_day_of_week || null);
    this.newTaskSetAssignmentDayOfWeek.set(row.assignment_day_of_week || null);
    this.newTaskSetReportingDaysOfMonth.set(row.reporting_days_of_month || '');
    this.newTaskSetDueDaysOfMonth.set(row.due_days_of_month || '');
    this.newTaskSetAssignmentDaysOfMonth.set(row.assignment_days_of_month || '');
    this.newTaskSetReportingSchedule.set(row.reporting_schedule || '');
    this.newTaskSetDueSchedule.set(row.due_schedule || '');
    this.newTaskSetAssignmentSchedule.set(row.assignment_schedule || '');
    this.selectedBranches = [];
    this.targetTasks = [];
    this.mapTasksTab.set('selected');
    this.unifiedViewFilter.set('all');
    this.availableSearchText.set('');
    this.availableHeaderFilter.set(null);
    this.bulkSelectedSubDeptId.set(null);
    this.bulkSelectedDueDate.set('');
    this.selectionTick.set(this.selectionTick() + 1);
    this.showBranchAssignment.set(true);
    this.proposedDate.set(null);
    this.loadBranches();

    // Open drawer immediately for instant response
    this.loadingFormDetails.set(true);
    this.showFormDrawer.set(true);

    this.api.getTaskSet(row.id).subscribe({
      next: (details) => {
        if (!details) {
          this.loadingFormDetails.set(false);
          return;
        }

        // Ensure dates are populated from full task set details if missing in row summary
        const detailsStartDate = details.start_date || details.startDate || rawStartDate;
        const detailsEndDate = details.end_date || details.endDate || details.due_date || details.dueDate || rawEndDate;
        if (detailsStartDate) {
          this.newTaskSetStartDate.set(this.parseToDate(detailsStartDate));
        }
        if (detailsEndDate) {
          this.newTaskSetEndDate.set(this.parseToDate(detailsEndDate));
        }

        const dateMap = new Map<number, string>();
        const subDeptMap = new Map<number, number | null>();
        (details.tasks || []).forEach((t: any) => {
          const dStr = this.toDateString(t.due_date);
          dateMap.set(t.id, dStr);
          subDeptMap.set(t.id, t.sub_dept_id || t.branch_id || null);
        });

        const mappedIds = new Set((details.tasks || []).map((t: any) => t.id));
        const mappedBranchIds = new Set((details.branches || []).map((b: any) => b.id));

        const applyMappedTasks = (tasksToMap: any[]) => {
          const mappedRawTasks = (tasksToMap || []).map((t: any) => {
            const rawVal = dateMap.get(t.id);
            const subDeptVal = subDeptMap.get(t.id);
            return {
              ...t,
              due_date: rawVal || this.toDateString(t.due_date) || '',
              sub_dept_id: subDeptVal ?? t.sub_dept_id ?? null
            };
          });
          this.rawTasks.set(mappedRawTasks);

          // Build selected tasks list from details.tasks enriched with raw task properties
          const selected = (details.tasks || []).map((t: any) => {
            const rawVal = dateMap.get(t.id);
            const subDeptVal = subDeptMap.get(t.id);
            const existingRaw = mappedRawTasks.find((rt: any) => rt.id === t.id);
            return {
              ...(existingRaw || t),
              due_date: rawVal || this.toDateString(t.due_date) || '',
              sub_dept_id: subDeptVal ?? t.sub_dept_id ?? t.branch_id ?? null
            };
          });

          this.targetTasks = selected.length > 0 ? selected : mappedRawTasks.filter((t: any) => mappedIds.has(t.id));
          if (this.targetTasks.length > 0) {
            const firstDept = this.targetTasks[0].sub_dept_id;
            const allSameDept = this.targetTasks.every((t: any) => t.sub_dept_id === firstDept);
            if (allSameDept && firstDept !== undefined) {
              this.bulkSelectedSubDeptId.set(firstDept);
            }
          }
          this.selectedBranches = this.branches().filter((b: any) => mappedBranchIds.has(b.id));
          this.selectionTick.set(this.selectionTick() + 1);
          this.loadingFormDetails.set(false);
        };

        const currentTasks = this.rawTasks();
        if (currentTasks && currentTasks.length > 0) {
          applyMappedTasks(currentTasks);
        } else {
          this.api.getApprovedTasks({ limit: 1000 }).subscribe({
            next: (res) => {
              applyMappedTasks(res?.data || []);
            },
            error: () => {
              applyMappedTasks(details.tasks || []);
            }
          });
        }

        // Also query active assignment tasks for this task set to recover sub-department delegations
        this.api.getAssignments({ task_set_id: row.id, limit: 10 }).subscribe({
          next: (asgRes) => {
            const asgs = asgRes?.data || (Array.isArray(asgRes) ? asgRes : []);
            const targetAsg = asgs.find((a: any) => Number(a.task_set_id) === Number(row.id)) || asgs[0];
            if (targetAsg && targetAsg.id) {
              this.api.getAssignmentTasks(targetAsg.id).subscribe({
                next: (asgTasks) => {
                  let changed = false;
                  (asgTasks || []).forEach((at: any) => {
                    const sId = at.sub_dept_id !== undefined && at.sub_dept_id !== null ? Number(at.sub_dept_id) : null;
                    if (sId !== null) {
                      subDeptMap.set(at.task_id, sId);
                    }
                    if (at.due_date && !dateMap.get(at.task_id)) {
                      dateMap.set(at.task_id, this.toDateString(at.due_date));
                    }
                  });

                  if (this.targetTasks.length > 0) {
                    this.targetTasks = this.targetTasks.map((t: any) => {
                      const recoveredSubDept = subDeptMap.get(t.id);
                      const recoveredDueDate = dateMap.get(t.id);
                      return {
                        ...t,
                        sub_dept_id: recoveredSubDept !== undefined ? recoveredSubDept : (t.sub_dept_id ?? null),
                        due_date: recoveredDueDate || t.due_date || ''
                      };
                    });
                    this.selectionTick.set(this.selectionTick() + 1);
                  }
                }
              });
            }
          }
        });
      },
      error: () => {
        this.loadingFormDetails.set(false);
      }
    });
  }

  private formatDate(date: any): string | undefined {
    if (!date) return undefined;
    if (typeof date === 'string') {
      if (date.includes('T')) return date.split('T')[0];
      return date;
    }
    if (date instanceof Date && !isNaN(date.getTime())) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    return undefined;
  }

  saveTaskSet() {
    if (this.saving()) return;

    const missingFields: string[] = [];
    const isRegular = this.newTaskSetType() === 'REGULAR';
    const isInternal = this.newTaskSetType() === 'INTERNAL';
    const freq = this.newTaskSetFrequency();

    if (!this.newTaskSetType()) missingFields.push('Task Set Type');
    if (isRegular && !this.newTaskSetCircularId()) missingFields.push('Circular');
    if (!this.newTaskSetName() || !this.newTaskSetName().trim()) missingFields.push('Task Set Name');
    if (!this.newTaskSetFrequency()) missingFields.push('Task Set Frequency');
    if (!this.newTaskSetStartDate()) missingFields.push('Start Date');
    if (!this.newTaskSetEndDate()) missingFields.push('End Date');

    // Recurring schedule validations
    if (freq !== '6') {
      if (freq === '0') {
        if (!this.newTaskSetAssignmentTime()?.trim()) missingFields.push('Assignment Time');
        if (!this.newTaskSetDueTime()?.trim()) missingFields.push('Due Time');
        if (!this.newTaskSetReportingTime()?.trim()) missingFields.push('Reporting Time');
      }
      if (freq === '7') {
        if (!this.newTaskSetAssignmentDayOfWeek()) missingFields.push('Assignment Day of Week');
        if (!this.newTaskSetDueDayOfWeek()) missingFields.push('Due Day of Week');
        if (!this.newTaskSetReportingDayOfWeek()) missingFields.push('Reporting Day of Week');
      }
      if (freq === '1' || freq === '2') {
        if (!this.newTaskSetAssignmentDaysOfMonth()?.trim()) missingFields.push('Assignment Days of Month');
        if (!this.newTaskSetDueDaysOfMonth()?.trim()) missingFields.push('Due Days of Month');
        if (!this.newTaskSetReportingDaysOfMonth()?.trim()) missingFields.push('Reporting Days of Month');
      }
      if (['3','4','5'].includes(freq)) {
        if (!this.newTaskSetAssignmentSchedule()?.trim()) missingFields.push('Assignment Schedule');
        if (!this.newTaskSetDueSchedule()?.trim()) missingFields.push('Due Schedule');
        if (!this.newTaskSetReportingSchedule()?.trim()) missingFields.push('Reporting Schedule');
      }

      const valError = this.scheduleValidationError();
      if (valError) {
        this.messageService.add({ severity: 'error', summary: 'Validation Error', detail: valError });
        return;
      }
    }

    if (missingFields.length > 0) {
      this.messageService.add({
        severity: 'error',
        summary: 'Required Fields Missing',
        detail: `Please fill in all required fields: ${missingFields.join(', ')}.`,
        life: 5000
      });
      return;
    }

    const startDate = this.newTaskSetStartDate();
    const endDate = this.newTaskSetEndDate();
    if (startDate && endDate && startDate > endDate) {
      this.messageService.add({
        severity: 'error',
        summary: 'Invalid Date Range',
        detail: 'Start Date cannot be greater than End Date.',
        life: 4000
      });
      return;
    }

    this.saving.set(true);

    const meta = this.api.getCurrentUserMetadata();
    const userId = meta.userId;
    const userName = meta.userName;
    const userRole = meta.userRole;

    const payload: any = {
      name: this.newTaskSetName().trim(),
      type: this.newTaskSetType(),
      frequency: freq || undefined,
      start_date: this.formatDate(this.newTaskSetStartDate()),
      end_date: this.formatDate(this.newTaskSetEndDate()),
      default_due_date: this.formatDate(this.newTaskSetEndDate()),
      created_by: userId || undefined,
      created_by_id: userId || undefined,
      created_by_user_id: userId || undefined,
      user_id: userId || undefined,
      created_by_role: userRole || undefined,
      creator_role: userRole || undefined,
      created_by_name: userName || undefined,
      creator_name: userName || undefined,
      created_by_username: userName || undefined,
      // REGULAR-only fields
      circular_id: isRegular ? (this.newTaskSetCircularId() || undefined) : undefined,
      authority_id: undefined,
      // INTERNAL-only fields
      reference_no: isInternal ? (this.newTaskSetReferenceNo()?.trim() || undefined) : undefined,
      // Frequency schedule fields (apply to both REGULAR and INTERNAL if freq != '6')
      assignment_time: (freq === '0') ? (this.newTaskSetAssignmentTime()?.trim() || undefined) : undefined,
      reporting_time: (freq === '0') ? (this.newTaskSetReportingTime()?.trim() || undefined) : undefined,
      due_time: (freq === '0') ? (this.newTaskSetDueTime()?.trim() || undefined) : undefined,
      
      assignment_day_of_week: (freq === '7') ? (this.newTaskSetAssignmentDayOfWeek() || undefined) : undefined,
      reporting_day_of_week: (freq === '7') ? (this.newTaskSetReportingDayOfWeek() || undefined) : undefined,
      due_day_of_week: (freq === '7') ? (this.newTaskSetDueDayOfWeek() || undefined) : undefined,
      
      assignment_days_of_month: (freq === '1' || freq === '2') ? (this.newTaskSetAssignmentDaysOfMonth()?.trim() || undefined) : undefined,
      reporting_days_of_month: (freq === '1' || freq === '2') ? (this.newTaskSetReportingDaysOfMonth()?.trim() || undefined) : undefined,
      due_days_of_month: (freq === '1' || freq === '2') ? (this.newTaskSetDueDaysOfMonth()?.trim() || undefined) : undefined,
      
      assignment_schedule: (['3','4','5'].includes(freq)) ? (this.newTaskSetAssignmentSchedule()?.trim() || undefined) : undefined,
      reporting_schedule: (['3','4','5'].includes(freq)) ? (this.newTaskSetReportingSchedule()?.trim() || undefined) : undefined,
      due_schedule: (['3','4','5'].includes(freq)) ? (this.newTaskSetDueSchedule()?.trim() || undefined) : undefined,
    };

    const finalizeAssignments = (setId: number) => {
      // Map tasks
      const taskIds = this.targetTasks.map(t => t.id);

      const user = this.auth.currentUser();
      const storedUser = JSON.parse(sessionStorage.getItem('user') || '{}');
      const userBranchId = user?.branch_id ?? user?.branchId ?? storedUser?.branch_id ?? storedUser?.branchId;
      const isBranch = this.isBranchUser();

      // For Branch Users, the Task Set belongs strictly to their own department (1 task set with 1 assignment).
      // Individual tasks are delegated to sub-departments via taskTimelines.sub_dept_id.
      let branchIds: number[] = [];
      if (isBranch && userBranchId) {
        branchIds = [Number(userBranchId)];
      } else if (this.selectedBranches && this.selectedBranches.length > 0) {
        branchIds = this.selectedBranches.map(b => b.id);
      } else if (userBranchId) {
        branchIds = [Number(userBranchId)];
      }

      // Automatically sync all task-assigned branches to the whole task set
      if (!isBranch) {
        const taskBranchIds = this.targetTasks
          .filter(t => t.sub_dept_id !== null && t.sub_dept_id !== undefined)
          .map(t => Number(t.sub_dept_id));
        const mergedBranchIds = new Set<number>([...branchIds, ...taskBranchIds]);
        branchIds = Array.from(mergedBranchIds);

        const currentBranchObjects = (this.branches() || []).filter((b: any) => branchIds.includes(Number(b.id)));
        if (currentBranchObjects.length > 0) {
          this.selectedBranches = currentBranchObjects;
        }
      }
      
      const taskTimelines = this.targetTasks.map(t => ({
        task_id: t.id,
        due_date: (t.due_date && this.formatDate(t.due_date)) ? this.formatDate(t.due_date)! : null,
        sub_dept_id: t.sub_dept_id || null,
        branch_id: t.sub_dept_id || null
      }));

      this.api.updateTaskSetMapping(setId, taskIds, taskTimelines).subscribe({
        next: () => {
          this.api.updateTaskSetBranches(setId, branchIds).subscribe({
            next: () => {
              if (branchIds && branchIds.length > 0) {
                this.api.generateAssignments(setId).subscribe({
                  next: () => {
                    // Auto-sync sub_dept delegations to generated assignment tasks
                    const tasksWithSubDept = this.targetTasks.filter(t => !!t.sub_dept_id);
                    if (tasksWithSubDept.length > 0) {
                      const subDeptMap = new Map<number, number>();
                      tasksWithSubDept.forEach(t => subDeptMap.set(t.id, t.sub_dept_id));

                      this.api.getAssignments({ task_set_id: setId, limit: 50 }).subscribe({
                        next: (asgRes) => {
                          const asgs = asgRes.data || (Array.isArray(asgRes) ? asgRes : []);
                          const targetAsg = asgs.find((a: any) => Number(a.task_set_id) === Number(setId)) || asgs[0];
                          if (targetAsg && targetAsg.id) {
                            this.api.getAssignmentTasks(targetAsg.id).subscribe({
                              next: (asgTasks) => {
                                (asgTasks || []).forEach((at: any) => {
                                  const targetSubDept = subDeptMap.get(at.task_id);
                                  if (targetSubDept) {
                                    this.api.delegateTaskToSubDept(targetAsg.id, at.assignment_task_id, targetSubDept).subscribe();
                                  }
                                });
                              }
                            });
                          }
                        }
                      });
                    }

                    this.saving.set(false);
                    this.showFormDrawer.set(false);
                    this.loadData();
                    this.messageService.add({
                      severity: 'success',
                      summary: 'Successful',
                      detail: this.isEditMode ? 'Task set updated and assignments generated.' : 'Task set created and assignment generated with sub-department delegations.',
                      life: 3000
                    });
                  },
                  error: () => {
                    this.saving.set(false);
                    this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to generate assignments' });
                  }
                });
              } else {
                this.saving.set(false);
                this.showFormDrawer.set(false);
                this.loadData();
                this.messageService.add({
                  severity: 'success',
                  summary: 'Successful',
                  detail: this.isEditMode ? 'Task set updated successfully.' : 'Task set created successfully.',
                  life: 3000
                });
              }
            },
            error: () => {
              this.saving.set(false);
              this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to update branch mappings' });
            }
          });
        },
        error: () => {
          this.saving.set(false);
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to update task set mappings' });
        }
      });
    };

    if (this.isEditMode && this.selectedTaskSet) {
      this.api.updateTaskSet(this.selectedTaskSet.id, payload).subscribe({
        next: () => {
          finalizeAssignments(this.selectedTaskSet.id);
        },
        error: () => {
          this.saving.set(false);
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to update task set' });
        }
      });
    } else {
      this.api.createTaskSet(payload).subscribe({
        next: (newSet) => {
          finalizeAssignments(newSet.id);
        },
        error: () => {
          this.saving.set(false);
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to create task set' });
        }
      });
    }
  }


  reopenTaskSet(row: any) {
    this.confirmationService.confirm({
      message: `Are you sure you want to reopen "${row.name}" for recompliance? All associated branch assignments will be set back to Pending.`,
      header: 'Confirm Reopen',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { severity: 'warning', label: 'Reopen' },
      rejectButtonProps: { severity: 'secondary', label: 'Cancel' },
      accept: () => {
        this.api.reopenTaskSet(row.id).subscribe(() => {
          this.messageService.add({ severity: 'success', summary: 'Success', detail: `Reopened ${row.name} for recompliance` });
        });
      }
    });
  }

  deleteTaskSet(row: any) {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete "${row.name}" Task Set?`,
      header: 'Confirm Delete',
      icon: 'pi pi-trash',
      acceptButtonProps: { severity: 'danger', label: 'Delete' },
      rejectButtonProps: { severity: 'secondary', label: 'Cancel' },
      accept: () => {
        this.api.deleteTaskSet(row.id).subscribe(() => {
          this.loadData();
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Task set deleted' });
        });
      }
    });
  }

  triggerAssignmentGeneration(row: any) {
    if (this.generatedTaskSetIds.has(row.id)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Already Generated',
        detail: `Assignments for "${row.name}" have already been generated.`,
        life: 4000
      });
      return;
    }

    const loadingKey = `${row.id}:generate`;
    this.loadingRowIds.update((set: Set<string>) => {
      const newSet = new Set(set);
      newSet.add(loadingKey);
      return newSet;
    });

    this.api.generateAssignments(row.id).subscribe({
      next: (res) => {
        this.loadingRowIds.update((set: Set<string>) => {
          const newSet = new Set(set);
          newSet.delete(loadingKey);
          return newSet;
        });

        this.messageService.clear();
        if (res.generated === 0) {
          if (res.skipped === 0) {
            this.messageService.add({
              severity: 'warn',
              summary: 'No Branches Assigned',
              detail: `You haven't assigned any departments/branches to "${row.name}". Please edit the task set and assign them before generating assignments.`,
              life: 6000
            });
          } else {
            this.messageService.add({
              severity: 'warn',
              summary: 'Already Created',
              detail: `Assignments for "${row.name}" have already been created for this period. No new assignments generated.`,
              life: 5000
            });
          }
        } else {
          this.generatedTaskSetIds.add(row.id);
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: `Generated ${res.generated} new assignments, skipped ${res.skipped} existing.`
          });
        }
      },
      error: (err: any) => {
        this.loadingRowIds.update((set: Set<string>) => {
          const newSet = new Set(set);
          newSet.delete(loadingKey);
          return newSet;
        });
        this.messageService.clear();
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to auto-generate assignments: ' + (err.error?.message || err.message || err.statusText)
        });
      }
    });
  }
}


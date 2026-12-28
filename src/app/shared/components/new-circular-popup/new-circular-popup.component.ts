import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import {
  Authority,
  Circular,
  ComplianceApiService,
  ComplianceDocument
} from '../../../core/services/api/compliance-api.service';
import { AuthService, NEW_CIRCULAR_POPUP_KEY, getSessionUserObject } from '../../../core/services/auth/auth.service';

export interface CircularPopupItem {
  key: string;
  circularId?: number | null;
  source: 'DOCUMENT' | 'CIRCULAR';
  sourceLabel: string;
  title: string;
  referenceNo: string | null;
  issuedBy: string;
  branchToFollow: string;
  frequencyLabel: string;
  fileUrl: string | null;
  issuedDate: Date | null;
  endDate: Date | null;
  daysAgo: number | null;
  issuedAgoLabel: string;
  totalDays: number | null;
  daysRemaining: number | null;
  statusLabel: string;
  severity: 'danger' | 'warn' | 'info' | 'success' | 'secondary';
  progressPercent: number;
  completionSummary: string;
}

const ELIGIBLE_ROLES = new Set([
  'cco',
  'cco_reviewer',
  'co',
  'co_reviewer',
  'branch',
  'branch_user',
  'department',
  'sub_department'
]);

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const RECENT_DAYS_WINDOW = 8;
const UNDERSTOOD_STORAGE_PREFIX = 'compliancepro_understood_circulars_';

const FREQUENCY_MAP: Record<string, string> = {
  '0': 'Daily',
  '7': 'Weekly',
  '1': 'Fortnight',
  '2': 'Monthly',
  '3': 'Quarterly',
  '4': 'Semi-Annually',
  '5': 'Yearly',
  '6': '1 Time Use',
  DAILY: 'Daily',
  WEEKLY: 'Weekly',
  FORTNIGHT: 'Fortnight',
  FORTNIGHTLY: 'Fortnight',
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  SEMI_ANNUALLY: 'Semi-Annually',
  SEMIANNUALLY: 'Semi-Annually',
  'SEMI-ANNUALLY': 'Semi-Annually',
  HALF_YEARLY: 'Semi-Annually',
  YEARLY: 'Yearly',
  ANNUALLY: 'Yearly',
  ONCE: '1 Time Use'
};

@Component({
  selector: 'app-new-circular-popup',
  standalone: true,
  imports: [CommonModule, DialogModule, ButtonModule, TagModule, TooltipModule],
  templateUrl: './new-circular-popup.component.html',
  styleUrls: ['./new-circular-popup.component.scss']
})
export class NewCircularPopupComponent implements OnInit {
  private api = inject(ComplianceApiService);
  private auth = inject(AuthService);
  private router = inject(Router);

  visible = signal<boolean>(false);
  items = signal<CircularPopupItem[]>([]);
  roleLabel = signal<string>('');

  private currentUserId: number | null = null;
  private currentUserName = '';
  private currentUserRole = '';
  private currentUserBranchId: number | null = null;
  private rawBranches: any[] = [];
  private authorities: Authority[] = [];

  ngOnInit(): void {
    this.checkAndShowPopup();
  }

  private checkAndShowPopup(): void {
    if (typeof sessionStorage === 'undefined') return;

    const shouldShow = sessionStorage.getItem(NEW_CIRCULAR_POPUP_KEY) === '1';
    if (!shouldShow) return;

    const user = this.auth.currentUser() || getSessionUserObject<any>();
    const role = String(user?.role || user?.designation || '').toLowerCase().trim();

    if (!ELIGIBLE_ROLES.has(role)) {
      sessionStorage.removeItem(NEW_CIRCULAR_POPUP_KEY);
      return;
    }

    this.currentUserId = user?.id ? Number(user.id) : null;
    this.currentUserName = String(user?.username || user?.name || user?.full_name || '').trim();
    this.currentUserRole = role;
    const rawBranchId = user?.branch_id ?? user?.branchId;
    this.currentUserBranchId =
      rawBranchId !== null && rawBranchId !== undefined && rawBranchId !== '' ? Number(rawBranchId) : null;

    this.roleLabel.set(this.formatRoleLabel(role));

    forkJoin({
      docs: this.api.getDocuments().pipe(catchError(() => of([] as ComplianceDocument[]))),
      circularsRes: this.api.getCirculars({ page: 1, limit: 100 }).pipe(catchError(() => of({ data: [] as Circular[] }))),
      authorities: this.api.getAuthorities().pipe(catchError(() => of([] as Authority[]))),
      branches: this.api.getBranches().pipe(catchError(() => of([] as any[]))),
      taskSets: this.api.getTaskSets().pipe(catchError(() => of([] as any[])))
    }).subscribe(({ docs, circularsRes, authorities, branches, taskSets }) => {
      sessionStorage.removeItem(NEW_CIRCULAR_POPUP_KEY);
      this.rawBranches = Array.isArray(branches) ? branches : [];
      this.authorities = Array.isArray(authorities) ? authorities : [];

      const docList = Array.isArray(docs) ? docs : [];
      const circularList = Array.isArray(circularsRes?.data)
        ? circularsRes.data
        : Array.isArray(circularsRes)
          ? (circularsRes as any[])
          : [];
      const taskSetList = Array.isArray(taskSets) ? taskSets : [];

      const popupItems = this.buildPopupItems(docList, circularList, taskSetList);
      if (popupItems.length > 0) {
        this.items.set(popupItems);
        this.visible.set(true);
      }
    });
  }

  private formatRoleLabel(role: string): string {
    if (role.includes('cco')) return 'CCO';
    if (role === 'co' || role.includes('co_')) return 'CO';
    if (role.includes('sub_dept') || role.includes('sub_department')) return 'Sub-Department';
    if (role.includes('department')) return 'Department';
    return 'Branch';
  }

  private getFrequencyLabel(freq: string | null | undefined, fallback = 'As per Circular'): string {
    if (!freq) return fallback;
    const key = String(freq).trim();
    if (!key) return fallback;
    return FREQUENCY_MAP[key] || FREQUENCY_MAP[key.toUpperCase()] || key;
  }

  private resolveIssuedByForDocument(doc: ComplianceDocument): string {
    const rawAny = doc as any;
    if (rawAny.authority_name) return String(rawAny.authority_name);
    if (rawAny.issued_by) return String(rawAny.issued_by);

    const searchText = `${doc.document_name || ''} ${doc.document_number || ''} ${doc.description || ''}`.toLowerCase();
    for (const auth of this.authorities) {
      const name = String(auth.name || '').trim();
      if (name && name.length >= 2 && searchText.includes(name.toLowerCase())) {
        return name;
      }
    }
    return 'Internal';
  }

  private resolveAuthorityName(circ: Circular): string {
    if (circ.authority_name) return circ.authority_name;
    if (circ.authority_id) {
      const match = this.authorities.find((a) => Number(a.id) === Number(circ.authority_id));
      if (match?.name) return match.name;
    }
    return 'Other Authority';
  }

  private formatKeyDate(date: Date | null): string {
    if (!date) return 'none';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private buildPopupItems(docs: ComplianceDocument[], circulars: Circular[], taskSets: any[]): CircularPopupItem[] {
    const today = this.startOfDay(new Date());
    const understoodKeys = this.getUnderstoodKeys();
    const result: CircularPopupItem[] = [];

    // Index task sets by circular_id and by task_set id for quick frequency/due-date lookup
    const taskSetsByCircularId = new Map<number, any[]>();
    const taskSetById = new Map<number, any>();
    for (const ts of taskSets) {
      if (!ts) continue;
      if (ts.id !== undefined && ts.id !== null) {
        taskSetById.set(Number(ts.id), ts);
      }
      const circId = ts.circular_id ?? ts.circularId;
      if (circId !== undefined && circId !== null && circId !== '') {
        const key = Number(circId);
        const list = taskSetsByCircularId.get(key) || [];
        list.push(ts);
        taskSetsByCircularId.set(key, list);
      }
    }

    // 1. Internal Circular / Docs
    for (const doc of docs) {
      if (!doc || doc.is_evidence) continue;
      if (doc.status && doc.status.toUpperCase() === 'INACTIVE') continue;
      if (!this.isDocumentVisibleToCurrentUser(doc)) continue;

      const linkedTaskSet = doc.task_set_id ? taskSetById.get(Number(doc.task_set_id)) : null;

      const issuedDate = this.parseDateOnly(doc.issue_date || doc.start_date || doc.created_at);
      const createdDate = this.parseDateOnly(doc.created_at);
      const endDate = this.parseDateOnly(doc.end_date || linkedTaskSet?.end_date || linkedTaskSet?.default_due_date);

      // Include issue & end dates in key so changing a date re-triggers the popup even after "I Understand"
      const key = `doc_${doc.id}_${this.formatKeyDate(issuedDate)}_${this.formatKeyDate(endDate)}`;
      if (understoodKeys.has(key)) continue;

      const daysAgo = issuedDate ? Math.max(0, this.diffDays(today, issuedDate)) : null;
      const createdDaysAgo = createdDate ? Math.max(0, this.diffDays(today, createdDate)) : null;

      const isRecentlyAdded =
        (daysAgo !== null && daysAgo <= RECENT_DAYS_WINDOW) ||
        (createdDaysAgo !== null && createdDaysAgo <= RECENT_DAYS_WINDOW);
      if (!isRecentlyAdded) continue;

      const timeline = this.computeTimeline(today, issuedDate, endDate, daysAgo);
      const rawFreq = doc.frequency || linkedTaskSet?.frequency || null;

      result.push({
        key,
        source: 'DOCUMENT',
        sourceLabel: 'Internal Circular',
        title: doc.document_name,
        referenceNo: doc.document_number || null,
        issuedBy: this.resolveIssuedByForDocument(doc),
        branchToFollow: doc.department_name || linkedTaskSet?.branch_name || 'All Branches',
        frequencyLabel: this.getFrequencyLabel(rawFreq, 'One-Time / As Required'),
        fileUrl: doc.file_url || null,
        issuedDate,
        endDate,
        daysAgo,
        ...timeline
      });
    }

    // 2. Regulatory / Authority Circulars (Circular Master)
    for (const circ of circulars) {
      if (!circ) continue;
      const rawAny = circ as any;
      if (rawAny.is_active === false || rawAny.is_active === 0) continue;

      const linkedSets = taskSetsByCircularId.get(Number(circ.id)) || [];

      const issuedDate = this.parseDateOnly(circ.published_date || rawAny.created_at);
      const createdDate = this.parseDateOnly(rawAny.created_at);

      // Prefer circular's own due/end date; fall back to linked task set's end/default due date
      let resolvedEndDate = this.parseDateOnly(rawAny.due_date || rawAny.end_date);
      if (!resolvedEndDate && linkedSets.length > 0) {
        const candidateDates = linkedSets
          .map((ts) => this.parseDateOnly(ts.end_date || ts.default_due_date))
          .filter((d): d is Date => d !== null)
          .sort((a, b) => a.getTime() - b.getTime());
        resolvedEndDate = candidateDates[0] || null;
      }

      // Include published & end dates in key so changing a date re-triggers the popup even after "I Understand"
      const key = `circ_${circ.id}_${this.formatKeyDate(issuedDate)}_${this.formatKeyDate(resolvedEndDate)}`;
      if (understoodKeys.has(key)) continue;

      const daysAgo = issuedDate ? Math.max(0, this.diffDays(today, issuedDate)) : null;
      const createdDaysAgo = createdDate ? Math.max(0, this.diffDays(today, createdDate)) : null;

      const isRecentlyAdded =
        (daysAgo !== null && daysAgo <= RECENT_DAYS_WINDOW) ||
        (createdDaysAgo !== null && createdDaysAgo <= RECENT_DAYS_WINDOW);
      if (!isRecentlyAdded) continue;

      const timeline = this.computeTimeline(today, issuedDate, resolvedEndDate, daysAgo);

      // Combine defined compliance frequencies from circular & its linked task sets
      const freqSet = new Set<string>();
      if (rawAny.frequency) {
        freqSet.add(this.getFrequencyLabel(rawAny.frequency, ''));
      }
      for (const ts of linkedSets) {
        if (ts.frequency) {
          const label = this.getFrequencyLabel(ts.frequency, '');
          if (label) freqSet.add(label);
        }
      }
      freqSet.delete('');
      const frequencyLabel = freqSet.size > 0 ? Array.from(freqSet).join(', ') : 'As per Circular';

      // Combine branch/department info if available on linked task sets
      const branchSet = new Set<string>();
      if (rawAny.branch_name || rawAny.department_name) {
        branchSet.add(String(rawAny.branch_name || rawAny.department_name));
      }
      for (const ts of linkedSets) {
        if (ts.branch_name || ts.department_name) {
          branchSet.add(String(ts.branch_name || ts.department_name));
        }
      }
      const branchToFollow = branchSet.size > 0 ? Array.from(branchSet).join(', ') : 'All Branches / Depts';

      result.push({
        key,
        circularId: circ.id ? Number(circ.id) : null,
        source: 'CIRCULAR',
        sourceLabel: 'Regulatory Circular',
        title: circ.title,
        referenceNo: circ.reference_no || null,
        issuedBy: this.resolveAuthorityName(circ),
        branchToFollow,
        frequencyLabel,
        fileUrl: circ.pdf_url || null,
        issuedDate,
        endDate: resolvedEndDate,
        daysAgo,
        ...timeline
      });
    }

    // Sort: overdue / due soonest first, then most recently issued
    result.sort((a, b) => {
      const aHasDue = a.daysRemaining !== null;
      const bHasDue = b.daysRemaining !== null;
      if (aHasDue && bHasDue) {
        return a.daysRemaining! - b.daysRemaining!;
      }
      if (aHasDue) return -1;
      if (bHasDue) return 1;
      return (a.daysAgo ?? 9999) - (b.daysAgo ?? 9999);
    });

    return result;
  }

  private computeTimeline(
    today: Date,
    issuedDate: Date | null,
    endDate: Date | null,
    daysAgo: number | null
  ): Pick<
    CircularPopupItem,
    'issuedAgoLabel' | 'totalDays' | 'daysRemaining' | 'statusLabel' | 'severity' | 'progressPercent' | 'completionSummary'
  > {
    const daysRemaining = endDate ? this.diffDays(endDate, today) : null;
    const issuedAgoLabel = this.formatDaysAgo(daysAgo);

    let totalDays: number | null = null;
    if (issuedDate && endDate) {
      totalDays = Math.max(1, this.diffDays(endDate, issuedDate));
    }

    let statusLabel = 'New';
    let severity: CircularPopupItem['severity'] = 'info';
    let progressPercent = 0;
    let completionSummary = 'No completion deadline set';

    if (daysRemaining !== null && totalDays !== null) {
      if (daysRemaining < 0) {
        const overdueDays = Math.abs(daysRemaining);
        statusLabel = `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}`;
        severity = 'danger';
        progressPercent = 100;
      } else if (daysRemaining === 0) {
        statusLabel = 'Due today';
        severity = 'danger';
        progressPercent = 100;
      } else if (daysRemaining <= 3) {
        statusLabel = `${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} left`;
        severity = 'warn';
        progressPercent = Math.min(100, Math.max(0, Math.round(((totalDays - daysRemaining) / totalDays) * 100)));
      } else {
        statusLabel = `${daysRemaining} days left`;
        severity = 'success';
        progressPercent = Math.min(100, Math.max(0, Math.round(((totalDays - daysRemaining) / totalDays) * 100)));
      }

      completionSummary = `Complete within ${totalDays} ${totalDays === 1 ? 'day' : 'days'}`;
    } else if (daysAgo !== null && daysAgo <= 3) {
      statusLabel = 'New';
      severity = 'info';
    } else {
      statusLabel = 'Recent';
      severity = 'secondary';
    }

    return {
      issuedAgoLabel,
      totalDays,
      daysRemaining,
      statusLabel,
      severity,
      progressPercent,
      completionSummary
    };
  }

  private isDocumentVisibleToCurrentUser(doc: ComplianceDocument): boolean {
    const docAccess = doc.access_level || 'PUBLIC';

    if (docAccess === 'PRIVATE') {
      if (doc.user_id !== null && doc.user_id !== undefined) {
        const matchesId = this.currentUserId !== null && Number(doc.user_id) === Number(this.currentUserId);
        const matchesName = Boolean(
          this.currentUserName &&
            doc.user_name &&
            doc.user_name.toLowerCase().trim() === this.currentUserName.toLowerCase()
        );
        return matchesId || matchesName;
      }

      if (doc.created_by_user_id !== null && doc.created_by_user_id !== undefined) {
        const matchesCreatorId =
          this.currentUserId !== null && Number(doc.created_by_user_id) === Number(this.currentUserId);
        const matchesCreatorName = Boolean(
          this.currentUserName &&
            doc.created_by_username &&
            doc.created_by_username.toLowerCase().trim() === this.currentUserName.toLowerCase()
        );
        return matchesCreatorId || matchesCreatorName;
      }

      return false;
    }

    if (['cco', 'cco_reviewer', 'co', 'co_reviewer'].includes(this.currentUserRole)) {
      return true;
    }

    if (this.currentUserId !== null && doc.created_by_user_id !== null && doc.created_by_user_id !== undefined) {
      if (Number(doc.created_by_user_id) === Number(this.currentUserId)) return true;
    }

    if (doc.department_id === null || doc.department_id === undefined) {
      return true;
    }

    if (this.currentUserId !== null && doc.user_id !== null && Number(doc.user_id) === Number(this.currentUserId)) {
      return true;
    }

    if (this.currentUserBranchId !== null) {
      const docDeptId = Number(doc.department_id);
      const userDeptId = Number(this.currentUserBranchId);

      if (docDeptId === userDeptId) return true;

      const subDeptIds = this.rawBranches
        .filter((b) => Number(b.parent_id) === userDeptId)
        .map((b) => Number(b.id));
      if (subDeptIds.includes(docDeptId)) return true;

      const userBranch = this.rawBranches.find((b) => Number(b.id) === userDeptId);
      if (userBranch && userBranch.parent_id && Number(userBranch.parent_id) === docDeptId) {
        return true;
      }

      if (userBranch && userBranch.parent_id) {
        const docBranch = this.rawBranches.find((b) => Number(b.id) === docDeptId);
        if (docBranch && docBranch.parent_id && Number(docBranch.parent_id) === Number(userBranch.parent_id)) {
          return true;
        }
      }
    }

    return false;
  }

  private parseDateOnly(value?: string | null): Date | null {
    if (!value) return null;
    const raw = String(value).trim();
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      return new Date(year, month, day);
    }
    const parsed = new Date(raw);
    if (isNaN(parsed.getTime())) return null;
    return this.startOfDay(parsed);
  }

  private startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  private diffDays(later: Date, earlier: Date): number {
    return Math.round((this.startOfDay(later).getTime() - this.startOfDay(earlier).getTime()) / MS_PER_DAY);
  }

  private formatDaysAgo(daysAgo: number | null): string {
    if (daysAgo === null) return 'Issue date not set';
    if (daysAgo === 0) return 'Issued today';
    if (daysAgo === 1) return 'Issued 1 day ago';
    return `Issued ${daysAgo} days ago`;
  }

  getElapsedLabel(item: CircularPopupItem): string {
    if (item.totalDays === null || item.daysAgo === null) return '';
    const clampedElapsed = Math.min(Math.max(item.daysAgo, 0), item.totalDays);
    return `${clampedElapsed} / ${item.totalDays} days elapsed`;
  }

  openInCircularMaster(item: CircularPopupItem): void {
    const circId = item.circularId;
    if (!circId) return;
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(
        'reopen_circular_overview',
        JSON.stringify({ circularId: Number(circId), tab: 'tasks' })
      );
    }
    this.visible.set(false);
    this.router.navigate(['/circulars']);
  }

  openFile(item: CircularPopupItem): void {
    const url = this.api.resolveFileUrl(item.fileUrl);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      this.goToSource(item);
    }
  }

  goToSource(item: CircularPopupItem): void {
    this.visible.set(false);
    this.router.navigate([item.source === 'CIRCULAR' ? '/circulars' : '/admin/documents']);
  }

  private getUnderstoodStorageKey(): string {
    const userKey =
      this.currentUserId !== null
        ? String(this.currentUserId)
        : (this.currentUserName || 'anonymous').toLowerCase().trim();
    return `${UNDERSTOOD_STORAGE_PREFIX}${userKey}`;
  }

  private getUnderstoodKeys(): Set<string> {
    if (typeof localStorage === 'undefined') return new Set();
    try {
      const raw = localStorage.getItem(this.getUnderstoodStorageKey());
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
    } catch {
      return new Set();
    }
  }

  markUnderstood(): void {
    if (typeof localStorage !== 'undefined') {
      const keys = this.getUnderstoodKeys();
      for (const item of this.items()) {
        keys.add(item.key);
      }
      try {
        localStorage.setItem(this.getUnderstoodStorageKey(), JSON.stringify(Array.from(keys)));
      } catch {
        // ignore storage quota errors
      }
    }
    this.visible.set(false);
  }

  close(): void {
    // Close without marking understood so it appears again on next login
    this.visible.set(false);
  }
}

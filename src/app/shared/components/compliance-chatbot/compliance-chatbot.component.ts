import {
  Component,
  OnInit,
  OnDestroy,
  AfterViewChecked,
  ElementRef,
  ViewChild,
  HostListener,
  inject,
  signal,
  computed
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Subscription, of } from 'rxjs';
import { catchError, filter } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import {
  Circular,
  ComplianceApiService,
  ComplianceDocument
} from '../../../core/services/api/compliance-api.service';
import { AuthService, getSessionUserObject } from '../../../core/services/auth/auth.service';
import { APP_CONFIG } from '../../../core/services/config/config.token';

export interface ChatbotAction {
  label: string;
  icon: string;
  route?: string;
  queryParams?: Record<string, string>;
  externalUrl?: string;
}

export interface ChatbotCitation {
  label: string;
  sublabel?: string;
  route?: string;
  externalUrl?: string;
}

export interface ChatbotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  sourceLabel?: string;
  modelUsed?: string;
  citations?: ChatbotCitation[];
  actions?: ChatbotAction[];
  thoughts?: string;
  showThoughts?: boolean;
  feedback?: 'up' | 'down' | null;
}

interface QuickPrompt {
  label: string;
  icon: string;
  query: string;
}

@Component({
  selector: 'app-compliance-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, SelectModule, TooltipModule, TagModule],
  templateUrl: './compliance-chatbot.component.html',
  styleUrls: ['./compliance-chatbot.component.scss']
})
export class ComplianceChatbotComponent implements OnInit, OnDestroy, AfterViewChecked {
  private api = inject(ComplianceApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private http = inject(HttpClient);
  private config: any = inject(APP_CONFIG);

  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLDivElement>;
  @ViewChild('chatInput') private chatInput?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('chatbotRoot') private chatbotRoot?: ElementRef<HTMLElement>;

  isOpen = signal<boolean>(false);
  isExpanded = signal<boolean>(false);
  isLoading = signal<boolean>(false);
  showGreeting = signal<boolean>(false);
  greetingText = signal<string>('');
  currentRoute = signal<string>('/home');
  userRole = signal<string>('user');
  userName = signal<string>('User');
  bankName = signal<string>('Compliance Pro');
  inputText = signal<string>('');
  selectedCircularId = signal<number | null>(null);
  circularOptions = signal<{ id: number; label: string; title: string; ref?: string | null; pdfUrl?: string | null }[]>([]);
  pickerOpen = signal<boolean>(false);
  pickerSearch = signal<string>('');
  activeModelLabel = signal<string>('Live Data + Circular AI');
  activeProvider = signal<string>('');
  activeModelName = signal<string>('');
  messages = signal<ChatbotMessage[]>([]);

  selectedCircularLabel = computed(() => {
    const id = this.selectedCircularId();
    if (!id) return '';
    return this.circularOptions().find((c) => c.id === id)?.label || '';
  });

  filteredCircularOptions = computed(() => {
    const q = this.pickerSearch().trim().toLowerCase();
    const list = this.circularOptions();
    if (!q) return list;
    return list.filter((c) => `${c.ref || ''} ${c.title || ''} ${c.label || ''}`.toLowerCase().includes(q));
  });

  private routerSub?: Subscription;
  private shouldScroll = false;
  private circularsLoaded = false;
  private aiConfigLoaded = false;
  private greetingTimer?: ReturnType<typeof setTimeout>;
  private greetingAutoCloseTimer?: ReturnType<typeof setTimeout>;
  private readonly greetingSessionKey = 'compliance_chatbot_greeted';

  roleLabel = computed(() => {
    const r = this.userRole();
    if (r === 'admin') return 'Admin';
    if (r.includes('cco')) return 'CCO';
    if (r === 'co' || r.includes('co_')) return 'CO';
    if (r.includes('sub_dept') || r.includes('sub_department')) return 'Sub-Dept';
    if (r.includes('department')) return 'Department';
    return 'Branch';
  });

  quickPrompts = computed<QuickPrompt[]>(() => {
    const route = this.currentRoute();
    const role = this.userRole();
    const selectedId = this.selectedCircularId();

    if (selectedId) {
      return [
        { label: 'Summarize circular', icon: 'pi pi-align-left', query: 'Give a short executive summary of this circular with key deadlines and UCB applicability.' },
        { label: 'Key obligations', icon: 'pi pi-list-check', query: 'List the main compliance obligations and which departments must act.' },
        { label: 'CBS / IT impact', icon: 'pi pi-server', query: 'Does this circular require any CBS, GL, or IT system changes? Explain clearly.' },
        { label: 'Penalties', icon: 'pi pi-exclamation-triangle', query: 'What are the deadlines and penalties for non-compliance?' }
      ];
    }

    if (route.includes('/circulars')) {
      return [
        { label: 'Latest circulars', icon: 'pi pi-file-pdf', query: 'Show latest circulars' },
        { label: 'Task stats', icon: 'pi pi-chart-bar', query: 'Show task stats' },
        { label: 'Authorities', icon: 'pi pi-building', query: 'List regulatory authorities' }
      ];
    }

    if (['admin', 'cco', 'co'].includes(role)) {
      return [
        { label: 'Latest circulars', icon: 'pi pi-file-pdf', query: 'Show latest circulars' },
        { label: 'Pending tasks', icon: 'pi pi-clock', query: 'Show pending tasks' },
        { label: 'Task sets', icon: 'pi pi-server', query: 'Show task sets' },
        { label: 'Internal docs', icon: 'pi pi-file', query: 'Show internal circulars and policies' },
        { label: 'Holidays', icon: 'pi pi-calendar', query: 'Show upcoming holidays' }
      ];
    }

    return [
      { label: 'Latest circulars', icon: 'pi pi-file-pdf', query: 'Show latest circulars' },
      { label: 'Internal docs', icon: 'pi pi-file', query: 'Show internal circulars and policies' },
      { label: 'Upcoming holidays', icon: 'pi pi-calendar', query: 'Show upcoming holidays' },
      { label: 'My tasks guide', icon: 'pi pi-book', query: 'Where can I view my assignments?' }
    ];
  });

  ngOnInit(): void {
    this.bankName.set(this.config?.bank_name || 'Compliance Pro');
    this.syncUserContext();
    this.currentRoute.set(this.router.url || '/home');

    this.routerSub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.currentRoute.set(e.urlAfterRedirects || e.url || '/home');
        const match = this.currentRoute().match(/\/circulars\/(\d+)/);
        if (match) {
          this.selectedCircularId.set(Number(match[1]));
        }
      });

    this.seedWelcomeMessage();
    this.scheduleLoginGreeting();
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
    if (this.greetingTimer) clearTimeout(this.greetingTimer);
    if (this.greetingAutoCloseTimer) clearTimeout(this.greetingAutoCloseTimer);
  }

  ngAfterViewChecked(): void {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  @HostListener('window:keydown', ['$event'])
  handleShortcut(event: KeyboardEvent): void {
    if (event.altKey && (event.key === 'a' || event.key === 'A')) {
      event.preventDefault();
      this.toggleOpen();
    } else if (event.key === 'Escape') {
      if (this.pickerOpen()) {
        this.pickerOpen.set(false);
      } else if (this.isOpen()) {
        this.isOpen.set(false);
      }
    }
  }

  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    const rootEl = this.chatbotRoot?.nativeElement;
    if (!rootEl || !target) return;

    // Clicked inside the chatbot widget (panel or launcher) -> keep open
    if (rootEl.contains(target)) {
      return;
    }

    if (this.pickerOpen()) {
      this.pickerOpen.set(false);
    }
    if (this.isOpen()) {
      this.isOpen.set(false);
    }
  }

  toggleCircularPicker(event: MouseEvent): void {
    event.stopPropagation();
    if (!this.circularsLoaded) {
      this.loadCircularOptions();
    }
    this.pickerOpen.update((v) => !v);
    if (this.pickerOpen()) {
      this.pickerSearch.set('');
    }
  }

  selectCircularFromPicker(id: number | null): void {
    this.pickerOpen.set(false);
    this.pickerSearch.set('');
    this.onCircularSelect(id);
  }

  clearCircularSelection(event: MouseEvent): void {
    event.stopPropagation();
    this.selectedCircularId.set(null);
    this.pickerOpen.set(false);
  }

  toggleOpen(): void {
    this.dismissGreeting();
    const next = !this.isOpen();
    this.isOpen.set(next);
    if (next) {
      this.syncUserContext();
      if (!this.circularsLoaded) {
        this.loadCircularOptions();
      }
      if (!this.aiConfigLoaded) {
        this.loadActiveAiModel();
      }
      this.shouldScroll = true;
      setTimeout(() => this.chatInput?.nativeElement?.focus(), 120);
    }
  }

  toggleExpand(): void {
    this.isExpanded.update((v) => !v);
    this.shouldScroll = true;
  }

  clearChat(): void {
    this.messages.set([]);
    this.seedWelcomeMessage();
  }

  onCircularSelect(id: number | null): void {
    this.selectedCircularId.set(id);
    if (id) {
      const selected = this.circularOptions().find((c) => c.id === id);
      if (selected) {
        this.pushAssistantMessage({
          text: `Focused on **${selected.title}**${selected.ref ? ` (${selected.ref})` : ''}.\nAsk any question and I will query this circular directly via the AI backend.`,
          sourceLabel: 'Circular Context Selected',
          actions: [
            ...(selected.pdfUrl
              ? [{ label: 'Open PDF', icon: 'pi pi-file-pdf', externalUrl: this.api.resolveFileUrl(selected.pdfUrl) || undefined }]
              : []),
            { label: 'Full Chat View', icon: 'pi pi-external-link', route: `/circulars/${selected.id}/chat` }
          ]
        });
      }
    }
  }

  runQuickPrompt(prompt: QuickPrompt): void {
    if (this.isLoading()) return;
    this.inputText.set(prompt.query);
    this.sendMessage();
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  setFeedback(msgId: string, value: 'up' | 'down'): void {
    this.messages.update((list) =>
      list.map((m) => (m.id === msgId ? { ...m, feedback: m.feedback === value ? null : value } : m))
    );
  }

  toggleThoughts(msgId: string): void {
    this.messages.update((list) =>
      list.map((m) => (m.id === msgId ? { ...m, showThoughts: !m.showThoughts } : m))
    );
  }

  executeAction(action: ChatbotAction): void {
    if (action.externalUrl) {
      window.open(action.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (action.route) {
      this.router.navigate([action.route], action.queryParams ? { queryParams: action.queryParams } : undefined);
    }
  }

  openCitation(citation: ChatbotCitation): void {
    if (citation.externalUrl) {
      window.open(citation.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (citation.route) {
      this.router.navigate([citation.route]);
    }
  }

  formatMessageText(text: string): string {
    const escaped = String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return escaped
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
  }

  sendMessage(): void {
    const query = this.inputText().trim();
    if (!query || this.isLoading()) return;

    this.pushUserMessage(query);
    this.inputText.set('');
    this.isLoading.set(true);

    const lower = query.toLowerCase();
    const selectedId = this.selectedCircularId();

    // 1. Exact quick-prompt buttons / explicit global live-data queries
    if (lower === 'show latest circulars') {
      this.answerCirculars(query);
      return;
    }
    if (lower === 'show pending tasks') {
      this.answerPendingTasks();
      return;
    }
    if (lower === 'show task stats') {
      this.answerStats();
      return;
    }
    if (lower === 'show task sets') {
      this.answerTaskSets();
      return;
    }
    if (lower === 'show upcoming holidays') {
      this.answerHolidays();
      return;
    }
    if (lower === 'list regulatory authorities') {
      this.answerAuthorities();
      return;
    }
    if (lower === 'show internal circulars and policies') {
      this.answerDocuments(query);
      return;
    }
    if (lower === 'where can i view my assignments?') {
      this.answerAssignmentsGuide();
      return;
    }

    // 2. Built-in Compliance Pro overview (ONLY when clearly asking about the software itself)
    if (this.matchesAboutCompliancePro(lower)) {
      this.answerAboutCompliancePro();
      return;
    }

    // 3. Multi-circular listing questions (even if a circular is currently selected!)
    if (this.isMultiCircularListQuery(lower)) {
      this.answerCirculars(query);
      return;
    }

    // 4. AI-FIRST: If user ALREADY selected a circular, send directly to real Circular AI
    //    (unless they are clearly pasting a DIFFERENT circular's name/ref)
    if (selectedId && !this.mentionsCircularRefOrTitleIntent(lower)) {
      this.askCircularAi(selectedId, query);
      return;
    }

    // 4. AI-FIRST: Always check if the message mentions ANY circular title or ref number FIRST
    //    so real AI answers BEFORE any keyword guide can hijack it!
    this.tryAutoMatchCircularAndAskAi(query, () => {
      // Only runs if NO circular matched the message strongly
      if (this.matchesWord(lower, ['my role', 'what is my role', 'who am i', 'my access', 'permissions'])) {
        this.answerMyRole();
      } else if (this.matchesWord(lower, ['holiday', 'holidays', 'holidy', 'bank holiday'])) {
        this.answerHolidays();
      } else if (this.matchesWord(lower, ['task set', 'task sets', 'taskset', 'calendar', 'frequency', 'recurring'])) {
        this.answerTaskSets();
      } else if (this.matchesWord(lower, ['pending', 'pendng', 'awaiting', 'unapproved']) && this.matchesWord(lower, ['task', 'tasks', 'approval', 'approvals'])) {
        this.answerPendingTasks();
      } else if (this.matchesWord(lower, ['authority', 'authorities', 'regulator', 'regulators'])) {
        this.answerAuthorities();
      } else if (this.matchesWord(lower, ['assignment', 'assignments', 'asignment', 'my task', 'my tasks', 'overdue'])) {
        this.answerAssignmentsGuide();
      } else if (this.matchesWord(lower, ['task stat', 'task stats', 'dashboard', 'sla', 'total tasks', 'compliance summary'])) {
        this.answerStats();
      } else if (this.matchesWord(lower, ['internal circular', 'internal doc', 'internal docs', 'policy', 'policies', 'polcy', 'sop', 'sops'])) {
        this.answerDocuments(query);
      } else if (this.matchesWord(lower, ['report', 'reports', 'export', 'mis', 'board report'])) {
        this.answerReportsGuide();
      } else if (this.matchesWord(lower, ['evidence', 'proof', 'upload proof'])) {
        this.answerEvidenceGuide();
      } else if (this.matchesWord(lower, ['co review', 'cco review', 'review queue', 'how to review', 'approve task', 'send back'])) {
        this.answerReviewGuide();
      } else if (this.matchesWord(lower, ['latest', 'new', 'recent', 'list', 'find', 'search', 'give']) && this.matchesWord(lower, ['circular', 'circulars', 'circuler', 'circulr', 'cicrcular', 'notification', 'notifications'])) {
        this.answerCirculars(query);
      } else if (this.matchesWord(lower, ['hi', 'hello', 'hey', 'namaste', 'help', 'how to use', 'what can you do'])) {
        this.isLoading.set(false);
        this.pushAssistantMessage({
          text: `Here is what I can help you with right now:\n• **Ask AI about any Circular** — paste a circular name or ref no (e.g., *"Tell me details about Reserve Bank of India (All India Financial Institutions - Miscellaneous) Amendment Directions, 2026"*) or pick one in the dropdown above\n• **Search Circulars** — e.g. *"Show latest circulars"* or *"Find KYC circulars"*\n• **Live Tasks & Stats** — *"Show pending tasks"*, *"Show task stats"*, *"Show task sets"*\n• **Internal Docs & Holidays** — *"Show internal policies"*, *"Show upcoming holidays"*`,
          sourceLabel: 'Compliance Assistant'
        });
      } else if (selectedId) {
        // User had a circular selected — let Circular AI answer it
        this.askCircularAi(selectedId, query);
      } else {
        // Try general backend /assistant/chat AI, falling back to smart circular search
        this.askGeneralAssistantAi(query);
      }
    });
  }

  /** Whole-word/phrase match so "mis" never matches "miscellaneous" or "submission". */
  private matchesWord(text: string, phrases: string[]): boolean {
    return phrases.some((phrase) => {
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text);
    });
  }

  private matchesAny(text: string, keywords: string[]): boolean {
    return keywords.some((kw) => text.includes(kw));
  }

  private mentionsCircularRefOrTitleIntent(lower: string): boolean {
    return (
      lower.includes('this circular') ||
      lower.includes('this circuler') ||
      lower.includes('this cicrcular') ||
      /rbi\/[a-z0-9/.-]+/i.test(lower) ||
      /npci\/[a-z0-9/.-]+/i.test(lower) ||
      lower.includes('directions,') ||
      lower.includes('directions 20') ||
      lower.includes('master direction') ||
      lower.includes('amendment directions') ||
      (lower.includes('summary') && (lower.includes('circular') || lower.includes('circuler') || lower.includes('cicrcular')))
    );
  }

  private tryAutoMatchCircularAndAskAi(rawQuery: string, onNoMatch?: () => void): void {
    // Normalize dashes/punctuation for clean title matching
    const normalize = (s: string) =>
      String(s || '')
        .toLowerCase()
        .replace(/[–—-]/g, ' ')
        .replace(/[^\w\s/]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const normQuery = normalize(rawQuery);
    const stopWords = new Set([
      'tell', 'me', 'give', 'short', 'long', 'full', 'brief', 'detailed', 'summary', 'summarize', 'summarise',
      'about', 'abount', 'this', 'that', 'the', 'circular', 'circuler', 'circulr', 'cicrcular', 'please',
      'explain', 'what', 'is', 'are', 'of', 'in', 'for', 'on', 'to', 'and', 'or', 'can', 'you', 'key', 'points',
      'highlights', 'obligations', 'tasks', 'deadlines', 'penalty', 'penalties', 'applicability', 'applicable',
      'does', 'need', 'cbs', 'change', 'it', 'from', 'by', 'with', 'related', 'realted', 'name', 'show', 'find', 'list'
    ]);

    const queryTokens = normQuery
      .split(' ')
      .filter((t) => t.length >= 2 && !stopWords.has(t));

    this.api.getCirculars({ page: 1, limit: 200 }).pipe(
      catchError(() => of({ data: [] as Circular[] }))
    ).subscribe((res: any) => {
      const allCirculars: Circular[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];

      let best: { c: Circular; score: number } | null = null;

      for (const c of allCirculars) {
        const refNorm = normalize(c.reference_no || '');
        const titleNorm = normalize(c.title || '');

        // Exact reference_no match inside the message = instant winner
        if (refNorm && refNorm.length >= 5 && normQuery.includes(refNorm)) {
          best = { c, score: 100 };
          break;
        }

        // Exact (or near-exact) title substring inside the message = instant winner
        if (titleNorm && titleNorm.length >= 12 && normQuery.includes(titleNorm)) {
          best = { c, score: 95 };
          break;
        }

        // Token overlap score against the circular title
        if (queryTokens.length >= 2 && titleNorm) {
          const titleTokens = new Set(titleNorm.split(' ').filter((t) => t.length >= 2 && !stopWords.has(t)));
          if (titleTokens.size > 0) {
            let matches = 0;
            for (const qt of queryTokens) {
              if (titleTokens.has(qt)) matches++;
            }
            const titleCoverage = matches / titleTokens.size;
            const queryCoverage = matches / queryTokens.length;
            const combined = Math.round(((titleCoverage * 0.65) + (queryCoverage * 0.35)) * 100);
            if (matches >= 3 && titleCoverage >= 0.45 && (!best || combined > best.score)) {
              best = { c, score: combined };
            }
          }
        }
      }

      if (best && best.score >= 45) {
        const matched = best.c;
        const matchedId = Number(matched.id);

        // Keep dropdown in sync so user sees which circular the AI is reading
        if (!this.circularOptions().some((o) => o.id === matchedId)) {
          this.circularOptions.update((opts) => [
            {
              id: matchedId,
              label: `${matched.reference_no ? matched.reference_no + ' — ' : ''}${matched.title}`,
              title: matched.title,
              ref: matched.reference_no,
              pdfUrl: matched.pdf_url
            },
            ...opts
          ]);
        }
        this.selectedCircularId.set(matchedId);

        // Forward straight to the REAL backend AI endpoint!
        this.askCircularAi(matchedId, rawQuery, matched);
        return;
      }

      // No single circular strongly matched -> hand off to fallback router
      if (onNoMatch) {
        onNoMatch();
      } else {
        this.askGeneralAssistantAi(rawQuery);
      }
    });
  }

  private isMultiCircularListQuery(lower: string): boolean {
    const asksWhich =
      lower.includes('which circular') ||
      lower.includes('which circuler') ||
      lower.includes('which cicrcular') ||
      lower.includes('what circulars') ||
      lower.includes('list circular') ||
      lower.includes('show circular') ||
      lower.includes('find circular') ||
      lower.includes('last 3 months') ||
      lower.includes('last 6 months') ||
      lower.includes('last month') ||
      lower.includes('this month') ||
      lower.includes('recent circular');
    return asksWhich;
  }

  private matchesAboutCompliancePro(lower: string): boolean {
    return (
      lower.includes('compliance pro') ||
      lower.includes('complaince pro') ||
      lower.includes('compliancepro') ||
      lower.includes('complaincepro') ||
      lower.includes('about this software') ||
      lower.includes('about this app') ||
      lower.includes('about this platform') ||
      lower.includes('what is this software')
    );
  }

  private answerAboutCompliancePro(): void {
    this.isLoading.set(false);
    this.pushAssistantMessage({
      text: `**Compliance Pro** is an end-to-end **Regulatory Compliance Management Platform** built for **${this.bankName()}** and co-operative banks (UCBs, DCCBs, and credit societies).\n\n**Key Modules & Capabilities:**\n• **Circular Master** — Track RBI, NABARD, and other regulatory circulars, amendments, penalties, and applicability.\n• **AI Circular Assistant** — Read, summarize, translate, and extract actionable tasks from circular PDFs.\n• **Task & Task Set Master** — Convert circular obligations into recurring compliance checklists mapped to branches & departments.\n• **CO / CCO Review Queues** — Multi-level review workflow for approving, escalating, or sending tasks back with remarks.\n• **Internal Circulars & Evidence** — Centralized repository for bank policies, SOPs, and task compliance proofs.\n• **Compliance Summary & Reports** — Real-time oversight dashboard, audit-ready exports, and holiday-aware tracking.`,
      sourceLabel: 'Compliance Pro Overview',
      actions: [
        { label: 'Circular Master', icon: 'pi pi-file-pdf', route: '/circulars' },
        { label: 'Compliance Summary', icon: 'pi pi-chart-pie', route: '/summary' },
        { label: 'Reports', icon: 'pi pi-file', route: '/reports' }
      ]
    });
  }

  private answerMyRole(): void {
    this.isLoading.set(false);
    const role = this.userRole();
    const descriptions: Record<string, string> = {
      admin: 'You have full administrative access across masters, users, branches, holidays, assignments, AI usage & cost, and reports.',
      cco: 'As **Chief Compliance Officer (CCO)**, you oversee bank-wide compliance, review escalated/final queues (Internal & Circular Based), view reports, and monitor summary KPIs.',
      co: 'As **Compliance Officer (CO)**, you review submitted branch/department tasks (Internal & Circular Based), approve or send back items with remarks, manage circulars/tasks, and view reports.',
      branch: 'As a **Branch User**, you view **My Assignments**, complete compliance checklists, upload evidence proofs, and submit items for review.',
      department: 'As a **Department User**, you manage assigned compliance tasks, optionally delegate to sub-departments, upload evidence, and track review feedback.',
      sub_department: 'As a **Sub-Department User**, you execute delegated tasks in **My Assignments** and upload supporting evidence.'
    };
    const key = role.includes('cco') ? 'cco' : role.includes('co') ? 'co' : role.includes('sub') ? 'sub_department' : descriptions[role] ? role : 'branch';
    this.pushAssistantMessage({
      text: `You are signed in as **${this.userName()}** (**${this.roleLabel()}**).\n\n${descriptions[key]}`,
      sourceLabel: `Role Info · ${this.roleLabel()}`,
      actions: [{ label: 'Go to Dashboard', icon: 'pi pi-home', route: '/home' }]
    });
  }

  private answerReportsGuide(): void {
    this.isLoading.set(false);
    this.pushAssistantMessage({
      text: `In **Reports**, CO, CCO, and Admin users can generate and export compliance status reports, pending/overdue summaries, and branch/department performance data.`,
      sourceLabel: 'Compliance Pro Guide',
      actions: [
        { label: 'Open Reports', icon: 'pi pi-file', route: '/reports' },
        { label: 'Compliance Summary', icon: 'pi pi-chart-pie', route: '/summary' }
      ]
    });
  }

  private answerEvidenceGuide(): void {
    this.isLoading.set(false);
    this.pushAssistantMessage({
      text: `Use **Evidence Management** to view, verify, and download all uploaded compliance proofs across task assignments and internal documents.`,
      sourceLabel: 'Compliance Pro Guide',
      actions: [
        { label: 'Evidence Management', icon: 'pi pi-paperclip', route: '/admin/evidence' },
        { label: 'Internal Docs', icon: 'pi pi-file', route: '/admin/documents' }
      ]
    });
  }

  private answerReviewGuide(): void {
    this.isLoading.set(false);
    const isCco = this.userRole().includes('cco');
    const base = isCco ? '/cco-review' : '/co-review';
    const label = isCco ? 'CCO Review' : 'CO Review';
    this.pushAssistantMessage({
      text: `Use the **${label} Queues** to review branch and department submissions:\n• **Circular Based** — tasks linked to RBI/regulatory circulars\n• **Internal** — tasks linked to internal policies/SOPs\nYou can approve items, request **Needs Redo** with remarks, or escalate.`,
      sourceLabel: `${label} Guide`,
      actions: [
        { label: `${label} (Circular)`, icon: 'pi pi-check-circle', route: base, queryParams: { type: 'REGULAR' } },
        { label: `${label} (Internal)`, icon: 'pi pi-shield', route: base, queryParams: { type: 'INTERNAL' } }
      ]
    });
  }

  private isGlobalDataQuery(lower: string): boolean {
    return (
      lower === 'show latest circulars' ||
      lower === 'show pending tasks' ||
      lower === 'show task stats' ||
      lower === 'show task sets' ||
      lower === 'show upcoming holidays' ||
      lower === 'list regulatory authorities' ||
      lower === 'show internal circulars and policies'
    );
  }

  private askCircularAi(circularId: number, question: string, fallbackCircular?: Circular): void {
    const existing = this.circularOptions().find((c) => c.id === circularId);
    const meta = existing || (fallbackCircular ? {
      id: Number(fallbackCircular.id),
      label: fallbackCircular.title,
      title: fallbackCircular.title,
      ref: fallbackCircular.reference_no,
      pdfUrl: fallbackCircular.pdf_url
    } : undefined);
    this.http
      .post<{ thoughts?: string; response?: string; answer?: string; model?: string }>(
        `${this.config.apiUrl}/circulars/${circularId}/chat`,
        { question }
      )
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          const modelName = res.model || this.activeModelName();
          const provider = this.activeProvider();
          const fullModel = modelName
            ? `${provider ? provider + ' · ' : ''}${modelName}`
            : 'Circular AI';
          if (res.model) {
            this.activeModelName.set(res.model);
            this.activeModelLabel.set(fullModel);
          }
          const body = res.response || res.answer || 'No response returned by the AI model.';
          this.pushAssistantMessage({
            text: body,
            thoughts: res.thoughts || undefined,
            showThoughts: false,
            sourceLabel: `AI · ${fullModel}`,
            modelUsed: fullModel,
            citations: meta
              ? [
                  {
                    label: meta.ref || `Circular #${meta.id}`,
                    sublabel: meta.title,
                    externalUrl: meta.pdfUrl ? this.api.resolveFileUrl(meta.pdfUrl) || undefined : undefined,
                    route: !meta.pdfUrl ? `/circulars/${meta.id}/chat` : undefined
                  }
                ]
              : [],
            actions: meta
              ? [
                  ...(meta.pdfUrl
                    ? [{ label: 'View Source PDF', icon: 'pi pi-file-pdf', externalUrl: this.api.resolveFileUrl(meta.pdfUrl) || undefined }]
                    : []),
                  { label: 'Open Full Chat', icon: 'pi pi-external-link', route: `/circulars/${meta.id}/chat` }
                ]
              : []
          });
        },
        error: () => {
          this.isLoading.set(false);
          this.pushAssistantMessage({
            text: `I could not reach the Circular AI endpoint for **${meta?.title || 'Circular #' + circularId}** right now. You can open the full Circular Chat screen or view the source PDF directly.`,
            sourceLabel: 'Connection Notice',
            actions: [
              { label: 'Open Full Chat', icon: 'pi pi-comments', route: `/circulars/${circularId}/chat` },
              ...(meta?.pdfUrl
                ? [{ label: 'Open PDF', icon: 'pi pi-file-pdf', externalUrl: this.api.resolveFileUrl(meta.pdfUrl) || undefined }]
                : [])
            ]
          });
        }
      });
  }

  private answerCirculars(rawQuery: string, isFallback = false): void {
    const cleaned = this.extractSearchTerm(rawQuery, [
      'show', 'latest', 'new', 'recent', 'all', 'find', 'search', 'give', 'list', 'get', 'fetch', 'name', 'names', 'title', 'titles',
      'circulars', 'circular', 'cicrcular', 'circulr', 'circuler', 'circulrs', 'notifications', 'notification',
      'related', 'realted', 'releted', 'regarding', 'regards', 'about', 'abount', 'tell', 'what', 'which', 'where', 'please', 'explain',
      'for', 'on', 'the', 'me', 'in', 'is', 'are', 'of', 'to', 'by', 'from', 'can', 'you', 'this', 'our', 'my', 'any', 'have', 'has', 'issued', 'under', 'with'
    ]);

    const tokens = cleaned
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);

    // Fetch a larger page and rank locally so multi-word natural queries ("kyc circular of rbi") work accurately
    this.api.getCirculars({ page: 1, limit: 200 }).pipe(
      catchError(() => of({ data: [] as Circular[], total: 0 }))
    ).subscribe((res: any) => {
      this.isLoading.set(false);
      const allCirculars: Circular[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];

      let list: Circular[] = allCirculars;
      if (tokens.length > 0) {
        // Expand common banking/regulatory abbreviations
        const synonyms: Record<string, string[]> = {
          rbi: ['rbi', 'reserve bank of india', 'reserve bank'],
          kyc: ['kyc', 'know your customer', 'aml', 'ckyc', 'vcip', 'pmla'],
          aml: ['aml', 'anti-money', 'anti money', 'kyc', 'pmla'],
          ucb: ['ucb', 'urban co-operative', 'urban cooperative', 'co-operative bank'],
          dccb: ['dccb', 'district central', 'rural co-operative', 'nabard'],
          cbs: ['cbs', 'core banking', 'it ', 'cyber', 'payment system'],
          npa: ['npa', 'non-performing', 'non performing', 'asset classification', 'irac'],
          psl: ['psl', 'priority sector'],
          crr: ['crr', 'cash reserve'],
          slr: ['slr', 'statutory liquidity'],
          atm: ['atm', 'pos', 'card'],
          upi: ['upi', 'npci', 'nach', 'imps', 'rtgs', 'neft']
        };

        const scored = allCirculars
          .map((c) => {
            const haystack = `${c.title || ''} ${c.reference_no || ''} ${c.authority_name || ''} ${c.category || ''} ${c.description || ''} ${(c as any).circular_nature || ''}`.toLowerCase();
            let score = 0;
            let matchedTerms = 0;
            for (const tok of tokens) {
              const variants = synonyms[tok] || [tok];
              if (variants.some((v) => haystack.includes(v))) {
                matchedTerms++;
                // Higher weight for topic terms in title/reference_no
                if ((c.title || '').toLowerCase().includes(tok) || (c.reference_no || '').toLowerCase().includes(tok)) {
                  score += 3;
                } else {
                  score += 1;
                }
              }
            }
            return { c, score, matchedTerms };
          })
          .filter((item) => item.matchedTerms > 0)
          .sort((a, b) => b.matchedTerms - a.matchedTerms || b.score - a.score);

        // Require all topic terms if any circular matches all of them, otherwise best partial matches
        const maxMatched = scored[0]?.matchedTerms || 0;
        list = scored
          .filter((item) => item.matchedTerms === maxMatched)
          .map((item) => item.c);
      }

      if (!list.length) {
        this.pushAssistantMessage({
          text: isFallback
            ? `I didn't find any circulars matching **"${tokens.join(' ') || rawQuery}"** in Circular Master. Try selecting a specific circular from the dropdown above to ask the AI directly, or click **Latest circulars**.`
            : `No circulars matched **"${tokens.join(' ') || rawQuery}"**.`,
          sourceLabel: 'Circular Master',
          actions: [{ label: 'Open Circular Master', icon: 'pi pi-file-pdf', route: '/circulars' }]
        });
        return;
      }

      const shown = list.slice(0, 5);
      const lines = shown.map((c, idx) => {
        const ref = c.reference_no ? ` (${c.reference_no})` : '';
        const auth = c.authority_name ? ` · ${c.authority_name}` : '';
        const date = c.published_date ? ` · ${String(c.published_date).slice(0, 10)}` : '';
        return `${idx + 1}. **${c.title}**${ref}${auth}${date}`;
      });

      this.pushAssistantMessage({
        text: `${tokens.length ? `Found **${list.length}** circular(s) matching **${tokens.join(', ').toUpperCase()}**:` : `Here are the latest **${shown.length}** circulars:`}\n\n${lines.join('\n')}\n\n_Tip: Click **Ask AI** on the circular chip or select it in the dropdown above for AI answers._`,
        sourceLabel: 'Live · Circular Master',
        citations: shown.slice(0, 4).map((c) => ({
          label: c.reference_no || `#${c.id}`,
          sublabel: c.title,
          externalUrl: c.pdf_url ? this.api.resolveFileUrl(c.pdf_url) || undefined : undefined
        })),
        actions: [
          { label: 'Circular Master', icon: 'pi pi-file-pdf', route: '/circulars' },
          ...(shown[0]?.id ? [{ label: `Ask AI · #${shown[0].id}`, icon: 'pi pi-comments', route: `/circulars/${shown[0].id}/chat` }] : [])
        ]
      });
    });
  }

  private answerPendingTasks(): void {
    this.api.getPendingTasks().pipe(catchError(() => of({ data: [], total: 0 }))).subscribe((res: any) => {
      this.isLoading.set(false);
      const list = Array.isArray(res?.data) ? res.data : [];
      const total = res?.total ?? list.length;
      if (!list.length) {
        this.pushAssistantMessage({
          text: 'There are currently **no pending tasks** awaiting approval (or your role does not have Task Master access).',
          sourceLabel: 'Live · Task Master',
          actions: [{ label: 'Open Task Master', icon: 'pi pi-check-square', route: '/tasks' }]
        });
        return;
      }
      const lines = list.slice(0, 5).map((t: any, i: number) => `${i + 1}. ${t.description?.slice(0, 110) || 'Task #' + t.id}${t.circular_title ? ` _(${t.circular_title})_` : ''}`);
      this.pushAssistantMessage({
        text: `You have **${total}** pending task(s) waiting for review/approval:\n\n${lines.join('\n')}`,
        sourceLabel: 'Live · Task Master',
        actions: [{ label: 'Review Tasks', icon: 'pi pi-check-square', route: '/tasks' }]
      });
    });
  }

  private answerStats(): void {
    this.api.getTaskStats().pipe(catchError(() => of(null))).subscribe((stats) => {
      this.isLoading.set(false);
      if (!stats) {
        this.pushAssistantMessage({
          text: 'Unable to load task stats for your current session. You can view your compliance status directly on the Compliance Summary page.',
          sourceLabel: 'Summary',
          actions: [{ label: 'Compliance Summary', icon: 'pi pi-chart-pie', route: '/summary' }]
        });
        return;
      }
      this.pushAssistantMessage({
        text: `**Current Task Master Snapshot:**\n• Total Tasks: **${stats.total}**\n• Approved: **${stats.approved}**\n• Pending Approval: **${stats.pending}**`,
        sourceLabel: 'Live · Task Stats',
        actions: [
          { label: 'Compliance Summary', icon: 'pi pi-chart-pie', route: '/summary' },
          { label: 'Task Master', icon: 'pi pi-check-square', route: '/tasks' }
        ]
      });
    });
  }

  private answerTaskSets(): void {
    this.api.getTaskSets().pipe(catchError(() => of([]))).subscribe((sets: any[]) => {
      this.isLoading.set(false);
      const list = Array.isArray(sets) ? sets : [];
      if (!list.length) {
        this.pushAssistantMessage({
          text: 'No Task Sets were found.',
          sourceLabel: 'Live · Task Sets',
          actions: [{ label: 'Open Task Sets', icon: 'pi pi-server', route: '/task-sets' }]
        });
        return;
      }
      const lines = list.slice(0, 6).map((s, i) => {
        const freq = s.frequency ? ` · ${s.frequency}` : '';
        const due = s.default_due_date || s.end_date ? ` · Due: ${String(s.default_due_date || s.end_date).slice(0, 10)}` : '';
        return `${i + 1}. **${s.name}**${freq}${due}`;
      });
      this.pushAssistantMessage({
        text: `Found **${list.length}** Task Set(s):\n\n${lines.join('\n')}`,
        sourceLabel: 'Live · Task Set Master',
        actions: [{ label: 'Open Task Sets', icon: 'pi pi-server', route: '/task-sets' }]
      });
    });
  }

  private answerDocuments(rawQuery: string): void {
    const cleaned = this.extractSearchTerm(rawQuery, [
      'show', 'list', 'find', 'search', 'internal', 'circulars', 'circular', 'docs', 'doc', 'documents', 'document', 'policies', 'policy', 'and', 'the', 'me'
    ]);
    this.api.getDocuments().pipe(catchError(() => of([] as ComplianceDocument[]))).subscribe((docs) => {
      this.isLoading.set(false);
      const list = Array.isArray(docs) ? docs.filter((d) => !d.is_evidence) : [];
      const filtered = cleaned
        ? list.filter((d) => `${d.document_name} ${d.document_number || ''} ${d.description || ''}`.toLowerCase().includes(cleaned.toLowerCase()))
        : list;

      if (!filtered.length) {
        this.pushAssistantMessage({
          text: `No internal documents/policies found${cleaned ? ` matching **"${cleaned}"**` : ''}.`,
          sourceLabel: 'Internal Circular / Docs',
          actions: [{ label: 'Open Docs', icon: 'pi pi-file', route: '/admin/documents' }]
        });
        return;
      }

      const lines = filtered.slice(0, 5).map((d, i) => {
        const num = d.document_number ? ` (${d.document_number})` : '';
        const dept = d.department_name ? ` · ${d.department_name}` : '';
        return `${i + 1}. **${d.document_name}**${num}${dept}`;
      });
      this.pushAssistantMessage({
        text: `Found **${filtered.length}** internal document(s)/polic(ies):\n\n${lines.join('\n')}`,
        sourceLabel: 'Live · Internal Docs',
        citations: filtered.slice(0, 4).map((d) => ({
          label: d.document_number || `Doc #${d.id}`,
          sublabel: d.document_name,
          externalUrl: d.file_url ? this.api.resolveFileUrl(d.file_url) || undefined : undefined
        })),
        actions: [{ label: 'Open Internal Docs', icon: 'pi pi-file', route: '/admin/documents' }]
      });
    });
  }

  private answerHolidays(): void {
    const now = new Date();
    this.api.getHolidays(now.getFullYear()).pipe(catchError(() => of([]))).subscribe((holidays: any[]) => {
      this.isLoading.set(false);
      const list = Array.isArray(holidays) ? holidays : [];
      const todayIso = now.toISOString().slice(0, 10);
      const upcoming = list.filter((h) => String(h.date || '').slice(0, 10) >= todayIso).slice(0, 6);
      const display = upcoming.length ? upcoming : list.slice(0, 6);

      if (!display.length) {
        this.pushAssistantMessage({
          text: `No holidays configured for **${now.getFullYear()}**.`,
          sourceLabel: 'Holidays Master',
          actions: this.userRole() === 'admin' ? [{ label: 'Holidays Master', icon: 'pi pi-calendar', route: '/admin/holidays' }] : []
        });
        return;
      }
      const lines = display.map((h) => `• **${String(h.date).slice(0, 10)}** — ${h.name}`);
      this.pushAssistantMessage({
        text: `${upcoming.length ? 'Upcoming' : 'Configured'} holidays for **${now.getFullYear()}**:\n\n${lines.join('\n')}`,
        sourceLabel: 'Live · Holidays Master',
        actions: this.userRole() === 'admin' ? [{ label: 'Manage Holidays', icon: 'pi pi-calendar', route: '/admin/holidays' }] : []
      });
    });
  }

  private answerAuthorities(): void {
    this.api.getAuthorities().pipe(catchError(() => of([]))).subscribe((auths: any[]) => {
      this.isLoading.set(false);
      const list = Array.isArray(auths) ? auths : [];
      if (!list.length) {
        this.pushAssistantMessage({ text: 'No regulatory authorities found.', sourceLabel: 'Authority Master' });
        return;
      }
      const lines = list.map((a) => `• **${a.name}**`);
      this.pushAssistantMessage({
        text: `Configured regulatory authorities (**${list.length}**):\n\n${lines.join('\n')}`,
        sourceLabel: 'Live · Authority Master',
        actions: [{ label: 'Authority Master', icon: 'pi pi-building', route: '/admin/authorities' }]
      });
    });
  }

  private answerAssignmentsGuide(): void {
    this.isLoading.set(false);
    const role = this.userRole();
    if (role === 'cco') {
      this.pushAssistantMessage({
        text: 'As **CCO**, open your **Review Queues** to inspect branch/department submissions, approve items, or send them back with remarks.',
        sourceLabel: 'Role Assistant · CCO',
        actions: [
          { label: 'CCO Circular Queue', icon: 'pi pi-shield', route: '/cco-review', queryParams: { type: 'REGULAR' } },
          { label: 'CCO Internal Queue', icon: 'pi pi-shield', route: '/cco-review', queryParams: { type: 'INTERNAL' } }
        ]
      });
    } else if (role === 'co') {
      this.pushAssistantMessage({
        text: 'As **CO**, use your **Review Queues** to verify compliance tasks and attach review remarks.',
        sourceLabel: 'Role Assistant · CO',
        actions: [
          { label: 'CO Circular Queue', icon: 'pi pi-check-circle', route: '/co-review', queryParams: { type: 'REGULAR' } },
          { label: 'CO Internal Queue', icon: 'pi pi-check-circle', route: '/co-review', queryParams: { type: 'INTERNAL' } }
        ]
      });
    } else {
      this.pushAssistantMessage({
        text: 'Go to **My Assignments** to view due tasks, upload compliance evidence, and mark items complied.',
        sourceLabel: 'Role Assistant',
        actions: [
          { label: 'My Assignments', icon: 'pi pi-book', route: '/assignments' },
          { label: 'Evidence Management', icon: 'pi pi-paperclip', route: '/admin/evidence' }
        ]
      });
    }
  }

  private askGeneralAssistantAi(question: string): void {
    this.http
      .post<{
        response?: string;
        answer?: string;
        thoughts?: string;
        model?: string;
        provider?: string;
        citations?: ChatbotCitation[];
      }>(`${this.config.apiUrl}/assistant/chat`, {
        question,
        context: {
          route: this.currentRoute(),
          role: this.userRole(),
          bankName: this.bankName()
        }
      })
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        if (!res || (!res.response && !res.answer)) {
          // Backend general assistant endpoint not available yet -> fall back cleanly to live circular search
          this.answerCirculars(question, true);
          return;
        }
        this.isLoading.set(false);
        const provider = res.provider ? String(res.provider).toUpperCase() : this.activeProvider();
        const model = res.model || this.activeModelName();
        const fullModel = model ? `${provider ? provider + ' · ' : ''}${model}` : 'AI Assistant';
        if (res.model) {
          this.activeModelName.set(res.model);
          this.activeModelLabel.set(fullModel);
        }
        this.pushAssistantMessage({
          text: res.response || res.answer || '',
          thoughts: res.thoughts || undefined,
          showThoughts: false,
          sourceLabel: `AI · ${fullModel}`,
          modelUsed: fullModel,
          citations: Array.isArray(res.citations) ? res.citations : []
        });
      });
  }

  private loadActiveAiModel(): void {
    this.aiConfigLoaded = true;
    this.http
      .get<any>(`${this.config.apiUrl}/ai-usage/summary`)
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        const cfg = res?.config;
        if (cfg?.modelName) {
          const provider = cfg.provider ? String(cfg.provider).toUpperCase() : '';
          this.activeProvider.set(provider);
          this.activeModelName.set(String(cfg.modelName));
          this.activeModelLabel.set(provider ? `${provider} · ${cfg.modelName}` : String(cfg.modelName));
        }
      });
  }

  private loadCircularOptions(): void {
    this.api.getCirculars({ page: 1, limit: 50 }).pipe(catchError(() => of({ data: [] as Circular[] }))).subscribe((res: any) => {
      const list: Circular[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      this.circularsLoaded = true;
      this.circularOptions.set(
        list.map((c) => ({
          id: Number(c.id),
          label: `${c.reference_no ? c.reference_no + ' — ' : ''}${c.title}`,
          title: c.title,
          ref: c.reference_no,
          pdfUrl: c.pdf_url
        }))
      );
    });
  }

  dismissGreeting(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.showGreeting.set(false);
    if (this.greetingTimer) {
      clearTimeout(this.greetingTimer);
      this.greetingTimer = undefined;
    }
    if (this.greetingAutoCloseTimer) {
      clearTimeout(this.greetingAutoCloseTimer);
      this.greetingAutoCloseTimer = undefined;
    }
  }

  openFromGreeting(): void {
    this.dismissGreeting();
    if (!this.isOpen()) {
      this.toggleOpen();
    }
  }

  private scheduleLoginGreeting(): void {
    if (typeof sessionStorage === 'undefined') return;
    const token = sessionStorage.getItem('auth_token') || sessionStorage.getItem('token') || '';
    const sessionTag = token ? token.slice(-10) : 'default';
    const key = `${this.greetingSessionKey}_${sessionTag}`;
    if (sessionStorage.getItem(key) === '1') return;

    this.greetingText.set(
      `Hi ${this.userName()}! Need help with a circular, policy, or task? Ask me!`
    );

    this.greetingTimer = setTimeout(() => {
      if (this.isOpen()) return;
      this.showGreeting.set(true);
      sessionStorage.setItem(key, '1');

      // Auto-close the greeting bubble smoothly after 8 seconds
      this.greetingAutoCloseTimer = setTimeout(() => {
        this.showGreeting.set(false);
      }, 8000);
    }, 600);
  }

  private syncUserContext(): void {
    const user = this.auth.currentUser() || getSessionUserObject<any>();
    const role = String(user?.role || user?.designation || 'user').toLowerCase().trim();
    this.userRole.set(role);
    this.userName.set(String(user?.name || user?.full_name || user?.username || 'User').trim());
  }

  private seedWelcomeMessage(): void {
    this.pushAssistantMessage({
      text: `Hello **${this.userName()}**! I am your **Compliance Pro Assistant**.\nAsk about circulars, pending tasks, task sets, internal docs, or holidays — or select a specific circular above to ask the AI directly with source links.`,
      sourceLabel: `Ready · ${this.roleLabel()} View`
    });
  }

  private pushUserMessage(text: string): void {
    this.messages.update((msgs) => [
      ...msgs,
      { id: `u_${Date.now()}_${Math.random()}`, role: 'user', text, timestamp: new Date() }
    ]);
    this.shouldScroll = true;
  }

  private pushAssistantMessage(partial: Omit<ChatbotMessage, 'id' | 'role' | 'timestamp'>): void {
    this.messages.update((msgs) => [
      ...msgs,
      {
        id: `a_${Date.now()}_${Math.random()}`,
        role: 'assistant',
        timestamp: new Date(),
        feedback: null,
        ...partial
      }
    ]);
    this.shouldScroll = true;
  }

  private extractSearchTerm(query: string, stopWords: string[]): string {
    const stopSet = new Set(stopWords);
    const words = query
      .replace(/[^\w\s/-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !stopSet.has(w.toLowerCase()));
    return words.join(' ').trim();
  }

  private scrollToBottom(): void {
    const el = this.messagesContainer?.nativeElement;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }
}

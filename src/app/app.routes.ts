import { Routes } from '@angular/router';
import { AppLayout } from './shell/layout/component/app.layout';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/login',
    pathMatch: 'full'
  },
  {
    path: '',
    component: AppLayout,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', loadComponent: () => import('./features/dashboard/dashboard').then(mod => mod.Dashboard) },
      { path: 'circulars', canActivate: [roleGuard('MASTERS')], loadComponent: () => import('./features/circulars/circulars.component').then(mod => mod.CircularsComponent) },
      { path: 'obligations', canActivate: [roleGuard('MASTERS')], loadComponent: () => import('./features/obligations/obligations.component').then(mod => mod.ObligationsComponent) },
      { path: 'circulars/:id/chat', canActivate: [roleGuard('MASTERS')], loadComponent: () => import('./features/circulars/circular-chat.component').then(m => m.CircularChatComponent) },
      { path: 'tasks', canActivate: [roleGuard('MASTERS')], loadComponent: () => import('./features/tasks/tasks.component').then(mod => mod.TasksComponent) },
      { path: 'assignments', canActivate: [roleGuard('ASSIGNMENTS_LIST')], loadComponent: () => import('./features/assignments/assignments').then(mod => mod.AssignmentsComponent) },
      { path: 'assignments/:id', loadComponent: () => import('./features/assignments/assignment-details').then(mod => mod.AssignmentDetailsComponent) },
      { path: 'review', canActivate: [roleGuard('REVIEWERS')], loadComponent: () => import('./features/review/review.component').then(mod => mod.ReviewComponent) },
      { path: 'review/:id', canActivate: [roleGuard('REVIEWERS')], loadComponent: () => import('./features/review/review-details.component').then(mod => mod.ReviewDetailsComponent) },
      { path: 'co-review', canActivate: [roleGuard('CO_REVIEW')], loadComponent: () => import('./features/review/co-review.component').then(mod => mod.CoReviewComponent) },
      { path: 'co-review/:id', canActivate: [roleGuard('CO_REVIEW')], loadComponent: () => import('./features/review/co-review-details.component').then(mod => mod.CoReviewDetailsComponent) },
      { path: 'cco-review', canActivate: [roleGuard('CCO_REVIEW')], loadComponent: () => import('./features/review/cco-review.component').then(mod => mod.CcoReviewComponent) },
      { path: 'cco-review/:id', canActivate: [roleGuard('CCO_REVIEW')], loadComponent: () => import('./features/review/cco-review-details.component').then(mod => mod.CcoReviewDetailsComponent) },
      { path: 'task-sets', canActivate: [roleGuard('TASK_SETS')], loadComponent: () => import('./features/task-sets/task-sets').then(mod => mod.TaskSetsComponent) },
      { path: 'notifications', loadComponent: () => import('./features/notifications/notifications').then(mod => mod.NotificationsComponent) },
      { path: 'admin/authorities', canActivate: [roleGuard('MASTERS')], loadComponent: () => import('./features/admin/authorities/authorities').then(mod => mod.Authorities) },
      { path: 'admin/branches', canActivate: [roleGuard('ADMIN_ONLY')], loadComponent: () => import('./features/admin/branches/branches').then(mod => mod.Branches) },
      { path: 'admin/users', canActivate: [roleGuard('ADMIN_ONLY')], loadComponent: () => import('./features/admin/users/users').then(mod => mod.Users) },
      { path: 'admin/task-headers', canActivate: [roleGuard('MASTERS')], loadComponent: () => import('./features/admin/task-headers.component').then(mod => mod.TaskHeadersComponent) },
      { path: 'admin/manage-assignments', canActivate: [roleGuard('ADMIN_ONLY')], loadComponent: () => import('./features/admin/manage-assignments/manage-assignments').then(mod => mod.ManageAssignmentsComponent) },
      { path: 'admin/holidays', canActivate: [roleGuard('ADMIN_ONLY')], loadComponent: () => import('./features/admin/holidays/holidays').then(mod => mod.HolidaysComponent) },
      { path: 'admin/bank-profile', canActivate: [roleGuard('MASTERS')], loadComponent: () => import('./features/admin/bank-profile/bank-profile.component').then(mod => mod.BankProfileComponent) },
      { path: 'admin/ai-usage', canActivate: [roleGuard('ADMIN_ONLY')], loadComponent: () => import('./features/admin/ai-usage/ai-usage.component').then(mod => mod.AiUsageComponent) },
      { path: 'admin/documents', loadComponent: () => import('./features/documents/documents.component').then(mod => mod.DocumentsComponent) },
      { path: 'admin/internal-circulars', redirectTo: 'admin/documents', pathMatch: 'full' },
      { path: 'internal-circulars', redirectTo: 'admin/documents', pathMatch: 'full' },
      { path: 'admin/docs', redirectTo: 'admin/documents', pathMatch: 'full' },
      { path: 'docs', redirectTo: 'admin/documents', pathMatch: 'full' },
      { path: 'admin/evidence', loadComponent: () => import('./features/evidence/evidence.component').then(mod => mod.EvidenceComponent) },
      { path: 'admin/evidence-management', redirectTo: 'admin/evidence', pathMatch: 'full' },
      { path: 'documents', redirectTo: 'admin/documents', pathMatch: 'full' },
      { path: 'evidence', redirectTo: 'admin/evidence', pathMatch: 'full' },
      { path: 'reports', canActivate: [roleGuard('REVIEWERS')], loadComponent: () => import('./features/reports/reports.component').then(mod => mod.ReportsComponent) },
      { path: 'reports/:reportSlug', canActivate: [roleGuard('REVIEWERS')], loadComponent: () => import('./features/reports/report-viewer/report-viewer.component').then(mod => mod.ReportViewerComponent) },
      { path: 'summary', loadComponent: () => import('./features/summary/summary.component').then(mod => mod.SummaryComponent) },
      { path: 'calendar', loadComponent: () => import('./features/calendar/compliance-calendar.component').then(mod => mod.ComplianceCalendarComponent) },
      { path: 'compliance-summary', redirectTo: 'summary', pathMatch: 'full' },
    ]
  },
  {
    path: 'sso',
    loadComponent: () => import('./features/auth/sso-callback.component').then(m => m.SsoCallbackComponent)
  },
  { 
    path: 'login', 
    loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent) 
  },
  { 
    path: 'forgot-password', 
    loadComponent: () => import('./features/auth/forgot-password.component').then(m => m.ForgotPasswordComponent) 
  },
  { path: '**', redirectTo: '/home' },
];
// Touch to trigger watcher reload - summary route added

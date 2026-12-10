import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService, User, getSessionUserObject } from '../services/auth/auth.service';
import { ComplianceApiService } from '../services/api/compliance-api.service';
import { NotificationService } from '../services/notification/notification.service';

export type RoutePermissionScope =
  | 'ADMIN_ONLY'
  | 'CCO_REVIEW'
  | 'CO_REVIEW'
  | 'REVIEWERS'
  | 'MASTERS'
  | 'TASK_SETS'
  | 'ASSIGNMENTS_LIST';

function getCurrentUser(authService: AuthService): User | Record<string, any> {
  return authService.currentUser() || getSessionUserObject<User>();
}

function isBranchLikeRole(role: string): boolean {
  return ['branch', 'branch_user', 'department', 'sub_department'].includes(role);
}

export function detectSubDepartmentUser(user: any, branches: any[]): boolean {
  if (!user) return false;
  const role = String(user.role || user.designation || '').toLowerCase().trim();
  const userName = String(user.username || user.name || '').toLowerCase();
  const userBranchId = user.branch_id ?? user.branchId;

  if (user.is_sub_department || user.branch_parent_id || user.parent_id) {
    return true;
  }
  if (role === 'sub_department' || role.includes('sub_dept') || role.includes('subdepartment')) {
    return true;
  }
  if (userName.includes('sub_') || userName.includes('subdept') || userName.includes('sub_dep')) {
    return true;
  }
  if (userBranchId && Array.isArray(branches) && branches.length > 0) {
    const matchedBranch = branches.find((b: any) => String(b.id) === String(userBranchId));
    if (matchedBranch && matchedBranch.parent_id !== null && matchedBranch.parent_id !== undefined) {
      return true;
    }
  }
  return false;
}

export function hasRoutePermission(
  scope: RoutePermissionScope,
  user: any,
  branches: any[],
  canCcoAccessTaskSets: boolean
): boolean {
  const role = String(user?.role || user?.designation || '').toLowerCase().trim();
  if (!role) return false;
  if (role === 'admin' || role === 'super_admin') return true;

  const isSubDept = detectSubDepartmentUser(user, branches);

  switch (scope) {
    case 'ADMIN_ONLY':
      return false;
    case 'CCO_REVIEW':
      return role === 'cco';
    case 'CO_REVIEW':
      return role === 'co';
    case 'REVIEWERS':
      return role === 'co' || role === 'cco';
    case 'MASTERS':
      if (role === 'co' || role === 'cco') return true;
      return isBranchLikeRole(role) && !isSubDept;
    case 'TASK_SETS':
      if (role === 'co') return true;
      if (role === 'cco') return canCcoAccessTaskSets;
      return isBranchLikeRole(role) && !isSubDept;
    case 'ASSIGNMENTS_LIST':
      return isBranchLikeRole(role);
    default:
      return false;
  }
}

function denyNavigation(router: Router, notification: NotificationService): UrlTree {
  notification.warn('You do not have permission to access that page.', 'Access Denied');
  return router.createUrlTree(['/home']);
}

/**
 * Route guard enforcing role and sub-department permissions on direct URL navigation.
 */
export function roleGuard(scope: RoutePermissionScope): CanActivateFn {
  return (): boolean | UrlTree | Observable<boolean | UrlTree> => {
    const authService = inject(AuthService);
    const api = inject(ComplianceApiService);
    const router = inject(Router);
    const notification = inject(NotificationService);

    if (!authService.getToken()) {
      return router.createUrlTree(['/login']);
    }

    const user = getCurrentUser(authService);
    const role = String((user as any)?.role || (user as any)?.designation || '').toLowerCase().trim();
    const userBranchId = (user as any)?.branch_id ?? (user as any)?.branchId;
    const cachedBranches = api.getCachedBranches();

    // For branch-like roles accessing MASTERS or TASK_SETS, ensure branches are loaded
    // so sub-department users cannot bypass permissions on a fresh tab/hard refresh.
    const needsBranchHierarchy =
      (scope === 'MASTERS' || scope === 'TASK_SETS') &&
      isBranchLikeRole(role) &&
      !!userBranchId &&
      (!cachedBranches || cachedBranches.length === 0);

    if (needsBranchHierarchy) {
      return api.getBranches().pipe(
        map((branches) =>
          hasRoutePermission(scope, user, branches || [], api.canCcoAccessTaskSets())
            ? true
            : denyNavigation(router, notification)
        ),
        catchError(() => of(denyNavigation(router, notification)))
      );
    }

    return hasRoutePermission(scope, user, cachedBranches || [], api.canCcoAccessTaskSets())
      ? true
      : denyNavigation(router, notification);
  };
}

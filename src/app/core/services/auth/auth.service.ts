import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, map, shareReplay, switchMap, tap } from 'rxjs/operators';
import { Observable, from, of, throwError } from 'rxjs';
import { APP_CONFIG } from '../config/config.token';
import { AuthPublicKey, encryptPassword } from './password-cipher.util';

export interface User {
  id: string;
  username: string;
  full_name?: string;
  fullName?: string;
  name?: string;
  role?: string;
  designation?: string;
  branch_id?: string | number | null;
  branchId?: string | number | null;
  branch_name?: string;
  branchName?: string;
  roleId?: string | null;
  user_type_id?: string | number | null;
  managed_branch_ids?: number[];
  managedBranchIds?: number[];
  is_sub_department?: boolean;
  branch_parent_id?: string | number | null;
  parent_id?: string | number | null;
}

export interface AuthResponse {
  access_token: string;
  user: User;
}

const TOKEN_KEY = 'token';
const USER_KEY = 'user';
export const NEW_CIRCULAR_POPUP_KEY = 'show_new_circular_popup';

/** Returns the auth JWT stored for the current browser tab only. */
export function getSessionToken(): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  return sessionStorage.getItem(TOKEN_KEY);
}

/** Returns the raw serialized user JSON for the current browser tab only. */
export function getSessionUserRaw(): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  return sessionStorage.getItem(USER_KEY);
}

/** Parses and returns the stored user object for the current browser tab (or `{}`). */
export function getSessionUserObject<T = Record<string, any>>(): T {
  const raw = getSessionUserRaw();
  if (!raw) return {} as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return {} as T;
  }
}

export function setSessionAuth(token: string, user: any): void {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSessionAuth(): void {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(NEW_CIRCULAR_POPUP_KEY);
  Object.keys(sessionStorage)
    .filter((k) => k.startsWith('compliance_chatbot_greeted'))
    .forEach((k) => sessionStorage.removeItem(k));
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private config = inject(APP_CONFIG);
  private apiUrl = `${this.config.apiUrl}/auth`;

  /** Signal to track login status reactively */
  isLoggedIn = signal<boolean>(this.checkToken());

  /** Signal to store current user details */
  currentUser = signal<User | null>(this.getUserFromStorage());

  private publicKey$: Observable<AuthPublicKey> | null = null;

  constructor() {}

  private getPublicKey(forceRefresh = false): Observable<AuthPublicKey> {
    if (!this.publicKey$ || forceRefresh) {
      this.publicKey$ = this.http.get<AuthPublicKey>(`${this.apiUrl}/public-key`).pipe(
        shareReplay(1),
        catchError((err) => {
          this.publicKey$ = null;
          return throwError(() => err);
        })
      );
    }
    return this.publicKey$;
  }

  private isPayloadEncryptionEnabled(): boolean {
    const flag = this.config.encrypt_login_payload;
    if (flag === undefined || flag === null || flag === '') {
      return true;
    }
    return flag === 1 || flag === true || String(flag).toLowerCase() === 'true' || Number(flag) === 1;
  }

  private maskPayloadFields<T extends Record<string, any>>(
    payload: T,
    fields: (keyof T)[],
    forceRefresh = false
  ): Observable<T> {
    if (!this.isPayloadEncryptionEnabled()) {
      return of(payload);
    }

    const hasPlaintextField = fields.some((field) => {
      const value = payload?.[field];
      return typeof value === 'string' && value.length > 0 && !value.startsWith('enc:v1:');
    });
    if (!hasPlaintextField) {
      return of(payload);
    }

    return this.getPublicKey(forceRefresh).pipe(
      switchMap((key) =>
        from(
          (async () => {
            const masked = { ...payload };
            for (const field of fields) {
              const value = masked[field];
              if (typeof value === 'string' && value.length > 0) {
                masked[field] = (await encryptPassword(value, key)) as T[keyof T];
              }
            }
            return masked;
          })()
        )
      )
    );
  }

  private postWithMaskedPassword<TResponse, TPayload extends Record<string, any>>(
    url: string,
    payload: TPayload,
    fields: (keyof TPayload)[]
  ): Observable<TResponse> {
    const send = (forceRefresh: boolean) =>
      this.maskPayloadFields(payload, fields, forceRefresh).pipe(
        switchMap((maskedPayload) => this.http.post<TResponse>(url, maskedPayload))
      );

    return send(false).pipe(
      catchError((err) => {
        if (err?.error?.code === 'AUTH_KEY_EXPIRED') {
          this.publicKey$ = null;
          return send(true);
        }
        return throwError(() => err);
      })
    );
  }

  login(credentials: any): Observable<any> {
    return this.postWithMaskedPassword<any, any>(`${this.apiUrl}/login`, credentials, ['password']).pipe(
      tap(res => {
        if (res && !res.requires2fa) {
          const user = this.normalizeUser(res.user);
          setSessionAuth(res.access_token, user);
          sessionStorage.setItem(NEW_CIRCULAR_POPUP_KEY, '1');
          this.isLoggedIn.set(true);
          this.currentUser.set(user);
        }
      })
    );
  }

  verify2fa(username: string, code: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/verify-2fa`, { username, code }).pipe(
      tap(res => {
        const user = this.normalizeUser(res.user);
        setSessionAuth(res.access_token, user);
        sessionStorage.setItem(NEW_CIRCULAR_POPUP_KEY, '1');
        this.isLoggedIn.set(true);
        this.currentUser.set(user);
      })
    );
  }

  ssoLogin(code: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/sso-login`, { code }).pipe(
      tap(res => {
        const user = this.normalizeUser(res.user);
        setSessionAuth(res.access_token, user);
        sessionStorage.setItem(NEW_CIRCULAR_POPUP_KEY, '1');
        this.isLoggedIn.set(true);
        this.currentUser.set(user);
      })
    );
  }

  sendResetPasswordOtp(username: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/forgot-password/send-otp`, { username });
  }

  verifyResetPasswordOtpAndReset(payload: any): Observable<any> {
    return this.postWithMaskedPassword<any, any>(
      `${this.apiUrl}/forgot-password/verify-otp-and-reset`,
      payload,
      ['newPassword']
    );
  }

  resetPasswordByLastPassword(payload: any): Observable<any> {
    return this.postWithMaskedPassword<any, any>(
      `${this.apiUrl}/forgot-password/reset-by-last-password`,
      payload,
      ['lastPassword', 'newPassword']
    );
  }

  logout(): void {
    const user = this.currentUser();
    if (user && user.id) {
      this.http.post(`${this.apiUrl}/logout`, { employee_id: Number(user.id) }).subscribe({
        next: () => this.clearSessionAndRedirect(),
        error: () => this.clearSessionAndRedirect()
      });
    } else {
      this.clearSessionAndRedirect();
    }
  }

  redirectToAssureProLogin(): void {
    const loginUrl = this.config.assureProLoginUrl;
    if (loginUrl && typeof window !== 'undefined') {
      window.location.href = loginUrl;
      return;
    }
    this.router.navigate(['/login']);
  }

  private clearSessionAndRedirect(): void {
    clearSessionAuth();
    this.isLoggedIn.set(false);
    this.currentUser.set(null);
    this.redirectToAssureProLogin();
  }

  private checkToken(): boolean {
    return !!getSessionToken();
  }

  private getUserFromStorage(): User | null {
    const userJson = getSessionUserRaw();
    if (!userJson) return null;
    try {
      return this.normalizeUser(JSON.parse(userJson));
    } catch (e) {
      console.warn('Failed to parse user from sessionStorage:', e);
      clearSessionAuth();
      return null;
    }
  }

  getToken(): string | null {
    return getSessionToken();
  }

  private normalizeUser(user: any): User | null {
    if (!user) return null;
    return {
      ...user,
      full_name: user.full_name ?? user.fullName ?? user.name ?? '',
      fullName: user.fullName ?? user.full_name ?? user.name ?? '',
      name: user.name ?? user.full_name ?? user.fullName ?? '',
      role: user.role ?? user.designation ?? '',
      designation: user.designation ?? user.role ?? '',
      branch_id: user.branch_id ?? user.branchId ?? null,
      branchId: user.branchId ?? user.branch_id ?? null,
      branch_name: user.branch_name ?? user.branchName ?? '',
      branchName: user.branchName ?? user.branch_name ?? '',
      managed_branch_ids: user.managed_branch_ids ?? user.managedBranchIds ?? [],
      managedBranchIds: user.managed_branch_ids ?? user.managedBranchIds ?? []
    } as User;
  }
}

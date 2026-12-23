import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth/auth.service';

@Component({
  selector: 'app-sso-callback',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="sso-container">
      <div class="sso-card">
        <div *ngIf="!error()" class="sso-state">
          <i class="pi pi-spin pi-spinner sso-spinner"></i>
          <h2>Signing you in to CompliancePro...</h2>
          <p>Verifying your AssurePro session, please wait.</p>
        </div>

        <div *ngIf="error()" class="sso-state error">
          <i class="pi pi-exclamation-triangle sso-error-icon"></i>
          <h2>Single Sign-On Failed</h2>
          <p>{{ error() }}</p>
          <button type="button" class="sso-btn" (click)="goToLogin()">
            Go to Login
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .sso-container {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #f4f6fb;
        padding: 16px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
      }
      .sso-card {
        width: 100%;
        max-width: 420px;
        background: #ffffff;
        border-radius: 12px;
        padding: 36px 28px;
        text-align: center;
        border: 1px solid #e2e8f0;
        border-top: 4px solid #0e52a4;
        box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
      }
      .sso-spinner {
        font-size: 2.2rem;
        color: #0e52a4;
        margin-bottom: 14px;
      }
      .sso-error-icon {
        font-size: 2.2rem;
        color: #dc2626;
        margin-bottom: 14px;
      }
      h2 {
        margin: 0 0 8px;
        font-size: 20px;
        color: #0f172a;
      }
      p {
        margin: 0;
        font-size: 14px;
        color: #64748b;
        line-height: 1.5;
      }
      .sso-btn {
        margin-top: 20px;
        height: 38px;
        padding: 0 22px;
        border: none;
        border-radius: 8px;
        background: #0e52a4;
        color: #ffffff;
        font-weight: 600;
        cursor: pointer;
      }
    `
  ]
})
export class SsoCallbackComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(AuthService);

  error = signal<string | null>(null);

  ngOnInit(): void {
    const code =
      this.route.snapshot.queryParamMap.get('code') ||
      new URLSearchParams(window.location.search).get('code');
    if (!code) {
      this.error.set('Missing SSO verification code. Please sign in again.');
      return;
    }

    this.authService.ssoLogin(code).subscribe({
      next: () => {
        this.router.navigate(['/home'], { replaceUrl: true });
      },
      error: (err) => {
        this.error.set(
          err?.error?.message || 'Your SSO link has expired or is invalid. Please try again.'
        );
      }
    });
  }

  goToLogin(): void {
    this.authService.redirectToAssureProLogin();
  }
}

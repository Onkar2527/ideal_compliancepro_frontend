import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { APP_CONFIG } from '../../../core/services/config/config.token';

@Component({
  selector: 'app-bank-profile',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    ToggleSwitchModule,
    TagModule,
    ToastModule
  ],
  providers: [MessageService],
  templateUrl: './bank-profile.component.html',
  styleUrls: ['./bank-profile.component.scss']
})
export class BankProfileComponent implements OnInit {
  private http = inject(HttpClient);
  private config: any = inject(APP_CONFIG);
  private messageService = inject(MessageService);

  loading = signal<boolean>(false);
  saving = signal<boolean>(false);
  applying = signal<boolean>(false);
  lastResult = signal<{ total: number; applicable: number; not_applicable: number } | null>(null);

  profile: any = {
    bank_name: '',
    bank_type: 'UCB',
    ucb_tier: 'TIER_2',
    schedule_status: 'NON_SCHEDULED',
    state_scope: 'SINGLE_STATE',
    has_forex_ad: false
  };

  bankTypeOptions = [
    { label: 'Urban Co-operative Bank (UCB)', value: 'UCB' },
    { label: 'District Central Co-operative Bank (DCCB)', value: 'DCCB' },
    { label: 'Credit Society (RCS / CRCS)', value: 'CREDIT_SOCIETY' },
    { label: 'Scheduled Commercial Bank (SCB)', value: 'SCB' },
    { label: 'NBFC / Housing Finance', value: 'NBFC' }
  ];

  tierOptions = [
    { label: 'Tier 1 (Deposits up to ₹100 Cr)', value: 'TIER_1' },
    { label: 'Tier 2 (Deposits ₹100 Cr – ₹1,000 Cr)', value: 'TIER_2' },
    { label: 'Tier 3 (Deposits ₹1,000 Cr – ₹10,000 Cr)', value: 'TIER_3' },
    { label: 'Tier 4 (Deposits above ₹10,000 Cr)', value: 'TIER_4' }
  ];

  scheduleOptions = [
    { label: 'Non-Scheduled', value: 'NON_SCHEDULED' },
    { label: 'Scheduled', value: 'SCHEDULED' }
  ];

  stateScopeOptions = [
    { label: 'Single-State', value: 'SINGLE_STATE' },
    { label: 'Multi-State', value: 'MULTI_STATE' }
  ];

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.loading.set(true);
    this.http.get<any>(`${this.config.apiUrl}/bank-profile`).subscribe({
      next: (res) => {
        if (res) this.profile = { ...this.profile, ...res };
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'warn',
          summary: 'Load Failed',
          detail: 'Could not load Bank Profile. Restart backend if newly updated.'
        });
      }
    });
  }

  saveAndApply(alsoApply: boolean): void {
    this.saving.set(true);
    this.http.put<any>(`${this.config.apiUrl}/bank-profile`, this.profile).subscribe({
      next: (saved) => {
        this.profile = { ...this.profile, ...saved };
        this.saving.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Bank Profile Saved',
          detail: `Configured as ${this.profile.bank_type}${this.profile.bank_type === 'UCB' && this.profile.ucb_tier ? ' (' + this.profile.ucb_tier.replace('_', ' ') + ')' : ''}.`
        });
        if (alsoApply) {
          this.applyRulesNow();
        }
      },
      error: (err) => {
        this.saving.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Save Failed',
          detail: err?.error?.message || 'Only Admin or CCO can update Bank Profile.'
        });
      }
    });
  }

  applyRulesNow(): void {
    this.applying.set(true);
    this.http.post<any>(`${this.config.apiUrl}/bank-profile/apply-applicability`, { force: true }).subscribe({
      next: (res) => {
        this.applying.set(false);
        this.lastResult.set({
          total: res?.total || 0,
          applicable: res?.applicable || 0,
          not_applicable: res?.not_applicable || 0
        });
        this.messageService.add({
          severity: 'success',
          summary: 'Applicability Updated',
          detail: `${res?.applicable || 0} Applicable · ${res?.not_applicable || 0} Not Applicable (out of ${res?.total || 0} circulars).`
        });
      },
      error: (err) => {
        this.applying.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Rule Engine Failed',
          detail: err?.error?.message || 'Could not apply applicability rules.'
        });
      }
    });
  }
}

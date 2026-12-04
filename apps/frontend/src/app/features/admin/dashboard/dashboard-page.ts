import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type {
  AdminStatsResponse,
  ApplicationStatus,
  CareerSummary,
  VacancySummary,
} from '@up/shared';
import { AdminStatsApiService } from '../../../core/admin-stats/admin-stats.service';
import { AuthService } from '../../../core/auth/auth.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { UsersApiService } from '../../../core/users/users.service';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';
import { getBogotaTodayDateString } from '../../../shared/date-min.util';
import { UpErrorState, UpSkeleton } from '../../../shared/ui';

@Component({
  selector: 'up-admin-dashboard-page',
  imports: [UpErrorState, UpSkeleton],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
})
export class AdminDashboardPage implements OnInit {
  private readonly auth = inject(AuthService, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly statsApi = inject(AdminStatsApiService);
  private readonly usersApi = inject(UsersApiService);
  private readonly vacanciesApi = inject(VacanciesApiService);

  readonly isSuperAdmin = computed(() => this.auth?.currentUser()?.role === 'SUPER_ADMIN');

  readonly stats = signal<AdminStatsResponse | null>(null);
  readonly careers = signal<CareerSummary[]>([]);
  readonly vacancies = signal<VacancySummary[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  readonly fromDate = signal('');
  readonly toDate = signal('');
  readonly minDate = getBogotaTodayDateString();
  readonly minToDate = computed(() => {
    const from = this.fromDate().trim();
    return from && from > this.minDate ? from : this.minDate;
  });
  readonly selectedVacancyId = signal('');
  readonly selectedCareerId = signal('');

  readonly maxStatusCount = computed(() => {
    const items = this.stats()?.byStatus ?? [];
    return Math.max(1, ...items.map((item) => item.count));
  });

  readonly maxCareerCount = computed(() => {
    const items = this.stats()?.byCareer ?? [];
    return Math.max(1, ...items.map((item) => item.count));
  });

  ngOnInit(): void {
    this.usersApi.listCareers().subscribe({
      next: (careers) => this.careers.set(careers),
      error: () => undefined,
    });
    this.loadVacancies();
    this.loadStats();
    this.realtime
      ?.onTopics(['applications', 'vacancies', 'follow-ups'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event.topic === 'vacancies') {
          this.loadVacancies();
        }
        this.loadStats(true);
      });
  }

  private loadVacancies(): void {
    this.vacanciesApi
      .listVacancies({ includeArchived: true, page: 1, pageSize: 100 })
      .subscribe({
        next: (res) => this.vacancies.set(res.items),
        error: () => undefined,
      });
  }

  loadStats(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    this.statsApi
      .getStats({
        from: this.fromDate() || undefined,
        to: this.toDate() || undefined,
        vacancyId: this.selectedVacancyId() || undefined,
        careerId: this.selectedCareerId() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.stats.set(res);
          this.loading.set(false);
        },
        error: () => {
          if (!silent) {
            this.loading.set(false);
            this.error.set('No se pudieron cargar las estadísticas.');
          }
        },
      });
  }

  clearFilters(): void {
    this.fromDate.set('');
    this.toDate.set('');
    this.selectedVacancyId.set('');
    this.selectedCareerId.set('');
    this.loadStats();
  }

  barWidthPercent(value: number, max: number): number {
    if (max <= 0 || value <= 0) {
      return 0;
    }
    return Math.round((value / max) * 100);
  }

  statusLabel(status: ApplicationStatus): string {
    switch (status) {
      case 'APPROVED':
        return 'Aprobadas';
      case 'REJECTED':
        return 'Rechazadas';
      case 'PENDING':
      default:
        return 'Pendientes';
    }
  }
}

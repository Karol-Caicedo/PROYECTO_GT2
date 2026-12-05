import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import type { ApplicantFollowUpSummary, CareerSummary } from '@up/shared';
import { AuthService } from '../../../core/auth/auth.service';
import { FollowUpsApiService } from '../../../core/follow-ups/follow-ups.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { UsersApiService } from '../../../core/users/users.service';
import { PaginatedControls } from '../../../shared/pagination/paginated-controls';
import { UpEmptyState, UpErrorState, UpSkeleton } from '../../../shared/ui';

@Component({
  selector: 'up-finished-internships-page',
  imports: [PaginatedControls, UpEmptyState, UpErrorState, UpSkeleton],
  templateUrl: './finished-internships-page.html',
  styleUrl: './finished-internships-page.scss',
})
export class FinishedInternshipsPage implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService, { optional: true });
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly followUpsApi = inject(FollowUpsApiService);
  private readonly usersApi = inject(UsersApiService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly router = inject(Router, { optional: true });

  readonly items = signal<ApplicantFollowUpSummary[]>([]);
  readonly careers = signal<CareerSummary[]>([]);
  readonly selectedCareerId = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly total = signal(0);
  readonly searchTerm = signal('');

  readonly loading = signal(false);
  readonly error = signal('');

  readonly isSuperAdmin = computed(
    () => this.auth?.currentUser()?.role === 'SUPER_ADMIN',
  );

  ngOnInit(): void {
    const params = this.route?.snapshot.queryParamMap;
    if (params) {
      const page = Number.parseInt(params.get('page') ?? '1', 10);
      const pageSize = Number.parseInt(params.get('pageSize') ?? '20', 10);
      this.page.set(Number.isNaN(page) || page < 1 ? 1 : page);
      this.pageSize.set(
        Number.isNaN(pageSize) || pageSize < 1 ? 20 : Math.min(100, pageSize),
      );
      this.searchTerm.set(params.get('q') ?? '');
      this.selectedCareerId.set(params.get('careerId') ?? '');
    }

    this.usersApi.listCareers().subscribe({
      next: (careers) => this.careers.set(careers),
    });

    this.loadHistory();

    this.realtime
      ?.onTopics(['follow-ups'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadHistory(true);
      });
  }

  loadHistory(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    const careerId = this.selectedCareerId() || undefined;
    this.followUpsApi
      .listFollowUps({
        careerId,
        status: 'FINISHED',
        page: this.page(),
        pageSize: this.pageSize(),
        q: this.searchTerm() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.items.set(res.items);
          this.page.set(res.page);
          this.pageSize.set(res.pageSize);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: () => {
          if (!silent) {
            this.loading.set(false);
            this.error.set(
              'No se pudo cargar el historial de pasantías finalizadas.',
            );
          }
        },
      });
  }

  onCareerChange(careerId: string): void {
    this.selectedCareerId.set(careerId);
    this.page.set(1);
    this.syncQueryParams();
    this.loadHistory();
  }

  onQueryChange(q: string): void {
    this.searchTerm.set(q);
    this.page.set(1);
    this.syncQueryParams();
    this.loadHistory();
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.syncQueryParams();
    this.loadHistory();
  }

  onPageSizeChange(pageSize: number): void {
    this.pageSize.set(pageSize);
    this.page.set(1);
    this.syncQueryParams();
    this.loadHistory();
  }

  private syncQueryParams(): void {
    if (!this.router || !this.route) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        page: this.page() > 1 ? this.page() : null,
        pageSize: this.pageSize() !== 20 ? this.pageSize() : null,
        q: this.searchTerm() || null,
        careerId: this.selectedCareerId() || null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}

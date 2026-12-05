import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  CRITERIA_IN_REVIEW_MESSAGE,
  CRITERIA_NOT_MET_MESSAGE,
  DEFAULT_STATUS_MESSAGES,
  DISCARDED_BY_OTHER_SELECTION_MESSAGE,
  computeFollowUpRemaining,
  type ApplicantFollowUpSummary,
  type ApplicationSummary,
} from '@up/shared';
import { forkJoin } from 'rxjs';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { FollowUpsApiService } from '../../../core/follow-ups/follow-ups.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import {
  UpEmptyState,
  UpErrorState,
  UpSkeleton,
  UpStatusBadge,
} from '../../../shared/ui';

@Component({
  selector: 'up-student-dashboard-page',
  imports: [
    DatePipe,
    RouterLink,
    UpEmptyState,
    UpErrorState,
    UpSkeleton,
    UpStatusBadge,
  ],
  templateUrl: './student-dashboard-page.html',
  styleUrl: './student-dashboard-page.scss',
})
export class StudentDashboardPage implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly followUpsApi = inject(FollowUpsApiService);
  private readonly applicationsApi = inject(ApplicationsApiService);

  readonly followUp = signal<ApplicantFollowUpSummary | null>(null);
  readonly applications = signal<ApplicationSummary[]>([]);
  readonly totalApplications = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');

  readonly progressInfo = computed(() => {
    const fu = this.followUp();
    if (!fu) {
      return null;
    }
    const live = computeFollowUpRemaining(fu.hiredAt, fu.endsAt);
    const totalDays = live.totalDays;
    const elapsedDays =
      totalDays <= 0
        ? live.remainingDays === 0
          ? 0
          : 0
        : Math.max(0, Math.min(totalDays, totalDays - live.remainingDays));
    const percent =
      totalDays <= 0
        ? live.remainingDays === 0
          ? 100
          : 0
        : Math.min(100, Math.max(0, Math.round((elapsedDays / totalDays) * 100)));

    return {
      totalDays,
      elapsedDays,
      remainingDays: live.remainingDays,
      remainingLabel: live.label,
      percent,
      isFinished: live.remainingDays <= 0 && percent === 100,
    };
  });

  readonly applicationCounts = computed(() => {
    const list = this.applications();
    let inProgress = 0;
    let hired = 0;
    let closed = 0;

    for (const app of list) {
      if (
        app.criteriaStatus === 'NOT_MET' ||
        app.criteriaStatus === 'DISCARDED' ||
        app.status === 'REJECTED'
      ) {
        closed++;
      } else if (app.criteriaStatus === 'MET' && app.status === 'APPROVED') {
        hired++;
      } else {
        inProgress++;
      }
    }

    return {
      total: this.totalApplications(),
      inProgress,
      hired,
      closed,
    };
  });

  ngOnInit(): void {
    this.loadDashboard();
    this.realtime
      ?.onTopics(['applications', 'follow-ups'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadDashboard(true);
      });
  }

  loadDashboard(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }

    forkJoin({
      followUp: this.followUpsApi.getMyFollowUp(),
      applications: this.applicationsApi.getMyApplications({
        page: 1,
        pageSize: 50,
      }),
    }).subscribe({
      next: ({ followUp, applications }) => {
        this.followUp.set(followUp);
        this.applications.set(applications.items);
        this.totalApplications.set(applications.total);
        this.loading.set(false);
      },
      error: () => {
        if (!silent) {
          this.loading.set(false);
          this.error.set('No se pudo cargar la información del dashboard.');
        }
      },
    });
  }

  formatDateOnly(isoDate: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
    if (!match) {
      return isoDate;
    }
    const utcDate = new Date(
      Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12),
    );
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      dateStyle: 'medium',
    }).format(utcDate);
  }

  formatDateTime(isoTimestamp: string): string {
    const date = new Date(isoTimestamp);
    if (Number.isNaN(date.getTime())) {
      return isoTimestamp;
    }
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }

  semaphoreKind(
    app: ApplicationSummary,
  ): 'neutral' | 'pending' | 'approved' | 'rejected' {
    if (app.criteriaStatus === 'UNREVIEWED') {
      return 'neutral';
    }
    if (app.criteriaStatus === 'IN_REVIEW') {
      return 'pending';
    }
    if (
      app.criteriaStatus === 'NOT_MET' ||
      app.criteriaStatus === 'DISCARDED' ||
      app.status === 'REJECTED'
    ) {
      return 'rejected';
    }
    if (app.status === 'APPROVED') {
      return 'approved';
    }
    return 'pending';
  }

  semaphoreLabel(app: ApplicationSummary): string {
    if (app.criteriaStatus === 'UNREVIEWED') {
      return 'Sin revisar';
    }
    if (app.criteriaStatus === 'IN_REVIEW') {
      return 'En revisión';
    }
    if (app.criteriaStatus === 'NOT_MET') {
      return 'No cumple criterio';
    }
    if (app.criteriaStatus === 'DISCARDED') {
      return 'Descartada';
    }
    switch (app.status) {
      case 'APPROVED':
        return 'Contratado';
      case 'REJECTED':
        return 'Rechazado';
      default:
        return 'Pendiente';
    }
  }

  statusMessage(app: ApplicationSummary): string | null {
    if (app.criteriaStatus === 'UNREVIEWED') {
      return null;
    }
    if (app.criteriaStatus === 'IN_REVIEW') {
      return CRITERIA_IN_REVIEW_MESSAGE;
    }
    if (app.criteriaStatus === 'NOT_MET') {
      return CRITERIA_NOT_MET_MESSAGE;
    }
    if (app.criteriaStatus === 'DISCARDED') {
      return DISCARDED_BY_OTHER_SELECTION_MESSAGE;
    }
    return DEFAULT_STATUS_MESSAGES[app.status];
  }
}

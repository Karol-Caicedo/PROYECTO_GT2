import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  CRITERIA_IN_REVIEW_MESSAGE,
  CRITERIA_NOT_MET_MESSAGE,
  DEFAULT_STATUS_MESSAGES,
  DISCARDED_BY_OTHER_SELECTION_MESSAGE,
  type ApplicationEventSummary,
  type ApplicationSummary,
  type CareerSummary,
  type DocumentType,
} from '@up/shared';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { UsersApiService } from '../../../core/users/users.service';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';
import { PaginatedControls } from '../../../shared/pagination/paginated-controls';
import {
  UpEmptyState,
  UpErrorState,
  UpSkeleton,
  UpStatusBadge,
  UpTimeline,
} from '../../../shared/ui';

@Component({
  selector: 'up-history-page',
  imports: [
    DatePipe,
    PaginatedControls,
    UpEmptyState,
    UpErrorState,
    UpSkeleton,
    UpStatusBadge,
    UpTimeline,
  ],
  templateUrl: './history-page.html',
  styleUrl: './history-page.scss',
})
export class HistoryPage implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly applicationsApi = inject(ApplicationsApiService);
  private readonly usersApi = inject(UsersApiService);
  private readonly vacanciesApi = inject(VacanciesApiService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly router = inject(Router, { optional: true });

  readonly applications = signal<ApplicationSummary[]>([]);
  readonly careers = signal<CareerSummary[]>([]);
  readonly selectedCareerId = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly total = signal(0);
  readonly searchTerm = signal('');
  readonly loading = signal(false);
  readonly error = signal('');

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
      ?.onTopics(['applications'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadHistory(true);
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

  loadHistory(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    const careerId = this.selectedCareerId() || undefined;
    this.applicationsApi
      .getMyApplications({
        careerId,
        page: this.page(),
        pageSize: this.pageSize(),
        q: this.searchTerm() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.applications.set(res.items);
          this.page.set(res.page);
          this.pageSize.set(res.pageSize);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: () => {
          if (!silent) {
            this.loading.set(false);
            this.error.set('No se pudo cargar el historial de postulaciones.');
          }
        },
      });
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

  documentLabel(type: DocumentType): string {
    switch (type) {
      case 'EXTENDED_TRANSCRIPT':
        return 'Certificado de notas extendido';
      case 'CURRENT_SCHEDULE':
        return 'Horario actual';
      case 'RESUME':
        return 'Hoja de vida';
    }
  }

  documentUrl(documentId: string, download = false): string {
    return this.vacanciesApi.getDocumentUrl(documentId, download);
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
        return 'Aprobado';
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

  eventLabel(event: ApplicationEventSummary): string {
    if (event.eventType === 'SUBMITTED') {
      return 'Postulación enviada';
    }
    if (event.eventType === 'CRITERIA_IN_REVIEW') {
      return 'Postulación en revisión';
    }
    if (event.eventType === 'CRITERIA_MET') {
      return 'Criterio del perfil: Cumple';
    }
    if (event.eventType === 'CRITERIA_NOT_MET') {
      return 'Criterio del perfil: No cumple';
    }
    if (event.eventType === 'AUTO_DISCARDED') {
      return 'Postulación descartada';
    }
    return `Estado: ${event.fromStatus ?? '—'} → ${event.toStatus}`;
  }
}

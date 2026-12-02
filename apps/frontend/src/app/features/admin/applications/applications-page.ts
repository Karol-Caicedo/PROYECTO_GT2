import { HttpErrorResponse } from '@angular/common/http';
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
import {
  ADMIN_APPLICATION_SORTS,
  type AdminApplicationSort,
  type AdminApplicationView,
  type ApplicationStatus,
  type ApplicationSummary,
  type CareerSummary,
  type DocumentType,
  type VacancySummary,
} from '@up/shared';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { AuthService } from '../../../core/auth/auth.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { UsersApiService } from '../../../core/users/users.service';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';
import { PaginatedControls } from '../../../shared/pagination/paginated-controls';
import {
  UpConfirmModal,
  UpEmptyState,
  UpErrorState,
  UpSkeleton,
  UpStatusBadge,
} from '../../../shared/ui';

@Component({
  selector: 'up-admin-applications-page',
  imports: [
    PaginatedControls,
    UpConfirmModal,
    UpEmptyState,
    UpErrorState,
    UpSkeleton,
    UpStatusBadge,
  ],
  templateUrl: './applications-page.html',
  styleUrl: './applications-page.scss',
})
export class AdminApplicationsPage implements OnInit {
  private readonly auth = inject(AuthService, { optional: true });
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly applicationsApi = inject(ApplicationsApiService);
  private readonly usersApi = inject(UsersApiService);
  private readonly vacanciesApi = inject(VacanciesApiService, { optional: true });

  readonly isSuperAdmin = computed(
    () => this.auth?.currentUser()?.role === 'SUPER_ADMIN',
  );

  readonly view: AdminApplicationView =
    (this.route.snapshot.data['view'] as AdminApplicationView | undefined) ??
    'UNREVIEWED';
  readonly pageTitle =
    (this.route.snapshot.data['title'] as string | undefined) ??
    'LISTADO POSTULANTES';

  readonly applications = signal<ApplicationSummary[]>([]);
  readonly careers = signal<CareerSummary[]>([]);
  readonly vacancies = signal<VacancySummary[]>([]);
  readonly selectedCareerId = signal('');
  readonly selectedVacancyId = signal('');
  readonly selectedSort = signal<AdminApplicationSort>('created_asc');
  readonly exporting = signal(false);

  readonly filteredVacancies = computed(() => {
    const careerId = this.selectedCareerId();
    if (!careerId) {
      return this.vacancies();
    }
    return this.vacancies().filter((vacancy) => vacancy.careerId === careerId);
  });

  readonly sortSubtitle = computed(() => {
    if (this.view !== 'UNREVIEWED') {
      return 'Ordenado por promedio descendente.';
    }
    switch (this.selectedSort()) {
      case 'average_desc':
        return 'Ordenado por promedio descendente.';
      case 'average_asc':
        return 'Ordenado por promedio ascendente.';
      default:
        return 'Ordenado por orden de postulación.';
    }
  });
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly total = signal(0);
  readonly searchTerm = signal('');
  readonly loading = signal(false);
  readonly busyId = signal<string | null>(null);
  readonly error = signal('');
  readonly success = signal('');
  readonly reasonInput = signal('');
  readonly pendingAction = signal<
    | { app: ApplicationSummary; kind: 'in_review'; label: string }
    | { app: ApplicationSummary; kind: 'criteria'; met: boolean; label: string }
    | {
        app: ApplicationSummary;
        kind: 'status';
        status: ApplicationStatus;
        label: string;
      }
    | null
  >(null);

  readonly isRejectingAction = computed(() => {
    const action = this.pendingAction();
    return action?.kind === 'status' && action.status === 'REJECTED';
  });

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    if (params) {
      const page = Number.parseInt(params.get('page') ?? '1', 10);
      const pageSize = Number.parseInt(params.get('pageSize') ?? '20', 10);
      this.page.set(Number.isNaN(page) || page < 1 ? 1 : page);
      this.pageSize.set(
        Number.isNaN(pageSize) || pageSize < 1 ? 20 : Math.min(100, pageSize),
      );
      this.searchTerm.set(params.get('q') ?? '');
      this.selectedCareerId.set(params.get('careerId') ?? '');
      this.selectedVacancyId.set(params.get('vacancyId') ?? '');
      if (this.view === 'UNREVIEWED') {
        const sort = params.get('sort') as AdminApplicationSort | null;
        if (sort && ADMIN_APPLICATION_SORTS.includes(sort)) {
          this.selectedSort.set(sort);
        }
      }
    }
    this.usersApi.listCareers().subscribe({
      next: (careers) => this.careers.set(careers),
    });
    this.loadVacancies();
    this.loadApplications();
    this.realtime
      ?.onTopics(['applications', 'vacancies'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event.topic === 'vacancies') {
          this.loadVacancies();
        }
        this.loadApplications(true);
      });
  }

  private loadVacancies(): void {
    this.vacanciesApi
      ?.listVacancies({ includeArchived: true, page: 1, pageSize: 100 })
      .subscribe({
        next: (res) => this.vacancies.set(res.items),
        error: () => undefined,
      });
  }

  onCareerChange(careerId: string): void {
    this.selectedCareerId.set(careerId);
    const currentVacancyId = this.selectedVacancyId();
    if (
      careerId &&
      currentVacancyId &&
      !this.vacancies().some(
        (vacancy) =>
          vacancy.id === currentVacancyId && vacancy.careerId === careerId,
      )
    ) {
      this.selectedVacancyId.set('');
    }
    this.page.set(1);
    this.syncQueryParams();
    this.loadApplications();
  }

  onVacancyChange(vacancyId: string): void {
    this.selectedVacancyId.set(vacancyId);
    this.page.set(1);
    this.syncQueryParams();
    this.loadApplications();
  }

  onSortChange(sort: string): void {
    if (this.view !== 'UNREVIEWED') {
      return;
    }
    const nextSort: AdminApplicationSort = ADMIN_APPLICATION_SORTS.includes(
      sort as AdminApplicationSort,
    )
      ? (sort as AdminApplicationSort)
      : 'created_asc';
    this.selectedSort.set(nextSort);
    this.page.set(1);
    this.syncQueryParams();
    this.loadApplications();
  }

  onQueryChange(q: string): void {
    this.searchTerm.set(q);
    this.page.set(1);
    this.syncQueryParams();
    this.loadApplications();
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.syncQueryParams();
    this.loadApplications();
  }

  onPageSizeChange(pageSize: number): void {
    this.pageSize.set(pageSize);
    this.page.set(1);
    this.syncQueryParams();
    this.loadApplications();
  }

  loadApplications(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    const careerId = this.selectedCareerId() || undefined;
    const vacancyId = this.selectedVacancyId() || undefined;
    const sort =
      this.view === 'UNREVIEWED' && this.selectedSort() !== 'created_asc'
        ? this.selectedSort()
        : undefined;
    this.applicationsApi
      .listForAdmin(this.view, {
        careerId,
        ...(vacancyId ? { vacancyId } : {}),
        page: this.page(),
        pageSize: this.pageSize(),
        q: this.searchTerm() || undefined,
        ...(sort ? { sort } : {}),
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
            this.error.set('No se pudo cargar el listado de postulantes.');
          }
        },
      });
  }

  private syncQueryParams(): void {
    if (!this.router) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        page: this.page() > 1 ? this.page() : null,
        pageSize: this.pageSize() !== 20 ? this.pageSize() : null,
        q: this.searchTerm() || null,
        careerId: this.selectedCareerId() || null,
        vacancyId: this.selectedVacancyId() || null,
        sort:
          this.view === 'UNREVIEWED' && this.selectedSort() !== 'created_asc'
            ? this.selectedSort()
            : null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  openInReviewConfirm(app: ApplicationSummary): void {
    this.reasonInput.set('');
    this.pendingAction.set({
      app,
      kind: 'in_review',
      label: `Marcar en revisión la postulación de ${app.student.fullName}`,
    });
  }

  openCriteriaConfirm(app: ApplicationSummary, met: boolean): void {
    this.reasonInput.set('');
    this.pendingAction.set({
      app,
      kind: 'criteria',
      met,
      label: met
        ? `Confirmar que ${app.student.fullName} cumple con los criterios`
        : `Confirmar que ${app.student.fullName} NO cumple con los criterios`,
    });
  }

  openStatusConfirm(app: ApplicationSummary, status: ApplicationStatus): void {
    this.reasonInput.set('');
    const labelMap: Record<ApplicationStatus, string> = {
      APPROVED: `Aprobar la postulación de ${app.student.fullName}`,
      REJECTED: `Rechazar la postulación de ${app.student.fullName}`,
      PENDING: `Dejar como pendiente la postulación de ${app.student.fullName}`,
    };
    this.pendingAction.set({
      app,
      kind: 'status',
      status,
      label: labelMap[status],
    });
  }

  cancelConfirm(): void {
    this.pendingAction.set(null);
    this.reasonInput.set('');
  }

  confirmPendingAction(): void {
    const action = this.pendingAction();
    if (!action) {
      return;
    }
    const reason = this.reasonInput().trim() || undefined;
    if (action.kind === 'in_review') {
      this.markInReview(action.app, reason);
    } else if (action.kind === 'criteria') {
      this.reviewCriteria(action.app, action.met, reason);
    } else {
      this.changeStatus(action.app, action.status, reason);
    }
  }

  markInReview(app: ApplicationSummary, reason?: string): void {
    if (this.busyId()) {
      return;
    }
    this.busyId.set(app.id);
    this.error.set('');
    this.success.set('');

    this.applicationsApi.markInReview(app.id, reason).subscribe({
      next: (updated) => {
        this.applications.update((list) =>
          list.map((a) => (a.id === app.id ? updated : a)),
        );
        this.busyId.set(null);
        this.pendingAction.set(null);
        this.reasonInput.set('');
        this.success.set('Postulación marcada en revisión.');
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo marcar la postulación en revisión.'),
        );
      },
    });
  }

  reviewCriteria(app: ApplicationSummary, met: boolean, reason?: string): void {
    if (this.busyId()) {
      return;
    }
    this.busyId.set(app.id);
    this.error.set('');
    this.success.set('');

    this.applicationsApi.reviewCriteria(app.id, met, reason).subscribe({
      next: () => {
        this.applications.update((list) => list.filter((a) => a.id !== app.id));
        this.total.update((t) => Math.max(0, t - 1));
        this.busyId.set(null);
        this.pendingAction.set(null);
        this.reasonInput.set('');
        this.success.set(
          met
            ? 'Postulante marcado como que cumple criterios.'
            : 'Postulante marcado como que no cumple criterios.',
        );
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.error.set(this.extractError(err, 'No se pudo evaluar el criterio.'));
      },
    });
  }

  changeStatus(
    app: ApplicationSummary,
    status: ApplicationStatus,
    reason?: string,
  ): void {
    if (this.busyId()) {
      return;
    }
    this.busyId.set(app.id);
    this.error.set('');
    this.success.set('');

    this.applicationsApi.updateStatus(app.id, status, reason).subscribe({
      next: (updated) => {
        const staysInView =
          (this.view === 'MET' && status === 'PENDING') ||
          (this.view === 'APPROVED' && status === 'APPROVED');

        if (staysInView) {
          this.applications.update((list) =>
            list.map((a) => (a.id === app.id ? updated : a)),
          );
        } else {
          this.applications.update((list) => list.filter((a) => a.id !== app.id));
          this.total.update((t) => Math.max(0, t - 1));
        }
        this.busyId.set(null);
        this.pendingAction.set(null);
        this.reasonInput.set('');
        this.success.set(
          status === 'PENDING'
            ? 'Postulación actualizada como pendiente.'
            : 'Estado de la postulación actualizado.',
        );
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.error.set(this.extractError(err, 'No se pudo actualizar el estado.'));
      },
    });
  }

  documentShortLabel(type: DocumentType): string {
    switch (type) {
      case 'EXTENDED_TRANSCRIPT':
        return 'Notas';
      case 'CURRENT_SCHEDULE':
        return 'Horario';
      case 'RESUME':
        return 'CV';
    }
  }

  documentUrl(documentId: string, download = false): string {
    return this.vacanciesApi?.getDocumentUrl(documentId, download) ?? '';
  }

  rejectedOutcomeLabel(app: ApplicationSummary): string {
    return app.criteriaStatus === 'NOT_MET'
      ? 'No cumple criterios'
      : 'Rechazado';
  }

  rejectedReason(app: ApplicationSummary): string | null {
    const matching = [...app.events]
      .reverse()
      .find(
        (ev) =>
          (ev.eventType === 'CRITERIA_NOT_MET' ||
            (ev.eventType === 'STATUS_CHANGED' && ev.toStatus === 'REJECTED')) &&
          Boolean(ev.reason?.trim()),
      );
    return matching?.reason?.trim() ?? null;
  }

  exportReport(format: 'csv' | 'xlsx'): void {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(true);
    this.error.set('');

    const vacancyId = this.selectedVacancyId() || undefined;
    const sort =
      this.view === 'UNREVIEWED' && this.selectedSort() !== 'created_asc'
        ? this.selectedSort()
        : undefined;

    this.applicationsApi
      .exportApplications(format, {
        view: this.view,
        careerId: this.selectedCareerId() || undefined,
        ...(vacancyId ? { vacancyId } : {}),
        q: this.searchTerm() || undefined,
        ...(sort ? { sort } : {}),
      })
      .subscribe({
        next: (blob) => {
          this.exporting.set(false);
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `postulaciones.${format}`;
          link.click();
          URL.revokeObjectURL(url);
        },
        error: (err: unknown) => {
          this.exporting.set(false);
          this.error.set(
            this.extractError(err, 'No se pudo exportar el reporte.'),
          );
        },
      });
  }

  private extractError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = (err.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(msg) && msg.length > 0) {
        return msg[0];
      }
      if (typeof msg === 'string' && msg.length > 0) {
        return msg;
      }
    }
    return fallback;
  }
}

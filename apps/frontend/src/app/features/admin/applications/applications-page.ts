import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import type {
  AdminApplicationView,
  ApplicationStatus,
  ApplicationSummary,
  CareerSummary,
  DocumentType,
} from '@up/shared';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { UsersApiService } from '../../../core/users/users.service';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';

@Component({
  selector: 'up-admin-applications-page',
  templateUrl: './applications-page.html',
  styleUrl: './applications-page.scss',
})
export class AdminApplicationsPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly applicationsApi = inject(ApplicationsApiService);
  private readonly usersApi = inject(UsersApiService);
  private readonly vacanciesApi = inject(VacanciesApiService);

  readonly view: AdminApplicationView =
    (this.route.snapshot.data['view'] as AdminApplicationView | undefined) ??
    'UNREVIEWED';
  readonly pageTitle =
    (this.route.snapshot.data['title'] as string | undefined) ??
    'LISTADO POSTULANTES';

  readonly applications = signal<ApplicationSummary[]>([]);
  readonly careers = signal<CareerSummary[]>([]);
  readonly selectedCareerId = signal('');
  readonly loading = signal(false);
  readonly busyId = signal<string | null>(null);
  readonly error = signal('');
  readonly success = signal('');

  ngOnInit(): void {
    this.usersApi.listCareers().subscribe({
      next: (careers) => this.careers.set(careers),
    });
    this.loadApplications();
  }

  onCareerChange(careerId: string): void {
    this.selectedCareerId.set(careerId);
    this.loadApplications();
  }

  loadApplications(): void {
    this.loading.set(true);
    this.error.set('');
    const careerId = this.selectedCareerId() || undefined;
    this.applicationsApi.listForAdmin(this.view, careerId).subscribe({
      next: (items) => {
        this.applications.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudo cargar el listado de postulantes.');
      },
    });
  }

  reviewCriteria(app: ApplicationSummary, met: boolean): void {
    if (this.busyId()) {
      return;
    }
    this.busyId.set(app.id);
    this.error.set('');
    this.success.set('');

    this.applicationsApi.reviewCriteria(app.id, met).subscribe({
      next: () => {
        this.applications.update((list) => list.filter((a) => a.id !== app.id));
        this.busyId.set(null);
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

  changeStatus(app: ApplicationSummary, status: ApplicationStatus): void {
    if (this.busyId()) {
      return;
    }
    this.busyId.set(app.id);
    this.error.set('');
    this.success.set('');

    this.applicationsApi.updateStatus(app.id, status).subscribe({
      next: () => {
        this.applications.update((list) => list.filter((a) => a.id !== app.id));
        this.busyId.set(null);
        this.success.set('Estado de la postulación actualizado.');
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
    return this.vacanciesApi.getDocumentUrl(documentId, download);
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

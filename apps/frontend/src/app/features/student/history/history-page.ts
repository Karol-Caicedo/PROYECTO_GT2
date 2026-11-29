import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import type {
  ApplicationEventSummary,
  ApplicationSummary,
  CareerSummary,
  DocumentType,
} from '@up/shared';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { UsersApiService } from '../../../core/users/users.service';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';

@Component({
  selector: 'up-history-page',
  imports: [DatePipe],
  templateUrl: './history-page.html',
  styleUrl: './history-page.scss',
})
export class HistoryPage implements OnInit {
  private readonly applicationsApi = inject(ApplicationsApiService);
  private readonly usersApi = inject(UsersApiService);
  private readonly vacanciesApi = inject(VacanciesApiService);

  readonly applications = signal<ApplicationSummary[]>([]);
  readonly careers = signal<CareerSummary[]>([]);
  readonly selectedCareerId = signal('');
  readonly loading = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    this.usersApi.listCareers().subscribe({
      next: (careers) => this.careers.set(careers),
    });
    this.loadHistory();
  }

  onCareerChange(careerId: string): void {
    this.selectedCareerId.set(careerId);
    this.loadHistory();
  }

  loadHistory(): void {
    this.loading.set(true);
    this.error.set('');
    const careerId = this.selectedCareerId() || undefined;
    this.applicationsApi.getMyApplications(careerId).subscribe({
      next: (items) => {
        this.applications.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudo cargar el historial de postulaciones.');
      },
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

  semaphoreKind(app: ApplicationSummary): 'pending' | 'approved' | 'rejected' {
    if (app.criteriaStatus === 'NOT_MET' || app.status === 'REJECTED') {
      return 'rejected';
    }
    if (app.status === 'APPROVED') {
      return 'approved';
    }
    return 'pending';
  }

  semaphoreLabel(app: ApplicationSummary): string {
    if (app.criteriaStatus === 'NOT_MET') {
      return 'No cumple criterio';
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
    if (app.criteriaStatus === 'NOT_MET') {
      return 'No cumples con el criterio de selección para esta vacante';
    }
    if (app.status === 'REJECTED') {
      return 'Has sido rechazado';
    }
    return null;
  }

  eventLabel(event: ApplicationEventSummary): string {
    if (event.eventType === 'SUBMITTED') {
      return 'Postulación enviada (Pendiente)';
    }
    if (event.eventType === 'CRITERIA_MET') {
      return 'Criterio del perfil: Cumple';
    }
    if (event.eventType === 'CRITERIA_NOT_MET') {
      return 'Criterio del perfil: No cumple';
    }
    return `Estado: ${event.fromStatus ?? '—'} → ${event.toStatus}`;
  }
}

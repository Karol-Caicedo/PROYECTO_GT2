import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import type {
  CareerCatalogItem,
  CatalogImportConfirmResponse,
  CatalogImportPreviewResponse,
  CatalogImportType,
  CatalogStatus,
  SubjectCatalogItem,
} from '@up/shared';
import { CatalogApiService } from '../../../core/catalog/catalog.service';
import { PaginatedControls } from '../../../shared/pagination/paginated-controls';
import { UpConfirmModal, UpErrorState } from '../../../shared/ui';

type ImportWizardStep = 'upload' | 'preview' | 'summary';

@Component({
  selector: 'up-catalog-tab',
  imports: [PaginatedControls, UpConfirmModal, UpErrorState],
  templateUrl: './catalog-tab.html',
  styleUrl: './catalog-tab.scss',
})
export class CatalogTab implements OnInit {
  private readonly catalogApi = inject(CatalogApiService);

  readonly readOnly = input(false);

  readonly careers = signal<CareerCatalogItem[]>([]);
  readonly careersPage = signal(1);
  readonly careersPageSize = signal(10);
  readonly careersTotal = signal(0);
  readonly careersQuery = signal('');
  readonly careersLoading = signal(false);

  readonly subjects = signal<SubjectCatalogItem[]>([]);
  readonly subjectsPage = signal(1);
  readonly subjectsPageSize = signal(10);
  readonly subjectsTotal = signal(0);
  readonly subjectsQuery = signal('');
  readonly subjectsCareerFilter = signal('');
  readonly subjectsLoading = signal(false);

  readonly busyCareerId = signal<string | null>(null);
  readonly busySubjectId = signal<string | null>(null);
  readonly archiveConfirmCareer = signal<CareerCatalogItem | null>(null);

  readonly wizardOpen = signal(false);
  readonly wizardStep = signal<ImportWizardStep>('upload');
  readonly importType = signal<CatalogImportType>('careers');
  readonly selectedFile = signal<File | null>(null);
  readonly importLoading = signal(false);
  readonly importConfirming = signal(false);
  readonly previewResult = signal<CatalogImportPreviewResponse | null>(null);
  readonly confirmResult = signal<CatalogImportConfirmResponse | null>(null);

  readonly error = signal('');
  readonly success = signal('');

  ngOnInit(): void {
    this.loadCareers();
    this.loadSubjects();
  }

  loadCareers(): void {
    this.careersLoading.set(true);
    this.catalogApi
      .listCareers({
        page: this.careersPage(),
        pageSize: this.careersPageSize(),
        q: this.careersQuery() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.careers.set(res.items);
          this.careersPage.set(res.page);
          this.careersPageSize.set(res.pageSize);
          this.careersTotal.set(res.total);
          this.careersLoading.set(false);
        },
        error: () => {
          this.careersLoading.set(false);
          this.error.set('No se pudo cargar el catálogo de carreras.');
        },
      });
  }

  loadSubjects(): void {
    this.subjectsLoading.set(true);
    this.catalogApi
      .listSubjects({
        page: this.subjectsPage(),
        pageSize: this.subjectsPageSize(),
        q: this.subjectsQuery() || undefined,
        careerId: this.subjectsCareerFilter() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.subjects.set(res.items);
          this.subjectsPage.set(res.page);
          this.subjectsPageSize.set(res.pageSize);
          this.subjectsTotal.set(res.total);
          this.subjectsLoading.set(false);
        },
        error: () => {
          this.subjectsLoading.set(false);
          this.error.set('No se pudo cargar el catálogo de asignaturas.');
        },
      });
  }

  toggleCareerStatus(
    career: CareerCatalogItem,
    confirmWithActiveSubjects = false,
  ): void {
    if (this.busyCareerId()) {
      return;
    }
    const nextStatus: CatalogStatus =
      career.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';

    if (
      nextStatus === 'ARCHIVED' &&
      career.activeSubjectsCount > 0 &&
      !confirmWithActiveSubjects
    ) {
      this.archiveConfirmCareer.set(career);
      return;
    }

    this.busyCareerId.set(career.id);
    this.archiveConfirmCareer.set(null);
    this.error.set('');
    this.success.set('');

    this.catalogApi
      .updateCareerStatus(career.id, nextStatus, confirmWithActiveSubjects)
      .subscribe({
        next: (updated) => {
          this.careers.update((list) =>
            list.map((c) => (c.id === updated.id ? updated : c)),
          );
          this.busyCareerId.set(null);
          this.success.set(
            updated.status === 'ARCHIVED'
              ? 'Carrera archivada correctamente.'
              : 'Carrera restaurada correctamente.',
          );
        },
        error: (err: unknown) => {
          this.busyCareerId.set(null);
          this.error.set(
            this.extractError(err, 'No se pudo actualizar el estado de la carrera.'),
          );
        },
      });
  }

  toggleSubjectStatus(subject: SubjectCatalogItem): void {
    if (this.busySubjectId()) {
      return;
    }
    const nextStatus: CatalogStatus =
      subject.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';

    this.busySubjectId.set(subject.id);
    this.error.set('');
    this.success.set('');

    this.catalogApi.updateSubjectStatus(subject.id, nextStatus).subscribe({
      next: (updated) => {
        this.subjects.update((list) =>
          list.map((s) => (s.id === updated.id ? updated : s)),
        );
        this.busySubjectId.set(null);
        this.success.set(
          updated.status === 'ARCHIVED'
            ? 'Asignatura archivada correctamente.'
            : 'Asignatura restaurada correctamente.',
        );
      },
      error: (err: unknown) => {
        this.busySubjectId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo actualizar el estado de la asignatura.'),
        );
      },
    });
  }

  openWizard(type: CatalogImportType = 'careers'): void {
    this.wizardOpen.set(true);
    this.wizardStep.set('upload');
    this.importType.set(type);
    this.selectedFile.set(null);
    this.previewResult.set(null);
    this.confirmResult.set(null);
    this.error.set('');
    this.success.set('');
  }

  closeWizard(): void {
    this.wizardOpen.set(false);
    this.selectedFile.set(null);
    this.previewResult.set(null);
    this.confirmResult.set(null);
  }

  downloadTemplate(type: CatalogImportType): void {
    const content =
      type === 'careers'
        ? '\uFEFFcodigo_carrera,nombre_carrera\r\nING-SIS,Ingeniería de Sistemas\r\nADM-EMP,Administración de Empresas\r\n'
        : '\uFEFFcodigo_carrera,codigo_asignatura,nombre_asignatura\r\nING-SIS,BD-101,Bases de Datos I\r\nING-SIS,SW-202,Ingeniería de Software\r\n';
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      type === 'careers' ? 'plantilla-carreras.csv' : 'plantilla-asignaturas.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.selectedFile.set(file);
    this.previewResult.set(null);
    this.confirmResult.set(null);
    this.error.set('');
    if (!file) {
      return;
    }

    this.importLoading.set(true);
    this.catalogApi.previewImport(this.importType(), file).subscribe({
      next: (preview) => {
        this.previewResult.set(preview);
        this.wizardStep.set('preview');
        this.importLoading.set(false);
      },
      error: (err: unknown) => {
        this.importLoading.set(false);
        this.error.set(
          this.extractError(err, 'No se pudo previsualizar el archivo CSV.'),
        );
      },
    });
  }

  confirmImport(): void {
    const file = this.selectedFile();
    if (!file || this.importConfirming()) {
      return;
    }
    this.importConfirming.set(true);
    this.error.set('');

    this.catalogApi.confirmImport(this.importType(), file).subscribe({
      next: (res) => {
        this.confirmResult.set(res);
        this.wizardStep.set('summary');
        this.importConfirming.set(false);
        this.loadCareers();
        this.loadSubjects();
      },
      error: (err: unknown) => {
        this.importConfirming.set(false);
        this.error.set(
          this.extractError(err, 'No se pudo confirmar la importación.'),
        );
      },
    });
  }

  downloadErrorReport(): void {
    const summary = this.confirmResult();
    if (!summary || summary.errorRows.length === 0) {
      return;
    }
    this.catalogApi
      .downloadErrorReport(summary.type, summary.errorRows)
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `errores-${summary.type === 'subjects' ? 'asignaturas' : 'carreras'}.csv`;
          link.click();
          URL.revokeObjectURL(url);
        },
        error: () => {
          this.error.set('No se pudo descargar el reporte de errores.');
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

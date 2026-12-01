import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import type {
  CareerCatalogItem,
  CatalogImportConfirmResponse,
  CatalogImportPreviewResponse,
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

  readonly deletingCareerId = signal<string | null>(null);
  readonly careerToDelete = signal<CareerCatalogItem | null>(null);

  readonly wizardOpen = signal(false);
  readonly wizardStep = signal<ImportWizardStep>('upload');
  readonly selectedFile = signal<File | null>(null);
  readonly importLoading = signal(false);
  readonly importConfirming = signal(false);
  readonly previewResult = signal<CatalogImportPreviewResponse | null>(null);
  readonly confirmResult = signal<CatalogImportConfirmResponse | null>(null);

  readonly error = signal('');
  readonly success = signal('');

  ngOnInit(): void {
    this.loadCareers();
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

  confirmDeleteCareer(career: CareerCatalogItem): void {
    this.careerToDelete.set(career);
    this.error.set('');
    this.success.set('');
  }

  cancelDeleteCareer(): void {
    this.careerToDelete.set(null);
  }

  executeDeleteCareer(): void {
    const career = this.careerToDelete();
    if (!career || this.deletingCareerId()) {
      return;
    }

    this.deletingCareerId.set(career.id);
    this.error.set('');
    this.success.set('');

    this.catalogApi.deleteCareer(career.id).subscribe({
      next: () => {
        this.careers.update((list) => list.filter((c) => c.id !== career.id));
        this.careersTotal.update((total) => Math.max(0, total - 1));
        this.deletingCareerId.set(null);
        this.careerToDelete.set(null);
        this.success.set(`Carrera "${career.name}" eliminada correctamente.`);
      },
      error: (err: unknown) => {
        this.deletingCareerId.set(null);
        this.careerToDelete.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo eliminar la carrera.'),
        );
      },
    });
  }

  openWizard(): void {
    this.wizardOpen.set(true);
    this.wizardStep.set('upload');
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

  downloadTemplate(): void {
    const content =
      '\uFEFFcodigo_carrera,nombre_carrera\r\nING-SIS,Ingeniería de Sistemas\r\nADM-EMP,Administración de Empresas\r\n';
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'plantilla-carreras.csv';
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
    this.catalogApi.previewImport(file).subscribe({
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

    this.catalogApi.confirmImport(file).subscribe({
      next: (res) => {
        this.confirmResult.set(res);
        this.wizardStep.set('summary');
        this.importConfirming.set(false);
        this.loadCareers();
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
      .downloadErrorReport(summary.errorRows, summary.type)
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'errores-carreras.csv';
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

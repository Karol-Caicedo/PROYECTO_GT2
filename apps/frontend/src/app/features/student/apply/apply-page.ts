import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type {
  DocumentType,
  PreviousSubmissionSummary,
  VacancySummary,
} from '@up/shared';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import {
  UpEmptyState,
  UpErrorState,
  UpIcon,
  UpSkeleton,
  UpStatusBadge,
} from '../../../shared/ui';

const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'up-apply-page',
  imports: [
    ReactiveFormsModule,
    UpEmptyState,
    UpErrorState,
    UpIcon,
    UpSkeleton,
    UpStatusBadge,
  ],
  templateUrl: './apply-page.html',
  styleUrl: './apply-page.scss',
})
export class ApplyPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly applicationsApi = inject(ApplicationsApiService);

  formatDate(iso: string | null | undefined): string {
    if (!iso) {
      return '';
    }
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  }

  readonly vacancies = signal<VacancySummary[]>([]);
  readonly previousSubmission = signal<PreviousSubmissionSummary | null>(null);
  readonly hasActiveSelection = signal(false);
  readonly selectionLockMessage = signal<string | null>(null);
  readonly selectedVacancy = signal<VacancySummary | null>(null);
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  readonly extendedTranscript = signal<File | null>(null);
  readonly currentSchedule = signal<File | null>(null);
  readonly resume = signal<File | null>(null);
  readonly fileErrors = signal<{
    extendedTranscript?: string;
    currentSchedule?: string;
    resume?: string;
  }>({});
  readonly dragOverField = signal<
    'extendedTranscript' | 'currentSchedule' | 'resume' | null
  >(null);

  readonly form = this.fb.nonNullable.group({
    average: [
      '',
      [
        Validators.required,
        (control: { value: unknown }) => {
          if (!control.value && control.value !== 0) {
            return null;
          }
          const str = String(control.value).trim().replace(',', '.');
          const num = Number(str);
          if (Number.isNaN(num)) {
            return { invalidAverage: true };
          }
          if (num < 0 || num > 100) {
            return { invalidRange: true };
          }
          return null;
        },
      ],
    ],
  });

  ngOnInit(): void {
    this.loadAvailable();
    this.realtime
      ?.onTopics(['vacancies', 'applications'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadAvailable(true);
      });
  }

  loadAvailable(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    this.applicationsApi.getAvailableVacancies().subscribe({
      next: (res) => {
        this.hasActiveSelection.set(res.hasActiveSelection);
        this.selectionLockMessage.set(res.selectionLockMessage);
        this.vacancies.set(res.vacancies);
        this.previousSubmission.set(res.previousSubmission ?? null);
        this.loading.set(false);
      },
      error: () => {
        if (!silent) {
          this.loading.set(false);
          this.error.set('No se pudieron cargar las vacantes disponibles.');
        }
      },
    });
  }

  openApply(vacancy: VacancySummary): void {
    if (this.hasActiveSelection() || vacancy.slotsFull) {
      return;
    }
    this.selectedVacancy.set(vacancy);
    this.error.set('');
    this.success.set('');
    this.form.reset({ average: '' });
    this.extendedTranscript.set(null);
    this.currentSchedule.set(null);
    this.resume.set(null);
    this.fileErrors.set({});
  }

  fieldForDocumentType(
    type: DocumentType,
  ): 'extendedTranscript' | 'currentSchedule' | 'resume' {
    switch (type) {
      case 'EXTENDED_TRANSCRIPT':
        return 'extendedTranscript';
      case 'CURRENT_SCHEDULE':
        return 'currentSchedule';
      case 'RESUME':
        return 'resume';
    }
  }

  replacementFileFor(type: DocumentType): File | null {
    switch (type) {
      case 'EXTENDED_TRANSCRIPT':
        return this.extendedTranscript();
      case 'CURRENT_SCHEDULE':
        return this.currentSchedule();
      case 'RESUME':
        return this.resume();
    }
  }

  fileErrorFor(type: DocumentType): string | undefined {
    return this.fileErrors()[this.fieldForDocumentType(type)];
  }

  clearReplacementFile(type: DocumentType): void {
    this.assignValidatedFile(this.fieldForDocumentType(type), null);
  }

  onReplacementFileSelected(type: DocumentType, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file) {
      this.assignValidatedFile(this.fieldForDocumentType(type), file);
    }
    input.value = '';
  }

  cancelApply(): void {
    this.selectedVacancy.set(null);
  }

  onFileSelected(
    field: 'extendedTranscript' | 'currentSchedule' | 'resume',
    event: Event,
  ): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.assignValidatedFile(field, file);
  }

  onDragOver(
    field: 'extendedTranscript' | 'currentSchedule' | 'resume',
    event: DragEvent,
  ): void {
    event.preventDefault();
    this.dragOverField.set(field);
  }

  onDragLeave(): void {
    this.dragOverField.set(null);
  }

  onDrop(
    field: 'extendedTranscript' | 'currentSchedule' | 'resume',
    event: DragEvent,
  ): void {
    event.preventDefault();
    this.dragOverField.set(null);
    const file = event.dataTransfer?.files?.[0] ?? null;
    this.assignValidatedFile(field, file);
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private assignValidatedFile(
    field: 'extendedTranscript' | 'currentSchedule' | 'resume',
    file: File | null,
  ): void {
    if (file) {
      const isPdf =
        file.type === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        this.fileErrors.update((e) => ({
          ...e,
          [field]: 'Solo se admiten archivos en formato PDF.',
        }));
        return;
      }
      if (file.size > MAX_PDF_SIZE_BYTES) {
        this.fileErrors.update((e) => ({
          ...e,
          [field]: 'El archivo supera el límite de 10 MB.',
        }));
        return;
      }
    }
    this.fileErrors.update((e) => ({ ...e, [field]: undefined }));
    if (field === 'extendedTranscript') {
      this.extendedTranscript.set(file);
    } else if (field === 'currentSchedule') {
      this.currentSchedule.set(file);
    } else {
      this.resume.set(file);
    }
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

  onSubmit(): void {
    const vacancy = this.selectedVacancy();
    if (!vacancy) {
      return;
    }

    const previous = this.previousSubmission();
    if (previous) {
      const replacementFiles = {
        ...(this.extendedTranscript()
          ? { extendedTranscript: this.extendedTranscript()! }
          : {}),
        ...(this.currentSchedule()
          ? { currentSchedule: this.currentSchedule()! }
          : {}),
        ...(this.resume() ? { resume: this.resume()! } : {}),
      };
      const hasReplacements = Object.keys(replacementFiles).length > 0;

      this.submitting.set(true);
      this.error.set('');
      this.success.set('');

      const request$ = hasReplacements
        ? this.applicationsApi.submitApplication(
            vacancy.id,
            undefined,
            replacementFiles,
          )
        : this.applicationsApi.submitApplication(vacancy.id);

      request$.subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.selectedVacancy.set(null);
          this.extendedTranscript.set(null);
          this.currentSchedule.set(null);
          this.resume.set(null);
          this.fileErrors.set({});
          this.vacancies.update((list) =>
            list.filter((v) => v.id !== vacancy.id),
          );
          if (created?.documents?.length >= 3) {
            this.previousSubmission.set({
              average: created.average,
              documents: created.documents,
            });
          }
          this.success.set('Postulación enviada correctamente.');
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          const msg =
            err instanceof HttpErrorResponse
              ? ((err.error as { message?: string } | null)?.message ??
                'No se pudo enviar la postulación.')
              : 'No se pudo enviar la postulación.';
          this.error.set(msg);
        },
      });
      return;
    }

    const transcript = this.extendedTranscript();
    const schedule = this.currentSchedule();
    const cv = this.resume();

    if (this.form.invalid || !transcript || !schedule || !cv) {
      this.form.markAllAsTouched();
      if (!transcript || !schedule || !cv) {
        this.error.set(
          'Debes adjuntar los 3 documentos en PDF (certificado de notas extendido, horario actual y hoja de vida).',
        );
      }
      return;
    }

    const rawAverage = this.form.getRawValue().average;
    const average = Number(String(rawAverage).trim().replace(',', '.'));
    this.submitting.set(true);
    this.error.set('');
    this.success.set('');

    this.applicationsApi
      .submitApplication(vacancy.id, average, {
        extendedTranscript: transcript,
        currentSchedule: schedule,
        resume: cv,
      })
      .subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.selectedVacancy.set(null);
          this.vacancies.update((list) =>
            list.filter((v) => v.id !== vacancy.id),
          );
          if (created?.documents?.length >= 3) {
            this.previousSubmission.set({
              average: created.average,
              documents: created.documents,
            });
          }
          this.success.set('Postulación enviada correctamente.');
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          const msg =
            err instanceof HttpErrorResponse
              ? ((err.error as { message?: string } | null)?.message ??
                'No se pudo enviar la postulación.')
              : 'No se pudo enviar la postulación.';
          this.error.set(msg);
        },
      });
  }
}

import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { VacancySummary } from '@up/shared';
import { ApplicationsApiService } from '../../../core/applications/applications.service';

@Component({
  selector: 'up-apply-page',
  imports: [ReactiveFormsModule],
  templateUrl: './apply-page.html',
  styleUrl: './apply-page.scss',
})
export class ApplyPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly applicationsApi = inject(ApplicationsApiService);

  formatDate(iso: string | null | undefined): string {
    if (!iso) {
      return '';
    }
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      dateStyle: 'medium',
    }).format(new Date(iso));
  }

  readonly vacancies = signal<VacancySummary[]>([]);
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

  readonly form = this.fb.nonNullable.group({
    average: [
      '',
      [Validators.required, Validators.min(0), Validators.max(20)],
    ],
  });

  ngOnInit(): void {
    this.loadAvailable();
  }

  loadAvailable(): void {
    this.loading.set(true);
    this.error.set('');
    this.applicationsApi.getAvailableVacancies().subscribe({
      next: (res) => {
        this.hasActiveSelection.set(res.hasActiveSelection);
        this.selectionLockMessage.set(res.selectionLockMessage);
        this.vacancies.set(res.vacancies);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudieron cargar las vacantes disponibles.');
      },
    });
  }

  openApply(vacancy: VacancySummary): void {
    if (this.hasActiveSelection()) {
      return;
    }
    this.selectedVacancy.set(vacancy);
    this.error.set('');
    this.success.set('');
    this.form.reset({ average: '' });
    this.extendedTranscript.set(null);
    this.currentSchedule.set(null);
    this.resume.set(null);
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
    if (field === 'extendedTranscript') {
      this.extendedTranscript.set(file);
    } else if (field === 'currentSchedule') {
      this.currentSchedule.set(file);
    } else {
      this.resume.set(file);
    }
  }

  onSubmit(): void {
    const vacancy = this.selectedVacancy();
    const transcript = this.extendedTranscript();
    const schedule = this.currentSchedule();
    const cv = this.resume();

    if (!vacancy || this.form.invalid || !transcript || !schedule || !cv) {
      this.form.markAllAsTouched();
      if (!transcript || !schedule || !cv) {
        this.error.set(
          'Debes adjuntar los 3 documentos en PDF (certificado de notas extendido, horario actual y hoja de vida).',
        );
      }
      return;
    }

    const average = Number(this.form.getRawValue().average);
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
        next: () => {
          this.submitting.set(false);
          this.selectedVacancy.set(null);
          this.vacancies.update((list) =>
            list.filter((v) => v.id !== vacancy.id),
          );
          this.success.set(
            'Postulación enviada correctamente. Su estado inicial es Pendiente.',
          );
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

import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { VacancySummary } from '@up/shared';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';

@Component({
  selector: 'up-vacancies-page',
  imports: [ReactiveFormsModule],
  templateUrl: './vacancies-page.html',
  styleUrl: './vacancies-page.scss',
})
export class VacanciesPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly vacanciesApi = inject(VacanciesApiService);

  readonly vacancies = signal<VacancySummary[]>([]);
  readonly includeArchived = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly archivingId = signal<string | null>(null);
  readonly formOpen = signal(false);
  readonly editingVacancy = signal<VacancySummary | null>(null);
  readonly error = signal('');
  readonly success = signal('');

  readonly visibleVacancies = computed(() =>
    this.includeArchived()
      ? this.vacancies()
      : this.vacancies().filter((v) => !v.isArchived),
  );

  readonly form = this.fb.nonNullable.group({
    companyName: ['', [Validators.required, Validators.maxLength(160)]],
    description: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadVacancies();
  }

  loadVacancies(): void {
    this.loading.set(true);
    this.error.set('');
    this.vacanciesApi.listVacancies(true).subscribe({
      next: (items) => {
        this.vacancies.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudieron cargar las vacantes.');
      },
    });
  }

  openCreate(): void {
    this.editingVacancy.set(null);
    this.error.set('');
    this.success.set('');
    this.form.reset({ companyName: '', description: '' });
    this.formOpen.set(true);
  }

  openEdit(vacancy: VacancySummary): void {
    this.editingVacancy.set(vacancy);
    this.error.set('');
    this.success.set('');
    this.form.reset({
      companyName: vacancy.companyName,
      description: vacancy.description,
    });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingVacancy.set(null);
  }

  onSubmit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      companyName: raw.companyName.trim(),
      description: raw.description.trim(),
    };
    const editing = this.editingVacancy();
    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    if (editing) {
      this.vacanciesApi.updateVacancy(editing.id, payload).subscribe({
        next: (updated) => {
          this.vacancies.update((list) =>
            list.map((v) => (v.id === updated.id ? updated : v)),
          );
          this.saving.set(false);
          this.formOpen.set(false);
          this.editingVacancy.set(null);
          this.success.set('Vacante actualizada correctamente.');
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.error.set(this.extractError(err, 'No se pudo actualizar la vacante.'));
        },
      });
      return;
    }

    this.vacanciesApi.createVacancy(payload).subscribe({
      next: (created) => {
        this.vacancies.update((list) => [created, ...list]);
        this.saving.set(false);
        this.formOpen.set(false);
        this.success.set('Vacante creada correctamente.');
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(this.extractError(err, 'No se pudo crear la vacante.'));
      },
    });
  }

  archive(vacancy: VacancySummary): void {
    if (this.archivingId() || vacancy.isArchived) {
      return;
    }

    this.archivingId.set(vacancy.id);
    this.error.set('');
    this.success.set('');

    this.vacanciesApi.archiveVacancy(vacancy.id).subscribe({
      next: (archived) => {
        this.vacancies.update((list) =>
          list.map((v) => (v.id === archived.id ? archived : v)),
        );
        this.archivingId.set(null);
        this.success.set('Vacante archivada correctamente.');
      },
      error: (err: unknown) => {
        this.archivingId.set(null);
        this.error.set(this.extractError(err, 'No se pudo archivar la vacante.'));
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

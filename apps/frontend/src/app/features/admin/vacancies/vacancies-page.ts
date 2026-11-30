import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type { VacancySummary } from '@up/shared';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';
import { PaginatedControls } from '../../../shared/pagination/paginated-controls';

@Component({
  selector: 'up-vacancies-page',
  imports: [ReactiveFormsModule, PaginatedControls],
  templateUrl: './vacancies-page.html',
  styleUrl: './vacancies-page.scss',
})
export class VacanciesPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly vacanciesApi = inject(VacanciesApiService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly router = inject(Router, { optional: true });

  readonly vacancies = signal<VacancySummary[]>([]);
  readonly includeArchived = signal(false);
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly total = signal(0);
  readonly searchTerm = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly archivingId = signal<string | null>(null);
  readonly formOpen = signal(false);
  readonly editingVacancy = signal<VacancySummary | null>(null);
  readonly error = signal('');
  readonly success = signal('');

  readonly visibleVacancies = this.vacancies;

  readonly form = this.fb.nonNullable.group({
    companyName: ['', [Validators.required, Validators.maxLength(160)]],
    description: ['', [Validators.required]],
    closesAt: [''],
    slots: ['', [Validators.pattern(/^[1-9]\d*$/)]],
  });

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
      this.includeArchived.set(params.get('includeArchived') === 'true');
    }
    this.loadVacancies();
  }

  loadVacancies(): void {
    this.loading.set(true);
    this.error.set('');
    this.vacanciesApi
      .listVacancies({
        includeArchived: this.includeArchived(),
        page: this.page(),
        pageSize: this.pageSize(),
        q: this.searchTerm() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.vacancies.set(res.items);
          this.page.set(res.page);
          this.pageSize.set(res.pageSize);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.error.set('No se pudieron cargar las vacantes.');
        },
      });
  }

  onToggleArchived(checked: boolean): void {
    this.includeArchived.set(checked);
    this.page.set(1);
    this.syncQueryParams();
    this.loadVacancies();
  }

  onQueryChange(q: string): void {
    this.searchTerm.set(q);
    this.page.set(1);
    this.syncQueryParams();
    this.loadVacancies();
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.syncQueryParams();
    this.loadVacancies();
  }

  onPageSizeChange(pageSize: number): void {
    this.pageSize.set(pageSize);
    this.page.set(1);
    this.syncQueryParams();
    this.loadVacancies();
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
        includeArchived: this.includeArchived() ? 'true' : null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  openCreate(): void {
    this.editingVacancy.set(null);
    this.error.set('');
    this.success.set('');
    this.form.reset({
      companyName: '',
      description: '',
      closesAt: '',
      slots: '',
    });
    this.formOpen.set(true);
  }

  openEdit(vacancy: VacancySummary): void {
    this.editingVacancy.set(vacancy);
    this.error.set('');
    this.success.set('');
    this.form.reset({
      companyName: vacancy.companyName,
      description: vacancy.description,
      closesAt: this.toDateInputValue(vacancy.closesAt),
      slots: vacancy.slots !== null && vacancy.slots !== undefined ? String(vacancy.slots) : '',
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
    const closesAtTrimmed = raw.closesAt.trim();
    const slotsTrimmed = String(raw.slots ?? '').trim();
    const payload = {
      companyName: raw.companyName.trim(),
      description: raw.description.trim(),
      closesAt: closesAtTrimmed ? closesAtTrimmed : null,
      slots: slotsTrimmed ? Number.parseInt(slotsTrimmed, 10) : null,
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

  formatDate(iso: string | null | undefined): string {
    if (!iso) {
      return '';
    }
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      dateStyle: 'medium',
    }).format(new Date(iso));
  }

  private toDateInputValue(iso: string | null | undefined): string {
    if (!iso) {
      return '';
    }
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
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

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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type { CareerSummary, VacancySummary } from '@up/shared';
import { AuthService } from '../../../core/auth/auth.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { UsersApiService } from '../../../core/users/users.service';
import { VacanciesApiService } from '../../../core/vacancies/vacancies.service';
import { PaginatedControls } from '../../../shared/pagination/paginated-controls';
import { getBogotaTodayDateTimeMin } from '../../../shared/date-min.util';
import {
  UpConfirmModal,
  UpEmptyState,
  UpErrorState,
  UpSkeleton,
  UpStatusBadge,
} from '../../../shared/ui';

@Component({
  selector: 'up-vacancies-page',
  imports: [
    ReactiveFormsModule,
    PaginatedControls,
    UpConfirmModal,
    UpEmptyState,
    UpErrorState,
    UpSkeleton,
    UpStatusBadge,
  ],
  templateUrl: './vacancies-page.html',
  styleUrl: './vacancies-page.scss',
})
export class VacanciesPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly vacanciesApi = inject(VacanciesApiService);
  private readonly auth = inject(AuthService, { optional: true });
  private readonly usersApi = inject(UsersApiService, { optional: true });
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly router = inject(Router, { optional: true });

  readonly vacancies = signal<VacancySummary[]>([]);
  readonly careers = signal<CareerSummary[]>([]);
  readonly selectedCareerId = signal('');
  readonly includeArchived = signal(false);
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly total = signal(0);
  readonly searchTerm = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly archivingId = signal<string | null>(null);
  readonly vacancyToDelete = signal<VacancySummary | null>(null);
  readonly deletingId = signal<string | null>(null);
  readonly formOpen = signal(false);
  readonly editingVacancy = signal<VacancySummary | null>(null);
  readonly error = signal('');
  readonly success = signal('');
  readonly minCloseDateTime = getBogotaTodayDateTimeMin();

  readonly visibleVacancies = this.vacancies;
  readonly isSuperAdmin = computed(() => this.auth?.currentUser()?.role === 'SUPER_ADMIN');
  readonly availableCareers = computed(() => {
    const user = this.auth?.currentUser();
    if (user?.role === 'CAREER_ADMIN') {
      return user.careers;
    }
    return this.careers();
  });
  readonly showCareerFilter = computed(
    () => this.isSuperAdmin(),
  );
  readonly viewingScopeText = computed(() => {
    const selected = this.selectedCareerId();
    if (selected) {
      const match = this.availableCareers().find((c) => c.id === selected);
      return `Estás viendo: ${match?.name ?? 'Carrera seleccionada'}`;
    }
    const user = this.auth?.currentUser();
    if (user?.role === 'CAREER_ADMIN') {
      if (user.careers.length === 0) {
        return 'Estás viendo: Sin carreras asignadas';
      }
      return `Estás viendo: ${user.careers.map((c) => c.name).join(', ')}`;
    }
    return 'Estás viendo: Todas las carreras';
  });

  readonly form = this.fb.nonNullable.group({
    careerId: ['', [Validators.required]],
    companyName: ['', [Validators.required, Validators.maxLength(160)]],
    description: ['', [Validators.required]],
    closesAt: [''],
    slots: [
      '',
      [
        (control: { value: unknown }) => {
          const raw = String(control.value ?? '').trim();
          if (!raw) {
            return null;
          }
          if (!/^\d+$/.test(raw)) {
            return { invalidSlots: true };
          }
          if (Number.parseInt(raw, 10) < 1) {
            return { minSlots: true };
          }
          return null;
        },
      ],
    ],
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
      this.selectedCareerId.set(params.get('careerId') ?? '');
    }
    if (this.auth?.currentUser()?.role !== 'CAREER_ADMIN' && this.usersApi) {
      this.usersApi.listCareers().subscribe({
        next: (list) => this.careers.set(list),
        error: () => undefined,
      });
    }
    this.loadVacancies();
    this.realtime
      ?.onTopics(['vacancies', 'applications'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadVacancies(true);
      });
  }

  loadVacancies(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    this.vacanciesApi
      .listVacancies({
        includeArchived: this.includeArchived(),
        page: this.page(),
        pageSize: this.pageSize(),
        q: this.searchTerm() || undefined,
        careerId: this.selectedCareerId() || undefined,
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
          if (!silent) {
            this.loading.set(false);
            this.error.set('No se pudieron cargar las vacantes.');
          }
        },
      });
  }

  onCareerFilterChange(careerId: string): void {
    this.selectedCareerId.set(careerId);
    this.page.set(1);
    this.syncQueryParams();
    this.loadVacancies();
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
        careerId: this.selectedCareerId() || null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  openCreate(): void {
    this.editingVacancy.set(null);
    this.error.set('');
    this.success.set('');
    const careers = this.availableCareers();
    const defaultCareerId =
      careers.length === 1 ? careers[0].id : this.selectedCareerId();
    this.form.reset({
      careerId: defaultCareerId,
      companyName: '',
      description: '',
      closesAt: '',
      slots: '',
    });
    if (this.auth?.currentUser()?.role === 'CAREER_ADMIN' && careers.length === 1) {
      this.form.controls.careerId.disable();
    } else {
      this.form.controls.careerId.enable();
    }
    this.formOpen.set(true);
  }

  openEdit(vacancy: VacancySummary): void {
    this.editingVacancy.set(vacancy);
    this.error.set('');
    this.success.set('');
    this.form.reset({
      careerId: vacancy.careerId,
      companyName: vacancy.companyName,
      description: vacancy.description,
      closesAt: this.toDateInputValue(vacancy.closesAt),
      slots:
        vacancy.slots !== null && vacancy.slots !== undefined
          ? String(vacancy.slots)
          : '',
    });
    this.form.controls.careerId.disable();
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
    const basePayload = {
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
      this.vacanciesApi.updateVacancy(editing.id, basePayload).subscribe({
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

    this.vacanciesApi
      .createVacancy({
        ...basePayload,
        careerId: raw.careerId,
      })
      .subscribe({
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

  confirmDelete(vacancy: VacancySummary): void {
    this.vacancyToDelete.set(vacancy);
    this.error.set('');
    this.success.set('');
  }

  cancelDelete(): void {
    this.vacancyToDelete.set(null);
  }

  executeDelete(): void {
    const vacancy = this.vacancyToDelete();
    if (!vacancy || this.deletingId()) {
      return;
    }

    this.deletingId.set(vacancy.id);
    this.error.set('');
    this.success.set('');

    this.vacanciesApi.deleteVacancy(vacancy.id).subscribe({
      next: () => {
        this.vacancies.update((list) => list.filter((v) => v.id !== vacancy.id));
        this.deletingId.set(null);
        this.vacancyToDelete.set(null);
        this.total.update((t) => Math.max(0, t - 1));
        this.success.set(`Vacante "${vacancy.companyName}" eliminada correctamente.`);
      },
      error: (err: unknown) => {
        this.deletingId.set(null);
        this.vacancyToDelete.set(null);
        this.error.set(this.extractError(err, 'No se pudo eliminar la vacante.'));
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
      timeStyle: 'short',
    }).format(new Date(iso));
  }

  private toDateInputValue(iso: string | null | undefined): string {
    if (!iso) {
      return '';
    }
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(iso));
    const map: Record<string, string> = {};
    for (const part of parts) {
      if (part.type !== 'literal') {
        map[part.type] = part.value;
      }
    }
    return `${map['year']}-${map['month']}-${map['day']}T${map['hour']}:${map['minute']}`;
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

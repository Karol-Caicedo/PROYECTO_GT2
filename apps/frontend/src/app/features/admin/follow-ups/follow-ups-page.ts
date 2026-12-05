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
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  FOLLOW_UP_ASSIGNED_FUNCTIONS_MAX_WORDS,
  FOLLOW_UP_PERFORMANCE_MAX_WORDS,
  computeAgreementDuration,
  computeFollowUpRemaining,
  countWords,
  type ApplicantFollowUpSummary,
  type CareerSummary,
  type HiredCandidateSummary,
} from '@up/shared';
import { AuthService } from '../../../core/auth/auth.service';
import { FollowUpsApiService } from '../../../core/follow-ups/follow-ups.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { UsersApiService } from '../../../core/users/users.service';
import { PaginatedControls } from '../../../shared/pagination/paginated-controls';
import { getBogotaTodayDateString } from '../../../shared/date-min.util';
import {
  UpEmptyState,
  UpErrorState,
  UpLowercaseEmailDirective,
  UpSkeleton,
  UpStatusBadge,
} from '../../../shared/ui';

function maxWordsValidator(maxWords: number) {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = typeof control.value === 'string' ? control.value : '';
    const words = countWords(value);
    if (words > maxWords) {
      return { maxWords: { max: maxWords, actual: words } };
    }
    return null;
  };
}

@Component({
  selector: 'up-follow-ups-page',
  imports: [
    ReactiveFormsModule,
    UpLowercaseEmailDirective,
    PaginatedControls,
    UpEmptyState,
    UpErrorState,
    UpSkeleton,
    UpStatusBadge,
  ],
  templateUrl: './follow-ups-page.html',
  styleUrl: './follow-ups-page.scss',
})
export class FollowUpsPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService, { optional: true });
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly followUpsApi = inject(FollowUpsApiService);
  private readonly usersApi = inject(UsersApiService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly router = inject(Router, { optional: true });

  readonly maxAssignedFunctionsWords = FOLLOW_UP_ASSIGNED_FUNCTIONS_MAX_WORDS;
  readonly maxPerformanceWords = FOLLOW_UP_PERFORMANCE_MAX_WORDS;
  readonly minDate = getBogotaTodayDateString();

  readonly followUps = signal<ApplicantFollowUpSummary[]>([]);
  readonly candidates = signal<HiredCandidateSummary[]>([]);
  readonly careers = signal<CareerSummary[]>([]);
  readonly selectedCareerId = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly total = signal(0);
  readonly searchTerm = signal('');

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  readonly formOpen = signal(false);
  readonly editingItem = signal<ApplicantFollowUpSummary | null>(null);
  readonly expandedId = signal<string | null>(null);
  readonly matchedCandidate = signal<HiredCandidateSummary | null>(null);
  readonly studentCodeInput = signal('');
  readonly hiredAtInput = signal('');
  readonly endsAtInput = signal('');
  readonly assignedFunctionsInput = signal('');
  readonly performanceInput = signal('');

  readonly isSuperAdmin = computed(
    () => this.auth?.currentUser()?.role === 'SUPER_ADMIN',
  );

  readonly assignedFunctionsWordCount = computed(() =>
    countWords(this.assignedFunctionsInput()),
  );

  readonly performanceWordCount = computed(() =>
    countWords(this.performanceInput()),
  );

  readonly agreementDurationPreview = computed(() =>
    computeAgreementDuration(
      this.hiredAtInput().trim(),
      this.endsAtInput().trim(),
    ),
  );

  readonly remainingPreview = computed(() => {
    const start = this.hiredAtInput().trim();
    const end = this.endsAtInput().trim();
    if (!start || !end) {
      return null;
    }
    if (end < start) {
      return {
        invalid: true,
        label: 'La fecha de fin no puede ser anterior a la fecha de contratación.',
      };
    }
    const info = computeFollowUpRemaining(start, end);
    return { invalid: false, label: info.label, totalDays: info.totalDays };
  });

  readonly availableCandidatesForCreate = computed(() =>
    this.candidates().filter((c) => !c.hasFollowUp),
  );

  readonly minEndsAt = computed(() => {
    const start = this.hiredAtInput().trim();
    return start && start > this.minDate ? start : this.minDate;
  });

  readonly form = this.fb.nonNullable.group({
    contractNumber: ['', [Validators.required, Validators.maxLength(120)]],
    studentCode: ['', [Validators.required, Validators.maxLength(50)]],
    hiredAt: ['', [Validators.required]],
    endsAt: ['', [Validators.required]],
    companyTutorName: ['', [Validators.required, Validators.maxLength(200)]],
    companyEmail: [
      '',
      [Validators.required, Validators.email, Validators.maxLength(254)],
    ],
    facultyTutorName: ['', [Validators.required, Validators.maxLength(200)]],
    facultyEmail: [
      '',
      [Validators.required, Validators.email, Validators.maxLength(254)],
    ],
    assignedFunctions: [
      '',
      [
        Validators.required,
        maxWordsValidator(FOLLOW_UP_ASSIGNED_FUNCTIONS_MAX_WORDS),
      ],
    ],
    performance: [
      '',
      [Validators.required, maxWordsValidator(FOLLOW_UP_PERFORMANCE_MAX_WORDS)],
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
      this.selectedCareerId.set(params.get('careerId') ?? '');
    }

    this.usersApi.listCareers().subscribe({
      next: (careers) => this.careers.set(careers),
    });

    this.form.controls.hiredAt.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.hiredAtInput.set(value));

    this.form.controls.endsAt.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.endsAtInput.set(value));

    this.loadCandidates();
    this.loadFollowUps();

    this.realtime
      ?.onTopics(['follow-ups', 'applications'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadCandidates();
        this.loadFollowUps(true);
      });
  }

  loadCandidates(): void {
    const careerId = this.selectedCareerId() || undefined;
    this.followUpsApi.listCandidates(careerId).subscribe({
      next: (list) => {
        this.candidates.set(list);
        if (!this.editingItem() && this.studentCodeInput()) {
          this.syncCandidateByCode(this.studentCodeInput());
        }
      },
    });
  }

  loadFollowUps(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    const careerId = this.selectedCareerId() || undefined;
    this.followUpsApi
      .listFollowUps({
        careerId,
        status: 'ACTIVE',
        page: this.page(),
        pageSize: this.pageSize(),
        q: this.searchTerm() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.followUps.set(res.items);
          this.page.set(res.page);
          this.pageSize.set(res.pageSize);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: () => {
          if (!silent) {
            this.loading.set(false);
            this.error.set(
              'No se pudieron cargar los registros de seguimiento.',
            );
          }
        },
      });
  }

  onCareerChange(careerId: string): void {
    this.selectedCareerId.set(careerId);
    this.page.set(1);
    this.syncQueryParams();
    this.loadCandidates();
    this.loadFollowUps();
  }

  onQueryChange(q: string): void {
    this.searchTerm.set(q);
    this.page.set(1);
    this.syncQueryParams();
    this.loadFollowUps();
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.syncQueryParams();
    this.loadFollowUps();
  }

  onPageSizeChange(pageSize: number): void {
    this.pageSize.set(pageSize);
    this.page.set(1);
    this.syncQueryParams();
    this.loadFollowUps();
  }

  openCreate(): void {
    this.editingItem.set(null);
    this.matchedCandidate.set(null);
    this.studentCodeInput.set('');
    this.hiredAtInput.set('');
    this.endsAtInput.set('');
    this.assignedFunctionsInput.set('');
    this.performanceInput.set('');
    this.error.set('');
    this.success.set('');
    this.form.reset({
      contractNumber: '',
      studentCode: '',
      hiredAt: '',
      endsAt: '',
      companyTutorName: '',
      companyEmail: '',
      facultyTutorName: '',
      facultyEmail: '',
      assignedFunctions: '',
      performance: '',
    });
    this.formOpen.set(true);
    this.loadCandidates();
  }

  openEdit(item: ApplicantFollowUpSummary): void {
    this.editingItem.set(item);
    this.matchedCandidate.set({
      applicationId: item.applicationId,
      applicantCode: item.applicantCode,
      studentCode: item.studentCode,
      studentName: item.studentName,
      companyName: item.companyName,
      career: item.career,
      hasFollowUp: true,
    });
    this.studentCodeInput.set(item.studentCode);
    this.hiredAtInput.set(item.hiredAt);
    this.endsAtInput.set(item.endsAt);
    this.assignedFunctionsInput.set(item.assignedFunctions);
    this.performanceInput.set(item.performance);
    this.error.set('');
    this.success.set('');
    this.form.reset({
      contractNumber: item.contractNumber,
      studentCode: item.studentCode,
      hiredAt: item.hiredAt,
      endsAt: item.endsAt,
      companyTutorName: item.companyTutorName,
      companyEmail: item.companyEmail,
      facultyTutorName: item.facultyTutorName,
      facultyEmail: item.facultyEmail,
      assignedFunctions: item.assignedFunctions,
      performance: item.performance,
    });
    this.formOpen.set(true);
  }

  cancelForm(): void {
    this.formOpen.set(false);
    this.editingItem.set(null);
    this.matchedCandidate.set(null);
    this.error.set('');
  }

  onStudentCodeInput(value: string): void {
    this.studentCodeInput.set(value);
    this.form.controls.studentCode.setValue(value);
    this.syncCandidateByCode(value);
  }

  onCandidateSelected(applicationId: string): void {
    const found =
      this.candidates().find((c) => c.applicationId === applicationId) ?? null;
    this.matchedCandidate.set(found);
    const code = found?.studentCode ?? '';
    this.studentCodeInput.set(code);
    this.form.controls.studentCode.setValue(code);
  }

  onHiredAtInput(value: string): void {
    this.hiredAtInput.set(value);
  }

  onEndsAtInput(value: string): void {
    this.endsAtInput.set(value);
  }

  onAssignedFunctionsInput(value: string): void {
    this.assignedFunctionsInput.set(value);
  }

  onPerformanceInput(value: string): void {
    this.performanceInput.set(value);
  }

  loadExistingForMatchedCandidate(): void {
    const candidate = this.matchedCandidate();
    if (!candidate) {
      return;
    }
    const existing = this.followUps().find(
      (f) => f.applicationId === candidate.applicationId,
    );
    if (existing) {
      this.openEdit(existing);
    }
  }

  toggleExpanded(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }

  remainingTone(
    item: ApplicantFollowUpSummary,
  ): 'approved' | 'pending' | 'rejected' {
    if (item.remainingDays <= 0) {
      return 'rejected';
    }
    if (item.remainingDays <= 15) {
      return 'pending';
    }
    return 'approved';
  }

  onSubmit(): void {
    this.error.set('');
    this.success.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const editing = this.editingItem();
    const raw = this.form.getRawValue();

    if (raw.endsAt < raw.hiredAt) {
      this.error.set(
        'La fecha de fin no puede ser anterior a la fecha de contratación.',
      );
      return;
    }

    if (!editing) {
      const candidate = this.matchedCandidate();
      if (!candidate) {
        this.error.set(
          'Debes escribir o seleccionar un ID perteneciente al listado de POSTULANTES CONTRATADOS.',
        );
        return;
      }
      if (candidate.hasFollowUp) {
        this.error.set(
          'Este postulante contratado ya tiene un seguimiento registrado. Usa la opción Actualizar.',
        );
        return;
      }

      this.saving.set(true);
      this.followUpsApi
        .createFollowUp({
          applicationId: candidate.applicationId,
          studentCode: candidate.studentCode,
          contractNumber: raw.contractNumber.trim(),
          hiredAt: raw.hiredAt,
          endsAt: raw.endsAt,
          agreementDuration: computeAgreementDuration(raw.hiredAt, raw.endsAt),
          companyTutorName: raw.companyTutorName.trim(),
          companyEmail: raw.companyEmail.trim().toLowerCase(),
          facultyTutorName: raw.facultyTutorName.trim(),
          facultyEmail: raw.facultyEmail.trim().toLowerCase(),
          assignedFunctions: raw.assignedFunctions.trim(),
          performance: raw.performance.trim(),
        })
        .subscribe({
          next: () => {
            this.saving.set(false);
            this.formOpen.set(false);
            this.matchedCandidate.set(null);
            this.success.set('Registro de seguimiento creado correctamente.');
            this.loadCandidates();
            this.loadFollowUps();
          },
          error: (err: unknown) => {
            this.saving.set(false);
            this.error.set(
              this.extractError(
                err,
                'No se pudo crear el registro de seguimiento.',
              ),
            );
          },
        });
      return;
    }

    this.saving.set(true);
    this.followUpsApi
      .updateFollowUp(editing.id, {
        contractNumber: raw.contractNumber.trim(),
        hiredAt: raw.hiredAt,
        endsAt: raw.endsAt,
        agreementDuration: computeAgreementDuration(raw.hiredAt, raw.endsAt),
        companyTutorName: raw.companyTutorName.trim(),
        companyEmail: raw.companyEmail.trim().toLowerCase(),
        facultyTutorName: raw.facultyTutorName.trim(),
        facultyEmail: raw.facultyEmail.trim().toLowerCase(),
        assignedFunctions: raw.assignedFunctions.trim(),
        performance: raw.performance.trim(),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.formOpen.set(false);
          this.editingItem.set(null);
          this.matchedCandidate.set(null);
          this.success.set('Registro de seguimiento actualizado correctamente.');
          this.loadCandidates();
          this.loadFollowUps();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.error.set(
            this.extractError(
              err,
              'No se pudo actualizar el registro de seguimiento.',
            ),
          );
        },
      });
  }

  private syncCandidateByCode(rawCode: string): void {
    const normalized = rawCode.trim().toLowerCase();
    if (!normalized) {
      this.matchedCandidate.set(null);
      return;
    }
    const found =
      this.candidates().find(
        (c) => c.studentCode.trim().toLowerCase() === normalized,
      ) ?? null;
    this.matchedCandidate.set(found);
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
        careerId: this.selectedCareerId() || null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private extractError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const payload = err.error as { message?: string | string[] } | null;
      if (Array.isArray(payload?.message)) {
        return payload.message.join(' ');
      }
      if (typeof payload?.message === 'string') {
        return payload.message;
      }
    }
    return fallback;
  }
}

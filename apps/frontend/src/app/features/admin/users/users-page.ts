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
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  validatePasswordPolicy,
  type AuthUser,
  type CareerSummary,
  type CsvImportPreviewResponse,
  type Role,
} from '@up/shared';
import { AuthService } from '../../../core/auth/auth.service';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { UsersApiService } from '../../../core/users/users.service';
import { PaginatedControls } from '../../../shared/pagination/paginated-controls';
import {
  UpConfirmModal,
  UpEmptyState,
  UpErrorState,
  UpSkeleton,
  UpStatusBadge,
  UpLowercaseEmailDirective,
} from '../../../shared/ui';
import { CatalogTab } from './catalog-tab';

function passwordPolicyValidator(
  isRequired: () => boolean,
): (control: AbstractControl) => ValidationErrors | null {
  return (control: AbstractControl) => {
    const value = typeof control.value === 'string' ? control.value : '';
    if (!value) {
      return isRequired() ? { required: true } : null;
    }
    const errors = validatePasswordPolicy(value);
    return errors.length > 0 ? { policy: errors[0] } : null;
  };
}

@Component({
  selector: 'up-users-page',
  imports: [
    ReactiveFormsModule,
    PaginatedControls,
    CatalogTab,
    UpConfirmModal,
    UpEmptyState,
    UpErrorState,
    UpSkeleton,
    UpStatusBadge,
    UpLowercaseEmailDirective,
  ],
  templateUrl: './users-page.html',
  styleUrl: './users-page.scss',
})
export class UsersPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly usersApi = inject(UsersApiService);
  private readonly auth = inject(AuthService, { optional: true });
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly router = inject(Router, { optional: true });

  readonly isSuperAdmin = computed(
    () => this.auth?.currentUser()?.role === 'SUPER_ADMIN',
  );
  readonly currentAdminCareer = computed<CareerSummary | null>(() => {
    const user = this.auth?.currentUser();
    if (user?.role === 'CAREER_ADMIN') {
      return user.careers?.[0] ?? user.career ?? null;
    }
    return null;
  });
  readonly users = signal<AuthUser[]>([]);
  readonly activeTab = signal<'users' | 'catalog'>('users');
  readonly careers = signal<CareerSummary[]>([]);
  readonly selectedCareerIds = signal<string[]>([]);
  readonly scopeEditorUser = signal<AuthUser | null>(null);
  readonly scopeSaving = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly togglingId = signal<string | null>(null);
  readonly userToDelete = signal<AuthUser | null>(null);
  readonly deletingId = signal<string | null>(null);
  readonly error = signal('');
  readonly success = signal('');

  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly total = signal(0);
  readonly roleFilter = signal<'ALL' | Role>('ALL');
  readonly searchTerm = signal('');
  readonly formOpen = signal(false);
  readonly editingUser = signal<AuthUser | null>(null);
  readonly importOpen = signal(false);
  readonly importFile = signal<File | null>(null);
  readonly importPreview = signal<CsvImportPreviewResponse | null>(null);
  readonly importLoading = signal(false);
  readonly importConfirming = signal(false);

  readonly filteredUsers = this.users;

  readonly form = this.fb.nonNullable.group({
    role: ['STUDENT' as Role, [Validators.required]],
    code: ['', [Validators.required, Validators.maxLength(50)]],
    fullName: ['', [Validators.required, Validators.maxLength(200)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    careerId: [''],
    password: [
      '',
      [passwordPolicyValidator(() => this.editingUser() === null)],
    ],
  });

  readonly isStudentRole = computed(
    () => this.selectedRole() === 'STUDENT',
  );
  readonly isCareerAdminRole = computed(
    () => this.selectedRole() === 'CAREER_ADMIN',
  );
  readonly selectedRole = signal<Role>('STUDENT');

  constructor() {
    this.form.controls.email.valueChanges.subscribe((val) => {
      if (val && /[A-Z]/.test(val)) {
        this.form.controls.email.setValue(val.toLowerCase(), { emitEvent: false });
      }
    });
  }

  protected onEmailInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input?.value && /[A-Z]/.test(input.value)) {
      const lower = input.value.toLowerCase();
      const start = input.selectionStart;
      const end = input.selectionEnd;
      input.value = lower;
      if (start !== null && end !== null) {
        input.setSelectionRange(start, end);
      }
      this.form.controls.email.setValue(lower, { emitEvent: false });
    }
  }

  ngOnInit(): void {
    const params = this.route?.snapshot.queryParamMap;
    if (params) {
      const page = Number.parseInt(params.get('page') ?? '1', 10);
      const pageSize = Number.parseInt(params.get('pageSize') ?? '20', 10);
      const q = params.get('q') ?? '';
      const role = params.get('role');
      this.page.set(Number.isNaN(page) || page < 1 ? 1 : page);
      this.pageSize.set(
        Number.isNaN(pageSize) || pageSize < 1 ? 20 : Math.min(100, pageSize),
      );
      this.searchTerm.set(q);
      if (role === 'STUDENT' || role === 'CAREER_ADMIN' || role === 'SUPER_ADMIN') {
        this.roleFilter.set(role);
      }
    }
    this.loadCareers();
    this.loadUsers();
    this.realtime
      ?.onTopics(['users'])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadUsers(true);
      });
  }

  loadCareers(): void {
    this.usersApi.listCareers().subscribe({
      next: (careers) => this.careers.set(careers),
      error: () => this.error.set('No se pudieron cargar las carreras.'),
    });
  }

  loadUsers(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set('');
    }
    const role = this.roleFilter();

    this.usersApi
      .listUsers({
        ...(role !== 'ALL' ? { role } : {}),
        ...(this.searchTerm() ? { q: this.searchTerm() } : {}),
        page: this.page(),
        pageSize: this.pageSize(),
      })
      .subscribe({
        next: (res) => {
          this.users.set(res.items);
          this.page.set(res.page);
          this.pageSize.set(res.pageSize);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: () => {
          if (!silent) {
            this.loading.set(false);
            this.error.set('No se pudo cargar el listado de usuarios.');
          }
        },
      });
  }

  setRoleFilter(role: 'ALL' | Role): void {
    this.roleFilter.set(role);
    this.page.set(1);
    this.syncQueryParams();
    this.loadUsers();
  }

  onQueryChange(q: string): void {
    this.searchTerm.set(q);
    this.page.set(1);
    this.syncQueryParams();
    this.loadUsers();
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.syncQueryParams();
    this.loadUsers();
  }

  onPageSizeChange(pageSize: number): void {
    this.pageSize.set(pageSize);
    this.page.set(1);
    this.syncQueryParams();
    this.loadUsers();
  }

  private syncQueryParams(): void {
    if (!this.router || !this.route) {
      return;
    }
    const role = this.roleFilter();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        page: this.page() > 1 ? this.page() : null,
        pageSize: this.pageSize() !== 20 ? this.pageSize() : null,
        q: this.searchTerm() || null,
        role: role !== 'ALL' ? role : null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  openCreate(role: Role = 'STUDENT'): void {
    this.editingUser.set(null);
    this.scopeEditorUser.set(null);
    this.selectedRole.set(role);
    this.selectedCareerIds.set([]);
    this.error.set('');
    this.success.set('');
    const defaultCareerId = this.isSuperAdmin()
      ? (this.careers()[0]?.id ?? '')
      : (this.currentAdminCareer()?.id ?? this.careers()[0]?.id ?? '');
    this.form.reset({
      role,
      code: '',
      fullName: '',
      email: '',
      careerId: defaultCareerId,
      password: '',
    });
    if (this.isSuperAdmin()) {
      this.form.controls.role.enable();
      this.form.controls.careerId.enable();
    } else {
      this.form.controls.role.disable();
      this.form.controls.careerId.disable();
    }
    this.syncCareerValidator(role);
    this.form.controls.password.updateValueAndValidity();
    this.formOpen.set(true);
  }

  openEdit(user: AuthUser): void {
    this.editingUser.set(user);
    this.scopeEditorUser.set(null);
    this.selectedRole.set(user.role);
    this.error.set('');
    this.success.set('');
    this.form.reset({
      role: user.role,
      code: user.code,
      fullName: user.fullName,
      email: user.email,
      careerId: user.career?.id ?? '',
      password: '',
    });
    this.form.controls.role.disable();
    if (user.role === 'STUDENT' && !this.isSuperAdmin()) {
      this.form.controls.careerId.disable();
    } else {
      this.form.controls.careerId.enable();
    }
    this.syncCareerValidator(user.role);
    this.form.controls.password.updateValueAndValidity();
    this.formOpen.set(true);
  }

  openScopeEditor(user: AuthUser): void {
    this.formOpen.set(false);
    this.scopeEditorUser.set(user);
    this.selectedCareerIds.set([...user.careerIds]);
    this.error.set('');
    this.success.set('');
  }

  closeScopeEditor(): void {
    this.scopeEditorUser.set(null);
  }

  toggleScopeCareer(careerId: string, checked: boolean): void {
    this.selectedCareerIds.update((current) =>
      checked
        ? current.includes(careerId)
          ? current
          : [...current, careerId]
        : current.filter((id) => id !== careerId),
    );
  }

  saveScopes(): void {
    const target = this.scopeEditorUser();
    if (!target || this.scopeSaving()) {
      return;
    }
    this.scopeSaving.set(true);
    this.error.set('');
    this.success.set('');
    this.usersApi
      .updateUserScopes(target.id, { careerIds: this.selectedCareerIds() })
      .subscribe({
        next: (updated) => {
          this.users.update((list) =>
            list.map((u) => (u.id === updated.id ? updated : u)),
          );
          this.scopeSaving.set(false);
          this.scopeEditorUser.set(null);
          this.success.set('Carreras asignadas actualizadas correctamente.');
        },
        error: (err: unknown) => {
          this.scopeSaving.set(false);
          this.error.set(
            this.extractErrorMessage(err, 'No se pudieron actualizar las carreras.'),
          );
        },
      });
  }

  roleLabel(role: Role): string {
    if (role === 'SUPER_ADMIN') {
      return 'Admin general';
    }
    if (role === 'CAREER_ADMIN') {
      return 'Admin de carrera';
    }
    return 'Estudiante';
  }

  formatUserCareers(user: AuthUser): string {
    if (user.role === 'CAREER_ADMIN') {
      return user.careers.length > 0
        ? user.careers.map((c) => c.name).join(', ')
        : 'Sin carreras';
    }
    if (user.role === 'SUPER_ADMIN') {
      return 'Todas';
    }
    return user.career?.name || '—';
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingUser.set(null);
  }

  onRoleChange(role: Role): void {
    this.selectedRole.set(role);
    this.syncCareerValidator(role);
  }

  onSubmit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const studentCareerId = this.isSuperAdmin()
      ? raw.careerId
      : (this.currentAdminCareer()?.id || raw.careerId);
    const editing = this.editingUser();
    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    if (editing) {
      this.usersApi
        .updateUser(editing.id, {
          code: raw.code.trim(),
          fullName: raw.fullName.trim(),
          email: raw.email.trim().toLowerCase(),
        ...(editing.role === 'STUDENT' && this.isSuperAdmin() && raw.careerId
            ? { careerId: raw.careerId }
            : {}),
          ...(raw.password ? { password: raw.password } : {}),
        })
        .subscribe({
          next: (updated) => {
            this.users.update((list) =>
              list.map((u) => (u.id === updated.id ? updated : u)),
            );
            this.saving.set(false);
            this.formOpen.set(false);
            this.editingUser.set(null);
            this.success.set('Usuario actualizado correctamente.');
          },
          error: (err: unknown) => {
            this.saving.set(false);
            this.error.set(this.extractErrorMessage(err, 'No se pudo actualizar el usuario.'));
          },
        });
      return;
    }

    this.usersApi
      .createUser({
        role: raw.role,
        code: raw.code.trim(),
        fullName: raw.fullName.trim(),
        email: raw.email.trim().toLowerCase(),
        password: raw.password,
        ...(raw.role === 'STUDENT' ? { careerId: studentCareerId } : {}),
        ...(raw.role === 'CAREER_ADMIN' ? { careerIds: this.selectedCareerIds() } : {}),
      })
      .subscribe({
        next: (created) => {
          this.users.update((list) => [created, ...list]);
          this.saving.set(false);
          this.formOpen.set(false);
          this.success.set('Usuario creado correctamente.');
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.error.set(this.extractErrorMessage(err, 'No se pudo crear el usuario.'));
        },
      });
  }

  toggleStatus(user: AuthUser): void {
    if (this.togglingId()) {
      return;
    }
    const nextStatus = user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    this.togglingId.set(user.id);
    this.error.set('');
    this.success.set('');

    this.usersApi.updateUserStatus(user.id, nextStatus).subscribe({
      next: (updated) => {
        this.users.update((list) =>
          list.map((item) => (item.id === updated.id ? updated : item)),
        );
        this.togglingId.set(null);
        this.success.set(
          updated.status === 'ACTIVE'
            ? 'Usuario habilitado correctamente.'
            : 'Usuario deshabilitado correctamente.',
        );
      },
      error: (err: unknown) => {
        this.togglingId.set(null);
        this.error.set(
          this.extractErrorMessage(err, 'No se pudo cambiar el estado del usuario.'),
        );
      },
    });
  }

  confirmDelete(user: AuthUser): void {
    this.userToDelete.set(user);
    this.error.set('');
    this.success.set('');
  }

  cancelDelete(): void {
    this.userToDelete.set(null);
  }

  executeDelete(): void {
    const user = this.userToDelete();
    if (!user || this.deletingId()) {
      return;
    }

    this.deletingId.set(user.id);
    this.error.set('');
    this.success.set('');

    this.usersApi.deleteUser(user.id).subscribe({
      next: () => {
        this.users.update((list) => list.filter((item) => item.id !== user.id));
        this.deletingId.set(null);
        this.userToDelete.set(null);
        this.total.update((t) => Math.max(0, t - 1));
        this.success.set(`Usuario "${user.fullName}" eliminado correctamente.`);
      },
      error: (err: unknown) => {
        this.deletingId.set(null);
        this.userToDelete.set(null);
        this.error.set(
          this.extractErrorMessage(err, 'No se pudo eliminar el usuario.'),
        );
      },
    });
  }

  downloadUsersTemplate(): void {
    const availableCareers = this.careers();
    const career1 = availableCareers[0]?.name ?? 'Ingeniería de Sistemas';
    const career2 = availableCareers[1]?.name ?? career1;
    const content =
      `\uFEFFfullName,email,code,role,career\r\n` +
      `Juan Pérez,juan.perez@gmail.com,EST-101,STUDENT,${career1}\r\n` +
      `María Gómez,maria.gomez@gmail.com,EST-102,STUDENT,${career2}\r\n`;
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'plantilla-usuarios.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  private syncCareerValidator(role: Role): void {
    const careerControl = this.form.controls.careerId;
    if (role === 'STUDENT') {
      careerControl.setValidators([Validators.required]);
    } else {
      careerControl.clearValidators();
      careerControl.setValue('');
    }
    careerControl.updateValueAndValidity();
  }

  openImport(): void {
    this.formOpen.set(false);
    this.importOpen.set(true);
    this.importFile.set(null);
    this.importPreview.set(null);
    this.error.set('');
    this.success.set('');
  }

  closeImport(): void {
    this.importOpen.set(false);
    this.importFile.set(null);
    this.importPreview.set(null);
  }

  onCsvFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.importFile.set(file);
    this.importPreview.set(null);
    this.error.set('');
    this.success.set('');
    if (!file) {
      return;
    }

    this.importLoading.set(true);
    this.usersApi.previewImport(file).subscribe({
      next: (preview) => {
        this.importPreview.set(preview);
        this.importLoading.set(false);
      },
      error: (err: unknown) => {
        this.importLoading.set(false);
        this.error.set(
          this.extractErrorMessage(err, 'No se pudo previsualizar el archivo CSV.'),
        );
      },
    });
  }

  confirmCsvImport(): void {
    const file = this.importFile();
    const preview = this.importPreview();
    if (!file || !preview || preview.errorCount > 0 || preview.validCount === 0) {
      return;
    }
    if (this.importConfirming()) {
      return;
    }

    this.importConfirming.set(true);
    this.error.set('');
    this.success.set('');
    this.usersApi.confirmImport(file).subscribe({
      next: (res) => {
        this.importConfirming.set(false);
        this.importOpen.set(false);
        this.importFile.set(null);
        this.importPreview.set(null);
        this.success.set(
          `Se importaron ${res.importedCount} usuarios y se encolaron ${res.invitedCount} invitaciones.`,
        );
        this.loadUsers();
      },
      error: (err: unknown) => {
        this.importConfirming.set(false);
        this.error.set(
          this.extractErrorMessage(err, 'No se pudo confirmar la importación CSV.'),
        );
      },
    });
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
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

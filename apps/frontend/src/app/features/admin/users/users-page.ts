import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  validatePasswordPolicy,
  type AuthUser,
  type CareerSummary,
  type Role,
} from '@up/shared';
import { UsersApiService } from '../../../core/users/users.service';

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
  imports: [ReactiveFormsModule],
  templateUrl: './users-page.html',
  styleUrl: './users-page.scss',
})
export class UsersPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly usersApi = inject(UsersApiService);

  readonly users = signal<AuthUser[]>([]);
  readonly careers = signal<CareerSummary[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly togglingId = signal<string | null>(null);
  readonly error = signal('');
  readonly success = signal('');

  readonly roleFilter = signal<'ALL' | Role>('ALL');
  readonly searchTerm = signal('');
  readonly formOpen = signal(false);
  readonly editingUser = signal<AuthUser | null>(null);

  readonly filteredUsers = computed(() => {
    const role = this.roleFilter();
    const search = this.searchTerm().trim().toLowerCase();

    return this.users().filter((user) => {
      if (role !== 'ALL' && user.role !== role) {
        return false;
      }
      if (!search) {
        return true;
      }
      return (
        user.fullName.toLowerCase().includes(search) ||
        user.email.toLowerCase().includes(search) ||
        user.code.toLowerCase().includes(search)
      );
    });
  });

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
  readonly selectedRole = signal<Role>('STUDENT');

  ngOnInit(): void {
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.loading.set(true);
    this.error.set('');

    this.usersApi.listCareers().subscribe({
      next: (careers) => this.careers.set(careers),
      error: () => this.error.set('No se pudieron cargar las carreras.'),
    });

    this.usersApi.listUsers().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudo cargar el listado de usuarios.');
      },
    });
  }

  openCreate(role: Role = 'STUDENT'): void {
    this.editingUser.set(null);
    this.selectedRole.set(role);
    this.error.set('');
    this.success.set('');
    this.form.reset({
      role,
      code: '',
      fullName: '',
      email: '',
      careerId: this.careers()[0]?.id ?? '',
      password: '',
    });
    this.form.controls.role.enable();
    this.syncCareerValidator(role);
    this.form.controls.password.updateValueAndValidity();
    this.formOpen.set(true);
  }

  openEdit(user: AuthUser): void {
    this.editingUser.set(user);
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
    this.syncCareerValidator(user.role);
    this.form.controls.password.updateValueAndValidity();
    this.formOpen.set(true);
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
          ...(editing.role === 'STUDENT' && raw.careerId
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
        ...(raw.role === 'STUDENT' ? { careerId: raw.careerId } : {}),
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

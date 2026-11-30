import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthLayout } from '../auth-layout/auth-layout';
import { AuthService } from '../../../core/auth/auth.service';
import { UpIcon } from '../../../shared/ui';
import { validatePasswordPolicy } from '@up/shared';

@Component({
  selector: 'up-reset-password',
  imports: [AuthLayout, ReactiveFormsModule, UpIcon],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.scss',
})
export class ResetPassword {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';

  protected readonly password = this.fb.control<string>('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(10)],
  });
  protected readonly confirm = this.fb.control<string>('', {
    nonNullable: true,
    validators: [Validators.required],
  });
  protected readonly form = this.fb.group({
    password: this.password,
    confirm: this.confirm,
  });

  protected onSubmit(): void {
    if (this.loading()) {
      return;
    }

    this.submitted.set(true);
    this.form.markAllAsTouched();

    const password = this.password.value ?? '';
    const confirm = this.confirm.value ?? '';

    if (!this.token) {
      this.error.set('El enlace de recuperación no es válido o venció.');
      return;
    }

    const policyErrors = validatePasswordPolicy(password);
    if (policyErrors.length > 0) {
      this.error.set(policyErrors[0]);
      return;
    }
    if (password !== confirm) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.auth.resetPassword(this.token, password).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate(['/login']);
      },
      error: (error: unknown) => {
        this.error.set(
          error instanceof HttpErrorResponse
            ? (error.error as { message?: string })?.message ?? 'No pudimos restablecer la contraseña.'
            : 'No pudimos restablecer la contraseña.',
        );
        this.loading.set(false);
      },
    });
  }

  protected showPasswordError(): boolean {
    return this.password.invalid && (this.password.touched || this.submitted());
  }

  protected showConfirmError(): boolean {
    return this.confirm.invalid && (this.confirm.touched || this.submitted());
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((value) => !value);
  }

  protected get passwordType(): string {
    return this.showPassword() ? 'text' : 'password';
  }

  protected hasMinLength(): boolean {
    return (this.password.value ?? '').length >= 10;
  }

  protected hasUppercase(): boolean {
    return /[A-Z]/.test(this.password.value ?? '');
  }

  protected hasLowercase(): boolean {
    return /[a-z]/.test(this.password.value ?? '');
  }

  protected hasNumber(): boolean {
    return /\d/.test(this.password.value ?? '');
  }
}

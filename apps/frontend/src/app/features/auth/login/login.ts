import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthLayout } from '../auth-layout/auth-layout';
import { AuthService } from '../../../core/auth/auth.service';
import { UpIcon } from '../../../shared/ui';

@Component({
  selector: 'up-login',
  imports: [AuthLayout, ReactiveFormsModule, RouterLink, UpIcon],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly returnUrl =
    this.route.snapshot.queryParamMap.get('returnUrl') ?? '/';

  protected readonly email = this.fb.control<string>('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  protected readonly password = this.fb.control<string>('', {
    nonNullable: true,
    validators: [Validators.required],
  });
  protected readonly form = this.fb.group({
    email: this.email,
    password: this.password,
  });

  protected onSubmit(): void {
    if (this.loading()) {
      return;
    }

    this.email.setValue((this.email.value ?? '').trim());
    this.submitted.set(true);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.error.set(null);
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.auth.login(this.email.value, this.password.value).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate([this.returnUrl]);
      },
      error: (error: unknown) => {
        this.error.set(this.getErrorMessage(error));
        this.loading.set(false);
      },
    });
  }

  protected showEmailError(): boolean {
    return this.email.invalid && (this.email.touched || this.submitted());
  }

  protected showPasswordError(): boolean {
    return this.password.invalid && (this.password.touched || this.submitted());
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((value) => !value);
  }

  protected get passwordType(): string {
    return this.showPassword() ? 'text' : 'password';
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = (error.error as { message?: string } | null)?.message;
      return message ?? 'No pudimos iniciar sesión.';
    }

    return 'No pudimos iniciar sesión.';
  }
}

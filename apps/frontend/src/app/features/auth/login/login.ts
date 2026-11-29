import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthLayout } from '../auth-layout/auth-layout';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'up-login',
  imports: [AuthLayout, ReactiveFormsModule, RouterLink],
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
  protected readonly showPassword = signal(false);
  protected readonly returnUrl =
    this.route.snapshot.queryParamMap.get('returnUrl') ?? '/';

  protected readonly email = this.fb.control<string>('', { nonNullable: true });
  protected readonly password = this.fb.control<string>('', {
    nonNullable: true,
  });
  protected readonly form = this.fb.group({
    email: this.email,
    password: this.password,
  });

  protected onSubmit(): void {
    if (this.loading()) {
      return;
    }

    const email = (this.email.value ?? '').trim();
    const password = this.password.value ?? '';

    if (!email || !password) {
      this.error.set('Ingresa tu correo y tu contraseña.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.auth.login(email, password).subscribe({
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

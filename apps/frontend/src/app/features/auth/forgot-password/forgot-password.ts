import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthLayout } from '../auth-layout/auth-layout';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'up-forgot-password',
  imports: [AuthLayout, ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.scss',
})
export class ForgotPassword {
  protected readonly fb = inject(FormBuilder);
  protected readonly auth = inject(AuthService);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);

  protected readonly email = this.fb.control<string>('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  protected readonly form = this.fb.group({ email: this.email });

  protected onSubmit(): void {
    if (this.loading()) {
      return;
    }

    const email = (this.email.value ?? '').trim();
    if (!email) {
      this.error.set('Ingresa tu correo institucional.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.auth.forgotPassword(email).subscribe({
      next: () => {
        this.loading.set(false);
        this.message.set(
          'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.',
        );
      },
      error: (error: unknown) => {
        this.error.set(
          error instanceof HttpErrorResponse
            ? (error.error as { message?: string })?.message ?? 'No pudimos procesar la solicitud.'
            : 'No pudimos procesar la solicitud.',
        );
        this.loading.set(false);
      },
    });
  }
}

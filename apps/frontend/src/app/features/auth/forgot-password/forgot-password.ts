import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthLayout } from '../auth-layout/auth-layout';
import { AuthService } from '../../../core/auth/auth.service';
import { UpLowercaseEmailDirective } from '../../../shared/ui';

@Component({
  selector: 'up-forgot-password',
  imports: [AuthLayout, ReactiveFormsModule, RouterLink, UpLowercaseEmailDirective],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.scss',
})
export class ForgotPassword {
  protected readonly fb = inject(FormBuilder);
  protected readonly auth = inject(AuthService);

  constructor() {
    this.email.valueChanges.subscribe((val) => {
      if (val && /[A-Z]/.test(val)) {
        this.email.setValue(val.toLowerCase(), { emitEvent: false });
      }
    });
  }
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly submitted = signal(false);

  protected readonly email = this.fb.control<string>('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  protected readonly form = this.fb.group({ email: this.email });

  protected onSubmit(): void {
    if (this.loading()) {
      return;
    }

    this.email.setValue((this.email.value ?? '').trim().toLowerCase());
    this.submitted.set(true);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.error.set(null);
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.auth.forgotPassword(this.email.value).subscribe({
      next: () => {
        this.loading.set(false);
        this.message.set(
          'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.',
        );
      },
      error: (error: unknown) => {
        this.error.set(
          error instanceof HttpErrorResponse
            ? (error.error as { message?: string })?.message ??
                'No pudimos procesar la solicitud.'
            : 'No pudimos procesar la solicitud.',
        );
        this.loading.set(false);
      },
    });
  }

  protected showEmailError(): boolean {
    return this.email.invalid && (this.email.touched || this.submitted());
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
      this.email.setValue(lower, { emitEvent: false });
    }
  }
}

import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type {
  OutgoingEmailSummary,
  SmtpConnectionSummary,
  SmtpPreset,
} from '@up/shared';
import { AdminMailApiService } from '../../../core/admin-mail/admin-mail.service';

@Component({
  selector: 'up-send-resumes-page',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './send-resumes-page.html',
  styleUrl: './send-resumes-page.scss',
})
export class SendResumesPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly mailApi = inject(AdminMailApiService);

  readonly configured = signal(false);
  readonly connection = signal<SmtpConnectionSummary | null>(null);
  readonly outbox = signal<OutgoingEmailSummary[]>([]);
  readonly selectedPreset = signal<SmtpPreset>('GMAIL');
  readonly attachments = signal<File[]>([]);

  readonly savingConn = signal(false);
  readonly verifyingConn = signal(false);
  readonly sendingMail = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  readonly connectionForm = this.fb.nonNullable.group({
    preset: ['GMAIL' as SmtpPreset, [Validators.required]],
    host: ['smtp.gmail.com'],
    port: [465, [Validators.required]],
    username: ['', [Validators.required, Validators.maxLength(254)]],
    password: [''],
    senderName: ['', [Validators.required, Validators.maxLength(160)]],
  });

  readonly composeForm = this.fb.nonNullable.group({
    recipients: ['', [Validators.required]],
    subject: ['', [Validators.required, Validators.maxLength(255)]],
    greeting: ['', [Validators.required, Validators.maxLength(500)]],
    body: ['', [Validators.required, Validators.maxLength(10000)]],
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.mailApi.getConnection().subscribe({
      next: (state) => {
        this.configured.set(state.configured);
        this.connection.set(state.connection);
        if (state.connection) {
          this.selectedPreset.set(state.connection.preset);
          this.connectionForm.patchValue({
            preset: state.connection.preset,
            host: state.connection.host,
            port: state.connection.port,
            username: state.connection.username,
            senderName: state.connection.senderName,
            password: '',
          });
        }
      },
      error: () => this.error.set('No se pudo cargar la configuración SMTP.'),
    });

    this.mailApi.listOutbox().subscribe({
      next: (items) => this.outbox.set(items),
      error: () => this.error.set('No se pudo cargar el registro de envíos.'),
    });
  }

  onPresetChange(preset: SmtpPreset): void {
    this.selectedPreset.set(preset);
    if (preset === 'GMAIL') {
      this.connectionForm.patchValue({ host: 'smtp.gmail.com', port: 465 });
    } else if (preset === 'OUTLOOK') {
      this.connectionForm.patchValue({ host: 'smtp.office365.com', port: 587 });
    } else {
      this.connectionForm.patchValue({ host: '', port: 587 });
    }
  }

  saveConnection(): void {
    if (this.connectionForm.invalid || this.savingConn()) {
      this.connectionForm.markAllAsTouched();
      return;
    }

    const raw = this.connectionForm.getRawValue();
    if (!this.configured() && !raw.password) {
      this.error.set('Ingresa la contraseña o contraseña de aplicación.');
      return;
    }

    this.savingConn.set(true);
    this.error.set('');
    this.success.set('');

    this.mailApi
      .upsertConnection({
        preset: raw.preset,
        host: raw.host,
        port: Number(raw.port),
        username: raw.username.trim(),
        ...(raw.password ? { password: raw.password } : {}),
        senderName: raw.senderName.trim(),
      })
      .subscribe({
        next: (state) => {
          this.configured.set(state.configured);
          this.connection.set(state.connection);
          this.connectionForm.patchValue({ password: '' });
          this.savingConn.set(false);
          this.success.set('Conexión SMTP guardada correctamente.');
        },
        error: (err: unknown) => {
          this.savingConn.set(false);
          this.error.set(
            this.extractError(err, 'No se pudo guardar la conexión SMTP.'),
          );
        },
      });
  }

  verifyConnection(): void {
    if (this.verifyingConn()) {
      return;
    }
    this.verifyingConn.set(true);
    this.error.set('');
    this.success.set('');

    this.mailApi.verifyConnection().subscribe({
      next: (state) => {
        this.connection.set(state.connection);
        this.verifyingConn.set(false);
        this.success.set('Conexión SMTP verificada correctamente.');
      },
      error: (err: unknown) => {
        this.verifyingConn.set(false);
        this.error.set(
          this.extractError(err, 'No se pudo verificar la conexión SMTP.'),
        );
      },
    });
  }

  deleteConnection(): void {
    this.error.set('');
    this.success.set('');
    this.mailApi.deleteConnection().subscribe({
      next: () => {
        this.configured.set(false);
        this.connection.set(null);
        this.connectionForm.reset({
          preset: 'GMAIL',
          host: 'smtp.gmail.com',
          port: 465,
          username: '',
          password: '',
          senderName: '',
        });
        this.success.set('Conexión SMTP eliminada.');
      },
      error: (err: unknown) => {
        this.error.set(
          this.extractError(err, 'No se pudo eliminar la conexión SMTP.'),
        );
      },
    });
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.attachments.set(Array.from(input.files ?? []));
  }

  sendMail(): void {
    if (this.composeForm.invalid || this.sendingMail()) {
      this.composeForm.markAllAsTouched();
      return;
    }

    const raw = this.composeForm.getRawValue();
    this.sendingMail.set(true);
    this.error.set('');
    this.success.set('');

    this.mailApi
      .sendMail(
        raw.recipients.trim(),
        raw.subject.trim(),
        raw.greeting.trim(),
        raw.body.trim(),
        this.attachments(),
      )
      .subscribe({
        next: (entry) => {
          this.outbox.update((list) => [entry, ...list]);
          this.sendingMail.set(false);
          this.composeForm.reset();
          this.attachments.set([]);
          this.success.set(
            entry.status === 'SENT'
              ? 'Correo enviado y registrado correctamente.'
              : `Envío fallido: ${entry.errorMessage ?? 'Error SMTP'}`,
          );
        },
        error: (err: unknown) => {
          this.sendingMail.set(false);
          this.error.set(this.extractError(err, 'No se pudo enviar el correo.'));
        },
      });
  }

  deleteOutboxEntry(id: string): void {
    this.error.set('');
    this.success.set('');
    this.mailApi.deleteOutboxEntry(id).subscribe({
      next: () => {
        this.outbox.update((list) => list.filter((e) => e.id !== id));
        this.success.set('Registro de envío eliminado.');
      },
      error: (err: unknown) => {
        this.error.set(
          this.extractError(err, 'No se pudo eliminar el registro.'),
        );
      },
    });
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

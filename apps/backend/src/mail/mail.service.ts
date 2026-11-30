import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import type { AppConfiguration } from '../config/configuration.js';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;
  private readonly from: string;
  private readonly nodeEnv: string;

  constructor(config: ConfigService<AppConfiguration, true>) {
    const apiKey = config.get('mail.resendApiKey', { infer: true });
    this.resend = apiKey ? new Resend(apiKey) : null;
    this.from = config.get('mail.from', { infer: true });
    this.nodeEnv = config.get('nodeEnv', { infer: true });
  }

  async sendPasswordReset(
    email: string,
    fullName: string,
    resetUrl: string,
  ): Promise<void> {
    if (!this.resend) {
      if (this.nodeEnv === 'production') {
        this.logger.error(
          'RESEND_API_KEY no está configurada; no se pudo enviar el correo de recuperación.',
        );
        throw new Error('Servicio de correo no configurado');
      }

      this.logger.warn(
        `Enlace de recuperación para ${email}: ${resetUrl}`,
      );
      return;
    }

    const { error } = await this.resend.emails.send({
      from: this.from,
      to: email,
      subject: 'Restablece tu contraseña | Sistema de Gestión de Pasantías',
      text: [
        `Hola ${fullName},`,
        '',
        'Recibimos una solicitud para restablecer tu contraseña.',
        `Abre este enlace para continuar: ${resetUrl}`,
        '',
        'El enlace vence en 30 minutos y solo puede usarse una vez.',
        'Si no solicitaste este cambio, ignora este mensaje.',
      ].join('\n'),
      html: `
        <p>Hola ${escapeHtml(fullName)},</p>
        <p>Recibimos una solicitud para restablecer tu contraseña.</p>
        <p><a href="${escapeHtml(resetUrl)}">Restablecer contraseña</a></p>
        <p>El enlace vence en 30 minutos y solo puede usarse una vez.</p>
        <p>Si no solicitaste este cambio, ignora este mensaje.</p>
      `,
    });

    if (error) {
      this.logger.error(
        `Resend rechazó el correo de recuperación: ${error.message}`,
      );
      if (this.nodeEnv !== 'production') {
        this.logger.warn(
          `Enlace de recuperación (fallback desarrollo) para ${email}: ${resetUrl}`,
        );
        return;
      }
      throw new Error('No se pudo enviar el correo de recuperación');
    }
  }

  async sendNotificationEmail(params: {
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    if (!this.resend) {
      if (this.nodeEnv === 'production') {
        this.logger.error(
          'RESEND_API_KEY no está configurada; no se pudo enviar la notificación.',
        );
        throw new Error('Servicio de correo no configurado');
      }

      this.logger.log(
        `[MailService dev/test] Notificación para ${params.to}: ${params.subject}`,
      );
      return;
    }

    const { error } = await this.resend.emails.send({
      from: this.from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    if (error) {
      this.logger.error(
        `Resend rechazó el correo de notificación: ${error.message}`,
      );
      throw new Error(`No se pudo enviar la notificación: ${error.message}`);
    }
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import type { AppConfiguration } from '../config/configuration.js';
import { renderBrandedEmail } from './email-template.util.js';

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
      html: renderBrandedEmail({
        preheader: 'Restablece tu contraseña en el Sistema de Gestión de Pasantías.',
        heading: 'Restablecimiento de contraseña',
        greeting: `Hola ${fullName},`,
        bodyHtml: `
          <p style="margin: 0 0 12px;">
            Recibimos una solicitud para restablecer la contraseña de tu cuenta en el
            <strong>Sistema de Gestión de Pasantías</strong>.
          </p>
          <p style="margin: 0;">
            Haz clic en el siguiente botón para definir una nueva contraseña:
          </p>
        `,
        ctaLabel: 'Restablecer contraseña',
        ctaUrl: resetUrl,
        footnote:
          'Este enlace vence en 30 minutos y solo puede utilizarse una vez. Si no solicitaste este cambio, puedes ignorar este mensaje con tranquilidad.',
      }),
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

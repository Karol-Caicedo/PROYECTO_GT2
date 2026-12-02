import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_STATUS_MESSAGES } from '@up/shared';
import type { AppConfiguration } from '../config/configuration.js';
import {
  ApplicationStatus,
  NotificationStatus,
  type Prisma,
} from '../generated/prisma/client.js';
import { renderBrandedEmail, escapeHtml } from '../mail/email-template.util.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const NOTIFICATION_TYPE_STATUS_CHANGED = 'APPLICATION_STATUS_CHANGED';
export const NOTIFICATION_TYPE_USER_INVITE = 'USER_INVITE';

interface StatusChangedPayload {
  studentName: string;
  companyName: string;
  status: ApplicationStatus;
  portalUrl: string;
}

interface UserInvitePayload {
  fullName: string;
  inviteUrl: string;
  expiresHours: number;
}

function statusLabel(status: ApplicationStatus): string {
  switch (status) {
    case ApplicationStatus.APPROVED:
      return 'Aprobada';
    case ApplicationStatus.REJECTED:
      return 'No seleccionada';
    case ApplicationStatus.PENDING:
    default:
      return 'En revisión';
  }
}

function statusBadge(status: ApplicationStatus): {
  label: string;
  background: string;
  color: string;
} {
  switch (status) {
    case ApplicationStatus.APPROVED:
      return {
        label: 'Aprobada',
        background: '#E7F6EF',
        color: '#064E32',
      };
    case ApplicationStatus.REJECTED:
      return {
        label: 'Rechazada',
        background: '#FEF3F2',
        color: '#B42318',
      };
    default:
      return {
        label: 'En revisión',
        background: '#F7D13E',
        color: '#1B1600',
      };
  }
}

export function renderNotificationContent(
  type: string,
  payload: Prisma.JsonValue,
): { text: string; html: string } {
  const data = (payload ?? {}) as Record<string, unknown>;

  if (type === NOTIFICATION_TYPE_STATUS_CHANGED) {
    const studentName = String(data['studentName'] ?? 'Estudiante');
    const companyName = String(data['companyName'] ?? 'la empresa');
    const status = String(data['status'] ?? 'PENDING') as ApplicationStatus;
    const portalUrl = String(data['portalUrl'] ?? '');
    const label = statusLabel(status);
    const statusMessage = DEFAULT_STATUS_MESSAGES[status];

    return {
      text: [
        `Hola ${studentName},`,
        '',
        `Tu postulación para ${companyName} cambió de estado a: ${label}.`,
        statusMessage,
        'Ingresa al Sistema de Gestión de Pasantías para ver el detalle completo en tu historial.',
        portalUrl ? `Portal: ${portalUrl}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      html: renderBrandedEmail({
        preheader: `Actualización de tu postulación para ${companyName}: ${label}.`,
        heading: 'Actualización de postulación',
        greeting: `Hola ${studentName},`,
        badge: statusBadge(status),
        bodyHtml: `
          <p style="margin: 0 0 12px;">
            Tu postulación para <strong>${escapeHtml(companyName)}</strong> cambió de estado a
            <strong>${escapeHtml(label)}</strong>.
          </p>
          <p style="margin: 0 0 12px;">
            ${escapeHtml(statusMessage)}
          </p>
          <p style="margin: 0;">
            Ingresa al portal para consultar el detalle completo y la línea de tiempo en tu historial.
          </p>
        `,
        ctaLabel: portalUrl ? 'Ir al portal' : undefined,
        ctaUrl: portalUrl || undefined,
      }),
    };
  }

  if (type === NOTIFICATION_TYPE_USER_INVITE) {
    const fullName = String(data['fullName'] ?? 'Usuario');
    const inviteUrl = String(data['inviteUrl'] ?? '');
    const expiresHours = Number(data['expiresHours'] ?? 72);

    return {
      text: [
        `Hola ${fullName},`,
        '',
        'Se creó tu cuenta en el Sistema de Gestión de Pasantías.',
        `Activa tu contraseña usando este enlace: ${inviteUrl}`,
        '',
        `Este enlace es válido por ${expiresHours} horas y solo puede usarse una vez.`,
      ].join('\n'),
      html: renderBrandedEmail({
        preheader: 'Activa tu cuenta en el Sistema de Gestión de Pasantías.',
        heading: 'Bienvenida al Sistema de Gestión de Pasantías',
        greeting: `Hola ${fullName},`,
        bodyHtml: `
          <p style="margin: 0 0 12px;">
            Se ha creado tu cuenta en el <strong>Sistema de Gestión de Pasantías</strong> de la Universidad del Pacífico.
          </p>
          <p style="margin: 0;">
            Activa tu cuenta y define tu contraseña personal desde el siguiente botón:
          </p>
        `,
        ctaLabel: 'Activar cuenta y definir contraseña',
        ctaUrl: inviteUrl,
        footnote: `Este enlace es válido por ${expiresHours} horas y solo puede usarse una vez.`,
      }),
    };
  }

  return {
    text: 'Tienes una nueva notificación en el Sistema de Gestión de Pasantías.',
    html: '<p>Tienes una nueva notificación en el Sistema de Gestión de Pasantías.</p>',
  };
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly config: ConfigService<AppConfiguration, true>,
  ) {}

  isEnabled(): boolean {
    return this.config.get('notifications.enabled', { infer: true });
  }

  async enqueueApplicationStatusChange(
    tx: Prisma.TransactionClient,
    params: {
      recipientEmail: string;
      recipientUserId: string;
      careerId?: string;
      studentName: string;
      companyName: string;
      status: ApplicationStatus;
    },
  ): Promise<void> {
    if (!this.isEnabled()) {
      return;
    }

    const frontendUrl = this.config.get('auth.frontendUrl', { infer: true });
    const payload: StatusChangedPayload = {
      studentName: params.studentName,
      companyName: params.companyName,
      status: params.status,
      portalUrl: `${frontendUrl}/estudiante/estado`,
    };

    await tx.notification.create({
      data: {
        type: NOTIFICATION_TYPE_STATUS_CHANGED,
        recipientEmail: params.recipientEmail,
        recipientUserId: params.recipientUserId,
        careerId: params.careerId ?? null,
        subject: `Actualización de tu postulación en ${params.companyName}`,
        payload: payload as unknown as Prisma.InputJsonValue,
        status: NotificationStatus.PENDING,
      },
    });
  }

  async enqueueUserInvite(
    tx: Prisma.TransactionClient,
    params: {
      recipientEmail: string;
      recipientUserId: string;
      fullName: string;
      inviteUrl: string;
      expiresHours: number;
    },
  ): Promise<void> {
    if (!this.isEnabled()) {
      return;
    }

    const payload: UserInvitePayload = {
      fullName: params.fullName,
      inviteUrl: params.inviteUrl,
      expiresHours: params.expiresHours,
    };

    await tx.notification.create({
      data: {
        type: NOTIFICATION_TYPE_USER_INVITE,
        recipientEmail: params.recipientEmail,
        recipientUserId: params.recipientUserId,
        subject: 'Activa tu cuenta | Sistema de Gestión de Pasantías',
        payload: payload as unknown as Prisma.InputJsonValue,
        status: NotificationStatus.PENDING,
      },
    });
  }

  async processPendingBatch(
    limit = 20,
  ): Promise<{ processed: number; sent: number; failed: number }> {
    if (!this.isEnabled()) {
      return { processed: 0, sent: 0, failed: 0 };
    }

    const claimed = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM "Notification"
        WHERE status = 'PENDING'
          AND "nextAttemptAt" <= NOW()
        ORDER BY "createdAt" ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      `;

      if (rows.length === 0) {
        return [];
      }

      const ids = rows.map((row) => row.id);
      await tx.notification.updateMany({
        where: { id: { in: ids } },
        data: { status: NotificationStatus.PROCESSING },
      });

      return tx.notification.findMany({
        where: { id: { in: ids } },
        orderBy: { createdAt: 'asc' },
      });
    });

    let sent = 0;
    let failed = 0;

    for (const item of claimed) {
      const { text, html } = renderNotificationContent(item.type, item.payload);
      try {
        await this.mailService.sendNotificationEmail({
          to: item.recipientEmail,
          subject: item.subject,
          text,
          html,
        });

        await this.prisma.notification.update({
          where: { id: item.id },
          data: {
            status: NotificationStatus.SENT,
            sentAt: new Date(),
            attempts: item.attempts + 1,
            lastError: null,
          },
        });
        sent++;
      } catch (err) {
        const nextAttempts = item.attempts + 1;
        const message =
          err instanceof Error ? err.message : 'Error al enviar notificación';
        const isFinalFailure = nextAttempts >= item.maxAttempts;
        const delayMs = Math.min(60, 2 ** nextAttempts) * 60_000;

        await this.prisma.notification.update({
          where: { id: item.id },
          data: {
            status: isFinalFailure
              ? NotificationStatus.FAILED
              : NotificationStatus.PENDING,
            attempts: nextAttempts,
            nextAttemptAt: new Date(Date.now() + delayMs),
            lastError: message.slice(0, 500),
          },
        });

        this.logger.warn(
          `Fallo al enviar notificación ${item.id} (intento ${nextAttempts}/${item.maxAttempts}): ${message}`,
        );
        failed++;
      }
    }

    return { processed: claimed.length, sent, failed };
  }
}

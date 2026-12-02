import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { AppConfiguration } from '../config/configuration.js';
import { ApplicationStatus, NotificationStatus } from '../generated/prisma/client.js';
import type { MailService } from '../mail/mail.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  NOTIFICATION_TYPE_STATUS_CHANGED,
  NotificationsService,
  renderNotificationContent,
} from './notifications.service.js';

function makeConfig(enabled = true): ConfigService<AppConfiguration, true> {
  return {
    get: vi.fn((key: string) => {
      if (key === 'notifications.enabled') return enabled;
      if (key === 'auth.frontendUrl') return 'http://localhost:4200';
      return undefined;
    }),
  } as unknown as ConfigService<AppConfiguration, true>;
}

describe('NotificationsService', () => {
  it('renderiza notificación de cambio de estado sin exponer motivo ni promedio y escapa HTML', () => {
    const { text, html } = renderNotificationContent(
      NOTIFICATION_TYPE_STATUS_CHANGED,
      {
        studentName: '<Ana>',
        companyName: 'Tech & Co',
        status: ApplicationStatus.REJECTED,
        portalUrl: 'http://localhost:4200/estudiante/estado',
        reason: 'Motivo secreto',
        average: 11.2,
      },
    );

    expect(text).toContain('Tech & Co');
    expect(text).toContain('No seleccionada');
    expect(text).toContain(
      'Fuiste rechaz@ por la empresa, sin embargo conservaremos tu hoja de vida para futuras vacantes.',
    );
    expect(text).not.toContain('Motivo secreto');
    expect(text).not.toContain('11.2');
    expect(html).toContain('&lt;Ana&gt;');
    expect(html).toContain('Tech &amp; Co');
    expect(html).not.toContain('Motivo secreto');
  });

  it('no encola ni procesa cuando NOTIFICATIONS_ENABLED=false', async () => {
    const tx = { notification: { create: vi.fn() } };
    const mail = { sendNotificationEmail: vi.fn() } as unknown as MailService;
    const prisma = { $transaction: vi.fn() } as unknown as PrismaService;
    const service = new NotificationsService(prisma, mail, makeConfig(false));

    await service.enqueueApplicationStatusChange(tx as never, {
      recipientEmail: 'ana@gmail.com',
      recipientUserId: 'u1',
      studentName: 'Ana',
      companyName: 'Tech',
      status: ApplicationStatus.APPROVED,
    });
    const result = await service.processPendingBatch();

    expect(tx.notification.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(result).toEqual({ processed: 0, sent: 0, failed: 0 });
  });

  it('marca SENT al enviar y reintenta con backoff hasta FAILED al agotar intentos', async () => {
    const pendingItem = {
      id: 'n1',
      type: NOTIFICATION_TYPE_STATUS_CHANGED,
      recipientEmail: 'ana@gmail.com',
      recipientUserId: 'u1',
      subject: 'Actualización',
      payload: {
        studentName: 'Ana',
        companyName: 'Tech',
        status: ApplicationStatus.APPROVED,
        portalUrl: 'http://localhost:4200/estudiante/estado',
      },
      status: NotificationStatus.PROCESSING,
      attempts: 0,
      maxAttempts: 2,
    };

    const update = vi.fn().mockResolvedValue({});
    const prisma = {
      $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          $queryRaw: vi.fn().mockResolvedValue([{ id: 'n1' }]),
          notification: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
            findMany: vi.fn().mockResolvedValue([pendingItem]),
          },
        }),
      ),
      notification: { update },
    } as unknown as PrismaService;

    const sendNotificationEmail = vi
      .fn()
      .mockRejectedValueOnce(new Error('SMTP timeout'))
      .mockResolvedValueOnce(undefined);
    const mail = { sendNotificationEmail } as unknown as MailService;

    const service = new NotificationsService(prisma, mail, makeConfig(true));

    const first = await service.processPendingBatch();
    expect(first).toEqual({ processed: 1, sent: 0, failed: 1 });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'n1' },
        data: expect.objectContaining({
          status: NotificationStatus.PENDING,
          attempts: 1,
          lastError: 'SMTP timeout',
        }),
      }),
    );

    const second = await service.processPendingBatch();
    expect(second).toEqual({ processed: 1, sent: 1, failed: 0 });
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 'n1' },
        data: expect.objectContaining({
          status: NotificationStatus.SENT,
          attempts: 1,
          lastError: null,
        }),
      }),
    );
  });
});

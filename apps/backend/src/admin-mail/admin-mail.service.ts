import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  OutgoingEmailSummary,
  PaginatedResponse,
  SmtpConnectionStateResponse,
  SmtpConnectionSummary,
} from '@up/shared';
import nodemailer from 'nodemailer';
import {
  normalizePagination,
  toPaginatedResponse,
} from '../common/dto/pagination.dto.js';
import type { AppConfiguration } from '../config/configuration.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  AuditAction,
  OutgoingEmailStatus,
  SmtpPreset,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import {
  decryptCredential,
  encryptCredential,
  parseEncryptionKey,
} from './crypto.util.js';
import type {
  SendAdminMailDto,
  UpsertSmtpConnectionDto,
} from './dto/admin-mail.dto.js';
import {
  assertAllowedSmtpPort,
  assertNoHeaderInjection,
  resolveAndValidateSmtpHost,
} from './ssrf.util.js';

export interface UploadedAttachmentFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

const PRESET_DEFAULTS: Record<
  SmtpPreset,
  { host: string | null; port: number }
> = {
  GMAIL: { host: 'smtp.gmail.com', port: 465 },
  OUTLOOK: { host: 'smtp.office365.com', port: 587 },
  CUSTOM: { host: null, port: 587 },
};

function toConnectionSummary(row: {
  id: string;
  preset: SmtpPreset;
  host: string;
  port: number;
  username: string;
  senderName: string;
  lastVerifiedAt: Date | null;
  lastUsedAt: Date | null;
  updatedAt: Date;
}): SmtpConnectionSummary {
  return {
    id: row.id,
    preset: row.preset,
    host: row.host,
    port: row.port,
    username: row.username,
    senderName: row.senderName,
    lastVerifiedAt: row.lastVerifiedAt
      ? row.lastVerifiedAt.toISOString()
      : null,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class AdminMailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly storage: StorageService,
  ) {}

  async getConnection(userId: string): Promise<SmtpConnectionStateResponse> {
    const connection = await this.prisma.smtpConnection.findUnique({
      where: { userId },
      select: {
        id: true,
        preset: true,
        host: true,
        port: true,
        username: true,
        senderName: true,
        lastVerifiedAt: true,
        lastUsedAt: true,
        updatedAt: true,
      },
    });

    return {
      configured: Boolean(connection),
      connection: connection ? toConnectionSummary(connection) : null,
    };
  }

  async upsertConnection(
    userId: string,
    dto: UpsertSmtpConnectionDto,
  ): Promise<SmtpConnectionStateResponse> {
    const presetConfig = PRESET_DEFAULTS[dto.preset];
    const rawHost =
      dto.preset === SmtpPreset.CUSTOM
        ? dto.host ?? ''
        : presetConfig.host ?? '';
    const port = dto.port ?? presetConfig.port;

    assertAllowedSmtpPort(port);
    assertNoHeaderInjection(dto.username, 'usuario');
    assertNoHeaderInjection(dto.senderName, 'nombre del remitente');

    const { smtpAllowedHosts, encryptionKeyBase64 } = this.config.get(
      'adminMail',
      { infer: true },
    );
    const { host } = await resolveAndValidateSmtpHost(
      rawHost,
      smtpAllowedHosts,
    );
    const key = parseEncryptionKey(encryptionKeyBase64);

    const existing = await this.prisma.smtpConnection.findUnique({
      where: { userId },
    });

    if (!existing && (!dto.password || dto.password.length === 0)) {
      throw new BadRequestException(
        'La contraseña o contraseña de aplicación es obligatoria.',
      );
    }

    const encryptedPassword =
      dto.password && dto.password.length > 0
        ? encryptCredential(dto.password, key)
        : existing!.encryptedPassword;

    const saved = await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        const connection = await transaction.smtpConnection.upsert({
          where: { userId },
          update: {
            preset: dto.preset,
            host,
            port,
            username: dto.username,
            encryptedPassword,
            senderName: dto.senderName,
          },
          create: {
            userId,
            preset: dto.preset,
            host,
            port,
            username: dto.username,
            encryptedPassword,
            senderName: dto.senderName,
          },
          select: {
            id: true,
            preset: true,
            host: true,
            port: true,
            username: true,
            senderName: true,
            lastVerifiedAt: true,
            lastUsedAt: true,
            updatedAt: true,
          },
        });

        await transaction.auditLog.create({
          data: {
            actorId: userId,
            targetId: userId,
            action: existing
              ? AuditAction.SMTP_CONNECTION_UPDATED
              : AuditAction.SMTP_CONNECTION_CREATED,
          },
        });

        return connection;
      },
    );

    return {
      configured: true,
      connection: toConnectionSummary(saved),
    };
  }

  async verifyConnection(userId: string): Promise<SmtpConnectionStateResponse> {
    const connection = await this.prisma.smtpConnection.findUnique({
      where: { userId },
    });

    if (!connection) {
      throw new NotFoundException(
        'No tienes una conexión SMTP configurada.',
      );
    }

    const { smtpAllowedHosts, encryptionKeyBase64 } = this.config.get(
      'adminMail',
      { infer: true },
    );
    const { host, resolvedIp } = await resolveAndValidateSmtpHost(
      connection.host,
      smtpAllowedHosts,
    );
    const key = parseEncryptionKey(encryptionKeyBase64);
    const password = decryptCredential(connection.encryptedPassword, key);

    const transporter = this.createTransporter(
      resolvedIp,
      host,
      connection.port,
      connection.username,
      password,
    );

    try {
      await transporter.verify();
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : 'Error de conexión SMTP';
      throw new BadRequestException(
        `No se pudo verificar la conexión SMTP: ${detail}`,
      );
    } finally {
      transporter.close();
    }

    const updated = await this.prisma.smtpConnection.update({
      where: { userId },
      data: { lastVerifiedAt: new Date() },
      select: {
        id: true,
        preset: true,
        host: true,
        port: true,
        username: true,
        senderName: true,
        lastVerifiedAt: true,
        lastUsedAt: true,
        updatedAt: true,
      },
    });

    return {
      configured: true,
      connection: toConnectionSummary(updated),
    };
  }

  async deleteConnection(userId: string): Promise<{ message: string }> {
    const existing = await this.prisma.smtpConnection.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException(
        'No tienes una conexión SMTP configurada.',
      );
    }

    await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        await transaction.smtpConnection.delete({ where: { userId } });
        await transaction.auditLog.create({
          data: {
            actorId: userId,
            targetId: userId,
            action: AuditAction.SMTP_CONNECTION_DELETED,
          },
        });
      },
    );

    return { message: 'Conexión SMTP eliminada correctamente.' };
  }

  async listOutbox(
    userId: string,
    options: { page?: number; pageSize?: number; q?: string } = {},
  ): Promise<PaginatedResponse<OutgoingEmailSummary>> {
    const where: Prisma.OutgoingEmailWhereInput = {
      senderUserId: userId,
      ...(options.q
        ? {
            OR: [
              { subject: { contains: options.q, mode: 'insensitive' } },
              { body: { contains: options.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const { page, pageSize, skip, take } = normalizePagination(
      options.page,
      options.pageSize,
    );

    const [rows, total] = await Promise.all([
      this.prisma.outgoingEmail.findMany({
        where,
        include: {
          attachments: {
            orderBy: { createdAt: 'asc' },
            select: { id: true, fileName: true, sizeBytes: true },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take,
      }),
      this.prisma.outgoingEmail.count({ where }),
    ]);

    return toPaginatedResponse(
      rows.map((row) => ({
        id: row.id,
        recipients: row.recipients,
        subject: row.subject,
        body: row.body,
        status: row.status,
        errorMessage: row.errorMessage,
        createdAt: row.createdAt.toISOString(),
        attachments: row.attachments,
      })),
      page,
      pageSize,
      total,
    );
  }

  async sendMail(
    userId: string,
    dto: SendAdminMailDto,
    files: UploadedAttachmentFile[],
  ): Promise<OutgoingEmailSummary> {
    const connection = await this.prisma.smtpConnection.findUnique({
      where: { userId },
    });

    if (!connection) {
      throw new BadRequestException(
        'Configura tu conexión SMTP antes de enviar correos.',
      );
    }

    assertNoHeaderInjection(dto.subject, 'asunto');
    assertNoHeaderInjection(connection.senderName, 'nombre del remitente');
    for (const recipient of dto.recipients) {
      assertNoHeaderInjection(recipient, 'destinatario');
    }

    const { smtpAllowedHosts, encryptionKeyBase64, maxTotalAttachmentBytes } =
      this.config.get('adminMail', { infer: true });

    let totalBytes = 0;
    for (const file of files) {
      this.storage.assertValidPdf(file.buffer, file.originalname || 'adjunto');
      totalBytes += file.buffer.length;
    }

    if (totalBytes > maxTotalAttachmentBytes) {
      throw new BadRequestException(
        `El tamaño total de los adjuntos supera el máximo permitido (${Math.round(maxTotalAttachmentBytes / (1024 * 1024))} MB).`,
      );
    }

    const { host, resolvedIp } = await resolveAndValidateSmtpHost(
      connection.host,
      smtpAllowedHosts,
    );
    const key = parseEncryptionKey(encryptionKeyBase64);
    const password = decryptCredential(connection.encryptedPassword, key);

    const savedAttachments: Array<{
      fileName: string;
      sizeBytes: number;
      storageKey: string;
      buffer: Buffer;
    }> = [];

    try {
      for (const file of files) {
        const saved = await this.storage.savePdf(
          file.buffer,
          'outbox',
          file.originalname || 'adjunto',
        );
        savedAttachments.push({
          fileName: file.originalname || 'documento.pdf',
          sizeBytes: saved.sizeBytes,
          storageKey: saved.storageKey,
          buffer: file.buffer,
        });
      }
    } catch (error) {
      await Promise.all(
        savedAttachments.map((a) => this.storage.deleteFile(a.storageKey)),
      );
      throw error;
    }

    const fullBody = `${dto.greeting}\n\n${dto.body}`;
    let status: OutgoingEmailStatus = OutgoingEmailStatus.SENT;
    let errorMessage: string | null = null;

    const transporter = this.createTransporter(
      resolvedIp,
      host,
      connection.port,
      connection.username,
      password,
    );

    try {
      await transporter.sendMail({
        from: `"${connection.senderName.replace(/"/g, '')}" <${connection.username}>`,
        to: dto.recipients.join(', '),
        subject: dto.subject,
        text: fullBody,
        attachments: savedAttachments.map((att) => ({
          filename: att.fileName,
          content: att.buffer,
          contentType: 'application/pdf',
        })),
      });
    } catch (error) {
      status = OutgoingEmailStatus.FAILED;
      errorMessage =
        error instanceof Error ? error.message : 'Error al enviar correo SMTP.';
    } finally {
      transporter.close();
    }

    const record = await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        const email = await transaction.outgoingEmail.create({
          data: {
            senderUserId: userId,
            recipients: dto.recipients,
            subject: dto.subject,
            body: fullBody,
            status,
            errorMessage,
            attachments: {
              create: savedAttachments.map((att) => ({
                fileName: att.fileName,
                mimeType: 'application/pdf',
                sizeBytes: att.sizeBytes,
                storageKey: att.storageKey,
              })),
            },
          },
          include: {
            attachments: {
              orderBy: { createdAt: 'asc' },
              select: { id: true, fileName: true, sizeBytes: true },
            },
          },
        });

        await transaction.smtpConnection.update({
          where: { userId },
          data: { lastUsedAt: new Date() },
        });

        await transaction.auditLog.create({
          data: {
            actorId: userId,
            targetId: userId,
            action:
              status === OutgoingEmailStatus.SENT
                ? AuditAction.OUTGOING_EMAIL_SENT
                : AuditAction.OUTGOING_EMAIL_FAILED,
          },
        });

        return email;
      },
    );

    return {
      id: record.id,
      recipients: record.recipients,
      subject: record.subject,
      body: record.body,
      status: record.status,
      errorMessage: record.errorMessage,
      createdAt: record.createdAt.toISOString(),
      attachments: record.attachments,
    };
  }

  async deleteOutboxEntry(
    userId: string,
    emailId: string,
  ): Promise<{ message: string }> {
    const existing = await this.prisma.outgoingEmail.findFirst({
      where: { id: emailId, senderUserId: userId },
      include: { attachments: { select: { storageKey: true } } },
    });

    if (!existing) {
      throw new NotFoundException('Registro de envío no encontrado.');
    }

    await this.prisma.outgoingEmail.delete({ where: { id: existing.id } });
    await Promise.all(
      existing.attachments.map((att) =>
        this.storage.deleteFile(att.storageKey),
      ),
    );

    return { message: 'Registro de envío eliminado correctamente.' };
  }

  protected createTransporter(
    resolvedIp: string,
    host: string,
    port: number,
    username: string,
    password: string,
  ) {
    return nodemailer.createTransport({
      host: resolvedIp,
      port,
      secure: port === 465,
      requireTLS: port === 587,
      auth: {
        user: username,
        pass: password,
      },
      tls: {
        servername: host,
        rejectUnauthorized: true,
      },
      connectionTimeout: 5_000,
      greetingTimeout: 5_000,
      socketTimeout: 10_000,
    });
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import type { AppConfiguration } from '../config/configuration.js';
import { NotificationsService } from './notifications.service.js';

@Injectable()
export class NotificationsWorker {
  private readonly logger = new Logger(NotificationsWorker.name);
  private running = false;

  constructor(
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService<AppConfiguration, true>,
  ) {}

  @Interval(15_000)
  async handleTick(): Promise<void> {
    if (this.config.get('nodeEnv', { infer: true }) === 'test') {
      return;
    }
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      await this.notifications.processPendingBatch();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Error procesando cola de notificaciones: ${msg}`);
    } finally {
      this.running = false;
    }
  }
}

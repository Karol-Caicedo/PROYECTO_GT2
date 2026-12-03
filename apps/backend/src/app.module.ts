import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminMailModule } from './admin-mail/admin-mail.module.js';
import { AdminStatsModule } from './admin-stats/admin-stats.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ApplicationsModule } from './applications/applications.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BootstrapModule } from './bootstrap/bootstrap.module.js';
import { CareersModule } from './careers/careers.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { SecurityModule } from './common/security/security.module.js';
import { CsrfGuard } from './common/guards/csrf.guard.js';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import configuration from './config/configuration.js';
import { validationSchema } from './config/validation.js';
import { DocumentsModule } from './documents/documents.module.js';
import { FollowUpsModule } from './follow-ups/follow-ups.module.js';
import { HealthModule } from './health/health.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { StorageModule } from './storage/storage.module.js';
import { UsersModule } from './users/users.module.js';
import { VacanciesModule } from './vacancies/vacancies.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema,
    }),
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ttl: 60_000, limit: 600 },
        { name: 'auth', ttl: 60_000, limit: 120 },
      ],
      errorMessage:
        'Demasiadas solicitudes. Intenta nuevamente en unos segundos.',
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    RealtimeModule,
    StorageModule,
    SecurityModule,
    NotificationsModule,
    BootstrapModule,
    AuthModule,
    UsersModule,
    CareersModule,
    CatalogModule,
    VacanciesModule,
    ApplicationsModule,
    DocumentsModule,
    FollowUpsModule,
    AdminMailModule,
    AdminStatsModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { SecurityModule } from '../common/security/security.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { CsvImportService } from './csv-import.service.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [SecurityModule, NotificationsModule],
  controllers: [UsersController],
  providers: [UsersService, CsvImportService],
})
export class UsersModule {}

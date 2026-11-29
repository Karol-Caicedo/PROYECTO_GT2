import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SecurityModule } from '../common/security/security.module.js';
import { BootstrapAdminService } from './bootstrap-admin.service.js';

@Module({
  imports: [ConfigModule, SecurityModule],
  providers: [BootstrapAdminService],
})
export class BootstrapModule {}

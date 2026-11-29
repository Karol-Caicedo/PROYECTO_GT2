import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CookieService } from './cookies.service.js';
import { CsrfService } from './csrf.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

@Module({
  imports: [ConfigModule],
  providers: [CookieService, CsrfService, PasswordService, TokenService],
  exports: [CookieService, CsrfService, PasswordService, TokenService],
})
export class SecurityModule {}

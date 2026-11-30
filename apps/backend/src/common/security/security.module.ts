import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScopeService } from '../auth/scope.service.js';
import { CookieService } from './cookies.service.js';
import { CsrfService } from './csrf.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    CookieService,
    CsrfService,
    PasswordService,
    TokenService,
    ScopeService,
  ],
  exports: [
    CookieService,
    CsrfService,
    PasswordService,
    TokenService,
    ScopeService,
  ],
})
export class SecurityModule {}

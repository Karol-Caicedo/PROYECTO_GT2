import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import type { AppConfiguration } from '../../config/configuration.js';

@Injectable()
export class CsrfService {
  private readonly secret: string;

  constructor(config: ConfigService<AppConfiguration, true>) {
    this.secret = config.get('auth.csrfSecret', { infer: true });
  }

  createToken(): string {
    const raw = randomBytes(32).toString('base64url');
    return `${raw}.${this.sign(raw)}`;
  }

  verify(token: string | undefined): boolean {
    if (!token) {
      return false;
    }

    const separator = token.lastIndexOf('.');

    if (separator <= 0) {
      return false;
    }

    const raw = token.slice(0, separator);
    const signature = token.slice(separator + 1);
    const expected = this.sign(raw);

    return this.safeEqual(signature, expected);
  }

  matches(left: string | undefined, right: string | undefined): boolean {
    if (!left || !right) {
      return false;
    }

    return this.safeEqual(left, right);
  }

  private sign(raw: string): string {
    return createHmac('sha256', this.secret).update(raw).digest('base64url');
  }

  private safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);

    if (leftBuffer.length !== rightBuffer.length) {
      return false;
    }

    return timingSafeEqual(leftBuffer, rightBuffer);
  }
}

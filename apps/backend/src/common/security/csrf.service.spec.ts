import { ConfigService } from '@nestjs/config';
import type { AppConfiguration } from '../../config/configuration.js';
import { CsrfService } from './csrf.service.js';

function createService(): CsrfService {
  const config = {
    get: () => 'test-csrf-secret-with-at-least-32-characters',
  } as unknown as ConfigService<AppConfiguration, true>;

  return new CsrfService(config);
}

describe('CsrfService', () => {
  it('genera y valida tokens firmados', () => {
    const service = createService();
    const token = service.createToken();

    expect(service.verify(token)).toBe(true);
    expect(service.matches(token, token)).toBe(true);
  });

  it('rechaza tokens alterados o vacíos', () => {
    const service = createService();
    const token = service.createToken();

    expect(service.verify(`${token}x`)).toBe(false);
    expect(service.verify(undefined)).toBe(false);
    expect(service.matches(token, 'otro')).toBe(false);
  });
});

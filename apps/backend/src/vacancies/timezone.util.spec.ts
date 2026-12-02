import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { parseClosesAtInTimezone } from './timezone.util.js';

describe('timezone.util (America/Bogota)', () => {
  it('interpreta YYYY-MM-DD como 23:59:59.999 en America/Bogota y lo convierte a UTC', () => {
    const result = parseClosesAtInTimezone('2026-12-01', 'America/Bogota');
    // America/Bogota es UTC-5 todo el año -> 2026-12-01 23:59:59.999 = 2026-12-02T04:59:59.999Z
    expect(result.toISOString()).toBe('2026-12-02T04:59:59.999Z');
  });

  it('interpreta YYYY-MM-DDTHH:mm en America/Bogota y lo convierte a UTC', () => {
    const result = parseClosesAtInTimezone('2026-12-01T14:30', 'America/Bogota');
    // America/Bogota es UTC-5 -> 14:30 local = 19:30 UTC
    expect(result.toISOString()).toBe('2026-12-01T19:30:00.000Z');
  });

  it('rechaza fechas u horas inválidas como 2026-02-30 o 25:00', () => {
    expect(() =>
      parseClosesAtInTimezone('2026-02-30', 'America/Bogota'),
    ).toThrow(BadRequestException);
    expect(() =>
      parseClosesAtInTimezone('2026-12-01T25:00', 'America/Bogota'),
    ).toThrow(BadRequestException);
  });
});

import { BadRequestException } from '@nestjs/common';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function getWallClockInTimezone(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  return Date.UTC(
    Number.parseInt(map['year'], 10),
    Number.parseInt(map['month'], 10) - 1,
    Number.parseInt(map['day'], 10),
    Number.parseInt(map['hour'], 10),
    Number.parseInt(map['minute'], 10),
    Number.parseInt(map['second'], 10),
    date.getUTCMilliseconds(),
  );
}

/**
 * Interpreta una fecha YYYY-MM-DD como el final de ese día (23:59:59.999)
 * en la zona horaria indicada y devuelve el instante equivalente en UTC.
 */
export function parseClosesAtInTimezone(
  raw: string,
  timeZone: string,
): Date {
  const trimmed = raw.trim();
  const match = DATE_ONLY_REGEX.exec(trimmed);

  if (!match) {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('La fecha de cierre no es válida.');
    }
    return parsed;
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new BadRequestException('La fecha de cierre no es válida.');
  }

  const targetLocalMs = Date.UTC(year, month - 1, day, 23, 59, 59, 999);
  const initialGuess = new Date(targetLocalMs);
  const wallMs = getWallClockInTimezone(initialGuess, timeZone);
  const offsetMs = wallMs - initialGuess.getTime();
  const utcDate = new Date(targetLocalMs - offsetMs);

  // Verificación de calendario (evita fechas como 2026-02-31)
  const check = getWallClockInTimezone(utcDate, timeZone);
  const checkDate = new Date(check);
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    throw new BadRequestException('La fecha de cierre no es válida.');
  }

  return utcDate;
}

import { BadRequestException } from '@nestjs/common';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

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

function buildUtcDateInTimezone(
  parts: {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    ms: number;
  },
  timeZone: string,
): Date {
  const { year, month, day, hour, minute, second, ms } = parts;
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    throw new BadRequestException('La fecha de cierre no es válida.');
  }

  const targetLocalMs = Date.UTC(year, month - 1, day, hour, minute, second, ms);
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
    checkDate.getUTCDate() !== day ||
    checkDate.getUTCHours() !== hour ||
    checkDate.getUTCMinutes() !== minute
  ) {
    throw new BadRequestException('La fecha de cierre no es válida.');
  }

  return utcDate;
}

/**
 * Interpreta una fecha YYYY-MM-DD (como 23:59:59.999) o fecha y hora local
 * YYYY-MM-DDTHH:mm(:ss) en la zona horaria indicada y devuelve el instante equivalente en UTC.
 */
export function parseClosesAtInTimezone(
  raw: string,
  timeZone: string,
): Date {
  const trimmed = raw.trim();

  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    return buildUtcDateInTimezone(
      {
        year: Number.parseInt(dateOnlyMatch[1], 10),
        month: Number.parseInt(dateOnlyMatch[2], 10),
        day: Number.parseInt(dateOnlyMatch[3], 10),
        hour: 23,
        minute: 59,
        second: 59,
        ms: 999,
      },
      timeZone,
    );
  }

  const dateTimeMatch = LOCAL_DATETIME_REGEX.exec(trimmed);
  if (dateTimeMatch) {
    return buildUtcDateInTimezone(
      {
        year: Number.parseInt(dateTimeMatch[1], 10),
        month: Number.parseInt(dateTimeMatch[2], 10),
        day: Number.parseInt(dateTimeMatch[3], 10),
        hour: Number.parseInt(dateTimeMatch[4], 10),
        minute: Number.parseInt(dateTimeMatch[5], 10),
        second: dateTimeMatch[6] ? Number.parseInt(dateTimeMatch[6], 10) : 0,
        ms: 0,
      },
      timeZone,
    );
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('La fecha de cierre no es válida.');
  }
  return parsed;
}

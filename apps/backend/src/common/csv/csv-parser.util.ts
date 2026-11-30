import { BadRequestException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';

export const DEFAULT_CSV_MAX_BYTES = 1024 * 1024;
export const DEFAULT_CSV_MAX_ROWS = 1000;

export function detectCsvDelimiter(csvText: string): ',' | ';' {
  const clean = csvText.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const semicolons = (firstLine.match(/;/g) ?? []).length;
  const commas = (firstLine.match(/,/g) ?? []).length;
  return semicolons > commas ? ';' : ',';
}

export function normalizeCsvHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function normalizeCatalogText(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

export function normalizeCatalogCode(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, '').toUpperCase();
}

export function sanitizeCsvCell(value: string): string {
  const trimmedStart = value.replace(/^[\s\u00A0]+/, '');
  if (/^[=+\-@\t\r]/.test(trimmedStart)) {
    return `'${value}`;
  }
  return value;
}

export function escapeCsvField(value: string | number): string {
  if (typeof value === 'number') {
    return String(value);
  }
  const safe = sanitizeCsvCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function parseCsvBuffer(
  buffer: Buffer,
  options?: { maxBytes?: number; maxRows?: number },
): { delimiter: ',' | ';'; records: Array<Record<string, string>> } {
  const maxBytes = options?.maxBytes ?? DEFAULT_CSV_MAX_BYTES;
  const maxRows = options?.maxRows ?? DEFAULT_CSV_MAX_ROWS;

  if (!buffer || buffer.length === 0) {
    throw new BadRequestException('Debes adjuntar un archivo CSV válido.');
  }
  if (buffer.length > maxBytes) {
    const mbLabel =
      maxBytes === 1024 * 1024
        ? '1 MB'
        : `${Math.round((maxBytes / (1024 * 1024)) * 10) / 10} MB`;
    throw new BadRequestException(
      `El archivo CSV supera el tamaño máximo permitido de ${mbLabel}.`,
    );
  }

  const csvText = buffer.toString('utf8');
  const delimiter = detectCsvDelimiter(csvText);

  let records: Array<Record<string, string>>;
  try {
    records = parse(csvText, {
      bom: true,
      columns: true,
      delimiter,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as Array<Record<string, string>>;
  } catch {
    throw new BadRequestException(
      'No se pudo interpretar el archivo CSV. Verifica el formato y las comillas.',
    );
  }

  if (records.length === 0) {
    throw new BadRequestException(
      'El archivo CSV no contiene registros para importar.',
    );
  }
  if (records.length > maxRows) {
    throw new BadRequestException(
      `El archivo CSV supera el máximo de ${maxRows} filas por importación.`,
    );
  }

  return { delimiter, records };
}

export function pickCsvField(
  record: Record<string, string>,
  aliases: string[],
): string {
  for (const [key, value] of Object.entries(record)) {
    if (aliases.includes(normalizeCsvHeader(key))) {
      return (value ?? '').trim();
    }
  }
  return '';
}

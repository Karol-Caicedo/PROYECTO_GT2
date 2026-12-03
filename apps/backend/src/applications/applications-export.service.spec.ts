import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import {
  buildCsvBuffer,
  buildXlsxBuffer,
  sanitizeSpreadsheetCell,
  type ExportRow,
} from './applications-export.service.js';

const SAMPLE_ROWS: ExportRow[] = [
  {
    applicantCode: 1,
    studentCode: '2026001',
    studentName: '=CMD("calc")',
    studentEmail: 'ana@gmail.com',
    careerName: 'Ingeniería, Sistemas',
    companyName: '@TechCorp',
    average: '17.50',
    criteriaStatus: 'Cumple',
    status: 'Aprobada',
    createdAt: '2026-11-30T00:00:00.000Z',
  },
];

describe('ApplicationsExportService', () => {
  it('neutraliza inyección de fórmulas (=, +, -, @, tab)', () => {
    expect(sanitizeSpreadsheetCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeSpreadsheetCell('+1+1')).toBe("'+1+1");
    expect(sanitizeSpreadsheetCell('-2+3')).toBe("'-2+3");
    expect(sanitizeSpreadsheetCell('@cmd')).toBe("'@cmd");
    expect(sanitizeSpreadsheetCell('  =1')).toBe("'  =1");
    expect(sanitizeSpreadsheetCell('Ana Torres')).toBe('Ana Torres');
  });

  it('genera CSV con BOM UTF-8 y escape RFC 4180', () => {
    const buf = buildCsvBuffer(SAMPLE_ROWS);
    expect(buf.subarray(0, 3).toString('hex')).toBe('efbbbf');
    const text = buf.toString('utf8').slice(1);
    expect(text).toContain('"\'=CMD(""calc"")"');
    expect(text).toContain('"Ingeniería, Sistemas"');
    expect(text).toContain("'@TechCorp");
  });

  it('genera XLSX válido con encabezados en negrita y celdas neutralizadas', async () => {
    const buf = await buildXlsxBuffer(SAMPLE_ROWS);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as never);
    const sheet = wb.getWorksheet('Postulaciones');
    expect(sheet).toBeDefined();
    expect(sheet!.getRow(1).getCell(1).value).toBe('Código postulante');
    expect(sheet!.getRow(1).getCell(2).value).toBe('Código');
    expect(sheet!.getRow(2).getCell(1).value).toBe(1);
    expect(sheet!.getRow(2).getCell(3).value).toBe("'=CMD(\"calc\")");
    expect(sheet!.getRow(2).getCell(6).value).toBe("'@TechCorp");
  });
});

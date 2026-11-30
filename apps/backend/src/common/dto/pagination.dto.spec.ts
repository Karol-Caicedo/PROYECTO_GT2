import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  escapeIlikePattern,
  MAX_PAGE_SIZE,
  normalizePagination,
} from './pagination.dto.js';

describe('pagination.dto helpers', () => {
  it('usa valores por defecto y aplica tope forzado de pageSize', () => {
    expect(normalizePagination()).toEqual({
      page: DEFAULT_PAGE,
      pageSize: DEFAULT_PAGE_SIZE,
      skip: 0,
      take: DEFAULT_PAGE_SIZE,
    });

    expect(normalizePagination(0, 500)).toEqual({
      page: 1,
      pageSize: MAX_PAGE_SIZE,
      skip: 0,
      take: MAX_PAGE_SIZE,
    });

    expect(normalizePagination(3, 15)).toEqual({
      page: 3,
      pageSize: 15,
      skip: 30,
      take: 15,
    });
  });

  it('escapa comodines % y _ para búsquedas ILIKE', () => {
    expect(escapeIlikePattern('100%_test\\ok')).toBe('100\\%\\_test\\\\ok');
  });
});

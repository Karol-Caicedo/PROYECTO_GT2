import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CatalogApiService } from '../../../core/catalog/catalog.service';
import { CatalogTab } from './catalog-tab';

describe('CatalogTab', () => {
  it('lista carreras y asignaturas, ejecuta asistente CSV en pasos y confirma archivo con asignaturas activas', async () => {
    const career = {
      id: 'c1',
      code: 'ING-SIS',
      name: 'Ingeniería de Sistemas',
      status: 'ACTIVE' as const,
      archivedAt: null,
      activeSubjectsCount: 2,
      createdAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:00:00.000Z',
    };

    const apiMock = {
      listCareers: vi.fn(() =>
        of({ items: [career], page: 1, pageSize: 10, total: 1 }),
      ),
      listSubjects: vi.fn(() =>
        of({ items: [], page: 1, pageSize: 10, total: 0 }),
      ),
      updateCareerStatus: vi.fn(() =>
        of({ ...career, status: 'ARCHIVED' as const }),
      ),
      previewImport: vi.fn(() =>
        of({
          type: 'careers' as const,
          delimiter: ',' as const,
          totalRows: 1,
          createCount: 1,
          updateCount: 0,
          unchangedCount: 0,
          warningCount: 0,
          errorCount: 0,
          rows: [
            {
              rowNumber: 2,
              action: 'CREATE' as const,
              code: 'ADM-1',
              name: 'Administración',
              careerCode: 'ADM-1',
              errors: [],
              warnings: [],
            },
          ],
        }),
      ),
      confirmImport: vi.fn(() =>
        of({
          type: 'careers' as const,
          createdCount: 1,
          updatedCount: 0,
          unchangedCount: 0,
          skippedCount: 0,
          errorRows: [],
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [CatalogTab],
      providers: [{ provide: CatalogApiService, useValue: apiMock }],
    }).compileComponents();

    const fixture = TestBed.createComponent(CatalogTab);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.careers()).toHaveLength(1);

    // Salvaguarda al archivar carrera con asignaturas activas
    component.toggleCareerStatus(career);
    expect(component.archiveConfirmCareer()?.id).toBe('c1');
    component.toggleCareerStatus(career, true);
    expect(apiMock.updateCareerStatus).toHaveBeenCalledWith('c1', 'ARCHIVED', true);

    // Asistente de importación en pasos
    const file = new File(['codigo_carrera,nombre_carrera\nADM-1,Administración'], 'c.csv');
    component.openWizard('careers');
    component.onFileSelected({ target: { files: [file] } } as unknown as Event);
    expect(component.wizardStep()).toBe('preview');
    component.confirmImport();
    expect(component.wizardStep()).toBe('summary');
    expect(component.confirmResult()?.createdCount).toBe(1);
  });
});

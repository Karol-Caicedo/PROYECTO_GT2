import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CatalogApiService } from '../../../core/catalog/catalog.service';
import { CatalogTab } from './catalog-tab';

describe('CatalogTab', () => {
  it('lista carreras, ejecuta asistente CSV en pasos y elimina carrera con confirmación', async () => {
    const career = {
      id: 'c1',
      code: 'ING-SIS',
      name: 'Ingeniería de Sistemas',
      status: 'ACTIVE' as const,
      archivedAt: null,
      createdAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:00:00.000Z',
    };

    const apiMock = {
      listCareers: vi.fn(() =>
        of({ items: [career], page: 1, pageSize: 10, total: 1 }),
      ),
      deleteCareer: vi.fn(() =>
        of({ message: 'Carrera eliminada correctamente.' }),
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

    // Eliminación con modal de confirmación
    component.confirmDeleteCareer(career);
    expect(component.careerToDelete()?.id).toBe('c1');
    component.executeDeleteCareer();
    expect(apiMock.deleteCareer).toHaveBeenCalledWith('c1');
    expect(component.careers()).toHaveLength(0);
    expect(component.careerToDelete()).toBeNull();

    // Asistente de importación en pasos
    const file = new File(
      ['codigo_carrera,nombre_carrera\nADM-1,Administración'],
      'c.csv',
    );
    component.openWizard();
    component.onFileSelected({
      target: { files: [file] },
    } as unknown as Event);
    expect(component.wizardStep()).toBe('preview');
    component.confirmImport();
    expect(component.wizardStep()).toBe('summary');
    expect(component.confirmResult()?.createdCount).toBe(1);
  });
});

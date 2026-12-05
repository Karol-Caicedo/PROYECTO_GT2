import { TestBed } from '@angular/core/testing';
import type { ApplicantFollowUpSummary } from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { FollowUpsApiService } from '../../../core/follow-ups/follow-ups.service';
import { UsersApiService } from '../../../core/users/users.service';
import { FinishedInternshipsPage } from './finished-internships-page';

const FINISHED_FOLLOW_UP: ApplicantFollowUpSummary = {
  id: 'fu-finished-1',
  applicationId: 'app-finished-1',
  applicantCode: 12,
  contractNumber: 'CTR-2026-001',
  companyName: 'DIAN',
  studentCode: '584',
  studentName: 'Karol Caicedo Moreno',
  career: { id: 'c1', name: 'Ingeniería de Sistemas' },
  hiredAt: '2026-01-15',
  endsAt: '2026-07-15',
  agreementDuration: '6 meses',
  totalDays: 181,
  remainingDays: 0,
  remainingLabel: 'Finalizado',
  companyTutorName: 'Carlos Mendoza',
  companyEmail: 'tutor@dian.gov.co',
  facultyTutorName: 'Dra. Laura Gómez',
  facultyEmail: 'laura@upacifico.edu.co',
  assignedFunctions: 'Soporte técnico.',
  performance: 'Excelente.',
  createdAt: '2026-01-15T10:00:00.000Z',
  updatedAt: '2026-07-16T10:00:00.000Z',
};

describe('FinishedInternshipsPage', () => {
  it('carga las pasantías finalizadas y muestra las 5 columnas requeridas', async () => {
    const listFollowUps = vi.fn(() =>
      of({
        items: [FINISHED_FOLLOW_UP],
        page: 1,
        pageSize: 20,
        total: 1,
      }),
    );

    await TestBed.configureTestingModule({
      imports: [FinishedInternshipsPage],
      providers: [
        {
          provide: FollowUpsApiService,
          useValue: { listFollowUps },
        },
        {
          provide: UsersApiService,
          useValue: { listCareers: vi.fn(() => of([])) },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(FinishedInternshipsPage);
    fixture.detectChanges();

    expect(listFollowUps).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'FINISHED' }),
    );

    const el = fixture.nativeElement as HTMLElement;
    const headers = Array.from(el.querySelectorAll('thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(headers).toEqual([
      'Código postulación',
      'Id estudiante',
      'Nombre',
      'Nombre empresa',
      'Tiempo de pasantía',
    ]);

    const rowText = el.querySelector('tbody tr')?.textContent ?? '';
    expect(rowText).toContain('12');
    expect(rowText).toContain('584');
    expect(rowText).toContain('Karol Caicedo Moreno');
    expect(rowText).toContain('DIAN');
    expect(rowText).toContain('6 meses');
    expect(rowText).toContain('181 días');
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type {
  ApplicantFollowUpSummary,
  ApplicationSummary,
} from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ApplicationsApiService } from '../../../core/applications/applications.service';
import { FollowUpsApiService } from '../../../core/follow-ups/follow-ups.service';
import { StudentDashboardPage } from './student-dashboard-page';

const SAMPLE_FOLLOW_UP: ApplicantFollowUpSummary = {
  id: 'fu-1',
  applicationId: 'app-1',
  applicantCode: 1,
  contractNumber: 'CTR-2026-001',
  companyName: 'DIAN',
  studentCode: '584',
  studentName: 'Karol Caicedo Moreno',
  career: { id: 'c1', name: 'Ingeniería de Sistemas' },
  hiredAt: '2026-12-01',
  endsAt: '2027-05-31',
  agreementDuration: '6 meses',
  totalDays: 181,
  remainingDays: 179,
  remainingLabel: 'Faltan 179 días para terminar',
  companyTutorName: 'Carlos Mendoza',
  companyEmail: 'tutor@dian.gov.co',
  facultyTutorName: 'Dra. Laura Gómez',
  facultyEmail: 'laura@upacifico.edu.co',
  assignedFunctions: 'Soporte técnico.',
  performance: 'Buen desempeño.',
  performanceUpdatedAt: '2026-12-04T15:30:00.000Z',
  createdAt: '2026-12-02T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
};

const SAMPLE_APPS: ApplicationSummary[] = [
  {
    id: 'app-1',
    applicantCode: 1,
    average: 88,
    criteriaStatus: 'MET',
    status: 'APPROVED',
    createdAt: '2026-11-29T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    student: {
      id: 's1',
      code: '584',
      fullName: 'Karol Caicedo Moreno',
      email: 'karol@gmail.com',
      career: { id: 'c1', name: 'Ingeniería de Sistemas' },
    },
    vacancy: {
      id: 'v1',
      companyName: 'DIAN',
      description: 'Pasantía TI',
      isArchived: false,
    },
    documents: [],
    events: [],
  },
  {
    id: 'app-2',
    applicantCode: 2,
    average: 88,
    criteriaStatus: 'DISCARDED',
    status: 'PENDING',
    createdAt: '2026-11-30T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    student: {
      id: 's1',
      code: '584',
      fullName: 'Karol Caicedo Moreno',
      email: 'karol@gmail.com',
      career: { id: 'c1', name: 'Ingeniería de Sistemas' },
    },
    vacancy: {
      id: 'v2',
      companyName: 'Microsoft',
      description: 'Backend',
      isArchived: false,
    },
    documents: [],
    events: [],
  },
];

describe('StudentDashboardPage', () => {
  it('muestra empresa contratante, fechas, barra de progreso con días restantes, tutores y estado de postulaciones', async () => {
    await TestBed.configureTestingModule({
      imports: [StudentDashboardPage],
      providers: [
        provideRouter([]),
        {
          provide: FollowUpsApiService,
          useValue: {
            getMyFollowUp: vi.fn(() => of(SAMPLE_FOLLOW_UP)),
          },
        },
        {
          provide: ApplicationsApiService,
          useValue: {
            getMyApplications: vi.fn(() =>
              of({ items: SAMPLE_APPS, page: 1, pageSize: 50, total: 2 }),
            ),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(StudentDashboardPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';
    expect(text).toContain('DIAN');
    expect(text).toContain('CTR-2026-001');
    expect(text).toContain('Carlos Mendoza');
    expect(text).toContain('Dra. Laura Gómez');
    expect(text).toContain('Mis funciones y mi desempeño');
    expect(text).toContain('Soporte técnico.');
    expect(text).toContain('Buen desempeño.');
    expect(text).toContain('Fecha de actualización:');
    expect(text).toContain('Microsoft');
    expect(text).toContain('Contratado');
    expect(text).toContain('Descartada');
    expect(el.querySelector('.up-badge--approved .up-badge__light')).not.toBeNull();
    expect(el.querySelector('.up-badge--rejected .up-badge__light')).not.toBeNull();
    expect(el.querySelector('[role="progressbar"]')).not.toBeNull();
  });
});

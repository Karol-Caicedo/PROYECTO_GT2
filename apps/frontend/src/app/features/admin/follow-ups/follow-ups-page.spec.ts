import { TestBed } from '@angular/core/testing';
import type {
  ApplicantFollowUpSummary,
  HiredCandidateSummary,
} from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { FollowUpsApiService } from '../../../core/follow-ups/follow-ups.service';
import { UsersApiService } from '../../../core/users/users.service';
import { FollowUpsPage } from './follow-ups-page';

const SAMPLE_CANDIDATE: HiredCandidateSummary = {
  applicationId: 'app-1',
  applicantCode: 1,
  studentCode: '584',
  studentName: 'Karol Caicedo Moreno',
  companyName: 'DIAN',
  career: { id: 'c1', name: 'Ingeniería de Sistemas' },
  hasFollowUp: false,
};

const SAMPLE_FOLLOW_UP: ApplicantFollowUpSummary = {
  id: 'fu-1',
  applicationId: 'app-2',
  applicantCode: 2,
  contractNumber: 'CTR-2026-010',
  companyName: 'Microsoft',
  studentCode: '566',
  studentName: 'Pancracio Tres palacios',
  career: { id: 'c1', name: 'Ingeniería de Sistemas' },
  hiredAt: '2026-12-01',
  endsAt: '2027-05-31',
  agreementDuration: '6 meses',
  totalDays: 181,
  remainingDays: 179,
  remainingLabel: 'Faltan 179 días para terminar',
  companyTutorName: 'Carlos Mendoza',
  companyEmail: 'tutor@microsoft.com',
  facultyTutorName: 'Dra. Laura Gómez',
  facultyEmail: 'docente@upacifico.edu.co',
  assignedFunctions: 'Desarrollo de APIs y soporte.',
  performance: 'Buen desempeño inicial.',
  createdAt: '2026-12-02T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
};

describe('FollowUpsPage', () => {
  it('autocompleta nombre y empresa al escribir un ID contratado, valida palabras y permite crear/actualizar', async () => {
    const createFollowUp = vi.fn(() => of(SAMPLE_FOLLOW_UP));
    const updateFollowUp = vi.fn(() => of(SAMPLE_FOLLOW_UP));
    const listFollowUps = vi.fn(() =>
      of({
        items: [SAMPLE_FOLLOW_UP],
        page: 1,
        pageSize: 20,
        total: 1,
      }),
    );

    await TestBed.configureTestingModule({
      imports: [FollowUpsPage],
      providers: [
        {
          provide: FollowUpsApiService,
          useValue: {
            listCandidates: vi.fn(() => of([SAMPLE_CANDIDATE])),
            listFollowUps,
            createFollowUp,
            updateFollowUp,
          },
        },
        {
          provide: UsersApiService,
          useValue: { listCareers: vi.fn(() => of([])) },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(FollowUpsPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(listFollowUps).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ACTIVE' }),
    );

    const initialHeaders = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('thead th'),
    ).map((th) => th.textContent?.trim());
    expect(initialHeaders[0]).toBe('Código postulante');
    expect(initialHeaders[1]).toBe('Nº Contrato');

    component.openCreate();
    component.onStudentCodeInput('584');
    fixture.detectChanges();

    expect(component.matchedCandidate()?.studentName).toBe(
      'Karol Caicedo Moreno',
    );
    expect(component.matchedCandidate()?.companyName).toBe('DIAN');

    const el = fixture.nativeElement as HTMLElement;
    const nameInput = el.querySelector('#fu-student-name') as HTMLInputElement;
    const companyInput = el.querySelector('#fu-company-name') as HTMLInputElement;
    expect(nameInput.value).toBe('Karol Caicedo Moreno');
    expect(companyInput.value).toBe('DIAN');

    component.form.patchValue({
      contractNumber: 'CTR-2026-099',
      hiredAt: '2026-12-01',
      endsAt: '2027-06-01',
      companyTutorName: 'Tutor DIAN',
      companyEmail: 'tutor@dian.gov.co',
      facultyTutorName: 'Docente UP',
      facultyEmail: 'docente@upacifico.edu.co',
      assignedFunctions: 'palabra '.repeat(1001).trim(),
      performance: 'Buen desempeño.',
    });
    fixture.detectChanges();
    const durationInput = el.querySelector(
      '#fu-agreement-duration',
    ) as HTMLInputElement;
    expect(durationInput.readOnly).toBe(true);
    expect(durationInput.value).toBe('6 meses');
    expect(component.form.controls.assignedFunctions.hasError('maxWords')).toBe(
      true,
    );

    component.form.controls.assignedFunctions.setValue(
      'Desarrollo de informes técnicos.',
    );
    component.onSubmit();
    expect(createFollowUp).toHaveBeenCalledWith(
      expect.objectContaining({
        applicationId: 'app-1',
        studentCode: '584',
        contractNumber: 'CTR-2026-099',
        agreementDuration: '6 meses',
      }),
    );

    component.openEdit(SAMPLE_FOLLOW_UP);
    component.form.controls.performance.setValue('Desempeño actualizado.');
    component.onSubmit();
    expect(updateFollowUp).toHaveBeenCalledWith(
      'fu-1',
      expect.objectContaining({
        performance: 'Desempeño actualizado.',
      }),
    );
  });
});

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { AuthUser, CareerSummary } from '@up/shared';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { UsersApiService } from '../../../core/users/users.service';
import { UsersPage } from './users-page';

const SUPER_ADMIN: AuthUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'super@gmail.com',
  fullName: 'Super Admin',
  role: 'SUPER_ADMIN',
  code: 'ADM-001',
  studentCode: null,
  adminCode: 'ADM-001',
  status: 'ACTIVE',
  career: null,
  careerIds: [],
  careers: [],
};

const CAREERS: CareerSummary[] = [
  { id: '11111111-1111-4111-8111-111111111111', name: 'Carrera A' },
];

const INITIAL_USERS: AuthUser[] = [
  {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'ana@gmail.com',
    fullName: 'Ana Torres',
    role: 'STUDENT',
    code: 'EST-001',
    studentCode: 'EST-001',
    adminCode: null,
    status: 'ACTIVE',
    career: CAREERS[0],
    careerIds: [],
    careers: [],
  },
];

describe('UsersPage', () => {
  it('lista usuarios, crea un estudiante, edita con lápiz y cambia estado', async () => {
    const createdStudent: AuthUser = {
      id: '33333333-3333-4333-8333-333333333333',
      email: 'carlos@gmail.com',
      fullName: 'Carlos Pérez',
      role: 'STUDENT',
      code: 'EST-002',
      studentCode: 'EST-002',
      adminCode: null,
      status: 'ACTIVE',
      career: CAREERS[0],
      careerIds: [],
      careers: [],
    };

    const apiMock = {
      listUsers: vi.fn(() =>
        of({ items: INITIAL_USERS, page: 1, pageSize: 20, total: 1 }),
      ),
      listCareers: vi.fn(() => of(CAREERS)),
      createUser: vi.fn(() => of(createdStudent)),
      deleteUser: vi.fn(() => of({ message: 'ok' })),
      updateUser: vi.fn(() =>
        of({ ...INITIAL_USERS[0], fullName: 'Ana Editada' }),
      ),
      updateUserStatus: vi.fn(() =>
        of({ ...INITIAL_USERS[0], status: 'DISABLED' as const }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [UsersPage],
      providers: [
        { provide: UsersApiService, useValue: apiMock },
        {
          provide: AuthService,
          useValue: { currentUser: signal(SUPER_ADMIN).asReadonly() },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(UsersPage);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.users()).toHaveLength(1);

    // Crear estudiante
    component.openCreate('STUDENT');
    component.form.patchValue({
      code: 'EST-002',
      fullName: 'Carlos Pérez',
      email: 'carlos@gmail.com',
      careerId: CAREERS[0].id,
      password: 'Password2026!',
    });
    component.onSubmit();
    expect(apiMock.createUser).toHaveBeenCalled();
    expect(component.users()).toHaveLength(2);

    // Editar con lápiz
    component.openEdit(INITIAL_USERS[0]);
    component.form.patchValue({ fullName: 'Ana Editada' });
    component.onSubmit();
    expect(apiMock.updateUser).toHaveBeenCalledWith(
      INITIAL_USERS[0].id,
      expect.objectContaining({ fullName: 'Ana Editada' }),
    );

    // Eliminar
    component.confirmDelete(INITIAL_USERS[0]);
    expect(component.userToDelete()).toBe(INITIAL_USERS[0]);
    component.executeDelete();
    expect(apiMock.deleteUser).toHaveBeenCalledWith(INITIAL_USERS[0].id);
  });

  it('previsualiza y confirma importación CSV en dos pasos', async () => {
    const file = new File(['fullName,email,code,role,career\nAna,a@gmail.com,1,STUDENT,SIS'], 'users.csv', {
      type: 'text/csv',
    });
    const apiMock = {
      listUsers: vi.fn(() =>
        of({ items: INITIAL_USERS, page: 1, pageSize: 20, total: 1 }),
      ),
      listCareers: vi.fn(() => of([{ id: 'c1', code: 'SIS', name: 'Sistemas' }])),
      previewImport: vi.fn(() =>
        of({
          totalRows: 1,
          validCount: 1,
          errorCount: 0,
          delimiter: ',' as const,
          rows: [
            {
              rowNumber: 2,
              valid: true,
              fullName: 'Ana',
              email: 'a@gmail.com',
              code: '1',
              role: 'STUDENT' as const,
              careerCode: 'SIS',
              errors: [],
            },
          ],
        }),
      ),
      confirmImport: vi.fn(() => of({ importedCount: 1, invitedCount: 1 })),
    };

    await TestBed.configureTestingModule({
      imports: [UsersPage],
      providers: [
        { provide: UsersApiService, useValue: apiMock },
        {
          provide: AuthService,
          useValue: { currentUser: signal(SUPER_ADMIN).asReadonly() },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(UsersPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.openImport();
    component.onCsvFileSelected({ target: { files: [file] } } as unknown as Event);
    expect(apiMock.previewImport).toHaveBeenCalledWith(file);
    expect(component.importPreview()?.validCount).toBe(1);

    component.confirmCsvImport();
    expect(apiMock.confirmImport).toHaveBeenCalledWith(file);
    expect(component.importOpen()).toBe(false);
    expect(component.success()).toContain('Se importaron 1 usuarios');
  });
});

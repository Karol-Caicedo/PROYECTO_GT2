import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AdminMailApiService } from '../../../core/admin-mail/admin-mail.service';
import { SendResumesPage } from './send-resumes-page';

describe('SendResumesPage', () => {
  it('carga estado de conexión, guarda conexión SMTP y elimina registro de envío', async () => {
    const mailApi = {
      getConnection: vi.fn(() =>
        of({
          configured: false,
          connection: null,
        }),
      ),
      listOutbox: vi.fn(() =>
        of({
          items: [
            {
              id: 'e1',
              recipients: ['empresa@example.com'],
              subject: 'Hojas de vida',
              body: 'Adjunto',
              status: 'SENT' as const,
              errorMessage: null,
              createdAt: '2026-11-29T10:00:00.000Z',
              attachments: [],
            },
          ],
          page: 1,
          pageSize: 20,
          total: 1,
        }),
      ),
      upsertConnection: vi.fn(() =>
        of({
          configured: true,
          connection: {
            id: 'c1',
            preset: 'GMAIL' as const,
            host: 'smtp.gmail.com',
            port: 465,
            username: 'docente@gmail.com',
            senderName: 'Docente',
            lastVerifiedAt: null,
            lastUsedAt: null,
            updatedAt: '2026-11-29T10:00:00.000Z',
          },
        }),
      ),
      deleteOutboxEntry: vi.fn(() => of({ message: 'ok' })),
    };

    await TestBed.configureTestingModule({
      imports: [SendResumesPage],
      providers: [{ provide: AdminMailApiService, useValue: mailApi }],
    }).compileComponents();

    const fixture = TestBed.createComponent(SendResumesPage);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.outbox()).toHaveLength(1);

    component.connectionForm.patchValue({
      preset: 'GMAIL',
      username: 'docente@gmail.com',
      password: 'app-password',
      senderName: 'Docente',
    });
    component.saveConnection();
    expect(mailApi.upsertConnection).toHaveBeenCalled();
    expect(component.configured()).toBe(true);

    component.deleteOutboxEntry('e1');
    expect(mailApi.deleteOutboxEntry).toHaveBeenCalledWith('e1');
    expect(component.outbox()).toHaveLength(0);
  });
});

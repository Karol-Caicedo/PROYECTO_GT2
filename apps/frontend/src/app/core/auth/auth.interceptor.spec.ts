import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  provideHttpClientTesting,
  HttpTestingController,
} from '@angular/common/http/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('AuthInterceptor', () => {
  let httpMock: HttpTestingController;
  let refresh: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    refresh = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { refresh, clear: vi.fn() } },
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('no refresca ni reintenta el logout ante un 401', () => {
    let caughtError: unknown;

    TestBed.inject(HttpClient).post('/api/auth/logout', {}).subscribe({
      error: (error: unknown) => {
        caughtError = error;
      },
    });

    const req = httpMock.expectOne((request) =>
      request.url.includes('/auth/logout'),
    );
    req.error(
      new ErrorEvent('Unauthorized', {
        error: new HttpErrorResponse({ status: 401 }),
      }),
    );

    expect(caughtError).toBeDefined();
    expect(refresh).not.toHaveBeenCalled();
  });
});

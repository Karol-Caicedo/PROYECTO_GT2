import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  CreateVacancyRequest,
  PaginatedResponse,
  UpdateVacancyRequest,
  VacancySummary,
} from '@up/shared';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class VacanciesApiService {
  private readonly baseUrl = environment.apiUrl;
  private readonly http = inject(HttpClient);

  listVacancies(options?: {
    includeArchived?: boolean;
    page?: number;
    pageSize?: number;
    q?: string;
    careerId?: string;
  }): Observable<PaginatedResponse<VacancySummary>> {
    let params = new HttpParams();
    if (options?.includeArchived) {
      params = params.set('includeArchived', 'true');
    }
    if (options?.page) {
      params = params.set('page', String(options.page));
    }
    if (options?.pageSize) {
      params = params.set('pageSize', String(options.pageSize));
    }
    if (options?.q) {
      params = params.set('q', options.q);
    }
    if (options?.careerId) {
      params = params.set('careerId', options.careerId);
    }
    return this.http.get<PaginatedResponse<VacancySummary>>(
      `${this.baseUrl}/vacancies`,
      { params },
    );
  }

  createVacancy(payload: CreateVacancyRequest): Observable<VacancySummary> {
    return this.http.post<VacancySummary>(`${this.baseUrl}/vacancies`, payload);
  }

  updateVacancy(
    id: string,
    payload: UpdateVacancyRequest,
  ): Observable<VacancySummary> {
    return this.http.patch<VacancySummary>(
      `${this.baseUrl}/vacancies/${id}`,
      payload,
    );
  }

  archiveVacancy(id: string): Observable<VacancySummary> {
    return this.http.patch<VacancySummary>(
      `${this.baseUrl}/vacancies/${id}/archive`,
      {},
    );
  }

  deleteVacancy(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/vacancies/${id}`);
  }

  getDocumentUrl(documentId: string, download = false): string {
    return download
      ? `${this.baseUrl}/documents/${documentId}?download=true`
      : `${this.baseUrl}/documents/${documentId}`;
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  CreateVacancyRequest,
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

  listVacancies(includeArchived = false): Observable<VacancySummary[]> {
    let params = new HttpParams();
    if (includeArchived) {
      params = params.set('includeArchived', 'true');
    }
    return this.http.get<VacancySummary[]>(`${this.baseUrl}/vacancies`, {
      params,
    });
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

  getDocumentUrl(documentId: string, download = false): string {
    return download
      ? `${this.baseUrl}/documents/${documentId}?download=true`
      : `${this.baseUrl}/documents/${documentId}`;
  }
}

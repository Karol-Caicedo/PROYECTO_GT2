import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  CareerCatalogItem,
  CatalogImportConfirmResponse,
  CatalogImportPreviewResponse,
  CatalogImportPreviewRow,
  CatalogImportType,
  CatalogStatus,
  PaginatedResponse,
  SubjectCatalogItem,
} from '@up/shared';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class CatalogApiService {
  private readonly baseUrl = environment.apiUrl;
  private readonly http = inject(HttpClient);

  listCareers(filters?: {
    page?: number;
    pageSize?: number;
    q?: string;
    status?: CatalogStatus;
  }): Observable<PaginatedResponse<CareerCatalogItem>> {
    let params = new HttpParams();
    if (filters?.page) params = params.set('page', String(filters.page));
    if (filters?.pageSize) params = params.set('pageSize', String(filters.pageSize));
    if (filters?.q) params = params.set('q', filters.q);
    if (filters?.status) params = params.set('status', filters.status);

    return this.http.get<PaginatedResponse<CareerCatalogItem>>(
      `${this.baseUrl}/catalog/careers`,
      { params },
    );
  }

  updateCareerStatus(
    id: string,
    status: CatalogStatus,
    confirmWithActiveSubjects?: boolean,
  ): Observable<CareerCatalogItem> {
    return this.http.patch<CareerCatalogItem>(
      `${this.baseUrl}/catalog/careers/${id}/status`,
      {
        status,
        ...(confirmWithActiveSubjects !== undefined
          ? { confirmWithActiveSubjects }
          : {}),
      },
    );
  }

  listSubjects(filters?: {
    page?: number;
    pageSize?: number;
    q?: string;
    careerId?: string;
    status?: CatalogStatus;
  }): Observable<PaginatedResponse<SubjectCatalogItem>> {
    let params = new HttpParams();
    if (filters?.page) params = params.set('page', String(filters.page));
    if (filters?.pageSize) params = params.set('pageSize', String(filters.pageSize));
    if (filters?.q) params = params.set('q', filters.q);
    if (filters?.careerId) params = params.set('careerId', filters.careerId);
    if (filters?.status) params = params.set('status', filters.status);

    return this.http.get<PaginatedResponse<SubjectCatalogItem>>(
      `${this.baseUrl}/catalog/subjects`,
      { params },
    );
  }

  updateSubjectStatus(
    id: string,
    status: CatalogStatus,
  ): Observable<SubjectCatalogItem> {
    return this.http.patch<SubjectCatalogItem>(
      `${this.baseUrl}/catalog/subjects/${id}/status`,
      { status },
    );
  }

  previewImport(
    type: CatalogImportType,
    file: File,
  ): Observable<CatalogImportPreviewResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const params = new HttpParams().set('type', type);
    return this.http.post<CatalogImportPreviewResponse>(
      `${this.baseUrl}/catalog/import/preview`,
      formData,
      { params },
    );
  }

  confirmImport(
    type: CatalogImportType,
    file: File,
  ): Observable<CatalogImportConfirmResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const params = new HttpParams().set('type', type);
    return this.http.post<CatalogImportConfirmResponse>(
      `${this.baseUrl}/catalog/import/confirm`,
      formData,
      { params },
    );
  }

  downloadErrorReport(
    type: CatalogImportType,
    rows: CatalogImportPreviewRow[],
  ): Observable<Blob> {
    return this.http.post(
      `${this.baseUrl}/catalog/import/error-report`,
      { type, rows },
      { responseType: 'blob' },
    );
  }
}

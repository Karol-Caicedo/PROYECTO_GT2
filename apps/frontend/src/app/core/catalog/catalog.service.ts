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

  deleteCareer(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.baseUrl}/catalog/careers/${id}`,
    );
  }

  previewImport(
    file: File,
    type: CatalogImportType = 'careers',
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
    file: File,
    type: CatalogImportType = 'careers',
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
    rows: CatalogImportPreviewRow[],
    type: CatalogImportType = 'careers',
  ): Observable<Blob> {
    return this.http.post(
      `${this.baseUrl}/catalog/import/error-report`,
      { type, rows },
      { responseType: 'blob' },
    );
  }
}

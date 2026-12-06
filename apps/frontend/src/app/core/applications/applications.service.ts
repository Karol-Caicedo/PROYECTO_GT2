import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AdminApplicationSort,
  AdminApplicationView,
  ApplicationStatus,
  ApplicationSummary,
  AvailableVacanciesResponse,
  PaginatedResponse,
} from '@up/shared';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SubmitApplicationFiles {
  extendedTranscript?: File;
  currentSchedule?: File;
  resume?: File;
}

@Injectable({
  providedIn: 'root',
})
export class ApplicationsApiService {
  private readonly baseUrl = environment.apiUrl;
  private readonly http = inject(HttpClient);

  getAvailableVacancies(): Observable<AvailableVacanciesResponse> {
    return this.http.get<AvailableVacanciesResponse>(
      `${this.baseUrl}/applications/available`,
    );
  }

  getMyApplications(options?: {
    careerId?: string;
    page?: number;
    pageSize?: number;
    q?: string;
  }): Observable<PaginatedResponse<ApplicationSummary>> {
    let params = new HttpParams();
    if (options?.careerId) {
      params = params.set('careerId', options.careerId);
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
    return this.http.get<PaginatedResponse<ApplicationSummary>>(
      `${this.baseUrl}/applications/mine`,
      { params },
    );
  }

  submitApplication(
    vacancyId: string,
    average?: number,
    files?: SubmitApplicationFiles,
  ): Observable<ApplicationSummary> {
    const formData = new FormData();
    formData.append('vacancyId', vacancyId);
    if (average !== undefined) {
      formData.append('average', String(average));
    }
    if (files?.extendedTranscript) {
      formData.append('extendedTranscript', files.extendedTranscript);
    }
    if (files?.currentSchedule) {
      formData.append('currentSchedule', files.currentSchedule);
    }
    if (files?.resume) {
      formData.append('resume', files.resume);
    }

    return this.http.post<ApplicationSummary>(
      `${this.baseUrl}/applications`,
      formData,
    );
  }

  listForAdmin(
    view: AdminApplicationView,
    options?: {
      careerId?: string;
      vacancyId?: string;
      page?: number;
      pageSize?: number;
      q?: string;
      sort?: AdminApplicationSort;
    },
  ): Observable<PaginatedResponse<ApplicationSummary>> {
    let params = new HttpParams().set('view', view);
    if (options?.careerId) {
      params = params.set('careerId', options.careerId);
    }
    if (options?.vacancyId) {
      params = params.set('vacancyId', options.vacancyId);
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
    if (options?.sort) {
      params = params.set('sort', options.sort);
    }
    return this.http.get<PaginatedResponse<ApplicationSummary>>(
      `${this.baseUrl}/applications`,
      { params },
    );
  }

  markInReview(id: string, reason?: string): Observable<ApplicationSummary> {
    return this.http.patch<ApplicationSummary>(
      `${this.baseUrl}/applications/${id}/in-review`,
      { ...(reason ? { reason } : {}) },
    );
  }

  reviewCriteria(
    id: string,
    met: boolean,
    reason?: string,
  ): Observable<ApplicationSummary> {
    return this.http.patch<ApplicationSummary>(
      `${this.baseUrl}/applications/${id}/criteria`,
      { met, ...(reason ? { reason } : {}) },
    );
  }

  updateStatus(
    id: string,
    status: ApplicationStatus,
    reason?: string,
  ): Observable<ApplicationSummary> {
    return this.http.patch<ApplicationSummary>(
      `${this.baseUrl}/applications/${id}/status`,
      { status, ...(reason ? { reason } : {}) },
    );
  }

  exportApplications(
    format: 'csv' | 'xlsx',
    options?: {
      view?: AdminApplicationView;
      careerId?: string;
      vacancyId?: string;
      q?: string;
      sort?: AdminApplicationSort;
    },
  ): Observable<Blob> {
    let params = new HttpParams().set('format', format);
    if (options?.view) {
      params = params.set('view', options.view);
    }
    if (options?.careerId) {
      params = params.set('careerId', options.careerId);
    }
    if (options?.vacancyId) {
      params = params.set('vacancyId', options.vacancyId);
    }
    if (options?.q) {
      params = params.set('q', options.q);
    }
    if (options?.sort) {
      params = params.set('sort', options.sort);
    }
    return this.http.get(`${this.baseUrl}/applications/export`, {
      params,
      responseType: 'blob',
    });
  }
}

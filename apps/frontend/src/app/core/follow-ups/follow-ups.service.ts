import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  ApplicantFollowUpSummary,
  CreateApplicantFollowUpRequest,
  HiredCandidateSummary,
  PaginatedResponse,
  UpdateApplicantFollowUpRequest,
} from '@up/shared';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class FollowUpsApiService {
  private readonly baseUrl = environment.apiUrl;
  private readonly http = inject(HttpClient);

  getMyFollowUp(): Observable<ApplicantFollowUpSummary | null> {
    return this.http.get<ApplicantFollowUpSummary | null>(
      `${this.baseUrl}/follow-ups/mine`,
    );
  }

  listCandidates(careerId?: string): Observable<HiredCandidateSummary[]> {
    let params = new HttpParams();
    if (careerId) {
      params = params.set('careerId', careerId);
    }
    return this.http.get<HiredCandidateSummary[]>(
      `${this.baseUrl}/follow-ups/candidates`,
      { params },
    );
  }

  listFollowUps(options?: {
    careerId?: string;
    status?: 'ACTIVE' | 'FINISHED';
    page?: number;
    pageSize?: number;
    q?: string;
  }): Observable<PaginatedResponse<ApplicantFollowUpSummary>> {
    let params = new HttpParams();
    if (options?.careerId) {
      params = params.set('careerId', options.careerId);
    }
    if (options?.status) {
      params = params.set('status', options.status);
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
    return this.http.get<PaginatedResponse<ApplicantFollowUpSummary>>(
      `${this.baseUrl}/follow-ups`,
      { params },
    );
  }

  createFollowUp(
    payload: CreateApplicantFollowUpRequest,
  ): Observable<ApplicantFollowUpSummary> {
    return this.http.post<ApplicantFollowUpSummary>(
      `${this.baseUrl}/follow-ups`,
      payload,
    );
  }

  updateFollowUp(
    id: string,
    payload: UpdateApplicantFollowUpRequest,
  ): Observable<ApplicantFollowUpSummary> {
    return this.http.patch<ApplicantFollowUpSummary>(
      `${this.baseUrl}/follow-ups/${encodeURIComponent(id)}`,
      payload,
    );
  }
}

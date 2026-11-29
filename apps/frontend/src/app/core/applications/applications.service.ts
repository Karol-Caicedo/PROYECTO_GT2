import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AdminApplicationView,
  ApplicationStatus,
  ApplicationSummary,
  AvailableVacanciesResponse,
} from '@up/shared';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SubmitApplicationFiles {
  extendedTranscript: File;
  currentSchedule: File;
  resume: File;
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

  getMyApplications(careerId?: string): Observable<ApplicationSummary[]> {
    let params = new HttpParams();
    if (careerId) {
      params = params.set('careerId', careerId);
    }
    return this.http.get<ApplicationSummary[]>(
      `${this.baseUrl}/applications/mine`,
      { params },
    );
  }

  submitApplication(
    vacancyId: string,
    average: number,
    files: SubmitApplicationFiles,
  ): Observable<ApplicationSummary> {
    const formData = new FormData();
    formData.append('vacancyId', vacancyId);
    formData.append('average', String(average));
    formData.append('extendedTranscript', files.extendedTranscript);
    formData.append('currentSchedule', files.currentSchedule);
    formData.append('resume', files.resume);

    return this.http.post<ApplicationSummary>(
      `${this.baseUrl}/applications`,
      formData,
    );
  }

  listForAdmin(
    view: AdminApplicationView,
    careerId?: string,
  ): Observable<ApplicationSummary[]> {
    let params = new HttpParams().set('view', view);
    if (careerId) {
      params = params.set('careerId', careerId);
    }
    return this.http.get<ApplicationSummary[]>(`${this.baseUrl}/applications`, {
      params,
    });
  }

  reviewCriteria(id: string, met: boolean): Observable<ApplicationSummary> {
    return this.http.patch<ApplicationSummary>(
      `${this.baseUrl}/applications/${id}/criteria`,
      { met },
    );
  }

  updateStatus(
    id: string,
    status: ApplicationStatus,
  ): Observable<ApplicationSummary> {
    return this.http.patch<ApplicationSummary>(
      `${this.baseUrl}/applications/${id}/status`,
      { status },
    );
  }
}

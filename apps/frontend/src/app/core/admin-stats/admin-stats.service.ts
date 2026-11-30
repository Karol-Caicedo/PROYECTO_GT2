import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { AdminStatsResponse } from '@up/shared';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AdminStatsApiService {
  private readonly baseUrl = environment.apiUrl;
  private readonly http = inject(HttpClient);

  getStats(filters?: {
    from?: string;
    to?: string;
    vacancyId?: string;
    careerId?: string;
  }): Observable<AdminStatsResponse> {
    let params = new HttpParams();
    if (filters?.from) {
      params = params.set('from', filters.from);
    }
    if (filters?.to) {
      params = params.set('to', filters.to);
    }
    if (filters?.vacancyId) {
      params = params.set('vacancyId', filters.vacancyId);
    }
    if (filters?.careerId) {
      params = params.set('careerId', filters.careerId);
    }

    return this.http.get<AdminStatsResponse>(`${this.baseUrl}/admin/stats`, {
      params,
    });
  }
}

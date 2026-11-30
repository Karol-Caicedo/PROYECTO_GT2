import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  MessageResponse,
  OutgoingEmailSummary,
  PaginatedResponse,
  SmtpConnectionStateResponse,
  UpsertSmtpConnectionRequest,
} from '@up/shared';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AdminMailApiService {
  private readonly baseUrl = environment.apiUrl;
  private readonly http = inject(HttpClient);

  getConnection(): Observable<SmtpConnectionStateResponse> {
    return this.http.get<SmtpConnectionStateResponse>(
      `${this.baseUrl}/admin-mail/connection`,
    );
  }

  upsertConnection(
    payload: UpsertSmtpConnectionRequest,
  ): Observable<SmtpConnectionStateResponse> {
    return this.http.put<SmtpConnectionStateResponse>(
      `${this.baseUrl}/admin-mail/connection`,
      payload,
    );
  }

  verifyConnection(): Observable<SmtpConnectionStateResponse> {
    return this.http.post<SmtpConnectionStateResponse>(
      `${this.baseUrl}/admin-mail/connection/verify`,
      {},
    );
  }

  deleteConnection(): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(
      `${this.baseUrl}/admin-mail/connection`,
    );
  }

  listOutbox(options?: {
    page?: number;
    pageSize?: number;
    q?: string;
  }): Observable<PaginatedResponse<OutgoingEmailSummary>> {
    let params = new HttpParams();
    if (options?.page) {
      params = params.set('page', String(options.page));
    }
    if (options?.pageSize) {
      params = params.set('pageSize', String(options.pageSize));
    }
    if (options?.q) {
      params = params.set('q', options.q);
    }
    return this.http.get<PaginatedResponse<OutgoingEmailSummary>>(
      `${this.baseUrl}/admin-mail/outbox`,
      { params },
    );
  }

  sendMail(
    recipients: string,
    subject: string,
    greeting: string,
    body: string,
    attachments: File[],
  ): Observable<OutgoingEmailSummary> {
    const formData = new FormData();
    formData.append('recipients', recipients);
    formData.append('subject', subject);
    formData.append('greeting', greeting);
    formData.append('body', body);
    for (const file of attachments) {
      formData.append('attachments', file);
    }
    return this.http.post<OutgoingEmailSummary>(
      `${this.baseUrl}/admin-mail/send`,
      formData,
    );
  }

  deleteOutboxEntry(id: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(
      `${this.baseUrl}/admin-mail/outbox/${id}`,
    );
  }
}

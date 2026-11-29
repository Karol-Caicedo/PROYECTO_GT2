import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  MessageResponse,
  OutgoingEmailSummary,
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

  listOutbox(): Observable<OutgoingEmailSummary[]> {
    return this.http.get<OutgoingEmailSummary[]>(
      `${this.baseUrl}/admin-mail/outbox`,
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

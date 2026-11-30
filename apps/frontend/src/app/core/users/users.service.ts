import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AuthUser,
  CareerSummary,
  CreateUserRequest,
  CsvImportConfirmResponse,
  CsvImportPreviewResponse,
  PaginatedResponse,
  Role,
  UpdateUserRequest,
  UpdateUserRoleRequest,
  UpdateUserScopesRequest,
  UserStatus,
} from '@up/shared';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class UsersApiService {
  private readonly baseUrl = environment.apiUrl;
  private readonly http = inject(HttpClient);

  listUsers(filters?: {
    role?: Role;
    status?: UserStatus;
    q?: string;
    page?: number;
    pageSize?: number;
  }): Observable<PaginatedResponse<AuthUser>> {
    let params = new HttpParams();
    if (filters?.role) {
      params = params.set('role', filters.role);
    }
    if (filters?.status) {
      params = params.set('status', filters.status);
    }
    if (filters?.q) {
      params = params.set('q', filters.q);
    }
    if (filters?.page) {
      params = params.set('page', String(filters.page));
    }
    if (filters?.pageSize) {
      params = params.set('pageSize', String(filters.pageSize));
    }
    return this.http.get<PaginatedResponse<AuthUser>>(
      `${this.baseUrl}/users`,
      { params },
    );
  }

  listCareers(): Observable<CareerSummary[]> {
    return this.http.get<CareerSummary[]>(`${this.baseUrl}/careers`);
  }

  createUser(payload: CreateUserRequest): Observable<AuthUser> {
    return this.http.post<AuthUser>(`${this.baseUrl}/users`, payload);
  }

  updateUser(id: string, payload: UpdateUserRequest): Observable<AuthUser> {
    return this.http.patch<AuthUser>(`${this.baseUrl}/users/${id}`, payload);
  }

  updateUserStatus(id: string, status: UserStatus): Observable<AuthUser> {
    return this.http.patch<AuthUser>(`${this.baseUrl}/users/${id}/status`, {
      status,
    });
  }

  deleteUser(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/users/${id}`);
  }

  updateUserScopes(id: string, payload: UpdateUserScopesRequest): Observable<AuthUser> {
    return this.http.patch<AuthUser>(`${this.baseUrl}/users/${id}/scopes`, payload);
  }

  updateUserRole(id: string, payload: UpdateUserRoleRequest): Observable<AuthUser> {
    return this.http.patch<AuthUser>(`${this.baseUrl}/users/${id}/role`, payload);
  }

  previewImport(file: File): Observable<CsvImportPreviewResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<CsvImportPreviewResponse>(
      `${this.baseUrl}/users/import/preview`,
      formData,
    );
  }

  confirmImport(file: File): Observable<CsvImportConfirmResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<CsvImportConfirmResponse>(
      `${this.baseUrl}/users/import/confirm`,
      formData,
    );
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AuthUser,
  CareerSummary,
  CreateUserRequest,
  Role,
  UpdateUserRequest,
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
    search?: string;
  }): Observable<AuthUser[]> {
    let params = new HttpParams();
    if (filters?.role) {
      params = params.set('role', filters.role);
    }
    if (filters?.status) {
      params = params.set('status', filters.status);
    }
    if (filters?.search) {
      params = params.set('search', filters.search);
    }
    return this.http.get<AuthUser[]>(`${this.baseUrl}/users`, { params });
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
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  DashboardData,
  Service,
  Ticket,
  TicketPayload,
  TicketStatus,
  User,
  UserRole,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api';

  currentUser(): Observable<{ user: User }> {
    return this.http.get<{ user: User }>(`${this.base}/auth/me`, { withCredentials: true });
  }

  login(email: string, password: string): Observable<{ user: User }> {
    return this.http.post<{ user: User }>(
      `${this.base}/auth/login`,
      { email, password },
      { withCredentials: true },
    );
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.base}/auth/logout`, {}, { withCredentials: true });
  }

  dashboard(): Observable<DashboardData> {
    return this.http.get<DashboardData>(`${this.base}/dashboard`, { withCredentials: true });
  }

  services(search = ''): Observable<Service[]> {
    const params = search ? new HttpParams().set('q', search) : undefined;
    return this.http.get<Service[]>(`${this.base}/services`, { params, withCredentials: true });
  }

  saveService(payload: Partial<Service>, id?: number): Observable<Service> {
    return id
      ? this.http.patch<Service>(`${this.base}/services/${id}`, payload, { withCredentials: true })
      : this.http.post<Service>(`${this.base}/services`, payload, { withCredentials: true });
  }

  deleteService(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/services/${id}`, { withCredentials: true });
  }

  users(search = ''): Observable<User[]> {
    const params = search ? new HttpParams().set('q', search) : undefined;
    return this.http.get<User[]>(`${this.base}/users`, { params, withCredentials: true });
  }

  technicians(): Observable<User[]> {
    return this.http.get<User[]>(`${this.base}/technicians`, { withCredentials: true });
  }

  saveUser(payload: {
    firstName: string;
    lastName: string;
    email?: string;
    password?: string;
    role: UserRole;
    isActive?: boolean;
  }, id?: number): Observable<User> {
    return id
      ? this.http.patch<User>(`${this.base}/users/${id}`, payload, { withCredentials: true })
      : this.http.post<User>(`${this.base}/users`, payload, { withCredentials: true });
  }

  tickets(search = '', status = ''): Observable<Ticket[]> {
    let params = new HttpParams();
    if (search) params = params.set('q', search);
    if (status) params = params.set('status', status);
    return this.http.get<Ticket[]>(`${this.base}/tickets`, { params, withCredentials: true });
  }

  ticket(id: number): Observable<Ticket> {
    return this.http.get<Ticket>(`${this.base}/tickets/${id}`, { withCredentials: true });
  }

  createTicket(payload: TicketPayload): Observable<Ticket> {
    return this.http.post<Ticket>(`${this.base}/tickets`, payload, { withCredentials: true });
  }

  updateTicketStatus(id: number, status: TicketStatus): Observable<Ticket> {
    return this.http.patch<Ticket>(
      `${this.base}/tickets/${id}/status`,
      { status },
      { withCredentials: true },
    );
  }

  assignTicket(id: number, technicianId: number): Observable<Ticket> {
    return this.http.patch<Ticket>(
      `${this.base}/tickets/${id}/assign`,
      { technicianId },
      { withCredentials: true },
    );
  }

  approveChange(id: number): Observable<Ticket> {
    return this.http.patch<Ticket>(`${this.base}/tickets/${id}/approve`, {}, { withCredentials: true });
  }

  updateProblemAnalysis(id: number, rootCause: string, relatedTicketIds: number[]): Observable<unknown> {
    return this.http.patch(
      `${this.base}/tickets/${id}/analysis`,
      { rootCause, relatedTicketIds },
      { withCredentials: true },
    );
  }

  addComment(id: number, body: string, isInternal: boolean): Observable<unknown> {
    return this.http.post(
      `${this.base}/tickets/${id}/comments`,
      { body, isInternal },
      { withCredentials: true },
    );
  }
}

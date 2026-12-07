import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  LeaveRequestCreateRequest,
  LeaveRequestFilters,
  LeaveRequestResponse,
  LeaveRequestStatusRequest,
  LeaveRequestUpdateRequest,
} from '../models/hr.models';
import { apiParams } from './http-params.util';

@Injectable({ providedIn: 'root' })
export class LeaveRequestService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/leave-requests';

  list({ employeeId, status, leaveTypeId }: LeaveRequestFilters = {}): Observable<
    LeaveRequestResponse[]
  > {
    return this.http.get<LeaveRequestResponse[]>(this.url, {
      params: apiParams({ employeeId, status, leaveTypeId }),
    });
  }

  getById(id: number): Observable<LeaveRequestResponse> {
    return this.http.get<LeaveRequestResponse>(`${this.url}/${id}`);
  }

  create(request: LeaveRequestCreateRequest): Observable<LeaveRequestResponse> {
    return this.http.post<LeaveRequestResponse>(this.url, request);
  }

  update(id: number, request: LeaveRequestUpdateRequest): Observable<LeaveRequestResponse> {
    return this.http.put<LeaveRequestResponse>(`${this.url}/${id}`, request);
  }

  updateStatus(id: number, request: LeaveRequestStatusRequest): Observable<LeaveRequestResponse> {
    return this.http.patch<LeaveRequestResponse>(`${this.url}/${id}/status`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}

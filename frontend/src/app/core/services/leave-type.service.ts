import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { LeaveTypeFilters, LeaveTypeRequest, LeaveTypeResponse } from '../models/hr.models';
import { apiParams } from './http-params.util';

@Injectable({ providedIn: 'root' })
export class LeaveTypeService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/leave-types';

  list({ search, active }: LeaveTypeFilters = {}): Observable<LeaveTypeResponse[]> {
    return this.http.get<LeaveTypeResponse[]>(this.url, {
      params: apiParams({ search: search?.trim(), active }),
    });
  }

  getById(id: number): Observable<LeaveTypeResponse> {
    return this.http.get<LeaveTypeResponse>(`${this.url}/${id}`);
  }

  create(request: LeaveTypeRequest): Observable<LeaveTypeResponse> {
    return this.http.post<LeaveTypeResponse>(this.url, request);
  }

  update(id: number, request: LeaveTypeRequest): Observable<LeaveTypeResponse> {
    return this.http.put<LeaveTypeResponse>(`${this.url}/${id}`, request);
  }

  updateStatus(id: number, active: boolean): Observable<LeaveTypeResponse> {
    return this.http.patch<LeaveTypeResponse>(`${this.url}/${id}/status`, null, {
      params: apiParams({ active }),
    });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}

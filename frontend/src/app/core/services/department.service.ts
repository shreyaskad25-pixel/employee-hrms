import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { DepartmentFilters, DepartmentRequest, DepartmentResponse } from '../models/hr.models';
import { apiParams } from './http-params.util';

@Injectable({ providedIn: 'root' })
export class DepartmentService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/departments';

  list({ search, active }: DepartmentFilters = {}): Observable<DepartmentResponse[]> {
    return this.http.get<DepartmentResponse[]>(this.url, {
      params: apiParams({ search: search?.trim(), active }),
    });
  }

  getById(id: number): Observable<DepartmentResponse> {
    return this.http.get<DepartmentResponse>(`${this.url}/${id}`);
  }

  create(request: DepartmentRequest): Observable<DepartmentResponse> {
    return this.http.post<DepartmentResponse>(this.url, request);
  }

  update(id: number, request: DepartmentRequest): Observable<DepartmentResponse> {
    return this.http.put<DepartmentResponse>(`${this.url}/${id}`, request);
  }

  updateStatus(id: number, active: boolean): Observable<DepartmentResponse> {
    return this.http.patch<DepartmentResponse>(`${this.url}/${id}/status`, null, {
      params: apiParams({ active }),
    });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}

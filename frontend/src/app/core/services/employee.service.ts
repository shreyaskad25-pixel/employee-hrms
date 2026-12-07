import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  EmployeeFilters,
  EmployeeRequest,
  EmployeeResponse,
  EmployeeStatus,
  EmployeeSummaryResponse,
} from '../models/hr.models';
import { apiParams } from './http-params.util';

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/employees';

  list({ search, departmentId, status }: EmployeeFilters = {}): Observable<EmployeeResponse[]> {
    return this.http.get<EmployeeResponse[]>(this.url, {
      params: apiParams({ search: search?.trim(), departmentId, status }),
    });
  }

  getById(id: number): Observable<EmployeeResponse> {
    return this.http.get<EmployeeResponse>(`${this.url}/${id}`);
  }

  getSummary(id: number, year: number, month: number): Observable<EmployeeSummaryResponse> {
    return this.http.get<EmployeeSummaryResponse>(`${this.url}/${id}/summary`, {
      params: apiParams({ year, month }),
    });
  }

  create(request: EmployeeRequest): Observable<EmployeeResponse> {
    return this.http.post<EmployeeResponse>(this.url, request);
  }

  update(id: number, request: EmployeeRequest): Observable<EmployeeResponse> {
    return this.http.put<EmployeeResponse>(`${this.url}/${id}`, request);
  }

  updateStatus(id: number, status: EmployeeStatus): Observable<EmployeeResponse> {
    return this.http.patch<EmployeeResponse>(`${this.url}/${id}/status`, null, {
      params: apiParams({ status }),
    });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}

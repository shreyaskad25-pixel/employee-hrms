import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  AttendanceFilters,
  AttendanceRequest,
  AttendanceResponse,
  MonthlyAttendanceResponse,
} from '../models/hr.models';
import { apiParams } from './http-params.util';

@Injectable({ providedIn: 'root' })
export class AttendanceService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/attendance';

  list({ employeeId, date, fromDate, toDate, status }: AttendanceFilters = {}): Observable<
    AttendanceResponse[]
  > {
    return this.http.get<AttendanceResponse[]>(this.url, {
      params: apiParams({ employeeId, date, fromDate, toDate, status }),
    });
  }

  getById(id: number): Observable<AttendanceResponse> {
    return this.http.get<AttendanceResponse>(`${this.url}/${id}`);
  }

  getMonthly(
    employeeId: number,
    year: number,
    month: number,
  ): Observable<MonthlyAttendanceResponse> {
    return this.http.get<MonthlyAttendanceResponse>(`${this.url}/monthly`, {
      params: apiParams({ employeeId, year, month }),
    });
  }

  create(request: AttendanceRequest): Observable<AttendanceResponse> {
    return this.http.post<AttendanceResponse>(this.url, request);
  }

  update(id: number, request: AttendanceRequest): Observable<AttendanceResponse> {
    return this.http.put<AttendanceResponse>(`${this.url}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}

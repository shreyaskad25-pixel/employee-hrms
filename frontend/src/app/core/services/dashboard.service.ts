import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { DashboardSummaryResponse } from '../models/hr.models';
import { apiParams } from './http-params.util';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  getSummary(date?: string): Observable<DashboardSummaryResponse> {
    return this.http.get<DashboardSummaryResponse>('/api/dashboard/summary', {
      params: apiParams({ date }),
      timeout: 10_000,
    });
  }
}

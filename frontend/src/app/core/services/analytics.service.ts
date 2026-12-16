import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { AnalyticsChartKey, AnalyticsOverviewResponse } from '../models/hr.models';
import { apiParams } from './http-params.util';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/analytics';

  getOverview(year?: number, month?: number): Observable<AnalyticsOverviewResponse> {
    return this.http.get<AnalyticsOverviewResponse>(`${this.url}/overview`, {
      params: apiParams({ year, month }),
      timeout: 10_000,
    });
  }

  getChartBlob(
    chartKey: AnalyticsChartKey,
    year: number,
    month: number,
    format: 'png' | 'svg' = 'png',
  ): Observable<Blob> {
    return this.http.get(`${this.url}/charts/${chartKey}`, {
      params: apiParams({ year, month, format }),
      responseType: 'blob',
      timeout: 25_000,
    });
  }

  chartDownloadUrl(
    chartKey: AnalyticsChartKey,
    year: number,
    month: number,
    format: 'png' | 'svg' = 'png',
  ): string {
    return `${this.url}/charts/${chartKey}?year=${year}&month=${month}&format=${format}`;
  }
}

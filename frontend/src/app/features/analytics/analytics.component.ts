import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DomSanitizer, type SafeUrl } from '@angular/platform-browser';
import { Subject, catchError, concatMap, from, map, of, takeUntil } from 'rxjs';
import type { AnalyticsChartKey, AnalyticsOverviewResponse } from '../../core/models/hr.models';
import { parseApiError } from '../../core/services/api-error.util';
import { AnalyticsService } from '../../core/services/analytics.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent, KpiCardComponent, StatusBadgeComponent } from '../../shared';

interface ChartCardMeta {
  key: AnalyticsChartKey;
  title: string;
  subtitle: string;
  alt: string;
}

interface ChartImageState {
  status: 'loading' | 'ready' | 'error';
  url?: SafeUrl;
  error?: string;
}

const CHART_CARDS: readonly ChartCardMeta[] = [
  {
    key: 'department-headcount',
    title: 'Headcount by Department',
    subtitle: 'Active and inactive employee distribution across departments',
    alt: 'Horizontal bar chart showing active and inactive headcount per department',
  },
  {
    key: 'attendance-trend',
    title: 'Daily Attendance Breakdown',
    subtitle: 'Daily marked attendance statuses and total headcount trend',
    alt: 'Stacked bar and line chart showing daily attendance status breakdown for the month',
  },
  {
    key: 'leave-status',
    title: 'Leave Requests by Status',
    subtitle: 'Request counts and total leave days grouped by workflow state',
    alt: 'Horizontal bar chart comparing leave request counts and total days by approval status',
  },
  {
    key: 'leave-utilization',
    title: 'Leave Utilization vs. Quota',
    subtitle: 'Approved and pending days compared with annual per-employee quotas',
    alt: 'Grouped bar chart comparing approved and pending leave days against annual quotas',
  },
];

const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
] as const;

@Component({
  selector: 'app-analytics',
  imports: [DecimalPipe, IconComponent, KpiCardComponent, StatusBadgeComponent],
  templateUrl: './analytics.component.html',
  styleUrl: './analytics.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalyticsComponent {
  private readonly analytics = inject(AnalyticsService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly now = new Date();
  private readonly objectUrls = new Map<AnalyticsChartKey, string>();
  private readonly cancelLoad$ = new Subject<void>();

  protected readonly charts = CHART_CARDS;
  protected readonly months = MONTHS;
  protected readonly years = [
    this.now.getFullYear() - 1,
    this.now.getFullYear(),
    this.now.getFullYear() + 1,
  ];

  protected readonly year = signal(this.now.getFullYear());
  protected readonly month = signal(this.now.getMonth() + 1);
  protected readonly overviewLoading = signal(true);
  protected readonly overviewError = signal<string | null>(null);
  protected readonly overview = signal<AnalyticsOverviewResponse | null>(null);
  protected readonly chartStates = signal<Record<AnalyticsChartKey, ChartImageState>>(
    this.createLoadingMap(),
  );

  protected readonly periodLabel = computed(() => {
    const m = MONTHS.find((entry) => entry.value === this.month())?.label ?? '';
    return `${m} ${this.year()}`;
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cancelLoad$.next();
      this.cancelLoad$.complete();
      this.revokeAllUrls();
    });
    this.loadAll();
  }

  protected onYearChange(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    if (!Number.isNaN(value) && value !== this.year()) {
      this.year.set(value);
      this.loadAll();
    }
  }

  protected onMonthChange(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    if (!Number.isNaN(value) && value !== this.month()) {
      this.month.set(value);
      this.loadAll();
    }
  }

  protected refresh(): void {
    this.loadAll();
  }

  protected reloadChart(key: AnalyticsChartKey): void {
    const y = this.year();
    const m = this.month();
    this.setChartState(key, { status: 'loading' });
    this.analytics.getChartBlob(key, y, m, 'png').subscribe({
      next: (blob) => this.applyChartBlob(key, blob),
      error: (err: unknown) => {
        const msg = parseApiError(err).message;
        this.setChartState(key, { status: 'error', error: msg });
        this.toast.error(msg);
      },
    });
  }

  protected downloadUrl(key: AnalyticsChartKey, format: 'png' | 'svg'): string {
    return this.analytics.chartDownloadUrl(key, this.year(), this.month(), format);
  }

  protected loadAll(): void {
    const y = this.year();
    const m = this.month();
    this.cancelLoad$.next();
    this.overviewLoading.set(true);
    this.overviewError.set(null);
    this.revokeAllUrls();
    this.chartStates.set(this.createLoadingMap());

    this.analytics
      .getOverview(y, m)
      .pipe(takeUntil(this.cancelLoad$))
      .subscribe({
        next: (summary) => {
          this.overview.set(summary);
          this.overviewLoading.set(false);
        },
        error: (err: unknown) => {
          this.overviewError.set(parseApiError(err).message);
          this.overviewLoading.set(false);
        },
      });

    from(CHART_CARDS)
      .pipe(
        takeUntil(this.cancelLoad$),
        concatMap((meta) =>
          this.analytics.getChartBlob(meta.key, y, m, 'png').pipe(
            map((blob) => ({ key: meta.key, blob, error: null as string | null })),
            catchError((err: unknown) =>
              of({ key: meta.key, blob: null as Blob | null, error: parseApiError(err).message }),
            ),
          ),
        ),
      )
      .subscribe((result) => {
        if (result.blob) {
          this.applyChartBlob(result.key, result.blob);
        } else {
          this.setChartState(result.key, {
            status: 'error',
            error: result.error || 'Could not render Matplotlib chart.',
          });
        }
      });
  }

  private applyChartBlob(key: AnalyticsChartKey, blob: Blob): void {
    const previous = this.objectUrls.get(key);
    if (previous) URL.revokeObjectURL(previous);

    const rawUrl = URL.createObjectURL(blob);
    this.objectUrls.set(key, rawUrl);
    this.setChartState(key, {
      status: 'ready',
      url: this.sanitizer.bypassSecurityTrustUrl(rawUrl),
    });
  }

  private setChartState(key: AnalyticsChartKey, state: ChartImageState): void {
    this.chartStates.update((current) => ({ ...current, [key]: state }));
  }

  private revokeAllUrls(): void {
    for (const url of this.objectUrls.values()) {
      URL.revokeObjectURL(url);
    }
    this.objectUrls.clear();
  }

  private createLoadingMap(): Record<AnalyticsChartKey, ChartImageState> {
    return {
      'department-headcount': { status: 'loading' },
      'attendance-trend': { status: 'loading' },
      'leave-status': { status: 'loading' },
      'leave-utilization': { status: 'loading' },
    };
  }
}

import { DatePipe, DecimalPipe, formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, map, of, startWith, switchMap } from 'rxjs';
import type { DashboardSummaryResponse } from '../../core/models/hr.models';
import { parseApiError } from '../../core/services/api-error.util';
import { DashboardService } from '../../core/services/dashboard.service';
import { IconComponent, KpiCardComponent, StatusBadgeComponent } from '../../shared';

type DashboardState =
  | { kind: 'loading' }
  | { kind: 'ready'; summary: DashboardSummaryResponse }
  | { kind: 'error'; message: string };

@Component({
  selector: 'app-dashboard',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    IconComponent,
    KpiCardComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  private readonly dashboard = inject(DashboardService);
  private readonly today = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
  private readonly dateSelection = new BehaviorSubject(this.today);

  protected readonly selectedDate = toSignal(this.dateSelection, { requireSync: true });
  protected readonly isToday = computed(() => this.selectedDate() === this.today);
  protected readonly view = toSignal(
    this.dateSelection.pipe(
      switchMap((date) =>
        this.dashboard.getSummary(date).pipe(
          map((summary): DashboardState => ({ kind: 'ready', summary })),
          catchError((error: unknown) =>
            of<DashboardState>({ kind: 'error', message: parseApiError(error).message }),
          ),
          startWith<DashboardState>({ kind: 'loading' }),
        ),
      ),
    ),
    { requireSync: true },
  );

  protected readonly departmentRows = computed(() => {
    const view = this.view();
    if (view.kind !== 'ready') return [];

    const departments = [...view.summary.departmentHeadcounts].sort(
      (first, second) => second.activeEmployees - first.activeEmployees,
    );
    const largestHeadcount = departments[0]?.activeEmployees || 1;

    return departments.map((department) => ({
      ...department,
      barWidth: (department.activeEmployees / largestHeadcount) * 100,
    }));
  });

  protected selectDate(input: HTMLInputElement): void {
    if (!input.value || !input.validity.valid) {
      input.value = this.selectedDate();
      return;
    }

    if (input.value !== this.selectedDate()) {
      this.dateSelection.next(input.value);
    }
  }

  protected retry(): void {
    this.dateSelection.next(this.selectedDate());
  }
}

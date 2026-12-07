import { DatePipe, DecimalPipe, formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
  type AbstractControl,
  type ValidationErrors,
} from '@angular/forms';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  finalize,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import type {
  EmployeeResponse,
  LeaveRequestCreateRequest,
  LeaveRequestResponse,
  LeaveRequestStatus,
  LeaveTypeResponse,
} from '../../core/models/hr.models';
import { parseApiError } from '../../core/services/api-error.util';
import { EmployeeService } from '../../core/services/employee.service';
import { LeaveRequestService } from '../../core/services/leave-request.service';
import { LeaveTypeService } from '../../core/services/leave-type.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ConfirmDialogComponent,
  ErrorSummaryComponent,
  FieldErrorComponent,
  IconComponent,
  StatusBadgeComponent,
  type SummaryError,
} from '../../shared';

type RequestTab = 'queue' | 'history';
type ReviewAction = 'APPROVE' | 'REJECT' | 'CANCEL';
type ListState =
  | { kind: 'loading' }
  | { kind: 'ready'; requests: LeaveRequestResponse[] }
  | { kind: 'error'; message: string };

interface RequestQuery {
  tab: RequestTab;
  employeeId: number | null;
  status: LeaveRequestStatus | '';
  leaveTypeId: number | null;
}

const requestLabels: Record<string, string> = {
  employeeId: 'Employee',
  leaveTypeId: 'Leave type',
  fromDate: 'From date',
  toDate: 'To date',
  reason: 'Reason',
};

const reviewLabels: Record<string, string> = {
  reviewedBy: 'Reviewer',
  reviewRemarks: 'Review remarks',
};

const reviewStatuses: Record<ReviewAction, LeaveRequestStatus> = {
  APPROVE: 'APPROVED',
  REJECT: 'REJECTED',
  CANCEL: 'CANCELLED',
};

function dateRangeValidator(control: AbstractControl): ValidationErrors | null {
  const fromDate = control.get('fromDate')?.value as string;
  const toDate = control.get('toDate')?.value as string;
  return fromDate && toDate && toDate < fromDate ? { dateRange: true } : null;
}

function inclusiveDays(fromDate: string, toDate: string): number {
  if (!fromDate || !toDate || toDate < fromDate) return 0;
  const [fromYear, fromMonth, fromDay] = fromDate.split('-').map(Number);
  const [toYear, toMonth, toDay] = toDate.split('-').map(Number);
  return Math.round(
    (Date.UTC(toYear, toMonth - 1, toDay) - Date.UTC(fromYear, fromMonth - 1, fromDay)) /
      86_400_000,
  ) + 1;
}

function controlMessage(control: AbstractControl, label: string): string {
  if (control.hasError('required')) return `${label} is required.`;
  if (control.hasError('maxlength')) {
    return `${label} must contain at most ${control.getError('maxlength').requiredLength} characters.`;
  }
  if (control.hasError('minlength')) {
    return `${label} must contain at least ${control.getError('minlength').requiredLength} characters.`;
  }
  if (control.hasError('min')) return `Select a valid ${label.toLowerCase()}.`;
  return `Enter a valid ${label.toLowerCase()}.`;
}

function summaryFor(form: AbstractControl, labels: Record<string, string>, prefix: string): SummaryError[] {
  return Object.entries(labels).flatMap(([field, label]) => {
    const control = form.get(field);
    return control?.invalid
      ? [{ id: `${prefix}-${field}`, message: controlMessage(control, label) }]
      : [];
  });
}

@Component({
  selector: 'app-leave-requests',
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    IconComponent,
    StatusBadgeComponent,
    ConfirmDialogComponent,
    FieldErrorComponent,
    ErrorSummaryComponent,
  ],
  templateUrl: './leave-requests.component.html',
  styleUrl: './leave-requests.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaveRequestsComponent {
  private readonly leaveRequestService = inject(LeaveRequestService);
  private readonly employeeService = inject(EmployeeService);
  private readonly leaveTypeService = inject(LeaveTypeService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly query$ = new BehaviorSubject<RequestQuery>({
    tab: 'queue',
    employeeId: null,
    status: '',
    leaveTypeId: null,
  });
  private readonly refresh$ = new BehaviorSubject<void>(undefined);

  protected readonly query = toSignal(this.query$, { requireSync: true });
  protected readonly activeTab = computed(() => this.query().tab);
  protected readonly requestsState = toSignal(
    combineLatest([this.query$, this.refresh$]).pipe(
      switchMap(([query]) =>
        this.leaveRequestService
          .list({
            employeeId: query.employeeId ?? undefined,
            status: (query.tab === 'queue' ? 'PENDING' : query.status) || undefined,
            leaveTypeId: query.leaveTypeId ?? undefined,
          })
          .pipe(
            map((requests): ListState => ({ kind: 'ready', requests })),
            catchError((error: unknown) =>
              of<ListState>({ kind: 'error', message: parseApiError(error).message }),
            ),
            startWith<ListState>({ kind: 'loading' }),
          ),
      ),
    ),
    { initialValue: { kind: 'loading' } as ListState },
  );
  protected readonly requestCount = computed(() => {
    const state = this.requestsState();
    return state.kind === 'ready' ? state.requests.length : 0;
  });
  protected readonly employees = toSignal(
    this.employeeService.list().pipe(
      catchError((error: unknown) => {
        this.toast.error(parseApiError(error).message);
        return of([]);
      }),
    ),
    { initialValue: [] },
  );
  protected readonly leaveTypes = toSignal(
    this.leaveTypeService.list().pipe(
      catchError((error: unknown) => {
        this.toast.error(parseApiError(error).message);
        return of([]);
      }),
    ),
    { initialValue: [] },
  );

  protected readonly requestForm = this.fb.group(
    {
      employeeId: this.fb.control(0, [Validators.required, Validators.min(1)]),
      leaveTypeId: this.fb.control(0, [Validators.required, Validators.min(1)]),
      fromDate: this.fb.control('', [Validators.required, Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)]),
      toDate: this.fb.control('', [Validators.required, Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)]),
      reason: this.fb.control('', [Validators.required, Validators.maxLength(500)]),
    },
    { validators: dateRangeValidator },
  );
  protected readonly totalDaysPreview = toSignal(
    this.requestForm.valueChanges.pipe(
      startWith(this.requestForm.getRawValue()),
      map((value) => inclusiveDays(value.fromDate ?? '', value.toDate ?? '')),
    ),
    { requireSync: true },
  );
  protected readonly formOpen = signal(false);
  protected readonly formBusy = signal(false);
  protected readonly editingRequest = signal<LeaveRequestResponse | null>(null);
  protected readonly formErrors = signal<SummaryError[]>([]);
  protected readonly serverErrors = signal<Record<string, string>>({});
  protected readonly formTitle = computed(() =>
    this.editingRequest() ? 'Edit leave request' : 'New leave request',
  );
  protected readonly employeeOptions = computed(() => {
    const selectedId = this.editingRequest()?.employeeId;
    return this.employees().filter(
      (employee) => employee.status === 'ACTIVE' || employee.employeeId === selectedId,
    );
  });
  protected readonly leaveTypeOptions = computed(() => {
    const selectedId = this.editingRequest()?.leaveTypeId;
    return this.leaveTypes().filter((type) => type.active || type.leaveTypeId === selectedId);
  });

  protected readonly reviewForm = this.fb.group({
    reviewedBy: this.fb.control('HR Manager', [Validators.required, Validators.maxLength(100)]),
    reviewRemarks: this.fb.control('', [Validators.maxLength(500)]),
  });
  protected readonly reviewRequest = signal<LeaveRequestResponse | null>(null);
  protected readonly reviewAction = signal<ReviewAction | null>(null);
  protected readonly reviewBusy = signal(false);
  protected readonly reviewErrors = signal<SummaryError[]>([]);
  protected readonly reviewServerErrors = signal<Record<string, string>>({});
  protected readonly reviewTitle = computed(() => {
    switch (this.reviewAction()) {
      case 'APPROVE': return 'Approve leave request';
      case 'REJECT': return 'Reject leave request';
      case 'CANCEL': return 'Cancel leave request';
      default: return 'Review leave request';
    }
  });
  protected readonly reviewConfirmLabel = computed(() => {
    switch (this.reviewAction()) {
      case 'APPROVE': return 'Approve request';
      case 'REJECT': return 'Reject request';
      case 'CANCEL': return 'Cancel request';
      default: return 'Save review';
    }
  });

  protected readonly deleteTarget = signal<LeaveRequestResponse | null>(null);
  protected readonly deleteBusy = signal(false);

  protected setTab(tab: RequestTab): void {
    if (this.query().tab !== tab) this.updateQuery({ tab });
  }

  protected setEmployeeFilter(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    this.updateQuery({ employeeId: value > 0 ? value : null });
  }

  protected setStatusFilter(event: Event): void {
    this.updateQuery({ status: (event.target as HTMLSelectElement).value as LeaveRequestStatus | '' });
  }

  protected setLeaveTypeFilter(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    this.updateQuery({ leaveTypeId: value > 0 ? value : null });
  }

  protected clearFilters(): void {
    this.updateQuery({ employeeId: null, status: '', leaveTypeId: null });
  }

  protected retry(): void {
    this.refresh$.next();
  }

  protected openCreate(): void {
    const today = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
    this.editingRequest.set(null);
    this.requestForm.enable();
    this.requestForm.reset({
      employeeId: 0,
      leaveTypeId: 0,
      fromDate: today,
      toDate: today,
      reason: '',
    });
    this.formErrors.set([]);
    this.serverErrors.set({});
    this.formOpen.set(true);
  }

  protected openEdit(request: LeaveRequestResponse): void {
    if (request.status !== 'PENDING') return;
    this.editingRequest.set(request);
    this.requestForm.enable();
    this.requestForm.reset({
      employeeId: request.employeeId,
      leaveTypeId: request.leaveTypeId,
      fromDate: request.fromDate,
      toDate: request.toDate,
      reason: request.reason,
    });
    this.requestForm.controls.employeeId.disable();
    this.formErrors.set([]);
    this.serverErrors.set({});
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    if (!this.formBusy()) this.formOpen.set(false);
  }

  protected serverError(field: string): string | null {
    return this.serverErrors()[field] ?? null;
  }

  protected dateRangeInvalid(): boolean {
    const control = this.requestForm.controls.toDate;
    return this.requestForm.hasError('dateRange') && (control.touched || control.dirty);
  }

  protected submitRequest(): void {
    if (this.requestForm.invalid) {
      this.requestForm.markAllAsTouched();
      const errors = summaryFor(this.requestForm, requestLabels, 'leave');
      if (this.requestForm.hasError('dateRange')) {
        errors.push({ id: 'leave-toDate', message: 'To date must be on or after the from date.' });
      }
      this.formErrors.set(errors);
      return;
    }

    const value = this.requestForm.getRawValue();
    const base = {
      leaveTypeId: value.leaveTypeId,
      fromDate: value.fromDate,
      toDate: value.toDate,
      reason: value.reason.trim(),
    };
    const editing = this.editingRequest();
    const createRequest: LeaveRequestCreateRequest = { ...base, employeeId: value.employeeId };
    const request$ = editing
      ? this.leaveRequestService.update(editing.leaveRequestId, base)
      : this.leaveRequestService.create(createRequest);
    this.formBusy.set(true);
    this.formErrors.set([]);
    this.serverErrors.set({});

    request$.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.formBusy.set(false)),
    ).subscribe({
      next: () => {
        this.toast.success(editing ? 'Leave request updated.' : 'Leave request created.');
        this.formOpen.set(false);
        if (!editing && this.query().tab !== 'queue') {
          this.updateQuery({ tab: 'queue' });
        } else {
          this.refresh$.next();
        }
      },
      error: (error: unknown) => {
        const parsed = parseApiError(error);
        this.serverErrors.set(parsed.fieldErrors);
        this.formErrors.set([
          { message: parsed.message },
          ...Object.entries(parsed.fieldErrors).map(([field, message]) => ({
            id: `leave-${field}`,
            message,
          })),
        ]);
        this.requestForm.markAllAsTouched();
        this.toast.error(parsed.message);
      },
    });
  }

  protected openReview(request: LeaveRequestResponse, action: ReviewAction): void {
    const allowed =
      action === 'CANCEL'
        ? request.status === 'PENDING' || request.status === 'APPROVED'
        : request.status === 'PENDING';
    if (!allowed) return;
    this.reviewRequest.set(request);
    this.reviewAction.set(action);
    this.reviewErrors.set([]);
    this.reviewServerErrors.set({});
    this.reviewForm.reset({
      reviewedBy: 'HR Manager',
      reviewRemarks: request.reviewRemarks ?? '',
    });
  }

  protected closeReview(): void {
    if (this.reviewBusy()) return;
    this.reviewRequest.set(null);
    this.reviewAction.set(null);
  }

  protected reviewServerError(field: string): string | null {
    return this.reviewServerErrors()[field] ?? null;
  }

  protected submitReview(): void {
    const request = this.reviewRequest();
    const action = this.reviewAction();
    if (!request || !action) return;
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      this.reviewErrors.set(summaryFor(this.reviewForm, reviewLabels, 'review'));
      return;
    }

    const value = this.reviewForm.getRawValue();
    this.reviewBusy.set(true);
    this.reviewErrors.set([]);
    this.reviewServerErrors.set({});
    this.leaveRequestService
      .updateStatus(request.leaveRequestId, {
        status: reviewStatuses[action],
        reviewedBy: value.reviewedBy.trim(),
        reviewRemarks: value.reviewRemarks.trim() || null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.reviewBusy.set(false)),
      )
      .subscribe({
        next: () => {
          this.toast.success(`Leave request ${reviewStatuses[action].toLowerCase()}.`);
          this.reviewRequest.set(null);
          this.reviewAction.set(null);
          this.refresh$.next();
        },
        error: (error: unknown) => {
          const parsed = parseApiError(error);
          this.reviewServerErrors.set(parsed.fieldErrors);
          this.reviewErrors.set([
            { message: parsed.message },
            ...Object.entries(parsed.fieldErrors).map(([field, message]) => ({
              id: `review-${field}`,
              message,
            })),
          ]);
          this.reviewForm.markAllAsTouched();
          this.toast.error(parsed.message);
        },
      });
  }

  protected askDelete(request: LeaveRequestResponse): void {
    if (request.status === 'PENDING' || request.status === 'CANCELLED') {
      this.deleteTarget.set(request);
    }
  }

  protected closeDelete(): void {
    if (!this.deleteBusy()) this.deleteTarget.set(null);
  }

  protected confirmDelete(): void {
    const request = this.deleteTarget();
    if (!request) return;
    this.deleteBusy.set(true);
    this.leaveRequestService.delete(request.leaveRequestId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.deleteBusy.set(false)),
    ).subscribe({
      next: () => {
        this.toast.success('Leave request deleted.');
        this.deleteTarget.set(null);
        this.refresh$.next();
      },
      error: (error: unknown) => {
        this.toast.error(parseApiError(error).message);
        this.deleteTarget.set(null);
      },
    });
  }

  private updateQuery(patch: Partial<RequestQuery>): void {
    this.query$.next({ ...this.query$.value, ...patch });
  }
}
import { DOCUMENT, DatePipe, formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
  type AbstractControl,
  type ValidationErrors,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import type {
  AttendanceFilters,
  AttendanceRequest,
  AttendanceResponse,
  AttendanceStatus,
  EmployeeResponse,
  EmployeeSummaryResponse,
  MonthlyAttendanceResponse,
} from '../../core/models/hr.models';
import { parseApiError } from '../../core/services/api-error.util';
import { AttendanceService } from '../../core/services/attendance.service';
import { EmployeeService } from '../../core/services/employee.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ConfirmDialogComponent,
  ErrorSummaryComponent,
  FieldErrorComponent,
  IconComponent,
  KpiCardComponent,
  StatusBadgeComponent,
  type SummaryError,
} from '../../shared';

type Tab = 'daily' | 'monthly';

type ListState =
  | { kind: 'loading' }
  | { kind: 'ready'; records: AttendanceResponse[] }
  | { kind: 'error'; message: string };

type MonthlyState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; monthly: MonthlyAttendanceResponse; summary: EmployeeSummaryResponse }
  | { kind: 'error'; message: string };

interface ReadyMonthly {
  monthly: MonthlyAttendanceResponse;
  summary: EmployeeSummaryResponse;
}

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const attendanceStatuses: readonly AttendanceStatus[] = [
  'PRESENT',
  'ABSENT',
  'HALF_DAY',
  'ON_LEAVE',
  'LATE',
];

function timeToMinutes(value: string): number | null {
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function timeRangeValidator(control: AbstractControl): ValidationErrors | null {
  const checkIn = String(control.get('checkIn')?.value ?? '').trim();
  const checkOut = String(control.get('checkOut')?.value ?? '').trim();
  if (!checkIn || !checkOut) return null;

  const start = timeToMinutes(checkIn);
  const end = timeToMinutes(checkOut);
  if (start === null || end === null) return null;
  return end < start ? { timeRange: true } : null;
}

@Component({
  selector: 'app-attendance',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    IconComponent,
    KpiCardComponent,
    StatusBadgeComponent,
    ConfirmDialogComponent,
    FieldErrorComponent,
    ErrorSummaryComponent,
  ],
  templateUrl: './attendance.component.html',
  styleUrl: './attendance.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceComponent {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly attendanceService = inject(AttendanceService);
  private readonly employeeService = inject(EmployeeService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);

  private readonly today = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
  private readonly initialDate = this.readInitialDate();
  private listRequestId = 0;
  private monthlyRequestId = 0;

  protected readonly tab = signal<Tab>('daily');
  protected readonly employees = signal<EmployeeResponse[]>([]);
  protected readonly employeesError = signal<string | null>(null);
  protected readonly listState = signal<ListState>({ kind: 'loading' });
  protected readonly monthlyState = signal<MonthlyState>({ kind: 'idle' });
  protected readonly editingId = signal<number | null>(null);
  protected readonly formErrors = signal<SummaryError[]>([]);
  protected readonly serverErrors = signal<Record<string, string>>({});
  protected readonly saving = signal(false);
  protected readonly deleteTarget = signal<AttendanceResponse | null>(null);
  protected readonly deleteBusy = signal(false);

  protected readonly monthNames = monthNames;
  protected readonly years = [2024, 2025, 2026, 2027, 2028, 2029, 2030] as const;
  protected readonly statusOptions = attendanceStatuses.map((status) => ({
    value: status,
    label: status
      .toLowerCase()
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase()),
  }));

  protected readonly filterForm = this.fb.nonNullable.group({
    date: this.initialDate,
    employeeId: '',
    status: '',
  });

  protected readonly monthlyForm = this.fb.nonNullable.group({
    employeeId: '',
    month: String(this.clamp(new Date().getMonth() + 1, 1, 12)),
    year: String(this.clamp(new Date().getFullYear(), 2024, 2030)),
  });

  protected readonly form = this.fb.nonNullable.group(
    {
      employeeId: ['', [Validators.required]],
      attendanceDate: [this.initialDate, [Validators.required]],
      checkIn: [''],
      checkOut: [''],
      attendanceStatus: ['PRESENT' as AttendanceStatus, [Validators.required]],
      remarks: ['', [Validators.maxLength(255)]],
    },
    { validators: [timeRangeValidator] },
  );

  protected readonly isEditing = computed(() => this.editingId() !== null);
  protected readonly listReady = computed(() => {
    const state = this.listState();
    return state.kind === 'ready' ? state : null;
  });
  protected readonly listError = computed(() => {
    const state = this.listState();
    return state.kind === 'error' ? state.message : null;
  });
  protected readonly monthlyReady = computed<ReadyMonthly | null>(() => {
    const state = this.monthlyState();
    return state.kind === 'ready' ? { monthly: state.monthly, summary: state.summary } : null;
  });
  protected readonly monthlyError = computed(() => {
    const state = this.monthlyState();
    return state.kind === 'error' ? state.message : null;
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.formErrors().length) this.formErrors.set([]);
      if (Object.keys(this.serverErrors()).length) this.serverErrors.set({});
    });

    this.loadEmployees();
    this.loadList();
  }

  protected setTab(tab: Tab): void {
    this.tab.set(tab);
    if (tab !== 'monthly') return;

    const dailyEmployee = this.filterForm.controls.employeeId.value;
    if (!this.monthlyForm.controls.employeeId.value && dailyEmployee) {
      this.monthlyForm.controls.employeeId.setValue(dailyEmployee);
    }
    if (!this.monthlyForm.controls.employeeId.value) {
      const first = this.employees()[0];
      if (first) this.monthlyForm.controls.employeeId.setValue(String(first.employeeId));
    }
    if (this.monthlyState().kind === 'idle') this.loadMonthly();
  }

  protected loadEmployees(): void {
    this.employeeService
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (employees) => {
          const sorted = [...employees].sort((first, second) =>
            this.employeeLabel(first).localeCompare(this.employeeLabel(second)),
          );
          this.employees.set(sorted);
          this.employeesError.set(null);

          if (!this.monthlyForm.controls.employeeId.value) {
            const preferred = sorted.find((employee) => employee.status === 'ACTIVE') ?? sorted[0];
            if (preferred) {
              this.monthlyForm.controls.employeeId.setValue(String(preferred.employeeId));
            }
          }
          if (this.tab() === 'monthly' && this.monthlyState().kind === 'idle') {
            this.loadMonthly();
          }
        },
        error: (error: unknown) => this.employeesError.set(parseApiError(error).message),
      });
  }

  protected loadList(): void {
    const value = this.filterForm.getRawValue();
    const filters: AttendanceFilters = {
      date: value.date || undefined,
      employeeId: value.employeeId ? Number(value.employeeId) : undefined,
      status: value.status ? (value.status as AttendanceStatus) : undefined,
    };
    const requestId = ++this.listRequestId;

    this.listState.set({ kind: 'loading' });
    this.attendanceService
      .list(filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (records) => {
          if (requestId === this.listRequestId) this.listState.set({ kind: 'ready', records });
        },
        error: (error: unknown) => {
          if (requestId !== this.listRequestId) return;
          const message = parseApiError(error).message;
          this.listState.set({ kind: 'error', message });
          this.toast.error(message);
        },
      });
  }

  protected clearDateFilter(): void {
    this.filterForm.controls.date.setValue('');
    this.loadList();
  }

  protected resetFilters(): void {
    this.filterForm.reset({ date: this.today, employeeId: '', status: '' });
    this.loadList();
  }

  protected loadMonthly(): void {
    const value = this.monthlyForm.getRawValue();
    const employeeId = Number(value.employeeId);
    const year = Number(value.year);
    const month = Number(value.month);
    if (!Number.isInteger(employeeId) || employeeId <= 0) {
      this.monthlyState.set({ kind: 'idle' });
      return;
    }

    const requestId = ++this.monthlyRequestId;
    this.monthlyState.set({ kind: 'loading' });
    forkJoin({
      monthly: this.attendanceService.getMonthly(employeeId, year, month),
      summary: this.employeeService.getSummary(employeeId, year, month),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ monthly, summary }) => {
          if (requestId === this.monthlyRequestId) {
            this.monthlyState.set({ kind: 'ready', monthly, summary });
          }
        },
        error: (error: unknown) => {
          if (requestId !== this.monthlyRequestId) return;
          const message = parseApiError(error).message;
          this.monthlyState.set({ kind: 'error', message });
          this.toast.error(message);
        },
      });
  }

  protected startEdit(record: AttendanceResponse): void {
    this.editingId.set(record.attendanceId);
    this.formErrors.set([]);
    this.serverErrors.set({});
    this.form.reset({
      employeeId: String(record.employeeId),
      attendanceDate: record.attendanceDate,
      checkIn: this.toInputTime(record.checkIn),
      checkOut: this.toInputTime(record.checkOut),
      attendanceStatus: record.attendanceStatus,
      remarks: record.remarks ?? '',
    });
    this.document
      .getElementById('attendance-form')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected cancelEdit(): void {
    this.resetForm();
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formErrors.set(this.validationErrors());
      return;
    }

    const value = this.form.getRawValue();
    const request: AttendanceRequest = {
      employeeId: Number(value.employeeId),
      attendanceDate: value.attendanceDate,
      checkIn: this.toApiTime(value.checkIn),
      checkOut: this.toApiTime(value.checkOut),
      attendanceStatus: value.attendanceStatus,
      remarks: value.remarks.trim() || null,
    };
    const editingId = this.editingId();
    const request$ =
      editingId === null
        ? this.attendanceService.create(request)
        : this.attendanceService.update(editingId, request);

    this.saving.set(true);
    this.formErrors.set([]);
    this.serverErrors.set({});
    request$
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (record) => {
          const employee = this.employees().find(
            (candidate) => candidate.employeeId === request.employeeId,
          );
          const name = employee ? this.fullName(employee) : record.employeeName;
          this.toast.success(
            editingId === null
              ? `Attendance recorded for ${name}.`
              : `Attendance updated for ${name}.`,
          );
          this.resetForm();
          this.loadList();
          this.refreshMonthlyIfVisible(request.employeeId);
        },
        error: (error: unknown) => this.handleFormError(error),
      });
  }

  protected askDelete(record: AttendanceResponse): void {
    this.deleteTarget.set(record);
  }

  protected cancelDelete(): void {
    if (!this.deleteBusy()) this.deleteTarget.set(null);
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) return;

    this.deleteBusy.set(true);
    this.attendanceService
      .delete(target.attendanceId)
      .pipe(
        finalize(() => this.deleteBusy.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.toast.success(`Attendance removed for ${target.employeeName}.`);
          this.deleteTarget.set(null);
          if (this.editingId() === target.attendanceId) this.resetForm();
          this.loadList();
          this.refreshMonthlyIfVisible(target.employeeId);
        },
        error: (error: unknown) => {
          this.toast.error(parseApiError(error).message);
        },
      });
  }

  protected timeRangeInvalid(): boolean {
    const checkOut = this.form.controls.checkOut;
    return (
      this.form.hasError('timeRange') &&
      (checkOut.touched || checkOut.dirty || this.form.controls.checkIn.touched)
    );
  }

  protected employeeLabel(employee: EmployeeResponse): string {
    return `${employee.employeeCode} · ${employee.firstName} ${employee.lastName}`;
  }

  protected fullName(employee: EmployeeResponse): string {
    return `${employee.firstName} ${employee.lastName}`;
  }

  protected displayTime(value: string | null): string {
    return value ? value.slice(0, 5) : '—';
  }

  protected trackById(_index: number, record: AttendanceResponse): number {
    return record.attendanceId;
  }

  private resetForm(): void {
    const fallbackDate = this.filterForm.controls.date.value || this.today;
    this.editingId.set(null);
    this.formErrors.set([]);
    this.serverErrors.set({});
    this.form.reset({
      employeeId: '',
      attendanceDate: fallbackDate,
      checkIn: '',
      checkOut: '',
      attendanceStatus: 'PRESENT',
      remarks: '',
    });
  }

  private refreshMonthlyIfVisible(employeeId: number): void {
    const state = this.monthlyState();
    if (state.kind === 'ready' && state.monthly.employeeId === employeeId) {
      this.loadMonthly();
    }
  }

  private validationErrors(): SummaryError[] {
    const errors: SummaryError[] = [];
    if (this.form.controls.employeeId.hasError('required')) {
      errors.push({ id: 'attendance-employee', message: 'Select an employee.' });
    }
    if (this.form.controls.attendanceDate.hasError('required')) {
      errors.push({ id: 'attendance-date', message: 'Choose an attendance date.' });
    }
    if (this.form.controls.attendanceStatus.hasError('required')) {
      errors.push({ id: 'attendance-status', message: 'Choose an attendance status.' });
    }
    if (this.form.controls.remarks.hasError('maxlength')) {
      errors.push({
        id: 'attendance-remarks',
        message: 'Remarks must be 255 characters or fewer.',
      });
    }
    if (this.form.hasError('timeRange')) {
      errors.push({
        id: 'attendance-check-out',
        message: 'Check-out must be at or after check-in.',
      });
    }
    return errors;
  }

  private handleFormError(error: unknown): void {
    const parsed = parseApiError(error);
    const errors: SummaryError[] = [{ message: parsed.message }];
    for (const [field, message] of Object.entries(parsed.fieldErrors)) {
      const id = this.fieldId(field);
      errors.push(id ? { id, message } : { message });
    }
    this.formErrors.set(errors);
    this.serverErrors.set(parsed.fieldErrors);
    this.toast.error(parsed.message);
  }

  private fieldId(field: string): string {
    switch (field) {
      case 'employeeId':
        return 'attendance-employee';
      case 'attendanceDate':
        return 'attendance-date';
      case 'checkIn':
        return 'attendance-check-in';
      case 'checkOut':
        return 'attendance-check-out';
      case 'attendanceStatus':
        return 'attendance-status';
      case 'remarks':
        return 'attendance-remarks';
      default:
        return '';
    }
  }

  private toInputTime(value: string | null): string {
    return value ? value.slice(0, 5) : '';
  }

  private toApiTime(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return null;
    return /^\d{2}:\d{2}$/.test(trimmed) ? `${trimmed}:00` : trimmed;
  }

  private readInitialDate(): string {
    const queryDate = this.route.snapshot.queryParamMap.get('date');
    return queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate) ? queryDate : this.today;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
  }
}

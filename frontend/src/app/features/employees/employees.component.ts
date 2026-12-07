import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
  type AbstractControl,
} from '@angular/forms';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  debounceTime,
  finalize,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import type {
  EmployeeRequest,
  EmployeeResponse,
  EmployeeStatus,
  EmployeeSummaryResponse,
  LeaveBalance,
} from '../../core/models/hr.models';
import { parseApiError } from '../../core/services/api-error.util';
import { DepartmentService } from '../../core/services/department.service';
import { EmployeeService } from '../../core/services/employee.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ConfirmDialogComponent,
  ErrorSummaryComponent,
  FieldErrorComponent,
  IconComponent,
  StatusBadgeComponent,
  type SummaryError,
} from '../../shared';

type ListState =
  | { kind: 'loading' }
  | { kind: 'ready'; employees: EmployeeResponse[] }
  | { kind: 'error'; message: string };

type DetailState =
  | { kind: 'loading' }
  | { kind: 'ready'; summary: EmployeeSummaryResponse }
  | { kind: 'error'; message: string };

const employeeLabels: Record<string, string> = {
  employeeCode: 'Employee code',
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  phone: 'Phone',
  designation: 'Designation',
  joiningDate: 'Joining date',
  departmentId: 'Department',
};

function controlMessage(control: AbstractControl, label: string): string {
  if (control.hasError('required')) return `${label} is required.`;
  if (control.hasError('email')) return 'Enter a valid email address.';
  if (control.hasError('maxlength')) {
    return `${label} must contain at most ${control.getError('maxlength').requiredLength} characters.`;
  }
  if (control.hasError('minlength')) {
    return `${label} must contain at least ${control.getError('minlength').requiredLength} characters.`;
  }
  if (control.hasError('pattern')) return `${label} contains unsupported characters.`;
  if (control.hasError('min')) return `Select a valid ${label.toLowerCase()}.`;
  return `Enter a valid ${label.toLowerCase()}.`;
}

function formSummary(form: AbstractControl): SummaryError[] {
  return Object.entries(employeeLabels).flatMap(([field, label]) => {
    const control = form.get(field);
    return control?.invalid
      ? [{ id: `employee-${field}`, message: controlMessage(control, label) }]
      : [];
  });
}

@Component({
  selector: 'app-employees',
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
  templateUrl: './employees.component.html',
  styleUrl: './employees.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeesComponent {
  private readonly employeeService = inject(EmployeeService);
  private readonly departmentService = inject(DepartmentService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly employeeRefresh = new BehaviorSubject<void>(undefined);
  private readonly searchChanges = new BehaviorSubject('');
  private readonly departmentChanges = new BehaviorSubject<number | null>(null);
  private readonly statusChanges = new BehaviorSubject<EmployeeStatus | ''>('');
  private detailRequestId = 0;

  protected readonly searchTerm = signal('');
  protected readonly departmentId = signal<number | null>(null);
  protected readonly statusFilter = signal<EmployeeStatus | ''>('');
  protected readonly employeesState = toSignal(
    combineLatest([
      this.searchChanges.pipe(debounceTime(220)),
      this.departmentChanges,
      this.statusChanges,
      this.employeeRefresh,
    ]).pipe(
      switchMap(([search, departmentId, status]) =>
        this.employeeService
          .list({
            search,
            departmentId: departmentId ?? undefined,
            status: status || undefined,
          })
          .pipe(
            map((employees): ListState => ({ kind: 'ready', employees })),
            catchError((error: unknown) =>
              of<ListState>({ kind: 'error', message: parseApiError(error).message }),
            ),
            startWith<ListState>({ kind: 'loading' }),
          ),
      ),
    ),
    { initialValue: { kind: 'loading' } as ListState },
  );
  protected readonly departments = toSignal(
    this.departmentService.list().pipe(
      catchError((error: unknown) => {
        this.toast.error(parseApiError(error).message);
        return of([]);
      }),
    ),
    { initialValue: [] },
  );
  protected readonly employeeCount = computed(() => {
    const state = this.employeesState();
    return state.kind === 'ready' ? state.employees.length : 0;
  });

  protected readonly employeeForm = this.fb.group({
    employeeCode: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(20),
      Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
    ]),
    firstName: this.fb.control('', [Validators.required, Validators.maxLength(60)]),
    lastName: this.fb.control('', [Validators.required, Validators.maxLength(60)]),
    email: this.fb.control('', [
      Validators.required,
      Validators.email,
      Validators.maxLength(120),
    ]),
    phone: this.fb.control('', [
      Validators.maxLength(25),
      Validators.pattern(/^[0-9+()\-\s]*$/),
    ]),
    designation: this.fb.control('', [Validators.required, Validators.maxLength(100)]),
    joiningDate: this.fb.control('', [Validators.required, Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)]),
    departmentId: this.fb.control(0, [Validators.required, Validators.min(1)]),
    status: this.fb.control<EmployeeStatus>('ACTIVE', [Validators.required]),
  });

  protected readonly formOpen = signal(false);
  protected readonly formBusy = signal(false);
  protected readonly editingEmployee = signal<EmployeeResponse | null>(null);
  protected readonly formErrors = signal<SummaryError[]>([]);
  protected readonly serverErrors = signal<Record<string, string>>({});
  protected readonly formTitle = computed(() =>
    this.editingEmployee() ? 'Edit employee' : 'New employee',
  );

  protected readonly detailEmployee = signal<EmployeeResponse | null>(null);
  protected readonly detailState = signal<DetailState>({ kind: 'loading' });
  protected readonly summaryYear = signal(new Date().getFullYear());
  protected readonly summaryMonth = signal(new Date().getMonth() + 1);
  protected readonly monthLabel = computed(() =>
    new Date(this.summaryYear(), this.summaryMonth() - 1, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    }),
  );

  protected readonly statusBusyId = signal<number | null>(null);
  protected readonly deleteTarget = signal<EmployeeResponse | null>(null);
  protected readonly deleteBusy = signal(false);
  protected readonly deleteConflict = signal<string | null>(null);
  protected readonly conflictEmployee = signal<EmployeeResponse | null>(null);

  protected setSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchTerm.set(value);
    this.searchChanges.next(value);
  }

  protected setDepartment(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    const departmentId = value > 0 ? value : null;
    this.departmentId.set(departmentId);
    this.departmentChanges.next(departmentId);
  }

  protected setStatus(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as EmployeeStatus | '';
    this.statusFilter.set(value);
    this.statusChanges.next(value);
  }

  protected clearFilters(): void {
    this.searchTerm.set('');
    this.departmentId.set(null);
    this.statusFilter.set('');
    this.searchChanges.next('');
    this.departmentChanges.next(null);
    this.statusChanges.next('');
  }

  protected retry(): void {
    this.employeeRefresh.next();
  }

  protected openCreate(): void {
    this.editingEmployee.set(null);
    this.employeeForm.reset({
      employeeCode: '',
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      designation: '',
      joiningDate: '',
      departmentId: 0,
      status: 'ACTIVE',
    });
    this.formErrors.set([]);
    this.serverErrors.set({});
    this.formOpen.set(true);
  }

  protected openEdit(employee: EmployeeResponse): void {
    this.editingEmployee.set(employee);
    this.employeeForm.reset({
      employeeCode: employee.employeeCode,
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      phone: employee.phone ?? '',
      designation: employee.designation,
      joiningDate: employee.joiningDate,
      departmentId: employee.departmentId,
      status: employee.status,
    });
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

  protected submitEmployee(): void {
    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      this.formErrors.set(formSummary(this.employeeForm));
      return;
    }

    const value = this.employeeForm.getRawValue();
    const request: EmployeeRequest = {
      employeeCode: value.employeeCode.trim(),
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      email: value.email.trim(),
      phone: value.phone.trim() || null,
      designation: value.designation.trim(),
      joiningDate: value.joiningDate,
      departmentId: value.departmentId,
      status: value.status,
    };
    const editing = this.editingEmployee();
    this.formBusy.set(true);
    this.formErrors.set([]);
    this.serverErrors.set({});
    const request$ = editing
      ? this.employeeService.update(editing.employeeId, request)
      : this.employeeService.create(request);

    request$.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.formBusy.set(false)),
    ).subscribe({
      next: (employee) => {
        this.toast.success(editing ? 'Employee updated.' : 'Employee created.');
        this.formOpen.set(false);
        this.employeeRefresh.next();
        if (this.detailEmployee()?.employeeId === employee.employeeId) {
          this.detailEmployee.set(employee);
          this.loadDetail();
        }
      },
      error: (error: unknown) => {
        const parsed = parseApiError(error);
        this.serverErrors.set(parsed.fieldErrors);
        this.formErrors.set([
          { message: parsed.message },
          ...Object.entries(parsed.fieldErrors).map(([field, message]) => ({
            id: `employee-${field}`,
            message,
          })),
        ]);
        this.employeeForm.markAllAsTouched();
        this.toast.error(parsed.message);
      },
    });
  }

  protected openDetail(employee: EmployeeResponse): void {
    const now = new Date();
    this.detailEmployee.set(employee);
    this.summaryYear.set(now.getFullYear());
    this.summaryMonth.set(now.getMonth() + 1);
    this.loadDetail();
  }

  protected closeDetail(): void {
    this.detailRequestId++;
    this.detailEmployee.set(null);
  }

  protected loadDetail(): void {
    const employee = this.detailEmployee();
    if (!employee) return;
    const requestId = ++this.detailRequestId;
    this.detailState.set({ kind: 'loading' });
    this.employeeService
      .getSummary(employee.employeeId, this.summaryYear(), this.summaryMonth())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (summary) => {
          if (requestId !== this.detailRequestId) return;
          this.detailEmployee.set(summary.employee);
          this.detailState.set({ kind: 'ready', summary });
        },
        error: (error: unknown) => {
          if (requestId !== this.detailRequestId) return;
          this.detailState.set({ kind: 'error', message: parseApiError(error).message });
        },
      });
  }

  protected moveMonth(offset: number): void {
    const target = new Date(this.summaryYear(), this.summaryMonth() - 1 + offset, 1);
    this.summaryYear.set(target.getFullYear());
    this.summaryMonth.set(target.getMonth() + 1);
    this.loadDetail();
  }

  protected balancePercent(balance: LeaveBalance): number {
    return balance.annualQuota > 0
      ? Math.min(100, (balance.remainingDays / balance.annualQuota) * 100)
      : 0;
  }

  protected toggleStatus(employee: EmployeeResponse): void {
    if (this.statusBusyId() !== null) return;
    const status: EmployeeStatus = employee.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    this.statusBusyId.set(employee.employeeId);
    this.employeeService.updateStatus(employee.employeeId, status).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.statusBusyId.set(null)),
    ).subscribe({
      next: (updated) => {
        this.toast.success(status === 'ACTIVE' ? 'Employee activated.' : 'Employee deactivated.');
        this.employeeRefresh.next();
        if (this.detailEmployee()?.employeeId === updated.employeeId) {
          this.detailEmployee.set(updated);
          this.loadDetail();
        }
      },
      error: (error: unknown) => this.toast.error(parseApiError(error).message),
    });
  }

  protected askDelete(employee: EmployeeResponse): void {
    this.deleteConflict.set(null);
    this.deleteTarget.set(employee);
  }

  protected closeDelete(): void {
    if (!this.deleteBusy()) this.deleteTarget.set(null);
  }

  protected confirmDelete(): void {
    const employee = this.deleteTarget();
    if (!employee) return;
    this.deleteBusy.set(true);
    this.employeeService.delete(employee.employeeId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.deleteBusy.set(false)),
    ).subscribe({
      next: () => {
        this.toast.success('Employee deleted.');
        this.deleteTarget.set(null);
        this.employeeRefresh.next();
        if (this.detailEmployee()?.employeeId === employee.employeeId) this.closeDetail();
      },
      error: (error: unknown) => {
        const message = parseApiError(error).message;
        this.deleteTarget.set(null);
        this.deleteConflict.set(message);
        this.conflictEmployee.set(employee);
        this.toast.error(message);
      },
    });
  }

  protected dismissConflict(): void {
    this.deleteConflict.set(null);
    this.conflictEmployee.set(null);
  }

  protected deactivateConflict(): void {
    const employee = this.conflictEmployee();
    if (employee) this.toggleStatus(employee);
    this.dismissConflict();
  }
}
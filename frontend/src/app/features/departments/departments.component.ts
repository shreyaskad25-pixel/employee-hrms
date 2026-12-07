import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import type { DepartmentRequest, DepartmentResponse } from '../../core/models/hr.models';
import { parseApiError, type ParsedApiError } from '../../core/services/api-error.util';
import { DepartmentService } from '../../core/services/department.service';
import { ToastService } from '../../core/services/toast.service';
import {
  ConfirmDialogComponent,
  ErrorSummaryComponent,
  FieldErrorComponent,
  IconComponent,
  StatusBadgeComponent,
  type SummaryError,
} from '../../shared';

type ActiveFilter = 'all' | 'active' | 'inactive';
type FormMode = 'create' | 'edit';
type FieldName = 'departmentCode' | 'departmentName' | 'location';

type DepartmentListState =
  | { kind: 'loading' }
  | { kind: 'ready'; items: DepartmentResponse[] }
  | { kind: 'error'; message: string };

type DepartmentDetailState =
  | { kind: 'loading' }
  | { kind: 'ready'; department: DepartmentResponse }
  | { kind: 'error'; message: string };

interface Notice {
  title: string;
  message: string;
}

const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

function activeFlag(filter: ActiveFilter): boolean | undefined {
  if (filter === 'all') return undefined;
  return filter === 'active';
}

@Component({
  selector: 'app-departments',
  imports: [
    ReactiveFormsModule,
    ConfirmDialogComponent,
    ErrorSummaryComponent,
    FieldErrorComponent,
    IconComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './departments.component.html',
  styleUrl: './departments.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepartmentsComponent {
  private readonly departments = inject(DepartmentService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly refresh = new BehaviorSubject<void>(undefined);

  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly activeFilter = signal<ActiveFilter>('all');
  protected readonly activeOptions: readonly { value: ActiveFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
  ];

  private readonly searchTerm$ = this.search.valueChanges.pipe(
    startWith(this.search.value),
    debounceTime(220),
    distinctUntilChanged(),
  );

  private readonly list$ = combineLatest([
    this.searchTerm$,
    toObservable(this.activeFilter),
    this.refresh,
  ]).pipe(
    switchMap(([search, filter]) =>
      this.departments
        .list({ search: search.trim() || undefined, active: activeFlag(filter) })
        .pipe(
          map((items): DepartmentListState => ({ kind: 'ready', items })),
          catchError((error: unknown) =>
            of<DepartmentListState>({ kind: 'error', message: parseApiError(error).message }),
          ),
          startWith<DepartmentListState>({ kind: 'loading' }),
        ),
    ),
  );

  protected readonly view = toSignal(this.list$, {
    initialValue: { kind: 'loading' } as DepartmentListState,
  });

  protected readonly notice = signal<Notice | null>(null);
  protected readonly statusPending = signal<number | null>(null);

  protected readonly form = this.fb.group({
    departmentCode: [
      '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(20),
        Validators.pattern(CODE_PATTERN),
      ],
    ],
    departmentName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    location: ['', [Validators.maxLength(100)]],
    active: [true],
  });

  protected readonly formOpen = signal(false);
  protected readonly formMode = signal<FormMode>('create');
  protected readonly saving = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly formError = signal<ParsedApiError | null>(null);
  private readonly editingId = signal<number | null>(null);

  protected readonly formDialog = viewChild<ElementRef<HTMLDialogElement>>('formDialog');
  protected readonly detailDialog = viewChild<ElementRef<HTMLDialogElement>>('detailDialog');

  protected readonly dialogTitle = computed(() =>
    this.formMode() === 'create' ? 'New department' : 'Edit department',
  );

  protected readonly summaryErrors = computed<SummaryError[]>(() => {
    const attempted = this.submitAttempted();
    const api = this.formError();
    if (!attempted && !api) return [];

    const errors: SummaryError[] = [];
    if (api?.message) {
      errors.push({ message: api.message });
    }

    const fields: readonly { key: FieldName; id: string; label: string }[] = [
      { key: 'departmentCode', id: 'department-code', label: 'Department code' },
      { key: 'departmentName', id: 'department-name', label: 'Department name' },
      { key: 'location', id: 'department-location', label: 'Location' },
    ];

    for (const field of fields) {
      const serverMessage = api?.fieldErrors[field.key];
      if (serverMessage) {
        errors.push({ id: field.id, message: serverMessage });
        continue;
      }
      if (!attempted) continue;

      const control = this.form.controls[field.key];
      if (control.invalid) {
        errors.push({ id: field.id, message: this.validationMessage(field.key, field.label) });
      }
    }

    return errors;
  });

  protected readonly detailOpen = signal(false);
  protected readonly detailState = signal<DepartmentDetailState | null>(null);
  private readonly detailId = signal<number | null>(null);

  protected readonly detailTitle = computed(() => {
    const detail = this.detailState();
    return detail?.kind === 'ready' ? detail.department.departmentName : 'Department';
  });

  protected readonly deleteTarget = signal<DepartmentResponse | null>(null);
  protected readonly deleteBusy = signal(false);

  protected readonly deleteTitle = 'Delete department?';
  protected readonly deleteMessage = computed(() => {
    const target = this.deleteTarget();
    return target
      ? `This permanently removes "${target.departmentName}". Departments with employees cannot be deleted.`
      : '';
  });

  constructor() {
    afterRenderEffect({
      write: () => {
        this.syncDialog(this.formDialog()?.nativeElement, this.formOpen());
        this.syncDialog(this.detailDialog()?.nativeElement, this.detailOpen());
      },
    });
  }

  protected setFilter(filter: ActiveFilter): void {
    this.activeFilter.set(filter);
  }

  protected clearSearch(): void {
    this.search.setValue('');
  }

  protected refreshList(): void {
    this.refresh.next();
  }

  protected controlInvalid(name: FieldName): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty || this.submitAttempted());
  }

  protected serverFieldError(key: string): string | null {
    return this.formError()?.fieldErrors[key] ?? null;
  }

  protected codeIssue(): string | null {
    const control = this.form.controls.departmentCode;
    if (!control.hasError('pattern')) return null;
    if (!control.touched && !control.dirty && !this.submitAttempted()) return null;
    return 'Use letters, numbers, hyphens, or underscores only.';
  }

  protected normalizeCode(): void {
    const control = this.form.controls.departmentCode;
    control.setValue(control.value.trim().toUpperCase());
  }

  protected openCreate(): void {
    this.editingId.set(null);
    this.formMode.set('create');
    this.form.reset({ departmentCode: '', departmentName: '', location: '', active: true });
    this.submitAttempted.set(false);
    this.formError.set(null);
    this.formOpen.set(true);
  }

  protected openEdit(department: DepartmentResponse): void {
    this.editingId.set(department.departmentId);
    this.formMode.set('edit');
    this.form.reset({
      departmentCode: department.departmentCode,
      departmentName: department.departmentName,
      location: department.location ?? '',
      active: department.active,
    });
    this.submitAttempted.set(false);
    this.formError.set(null);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    if (this.saving()) return;
    this.formOpen.set(false);
    this.formError.set(null);
  }

  protected onFormBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeForm();
    }
  }

  protected onFormCancel(event: Event): void {
    event.preventDefault();
    this.closeForm();
  }

  protected save(): void {
    this.submitAttempted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;

    const value = this.form.getRawValue();
    const request: DepartmentRequest = {
      departmentCode: value.departmentCode.trim().toUpperCase(),
      departmentName: value.departmentName.trim(),
      location: value.location.trim() || null,
      active: value.active,
    };
    const id = this.editingId();

    this.saving.set(true);
    this.formError.set(null);

    const operation = id ? this.departments.update(id, request) : this.departments.create(request);

    operation.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success(id ? 'Department updated.' : 'Department created.');
        this.refresh.next();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        const parsed = parseApiError(error);
        this.formError.set(parsed);
        this.form.markAllAsTouched();
        this.toast.error(parsed.message);
      },
    });
  }

  protected toggleStatus(department: DepartmentResponse): void {
    if (this.statusPending() !== null) return;

    const nextActive = !department.active;
    this.statusPending.set(department.departmentId);
    this.departments.updateStatus(department.departmentId, nextActive).subscribe({
      next: () => {
        this.statusPending.set(null);
        this.toast.success(nextActive ? 'Department activated.' : 'Department deactivated.');
        this.refresh.next();
      },
      error: (error: unknown) => {
        this.statusPending.set(null);
        const parsed = parseApiError(error);
        this.notice.set({ title: 'Status update failed', message: parsed.message });
        this.toast.error(parsed.message);
      },
    });
  }

  protected openDetail(department: DepartmentResponse): void {
    this.detailOpen.set(true);
    this.loadDetail(department.departmentId);
  }

  protected closeDetail(): void {
    this.detailOpen.set(false);
    this.detailState.set(null);
    this.detailId.set(null);
  }

  protected onDetailBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeDetail();
    }
  }

  protected onDetailCancel(event: Event): void {
    event.preventDefault();
    this.closeDetail();
  }

  protected reloadDetail(): void {
    const id = this.detailId();
    if (id !== null) {
      this.loadDetail(id);
    }
  }

  protected editFromDetail(): void {
    const state = this.detailState();
    if (state?.kind === 'ready') {
      const department = state.department;
      this.closeDetail();
      this.openEdit(department);
    }
  }

  protected openDelete(department: DepartmentResponse): void {
    this.notice.set(null);
    this.deleteTarget.set(department);
  }

  protected cancelDelete(): void {
    if (this.deleteBusy()) return;
    this.deleteTarget.set(null);
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleteBusy()) return;

    this.deleteBusy.set(true);
    this.departments.delete(target.departmentId).subscribe({
      next: () => {
        this.deleteBusy.set(false);
        this.deleteTarget.set(null);
        this.toast.success('Department deleted.');
        this.refresh.next();
      },
      error: (error: unknown) => {
        const parsed = parseApiError(error);
        this.deleteBusy.set(false);
        this.deleteTarget.set(null);
        this.notice.set({ title: 'Cannot delete department', message: parsed.message });
        this.toast.error(parsed.message);
      },
    });
  }

  protected dismissNotice(): void {
    this.notice.set(null);
  }

  private loadDetail(id: number): void {
    this.detailId.set(id);
    this.detailState.set({ kind: 'loading' });
    this.departments.getById(id).subscribe({
      next: (department) => this.detailState.set({ kind: 'ready', department }),
      error: (error: unknown) =>
        this.detailState.set({ kind: 'error', message: parseApiError(error).message }),
    });
  }

  private validationMessage(key: FieldName, label: string): string {
    const control = this.form.controls[key];
    if (control.hasError('required')) return `${label} is required.`;
    if (control.hasError('minlength')) {
      return `${label} must contain at least ${control.getError('minlength').requiredLength} characters.`;
    }
    if (control.hasError('maxlength')) {
      return `${label} must contain at most ${control.getError('maxlength').requiredLength} characters.`;
    }
    if (control.hasError('pattern') && key === 'departmentCode') {
      return 'Use letters, numbers, hyphens, or underscores only.';
    }
    return `Enter a valid ${label.toLowerCase()}.`;
  }

  private syncDialog(dialog: HTMLDialogElement | undefined, open: boolean): void {
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }
}

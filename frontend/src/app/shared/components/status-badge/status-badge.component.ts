import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import type {
  AttendanceStatus,
  EmployeeStatus,
  LeaveRequestStatus,
} from '../../../core/models/hr.models';
import { IconComponent, type IconName } from '../icon/icon.component';

interface Badge {
  label: string;
  icon: IconName;
  strong?: boolean;
}

const statusBadges: Record<EmployeeStatus | LeaveRequestStatus | AttendanceStatus, Badge> = {
  ACTIVE: { label: 'Active', icon: 'check-circle' },
  INACTIVE: { label: 'Inactive', icon: 'minus-circle' },
  PENDING: { label: 'Pending', icon: 'clock', strong: true },
  APPROVED: { label: 'Approved', icon: 'check-circle' },
  REJECTED: { label: 'Rejected', icon: 'x-circle', strong: true },
  CANCELLED: { label: 'Cancelled', icon: 'minus-circle' },
  PRESENT: { label: 'Present', icon: 'check-circle' },
  ABSENT: { label: 'Absent', icon: 'x-circle', strong: true },
  HALF_DAY: { label: 'Half Day', icon: 'pause-circle' },
  ON_LEAVE: { label: 'On Leave', icon: 'calendar-off' },
  LATE: { label: 'Late', icon: 'clock' },
};

@Component({
  selector: 'app-status-badge',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let badge = appearance;
    <span class="badge" [class.strong]="badge.strong">
      <app-icon [name]="badge.icon" [size]="14" />
      {{ badge.label }}
    </span>
  `,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-pill);
      color: var(--color-secondary);
      background: var(--color-surface);
      font-size: 0.75rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .strong {
      border-color: var(--color-ink);
      color: var(--color-white);
      background: var(--color-ink);
    }
  `,
})
export class StatusBadgeComponent {
  @Input() status = '';

  protected get appearance(): Badge {
    const key = this.status.trim().toUpperCase();
    if (Object.hasOwn(statusBadges, key)) {
      return statusBadges[key as keyof typeof statusBadges];
    }

    return {
      label:
        key
          .toLowerCase()
          .replaceAll('_', ' ')
          .replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Unknown',
      icon: 'circle',
    };
  }
}

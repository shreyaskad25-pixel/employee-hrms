import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService, type ToastTone } from '../../../core/services/toast.service';
import { IconComponent, type IconName } from '../icon/icon.component';

@Component({
  selector: 'app-toast-container',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="toasts" role="list" aria-live="polite" aria-relevant="additions">
      @for (toast of notifications.toasts(); track toast.id) {
        <li class="card toast">
          <app-icon [name]="icons[toast.tone]" [size]="18" />
          <p>{{ toast.message }}</p>
          <button
            class="icon-button"
            type="button"
            aria-label="Dismiss notification"
            (click)="notifications.dismiss(toast.id)"
          >
            <app-icon name="x" />
          </button>
        </li>
      }
    </ul>
  `,
  styles: `
    .toasts {
      position: fixed;
      z-index: 30;
      inset-inline-end: max(16px, env(safe-area-inset-right));
      inset-block-end: max(16px, env(safe-area-inset-bottom));
      display: grid;
      gap: 8px;
      width: min(380px, calc(100% - 32px));
      margin: 0;
      padding: 0;
      list-style: none;
      pointer-events: none;
    }
    .toast {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 10px;
      padding: 9px 10px 9px 14px;
      box-shadow: 0 6px 24px rgb(0 0 0 / 8%);
      font-size: 0.875rem;
      overflow-wrap: anywhere;
      pointer-events: auto;
    }
  `,
})
export class ToastContainerComponent {
  protected readonly notifications = inject(ToastService);
  protected readonly icons: Record<ToastTone, IconName> = {
    info: 'info',
    success: 'check-circle',
    error: 'alert-circle',
  };
}

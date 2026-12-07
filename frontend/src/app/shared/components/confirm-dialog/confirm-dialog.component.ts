import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  afterRenderEffect,
  signal,
  viewChild,
} from '@angular/core';

let nextDialogId = 1;

@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="card dialog"
      [attr.aria-labelledby]="titleId"
      [attr.aria-describedby]="message ? messageId : null"
      [attr.aria-busy]="busy"
      (cancel)="onEscape($event)"
      (click)="onBackdrop($event)"
    >
      <div class="dialog-content">
        <h2 [id]="titleId">{{ title }}</h2>
        @if (message) {
          <p [id]="messageId">{{ message }}</p>
        }
        <div class="dialog-actions">
          <button
            class="button button--secondary"
            type="button"
            autofocus
            [disabled]="busy"
            (click)="cancel.emit()"
          >
            {{ cancelLabel }}
          </button>
          <button
            class="button button--primary"
            type="button"
            [disabled]="busy"
            (click)="confirm.emit()"
          >
            {{ busy ? 'Working…' : confirmLabel }}
          </button>
        </div>
      </div>
    </dialog>
  `,
  styles: `
    .dialog {
      width: min(440px, calc(100% - 32px));
      padding: 0;
      color: var(--color-ink);
    }
    .dialog::backdrop {
      background: rgb(0 0 0 / 35%);
    }
    .dialog-content {
      padding: 24px;
    }
    h2 {
      font-size: 1.25rem;
      line-height: 1.25;
      letter-spacing: -0.025em;
    }
    p {
      margin-top: 8px;
      color: var(--color-secondary);
    }
    .dialog-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 24px;
    }
  `,
})
export class ConfirmDialogComponent {
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly isOpen = signal(false);
  private readonly dialogId = nextDialogId++;

  protected readonly titleId = `confirm-title-${this.dialogId}`;
  protected readonly messageId = `confirm-message-${this.dialogId}`;

  @Input() set open(value: boolean) {
    this.isOpen.set(value);
  }

  get open(): boolean {
    return this.isOpen();
  }

  @Input() title = 'Confirm action';
  @Input() message = '';
  @Input() confirmLabel = 'Confirm';
  @Input() cancelLabel = 'Cancel';
  @Input() busy = false;

  @Output() readonly confirm = new EventEmitter<void>();
  @Output() readonly cancel = new EventEmitter<void>();

  constructor() {
    afterRenderEffect({
      write: () => {
        const open = this.isOpen();
        const dialog = this.dialog()?.nativeElement;
        if (dialog && dialog.open !== open) {
          if (open) {
            dialog.showModal();
          } else {
            dialog.close();
          }
        }
      },
    });
  }

  protected onEscape(event: Event): void {
    event.preventDefault();
    if (!this.busy) {
      this.cancel.emit();
    }
  }

  protected onBackdrop(event: MouseEvent): void {
    if (!this.busy && event.target === event.currentTarget) {
      this.cancel.emit();
    }
  }
}

import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

export interface SummaryError {
  id?: string;
  message: string;
}

@Component({
  selector: 'app-error-summary',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (errors.length) {
      <div class="error-summary" role="alert">
        <app-icon name="alert-circle" [size]="18" />
        <div>
          <p class="summary-title">{{ title }}</p>
          <ul>
            @for (error of errors; track $index) {
              <li>
                @if (error.id; as id) {
                  <a [href]="'#' + id" (click)="focusField($event, id)">{{ error.message }}</a>
                } @else {
                  {{ error.message }}
                }
              </li>
            }
          </ul>
        </div>
      </div>
    }
  `,
  styles: `
    .error-summary {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 14px 16px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-control);
      background: var(--color-surface);
      font-size: 0.875rem;
    }
    app-icon {
      margin-top: 2px;
    }
    .summary-title {
      font-weight: 650;
    }
    ul {
      margin: 4px 0 0;
      padding-inline-start: 1.2rem;
    }
    a {
      text-underline-offset: 3px;
    }
  `,
})
export class ErrorSummaryComponent {
  private readonly document = inject(DOCUMENT);

  @Input() errors: SummaryError[] = [];
  @Input() title = 'Please review the following';

  protected focusField(event: MouseEvent, id: string): void {
    const field = this.document.getElementById(id);
    if (field) {
      event.preventDefault();
      field.focus();
      field.scrollIntoView({ block: 'nearest' });
    }
  }
}

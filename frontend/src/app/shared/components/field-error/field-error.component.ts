import { Component, Input } from '@angular/core';
import type { AbstractControl } from '@angular/forms';

@Component({
  selector: 'app-field-error',
  template: `
    @if (message; as validationMessage) {
      <p class="field-error" [attr.id]="errorId || null">{{ validationMessage }}</p>
    }
  `,
  styles: `
    .field-error {
      margin-top: 4px;
      color: var(--color-ink);
      font-size: 0.8125rem;
      font-weight: 500;
    }
  `,
})
export class FieldErrorComponent {
  @Input() control: AbstractControl | null = null;
  @Input() label = 'This field';
  @Input() serverError: string | null | undefined;
  @Input() errorId = '';

  protected get message(): string | null {
    if (this.serverError) return this.serverError;

    const control = this.control;
    if (!control?.invalid || (!control.touched && !control.dirty)) return null;

    if (control.hasError('required')) return `${this.label} is required.`;
    if (control.hasError('email')) return 'Enter a valid email address.';
    if (control.hasError('minlength')) {
      return `${this.label} must contain at least ${control.getError('minlength').requiredLength} characters.`;
    }
    if (control.hasError('maxlength')) {
      return `${this.label} must contain at most ${control.getError('maxlength').requiredLength} characters.`;
    }
    if (control.hasError('min'))
      return `${this.label} must be at least ${control.getError('min').min}.`;
    if (control.hasError('max'))
      return `${this.label} must be at most ${control.getError('max').max}.`;
    return `Enter a valid value for ${this.label.toLowerCase()}.`;
  }
}

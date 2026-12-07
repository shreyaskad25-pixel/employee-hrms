import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-kpi-card',
  imports: [DecimalPipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card kpi">
      <header>
        <h2>{{ label }}</h2>
        <span class="kpi-icon"><app-icon [name]="icon" [size]="18" /></span>
      </header>
      @let count = value;
      <p class="kpi-value tabular">{{ typeof count === 'number' ? (count | number) : count }}</p>
      @if (caption) {
        <p class="kpi-caption tabular">{{ caption }}</p>
      }
    </article>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .kpi {
      height: 100%;
      padding: clamp(14px, 1.6vw, 22px);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    h2 {
      color: var(--color-secondary);
      font-size: 0.8125rem;
      font-weight: 600;
      line-height: 1.25;
    }
    .kpi-icon {
      display: grid;
      flex: none;
      width: 36px;
      height: 36px;
      place-items: center;
      border-radius: var(--radius-control);
      background: var(--color-surface);
    }
    .kpi-value {
      margin-top: 12px;
      font-size: clamp(1.9rem, 3vw, 2.45rem);
      font-weight: 650;
      line-height: 1;
      letter-spacing: -0.055em;
      overflow-wrap: anywhere;
    }
    .kpi-caption {
      margin-top: 8px;
      color: var(--color-muted);
      font-size: 0.8125rem;
    }
    @media (max-width: 440px) {
      .kpi-icon {
        width: 30px;
        height: 30px;
      }
    }
  `,
})
export class KpiCardComponent {
  @Input() label = '';
  @Input() value: number | string = '';
  @Input() caption = '';
  @Input() icon = 'circle';
}

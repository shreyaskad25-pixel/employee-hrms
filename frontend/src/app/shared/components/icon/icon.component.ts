import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

const iconPaths = {
  layers: ['m12 3 9 5-9 5-9-5 9-5Z', 'm3 12 9 5 9-5', 'm3 16 9 5 9-5'],
  dashboard: ['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  'bar-chart': ['M12 20V10', 'M18 20V4', 'M6 20v-4'],
  download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3'],
  building: [
    'M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M3 21h18',
    'M9 7h.01M15 7h.01M9 11h.01M15 11h.01M9 15h.01M15 15h.01',
    'M10 21v-3h4v3',
  ],
  users: [
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87',
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM16 3.13a4 4 0 0 1 0 7.75',
  ],
  user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z'],
  tag: ['M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z', 'M7.5 7.5h.01'],
  calendar: [
    'M8 3v4M16 3v4M3 10h18',
    'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  ],
  'calendar-check': [
    'M8 3v4M16 3v4M3 10h18',
    'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
    'm9 15 2 2 4-4',
  ],
  'calendar-off': [
    'M8 3v4M16 3v4M3 10h18',
    'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
    'M9 15h6',
  ],
  'file-text': ['M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z', 'M14 3v5h5M8 12h7m-7 4h7'],
  circle: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3 2'],
  check: ['m5 12 4 4L19 6'],
  'check-circle': ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'm8 12 2.5 2.5L16 9'],
  'minus-circle': ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M8 12h8'],
  'x-circle': ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'm9 9 6 6m0-6-6 6'],
  'alert-circle': ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 8v4m0 4h.01'],
  'pause-circle': ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M10 9v6m4-6v6'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 12v4m0-8h.01'],
  x: ['m6 6 12 12M18 6 6 18'],
  menu: ['M4 6h16M4 12h16M4 18h16'],
  'arrow-right': ['M4 12h15m-6-6 6 6-6 6'],
  'arrow-left': ['M20 12H5m6-6-6 6 6 6'],
  'chevron-right': ['m9 18 6-6-6-6'],
  'chevron-left': ['m15 18-6-6 6-6'],
  'chevron-down': ['m6 9 6 6 6-6'],
  refresh: ['M20 10a8 8 0 0 0-14-4L4 8m0-5v5h5', 'M4 14a8 8 0 0 0 14 4l2-2m0 5v-5h-5'],
  inbox: ['M4 5h16l2 9v5H2v-5l2-9Z', 'M2 14h6l2 2h4l2-2h6'],
  plus: ['M12 5v14M5 12h14'],
  search: ['M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4.5 4.5'],
  filter: ['M4 5h16l-6 7v6l-4 2v-8L4 5Z'],
  edit: ['m14 6 4 4M4 16l-1 5 5-1L20 8a2.8 2.8 0 0 0-4-4L4 16Z'],
  trash: ['M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6'],
  eye: ['M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z', 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z'],
  ellipsis: ['M5 12h.01m6.99 0h.01m6.99 0h.01'],
} as const;

export type IconName = keyof typeof iconPaths;

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
      [attr.width]="size"
      [attr.height]="size"
      [attr.class]="className || null"
    >
      @for (path of paths; track path) {
        <path [attr.d]="path" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      vertical-align: middle;
    }
    svg {
      display: block;
    }
  `,
})
export class IconComponent {
  @Input() name = 'circle';
  @Input() size = 16;
  @Input() className = '';

  protected get paths(): readonly string[] {
    return Object.hasOwn(iconPaths, this.name)
      ? iconPaths[this.name as IconName]
      : iconPaths.circle;
  }
}

export { IconComponent as AppIconComponent };

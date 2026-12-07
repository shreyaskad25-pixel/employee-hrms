import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-attendance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<h1 class="page-title">Attendance</h1>',
})
export class AttendanceComponent {}

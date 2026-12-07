import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-departments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<h1 class="page-title">Departments</h1>',
})
export class DepartmentsComponent {}

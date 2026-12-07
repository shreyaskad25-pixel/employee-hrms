import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-employees',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<h1 class="page-title">Employees</h1>',
})
export class EmployeesComponent {}

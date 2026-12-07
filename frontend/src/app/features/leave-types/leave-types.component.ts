import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-leave-types',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<h1 class="page-title">Leave Types</h1>',
})
export class LeaveTypesComponent {}

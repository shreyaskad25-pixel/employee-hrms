import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-leave-requests',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<h1 class="page-title">Leave Requests</h1>',
})
export class LeaveRequestsComponent {}

import type { Route, Routes } from '@angular/router';
import type { IconName } from './shared';

interface NavigationRoute extends Route {
  path: string;
  title: string;
  icon: IconName;
}

const pages: NavigationRoute[] = [
  {
    path: 'dashboard',
    title: 'Dashboard',
    icon: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then((page) => page.DashboardComponent),
  },
  {
    path: 'departments',
    title: 'Departments',
    icon: 'building',
    loadComponent: () =>
      import('./features/departments/departments.component').then(
        (page) => page.DepartmentsComponent,
      ),
  },
  {
    path: 'employees',
    title: 'Employees',
    icon: 'users',
    loadComponent: () =>
      import('./features/employees/employees.component').then((page) => page.EmployeesComponent),
  },
  {
    path: 'leave-types',
    title: 'Leave Types',
    icon: 'tag',
    loadComponent: () =>
      import('./features/leave-types/leave-types.component').then(
        (page) => page.LeaveTypesComponent,
      ),
  },
  {
    path: 'leave-requests',
    title: 'Leave Requests',
    icon: 'file-text',
    loadComponent: () =>
      import('./features/leave-requests/leave-requests.component').then(
        (page) => page.LeaveRequestsComponent,
      ),
  },
  {
    path: 'attendance',
    title: 'Attendance',
    icon: 'calendar-check',
    loadComponent: () =>
      import('./features/attendance/attendance.component').then((page) => page.AttendanceComponent),
  },
  {
    path: 'analytics',
    title: 'Analytics',
    icon: 'bar-chart',
    loadComponent: () =>
      import('./features/analytics/analytics.component').then((page) => page.AnalyticsComponent),
  },
];

export const navigationItems = pages.map(({ path, title, icon }) => ({
  path: `/${path}`,
  label: title,
  icon,
}));

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  ...pages.map(({ icon, ...route }) => route),
  { path: '**', redirectTo: 'dashboard' },
];

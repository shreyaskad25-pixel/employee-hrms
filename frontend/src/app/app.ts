import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  Subject,
  catchError,
  exhaustMap,
  filter,
  map,
  merge,
  of,
  startWith,
  timeout,
  timer,
} from 'rxjs';
import { navigationItems } from './app.routes';
import { DepartmentService } from './core/services/department.service';
import { IconComponent, ToastContainerComponent, type IconName } from './shared';

type ApiStatus = 'checking' | 'online' | 'unavailable';

@Component({
  selector: 'app-root',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    IconComponent,
    ToastContainerComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:resize)': 'closeDrawerAtDesktop()' },
})
export class App {
  private readonly router = inject(Router);
  private readonly departments = inject(DepartmentService);
  private readonly navigationDrawer =
    viewChild.required<ElementRef<HTMLDialogElement>>('navigationDrawer');
  private readonly healthRefresh = new Subject<void>();

  protected readonly navigationItems = navigationItems;
  protected readonly drawerOpen = signal(false);
  protected readonly currentPage = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.routerState.snapshot.root.firstChild?.title ?? 'Dashboard'),
    ),
    { initialValue: 'Dashboard' },
  );

  protected readonly apiStatus = toSignal(
    merge(of(undefined), timer(60_000, 60_000), this.healthRefresh).pipe(
      exhaustMap(() =>
        this.departments.list({ active: true }).pipe(
          timeout(8_000),
          map((): ApiStatus => 'online'),
          catchError(() => of<ApiStatus>('unavailable')),
          startWith<ApiStatus>('checking'),
        ),
      ),
    ),
    { requireSync: true },
  );

  protected readonly statusDetails: Record<ApiStatus, { icon: IconName; label: string }> = {
    checking: { icon: 'circle', label: 'Checking API' },
    online: { icon: 'check-circle', label: 'API online' },
    unavailable: { icon: 'alert-circle', label: 'API unavailable' },
  };

  protected refreshHealth(): void {
    this.healthRefresh.next();
  }

  protected openNavigation(): void {
    this.navigationDrawer().nativeElement.showModal();
    this.drawerOpen.set(true);
  }

  protected closeNavigation(): void {
    const drawer = this.navigationDrawer().nativeElement;
    if (drawer.open) {
      drawer.close();
      this.drawerOpen.set(false);
    }
  }

  protected closeOnBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeNavigation();
    }
  }

  protected closeDrawerAtDesktop(): void {
    if (this.drawerOpen() && window.matchMedia('(min-width: 1024px)').matches) {
      this.closeNavigation();
    }
  }

  protected skipToMain(event: MouseEvent, main: HTMLElement): void {
    event.preventDefault();
    main.focus();
  }
}

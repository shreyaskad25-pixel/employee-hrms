import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let requests: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    requests = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(App);
  });

  afterEach(() => requests.verify());

  it('renders the navigation shell and a skip link to main content', async () => {
    requests.expectOne('/api/departments?active=true').flush([]);
    await fixture.whenStable();

    const shell = fixture.nativeElement as HTMLElement;
    const links = shell.querySelectorAll('.sidebar nav a');

    expect(Array.from(links, (link) => link.getAttribute('href'))).toEqual([
      '/dashboard',
      '/departments',
      '/employees',
      '/leave-types',
      '/leave-requests',
      '/attendance',
      '/analytics',
    ]);
    expect(shell.querySelector('.skip-link')?.getAttribute('href')).toBe('#main-content');
    expect(shell.querySelector('main#main-content')?.getAttribute('tabindex')).toBe('-1');
  });

  it('rechecks the API after a failed status check', async () => {
    requests.expectOne('/api/departments?active=true').flush(null, {
      status: 503,
      statusText: 'Service Unavailable',
    });
    await fixture.whenStable();

    const shell = fixture.nativeElement as HTMLElement;
    const health = shell.querySelector('.sidebar [role="status"]');
    const refresh = shell.querySelector<HTMLButtonElement>('.sidebar .health-refresh');

    expect(health?.textContent).toContain('API unavailable');
    refresh?.click();
    const retry = requests.expectOne('/api/departments?active=true');
    expect(retry.request.method).toBe('GET');
    retry.flush([]);
    await fixture.whenStable();

    expect(health?.textContent).toContain('API online');
  });
});

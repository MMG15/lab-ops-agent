import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Action, Api, PEOPLE } from './api';
import { App } from './app';

const release: Action = {
  id: 7, type: 'CHANGE_STATUS', status: 'PENDING', sampleCode: 'S-00002', client: null, matrix: null, tests: [],
  targetStatus: 'RELEASED', reason: 'Client asked for it', approvers: ['LAB_MANAGER'], requestedBy: 'ops-agent',
  decidedBy: null, decisionNote: null, createdAt: '2026-01-01T10:00:00Z',
};

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let http: HttpTestingController;

  /** Answers one refresh() and waits for the view. */
  async function load(actions: Action[]) {
    http.expectOne('/registry/api/actions').flush(actions);
    for (const url of ['samples', 'audit', 'policy']) http.expectOne(`/registry/api/${url}`).flush([]);
    http.expectOne('/agent/runs').flush([]);
    await settle();
  }
  async function settle() {
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
  }
  const button = (text: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(text))!;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(App);
  });
  afterEach(() => fixture.destroy());

  it('lists what is waiting and approves it with the current person', async () => {
    await load([release]);
    expect(fixture.nativeElement.textContent).toContain('Move S-00002 to released');
    button('Approve').click();
    const request = http.expectOne('/registry/api/actions/7/approve');
    expect(request.request.headers.get('X-Api-Key')).toBe(PEOPLE[2].key);
    request.flush({});
    await settle();
    await load([]);
    expect(fixture.nativeElement.textContent).toContain('Nothing is waiting');
  });

  it('does not let another role decide', async () => {
    TestBed.inject(Api).person.set(PEOPLE[0]);
    await load([release]);
    const buttons = [...fixture.nativeElement.querySelectorAll('article button')] as HTMLButtonElement[];
    expect(buttons.map((b) => b.disabled)).toEqual([true, true]);
  });

  it('says so when a service is down', async () => {
    http.expectOne('/registry/api/actions').flush('', { status: 502, statusText: 'Bad Gateway' });
    await settle();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('not responding');
  });
});

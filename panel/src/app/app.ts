import { Component, DestroyRef, inject, signal } from '@angular/core';
import { AgentView } from './agent-view';
import { Api, PEOPLE } from './api';
import { Approvals } from './approvals';
import { LabelPipe } from './labels';
import { Audit, Samples } from './records';
import { SystemMap } from './system-map';

const TABS = ['Approvals', 'Agent', 'Samples', 'Audit', 'Map'] as const;

@Component({
  selector: 'app-root',
  imports: [Approvals, AgentView, Samples, Audit, SystemMap, LabelPipe],
  template: `
    <header>
      <h1>Lab Ops</h1>
      <nav>
        @for (t of tabs; track t) {
          <button [class.current]="tab() === t" [attr.aria-current]="tab() === t ? 'page' : null" (click)="tab.set(t)">
            {{ t }} @if (t === 'Approvals' && api.pending().length) { <span class="count">{{ api.pending().length }}</span> }
          </button>
        }
      </nav>
      <label>Acting as
        <select (change)="actAs($any($event.target).selectedIndex)">
          @for (p of people; track p.key) { <option [selected]="p === api.person()">{{ p.name }}, {{ p.role | label }}</option> }
        </select>
      </label>
    </header>
    @if (api.error()) { <p class="offline" role="alert">{{ api.error() }}</p> }
    <main>
      @switch (tab()) {
        @case ('Approvals') { <app-approvals /> }
        @case ('Agent') { <app-agent-view /> }
        @case ('Samples') { <app-samples /> }
        @case ('Audit') { <app-audit /> }
        @case ('Map') { <app-system-map /> }
      }
    </main>
  `,
  styles: `
    header { display: flex; flex-wrap: wrap; gap: .75rem 1.5rem; align-items: center; padding: .75rem 1.5rem; background: var(--card); border-bottom: 1px solid var(--line); }
    h1 { font-size: 1.15rem; margin: 0; color: var(--accent); }
    nav { display: flex; flex-wrap: wrap; gap: .25rem; flex: 1; }
    nav button { border-color: transparent; background: none; }
    nav button.current { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
    label { display: flex; gap: .5rem; align-items: center; white-space: nowrap; color: var(--muted); }
    label select { color: var(--ink); }
    .count { background: var(--wait); color: #fff; border-radius: 9px; padding: 0 .4rem; font-size: .8rem; }
    .offline { background: var(--bad-soft); color: var(--bad); padding: .5rem 1.5rem; }
    main { max-width: 1080px; margin: 0 auto; padding: 1.5rem; }
  `,
})
export class App {
  protected readonly api = inject(Api);
  protected readonly tabs = TABS;
  protected readonly people = PEOPLE;
  protected readonly tab = signal<(typeof TABS)[number]>('Approvals');

  constructor() {
    void this.api.refresh();
    const timer = setInterval(() => void this.api.refresh(), 3000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected actAs(index: number) {
    this.api.person.set(PEOPLE[index]);
    void this.api.refresh();
  }
}

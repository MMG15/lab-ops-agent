import { Component, computed, inject } from '@angular/core';
import { Api, Channel, Role } from './api';
import { LabelPipe } from './labels';

@Component({
  selector: 'app-system-map',
  imports: [LabelPipe],
  template: `
    <div class="stack">
      <div><h2>How a message becomes an action</h2><p class="muted">Live counts from this session and the registry.</p></div>
      <div class="map">
        <section><h3>Channels</h3>
          @for (c of channels(); track c.name) { <div class="node"><b>{{ c.label }}</b><span>{{ c.count }} messages</span></div> }
        </section>
        <span class="arrow" aria-hidden="true">→</span>
        <section><h3>Agent</h3>
          <div class="node core"><b>Reads and requests</b><span>{{ api.runs().length }} runs, {{ toolCalls() }} tool calls</span></div>
        </section>
        <span class="arrow" aria-hidden="true">→</span>
        <section><h3>Registry</h3>
          <div class="node"><b>Rules and records</b><span>{{ api.samples().length }} samples</span></div>
          <div class="node"><b>Audit log</b><span>{{ api.audit().length }} events</span></div>
        </section>
        <span class="arrow" aria-hidden="true">→</span>
        <section><h3>People</h3>
          @for (r of roles(); track r.role) { <div class="node" [class.busy]="r.waiting"><b>{{ r.role | label }}</b><span>{{ r.waiting }} to decide</span></div> }
        </section>
      </div>
      <h2>Who decides what</h2>
      <div class="scroll"><table>
        <thead><tr><th>Action</th><th>Needs approval from</th></tr></thead>
        <tbody>@for (r of api.policy(); track r.action) { <tr><td>{{ r.action }}</td><td>{{ r.approvers | label }}</td></tr> }</tbody>
      </table></div>
    </div>
  `,
  styles: `
    .map { display: grid; grid-template-columns: 1fr auto 1fr auto 1fr auto 1fr; gap: .75rem; align-items: center; }
    section { display: grid; gap: .5rem; }
    h3 { margin: 0; font-size: .85rem; color: var(--muted); }
    .node { display: grid; background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: .6rem .75rem; }
    .node span { color: var(--muted); font-size: .85rem; }
    .core { background: var(--accent); border-color: var(--accent); color: #fff; }
    .core span { color: #d9efed; }
    .busy { border-color: var(--wait); background: var(--wait-soft); }
    .arrow { color: var(--muted); font-size: 1.4rem; text-align: center; }
    @media (max-width: 760px) { .map { grid-template-columns: 1fr; } .arrow { transform: rotate(90deg); } }
  `,
})
export class SystemMap {
  protected readonly api = inject(Api);
  protected readonly toolCalls = computed(() => this.api.runs().reduce((n, r) => n + r.steps.length, 0));
  protected readonly channels = computed(() =>
    ([['email', 'Email'], ['whatsapp', 'WhatsApp'], ['web', 'Web form']] as [Channel, string][])
      .map(([name, label]) => ({ name, label, count: this.api.runs().filter((r) => r.channel === name).length })));
  protected readonly roles = computed(() =>
    (['RECEPTION', 'ANALYST', 'LAB_MANAGER'] as Role[])
      .map((role) => ({ role, waiting: this.api.pending().filter((a) => a.approvers.includes(role)).length })));
}

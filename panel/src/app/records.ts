import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Api } from './api';
import { LabelPipe } from './labels';

@Component({
  selector: 'app-samples',
  imports: [DatePipe, LabelPipe],
  template: `
    <h2>Samples</h2>
    <div class="scroll"><table>
      <thead><tr><th>Code</th><th>Client</th><th>Matrix</th><th>Tests</th><th>Status</th><th>Received</th></tr></thead>
      <tbody>
        @for (s of api.samples(); track s.code) {
          <tr><td><code>{{ s.code }}</code></td><td>{{ s.client }}</td><td>{{ s.matrix | label }}</td><td>{{ s.tests.join(', ') }}</td>
            <td><span class="tag {{ s.status }}">{{ s.status | label }}</span></td><td>{{ s.receivedAt | date: 'short' }}</td></tr>
        } @empty { <tr><td colspan="6" class="muted">No samples yet.</td></tr> }
      </tbody>
    </table></div>
  `,
})
export class Samples {
  protected readonly api = inject(Api);
}

@Component({
  selector: 'app-audit',
  imports: [DatePipe, LabelPipe],
  template: `
    <h2>Audit log</h2>
    <div class="scroll"><table>
      <thead><tr><th>When</th><th>Who</th><th>Role</th><th>Event</th><th>Detail</th></tr></thead>
      <tbody>
        @for (e of api.audit(); track e.id) {
          <tr><td>{{ e.at | date: 'medium' }}</td><td>{{ e.actor }}</td><td>{{ e.role | label }}</td><td>{{ e.event | label }}</td><td>{{ e.detail }}</td></tr>
        } @empty { <tr><td colspan="5" class="muted">Nothing has happened yet.</td></tr> }
      </tbody>
    </table></div>
  `,
})
export class Audit {
  protected readonly api = inject(Api);
}

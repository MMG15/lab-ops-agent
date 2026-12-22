import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Action, Api } from './api';
import { ActionTitlePipe, LabelPipe } from './labels';

@Component({
  selector: 'app-approvals',
  imports: [DatePipe, LabelPipe, ActionTitlePipe],
  template: `
    <div class="stack">
      <div>
        <h2>Waiting for approval</h2>
        <p class="muted">The agent asked for these. Nothing happens until someone with the right role decides.</p>
      </div>
      @if (error()) { <p class="tag failed" role="alert">{{ error() }}</p> }
      @for (a of api.pending(); track a.id) {
        <article class="card stack">
          <div class="row spread">
            <strong>{{ a | title }}</strong>
            <span class="muted">#{{ a.id }}, {{ a.createdAt | date: 'short' }}</span>
          </div>
          <p>{{ a.reason }}</p>
          @if (a.tests.length) { <p class="muted">Tests: {{ a.tests.join(', ') }}</p> }
          @if (rejecting() === a.id) {
            <form class="row" (submit)="$event.preventDefault(); reject(a, note.value)">
              <input #note aria-label="Reason for rejecting" placeholder="Why are you rejecting it?" required maxlength="500" style="flex: 1" />
              <button type="submit" [disabled]="busy()">Reject</button>
              <button type="button" (click)="rejecting.set(null)">Cancel</button>
            </form>
          } @else {
            <div class="row spread">
              <span class="muted">Decides: {{ a.approvers | label }}</span>
              <span class="row">
                <button [disabled]="busy() || !api.canDecide(a)" (click)="rejecting.set(a.id)">Reject…</button>
                <button class="primary" [disabled]="busy() || !api.canDecide(a)" (click)="approve(a)">Approve</button>
              </span>
            </div>
          }
        </article>
      } @empty {
        <p class="empty">Nothing is waiting. Send the agent a message to create a request.</p>
      }
    </div>
  `,
})
export class Approvals {
  protected readonly api = inject(Api);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly rejecting = signal<number | null>(null);

  protected approve(action: Action) {
    return this.decide(() => this.api.approve(action));
  }

  protected reject(action: Action, note: string) {
    if (!note.trim()) return;
    return this.decide(() => this.api.reject(action, note.trim()));
  }

  private async decide(run: () => Promise<string | null>) {
    this.busy.set(true);
    this.error.set(await run());
    this.busy.set(false);
    this.rejecting.set(null);
  }
}

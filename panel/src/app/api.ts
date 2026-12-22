import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export type Role = 'AGENT' | 'RECEPTION' | 'ANALYST' | 'LAB_MANAGER';
export type Channel = 'email' | 'whatsapp' | 'web';

export interface Person { name: string; role: Role; key: string }
export interface Sample { code: string; client: string; matrix: string; tests: string[]; status: string; receivedAt: string }
export interface Action {
  id: number; type: 'REGISTER_SAMPLE' | 'CHANGE_STATUS'; status: 'PENDING' | 'EXECUTED' | 'REJECTED';
  sampleCode: string | null; client: string | null; matrix: string | null; tests: string[]; targetStatus: string | null;
  reason: string; approvers: Role[]; requestedBy: string; decidedBy: string | null; decisionNote: string | null; createdAt: string;
}
export interface AuditEvent { id: number; at: string; actor: string; role: Role; event: string; sampleCode: string | null; detail: string }
export interface Rule { action: string; approvers: Role[] }
export interface Step { tool: string; input: unknown; output: unknown; isError: boolean; ms: number }
export interface Run {
  id: string; channel: Channel; from: string; text: string; status: 'running' | 'completed' | 'failed';
  steps: Step[]; actions: Action[]; reply: string | null; error: string | null;
  usage: { inputTokens: number; outputTokens: number }; startedAt: string;
}

/** Demo identities, matching the registry defaults. A real deployment would sign people in instead. */
export const PEOPLE: Person[] = [
  { name: 'Rita', role: 'RECEPTION', key: 'demo-reception-key' },
  { name: 'Ana', role: 'ANALYST', key: 'demo-analyst-key' },
  { name: 'Marco', role: 'LAB_MANAGER', key: 'demo-manager-key' },
];

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  readonly person = signal(PEOPLE[2]);
  readonly samples = signal<Sample[]>([]);
  readonly actions = signal<Action[]>([]);
  readonly audit = signal<AuditEvent[]>([]);
  readonly policy = signal<Rule[]>([]);
  readonly runs = signal<Run[]>([]);
  readonly error = signal<string | null>(null);
  readonly pending = computed(() => this.actions().filter((a) => a.status === 'PENDING'));

  async refresh() {
    try {
      const [samples, actions, audit, policy, runs] = await Promise.all([
        this.get<Sample[]>('/registry/api/samples'),
        this.get<Action[]>('/registry/api/actions'),
        this.get<AuditEvent[]>('/registry/api/audit'),
        this.get<Rule[]>('/registry/api/policy'),
        this.get<Run[]>('/agent/runs'),
      ]);
      this.samples.set(samples);
      this.actions.set(actions);
      this.audit.set(audit);
      this.policy.set(policy);
      this.runs.set(runs);
      this.error.set(null);
    } catch (e) {
      this.error.set(explain(e));
    }
  }

  canDecide(action: Action) {
    return action.approvers.includes(this.person().role);
  }

  approve(action: Action) {
    return this.change(`/registry/api/actions/${action.id}/approve`, {});
  }

  reject(action: Action, note: string) {
    return this.change(`/registry/api/actions/${action.id}/reject`, { note });
  }

  send(message: { channel: Channel; from: string; text: string }) {
    return this.change('/agent/runs', message);
  }

  /** Returns an error message, or null when it worked. */
  private async change(url: string, body: unknown): Promise<string | null> {
    try {
      await firstValueFrom(this.http.post(url, body, this.options()));
      return null;
    } catch (e) {
      return explain(e);
    } finally {
      await this.refresh();
    }
  }

  private get<T>(url: string) {
    return firstValueFrom(this.http.get<T>(url, this.options()));
  }

  private options() {
    return { headers: { 'X-Api-Key': this.person().key } };
  }
}

function explain(e: unknown) {
  if (e instanceof HttpErrorResponse) {
    return e.error?.detail ?? (e.status === 0 || e.status >= 502 ? 'A service is not responding. Retrying…' : `Request failed (HTTP ${e.status})`);
  }
  return String(e);
}

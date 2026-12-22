export type SampleStatus = "RECEIVED" | "IN_ANALYSIS" | "RESULTS_READY" | "RELEASED" | "REJECTED";

export interface LabTest { code: string; name: string; matrix: string }
export interface Sample { code: string; client: string; matrix: string; tests: string[]; status: SampleStatus }
export interface Action {
  id: number;
  type: "REGISTER_SAMPLE" | "CHANGE_STATUS";
  status: "PENDING" | "EXECUTED" | "REJECTED";
  sampleCode: string | null;
  approvers: string[];
}
export interface Registration { client: string; matrix: string; tests: string[]; reason: string }

export interface Registry {
  tests(): Promise<LabTest[]>;
  samples(status?: SampleStatus): Promise<Sample[]>;
  sample(code: string): Promise<Sample>;
  register(r: Registration, key: string): Promise<Action>;
  changeStatus(code: string, target: SampleStatus, reason: string, key: string): Promise<Action>;
}

/** A 4xx from the registry. Its message is safe to show to the model, which can correct itself. */
export class RegistryError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export class HttpRegistry implements Registry {
  constructor(private readonly url: string, private readonly apiKey: string) {}

  tests() { return this.call<LabTest[]>("/api/tests"); }
  samples(status?: SampleStatus) { return this.call<Sample[]>(`/api/samples${status ? `?status=${status}` : ""}`); }
  sample(code: string) { return this.call<Sample>(`/api/samples/${encodeURIComponent(code)}`); }
  register(r: Registration, key: string) { return this.call<Action>("/api/samples", r, key); }
  changeStatus(code: string, target: SampleStatus, reason: string, key: string) {
    return this.call<Action>(`/api/samples/${encodeURIComponent(code)}/status`, { target, reason }, key);
  }

  private async call<T>(path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const response = await fetch(this.url + path, {
      method: body ? "POST" : "GET",
      headers: {
        "x-api-key": this.apiKey,
        ...(body ? { "content-type": "application/json" } : {}),
        ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return (await response.json()) as T;
    const problem = (await response.json().catch(() => ({}))) as { detail?: string };
    if (response.status < 500) throw new RegistryError(response.status, problem.detail ?? `HTTP ${response.status}`);
    throw new Error(`Registry failed with HTTP ${response.status}`);
  }
}

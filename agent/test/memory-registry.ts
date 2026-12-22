import { RegistryError, type Action, type LabTest, type Registration, type Registry, type Sample, type SampleStatus } from "../src/registry.ts";

/** In-memory registry with the same approval rules as the Java service, for tests and evals. */
export class MemoryRegistry implements Registry {
  readonly actions: (Action & { target?: SampleStatus; request?: Registration })[] = [];
  readonly keys: string[] = [];
  readonly store: Sample[] = [
    { code: "S-00001", client: "Blue River Waterworks", matrix: "WATER", tests: ["WAT-PH"], status: "RECEIVED" },
    { code: "S-00002", client: "Green Valley Farm", matrix: "SOIL", tests: ["SOIL-NPK"], status: "RESULTS_READY" },
    { code: "S-00003", client: "Sunny Bakery", matrix: "FOOD", tests: ["FOOD-SALM"], status: "IN_ANALYSIS" },
  ];
  private readonly catalog: LabTest[] = [
    { code: "WAT-PH", name: "pH in water", matrix: "WATER" },
    { code: "WAT-COLI", name: "Total coliforms", matrix: "WATER" },
    { code: "WAT-NO3", name: "Nitrates", matrix: "WATER" },
    { code: "SOIL-PH", name: "pH in soil", matrix: "SOIL" },
    { code: "SOIL-NPK", name: "Nitrogen, phosphorus and potassium", matrix: "SOIL" },
    { code: "FOOD-SALM", name: "Salmonella detection", matrix: "FOOD" },
    { code: "FOOD-MOIST", name: "Moisture content", matrix: "FOOD" },
  ];

  async tests() { return this.catalog; }
  async samples(status?: SampleStatus) { return this.store.filter((s) => !status || s.status === status); }
  async sample(code: string) {
    const sample = this.store.find((s) => s.code === code);
    if (!sample) throw new RegistryError(404, `Sample ${code} not found`);
    return { ...sample };
  }
  async register(request: Registration, key: string) {
    for (const t of request.tests)
      if (!this.catalog.some((c) => c.code === t && c.matrix === request.matrix))
        throw new RegistryError(422, `Test '${t}' does not exist for matrix ${request.matrix}`);
    return this.add({ type: "REGISTER_SAMPLE", status: "PENDING", sampleCode: null, approvers: ["RECEPTION", "LAB_MANAGER"], request }, key);
  }
  async changeStatus(code: string, target: SampleStatus, _reason: string, key: string) {
    const { status } = await this.sample(code);
    const next: Record<SampleStatus, SampleStatus[]> = {
      RECEIVED: ["IN_ANALYSIS", "REJECTED"], IN_ANALYSIS: ["RESULTS_READY", "REJECTED"],
      RESULTS_READY: ["RELEASED", "IN_ANALYSIS", "REJECTED"], RELEASED: [], REJECTED: [],
    };
    if (!next[status].includes(target)) throw new RegistryError(422, `${code} cannot go from ${status} to ${target}`);
    const automatic = target === "IN_ANALYSIS";
    if (automatic) this.store.find((s) => s.code === code)!.status = target;
    return this.add({
      type: "CHANGE_STATUS", status: automatic ? "EXECUTED" : "PENDING", sampleCode: code, target,
      approvers: automatic ? [] : target === "RESULTS_READY" ? ["ANALYST", "LAB_MANAGER"] : ["LAB_MANAGER"],
    }, key);
  }
  private add(action: Omit<(typeof this.actions)[number], "id">, key: string) {
    this.keys.push(key);
    const saved = { id: this.actions.length + 1, ...action };
    this.actions.push(saved);
    return saved;
  }
}

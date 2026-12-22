import { afterEach, describe, expect, it } from "vitest";
import { ScriptedBrain } from "../src/scripted-brain.ts";
import { buildServer } from "../src/server.ts";
import { TOOL_NAMES } from "../src/tools.ts";
import { MemoryRegistry } from "./memory-registry.ts";

const app = () => buildServer({
  mode: "scripted", brain: new ScriptedBrain(), registry: new MemoryRegistry(), tools: TOOL_NAMES, maxTurns: 5,
  isPerson: async (key) => key === "person",
});
let server: ReturnType<typeof app>;
afterEach(() => server.close());
const headers = { "x-api-key": "person" };

describe("server", () => {
  it("accepts a message, runs it and exposes trace and metrics", async () => {
    server = app();
    const payload = { channel: "web", from: "Ana", text: "Please release S-00002" };
    const created = await server.inject({ method: "POST", url: "/runs", headers, payload });
    expect(created.statusCode).toBe(202);
    const { id } = created.json();
    await expect.poll(async () => (await server.inject({ url: `/runs/${id}`, headers })).json()).toMatchObject({
      status: "completed", steps: [{ tool: "get_sample" }, { tool: "request_status_change" }], actions: [{ status: "PENDING" }],
    });
    expect((await server.inject("/metrics")).body).toContain('agent_runs_total{status="completed"} 1');
  });

  it("refuses callers without a person's key and malformed messages", async () => {
    server = app();
    expect((await server.inject("/runs")).statusCode).toBe(401);
    expect((await server.inject({ url: "/runs", headers: { "x-api-key": "agent" } })).statusCode).toBe(401);
    expect((await server.inject({ method: "POST", url: "/runs", headers, payload: { channel: "fax" } })).statusCode).toBe(400);
    expect((await server.inject("/health")).json()).toEqual({ status: "UP", mode: "scripted" });
  });
});

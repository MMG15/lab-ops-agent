import Fastify from "fastify";
import { Counter, Histogram, Registry as Metrics, collectDefaultMetrics } from "prom-client";
import { z } from "zod";
import { CHANNELS, execute, newRun, type AgentDeps, type Run } from "./agent.ts";

const Inbound = z.strictObject({
  channel: z.enum(CHANNELS),
  from: z.string().trim().min(1).max(120),
  text: z.string().trim().min(1).max(5000),
});
const KEPT_RUNS = 200;

export interface ServerOptions extends AgentDeps {
  mode: string;
  /** Resolves whether an API key belongs to a person. Runs cost money, so they are not open to anyone. */
  isPerson(apiKey: string): Promise<boolean>;
  logger?: boolean;
}

export function buildServer(options: ServerOptions) {
  const app = Fastify({ logger: options.logger ?? false });
  const runs: Run[] = []; // newest first; a restart clears them, the registry's audit log stays

  const metrics = new Metrics();
  collectDefaultMetrics({ register: metrics });
  const finished = new Counter({ name: "agent_runs_total", help: "Finished runs", labelNames: ["status"], registers: [metrics] });
  const toolCalls = new Counter({ name: "agent_tool_calls_total", help: "Tool calls", labelNames: ["tool", "error"], registers: [metrics] });
  const tokens = new Counter({ name: "agent_tokens_total", help: "Tokens used", labelNames: ["kind"], registers: [metrics] });
  const duration = new Histogram({ name: "agent_run_seconds", help: "Run duration", buckets: [0.1, 1, 5, 15, 30, 60, 120], registers: [metrics] });

  app.get("/health", () => ({ status: "UP", mode: options.mode }));
  app.get("/metrics", async (_, reply) => reply.type(metrics.contentType).send(await metrics.metrics()));

  app.register(async (api) => {
    api.addHook("onRequest", async (request, reply) => {
      const key = request.headers["x-api-key"];
      if (typeof key !== "string" || !(await options.isPerson(key)))
        return reply.code(401).send({ detail: "Missing or unknown X-Api-Key" });
    });

    api.get("/runs", () => runs);
    api.get<{ Params: { id: string } }>("/runs/:id", async (request, reply) =>
      runs.find((r) => r.id === request.params.id) ?? reply.code(404).send({ detail: "Run not found" }));

    api.post("/runs", async (request, reply) => {
      const inbound = Inbound.safeParse(request.body);
      if (!inbound.success) return reply.code(400).send({ detail: z.prettifyError(inbound.error) });
      const run = newRun(inbound.data);
      runs.unshift(run);
      runs.splice(KEPT_RUNS);
      const stop = duration.startTimer();
      // Not awaited: the caller polls the run. execute() never rejects.
      void execute(run, options).then(() => {
        stop();
        finished.inc({ status: run.status });
        for (const s of run.steps) toolCalls.inc({ tool: s.tool, error: String(s.isError) });
        tokens.inc({ kind: "input" }, run.usage.inputTokens);
        tokens.inc({ kind: "output" }, run.usage.outputTokens);
        if (run.error) app.log.error({ run: run.id, error: run.error }, "run failed");
      });
      return reply.code(202).send(run);
    });
  });
  return app;
}

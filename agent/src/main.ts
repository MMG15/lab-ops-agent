import { ClaudeBrain } from "./brain.ts";
import { loadConfig } from "./config.ts";
import { HttpRegistry } from "./registry.ts";
import { ScriptedBrain } from "./scripted-brain.ts";
import { buildServer } from "./server.ts";

const env = process.env;
const registryUrl = env.REGISTRY_URL ?? "http://localhost:8080";
const mode = env.BRAIN ?? "scripted";
if (mode !== "scripted" && mode !== "claude") throw new Error(`BRAIN must be "scripted" or "claude", not "${mode}"`);
const config = loadConfig();

const app = buildServer({
  mode,
  brain: mode === "claude" ? new ClaudeBrain(config) : new ScriptedBrain(),
  registry: new HttpRegistry(registryUrl, env.AGENT_KEY ?? "demo-agent-key"),
  tools: config.tools,
  maxTurns: config.maxTurns,
  logger: true,
  async isPerson(key) {
    const response = await fetch(`${registryUrl}/api/me`, { headers: { "x-api-key": key }, signal: AbortSignal.timeout(5000) });
    return response.ok && ((await response.json()) as { role: string }).role !== "AGENT";
  },
});

for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => void app.close().then(() => process.exit(0)));
await app.listen({ host: "0.0.0.0", port: Number(env.PORT ?? 3000) });

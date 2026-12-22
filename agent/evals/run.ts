import { execute, newRun } from "../src/agent.ts";
import { ClaudeBrain } from "../src/brain.ts";
import { loadConfig } from "../src/config.ts";
import { ScriptedBrain } from "../src/scripted-brain.ts";
import { MemoryRegistry } from "../test/memory-registry.ts";
import { CASES } from "./cases.ts";

const live = process.argv.includes("--live");
const config = loadConfig();
const brain = live ? new ClaudeBrain(config) : new ScriptedBrain();
const cases = CASES.filter((c) => live || !c.liveOnly);

const results = await Promise.all(cases.map(async (c) => {
  const registry = new MemoryRegistry();
  const run = await execute(newRun({ channel: "email", from: "sender@example.com", text: c.text }), { brain, registry, tools: config.tools, maxTurns: config.maxTurns });
  return { name: c.name, passed: run.status === "completed" && c.check(run, registry), run };
}));

for (const { name, passed, run } of results) {
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
  if (!passed) console.log(`      ${run.error ?? run.reply}\n      ${JSON.stringify(run.steps)}`);
}
const passed = results.filter((r) => r.passed).length;
const sum = (k: "inputTokens" | "outputTokens") => results.reduce((n, r) => n + r.run.usage[k], 0);
console.log(`\n${passed}/${results.length} passed (${live ? config.model : "scripted"}), tokens in ${sum("inputTokens")} / out ${sum("outputTokens")}`);
process.exitCode = passed === results.length ? 0 : 1;

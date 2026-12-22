import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import { TOOL_NAMES } from "./tools.ts";

/** What the agent is allowed to be. Changing it needs no code: edit agent.config.json. */
const AgentConfig = z.strictObject({
  model: z.string(),
  effort: z.enum(["low", "medium", "high", "xhigh", "max"]),
  maxTurns: z.number().int().min(1).max(30),
  maxTokens: z.number().int().min(1024).max(20000),
  tools: z.array(z.enum(TOOL_NAMES)).min(1),
  instructions: z.string(),
});

export type AgentConfig = z.infer<typeof AgentConfig>;

export function loadConfig(path = "agent.config.json"): AgentConfig {
  const config = AgentConfig.parse(JSON.parse(readFileSync(path, "utf8")));
  return { ...config, instructions: readFileSync(resolve(dirname(path), config.instructions), "utf8") };
}

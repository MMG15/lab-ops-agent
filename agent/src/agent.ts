import { randomUUID } from "node:crypto";
import type { Block, Brain, Message } from "./brain.ts";
import { RegistryError, type Action, type Registry } from "./registry.ts";
import { TOOLS, type ToolName } from "./tools.ts";

export const CHANNELS = ["email", "whatsapp", "web"] as const;
export interface Inbound { channel: (typeof CHANNELS)[number]; from: string; text: string }

export interface Step { tool: string; input: unknown; output: unknown; isError: boolean; ms: number }
export interface Run extends Inbound {
  id: string;
  status: "running" | "completed" | "failed";
  steps: Step[];
  actions: Action[];
  reply: string | null;
  error: string | null;
  usage: { inputTokens: number; outputTokens: number };
  startedAt: string;
}

export interface AgentDeps {
  brain: Brain;
  registry: Registry;
  tools: readonly ToolName[];
  maxTurns: number;
}

export const newRun = (inbound: Inbound): Run => ({
  ...inbound, id: randomUUID(), status: "running", steps: [], actions: [], reply: null, error: null,
  usage: { inputTokens: 0, outputTokens: 0 }, startedAt: new Date().toISOString(),
});

/** The agent loop. It fills `run` as it goes, so the panel can show the trace while it is working. */
export async function execute(run: Run, deps: AgentDeps): Promise<Run> {
  const messages: Message[] = [{ role: "user", content: envelope(run) }];
  try {
    for (let i = 0; i < deps.maxTurns; i++) {
      const turn = await deps.brain.next(messages);
      run.usage.inputTokens += turn.inputTokens;
      run.usage.outputTokens += turn.outputTokens;

      if (turn.stopReason === "end_turn") {
        run.reply = textOf(turn.content);
        run.status = "completed";
        return run;
      }
      // Any other stop (max_tokens, refusal...) may carry half-written calls that must not run.
      if (turn.stopReason !== "tool_use") throw new Error(`The model stopped early: ${turn.stopReason}`);

      const calls = turn.content.filter((b) => b.type === "tool_use");
      const steps = await Promise.all(calls.map((c) => runTool(run, deps, c)));
      run.steps.push(...steps);
      messages.push(
        { role: "assistant", content: turn.content },
        {
          role: "user",
          content: calls.map((c, n) => ({
            type: "tool_result" as const,
            tool_use_id: c.id,
            content: steps[n]!.isError ? String(steps[n]!.output) : JSON.stringify(steps[n]!.output),
            is_error: steps[n]!.isError,
          })),
        },
      );
    }
    throw new Error(`No answer after ${deps.maxTurns} turns`);
  } catch (e) {
    run.status = "failed";
    run.error = e instanceof Error ? e.message : String(e);
    return run;
  }
}

async function runTool(run: Run, deps: AgentDeps, call: { id: string; name: string; input: unknown }): Promise<Step> {
  const started = performance.now();
  const step = (output: unknown, isError: boolean): Step =>
    ({ tool: call.name, input: call.input, output, isError, ms: Math.round(performance.now() - started) });

  if (!deps.tools.includes(call.name as ToolName)) return step(`Tool ${call.name} is not available`, true);
  const tool = TOOLS[call.name as ToolName];
  const input = tool.input.safeParse(call.input);
  if (!input.success) return step(`Invalid input: ${input.error.message}`, true);
  try {
    const output = await tool.run(deps.registry, input.data as never, `${run.id}:${call.id}`);
    if (call.name.startsWith("request_")) run.actions.push(output as Action);
    return step(output, false);
  } catch (e) {
    // The model can fix a broken rule. It cannot fix an outage, so that ends the run.
    if (e instanceof RegistryError) return step(e.message, true);
    throw e;
  }
}

function envelope({ channel, from, text }: Inbound) {
  const clean = (s: string) => s.replaceAll(/<\/?message>/gi, "");
  return `New message by ${channel} from ${clean(from)}:\n<message>\n${clean(text)}\n</message>`;
}

const textOf = (content: Block[]) => content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();

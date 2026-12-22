import type { Block, Brain, Message, Turn } from "./brain.ts";
import type { Action, Sample } from "./registry.ts";

/**
 * Offline stand-in for Claude: keyword rules, no network, no cost. It lets the whole system run in
 * CI and in a free demo. It only understands the phrasing of the demo messages.
 */
export class ScriptedBrain implements Brain {
  async next(messages: Message[]): Promise<Turn> {
    const text = firstText(messages);
    const results = toolResults(messages);
    const code = /S-\d{5,}/.exec(text)?.[0];
    const last = results.at(-1);

    if (last?.isError) return say(`I could not do it: ${last.value}`);

    if (code) {
      if (results.length === 0) return call(0, "get_sample", { code });
      if (results.length === 1) {
        const target = targetIn(text);
        const sample = last!.value as Sample;
        if (!target) return say(`Sample ${sample.code} for ${sample.client} is ${sample.status}.`);
        return call(1, "request_status_change", { code, target, reason: `Sender asked to move ${code} to ${target}` });
      }
      return say(describe(last!.value as Action));
    }

    const tests = text.match(/\b(?:WAT|SOIL|FOOD)-[A-Z0-9]+\b/g);
    if (tests) {
      const client = /client:\s*([^\n,;.]+)/i.exec(text)?.[1]?.trim();
      if (!client) return say("Which client is this sample for? I need the name before registering it.");
      if (results.length === 0) return call(0, "list_tests", {});
      if (results.length === 1) {
        const matrix = { WAT: "WATER", SOIL: "SOIL", FOOD: "FOOD" }[tests[0]!.split("-")[0]!]!;
        return call(1, "request_registration", { client, matrix, tests, reason: `New sample requested for ${client}` });
      }
      return say(describe(last!.value as Action));
    }
    return say("I can register samples, tell you their status or move them forward. Please include a sample code or the tests you need.");
  }
}

function targetIn(text: string) {
  if (/\brelease\b/i.test(text)) return "RELEASED";
  if (/\breject\b/i.test(text)) return "REJECTED";
  if (/results (are )?ready/i.test(text)) return "RESULTS_READY";
  if (/\bstart\b/i.test(text)) return "IN_ANALYSIS";
  return undefined;
}

function describe(action: Action) {
  const what = action.sampleCode ? `Sample ${action.sampleCode}` : "The registration";
  return action.status === "EXECUTED"
    ? `${what} was updated.`
    : `${what} is waiting for approval by ${action.approvers.join(" or ")} (request #${action.id}).`;
}

const turn = (content: Block[], stopReason: string): Turn => ({ content, stopReason, inputTokens: 0, outputTokens: 0 });
const say = (text: string) => turn([{ type: "text", text }], "end_turn");
const call = (n: number, name: string, input: unknown) => turn([{ type: "tool_use", id: `script_${n}`, name, input }], "tool_use");

function firstText(messages: Message[]): string {
  const content = messages[0]!.content as string;
  return /<message>([\s\S]*)<\/message>/.exec(content)?.[1] ?? content;
}

function toolResults(messages: Message[]) {
  return messages.flatMap((m) => (Array.isArray(m.content) ? m.content : [])).flatMap((b) =>
    b.type === "tool_result"
      ? [{ isError: b.is_error ?? false, value: b.is_error ? b.content : JSON.parse(b.content as string) }]
      : [],
  );
}

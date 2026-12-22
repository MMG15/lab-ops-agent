import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { Registry } from "./registry.ts";

export const TOOL_NAMES = [
  "list_tests", "find_samples", "get_sample", "request_registration", "request_status_change",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

interface Tool<S extends z.ZodType> {
  description: string;
  input: S;
  /** `key` is unique per tool call, so a retried request never creates a second action. */
  run(registry: Registry, input: z.infer<S>, key: string): Promise<unknown>;
}
const tool = <S extends z.ZodType>(t: Tool<S>) => t;

const code = z.string().describe("Sample code, e.g. S-00012");
const reason = z.string().describe("One sentence for the person who approves: what was asked and by whom");

export const TOOLS = {
  list_tests: tool({
    description: "List the tests the lab offers with their codes and matrix (WATER, SOIL or FOOD). Use it to turn what a client asks for into test codes.",
    input: z.strictObject({}),
    run: (registry) => registry.tests(),
  }),
  find_samples: tool({
    description: "List the most recent samples, optionally filtered by status. Use it when the message gives no sample code.",
    input: z.strictObject({
      status: z.enum(["ANY", "RECEIVED", "IN_ANALYSIS", "RESULTS_READY", "RELEASED", "REJECTED"]),
    }),
    run: (registry, { status }) => registry.samples(status === "ANY" ? undefined : status),
  }),
  get_sample: tool({
    description: "Get one sample with its current status.",
    input: z.strictObject({ code }),
    run: (registry, input) => registry.sample(input.code),
  }),
  request_registration: tool({
    description: "Request the registration of a new sample. All tests must belong to the given matrix.",
    input: z.strictObject({
      client: z.string().describe("Client name as given in the message"),
      matrix: z.enum(["WATER", "SOIL", "FOOD"]),
      tests: z.array(z.string()).describe("Test codes returned by list_tests"),
      reason,
    }),
    run: (registry, input, key) => registry.register(input, key),
  }),
  request_status_change: tool({
    description: "Request moving a sample to another status. Check its current status with get_sample first.",
    input: z.strictObject({
      code,
      target: z.enum(["IN_ANALYSIS", "RESULTS_READY", "RELEASED", "REJECTED"]),
      reason,
    }),
    run: (registry, input, key) => registry.changeStatus(input.code, input.target, input.reason, key),
  }),
} satisfies Record<ToolName, Tool<any>>;

export function toolDefinitions(names: readonly ToolName[]): Anthropic.Beta.BetaTool[] {
  return names.map((name) => {
    const { $schema: _, ...schema } = z.toJSONSchema(TOOLS[name].input);
    return {
      name,
      description: TOOLS[name].description,
      input_schema: schema as Anthropic.Beta.BetaTool.InputSchema,
      strict: true,
    };
  });
}

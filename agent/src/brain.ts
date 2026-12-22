import Anthropic from "@anthropic-ai/sdk";
import type { AgentConfig } from "./config.ts";
import { toolDefinitions } from "./tools.ts";

export type Message = Anthropic.Beta.BetaMessageParam;
export type Block = Anthropic.Beta.BetaContentBlockParam;

export interface Turn {
  content: Block[];
  stopReason: string | null;
  inputTokens: number;
  outputTokens: number;
}

/** Whatever decides the next step. The loop around it is the same for Claude and for the offline script. */
export interface Brain {
  next(messages: Message[]): Promise<Turn>;
}

export class ClaudeBrain implements Brain {
  private readonly tools;
  constructor(private readonly config: AgentConfig, private readonly client = new Anthropic()) {
    this.tools = toolDefinitions(config.tools);
  }

  async next(messages: Message[]): Promise<Turn> {
    const response = await this.client.beta.messages.create({
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      output_config: { effort: this.config.effort },
      system: this.config.instructions,
      tools: this.tools,
      messages,
      // The prefix (tools + system + history) only grows, so every turn after the first reads it from cache.
      cache_control: { type: "ephemeral" },
      // If a safety classifier declines, the API retries on the recommended fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    const { usage } = response;
    return {
      content: response.content as Block[], // sent back unchanged: thinking blocks must not be edited
      stopReason: response.stop_reason,
      inputTokens: usage.input_tokens + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0),
      outputTokens: usage.output_tokens,
    };
  }
}

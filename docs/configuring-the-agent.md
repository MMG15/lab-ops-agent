# Configuring the agent

## Change its settings

[`agent/agent.config.json`](../agent/agent.config.json) is checked at startup, so a typo stops the service instead of being ignored.

| Field | Meaning |
|---|---|
| `model` | Claude model ID |
| `effort` | How much the model thinks: `low` to `max`. Raise it only if the evals improve |
| `maxTurns` | Upper limit of steps per message. It bounds the cost of a run that goes wrong |
| `maxTokens` | Upper limit per response |
| `tools` | The tools it may use. Remove `request_*` for a read-only agent |
| `instructions` | The prompt file |

## Change its instructions

Edit [`agent/prompts/system.md`](../agent/prompts/system.md). Use it for how to behave: tone, when to ask, how to report.
Do not use it for what must never happen. That belongs in the registry, where no message can talk it out of it.

## Add a tool

1. Add the operation to the registry, with its rule in `ActionPolicy` if it changes something.
2. Add it to `Registry` in [`registry.ts`](../agent/src/registry.ts).
3. Describe it in [`tools.ts`](../agent/src/tools.ts): when to use it, its input as a Zod schema, and the call. The same
   schema is sent to Claude and used to check what comes back.
4. Add its name to `TOOL_NAMES` and to `agent.config.json`.
5. Add a case to [`evals/cases.ts`](../agent/evals/cases.ts).

## Check a change

Each eval case is a message plus a check on what happened in the registry, not on the exact words of the reply.

```bash
npm run eval        # offline
npm run eval:live   # with Claude, costs tokens
```

Keep the "injected approval" case passing whatever else you change.

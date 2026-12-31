import { schema as s } from "@char/mira";
import { submissionSchema } from "#/src/blog/on-weight-space-programming/breakout/session.ts";

const visibleEvents = [
  s.object({
    type: s.literal("reasoning.delta"),
    request: s.integer,
    delta: s.string,
  }),
  s.object({ type: s.literal("request.start"), request: s.integer }),
  s.object({
    type: s.literal("request.end"),
    request: s.integer,
    status: s.enum(["ok", "error", "aborted"]),
  }),
  s.object({
    type: s.literal("text.delta"),
    request: s.integer,
    delta: s.string,
  }),
  s.object({
    type: s.literal("tool-call.delta"),
    request: s.integer,
    index: s.integer,
    delta: s.string,
  }),
  s.object({
    type: s.literal("usage"),
    request: s.integer,
    inputTokens: s.integer,
    outputTokens: s.integer,
    costUsd: s.nullable(s.number),
  }),
  s.object({
    type: s.literal("tool.start"),
    callId: s.string,
    parentCallId: s.optional(s.string),
    name: s.string,
    input: s.json,
  }),
  s.object({
    type: s.literal("tool.end"),
    callId: s.string,
    parentCallId: s.optional(s.string),
    name: s.string,
    output: s.optional(s.json),
    error: s.optional(s.string),
  }),
] as const;
const event = s.union([
  ...visibleEvents,
  s.object({ type: s.literal("submission"), submission: submissionSchema }),
]);
const visibleEventSchema = s.union(visibleEvents);
export type CapturedEvent = s.Infer<typeof visibleEventSchema>;
export const recordingFields = {
  version: s.literal(1),
  modelId: s.string,
  prompt: s.optional(s.string),
  elapsedMs: s.number,
  events: s.array(s.object({ ms: s.number, event: visibleEventSchema })),
};

export const recordingSchema = s.object({
  ...recordingFields,
  status: s.enum(["running", "complete", "aborted", "error"]),
  error: s.optional(s.string),
  events: s.array(s.object({ ms: s.number, event })),
});
export type Recording = s.Infer<typeof recordingSchema>;
export type TranscriptData = Pick<Recording, "events" | "elapsedMs" | "prompt">;
export type TimedEvent = Recording["events"][number];
export type AgentEvent = TimedEvent["event"];

export function checkTimeline(
  elapsedMs: number,
  entries: readonly { ms: number }[],
) {
  let previous = 0;
  if (elapsedMs < 0) throw new Error("Invalid recording duration");
  for (const { ms } of entries) {
    if (ms < previous || ms > elapsedMs)
      throw new Error("Invalid recording timeline");
    previous = ms;
  }
}

export function parseTake<T extends TranscriptData>(
  schema: s.Schema<T>,
  input: unknown,
): T {
  const parsed = schema.validate(input);
  if (!parsed.success) throw new Error("Invalid recording");
  const take = parsed.value;
  checkTimeline(take.elapsedMs, take.events);
  return take;
}

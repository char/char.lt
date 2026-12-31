import { workerSandbox } from "@char/mira/sandbox/avril";
import type { AgentRun } from "#/src/assets/blog/on-weight-space-programming/mira/experiment.ts";
import type {
  TimedEvent,
  TranscriptData,
} from "#/src/assets/blog/on-weight-space-programming/mira/recording.ts";
import { env, rename } from "avril:std";
import { writeTextFile } from "avril:fs";
import { credentialForms } from "#/src/assets/blog/on-weight-space-programming/mira/capture.ts";

export function createRecorder(output: string, deadlineMs: number) {
  const key = env.get("OPENROUTER_KEY");
  if (!key) throw new Error("Set OPENROUTER_KEY to record a run.");
  const secrets = credentialForms(key);
  const startedAt = performance.now();
  const signal = AbortSignal.timeout(deadlineMs);
  let pending = Promise.resolve();

  function save(take: TranscriptData, path: string) {
    take.elapsedMs = performance.now() - startedAt;
    return saveRecording(path, take, secrets);
  }

  return {
    agent<Event extends TimedEvent>(
      events: Event[],
      afterEvent?: (entry: Event) => void,
    ): AgentRun<Event> {
      return {
        apiKey: key,
        startedAt,
        signal,
        sandbox: workerSandbox(),
        onEvent(entry) {
          events.push(entry);
          const { event } = entry;
          if (event.type === "request.end")
            console.log(`Request ${event.request}: ${event.status}`);
          afterEvent?.(entry);
        },
      };
    },
    checkpoint(take: TranscriptData, path: string, onError: () => void) {
      pending = pending.then(() => save(take, path)).catch(onError);
    },
    async save(take: TranscriptData) {
      await pending;
      await save(take, output);
    },
    failure(cause: unknown, maxChars = Infinity) {
      return {
        status: signal.aborted ? ("aborted" as const) : ("error" as const),
        error: signal.aborted
          ? "Recording deadline reached"
          : cause instanceof Error
            ? secrets
                .reduce(
                  (text, secret) => text.replaceAll(secret, "[redacted]"),
                  cause.message,
                )
                .slice(0, maxChars)
            : "Run failed",
      };
    },
  };
}

async function saveRecording(
  output: string,
  recording: { events: TimedEvent[] },
  secrets: string[],
) {
  const json = JSON.stringify(recording);
  const streams = new Map<string, string>();
  for (const { event } of recording.events) {
    if (!("delta" in event)) continue;
    const channel = event.type === "tool-call.delta" ? event.index : event.type;
    const stream = `${event.request}:${channel}`;
    streams.set(stream, (streams.get(stream) ?? "") + event.delta);
  }
  if (
    [json, ...streams.values()].some((text) =>
      secrets.some((secret) => text.includes(secret)),
    )
  ) {
    throw new Error("Refusing to save a recording containing a credential");
  }
  const temp = `${output}.${crypto.randomUUID()}.tmp`;
  await writeTextFile(temp, json, { mode: 0o600 });
  await rename(temp, output);
}

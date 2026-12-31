import type { Json } from "@char/mira";
import type { Sandbox } from "@char/mira/codemode";

// The guest keeps its own JS state, but only the host advances the simulation.
// Returning null ends the episode. A rejected move ends it even if the guest
// catches the tool error and tries again.
export async function runEpisode(
  sandbox: Sandbox,
  signal: AbortSignal,
  episode: {
    code: string;
    advance(action: Json): Json;
    timeout: string;
    stopped: string;
  },
): Promise<string | undefined> {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(10_000)]);
  let ended = false;
  let error: string | undefined;
  try {
    await sandbox.execute({
      code: episode.code,
      tools: ["advance"],
      storage: {},
      signal: deadline,
      async call(name, action) {
        deadline.throwIfAborted();
        if (ended || name !== "advance") throw new Error("Episode is over");
        try {
          const next = episode.advance(action);
          ended = next === null;
          return next;
        } catch (cause) {
          ended = true;
          error = cause instanceof Error ? cause.message : "Simulation failed";
          throw cause;
        }
      },
    });
    deadline.throwIfAborted();
    return ended ? error : episode.stopped;
  } catch (cause) {
    signal.throwIfAborted();
    if (error !== undefined) return error;
    if (deadline.aborted) return episode.timeout;
    return cause instanceof Error
      ? cause.message.slice(0, 400)
      : "Execution failed";
  }
}

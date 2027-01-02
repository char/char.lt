import type { Json } from "@char/mira";
import { iframeSandbox } from "@char/mira/sandbox/browser";
import { type Action, type State, step } from "./minatar-game.ts";
import { actionSchema } from "./observation.ts";

export interface PolicyHandle {
  choose(state: State): Promise<Action>;
  dispose(): void;
}

export function loadPolicy(
  source: string,
  view: (state: State) => Json,
  stop?: AbortSignal,
): Promise<PolicyHandle> {
  const controller = new AbortController();
  const signal = stop
    ? AbortSignal.any([controller.signal, stop])
    : controller.signal;
  signal.throwIfAborted();
  const ready = Promise.withResolvers<PolicyHandle>();
  let nextState = Promise.withResolvers<State | null>();
  let turn: ReturnType<typeof Promise.withResolvers<Action>> | undefined;
  const startTimer = () =>
    window.setTimeout(
      () => controller.abort(new Error("Policy timed out")),
      1500,
    );
  let timer = startTimer();

  const handle: PolicyHandle = {
    async choose(state) {
      signal.throwIfAborted();
      if (turn) throw new Error("A policy calculation is already in progress.");
      turn = Promise.withResolvers<Action>();
      timer = startTimer();
      nextState.resolve(state);
      return turn.promise;
    },
    dispose() {
      controller.abort(new Error("Policy was replaced."));
    },
  };

  // An idle guest is parked in a tool call until the player requests a move.
  void iframeSandbox()
    .execute({
      code: `
        const choose = new Function(${JSON.stringify(`"use strict";\n${source}\n;return choose;`)})();
        if (typeof choose !== "function") throw new Error("Define a choose function");
        const step = ${step.toString()};
        let input = await tools.next(null);
        while (input !== null) {
          const action = choose(input, step);
          input = await tools.next(typeof action === "string" ? action : null);
        }`,
      tools: ["next"],
      storage: {},
      signal,
      async call(_name, input) {
        window.clearTimeout(timer);
        if (!turn) {
          ready.resolve(handle);
        } else {
          const parsed = actionSchema.validate(input);
          if (!parsed.success) {
            controller.abort(
              new Error(
                "choose must return 'left', 'right', or 'noop' synchronously",
              ),
            );
            return null;
          }
          nextState = Promise.withResolvers<State | null>();
          turn.resolve(parsed.value);
          turn = undefined;
        }
        const state = await nextState.promise;
        return state && view(state);
      },
    })
    .then(
      () => controller.abort(new Error("Policy stopped unexpectedly.")),
      (error: unknown) => controller.abort(error),
    );

  function close() {
    window.clearTimeout(timer);
    nextState.resolve(null);
    ready.reject(signal.reason);
    turn?.reject(signal.reason);
  }
  signal.addEventListener("abort", close, { once: true });
  return ready.promise;
}

import { iframeSandbox } from "@char/mira/sandbox/browser";
import { type Action, type State, step } from "./minatar-game.ts";
import { actionSchema, observe } from "./observation.ts";

export interface PolicyHandle {
  choose(state: State): Promise<Action>;
  dispose(): void;
}

export function loadPolicy(
  source: string,
  options:
    { kind: "observed"; signal: AbortSignal } | { kind: "handwritten" } = {
    kind: "handwritten",
  },
): Promise<PolicyHandle> {
  const observed = options.kind === "observed";
  const signature = observed ? "choose(observation)" : "choose(state, step)";
  const setup = observed ? `"use strict";\n${source}` : source;
  const timeout = 1500;
  const firstDeadline = performance.now() + timeout;
  let firstTurn = true;
  const controller = new AbortController();
  const signal =
    options.kind === "observed"
      ? AbortSignal.any([controller.signal, options.signal])
      : controller.signal;
  signal.throwIfAborted();
  const ready = Promise.withResolvers<PolicyHandle>();
  let nextState = Promise.withResolvers<State | null>();
  let turn: ReturnType<typeof Promise.withResolvers<Action>> | undefined;
  let timer = window.setTimeout(
    () =>
      controller.abort(
        new Error(
          observed ? "Policy timed out" : "The policy took too long to start.",
        ),
      ),
    timeout,
  );

  const handle: PolicyHandle = {
    async choose(state) {
      signal.throwIfAborted();
      if (turn) throw new Error("A policy calculation is already in progress.");
      turn = Promise.withResolvers<Action>();
      timer = window.setTimeout(
        () =>
          controller.abort(
            new Error(
              observed ? "Policy timed out" : "Policy calculation timed out.",
            ),
          ),
        observed
          ? firstTurn
            ? Math.max(0, firstDeadline - performance.now())
            : timeout
          : 500,
      );
      firstTurn = false;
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
        const choose = new Function(${JSON.stringify(setup + "\n;return choose;")})();
        if (typeof choose !== "function") throw new Error("Define ${signature}");
        ${observed ? "" : `const step = ${step.toString()};`}
        let input = await tools.next(null);
        while (input !== null) {
          const action = choose(input${observed ? "" : ", step"});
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
        return state === null
          ? null
          : observed
            ? observe(state)
            : { ...state, bricks: [...state.bricks] };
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

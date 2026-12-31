import { schema as s } from "@char/mira";
import type { Sandbox } from "@char/mira/codemode";
import { start, step, type Action, type State } from "./minatar-game.ts";
import { runEpisode } from "../shared/episode.ts";
import { actionSchema, observe } from "./observation.ts";

export const horizon = 5000;
export const limits = { turns: 32, runs: 12, source: 16000 };
export const finalSeed = 1; // Odd seeds start on the right.
const rolloutSchema = s.object({
  leftFirst: s.boolean,
  actions: s.array(actionSchema, { maxItems: horizon }),
  score: s.integer,
  outcome: s.enum(["miss", "limit", "error"]),
  error: s.optional(s.string),
});
export const submissionSchema = s.object({
  source: s.string,
  rollout: rolloutSchema,
});
export type Rollout = s.Infer<typeof rolloutSchema>;
export type Submission = s.Infer<typeof submissionSchema>;

export class Session {
  state: State;
  score = 0;
  steps = 0;

  constructor(readonly leftFirst = true) {
    this.state = start(leftFirst);
  }

  advance(action: Action) {
    const { state, reward } = step(this.state, action);
    this.state = state;
    this.score += reward;
    this.steps++;
  }
}

export async function evaluate(
  source: string,
  seed: number,
  episodes: number,
  sandbox: Sandbox,
  signal: AbortSignal,
) {
  const results = [];
  for (let episode = 0; episode < episodes; episode++) {
    signal.throwIfAborted();
    // Balance the two starting sides; the seed selects their order.
    const leftFirst = ((seed + episode) & 1) === 0;
    const session = new Session(leftFirst);
    const actions: Action[] = [];
    const trace: {
      paddle: number;
      ball: number[];
      previousBall: number[];
      action: Action;
    }[] = [];
    const error = await runEpisode(sandbox, signal, {
      timeout: "Policy timed out",
      stopped: "Policy stopped before the episode ended",
      code: `
          const choose = new Function(${JSON.stringify(`"use strict";\n${source}\n;return choose;`)})();
          if (typeof choose !== "function") throw new Error("Define choose(observation)");
          let observation = ${JSON.stringify(observe(session.state))};
          while (observation !== null) {
            const action = choose(observation);
            observation = await tools.advance(typeof action === "string" ? action : null);
          }`,
      advance(input) {
        const parsed = actionSchema.validate(input);
        if (!parsed.success) {
          throw new Error(
            "choose must return 'left', 'right', or 'noop' synchronously",
          );
        }
        const { paddle, ballX, ballY, lastX, lastY } = session.state;
        const action = parsed.value;
        if (trace.length === 6) trace.shift();
        trace.push({
          paddle,
          ball: [ballX, ballY],
          previousBall: [lastX, lastY],
          action,
        });
        actions.push(action);
        session.advance(action);
        return session.state.terminal || session.steps >= horizon
          ? null
          : observe(session.state);
      },
    });
    const outcome: Rollout["outcome"] =
      error !== undefined ? "error" : session.state.terminal ? "miss" : "limit";
    const result = {
      leftFirst,
      score: session.score,
      outcome,
      ...(error === undefined ? {} : { error }),
    };
    results.push({
      rollout: { ...result, actions },
      report: {
        ...result,
        steps: session.steps,
        lastMoves: outcome === "limit" ? [] : trace,
      },
    });
  }
  return results;
}

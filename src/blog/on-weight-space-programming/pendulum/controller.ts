import type { Sandbox } from "@char/mira/codemode";
import { runEpisode } from "../shared/episode.ts";
import { advance, clipForce, dt, initial, type State } from "./physics.ts";

export const sourceLimit = 16_000;
const episodeTicks = 30 / dt;
const balanceTicks = 10 / dt;
const uprightTolerance = Math.PI / 18;
const trackLimit = 3;

export type Report = {
  outcome: "balanced" | "off track" | "timeout" | "error";
  held: number;
  seconds: number;
  finalState: State;
  closest: { seconds: number; state: State; worstAngleDeg: number };
  peakAbsX: number;
  clippedSteps: number;
  error?: string;
};

function finiteState({ x, v, a, b, wa, wb }: State): boolean {
  return [x, v, a, b, wa, wb].every(Number.isFinite);
}

function uprightError({ a, b }: State): number {
  const distance = (angle: number) => {
    const remainder = Math.abs(angle % (2 * Math.PI));
    return Math.min(remainder, 2 * Math.PI - remainder);
  };
  return Math.max(distance(a), distance(b));
}

export class Episode {
  #state: State;
  #closest: Report["closest"];
  #peakAbsX: number;
  #clippedSteps = 0;
  #ticks = 0;
  #streak = 0;
  #longest = 0;
  #outcome: Exclude<Report["outcome"], "error"> | undefined;

  constructor(from: State = initial) {
    if (!finiteState(from))
      throw new RangeError("Initial state must have six finite coordinates");
    const { x, v, a, b, wa, wb } = from;
    this.#state = { x, v, a, b, wa, wb };
    this.#closest = {
      seconds: 0,
      state: this.#state,
      worstAngleDeg: (uprightError(from) * 180) / Math.PI,
    };
    this.#peakAbsX = Math.abs(x);
    if (this.#peakAbsX > trackLimit) this.#outcome = "off track";
  }

  get state() {
    return this.#state;
  }

  get held() {
    return this.#streak * dt;
  }

  get seconds() {
    return this.#ticks * dt;
  }

  get outcome() {
    return this.#outcome;
  }

  report(error?: string): Report {
    const outcome = error === undefined ? this.#outcome : "error";
    if (outcome === undefined) {
      throw new Error("Cannot report an unfinished episode without an error");
    }
    return {
      outcome,
      seconds: this.seconds,
      held: this.#longest * dt,
      finalState: this.#state,
      closest: this.#closest,
      peakAbsX: this.#peakAbsX,
      clippedSteps: this.#clippedSteps,
      ...(error === undefined ? {} : { error }),
    };
  }

  /** Advance one control tick and return the force actually applied. */
  advance(input: number): number {
    if (this.#outcome !== undefined) throw new Error("Episode is over");
    if (!Number.isFinite(input)) throw new RangeError("Force must be finite");
    const force = clipForce(input);
    let tickPeak = Math.abs(this.#state.x);
    let tickUpright = uprightError(this.#state) <= uprightTolerance;
    const next = advance(this.#state, force, (sample) => {
      tickPeak = Math.max(tickPeak, Math.abs(sample.x));
      tickUpright &&= uprightError(sample) <= uprightTolerance;
    });
    if (!finiteState(next) || !Number.isFinite(tickPeak))
      throw new Error("Physics became non-finite");

    this.#state = next;
    this.#ticks++;
    if (force !== input) this.#clippedSteps++;
    this.#peakAbsX = Math.max(this.#peakAbsX, tickPeak);

    const worstAngleDeg = (uprightError(next) * 180) / Math.PI;
    if (worstAngleDeg < this.#closest.worstAngleDeg) {
      this.#closest = { seconds: this.seconds, state: next, worstAngleDeg };
    }
    // Credit only complete control intervals that stayed upright and on track.
    this.#streak = tickUpright && tickPeak <= trackLimit ? this.#streak + 1 : 0;
    this.#longest = Math.max(this.#longest, this.#streak);
    if (tickPeak > trackLimit) this.#outcome = "off track";
    else if (this.#streak >= balanceTicks) this.#outcome = "balanced";
    else if (this.#ticks >= episodeTicks) this.#outcome = "timeout";
    return force;
  }
}

// Small numerical differences between JS engines can turn the same sequence
// of forces into a very different trajectory. Replay the host's actual states.
export type Frame = { state: State; force: number; held: number };

export async function runController(
  source: string,
  sandbox: Sandbox,
  signal: AbortSignal,
  from: State = initial,
): Promise<{ frames: Frame[]; report: Report }> {
  signal.throwIfAborted();
  const frames: Frame[] = [];
  const episode = new Episode(from);
  let error: string | undefined;

  if (source.length > sourceLimit) {
    error = `Controller source exceeds ${sourceLimit} characters`;
  } else if (episode.outcome === undefined) {
    error = await runEpisode(sandbox, signal, {
      timeout: "Controller exceeded its 10s wall-clock limit",
      stopped: "Controller stopped before the episode ended",
      code: `
          const isFiniteNumber = Number.isFinite;
          const control = new Function(${JSON.stringify(`"use strict";\n${source}\n;return typeof control === "function" ? control : null;`)})();
          if (control === null) throw new Error("Define a synchronous control(state) function");
          let state = ${JSON.stringify(episode.state)};
          while (state !== null) {
            const force = control(state);
            state = await tools.advance(isFiniteNumber(force) ? force : null);
          }`,
      advance(input) {
        if (typeof input !== "number" || !Number.isFinite(input))
          throw new Error(
            "control(state) must return a finite number synchronously",
          );
        const force = episode.advance(input);
        frames.push({ state: episode.state, force, held: episode.held });
        return episode.outcome === undefined ? episode.state : null;
      },
    });
  }

  return { frames, report: episode.report(error) };
}

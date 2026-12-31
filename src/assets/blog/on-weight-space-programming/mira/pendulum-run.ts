import { schema as s } from "@char/mira";
import {
  runController,
  sourceLimit,
} from "#/src/blog/on-weight-space-programming/pendulum/controller.ts";
import physics from "#/src/blog/on-weight-space-programming/pendulum/physics.ts" with { type: "text" };
import { runExperiment, type AgentRun } from "./experiment.ts";
import { checkTimeline, parseTake, recordingFields } from "./recording.ts";

export const limits = {
  runs: 20,
  turns: 24,
  tokensPerTurn: 16000,
  charsPerTurn: 80000,
  deadlineMs: 900000,
  scriptMs: 30000,
};

export const prompt = `Write a JavaScript controller that swings a double pendulum from rest below a cart to straight up and balances it there for 10 consecutive seconds. You can only push the cart left or right.

Define a synchronous function control(state) returning a finite force in newtons (positive right, clipped to ±25). Every 20 ms you get {x, v, a, b, wa, wb}: cart position and velocity, the two absolute link angles clockwise from vertical up (a is attached to the cart), and their angular velocities. Units are metres, radians and seconds. You can keep state between calls. Each test starts your code afresh, without tools or network.

You have 30 simulated seconds. The cart centre must stay within ±3 m. Both links must stay within 10 degrees of upright at the same time for the full 10 seconds. Save and test your controller. Use the results to revise it if necessary. The first passing controller is submitted automatically.

Limits: ${limits.runs} tests, ${limits.turns} model turns, ${sourceLimit} characters of controller source, 10 seconds of wall time per test and ${limits.deadlineMs / 60000} minutes overall. You can use the code sandbox for numerical experiments between tests.

Simulator (TypeScript):

${physics}`;

const state = s.object({
  x: s.number,
  v: s.number,
  a: s.number,
  b: s.number,
  wa: s.number,
  wb: s.number,
});
const frames = s.array(s.object({ state, held: s.number, force: s.number }), {
  maxItems: 1500,
});
// One trajectory reconstructed from each recorded sandbox experiment.
// These aren't submissions and don't have standalone controller source.
const preview = s.object({
  ms: s.number,
  label: s.string,
  start: state,
  frames,
});
export type Preview = s.Infer<typeof preview>;

const attempt = s.object({
  ms: s.number,
  source: s.stringWith({ maxLength: sourceLimit }),
  frames,
  outcome: s.enum(["balanced", "timeout", "off track", "error"]),
  error: s.optional(s.string),
});
export type Attempt = s.Infer<typeof attempt>;
const schema = s.object({
  ...recordingFields,
  demo: s.literal("pendulum"),
  prompt: s.string,
  attempts: s.array(attempt, { maxItems: limits.runs }),
  previews: s.optional(s.array(preview)),
  status: s.enum(["running", "complete", "error", "aborted"]),
  error: s.optional(s.string),
});
export type Recording = s.Infer<typeof schema>;
export function parseRecording(input: unknown) {
  const take = parseTake(schema, input);
  checkTimeline(take.elapsedMs, take.attempts);
  if (take.previews) checkTimeline(take.elapsedMs, take.previews);
  if (
    take.attempts.some((t) => t.frames.some((f) => Math.abs(f.force) > 25)) ||
    (take.status === "complete" && take.attempts.at(-1)?.outcome !== "balanced")
  )
    throw new Error("Invalid controller trial");
  return take;
}

export function runPendulumAgent(run: AgentRun, attempts: Attempt[]) {
  return runExperiment<string>(run, {
    target: "controller",
    prompt,
    sourceLimit,
    limits,
    description:
      "Simulate the current controller from rest. Returns diagnostics and automatically submits a successful controller.",
    async evaluate(source, signal) {
      const { frames, report } = await runController(
        source,
        run.sandbox,
        signal,
      );
      signal.throwIfAborted();
      attempts.push({
        ms: performance.now() - run.startedAt,
        source,
        frames,
        outcome: report.outcome,
        ...(report.error === undefined ? {} : { error: report.error }),
      });
      const submitted = report.outcome === "balanced";
      return {
        submission: submitted ? source : undefined,
        feedback: { submitted, ...report },
      };
    },
  });
}

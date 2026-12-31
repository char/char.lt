import { modelId } from "#/src/blog/on-weight-space-programming/shared/model.ts";
import environmentSource from "#/src/blog/on-weight-space-programming/breakout/minatar-game.ts" with { type: "text" };
import {
  evaluate,
  finalSeed,
  horizon,
  limits,
  type Submission,
} from "#/src/blog/on-weight-space-programming/breakout/session.ts";
import type { TimedEvent } from "./recording.ts";
import { runExperiment, type AgentRun } from "./experiment.ts";

export { modelId };

const observation = `Define a synchronous function \`choose(observation)\` that returns \`'left'\`, \`'right'\`, or \`'noop'\`. The argument is a 10×10×4 boolean array indexed \`[row][column][channel]\` with the origin at the top left, and channels in order: paddle, current ball, previous ball, brick. Actions are not sticky. Each episode runs your code in a fresh sandbox; the environment passes only this observation, not the simulator, internal game state, step counter, seed, or score.`;

export const prompt = `Write a JavaScript Breakout policy that survives ${horizon} steps from both starting positions. When the ball reaches the bottom row, the paddle catches it if it is directly beneath the ball or one column ahead in the ball’s direction of travel; catching it ahead reverses the ball’s horizontal direction.

${observation}

Save and test your policy with the provided tools. Each episode ends on a miss or at ${horizon} steps. The first policy that survives both starts is submitted automatically.

Limits: ${limits.runs} runs, ${limits.turns} model turns, ${limits.source} characters of source, and 10 seconds per episode.

Game source:

\`\`\`ts
${environmentSource}
\`\`\``;

export function runAgent(run: AgentRun<TimedEvent>) {
  const { sandbox, startedAt, onEvent } = run;
  return runExperiment<Submission>(run, {
    target: "policy",
    prompt,
    sourceLimit: limits.source,
    limits: { ...limits, scriptMs: 120_000 },
    description: `Test the current source once from each starting side. Submits immediately if both survive ${horizon} steps; otherwise reports the failures.`,
    async evaluate(source, signal) {
      const tested = await evaluate(source, 0, 2, sandbox, signal);
      const reports = tested.map(({ report }) => report);
      if (!reports.every(({ outcome }) => outcome === "limit"))
        return { feedback: reports };
      const [{ rollout }] = await evaluate(
        source,
        finalSeed,
        1,
        sandbox,
        signal,
      );
      return {
        submission: { source, rollout },
        feedback: {
          submitted: true,
          steps: rollout.actions.length,
          score: rollout.score,
        },
      };
    },
    onSubmit({ source, rollout }, redact) {
      onEvent({
        ms: performance.now() - startedAt,
        event: {
          type: "submission",
          submission: {
            source: redact(source),
            rollout: {
              ...rollout,
              ...(rollout.error === undefined
                ? {}
                : { error: redact(rollout.error) }),
            },
          },
        },
      });
    },
  });
}

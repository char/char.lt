import type { Action, State } from "./minatar-game.ts";
import { step as gameStep } from "./minatar-game.ts";

export function choose(state: State, step: typeof gameStep): Action {
  // Follow the ball as if the paddle weren't there, until it crosses the bottom.
  function incoming(from: State) {
    let current = { ...from, paddle: -1 };
    for (let ticks = 0; ticks < 200; ticks++) {
      const next = step(current, "noop");
      if (next.state.terminal) {
        return {
          ticks: ticks + 1,
          state: current,
          spots: [current.ballX, next.state.ballX],
        };
      }
      current = next.state;
    }
    return null;
  }

  // Score the next return: how many bricks it breaks, then how close its
  // path gets to a brick that is still standing.
  function outlook(from: State) {
    let current = { ...from, paddle: -1 };
    let bricks = 0;
    let closest = Infinity;
    for (let ticks = 0; ticks < 200; ticks++) {
      const next = step(current, "noop");
      bricks += next.reward;
      next.state.bricks.forEach((there, i) => {
        if (there) {
          closest = Math.min(
            closest,
            Math.abs((i % 10) - next.state.ballX) +
              Math.abs(Math.floor(i / 10) - next.state.ballY),
          );
        }
      });
      if (next.state.terminal) break;
      current = next.state;
    }
    return bricks * 1000 - closest;
  }

  if (state.terminal) return "noop";
  const plan = incoming(state);
  if (!plan) return "noop";

  // Aligning with the incoming column or the next column both catches the
  // ball. Choose the reachable catch whose return leg looks best.
  const options = plan.spots
    .filter((spot, i) => plan.spots.indexOf(spot) === i)
    .filter((spot) => Math.abs(spot - state.paddle) <= plan.ticks)
    .map((spot) => {
      const landing = { ...plan.state, paddle: spot };
      return { spot, value: outlook(step(landing, "noop").state) };
    })
    .sort((a, b) => b.value - a.value || a.spot - state.paddle);

  if (!options.length) return "noop";
  const target = options[0].spot;
  if (target < state.paddle) return "left";
  if (target > state.paddle) return "right";
  return "noop";
}

export const initialPolicy = choose.toString();

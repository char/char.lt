import { schema } from "@char/mira";
import { actions, size, type State } from "./minatar-game.ts";

export const actionSchema = schema.enum(actions);

export function observe(state: State) {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => [
      y === size - 1 && x === state.paddle,
      y === state.ballY && x === state.ballX,
      y === state.lastY && x === state.lastX,
      state.bricks[y * size + x],
    ]),
  );
}

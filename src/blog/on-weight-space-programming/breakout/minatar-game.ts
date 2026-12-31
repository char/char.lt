// A direct port of MinAtar's Breakout environment (Young and Tian).
// https://github.com/kenjyoung/MinAtar/blob/master/minatar/environments/breakout.py
export const size = 10;

export const actions = ["noop", "left", "right"] as const;
export type Action = (typeof actions)[number];

export interface State {
  ballX: number;
  ballY: number;
  lastX: number;
  lastY: number;
  dir: 0 | 1 | 2 | 3;
  paddle: number;
  bricks: readonly boolean[];
  strike: boolean;
  terminal: boolean;
}

export function start(leftFirst: boolean): State {
  return {
    ballY: 3,
    ballX: leftFirst ? 0 : 9,
    lastX: leftFirst ? 0 : 9,
    lastY: 3,
    dir: leftFirst ? 2 : 3,
    paddle: 4,
    bricks: Array.from({ length: 100 }, (_, i) => i >= 10 && i < 40),
    strike: false,
    terminal: false,
  };
}

export function step(state: State, action: Action) {
  if (state.terminal) return { state, reward: 0 };

  let { ballX, ballY, dir, paddle, bricks, strike } = state;
  const lastX = ballX;
  const lastY = ballY;
  let reward = 0;
  let terminal = false;
  let struck = false;

  if (action === "left") paddle = Math.max(0, paddle - 1);
  else if (action === "right") paddle = Math.min(9, paddle + 1);

  let newX = ballX + (dir === 1 || dir === 2 ? 1 : -1);
  let newY = ballY + (dir === 2 || dir === 3 ? 1 : -1);

  if (newX < 0 || newX > 9) {
    newX = Math.max(0, Math.min(9, newX));
    dir = ([1, 0, 3, 2] as const)[dir];
  }
  if (newY < 0) {
    newY = 0;
    dir = ([3, 2, 1, 0] as const)[dir];
  } else if (bricks[newY * 10 + newX]) {
    struck = true;
    if (!strike) {
      reward = 1;
      strike = true;
      bricks = bricks.map((brick, i) => i !== newY * 10 + newX && brick);
      newY = lastY;
      dir = ([3, 2, 1, 0] as const)[dir];
    }
  } else if (newY === 9) {
    if (!bricks.some(Boolean)) {
      bricks = bricks.map((_, i) => i >= 10 && i < 40);
    }
    if (ballX === paddle) {
      dir = ([3, 2, 1, 0] as const)[dir];
      newY = lastY;
    } else if (newX === paddle) {
      dir = ([2, 3, 0, 1] as const)[dir];
      newY = lastY;
    } else {
      terminal = true;
    }
  }

  if (!struck) strike = false;

  return {
    state: {
      ballX: newX,
      ballY: newY,
      lastX,
      lastY,
      dir,
      paddle,
      bricks,
      strike,
      terminal,
    },
    reward,
  };
}

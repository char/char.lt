import { schema as s } from "@char/mira";
import type { Sandbox } from "@char/mira/codemode";
import { directions, mazeSize, type Cell, type Maze } from "./maze-board.ts";

export const solverLimits = {
  source: 12_000,
  visits: mazeSize ** 2,
  caseMs: 2_000,
};
const pair = s.array(s.integer, { minItems: 2, maxItems: 2 });
const solution = s.object({
  path: s.array(pair, { minItems: 2, maxItems: mazeSize ** 2 }),
  visits: s.array(pair, { maxItems: solverLimits.visits }),
});
const packet = s.union([
  solution,
  s.object({ error: s.stringWith({ maxLength: 160 }) }),
]);

export type Solution = { path: Cell[]; visits: Cell[] };
type Result = Solution | { error: string };
const same = ([r, c]: Cell, [row, column]: Cell) => r === row && c === column;

function open({ rows }: Maze, [row, column]: Cell) {
  const tile = rows[row]?.[column];
  return tile !== undefined && tile !== "#";
}

export function shortestDistance(maze: Maze) {
  const width = maze.rows[0].length;
  const index = ([r, c]: Cell) => r * width + c;
  const distance = new Int16Array(maze.rows.length * width).fill(-1);
  distance[index(maze.start)] = 0;
  const queue = [maze.start];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    const moves = distance[index(cell)];
    if (same(cell, maze.goal)) return moves;
    for (const [dr, dc] of directions) {
      const next: Cell = [cell[0] + dr, cell[1] + dc];
      if (!open(maze, next) || distance[index(next)] !== -1) continue;
      distance[index(next)] = moves + 1;
      queue.push(next);
    }
  }
  throw new Error("Maze has no route from S to G");
}

export function validateSolution(maze: Maze, value: unknown): Result {
  const parsed = packet.validate(value);
  if (!parsed.success)
    return {
      error:
        "Return a synchronous array of [row, column] integer pairs, including S and G",
    };
  const result = parsed.value;
  if ("error" in result) return result;
  const path = result.path.map(([row, column]): Cell => [row, column]);
  const visits = result.visits.map(([row, column]): Cell => [row, column]);
  if (path.length > maze.rows.length * maze.rows[0].length)
    return { error: "Path has more cells than the maze" };
  if (!same(path[0], maze.start) || !same(path.at(-1)!, maze.goal))
    return { error: "Path must start at S and end at G" };
  for (const [i, cell] of path.entries()) {
    if (maze.rows[cell[0]]?.[cell[1]] === undefined)
      return { error: `Cell ${i + 1} is out of bounds: [${cell}]` };
    if (!open(maze, cell))
      return { error: `Cell ${i + 1} crosses a wall: [${cell}]` };
    if (
      i &&
      Math.abs(cell[0] - path[i - 1][0]) +
        Math.abs(cell[1] - path[i - 1][1]) !==
        1
    ) {
      return { error: `Move ${i} must be one orthogonal step` };
    }
  }
  const moves = path.length - 1;
  const shortest = shortestDistance(maze);
  if (moves !== shortest)
    return { error: `Path takes ${moves} moves; shortest takes ${shortest}` };
  const seen = new Set<number>();
  return {
    path,
    visits: visits.filter((cell) => {
      const id = cell[0] * maze.rows[0].length + cell[1];
      if (!open(maze, cell) || seen.has(id)) return false;
      seen.add(id);
      return true;
    }),
  };
}

export async function solveMaze(
  source: string,
  maze: Maze,
  sandbox: Sandbox,
  signal: AbortSignal,
): Promise<Result> {
  signal.throwIfAborted();
  if (!source.trim() || source.length > solverLimits.source) {
    return {
      error: `Enter JavaScript source up to ${solverLimits.source.toLocaleString()} characters`,
    };
  }
  const timeout = AbortSignal.timeout(solverLimits.caseMs);
  try {
    const result = await sandbox.execute({
      code: `
        const rows = ${JSON.stringify(maze.rows)};
        const open = rows.slice();
        const height = open.length, width = open[0].length;
        const visits = [];
        const seen = new Set();
        const has = seen.has.bind(seen), add = seen.add.bind(seen);
        const integer = Number.isInteger, array = Array.isArray;
        const define = Object.defineProperty, setPrototype = Object.setPrototypeOf;
        const cleanArray = (array) => setPrototype(array, null);
        cleanArray(visits);
        const fail = (error) => ({ __proto__: null, error });
        define(globalThis, "visit", { value(row, column) {
          if (visits.length >= ${solverLimits.visits} || !integer(row) || !integer(column)) return;
          if (row < 0 || row >= height || column < 0 || column >= width || open[row][column] === "#") return;
          const id = row * width + column;
          if (!has(id)) {
            add(id);
            define(visits, visits.length, { value: cleanArray([row, column]), enumerable: true });
          }
        } });
        let loadSolver;
        try {
          loadSolver = new Function(${JSON.stringify(`"use strict";\n${source}\n;return typeof solve === "function" ? solve : null;`)});
        } catch { return fail("Invalid JavaScript syntax"); }
        try {
          const solve = loadSolver();
          if (!solve) return fail("Define a function named solve(maze)");
          const answer = solve(rows);
          if (!array(answer)) return fail("solve must return a path array synchronously");
          const size = answer.length;
          if (!integer(size) || size < 2 || size > ${maze.rows.length * maze.rows[0].length}) return fail("Path must include both endpoints and fit in the maze");
          // Copy only bounded scalar pairs out of guest-owned objects.
          const path = cleanArray([]);
          for (let i = 0; i < size; i++) {
            const cell = answer[i];
            if (!array(cell) || cell.length !== 2) return fail("Path cells must be [row, column] pairs");
            const row = cell[0], column = cell[1];
            if (!integer(row) || !integer(column)) return fail("Path coordinates must be integers");
            define(path, i, { value: cleanArray([row, column]), enumerable: true });
          }
          return { __proto__: null, path, visits };
        } catch { return fail("Solver threw an error"); }
      `,
      tools: [],
      storage: {},
      signal: AbortSignal.any([timeout, signal]),
      async call() {
        throw new Error("The solver has no tools");
      },
    });
    return validateSolution(maze, result.value);
  } catch {
    signal.throwIfAborted();
    return {
      error: timeout.aborted ? "Solver timed out" : "Solver sandbox failed",
    };
  }
}

export const mazeSize = 30;
export const initialMazeSeed = 20261230;
export type Cell = [row: number, column: number];
export const directions: readonly Cell[] = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];

type Maze = { rows: readonly string[]; start: Cell; goal: Cell };

export function makeMaze(rows: readonly string[]): Maze {
  if (
    !rows.length ||
    rows.length > mazeSize ||
    !rows[0].length ||
    rows[0].length > mazeSize ||
    rows.some((row) => row.length !== rows[0].length || /[^#.SG]/.test(row))
  ) {
    throw new Error("Expected a rectangular ASCII maze, at most 30×30");
  }
  const starts: Cell[] = [];
  const goals: Cell[] = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "S") starts.push([r, c]);
      if (row[c] === "G") goals.push([r, c]);
    }
  });
  if (starts.length !== 1 || goals.length !== 1)
    throw new Error("Expected one S and one G");
  return { rows, start: starts[0], goal: goals[0] };
}
export type { Maze };

export function generateMaze(seed: number, shortcuts = 18): Maze {
  let state = seed >>> 0;
  function pick(count: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 0x100000000) * count);
  }
  const grid = Array.from({ length: mazeSize }, () =>
    Array<string>(mazeSize).fill("#"),
  );
  // Carve a spanning tree on odd coordinates, then open cross-links between corridors.
  const edge = mazeSize - 3;
  const stack: Cell[] = [[1, 1]];
  grid[1][1] = ".";
  while (stack.length) {
    const [r, c] = stack.at(-1)!;
    const next = directions.filter(
      ([dr, dc]) =>
        grid[r + 2 * dr]?.[c + 2 * dc] === "#" &&
        r + 2 * dr > 0 &&
        r + 2 * dr <= edge &&
        c + 2 * dc > 0 &&
        c + 2 * dc <= edge,
    );
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [dr, dc] = next[pick(next.length)];
    grid[r + dr][c + dc] = grid[r + 2 * dr][c + 2 * dc] = ".";
    stack.push([r + 2 * dr, c + 2 * dc]);
  }
  const links: Cell[] = [];
  for (let r = 1; r <= edge; r++) {
    for (let c = r % 2 ? 2 : 1; c <= edge; c += 2) {
      if (grid[r][c] === "#") links.push([r, c]);
    }
  }
  for (let i = 0; i < shortcuts && links.length; i++) {
    const [[r, c]] = links.splice(pick(links.length), 1);
    grid[r][c] = ".";
  }
  // Keep a one-cell perimeter on two sides and vary which sides have spare room.
  grid[1][1] = "S";
  grid[edge][edge] = "G";
  if (pick(2)) grid.reverse();
  if (pick(2)) for (const row of grid) row.reverse();
  if (pick(2)) {
    grid.forEach((row) =>
      row.forEach((cell, c) => {
        if (cell === "S" || cell === "G") row[c] = cell === "S" ? "G" : "S";
      }),
    );
  }
  return makeMaze(grid.map((row) => row.join("")));
}

export const initialMaze = generateMaze(initialMazeSeed);

export function wallPath({ rows }: Maze) {
  return rows
    .flatMap((row, r) =>
      Array.from(
        row.matchAll(/#+/g),
        (wall) => `M${wall.index} ${r}h${wall[0].length}v1h-${wall[0].length}z`,
      ),
    )
    .join("");
}

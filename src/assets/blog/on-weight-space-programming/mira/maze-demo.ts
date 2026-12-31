import { playerControls } from "../player.ts";
import { connectAgent } from "./live.ts";
import { iframeSandbox } from "@char/mira/sandbox/browser";
import {
  generateMaze,
  initialMaze,
  initialMazeSeed,
  wallPath,
} from "#/src/blog/on-weight-space-programming/maze/maze-board.ts";
import {
  solveMaze,
  solverLimits,
  type Solution,
} from "#/src/blog/on-weight-space-programming/maze/maze-solver.ts";
import { parseMazeRecording } from "./maze-recording.ts";
import { prompt, runMazeAgent } from "./maze-run.ts";

const demo = document.querySelector<HTMLElement>("#wsp-maze")!;
const board = demo.querySelector<SVGSVGElement>(".maze-board")!;
const walls = board.querySelector(".maze-walls")!;
const visits = board.querySelector(".maze-visits")!;
const path = board.querySelector(".maze-path")!;
const legend = demo.querySelector<HTMLElement>("[data-maze-legend]")!;
const status = demo.querySelector<HTMLElement>("[data-maze-status]")!;
const { root, play, rewind, speed, showPlaying } = playerControls(demo, "maze");
const newMaze = root.querySelector<HTMLButtonElement>("[data-new-maze]")!;
const editor = demo.querySelector("textarea")!;
const editorLabel = demo.querySelector("[data-solver-label]")!;
const load = demo.querySelector<HTMLButtonElement>("[data-load-solver]")!;

let maze = initialMaze;
let seed = initialMazeSeed;
let source = "";
let sourceLabel = "Solver";
let loadedLocally = false;
let evaluation: AbortController | undefined;
let canReplaySolver = false;
let error: string | undefined;
const autoplayLimit = 10;
let solved = 0;
let playing = false;
let previous = 0;
let elapsed = 0;
let frame = 0;
let animation:
  | {
      moves: number;
      visits: string[];
      path: string[];
      visitMs: number;
      pathMs: number;
    }
  | undefined;

function updateStatus() {
  showPlaying(playing);
  rewind.disabled = !evaluation && !animation && !error;
  let message = "Ready";
  if (error) message = `Solver error: ${error}`;
  else if (evaluation) message = playing ? "Solving…" : "Paused (solving…)";
  else if (animation) {
    const { moves, visitMs, pathMs } = animation;
    const length = `${moves} ${moves === 1 ? "move" : "moves"}`;
    if (!playing && elapsed < visitMs + pathMs) message = `Paused (${length})`;
    else if (elapsed < visitMs)
      message = `Showing reported visits (${length} to goal)`;
    else message = `Shortest path (${length})`;
  }
  if (status.textContent !== message) status.textContent = message;
}

function reset(completed = 0) {
  solved = completed;
  evaluation?.abort();
  evaluation = undefined;
  animation = undefined;
  error = undefined;
  playing = false;
  elapsed = 0;
  cancelAnimationFrame(frame);
  visits.removeAttribute("d");
  path.removeAttribute("points");
  legend.hidden = true;
  updateStatus();
}

function animate(now: number) {
  if (!playing || !animation) return;
  const { visitMs, pathMs } = animation;
  const finishedAt = visitMs + pathMs;
  const wasFinished = elapsed >= finishedAt;
  elapsed += Math.max(0, now - previous) * Number(speed.value);
  previous = now;
  if (wasFinished) {
    if (elapsed >= finishedAt + 750) advanceMaze();
    else frame = requestAnimationFrame(animate);
    return;
  }
  const visited = visitMs
    ? Math.floor(animation.visits.length * Math.min(1, elapsed / visitMs))
    : 0;
  const traced = Math.max(0, Math.min(1, (elapsed - visitMs) / pathMs));
  if (visited)
    visits.setAttribute("d", animation.visits.slice(0, visited).join(""));
  if (traced > 0)
    path.setAttribute(
      "points",
      animation.path
        .slice(0, 1 + Math.floor(traced * animation.moves))
        .join(" "),
    );
  if (elapsed >= finishedAt) {
    solved++;
    if (solved === autoplayLimit) playing = false;
  }
  if (playing) frame = requestAnimationFrame(animate);
  updateStatus();
}

function beginAnimation(result: Solution) {
  animation = {
    moves: result.path.length - 1,
    visits: result.visits.map(
      ([r, c]) => `M${c + 0.23} ${r + 0.23}h.54v.54h-.54z`,
    ),
    path: result.path.map(([r, c]) => `${c + 0.5},${r + 0.5}`),
    visitMs: Math.min(700, result.visits.length * 3.8),
    pathMs: Math.min(1000, (result.path.length - 1) * 11),
  };
  legend.hidden = !result.visits.length;
  previous = performance.now();
  if (playing) frame = requestAnimationFrame(animate);
}

async function evaluate() {
  const job = new AbortController();
  evaluation = job;
  updateStatus();
  const result = await solveMaze(
    source,
    maze,
    iframeSandbox(),
    job.signal,
  ).catch(() => ({ error: "Solver interrupted" }));
  if (evaluation !== job) return;
  evaluation = undefined;
  if ("error" in result) {
    error = result.error;
    playing = false;
  } else beginAnimation(result);
  updateStatus();
}

function playMaze() {
  if (playing) return;
  if (solved === autoplayLimit) advanceMaze();
  if (error) reset();
  playing = true;
  if (animation) {
    previous = performance.now();
    frame = requestAnimationFrame(animate);
  } else if (!evaluation) void evaluate();
  updateStatus();
}

play.onclick = () => {
  if (!playing) playMaze();
  else {
    playing = false;
    cancelAnimationFrame(frame);
    updateStatus();
  }
};
rewind.onclick = () => reset();
speed.onchange = () => {
  previous = performance.now();
};
function advanceMaze() {
  const resume = playing;
  reset(resume ? solved : 0);
  // Any different generated seed can be solved with the same loaded source.
  const next = crypto.getRandomValues(new Uint32Array(1))[0];
  seed = next === seed ? (seed + 1) >>> 0 : next;
  maze = generateMaze(seed);
  walls.setAttribute("d", wallPath(maze));
  for (const endpoint of ["start", "goal"] as const) {
    const node = board.querySelector(`[data-endpoint="${endpoint}"]`)!;
    node.setAttribute("x", String(maze[endpoint][1] + 0.5));
    node.setAttribute("y", String(maze[endpoint][0] + 0.5));
  }
  if (resume) playMaze();
}
newMaze.onclick = advanceMaze;
newMaze.disabled = false;

function updateEditor() {
  const edited = editor.value !== source.replace(/\r\n?/g, "\n");
  editorLabel.textContent = edited ? "Edited solver" : sourceLabel;
  load.disabled = editor.readOnly || !edited;
}

function loadSource(value: string, label: string, keepEdits = false) {
  if (!keepEdits || editor.value === source.replace(/\r\n?/g, "\n"))
    editor.value = value;
  source = value;
  play.disabled = speed.disabled = false;
  sourceLabel = label;
  reset();
  updateEditor();
}

connectAgent(demo, {
  kind: "maze",
  prompt,
  onPlayed() {
    if (canReplaySolver) playMaze();
  },
  updateEditor,
  load(input) {
    const take = parseMazeRecording(input);
    if (take.status !== "complete") throw new Error("Recording incomplete");
    canReplaySolver = true;
    if (!loadedLocally)
      loadSource(take.submission.source, "Recorded solver", true);
    return take;
  },
  unavailable() {
    demo.querySelector("[data-metrics]")!.textContent = "Recording unavailable";
  },
  async generate(run) {
    canReplaySolver = false;
    const submission = await runMazeAgent(run);
    loadSource(submission.source, "Submitted solver");
    canReplaySolver = true;
    return `Solver submitted: ${submission.developmentCases + submission.blindCases} cases passed`;
  },
});

editor.value = source;
editor.oninput = () => updateEditor();
load.onclick = () => {
  if (editor.readOnly) return;
  if (!editor.value.trim() || editor.value.length > solverLimits.source) {
    reset();
    error = `Enter a JavaScript solver of at most ${solverLimits.source.toLocaleString()} characters.`;
    updateStatus();
    return;
  }
  loadedLocally = true;
  loadSource(editor.value, "Local solver");
  play.focus();
};
updateEditor();
updateStatus();

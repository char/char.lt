import { iframeSandbox } from "@char/mira/sandbox/browser";
import {
  dt,
  initial,
  length,
  type State,
} from "#/src/blog/on-weight-space-programming/pendulum/physics.ts";
import {
  type Frame,
  runController,
} from "#/src/blog/on-weight-space-programming/pendulum/controller.ts";
import { playerControls } from "../player.ts";
import { connectAgent } from "./live.ts";
import {
  parseRecording,
  prompt,
  runPendulumAgent,
  type Attempt,
  type Preview,
} from "./pendulum-run.ts";

const demo = document.querySelector<HTMLElement>("#wsp-pendulum")!;
const scene = demo.querySelector<SVGSVGElement>(".pendulum-scene")!;
const cart = scene.querySelector("[data-cart]")!;
const links = scene.querySelector("[data-links]")!;
const inner = scene.querySelector<SVGGElement>("[data-joint=a]")!;
const outer = scene.querySelector<SVGGElement>("[data-joint=b]")!;
const time = demo.querySelector("[data-time]")!;
const held = demo.querySelector("[data-held]")!;
const force = demo.querySelector("[data-force]")!;
const status = demo.querySelector("[data-result]")!;
const { play, rewind, speed, showPlaying } = playerControls(demo, "pendulum");
const history = demo.querySelector<HTMLElement>("[data-history]")!;
const editor = demo.querySelector("textarea")!;
const codeLabel = demo.querySelector("[data-code-label]")!;
const test = demo.querySelector<HTMLButtonElement>("[data-test]")!;

const radius = 100 * length;
let state = initial;
let from = initial;
let frames: Frame[] = [];
let result = "";
let preview: Preview | undefined;
let controllerSpeed = speed.value;
speed.onchange = () => {
  if (!preview) controllerSpeed = speed.value;
};
let index = 0;
let frame = 0;
let playing = false;
let previous = 0;
let elapsed = 0;
let job: AbortController | undefined;

function draw() {
  const sample = frames[index - 1];
  state = sample?.state ?? from;
  const { x, a, b } = state;
  const ax = radius * Math.sin(a);
  const ay = -radius * Math.cos(a);
  const bx = ax + radius * Math.sin(b);
  const by = ay - radius * Math.cos(b);
  cart.setAttribute("transform", `translate(${100 * x} 0)`);
  links.setAttribute("d", `M0 0L${ax} ${ay}L${bx} ${by}`);
  inner.setAttribute("transform", `translate(${ax} ${ay})`);
  outer.setAttribute("transform", `translate(${bx} ${by})`);
  inner.setAttribute(
    "aria-valuenow",
    String(Math.round((Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI)),
  );
  outer.setAttribute(
    "aria-valuenow",
    String(Math.round((Math.atan2(Math.sin(b), Math.cos(b)) * 180) / Math.PI)),
  );
  time.textContent = `${(index * dt).toFixed(1)} / 30 s`;
  held.textContent = `Upright: ${(sample?.held ?? 0).toFixed(2)} / 10 s`;
  force.textContent = `${(sample?.force ?? 0).toFixed(1)} N`;
}

function setPlaying(next: boolean) {
  cancelAnimationFrame(frame);
  playing = next;
  showPlaying(playing);
  if (playing) {
    status.textContent = preview ? `Preview: ${preview.label}` : "";
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

function tick(now: number) {
  elapsed += Math.max(0, now - previous) * Number(speed.value);
  previous = now;
  index = Math.min(frames.length, Math.floor(elapsed / (dt * 1000)));
  draw();
  if (index === frames.length) {
    setPlaying(false);
    status.textContent = result;
  } else frame = requestAnimationFrame(tick);
}

function reset(start: State, experiment?: Preview) {
  preview = experiment;
  speed.value = preview ? "10" : controllerSpeed;
  job?.abort();
  job = undefined;
  setPlaying(false);
  from = start;

  index = elapsed = 0;
  play.disabled = false;
  status.textContent = preview ? `Preview: ${preview.label}` : "";
  draw();
}

function replay(
  start: State,
  trial: Pick<Attempt, "frames" | "outcome" | "error">,
  autoplay: boolean,
) {
  frames = trial.frames;
  result =
    trial.error ??
    {
      balanced: "Balanced for 10 seconds",
      "off track": "Cart left the track",
      timeout: "Time’s up",
      error: "Controller failed",
    }[trial.outcome];
  reset(start);
  if (!frames.length) status.textContent = result;
  else if (autoplay) setPlaying(true);
}

async function simulate(start: State) {
  frames = [];
  reset(start);
  const controller = new AbortController();
  job = controller;
  play.disabled = true;
  status.textContent = "Simulating…";
  try {
    const { frames, report } = await runController(
      editor.value,
      iframeSandbox(),
      controller.signal,
      start,
    );
    if (!controller.signal.aborted) replay(start, { frames, ...report }, true);
  } catch {
    if (controller.signal.aborted) return;
    reset(start);
    status.textContent = "Simulation interrupted";
  }
}

play.onclick = () => {
  if (!frames.length) void simulate(from);
  else {
    if (index === frames.length) reset(from, preview);
    setPlaying(!playing);
  }
};
rewind.onclick = () => reset(from, preview);
speed.disabled = rewind.disabled = test.disabled = false;
test.onclick = () => void simulate(initial);
// A perturbation starts a fresh controller at the new pose, not a scored test.
for (const [joint, key] of [
  [inner, "a"],
  [outer, "b"],
] as const) {
  let drag: State | undefined;
  joint.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    joint.setPointerCapture(event.pointerId);
    drag = state;
    frames = [];
    reset(drag);
  };
  joint.onpointermove = (event) => {
    if (!drag || !joint.hasPointerCapture(event.pointerId)) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      scene.getScreenCTM()!.inverse(),
    );
    const x = 100 * drag.x + (key === "a" ? 0 : radius * Math.sin(drag.a));
    const y = key === "a" ? 0 : -radius * Math.cos(drag.a);
    const angle = Math.atan2(point.x - x, y - point.y);
    reset({ ...drag, [key]: angle, [key === "a" ? "wa" : "wb"]: 0 });
  };
  joint.onlostpointercapture = () => {
    if (!drag) return;
    drag = undefined;
    void simulate(from);
  };
  joint.onkeydown = (event) => {
    if (
      !["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"].includes(event.key)
    )
      return;
    event.preventDefault();
    const sign =
      event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 1;
    void simulate({
      ...state,
      [key]: state[key] + (sign * Math.PI) / 36,
      [key === "a" ? "wa" : "wb"]: 0,
    });
  };
}

let attempts: Attempt[] = [];
let previews: Preview[] = [];
let cursor: Attempt | Preview | undefined;
let editorDirty = false;

function showAttempt(attempt: Attempt, autoplay: boolean) {
  if (attempt.outcome === "balanced" && !editorDirty) {
    editor.value = attempt.source;
    codeLabel.textContent = "Submitted controller code";
  }
  replay(initial, attempt, autoplay);
}

editor.oninput = () => {
  editorDirty = true;
  codeLabel.textContent = "Edited controller";
};
connectAgent(demo, {
  kind: "pendulum",
  prompt,
  onPlayed() {
    if (cursor && "source" in cursor && !playing) showAttempt(cursor, true);
  },
  onPosition(ms, running) {
    const attempt = attempts.findLast((entry) => entry.ms <= ms);
    const experiment = previews.findLast((entry) => entry.ms <= ms);
    const next =
      experiment && (!attempt || experiment.ms > attempt.ms)
        ? experiment
        : attempt;
    if (cursor === next) return;
    cursor = next;
    if (next && "source" in next) {
      showAttempt(next, running);
      if (running && next.outcome !== "balanced") speed.value = "10";
    } else if (next) {
      frames = next.frames;
      reset(next.start, next);
      result = `Preview: ${next.label}`;
      if (Math.abs(frames.at(-1)?.state.x ?? 0) > 3) result += " (off track)";
      if (running) setPlaying(true);
    } else {
      frames = [];
      reset(initial);
    }
  },
  updateEditor() {
    test.disabled = editor.readOnly;
    if (!editor.readOnly) return;
    attempts = [];
    previews = [];
    cursor = undefined;
    history.hidden = false;
    editorDirty = false;
    frames = [];
    reset(initial);
  },
  async generate(run) {
    await runPendulumAgent(run, attempts);
    return "Controller submitted";
  },
  load(input) {
    const take = parseRecording(input);
    attempts = take.attempts;
    previews = take.previews ?? [];
    history.hidden = false;
    const last = attempts.at(-1);
    if (last) showAttempt(last, false);
    return take;
  },
  unavailable() {
    status.textContent = "Recording unavailable";
  },
});
editor.value = `// This moves the cart but doesn't balance the pendulum.
// Return a force in newtons, from -25 to 25.
function control({x, v}) {
  return 25 * (1 - x) - 6 * v;
}`;
reset(initial);
status.textContent = "Drag either weight or use the arrow keys.";

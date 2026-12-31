import { Session } from "#/src/blog/on-weight-space-programming/breakout/session.ts";
import { playerControls, stepScheduler } from "./player.ts";
import {
  type Action,
  size,
} from "#/src/blog/on-weight-space-programming/breakout/minatar-game.ts";
import {
  loadPolicy,
  type PolicyHandle,
} from "#/src/blog/on-weight-space-programming/breakout/policy-sandbox.ts";
import { boardRenderer } from "#/src/blog/on-weight-space-programming/breakout/board.ts";
import { enableIndentation } from "#/src/blog/on-weight-space-programming/shared/indent.ts";

const demo = document.querySelector("#wsp-breakout")!;
const board = demo.querySelector<HTMLDivElement>(".breakout-board")!;
const renderBoard = boardRenderer(board);
const status = demo.querySelector("[role=status]")!;
const count = demo.querySelector("[data-count]")!;
const {
  play: playButton,
  rewind,
  speed,
  showPlaying,
} = playerControls(demo, "game");
const switchMode = demo.querySelector<HTMLButtonElement>("[data-switch-mode]")!;
const policyDetails = demo.querySelector("details")!;
const policyEditor =
  demo.querySelector<HTMLTextAreaElement>("#breakout-policy")!;
const policyStatus = demo.querySelector("[data-policy-status]")!;
const applyButton = demo.querySelector<HTMLButtonElement>(
  "[data-apply-policy]",
)!;
const restoreButton = demo.querySelector<HTMLButtonElement>(
  "[data-restore-policy]",
)!;

const initialSource = policyEditor.value;

type Mode = "auto" | "manual";
type Phase = "ready" | "paused" | "running" | "missed" | "error";
let mode: Mode = "auto";
let phase: Phase = "ready";
const scheduler = stepScheduler(() => 110 / Number(speed.value));
let session = new Session();
let held: Action | null = null;
let pending: Action | null = null;
let pointerTarget: number | null = null;
let policy: PolicyHandle | null = null;
let applyTicket = 0;
let loadingPolicy = false;
let tickBusy = false;
let runId = 0;

function showPolicyMessage(message: string, error = false) {
  policyStatus.textContent = message;
  policyStatus.toggleAttribute("data-error", error);
  if (error) policyDetails.open = true;
}

async function applyPolicy(announce = true) {
  const ticket = ++applyTicket;
  loadingPolicy = true;
  if (announce) showPolicyMessage("Checking…");
  try {
    const candidate = await loadPolicy(policyEditor.value);
    if (ticket !== applyTicket) {
      candidate.dispose();
      return;
    }
    const previous = policy;
    policy = candidate;
    previous?.dispose();
    if (announce) showPolicyMessage("Applied");
  } catch (error) {
    if (ticket !== applyTicket) return;
    if (announce) {
      showPolicyMessage(
        `Couldn't apply policy: ${(error as Error).message}`,
        true,
      );
    }
  } finally {
    if (ticket === applyTicket) loadingPolicy = false;
  }
}

function draw() {
  renderBoard(session.state);
  const { score } = session;
  count.textContent = `${score} brick${score === 1 ? "" : "s"}`;
}

function syncTimer() {
  scheduler.restart();
  if (phase === "running") scheduler.schedule(tick);
}

function setPhase(next: Phase) {
  phase = next;
  runId++;
  syncTimer();
  held = pending = null;
  pointerTarget = null;
  const running = phase === "running";
  showPlaying(running);
  rewind.disabled = phase === "ready";
  switchMode.textContent =
    mode === "auto" ? "Play manually (arrow keys)" : "Autoplay";
  board.toggleAttribute(
    "data-steering",
    phase === "running" && mode === "manual",
  );
  status.textContent = {
    ready: mode === "auto" ? "Ready" : "Manual play ready",
    paused: "Paused",
    running: mode === "auto" ? "Autoplay" : "Manual play (arrow keys or drag)",
    missed: "Ball missed",
    error: "Policy error. Check the editor below and apply a fix.",
  }[phase];
}

async function tick() {
  scheduler.schedule(tick);
  if (tickBusy) return;
  tickBusy = true;
  const currentRun = runId;
  let handle: PolicyHandle | null = null;
  try {
    let action: Action = "noop";
    if (mode === "manual") {
      if (held || pending) {
        action = held ?? pending!;
        pending = null;
      } else if (pointerTarget !== null) {
        action =
          pointerTarget < session.state.paddle
            ? "left"
            : pointerTarget > session.state.paddle
              ? "right"
              : "noop";
      }
    } else {
      handle = policy;
      if (!handle) return;
      action = await handle.choose(session.state);
      if (currentRun !== runId || handle !== policy) {
        return;
      }
    }

    session.advance(action);
    if (session.state.terminal) setPhase("missed");
    draw();
  } catch (error) {
    if (currentRun !== runId || (handle && handle !== policy)) return;
    if (handle) {
      handle.dispose();
      if (policy === handle) policy = null;
    }
    setPhase("error");
    showPolicyMessage(`Policy stopped: ${(error as Error).message}`, true);
  } finally {
    tickBusy = false;
  }
}

function resetBoard() {
  session = new Session();
  setPhase("ready");
  draw();
}

function play(nextMode: Mode) {
  if (phase === "missed") resetBoard();
  mode = nextMode;
  setPhase("running");
  if (mode === "manual") board.focus({ preventScroll: true });
  else if (!policy && !loadingPolicy) void applyPolicy();
}

playButton.disabled = speed.disabled = false;
playButton.onclick = () => {
  if (phase === "running") setPhase("paused");
  else play(mode);
};
switchMode.onclick = () => play(mode === "auto" ? "manual" : "auto");
rewind.onclick = resetBoard;
speed.onchange = syncTimer;
applyButton.addEventListener("click", () => void applyPolicy());
restoreButton.addEventListener("click", () => {
  policyEditor.value = initialSource;
  void applyPolicy();
});
enableIndentation(policyEditor);
policyEditor.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    void applyPolicy();
  }
});
board.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  if (mode !== "manual" || phase !== "running") return;
  held = event.key === "ArrowLeft" ? "left" : "right";
  pending = held;
});
board.addEventListener("keyup", () => {
  held = null;
});
board.addEventListener("blur", () => {
  held = null;
});
board.addEventListener("pointerdown", (event) => {
  if (mode !== "manual" || phase !== "running" || !event.isPrimary) return;
  board.setPointerCapture(event.pointerId);
  steer(event);
});
board.addEventListener("pointermove", (event) => {
  if (event.isPrimary && event.buttons) steer(event);
});
board.addEventListener("pointerup", () => {
  pointerTarget = null;
});
board.addEventListener("pointercancel", () => {
  pointerTarget = null;
});

function steer(event: PointerEvent) {
  if (mode !== "manual" || phase !== "running") return;
  const { left, width } = board.getBoundingClientRect();
  pointerTarget = Math.max(
    0,
    Math.min(size - 1, Math.floor(((event.clientX - left) / width) * size)),
  );
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden && phase === "running") setPhase("paused");
});

board.tabIndex = 0;
board.setAttribute("role", "group");
demo.querySelector(".breakout-controls")!.removeAttribute("hidden");
demo.querySelector(".policy-actions")!.removeAttribute("hidden");
void applyPolicy(false);

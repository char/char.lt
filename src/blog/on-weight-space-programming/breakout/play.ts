import { Session } from "./session.ts";
import { playerControls, stepScheduler } from "../shared/player.ts";
import { loadPolicy, type PolicyHandle } from "./policy-sandbox.ts";
import { boardRenderer } from "./board.ts";
import { enableIndentation } from "../shared/indent.ts";

const demo = document.querySelector("#wsp-breakout")!;
const renderBoard = boardRenderer(demo);
const status = demo.querySelector("[role=status]")!;
const count = demo.querySelector("[data-count]")!;
const { play, rewind, speed, showPlaying } = playerControls(demo, "game");
const policyDetails = demo.querySelector("details")!;
const editor = demo.querySelector("textarea")!;
const policyStatus = demo.querySelector("[data-policy-status]")!;
const apply = demo.querySelector<HTMLButtonElement>("[data-apply-policy]")!;
const restore = demo.querySelector<HTMLButtonElement>("[data-restore-policy]")!;

type Phase = "Ready" | "Playing" | "Paused" | "Ball missed" | "Policy error";
let phase: Phase = "Ready";
let session = new Session();
let policy: PolicyHandle | undefined;
let applyTicket = 0;
let choosing = false;
const scheduler = stepScheduler(() => 110 / Number(speed.value));

function showPolicyMessage(message: string, error = false) {
  policyStatus.textContent = message;
  policyStatus.toggleAttribute("data-error", error);
  if (error) policyDetails.open = true;
}

async function applyPolicy() {
  const ticket = ++applyTicket;
  showPolicyMessage("Checking…");
  try {
    const candidate = await loadPolicy(editor.value, (state) => ({
      ...state,
      bricks: [...state.bricks],
    }));
    if (ticket !== applyTicket) return candidate.dispose();
    const previous = policy;
    policy = candidate;
    previous?.dispose();
    showPolicyMessage("Applied");
  } catch (error) {
    if (ticket !== applyTicket) return;
    showPolicyMessage(
      `Couldn't apply policy: ${(error as Error).message}`,
      true,
    );
  }
}

function draw() {
  renderBoard(session.state);
  const { score } = session;
  count.textContent = `${score} brick${score === 1 ? "" : "s"}`;
}

function syncTimer() {
  scheduler.restart();
  if (phase === "Playing") scheduler.schedule(tick);
}

function setPhase(next: Phase) {
  phase = next;
  status.textContent = phase;
  showPlaying(phase === "Playing");
  rewind.disabled = phase === "Ready";
  syncTimer();
}

async function tick() {
  scheduler.schedule(tick);
  if (choosing || !policy) return;
  choosing = true;
  const current = { policy, session };
  try {
    const action = await current.policy.choose(current.session.state);
    if (
      phase !== "Playing" ||
      policy !== current.policy ||
      session !== current.session
    )
      return;
    session.advance(action);
    if (session.state.terminal) setPhase("Ball missed");
    draw();
  } catch (error) {
    if (policy !== current.policy) return;
    policy = undefined;
    setPhase("Policy error");
    showPolicyMessage(`Policy stopped: ${(error as Error).message}`, true);
  } finally {
    choosing = false;
  }
}

function reset() {
  session = new Session();
  setPhase("Ready");
  draw();
}

play.onclick = () => {
  if (phase === "Playing") return setPhase("Paused");
  if (phase === "Ball missed") reset();
  setPhase("Playing");
  if (!policy) void applyPolicy();
};
rewind.onclick = reset;
speed.onchange = syncTimer;
apply.onclick = applyPolicy;
restore.onclick = () => {
  editor.value = editor.defaultValue;
  void applyPolicy();
};
enableIndentation(editor);
editor.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    void applyPolicy();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && phase === "Playing") setPhase("Paused");
});

play.disabled = speed.disabled = false;
for (const controls of demo.querySelectorAll(
  ".breakout-controls, .policy-actions",
))
  controls.removeAttribute("hidden");

import { playerControls, stepScheduler } from "../player.ts";
import { connectAgent } from "./live.ts";
import { boardRenderer } from "#/src/blog/on-weight-space-programming/breakout/board.ts";
import type { Action } from "#/src/blog/on-weight-space-programming/breakout/minatar-game.ts";
import {
  loadPolicy as openPolicy,
  type PolicyHandle,
} from "#/src/blog/on-weight-space-programming/breakout/policy-sandbox.ts";
import {
  finalSeed,
  limits,
  Session,
} from "#/src/blog/on-weight-space-programming/breakout/session.ts";
import { parseTake, recordingSchema, type Recording } from "./recording.ts";
import { prompt, runAgent } from "./run.ts";

const demo = document.querySelector<HTMLElement>("#wsp-agent")!;
const draw = boardRenderer(demo);
const editor = demo.querySelector("textarea")!;
const editorLabel = demo.querySelector("[data-policy-label]")!;
const score = demo.querySelector("[data-score]")!;
const gameStatus = demo.querySelector<HTMLElement>("[data-game-status]")!;
const { play, rewind, speed, showPlaying } = playerControls(demo, "game");
const localStatus = demo.querySelector("[data-local-status]")!;
const recordingStatus = demo.querySelector<HTMLElement>(
  "[data-recording-status]",
)!;
const local = demo.querySelector<HTMLButtonElement>("[data-local]")!;

const scheduler = stepScheduler(() => 45 / Number(speed.value));
type Episode = {
  controller: AbortController;
  source: string;
  policy?: PolicyHandle;
  action?: Action;
};
let loaded: { source: string; leftFirst: boolean } | undefined;
let session = new Session();
let episode: Episode | undefined;
let playing = false;
let gameError: string | undefined;
let boardFrame = 0;
let editorEdited = false;

function showStatus(element: HTMLElement, message: string) {
  if (element.textContent !== message) element.textContent = message;
  element.hidden = !message;
}

function drawGame() {
  cancelAnimationFrame(boardFrame);
  boardFrame = 0;
  draw(session.state);
  score.textContent = `${session.score} bricks in ${session.steps} steps`;
}

function updateGameControls() {
  showPlaying(playing);
  play.disabled = speed.disabled = !loaded;
  rewind.disabled = !episode && session.steps === 0 && gameError === undefined;
  const result =
    gameError !== undefined
      ? `Policy error: ${gameError}`
      : session.state.terminal
        ? "Ball missed"
        : "";
  showStatus(gameStatus, result);
}

function closeEpisode() {
  const current = episode;
  episode = undefined;
  playing = false;
  scheduler.cancel();
  current?.controller.abort();
}

function resetGame() {
  closeEpisode();
  gameError = undefined;
  session = new Session(loaded?.leftFirst);
  drawGame();
  updateGameControls();
}

function failGame(message: string) {
  gameError = message;
  closeEpisode();
  drawGame();
  updateGameControls();
}

function scheduleStep() {
  const current = episode;
  const action = current?.action;
  if (!playing || !current || action === undefined) return;
  scheduler.schedule(() => {
    current.action = undefined;
    session.advance(action);
    if (session.state.terminal) {
      closeEpisode();
      drawGame();
      updateGameControls();
    } else {
      boardFrame ||= requestAnimationFrame(drawGame);
      void prepareTurn(current);
    }
  });
}

async function prepareTurn(current: Episode) {
  try {
    current.policy ??= await openPolicy(current.source, {
      kind: "observed",
      signal: current.controller.signal,
    });
    if (episode !== current) return;
    const action = await current.policy.choose(session.state);
    if (episode !== current) return;
    current.action = action;
    scheduleStep();
  } catch (error) {
    if (episode === current) {
      failGame(
        error instanceof Error ? error.message.slice(0, 400) : "Policy failed",
      );
    }
  }
}

function playGame() {
  if (!loaded || playing) return;
  if (session.state.terminal || gameError !== undefined) resetGame();
  playing = true;
  scheduler.restart();
  if (!episode) {
    episode = { controller: new AbortController(), source: loaded.source };
    void prepareTurn(episode);
  } else scheduleStep();
  updateGameControls();
}

play.onclick = () => {
  if (playing) {
    playing = false;
    scheduler.cancel();
    drawGame();
    updateGameControls();
  } else playGame();
};
rewind.onclick = resetGame;
speed.onchange = () => {
  if (!playing) return;
  scheduler.restart();
  scheduleStep();
};

function updateControls() {
  local.disabled = editor.readOnly || !editor.value.trim();
}

function loadPolicy(
  source: string,
  leftFirst: boolean,
  label: "Submitted policy" | "Local policy",
  updateEditor = true,
) {
  loaded = { source, leftFirst };
  resetGame();
  if (updateEditor) {
    editor.value = source;
    editorEdited = false;
    editorLabel.textContent = label;
    editor.setAttribute("aria-label", label);
    localStatus.textContent = "";
    updateControls();
  }
}

function describeRecording(value: Recording) {
  switch (value.status) {
    case "running":
      return "Partial recording";
    case "aborted":
      return value.error ?? "Generation stopped";
    case "error":
      return value.error ?? "Generation failed";
    case "complete":
      return "";
  }
}

connectAgent(demo, {
  kind: "breakout",
  prompt,
  onPlayed: playGame,
  updateEditor: updateControls,
  async generate(run) {
    showStatus(recordingStatus, "");
    const { source, rollout } = await runAgent(run);
    loadPolicy(source, rollout.leftFirst, "Submitted policy");
    return "Policy submitted";
  },
  load(input) {
    const take = parseTake(recordingSchema, input);
    showStatus(recordingStatus, describeRecording(take));
    if (!loaded) {
      const event = take.events.findLast(
        ({ event }) => event.type === "submission",
      )?.event;
      if (event?.type === "submission") {
        const { source, rollout } = event.submission;
        loadPolicy(
          source,
          rollout.leftFirst,
          "Submitted policy",
          !editorEdited,
        );
      } else showStatus(gameStatus, "No recorded policy");
    }
    return take;
  },
  unavailable() {
    showStatus(recordingStatus, "Recording unavailable");
    if (!loaded) showStatus(gameStatus, "No recorded policy");
  },
});

updateControls();
editor.oninput = () => {
  editorEdited = true;
  editorLabel.textContent = "Edited policy";
  editor.setAttribute("aria-label", "Edited policy JavaScript");
  localStatus.textContent = "";
  updateControls();
};
local.onclick = () => {
  if (editor.readOnly) return;
  const source = editor.value;
  if (!source.trim() || source.length > limits.source) {
    localStatus.textContent = `Enter a JavaScript policy of at most ${limits.source} characters.`;
    return;
  }
  loadPolicy(source, finalSeed % 2 === 0, "Local policy");
};

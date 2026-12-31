import type { ComponentChildren } from "preact";

import { modelId } from "./model.ts";

const speeds = [1, 2, 5, 10] as const;

export function Transcript({
  children,
  defaultSpeed = 2,
}: {
  children?: ComponentChildren;
  defaultSpeed?: (typeof speeds)[number];
}) {
  return (
    <section aria-label="Transcript">
      {children}
      <Player name="Transcript" defaultSpeed={defaultSpeed} />
      <div class="agent-metrics" data-metrics />
      <p class="agent-recording-status" data-recording-status hidden />
      <div class="transcript" tabIndex={0} aria-label="Transcript" />
    </section>
  );
}

export function Player({
  name,
  defaultSpeed = 1,
  children,
}: {
  name: "Game" | "Transcript" | "Maze" | "Pendulum";
  defaultSpeed?: (typeof speeds)[number];
  children?: ComponentChildren;
}) {
  return (
    <div
      class="agent-player"
      data-player={name.toLowerCase()}
      role="group"
      aria-label={name}
    >
      <div class="breakout-buttons">
        <button type="button" data-play aria-label="Play" title="Play" disabled>
          <svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
          <svg class="icon-pause" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
          </svg>
        </button>
        <button
          type="button"
          data-rewind
          aria-label="Rewind"
          title="Rewind"
          disabled
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 5h2v14H4zM20 5v14L8 12z" />
          </svg>
        </button>
        <label class="agent-speed">
          Speed
          <select
            aria-label={`${name} speed`}
            defaultValue={defaultSpeed}
            disabled
          >
            {speeds.map((speed) => (
              <option value={speed}>{speed}×</option>
            ))}
          </select>
        </label>
        {children}
      </div>
      {name === "Transcript" && (
        <div class="agent-timeline">
          <input
            type="range"
            aria-label="Transcript position"
            min="0"
            max="0"
            value="0"
            step="1"
            disabled
          />
          <output aria-live="off">0:00.0 / 0:00.0</output>
        </div>
      )}
    </div>
  );
}

export function TryLive({
  target,
  limits,
}: {
  target: "policy" | "solver" | "controller";
  limits: { turns: number; runs: number; tokensPerTurn?: number };
}) {
  return (
    <details data-auth>
      <summary>Try it live (with OpenRouter)</summary>
      <ul>
        <li>
          Generation can incur charges on your OpenRouter account. Replay is
          free.
        </li>
        <li>
          Each run allows up to {limits.turns} requests to{" "}
          <code>{modelId}</code> and {limits.runs} tests.
          {limits.tokensPerTurn &&
            ` Each request allows up to ${limits.tokensPerTurn.toLocaleString()} output tokens.`}
        </li>
        <li>
          Your key is sent directly to OpenRouter and isn't saved by this page.
        </li>
      </ul>
      <label>
        OpenRouter API key{" "}
        <input type="password" autocomplete="off" spellcheck={false} />
      </label>
      <div class="agent-actions">
        <button type="button" data-live disabled>
          Generate {target} (paid)
        </button>
        <button type="button" data-stop hidden>
          Stop generation
        </button>
        <span role="status" data-generation />
      </div>
    </details>
  );
}

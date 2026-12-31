import { size, start } from "./minatar-game.ts";
import { Player } from "../shared/agent-player.tsx";
import { initialPolicy } from "./minatar-policy.ts";

const initial = start(true);

export function Board() {
  return (
    <div class="breakout-board" aria-label="MinAtar Breakout board">
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <path
          class="breakout-grid"
          d={Array.from(
            { length: size - 1 },
            (_, i) => `M${i + 1} 0v${size}M0 ${i + 1}h${size}`,
          ).join(" ")}
        />
        {initial.bricks.map((there, i) =>
          there ? (
            <rect
              class="breakout-brick"
              data-index={i}
              data-present
              x={i % size}
              y={Math.floor(i / size)}
              width="1"
              height="1"
            />
          ) : null,
        )}
        <rect
          class="breakout-trail"
          x={initial.lastX}
          y={initial.lastY}
          width="1"
          height="1"
        />
        <rect
          class="breakout-paddle"
          x={initial.paddle}
          y="9"
          width="1"
          height="1"
        />
        <rect
          class="breakout-ball"
          x={initial.ballX}
          y={initial.ballY}
          width="1"
          height="1"
        />
      </svg>
    </div>
  );
}

export default function Breakout() {
  return (
    <figure class="wsp-breakout" id="wsp-breakout">
      <link rel="stylesheet" href="/css/blog/on-weight-space-programming-breakout.css" />
      <Board />
      <div class="breakout-controls" hidden>
        <div class="breakout-readout">
          <span role="status">Ready</span>
          <span data-count>0 bricks</span>
        </div>
        <Player name="Game">
          <button type="button" data-switch-mode>
            Play manually (arrow keys)
          </button>
        </Player>
      </div>
      <details>
        <summary>Policy code</summary>
        <textarea
          id="breakout-policy"
          aria-label="Policy JavaScript"
          rows={18}
          spellcheck={false}
        >
          {initialPolicy}
        </textarea>
        <div class="policy-actions" hidden>
          <button type="button" data-apply-policy>
            Apply
          </button>
          <button type="button" data-restore-policy>
            Restore original
          </button>
          <span data-policy-status aria-live="polite"></span>
        </div>
      </details>
      <script type="module" src="/assets/blog/on-weight-space-programming/breakout.js" />
    </figure>
  );
}

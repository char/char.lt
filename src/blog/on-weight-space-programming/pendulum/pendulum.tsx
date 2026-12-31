import { limits } from "#/src/assets/blog/on-weight-space-programming/mira/pendulum-run.ts";
import { Player, Transcript, TryLive } from "../shared/agent-player.tsx";
import { modelName } from "../shared/model.ts";

export default function Pendulum() {
  return (
    <figure
      class="wsp-breakout"
      id="wsp-pendulum"
      data-recording="/assets/blog/on-weight-space-programming/mira/pendulum-recording-v1.json"
    >
      <figcaption>{modelName} + JavaScript</figcaption>
      <div data-history hidden>
        <Transcript defaultSpeed={5} />
      </div>
      <svg
        class="pendulum-scene"
        viewBox="-470 -180 940 360"
        aria-label="Two hinged rods on a cart. Drag either weight to change its angle."
      >
        <g stroke="var(--fg-col-mute)" fill="none">
          <path d="M-300 23H300" stroke-width="3" />
          {Array.from({ length: 13 }, (_, i) => (
            <path
              d={`M${(i - 6) * 50} 25v${i % 2 ? 6 : 13}`}
              stroke-width="2"
            />
          ))}
          <path
            d="M-300 -22V38M300 -22V38"
            stroke-width="4"
            stroke="var(--accent-col)"
          />
        </g>
        <g data-cart>
          <path
            d="M-26.05 -147.72A150 150 0 0 1 26.05 -147.72L0 0Z"
            fill="var(--accent-col)"
            opacity=".12"
          />
          <path d="M0 0V-150" stroke="var(--fg-col-mute)" stroke-width="2" />
          <g fill="var(--fg-col)">
            <circle cx="-19" cy="14" r="8" />
            <circle cx="19" cy="14" r="8" />
            <rect x="-34" y="-11" width="68" height="22" rx="5" />
          </g>
          <path
            data-links
            d="M0 0V150"
            stroke="#83e4ef"
            stroke-width="6"
            fill="none"
            stroke-linejoin="round"
          />
          <circle r="6" fill="var(--bg-col)" />
          {(["a", "b"] as const).map((joint, i) => (
            <g
              data-joint={joint}
              transform={`translate(0 ${(i + 1) * 75})`}
              tabIndex={0}
              role="slider"
              aria-label={i ? "Outer link angle" : "Inner link angle"}
              aria-valuemin={-180}
              aria-valuemax={180}
              aria-valuenow={180}
            >
              <circle r="29" fill="transparent" />
              <circle
                r="13"
                fill={i ? "var(--accent-col)" : "#83e4ef"}
                stroke="var(--bg-col)"
                stroke-width="3"
              />
            </g>
          ))}
        </g>
      </svg>
      <div class="breakout-readout">
        <span data-time>0.0 / 30 s</span>
        <span data-held>Upright: 0.0 / 10 s</span>
        <span data-force>0 N</span>
      </div>
      <Player name="Pendulum" />
      <div role="status" data-result>
        Drag either weight or use the arrow keys.
      </div>
      <details data-controller>
        <summary data-code-label>Starter controller</summary>
        <textarea spellcheck={false} aria-label="JavaScript controller" />
        <div class="agent-actions">
          <button type="button" data-test disabled>
            Test from rest
          </button>
        </div>
      </details>
      <TryLive target="controller" limits={limits} />
      <noscript>Enable JavaScript to simulate the pendulum.</noscript>
      <script
        type="module"
        src="/assets/blog/on-weight-space-programming/mira/pendulum-demo.js"
      />
    </figure>
  );
}

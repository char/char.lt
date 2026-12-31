import { limits } from "./session.ts";
import { Board } from "./breakout.tsx";
import { modelName } from "../shared/model.ts";

import { Player, Transcript, TryLive } from "../shared/agent-player.tsx";

export default function Agent() {
  return (
    <figure
      id="wsp-agent"
      class="wsp-breakout"
      data-recording="/assets/blog/on-weight-space-programming/mira/recording-v1.json"
    >
      <figcaption>{modelName} + JavaScript</figcaption>
      <Transcript />
      <Board />
      <div class="breakout-readout">
        <span data-score>0 bricks in 0 steps</span>
        <span role="status" data-game-status hidden />
      </div>
      <Player name="Game" />
      <details data-policy>
        <summary>
          <span data-policy-label>Policy</span> code
        </summary>
        <textarea
          aria-label="Policy JavaScript"
          spellcheck={false}
          placeholder="Define choose(observation)…"
        />
        <div class="agent-actions">
          <button type="button" data-local disabled>
            Load
          </button>
          <span role="status" data-local-status />
        </div>
      </details>
      <TryLive target="policy" limits={limits} />
      <noscript>Enable JavaScript to run the policy.</noscript>
      <script
        type="module"
        src="/assets/blog/on-weight-space-programming/mira/demo.js"
      />
    </figure>
  );
}

import { mazeAgentLimits } from "#/src/assets/blog/on-weight-space-programming/mira/maze-run.ts";
import { Player, Transcript, TryLive } from "../shared/agent-player.tsx";
import { modelName } from "../shared/model.ts";
import { initialMaze, mazeSize, wallPath } from "./maze-board.ts";

export default function MazeDemo() {
  return (
    <figure
      id="wsp-maze"
      class="wsp-breakout"
      data-recording="/assets/blog/on-weight-space-programming/mira/maze-recording-v1.json"
    >
      <figcaption>{modelName} + JavaScript</figcaption>
      <Transcript />
      <svg
        class="maze-board"
        viewBox={`0 0 ${mazeSize} ${mazeSize}`}
        role="img"
        aria-label="Maze board. S is start, G is goal."
      >
        <path class="maze-walls" d={wallPath(initialMaze)} />
        <path class="maze-visits" />
        <polyline class="maze-path" />
        {(["start", "goal"] as const).map((end) => (
          <text
            data-endpoint={end}
            x={initialMaze[end][1] + 0.5}
            y={initialMaze[end][0] + 0.5}
          >
            {end === "start" ? "S" : "G"}
          </text>
        ))}
      </svg>
      <div class="breakout-readout">
        <span data-maze-status role="status">
          Ready
        </span>
        <span data-maze-legend hidden>
          <i aria-hidden="true" /> Reported visits
        </span>
      </div>
      <Player name="Maze">
        <button type="button" data-new-maze disabled>
          New maze
        </button>
      </Player>
      <details data-solver>
        <summary>
          <span data-solver-label>Solver</span> code
        </summary>
        <textarea
          aria-label="Solver JavaScript"
          aria-describedby="wsp-maze-editor-help"
          spellcheck={false}
        />
        <div class="agent-actions">
          <button type="button" data-load-solver disabled>
            Load
          </button>
          <small id="wsp-maze-editor-help">
            Tab indents, Shift+Tab outdents, Esc exits.
          </small>
        </div>
      </details>
      <TryLive target="solver" limits={mazeAgentLimits} />
      <noscript>
        Enable JavaScript to run the solver. S is start, G is goal.
      </noscript>
      <script
        type="module"
        src="/assets/blog/on-weight-space-programming/mira/maze-demo.js"
      />
    </figure>
  );
}

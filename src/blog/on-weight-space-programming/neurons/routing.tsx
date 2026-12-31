import { Axes, Choices, Node, Slider } from "./diagram.tsx";

const samples = [0.5, 1, 2, 3, 4, 5].map((x) => {
  const first = Math.max(0, x - 1);
  const second = Math.max(0, x - 3);
  return { x, first, second, sum: x + 2 * first - 3 * second };
});
const plotX = (x: number) => 32 + 52 * x;
const plotY = (y: number) => 200 - (176 * y) / 7;

export default function Routing() {
  return (
    <figure class="mlp" id="routing">
      <Slider id="router-x" label="input x" min={0} max={5} value={2} />
      <Choices
        name="input x"
        label="input x"
        values={samples.map((s) => s.x)}
        selected={2}
      />
      <div class="paired">
        <svg
          width="314"
          viewBox="0 0 314 248"
          role="img"
          aria-label="Two ReLUs activate above 1 and 3. Their outputs are multiplied by 2 and −3 and added to x."
        >
          <path
            class="input-wire on"
            d="M30 113H284M30 113L145 43M30 113L145 200"
          />
          <text x="145" y="100">
            × 1
          </text>
          <text x="30" y="81">
            x
          </text>
          <text x="145" y="12">
            ReLU(x − 1)
          </text>
          <text x="145" y="232">
            ReLU(x − 3)
          </text>
          <text x="284" y="81">
            sum
          </text>
          <path class="first" d="M145 43L284 113" />
          <text x="220" y="61">
            × 2
          </text>
          <path class="second negative" d="M145 200L284 113" />
          <text x="220" y="174">
            × −3
          </text>
          {samples.map(({ x, first, second, sum }, i) => (
            <g class={`sample s${i}`}>
              <Node x={30} y={113} value={x} />
              <Node x={145} y={43} value={first} class="first" />
              <Node x={145} y={200} value={second} class="second" />
              <Node x={284} y={113} value={sum} />
            </g>
          ))}
        </svg>
        <svg
          width="312"
          viewBox="0 0 312 234"
          role="img"
          aria-label="Output rises slowly, then steeply, then stays at 7."
        >
          <Axes
            xs={[0, 1, 2, 3, 4, 5]}
            ys={[0, 1, 4, 7]}
            plotX={plotX}
            plotY={plotY}
          />
          <path class="curve" d={`M32 200L84 ${plotY(1)}L188 24H292`} />
          {samples.map(({ x, sum }, i) => (
            <g class={`sample s${i}`}>
              <path class="guide" d={`M${plotX(x)} 200V${plotY(sum)}H32`} />
              <circle class="dot" cx={plotX(x)} cy={plotY(sum)} r="5" />
            </g>
          ))}
        </svg>
      </div>
      <figcaption>
        move x past 1, then past 3. watch which neurons light up at each bend.
      </figcaption>
      <script
        type="module"
        src="/assets/blog/on-weight-space-programming/routing.js"
      />
    </figure>
  );
}

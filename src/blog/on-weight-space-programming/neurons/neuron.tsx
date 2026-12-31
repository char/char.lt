import { Axes, Choices, Node, Slider } from "./diagram.tsx";

const weights = [-1, 1, 2];
const biases = [-1, 0, 1];

export default function Neuron() {
  return (
    <figure class="mlp" id="neuron">
      <div class="controls">
        <Slider label="weight" id="weight" min={-5} max={5} value={1} />
        <Slider label="bias" id="bias" min={-5} max={5} value={0} />
        <Choices label="weight" name="weight" values={weights} selected={1} />
        <Choices label="bias" name="bias" values={biases} selected={0} />
        <label>
          <input type="checkbox" id="clip" checked /> apply ReLU
        </label>
      </div>
      <div class="paired">
        <svg
          width="312"
          viewBox="0 0 312 158"
          role="img"
          aria-label="One neuron at x = 1. Multiply by the weight, add the bias, then optionally clip at zero."
        >
          <path class="input-weight on" d="M32 85H156" />
          <path class="on" d="M156 85H280" />
          <Node x={32} y={85} value={1} />
          <text x="32" y="49">
            x
          </text>
          <text x="156" y="49">
            weighted sum
          </text>
          <text x="280" y="49">
            output
          </text>
          <text x="222" y="119" class="clipped">
            ReLU
          </text>
          <text x="222" y="119" class="raw">
            pass through
          </text>
          {weights.map((w) =>
            biases.map((b) => {
              const sum = w + b;
              return (
                <g
                  data-weight={w}
                  data-bias={b}
                  id={w === 1 && b === -1 ? "neuron-values" : undefined}
                >
                  <text
                    x="91"
                    y="118"
                  >{`× ${w} ${b < 0 ? "−" : "+"} ${Math.abs(b)}`}</text>
                  <Node x={156} y={85} value={sum} class="" />
                  <g class="clipped">
                    <Node x={280} y={85} value={Math.max(0, sum)} />
                  </g>
                  <g class="raw">
                    <Node x={280} y={85} value={sum} />
                  </g>
                </g>
              );
            }),
          )}
        </svg>
        <svg
          width="312"
          viewBox="0 0 312 234"
          role="img"
          aria-label="The pink dot marks the output at x = 1. ReLU flattens the negative part of the line."
        >
          <Axes
            xs={[-2, -1, 0, 1, 2]}
            ys={[-5, 0, 5]}
            plotX={(x) => 162 + 65 * x}
            plotY={(y) => 112 - 17.6 * y}
          />
          <clipPath id="above-zero">
            <rect width="312" height="112" />
          </clipPath>
          <clipPath id="plot-bounds">
            <rect x="32" y="24" width="260" height="176" />
          </clipPath>
          <g id="neuron-line" clip-path="url(#plot-bounds)">
            <path class="guide slope" d="M32 112H292" />
            <g class="positive">
              <path class="curve slope" d="M32 112H292" />
            </g>
            <path class="curve clipped baseline" d="M32 112H292" />
            <circle class="dot" cx="227" cy="112" r="5" />
          </g>
        </svg>
      </div>
      <script
        type="module"
        src="/assets/blog/on-weight-space-programming/neuron.js"
      ></script>
    </figure>
  );
}

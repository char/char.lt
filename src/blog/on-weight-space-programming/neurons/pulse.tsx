import { Choices, Slider } from "./diagram.tsx";
import { pulseAt } from "./pulse-model.ts";

const rows = [48, 130, 212, 294];
const labels = [
  "ReLU(kx − k + 1)",
  "ReLU(kx − k)",
  "ReLU(kx − 3k)",
  "ReLU(kx − 3k − 1)",
];
const inputs = [0, 1, 2, 3, 4];
const slopes = [1, 2, 4, 8];

function Sample({ x, k }: { x: number; k: number }) {
  const { activations, sum } = pulseAt(x, k);
  return (
    <g class={`sample x${x} k${k}`}>
      <path
        class={x ? "on" : ""}
        d={rows.map((y) => `M26 171Q45 ${y} 106 ${y}H165`).join("")}
      />
      {rows.map((y, i) => (
        <path
          class={`${i === 1 || i === 2 ? "negative" : ""} ${activations[i] ? "on" : ""}`}
          d={`M165 ${y}H224Q285 ${y} 304 171`}
        />
      ))}
      {[
        [26, 171, x],
        ...rows.map((y, i) => [165, y, activations[i]]),
        [304, 171, sum],
      ].map(([cx, cy, value]) => (
        <g transform={`translate(${cx} ${cy})`} class={value ? "on" : ""}>
          <circle r="22" />
          <text>{value}</text>
        </g>
      ))}
    </g>
  );
}

export default function Pulse() {
  return (
    <figure class="mlp" id="pulse">
      <div class="controls presets">
        <Choices label="input x" name="pulse-x" values={inputs} selected={2} />
        <Choices
          label="steepness k"
          name="pulse-k"
          values={slopes}
          selected={4}
        />
      </div>
      <div class="controls">
        <Slider label="input x" id="pulse-x" min={0} max={4} value={2} />
        <Slider
          label="steepness k"
          id="pulse-k"
          min={1}
          max={20}
          step={0.1}
          value={3}
        />
      </div>
      <div class="paired">
        <svg
          width="330"
          viewBox="0 0 330 326"
          role="img"
          aria-label="Four ReLUs receive x. Add the first and last activations and subtract the middle two."
        >
          {inputs.map((x) => (
            <g class={`input x${x}`}>
              {slopes.map((k) => (
                <Sample x={x} k={k} />
              ))}
            </g>
          ))}
          <text x="26" y="134">
            x
          </text>
          <text x="304" y="134">
            sum
          </text>
          {rows.map((y, i) => (
            <text x="165" y={y - 34}>
              {labels[i]}
            </text>
          ))}
          <g class="coefficients">
            {[1, -1, -1, 1].map((weight, i) => (
              <text class={weight < 0 ? "negative" : ""} x="218" y={rows[i]}>
                {weight < 0 ? "−1" : "+1"}
              </text>
            ))}
          </g>
        </svg>
        <svg
          width="312"
          viewBox="0 0 312 230"
          role="img"
          aria-label="The function rises to 1 at x = 1, stays there through x = 3 and falls to 0. The dots mark integer inputs."
        >
          <path
            class="grid"
            d="M30 48H282M93 34V188M156 34V188M219 34V188M282 34V188"
          />
          <path d="M30 26V188H294" />
          <text x="14" y="48">
            1
          </text>
          <text x="14" y="188">
            0
          </text>
          {inputs.map((x) => (
            <text x={30 + 63 * x} y="208">
              {x}
            </text>
          ))}
          <text x="300" y="208">
            x
          </text>
          <path class="curve" d="M93 48H219" />
          <path class="curve rise" d="M30 188L93 48" />
          <path class="curve fall" d="M219 48L282 188" />
          <path class="curve baseline" d="M30 188H93M282 188H219" />
          {inputs.map((x) => (
            <circle
              class="dot"
              cx={30 + 63 * x}
              cy={188 - 140 * pulseAt(x, 1).sum}
              r="5"
            />
          ))}
          {inputs.map((x) => (
            <circle
              class={`marker input x${x}`}
              cx={30 + 63 * x}
              cy={188 - 140 * pulseAt(x, 1).sum}
              r="8"
            />
          ))}
        </svg>
      </div>
      <script
        type="module"
        src="/assets/blog/on-weight-space-programming/pulse.js"
      />
    </figure>
  );
}

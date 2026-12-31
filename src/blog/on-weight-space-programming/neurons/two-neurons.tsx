import { Choices, Node } from "./diagram.tsx";

const inputs = [0.5, 2.5, 4.5];
const defaults = [
  { name: "first neuron", weight: -5, bias: 6, formula: "ReLU(−5x + 6)" },
  {
    name: "second neuron",
    weight: 3,
    bias: -7,
    formula: "ReLU(3x − 7)",
  },
];
const relu = (x: number) => Math.max(0, x);
const plotX = (x: number) => 32 + 50 * x;
const plotY = (y: number) => 202 - (162 * y) / 10;
const bends = defaults.map(({ weight, bias }) => -bias / weight);
const sumAt = (x: number) =>
  defaults.reduce((sum, { weight, bias }) => sum + relu(weight * x + bias), 0);

export default function TwoNeurons() {
  return (
    <figure class="mlp" id="two-neurons">
      <Choices
        label="input x"
        name="two-neuron-x"
        values={inputs}
        selected={0.5}
      />
      <div class="neuron-parameters" hidden>
        {defaults.map(({ name, weight, bias }) => (
          <fieldset>
            <legend>{name}</legend>
            <div class="controls">
              <label>
                weight{" "}
                <input
                  type="range"
                  min="-5"
                  max="5"
                  step="0.1"
                  value={weight}
                />
                <output>{weight}</output>
              </label>
              <label>
                bias{" "}
                <input
                  type="range"
                  min="-15"
                  max="10"
                  step="0.1"
                  value={bias}
                />
                <output>{bias}</output>
              </label>
            </div>
          </fieldset>
        ))}
      </div>
      <div class="paired">
        <svg
          width="314"
          viewBox="0 0 314 220"
          role="img"
          aria-label="Two neurons receive x. They compute ReLU(−5x + 6) and ReLU(3x − 7), then their outputs are added."
        >
          <path class="on negative" data-input-wire d="M32 110L152 56" />
          <path class="on" data-input-wire d="M32 110L152 164" />
          <text x="32" y="80">
            x
          </text>
          <text x="152" y="25" data-formula>
            {defaults[0].formula}
          </text>
          <text x="152" y="195" data-formula>
            {defaults[1].formula}
          </text>
          <text x="282" y="80">
            sum
          </text>
          {inputs.map((x, index) => {
            const [a, b] = defaults.map(({ weight, bias }) =>
              relu(weight * x + bias),
            );
            return (
              <g class="sample" data-sample={index}>
                <path class={a > 0 ? "on" : undefined} d="M152 56L282 110" />
                <path class={b > 0 ? "on" : undefined} d="M152 164L282 110" />
                <Node x={32} y={110} value={x} />
                <Node x={152} y={56} value={a} />
                <Node x={152} y={164} value={b} />
                <Node x={282} y={110} value={a + b} />
              </g>
            );
          })}
        </svg>
        <svg
          width="314"
          viewBox="0 0 314 220"
          role="img"
          aria-label="Plot of the sum. It slopes down to zero at x = 1.2, stays flat until x = 7/3, then slopes back up."
        >
          <path d="M32 40V202H292" />
          <g class="initial-ticks">
            {bends.map((x) => (
              <>
                <path class="grid" d={`M${plotX(x)} 40V202`} />
                <text x={plotX(x)} y="213">
                  {Number(x.toFixed(2))}
                </text>
              </>
            ))}
          </g>
          <text x="32" y="23">
            y
          </text>
          <text x="32" y="213">
            0
          </text>
          <text x="282" y="213">
            5
          </text>
          {[0, 5, 10].map((y) => (
            <>
              {y > 0 && <path class="grid" d={`M32 ${plotY(y)}H282`} />}
              <text x="16" y={plotY(y)}>
                {y}
              </text>
            </>
          ))}
          <text x="299" y="213">
            x
          </text>
          <clipPath id="two-neuron-plot-window">
            <rect x="26" y="40" width="262" height="168" />
          </clipPath>
          <g clip-path="url(#two-neuron-plot-window)">
            <path
              class="curve"
              d={[0, ...bends, 5]
                .map(
                  (x, i) =>
                    `${i === 0 ? "M" : "L"}${plotX(x)} ${plotY(sumAt(x))}`,
                )
                .join(" ")}
            />
            {inputs.map((x, index) => {
              const cx = plotX(x);
              const cy = plotY(sumAt(x));
              return (
                <g class="sample" data-sample={index}>
                  <path class="guide" d={`M32 ${cy}H${cx}V202`} />
                  <circle class="dot" cx={cx} cy={cy} r="5" />
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      <figcaption data-overflow hidden>
        Part of the curve is above 10.
      </figcaption>
      <script
        type="module"
        src="/assets/blog/on-weight-space-programming/two-neurons.js"
      />
    </figure>
  );
}

import { Axes, Choices, Slider } from "./diagram.tsx";
import {
  counts,
  samples,
  defaultX,
  plotX,
  plotY,
  contributions,
  total,
  format,
} from "./approximation-model.ts";

function Network({ count, x }: { count: number; x: number }) {
  const terms = contributions(count, x);
  const nodes = terms.map((value, i) => ({
    value,
    y: 157 + (i - (count - 1) / 2) * 39,
  }));
  return (
    <g class="sample" data-x={x}>
      {nodes.map(({ value, y }) => (
        <>
          <path
            data-input-wire
            class={x > 0 ? "on" : undefined}
            d={`M27 157L156 ${y}`}
          />
          <path
            data-output-wire
            class={value > 0 ? "on" : undefined}
            d={`M156 ${y}L285 157`}
          />
        </>
      ))}
      {[
        ...nodes.map(({ value, y }) => ({ value, x: 156, y })),
        { value: x, x: 27, y: 157 },
        { value: total(terms), x: 285, y: 157 },
      ].map((node) => (
        <g
          data-value=""
          transform={`translate(${node.x} ${node.y})`}
          class={node.value > 0 ? "on" : undefined}
        >
          <circle r="18" />
          <text x="0" y="0">
            {format(node.value)}
          </text>
        </g>
      ))}
      <text x="27" y="118">
        x
      </text>
      <text x="285" y="118">
        sum
      </text>
    </g>
  );
}

export default function Approximation() {
  return (
    <figure class="mlp" id="approximation">
      <div class="controls">
        <Choices label="neurons" name="neurons" values={counts} selected={2} />
        <label>
          <input type="checkbox" id="terms" /> show constituents
        </label>
      </div>
      <Choices
        label="input x"
        name="approximation-x"
        values={samples}
        selected={defaultX}
      />
      <div class="controls">
        <Slider
          label="input x"
          id="approximation-x"
          min={0}
          max={4}
          value={defaultX}
        />
      </div>
      <div class="paired">
        <svg
          width="312"
          viewBox="0 0 312 314"
          role="img"
          aria-label="Each middle circle shows one weighted contribution at the selected input. They add up to the point on the right."
        >
          {counts.map((count) => (
            <g class={`count n${count}`}>
              {samples.map((x) => (
                <Network count={count} x={x} />
              ))}
            </g>
          ))}
        </svg>
        <div class="parabola">
          <svg
            width="312"
            viewBox="0 0 312 234"
            role="img"
            aria-label="The sum of the neurons approximates the dashed parabola. The dot shows the estimate at the selected input."
          >
            <Axes
              xs={samples}
              ys={[0, 4, 8, 12, 16]}
              plotX={plotX}
              plotY={plotY}
            />
            <path class="guide" d="M32 200Q162 200 292 24" />
            {counts.map((count) => (
              <g class={`count n${count}`}>
                <g class="term">
                  {contributions(count, 4).map((end, i) => (
                    <path
                      d={`M32 200H${plotX((i * 4) / count)}L292 ${plotY(end)}`}
                    />
                  ))}
                </g>
                <path
                  class="curve"
                  d={Array.from({ length: count + 1 }, (_, i) => {
                    const x = (i * 4) / count;
                    return `${i === 0 ? "M" : "L"}${plotX(x)} ${plotY(x * x)}`;
                  }).join(" ")}
                />
                {samples.map((x) => (
                  <circle
                    class="sample dot"
                    data-x={x}
                    cx={plotX(x)}
                    cy={plotY(total(contributions(count, x)))}
                    r="5"
                  />
                ))}
              </g>
            ))}
          </svg>
          <div class="legend">
            <span>x²</span>
            <span>approximation</span>
          </div>
        </div>
      </div>
      <figcaption>
        each middle circle shows what one neuron adds at the selected x.
      </figcaption>
      <script
        type="module"
        src="/assets/blog/on-weight-space-programming/approximation.js"
      />
    </figure>
  );
}

export function Choices({
  label,
  name,
  values,
  selected,
}: {
  label: string;
  name: string;
  values: readonly number[];
  selected: number;
}) {
  return (
    <div class="choices" role="group" aria-label={label}>
      <span>{label}</span>
      {values.map((value) => (
        <label>
          <input
            type="radio"
            name={name}
            value={value}
            checked={value === selected}
          />{" "}
          {value}
        </label>
      ))}
    </div>
  );
}

export function Slider({
  label,
  id,
  min,
  max,
  step = 0.01,
  value,
}: {
  label: string;
  id: string;
  min: number;
  max: number;
  step?: number;
  value: number;
}) {
  return (
    <label hidden>
      {label}{" "}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
      />
      <output for={id}>{value}</output>
    </label>
  );
}

export function Node({
  x,
  y,
  value,
  class: style = value ? "on" : undefined,
}: {
  x: number;
  y: number;
  value: number;
  class?: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`} class={style}>
      <circle r="18" />
      <text x="0" y="0">
        {value}
      </text>
    </g>
  );
}

export function Axes({
  xs,
  ys,
  plotX,
  plotY,
}: {
  xs: number[];
  ys: number[];
  plotX: (x: number) => number;
  plotY: (y: number) => number;
}) {
  return (
    <>
      {xs.map((x) => (
        <>
          <path
            class={x === 0 ? undefined : "grid"}
            d={`M${plotX(x)} 24V200`}
          />
          <text x={plotX(x)} y="219">
            {x}
          </text>
        </>
      ))}
      {ys.map((y) => (
        <>
          <path
            class={y === 0 ? undefined : "grid"}
            d={`M32 ${plotY(y)}H292`}
          />
          <text x="13" y={plotY(y)}>
            {y}
          </text>
        </>
      ))}
    </>
  );
}

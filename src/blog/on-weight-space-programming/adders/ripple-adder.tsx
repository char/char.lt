const bits = [3, 2, 1, 0] as const;
const subscript = "₀₁₂₃₄";

function node(
  name: string,
  formula: string,
  focusable = false,
  style?: string,
) {
  return (
    <span
      class={name}
      style={style}
      role="img"
      tabindex={focusable ? 0 : -1}
      aria-label={formula}
    />
  );
}

function Gate({
  kind,
  signal,
  x,
  y,
}: {
  kind: "AND" | "XOR" | "OR";
  signal: "first-and" | "partial" | "second-and" | "result" | "outgoing";
  x: number;
  y: number;
}) {
  return (
    <g class={signal} transform={`translate(${x} ${y})`}>
      <path
        class="gate-symbol"
        transform="rotate(90)"
        d={
          kind === "AND"
            ? "M-20 -17H3A17 17 0 0 1 3 17H-20Z"
            : "M-20 -17Q10 -17 20 0Q10 17 -20 17Q-8 0 -20 -17Z"
        }
      />
      {kind === "XOR" && (
        <path
          class="gate-symbol gate-curve"
          transform="rotate(90)"
          d="M-26 -17Q-14 0 -26 17"
        />
      )}
      <text>{kind}</text>
    </g>
  );
}

function GateNetwork({ bit }: { bit: (typeof bits)[number] }) {
  return (
    <svg
      class="gate-network"
      viewBox="0 0 160 400"
      role="img"
      aria-label={
        bit === 0
          ? "Bit 0: XOR produces the sum, and AND produces the carry."
          : `Bit ${bit}: two half adders produce the sum, and OR combines their carries.`
      }
    >
      <text x="60" y="12">
        a{subscript[bit]}
      </text>
      <text x="116" y="12">
        b{subscript[bit]}
      </text>
      <path class="from-a" d="M60 24V36H32V70M60 36H100V43M100 51V69" />
      <path class="from-b" d="M116 24V69M116 52H105Q100 42 95 52H48V70" />
      <circle class="from-a gate-junction" cx="60" cy="36" r="3" />
      <circle class="from-b gate-junction" cx="116" cy="52" r="3" />
      <Gate kind="AND" signal="first-and" x={40} y={90} />
      <Gate kind="XOR" signal="partial" x={108} y={90} />
      {bit === 0 ? (
        <path class="outgoing" d="M40 110V320Q40 328 32 328H0" />
      ) : (
        <>
          <path class="first-and" d="M40 110V124H10V266H32V284" />
          <path class="partial" d="M108 110V148H32V196M100 148V163M100 171V195" />
          <circle class="partial gate-junction" cx="100" cy="148" r="3" />
          <path
            class="incoming"
            d="M160 328H153Q145 328 145 320V172H105Q100 162 95 172H48V196M116 172V195"
          />
          <circle class="incoming gate-junction" cx="116" cy="172" r="3" />
          <Gate kind="AND" signal="second-and" x={40} y={216} />
          <Gate kind="XOR" signal="result" x={108} y={216} />
          <path class="second-and" d="M40 236V252H48V284" />
          <Gate kind="OR" signal="outgoing" x={40} y={300} />
          <path class="outgoing" d="M40 320Q40 328 32 328H0" />
        </>
      )}
      <path class="result" d={`M108 ${bit === 0 ? 110 : 236}V344H80V380`} />
    </svg>
  );
}

function Stage({ bit }: { bit: (typeof bits)[number] }) {
  const i = subscript[bit];
  const a = `a${i}`,
    b = `b${i}`,
    p = `p${i}`,
    carry = `carry${i}`;
  const next = `carry${subscript[bit + 1]}`;
  const first = `ReLU(${a} + ${b} − 1)`;
  const second = `ReLU(${p} + ${carry} − 1)`;
  const incoming = bit === 1 ? "190 67" : "160 135";
  const inputs = `--a: var(--a${bit}, 0); --b: var(--b${bit}, 0)`;

  return (
    <div
      class="stage"
      style={bit === 0 ? inputs : `${inputs}; --in: var(--c${bit}, 0)`}
    >
      <GateNetwork bit={bit} />
      <div class="network">
        <svg viewBox="0 0 160 330" preserveAspectRatio="none" aria-hidden="true">
          <path class="from-a" d="M60 20L30 67M60 20L80 67" />
          <path class="from-a negative" d="M60 20L130 67" />
          <path class="from-b" d="M110 20L30 67M110 20L130 67" />
          <path class="from-b negative" d="M110 20L80 67" />
          {bit === 0 ? (
            <>
              <path class="first-left" d="M80 67V123" />
              <path class="first-right" d="M130 67L80 123" />
              <path class="result" d="M80 123V310" />
            </>
          ) : (
            <>
              <path
                class="first-and"
                d={bit === 3 ? "M30 67H9V263H30" : "M30 67L0 135"}
              />
              <path class="first-left" d="M80 67L70 123" />
              <path class="first-right" d="M130 67L70 123" />
              <path class="partial" d="M70 123L30 198M70 123L80 198" />
              <path class="partial negative" d="M70 123L130 198" />
              <path
                class="incoming"
                d={`M${incoming}L30 198M${incoming}L130 198`}
              />
              <path class="incoming negative" d={`M${incoming}L80 198`} />
              <path
                class="second-and"
                d={bit === 3 ? "M30 198V263" : "M30 198L0 135"}
              />
              <path class="second-left" d="M80 198V263" />
              <path class="second-right" d="M130 198L80 263" />
              {bit === 3 && (
                <path class="outgoing" d="M30 263H0M-17 257L-23 263L-17 269" />
              )}
              <path class="result" d="M80 263V310" />
            </>
          )}
        </svg>
        {node("from-a", a, false, "left:37.5%;top:6%")}
        {node("from-b", b, false, "left:68.75%;top:6%")}
        {node("first-and", bit === 0 ? `${next} = ${first}` : first, true)}
        {node("first-left", `ReLU(${a} − ${b})`, true)}
        {node("first-right", `ReLU(${b} − ${a})`, true)}
        {node(
          "partial",
          `${bit === 0 ? "sum₀" : p} = ReLU(${a} − ${b})\n+ ReLU(${b} − ${a})`,
        )}
        {bit !== 0 && (
          <>
            {node("second-and", second, true)}
            {node("second-left", `ReLU(${p} − ${carry})`, true)}
            {node("second-right", `ReLU(${carry} − ${p})`, true)}
            {node("outgoing", `${next} = ${first}\n+ ${second}`)}
            {node(
              "result",
              `sum${i} = ReLU(${p} − ${carry})\n+ ReLU(${carry} − ${p})`,
            )}
          </>
        )}
      </div>
      <strong class="result sum-value" />
    </div>
  );
}

export default function RippleAdder() {
  return (
    <figure class="mlp" id="ripple">
      <div class="columns">
        {(["a", "b"] as const).map((name) => (
          <>
            <span>{name}</span>
            {bits.map((bit) => (
              <label>
                <input
                  type="checkbox"
                  id={`${name}${bit}`}
                  aria-label={`${name}, bit ${bit} (${2 ** bit}s place)`}
                  checked={name === "a" ? bit < 3 : bit === 0}
                />
              </label>
            ))}
          </>
        ))}
      </div>
      <label class="circuit-view">
        <input type="checkbox" id="ripple-neurons" checked /> show neurons
      </label>
      <div class="circuit">
        <div class="columns">
          <div class="overflow" style="--bit: var(--c4)">
            <strong class="sum-value" />
          </div>
          {bits.map((bit) => (
            <Stage bit={bit} />
          ))}
        </div>
      </div>
      <div class="weights" role="group" aria-label="highlight edges">
        <button type="button" class="positive">
          +1
        </button>
        <button type="button" class="negative">
          −1
        </button>
        <span class="inactive">inactive</span>
      </div>
      <output aria-label="decimal addition" />
    </figure>
  );
}

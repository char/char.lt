import { pulseAt } from "#/src/blog/on-weight-space-programming/neurons/pulse-model.ts";

const pulse = document.querySelector<HTMLElement>("#pulse")!;
const presets = pulse.querySelector(".presets")!;
const [input, steepness] = pulse.querySelectorAll<HTMLInputElement>(
  'input[type="range"]',
);
const [xValue, kValue] = pulse.querySelectorAll("output");
const network = pulse.querySelector("svg")!;
const sample = network.querySelector(".x2 .k1")!;
const nodes = sample.querySelectorAll("g");
const wires = sample.querySelectorAll("path");
const marker = pulse.querySelector(".marker.x2")!;

function update() {
  const x = input.valueAsNumber;
  const { activations, sum } = pulseAt(x, steepness.valueAsNumber);
  pulse.style.setProperty("--k", steepness.value);
  xValue.value = input.value;
  kValue.value = steepness.value;
  [x, ...activations, sum].forEach((value, i) => {
    nodes[i].classList.toggle("on", value > 0);
    wires[i]?.classList.toggle("on", value > 0);
    const text = nodes[i].querySelector("text")!;
    text.textContent = String(value);
    text.style.fontSize = value.toString().length > 5 ? "11px" : "14px";
  });
  marker.setAttribute("cx", String(30 + 63 * x));
  marker.setAttribute("cy", String(188 - 140 * sum));
  network.setAttribute(
    "aria-label",
    `At x = ${x}, the four activations give ${activations[0]} − ${activations[1]} − ${activations[2]} + ${activations[3]} = ${sum}.`,
  );
}

for (const slider of [input, steepness]) {
  slider.value = presets.querySelector<HTMLInputElement>(
    `[name="${slider.id}"]:checked`,
  )!.value;
}
update();
pulse.addEventListener("input", update);
presets.remove();
pulse.classList.add("adjustable");
for (const label of pulse.querySelectorAll("label")) label.hidden = false;

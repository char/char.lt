import {
  contributions,
  defaultX,
  format,
  plotX,
  plotY,
  total,
} from "#/src/blog/on-weight-space-programming/neurons/approximation-model.ts";

const figure = document.querySelector<HTMLElement>("#approximation")!;
const [network, plot] = figure.querySelectorAll("svg");
const presets = figure.querySelector(".choices:has([name=approximation-x])")!;
const slider = figure.querySelector<HTMLInputElement>("#approximation-x")!;
const readout = figure.querySelector("output")!;

function update() {
  const x = slider.valueAsNumber;
  const count = Number(
    figure.querySelector<HTMLInputElement>("[name=neurons]:checked")!.value,
  );
  const terms = contributions(count, x);
  const sum = total(terms);
  const sample = `.n${count} [data-x="${defaultX}"]`;
  const circuit = network.querySelector(sample)!;
  const dot = plot.querySelector(sample)!;

  readout.value = format(x);
  circuit
    .querySelectorAll("[data-input-wire]")
    .forEach((wire) => wire.classList.toggle("on", x > 0));
  circuit
    .querySelectorAll("[data-output-wire]")
    .forEach((wire, i) => wire.classList.toggle("on", terms[i] > 0));
  circuit.querySelectorAll("[data-value]").forEach((node, i) => {
    const value = [...terms, x, sum][i];
    node.classList.toggle("on", value > 0);
    node.querySelector("text")!.textContent = format(value);
  });
  dot.setAttribute("cx", String(plotX(x)));
  dot.setAttribute("cy", String(plotY(sum)));
  network.setAttribute(
    "aria-label",
    `At x = ${format(x)}, the neuron contributions are ${terms.map(format).join(", ")}, summing to ${format(sum)}.`,
  );
  plot.setAttribute(
    "aria-label",
    `Approximation to x squared with ${count} ${count === 1 ? "neuron" : "neurons"}. The estimate at x = ${format(x)} is ${format(sum)}.`,
  );
}

slider.value = presets.querySelector<HTMLInputElement>(":checked")!.value;
update();
figure.addEventListener("input", update);
figure.classList.add("adjustable");
presets.remove();
slider.closest("label")!.hidden = false;

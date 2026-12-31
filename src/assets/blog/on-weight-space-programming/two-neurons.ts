const figure = document.querySelector<HTMLElement>("#two-neurons")!;
const parameters = figure.querySelector<HTMLElement>(".neuron-parameters")!;
const [network, plot] = figure.querySelectorAll("svg");
const [first, second] = Array.from(
  parameters.querySelectorAll("fieldset"),
  (group) => ({
    sliders: group.querySelectorAll<HTMLInputElement>("input"),
    readouts: group.querySelectorAll("output"),
  }),
);
const wires = network.querySelectorAll("[data-input-wire]");
const formulas = network.querySelectorAll("[data-formula]");
const curve = plot.querySelector(".curve")!;
const format = (value: number) =>
  String(Math.round(value * 100) / 100).replace("-", "−");

function update() {
  const selected = figure.querySelector<HTMLInputElement>(".choices :checked")!;
  const x = Number(selected.value);
  const index = Array.from(figure.querySelectorAll(".choices input")).indexOf(
    selected,
  );
  const neurons = [first, second].map(({ sliders, readouts }, i) => {
    const [weight, bias] = Array.from(
      sliders,
      (slider) => slider.valueAsNumber,
    );
    readouts[0].value = format(weight);
    readouts[1].value = format(bias);
    wires[i].classList.toggle("on", weight !== 0 && x !== 0);
    wires[i].classList.toggle("negative", weight < 0);
    const formula = `ReLU(${format(weight)}x ${bias < 0 ? "−" : "+"} ${format(Math.abs(bias))})`;
    formulas[i].textContent = formula;
    return {
      formula,
      bend: weight === 0 ? null : -bias / weight,
      at: (x: number) => Math.max(0, weight * x + bias),
    };
  });
  const [a, b] = neurons.map((neuron) => neuron.at(x));
  const sum = (x: number) => neurons.reduce((y, neuron) => y + neuron.at(x), 0);
  const sample = `[data-sample="${index}"]`;
  const networkSample = network.querySelector(sample)!;
  networkSample
    .querySelectorAll("path")
    .forEach((wire, i) => wire.classList.toggle("on", (i === 0 ? a : b) > 0));
  [x, a, b, a + b].forEach((value, i) => {
    const node = networkSample.querySelectorAll("g")[i];
    node.classList.toggle("on", value > 0);
    node.querySelector("text")!.textContent = format(value);
  });
  network.setAttribute(
    "aria-label",
    `At x = ${x}, ${neurons[0].formula} is ${format(a)} and ${neurons[1].formula} is ${format(b)}. Their sum is ${format(a + b)}.`,
  );

  const bends = neurons.flatMap(({ bend }) =>
    bend !== null && bend > 0 && bend < 5 ? [bend] : [],
  );
  const stops = [0, ...bends.sort((a, b) => a - b), 5];
  const plotX = (x: number) => 32 + 50 * x;
  figure.querySelector<HTMLElement>("[data-overflow]")!.hidden =
    Math.max(sum(0), sum(5)) <= 10;
  const plotY = (y: number) => 202 - (162 * y) / 10;
  curve.setAttribute(
    "d",
    stops
      .map((x, i) => `${i === 0 ? "M" : "L"}${plotX(x)} ${plotY(sum(x))}`)
      .join(" "),
  );
  const point = plot.querySelector(sample)!;
  const cx = plotX(x);
  const cy = plotY(sum(x));
  point.querySelector("path")!.setAttribute("d", `M32 ${cy}H${cx}V202`);
  point.querySelector("circle")!.setAttribute("cx", String(cx));
  point.querySelector("circle")!.setAttribute("cy", String(cy));
  plot.setAttribute(
    "aria-label",
    `Plot of ${neurons.map(({ formula }) => formula).join(" + ")} for x from 0 to 5. At x = ${x}, the sum is ${format(sum(x))}.`,
  );
}

update();
figure.addEventListener("input", update);
figure.classList.add("adjustable");
parameters.hidden = false;

export {};

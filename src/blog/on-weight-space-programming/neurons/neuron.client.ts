const neuron = document.getElementById("neuron")!;
const weight = neuron.querySelector<HTMLInputElement>("#weight")!;
const bias = neuron.querySelector<HTMLInputElement>("#bias")!;
const values = neuron.querySelector("#neuron-values")!;
const format = (value: number) => String(+value.toFixed(2)).replace("-", "−");

function update() {
  const w = weight.valueAsNumber;
  const b = bias.valueAsNumber;
  neuron.style.setProperty("--weight", String(w));
  neuron.style.setProperty("--bias", String(b));
  neuron.classList.toggle("falling", w < 0);
  neuron.querySelector(".input-weight")!.classList.toggle("on", w !== 0);
  neuron.querySelector('output[for="weight"]')!.textContent = format(w);
  neuron.querySelector('output[for="bias"]')!.textContent = format(b);
  values.querySelector("text")!.textContent = `× ${format(w)} ${
    b < 0 ? "−" : "+"
  } ${format(Math.abs(b))}`;
  const sum = w + b;
  values.querySelector(":scope > g > text")!.textContent = format(sum);
  for (const mode of ["raw", "clipped"]) {
    const output = values.querySelector(`.${mode} g`)!;
    const y = mode === "raw" ? sum : Math.max(0, sum);
    output.querySelector("text")!.textContent = format(y);
    output.classList.toggle("on", y !== 0);
  }
}

update();
for (const group of neuron.querySelectorAll(
  ".choices, [data-weight]:not(#neuron-values)",
)) {
  group.remove();
}
for (const slider of [weight, bias]) {
  slider.closest("label")!.hidden = false;
  slider.addEventListener("input", update);
}

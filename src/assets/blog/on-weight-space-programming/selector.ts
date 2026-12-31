const selector = document.getElementById("selector")!;

for (const name of ["a", "b"]) {
  const slider = selector.querySelector<HTMLInputElement>(`#select-${name}`)!;
  const label = slider.closest("label")!;
  const output = label.querySelector("output")!;
  const readings = selector.querySelectorAll(`[data-value="${name}"]`);

  function update() {
    output.value = slider.value;
    for (const reading of readings) reading.textContent = slider.value;
    selector.classList.toggle(`zero-${name}`, slider.valueAsNumber === 0);
  }

  slider.addEventListener("input", update);
  update();
  label.hidden = false;
}

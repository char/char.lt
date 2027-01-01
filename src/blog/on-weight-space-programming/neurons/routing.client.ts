const router = document.getElementById("routing")!;
const slider = router.querySelector<HTMLInputElement>("#router-x")!;
const readout = router.querySelector("output")!;
const presets = router.querySelector(".choices")!;
const [network, plot] = router.querySelectorAll(".s2");
const nodes = network.querySelectorAll("g");
const inputWire = router.querySelector("path.input-wire")!;
const firstWire = router.querySelector("path.first")!;
const secondWire = router.querySelector("path.second")!;
const guide = plot.querySelector("path")!;
const dot = plot.querySelector("circle")!;

function updateRouting() {
  // Compute in hundredths so the flat segment reads exactly 7.
  const x = Math.round(slider.valueAsNumber * 100);
  const first = Math.max(0, x - 100);
  const second = Math.max(0, x - 300);
  const sum = x + 2 * first - 3 * second;
  readout.value = slider.value;
  inputWire.classList.toggle("on", x > 0);
  firstWire.classList.toggle("on", first > 0);
  secondWire.classList.toggle("on", second > 0);
  [x, first, second, sum].forEach((value, i) => {
    nodes[i].classList.toggle("on", value > 0);
    nodes[i].querySelector("text")!.textContent = String(value / 100);
  });

  const cx = 32 + (260 * x) / 500;
  const cy = 200 - (176 * sum) / 700;
  dot.setAttribute("cx", String(cx));
  dot.setAttribute("cy", String(cy));
  guide.setAttribute("d", `M${cx} 200V${cy}H32`);
}

slider.value = presets.querySelector<HTMLInputElement>(":checked")!.value;
updateRouting();
slider.addEventListener("input", updateRouting);
for (const sample of [network, plot]) {
  sample.classList.replace("sample", "live");
}
presets.remove();
slider.closest("label")!.hidden = false;

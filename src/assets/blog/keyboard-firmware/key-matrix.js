const playIcon = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11a.5.5 0 0 0 .77.42l8.5-5.5a.5.5 0 0 0 0-.84l-8.5-5.5A.5.5 0 0 0 4 2.5Z" /></svg>`;
const pauseIcon = `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" /></svg>`;

for (const root of document.querySelectorAll(".key-matrix")) {
  const radios = [...root.querySelectorAll('input[type="radio"]')];
  const play = document.createElement("button");
  play.type = "button";
  play.className = "key-matrix-play";
  root.prepend(play);

  let timer;
  const setScanning = (scanning) => {
    clearInterval(timer);
    timer = scanning
      ? setInterval(() => {
          const next =
            (radios.findIndex((radio) => radio.checked) + 1) % radios.length;
          radios[next].checked = true;
        }, 1000)
      : undefined;
    play.innerHTML = scanning ? pauseIcon : playIcon;
    play.setAttribute(
      "aria-label",
      scanning ? "pause scanning" : "resume scanning",
    );
  };

  play.addEventListener("click", () => setScanning(timer === undefined));
  for (const radio of radios)
    radio.addEventListener("change", () => setScanning(false));

  let pressed = false;
  root.addEventListener("pointerdown", (event) => {
    const control = event.target.closest("label")?.querySelector("input");
    pressed = event.pointerType === "mouse" && event.button === 0 && !!control;
    if (!pressed) return;
    control.checked = control.type === "radio" || !control.checked;
    control.dispatchEvent(new Event("change", { bubbles: true }));
  });
  root.addEventListener("click", (event) => {
    if (pressed && event.detail > 0) event.preventDefault();
    pressed = false;
  });

  setScanning(!matchMedia("(prefers-reduced-motion: reduce)").matches);
}

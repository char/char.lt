export function playerControls(
  demo: Element,
  name: "game" | "maze" | "pendulum" | "transcript",
) {
  const root = demo.querySelector(`[data-player="${name}"]`)!;
  const play = root.querySelector<HTMLButtonElement>("[data-play]")!;
  const suffix = name === "maze" || name === "pendulum" ? " " + name : "";
  return {
    root,
    play,
    rewind: root.querySelector<HTMLButtonElement>("[data-rewind]")!,
    speed: root.querySelector("select")!,
    showPlaying(playing: boolean) {
      const label = (playing ? "Pause" : "Play") + suffix;
      if (play.title === label) return;
      play.title = label;
      play.setAttribute("aria-label", label);
      play.toggleAttribute("data-playing", playing);
    },
  };
}

// Keep the cadence when work finishes early, without accumulating overdue steps.
export function stepScheduler(interval: () => number) {
  let timer: number | undefined;
  let due = 0;
  const cancel = () => window.clearTimeout(timer);
  return {
    cancel,
    restart() {
      cancel();
      due = performance.now() + interval();
    },
    schedule(step: () => void) {
      cancel();
      timer = window.setTimeout(
        () => {
          due = Math.max(performance.now(), due + interval());
          step();
        },
        Math.max(0, due - performance.now()),
      );
    },
  };
}

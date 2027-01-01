import { iframeSandbox } from "@char/mira/sandbox/browser";
import { whenNear } from "../shared/nearby.ts";
import { enableIndentation } from "../shared/indent.ts";
import { transcriptPlayer, type Demo } from "./playback.ts";
import type { AgentRun } from "./experiment.ts";
import type { TimedEvent, TranscriptData } from "./recording.ts";

type AgentDemo = {
  kind: Demo;
  prompt: string;
  onPlayed(): void;
  onPosition?(ms: number, playing: boolean): void;
  load(input: unknown): TranscriptData;
  unavailable(): void;
  updateEditor(): void;
  generate(run: AgentRun<TimedEvent>): Promise<string>;
};

export function connectAgent(demo: HTMLElement, agent: AgentDemo) {
  const transcript = transcriptPlayer(
    demo,
    agent.kind,
    agent.prompt,
    agent.onPlayed,
    agent.onPosition,
  );
  const panel = demo.querySelector("[data-auth]")!;
  const key = panel.querySelector("input")!;
  const start = panel.querySelector<HTMLButtonElement>("[data-live]")!;
  const stop = panel.querySelector<HTMLButtonElement>("[data-stop]")!;
  const status = panel.querySelector("[data-generation]")!;
  const editor = demo.querySelector("textarea")!;
  let generation: AbortController | undefined;

  enableIndentation(editor, agent.kind === "breakout" ? "\t" : "  ");
  if (agent.kind !== "breakout") {
    editor.addEventListener("keydown", (event) => {
      if (event.key === "Escape")
        editor.closest("details")!.querySelector("summary")!.focus();
    });
  }

  // Once a live run starts, even a failed one owns the transcript.
  const recording = new AbortController();
  async function loadRecording(url: string) {
    const { signal } = recording;
    try {
      const response = await fetch(url, {
        mode: "same-origin",
        redirect: "error",
        signal,
      });
      if (!response.ok) throw new Error("Recording unavailable");
      const input = await response.json();
      if (signal.aborted) return;
      const take = agent.load(input);
      transcript.load(take);
    } catch {
      if (!signal.aborted) agent.unavailable();
    }
  }
  const url = demo.dataset.recording;
  if (url)
    whenNear([demo], "0px 0px 350px", () => {
      if (!recording.signal.aborted) void loadRecording(url);
    });

  start.disabled = false;
  start.onclick = async () => {
    if (generation) return;
    const apiKey = key.value.trim();
    if (!apiKey) {
      key.focus();
      status.textContent = "Enter an OpenRouter API key.";
      return;
    }
    key.value = "";
    recording.abort();
    generation = new AbortController();
    const { signal } = generation;
    start.disabled = editor.readOnly = true;
    stop.hidden = stop.disabled = false;
    agent.updateEditor();
    status.textContent = "Generating…";
    const events: TimedEvent[] = [];
    const startedAt = performance.now();
    transcript.follow(events, startedAt);
    let submitted = false;
    try {
      status.textContent = await agent.generate({
        apiKey,
        signal,
        startedAt,
        sandbox: iframeSandbox(),
        onEvent: (entry) => events.push(entry),
      });
      submitted = true;
    } catch (cause) {
      status.textContent = signal.aborted
        ? "Generation stopped"
        : cause instanceof Error
          ? cause.message.replaceAll(apiKey, "[redacted]").slice(0, 160)
          : "Generation failed";
    } finally {
      generation = undefined;
      start.disabled = editor.readOnly = false;
      stop.hidden = true;
      agent.updateEditor();
      transcript.finish(performance.now() - startedAt, submitted);
    }
  };
  stop.onclick = () => {
    if (!generation) return;
    stop.disabled = true;
    status.textContent = "Stopping generation…";
    generation.abort();
  };
}

import { schema as s, type Json } from "@char/mira";
import { playerControls } from "../shared/player.ts";
import type { AgentEvent, TimedEvent, TranscriptData } from "./recording.ts";

export type Demo = "breakout" | "maze" | "pendulum";

function eventsThrough(events: readonly { ms: number }[], ms: number) {
  let lo = 0;
  let hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (events[mid].ms <= ms) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function clockTime(ms: number) {
  const deciseconds = Math.floor(ms / 100);
  const minutes = Math.floor(deciseconds / 600);
  const seconds = String(Math.floor(deciseconds / 10) % 60).padStart(2, "0");
  return `${minutes}:${seconds}.${deciseconds % 10}`;
}

export function transcriptPlayer(
  demo: Element,
  kind: Demo,
  prompt: string,
  onPlayed: () => void,
  onPosition?: (ms: number, playing: boolean) => void,
) {
  const { root, play, rewind, speed, showPlaying } = playerControls(
    demo,
    "transcript",
  );
  const metrics = demo.querySelector("[data-metrics]")!;
  const container = demo.querySelector<HTMLElement>(".transcript")!;
  let log: ReturnType<typeof transcriptRenderer> | undefined;

  const seek = root.querySelector<HTMLInputElement>("input")!;
  const clock = root.querySelector("output")!;

  let mode: "paused" | "playing" | "following" = "paused";
  let liveSince: number | undefined;
  let end = 0;
  let position = 0;
  let rate = Number(speed.value);
  let previousFrame = performance.now();
  let frame = 0;

  function advance(now: number) {
    now = Math.max(now, previousFrame);
    // Recording time keeps advancing even when the playback cursor is paused.
    if (liveSince !== undefined) end = now - liveSince;
    if (mode === "following") position = end;
    let played = false;
    if (mode === "playing") {
      position = Math.min(end, position + (now - previousFrame) * rate);
      if (position === end) {
        mode = liveSince === undefined ? "paused" : "following";
        played = liveSince === undefined;
      }
    }
    previousFrame = now;
    return played;
  }

  function paint() {
    const following = mode === "following";
    const paused = mode === "paused";
    const lastUnit = Math.ceil(end);
    const currentUnit = position === end ? lastUnit : Math.floor(position);
    const time = clockTime(position);
    const total = clockTime(end);
    const value = `${time} / ${total}${following ? " (live)" : ""}`;
    if (clock.textContent !== value) clock.textContent = value;
    const accessibleTime = `${time} of ${total}`;
    if (seek.getAttribute("aria-valuetext") !== accessibleTime)
      seek.setAttribute("aria-valuetext", accessibleTime);
    if (seek.max !== String(lastUnit)) seek.max = String(lastUnit);
    if (seek.value !== String(currentUnit)) seek.value = String(currentUnit);
    seek.disabled = end === 0;
    play.disabled = end === 0 && liveSince === undefined;
    rewind.disabled = paused && position === 0;
    speed.disabled = play.disabled || following;
    const shownRate = String(following ? 1 : rate);
    if (speed.value !== shownRate) speed.value = shownRate;
    showPlaying(!paused);
    log?.seek(position);
    onPosition?.(position, !paused);

    cancelAnimationFrame(frame);
    if (!paused || liveSince !== undefined) frame = requestAnimationFrame(tick);
  }

  function tick(now: number) {
    const played = advance(now);
    paint();
    if (played) onPlayed();
  }

  play.onclick = () => {
    const wasPaused = mode === "paused";
    advance(performance.now());
    if (!wasPaused) mode = "paused";
    else if (liveSince !== undefined && position === end) mode = "following";
    else {
      if (position === end) position = 0;
      mode = "playing";
    }
    paint();
  };
  rewind.onclick = () => {
    advance(performance.now());
    position = 0;
    mode = "paused";
    paint();
  };
  seek.oninput = () => {
    const target = Number(seek.value);
    const atLiveEdge = liveSince !== undefined && seek.value === seek.max;
    advance(performance.now());
    position = atLiveEdge ? end : Math.min(end, target);
    mode = atLiveEdge ? "following" : "paused";
    paint();
  };
  speed.onchange = () => {
    const selected = Number(speed.value);
    advance(performance.now());
    rate = selected;
    paint();
  };

  return {
    load(recording: TranscriptData) {
      log = transcriptRenderer(
        container,
        metrics,
        kind,
        recording.events,
        recording.prompt ?? prompt,
        "prerecorded",
      );
      liveSince = undefined;
      end = recording.elapsedMs;
      position = 0;
      mode = "paused";
      paint();
    },
    follow(entries: readonly TimedEvent[], startedAt: number) {
      log = transcriptRenderer(
        container,
        metrics,
        kind,
        entries,
        prompt,
        "live",
      );
      liveSince = startedAt;
      mode = "following";
      tick(performance.now());
    },
    finish(durationMs: number, played = false) {
      liveSince = undefined;
      end = durationMs;
      const wasFollowing = mode === "following";
      if (wasFollowing) {
        position = end;
        mode = "paused";
      }
      paint();
      if (played && wasFollowing) onPlayed();
    },
  };
}

// The provider streams a JSON string inside an arguments object. Decode only
// complete characters, so a chunk ending in an escape does not flash raw JSON.
function codePrefix(args: string) {
  const opening = /^\s*\{\s*"code"\s*:\s*"/.exec(args);
  if (!opening) return "";
  let code = "";
  for (let i = opening[0].length; i < args.length; i++) {
    const char = args[i];
    if (char === '"') break;
    if (char !== "\\") {
      code += char;
      continue;
    }
    const end = i + (args[i + 1] === "u" ? 6 : 2);
    if (end > args.length) break;
    try {
      code += JSON.parse(`"${args.slice(i, end)}"`);
    } catch {
      break;
    }
    i = end - 1;
  }
  return code;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
) {
  const node = document.createElement(tag);
  if (className !== undefined) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function asRecord(value: Json | undefined) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value
    : undefined;
}

function showValue(value: unknown): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2) ?? String(value);
}

function appendValue(body: HTMLElement, label: string, value: Json) {
  if (value !== null && typeof value === "object" && !Object.keys(value).length)
    return;
  body.append(element("small", undefined, label));
  body.append(element("pre", undefined, showValue(value)));
}

function appendRunError(body: HTMLElement, error: string) {
  body.append(element("p", "tool-error", error));
}

function toolCard(ms: number, demo: Demo, name: string, call: Call): Entry {
  const node = element("details", "transcript-tool");
  const label = element("summary");
  const body = element("div", "tool-body");
  const code = element("pre", "tool-code");
  node.open = !!call.draft;
  node.append(label, body);

  return {
    ms,
    node,
    update(time) {
      const start =
        call.start && call.start.ms <= time ? call.start : undefined;
      const end = call.end && call.end.ms <= time ? call.end : undefined;
      const result = asRecord(end?.output);
      const rejected = name === "run" && result?.submitted === false;
      const state =
        end?.error !== undefined || rejected
          ? "error"
          : end
            ? "complete"
            : start
              ? "running"
              : "drafting";
      if (state === "drafting" && call.draft)
        code.textContent = codePrefix(call.draft.at(time));
      if (node.dataset.state === state) return;
      node.dataset.state = state;
      const labels = {
        error: "Failed",
        complete: "Done",
        running: "Running…",
        drafting: "Writing code…",
      };
      label.replaceChildren(
        element("code", undefined, name),
        " ",
        element("span", "tool-status", labels[state]),
      );
      if (name === "run") {
        if (demo === "maze" && result?.submitted === true)
          label.append(" Submitted");
        if (typeof result?.steps === "number" && result.submitted === true)
          label.append(` ${result.steps.toLocaleString()} steps`);
      }
      if (start && end) {
        const elapsed = end.ms - start.ms;
        const duration =
          elapsed < 1000
            ? `${Math.round(elapsed)} ms`
            : `${(elapsed / 1000).toFixed(1)} s`;
        label.append(" ", element("span", "tool-duration", duration));
      }
      if (
        name === "run" &&
        demo === "pendulum" &&
        typeof result?.outcome === "string"
      )
        label.append(` ${result.outcome}`);
      body.replaceChildren();
      if (state === "drafting") {
        body.append(code);
        return;
      }
      const input = asRecord(start?.input);
      if (name === "codemode" && typeof input?.code === "string")
        body.append(element("pre", "tool-code", input.code));
      else if (name.startsWith("write") && typeof input?.source === "string")
        body.append(element("pre", "tool-code", input.source));
      else if (start) appendValue(body, "Input", start.input);
      if (!end) {
        if (!body.hasChildNodes())
          body.append(
            element(
              "p",
              "tool-note",
              name === "run" ? testing[demo] : "Running…",
            ),
          );
      } else if (end.error !== undefined) appendRunError(body, end.error);
      else if (end.output !== undefined)
        renderResult(body, demo, name, end.output);
    },
  };
}

const testing = {
  breakout: "Testing both starting positions…",
  maze: "Checking shortest paths…",
  pendulum: "Running…",
};

function renderResult(
  body: HTMLElement,
  demo: Demo,
  name: string,
  output: Json,
) {
  const result = asRecord(output);
  if (name === "codemode" && Array.isArray(result?.text)) {
    if (!result.text.length) return;
    const printed = element("details", "tool-printed");
    printed.append(
      element("summary", undefined, `Output (${result.text.length})`),
    );
    for (const item of result.text)
      printed.append(element("pre", undefined, showValue(item)));
    body.append(printed);
  } else if (name.startsWith("write") && result?.written === true) {
    body.append(element("p", "tool-success", `${name.slice(5)} written`));
  } else if (name === "run" && demo === "breakout" && Array.isArray(output)) {
    renderReports(body, output);
  } else if (
    name === "run" &&
    demo !== "pendulum" &&
    result?.submitted === true
  ) {
    const summary = element("p", "tool-success");
    summary.append(element("strong", undefined, "Submitted"));
    summary.append(
      demo === "maze"
        ? `: ${result.developmentPassed} development cases and ${result.blindPassed} unseen cases passed`
        : `: ${result.score} bricks in ${result.steps} steps`,
    );
    body.append(summary);
  } else if (
    name === "run" &&
    demo === "maze" &&
    typeof result?.developmentPassed === "number"
  ) {
    body.append(
      element(
        "p",
        "tool-note",
        `${result.developmentPassed} development cases passed`,
      ),
    );
    if (typeof result.error === "string") {
      const prefix =
        typeof result.failedCase === "number"
          ? `Case ${result.failedCase}: `
          : "";
      appendRunError(body, prefix + result.error);
    }
  } else appendValue(body, "Result", output);
}

const breakoutReport = s.object({
  leftFirst: s.boolean,
  steps: s.integer,
  score: s.integer,
  outcome: s.enum(["limit", "miss", "error"]),
  error: s.optional(s.string),
  lastMoves: s.array(
    s.object({
      ball: s.array(s.integer),
      previousBall: s.array(s.integer),
      paddle: s.integer,
      action: s.string,
    }),
  ),
});

function renderReports(body: HTMLElement, reports: Json[]) {
  const list = element("ul", "tool-runs");
  for (const value of reports) {
    const parsed = breakoutReport.validate(value);
    if (!parsed.success) {
      list.append(element("li", undefined, showValue(value)));
      continue;
    }
    const { leftFirst, steps, score, outcome, error, lastMoves } = parsed.value;
    const item = element("li");
    const head = element("div", "tool-run-head");
    const summary = {
      limit: `Survived ${steps} steps`,
      miss: `Missed after ${steps} steps`,
      error: `Policy error after ${steps} steps`,
    };
    head.append(
      element("strong", undefined, leftFirst ? "Left start" : "Right start"),
      element("span", undefined, summary[outcome]),
      element("span", undefined, `${score} bricks`),
    );
    item.append(head);
    if (error) appendRunError(item, error);
    if (lastMoves.length) {
      const moves = element("details", "tool-moves");
      const history = element("ol");
      for (const { ball, previousBall, paddle, action } of lastMoves) {
        const text = `Ball (${ball.join(", ")}), from (${previousBall.join(", ")}); paddle ${paddle}; ${action}`;
        history.append(element("li", undefined, text));
      }
      moves.append(
        element("summary", undefined, `Last ${lastMoves.length} moves`),
        history,
      );
      item.append(moves);
    }
    list.append(item);
  }
  body.append(list);
}

// Deltas for different tool calls can be interleaved. Index each stream once
// so a seek only has to change the visible prefix, not replay every token.
class Stream {
  text = "";
  offsets: { ms: number; end: number }[] = [];

  append(ms: number, delta: string) {
    this.text += delta;
    this.offsets.push({ ms, end: this.text.length });
  }

  at(ms: number) {
    const count = eventsThrough(this.offsets, ms);
    return count ? this.text.slice(0, this.offsets[count - 1].end) : "";
  }
}

type Entry = { ms: number; node: HTMLElement; update?(ms: number): void };
type Request = { ms: number; end?: { ms: number; duration: string } };
type Call = {
  draft?: Stream;
  start?: { ms: number; input: Json };
  end?: { ms: number; output?: Json; error?: string };
};

function transcriptRenderer(
  log: HTMLElement,
  metrics: Element,
  demo: Demo,
  events: readonly TimedEvent[],
  text: string,
  origin: "prerecorded" | "live",
) {
  const [task, ...instructions] = text.split("\n\n");
  const prompt = element("details", "transcript-prompt");
  prompt.append(
    element("summary", undefined, "Rest of prompt"),
    element("pre", undefined, instructions.join("\n\n")),
  );
  log.replaceChildren(
    element("strong", undefined, "User prompt"),
    element("p", "tool-prose", task),
    prompt,
  );
  log.scrollTop = 0;

  const entries: Entry[] = [];
  const requests = new Map<number, Request>();
  const usage: { ms: number; event: Extract<AgentEvent, { type: "usage" }> }[] =
    [];
  const drafts = new Map<string, Call & { draft: Stream }>();
  const tools = new Map<string, Call>();
  let paragraph: Stream | undefined;
  let indexed = 0;
  let visible = 0;
  let renderedEvents = -1;

  function append({ ms, event }: TimedEvent, previous?: AgentEvent) {
    switch (event.type) {
      case "request.start": {
        const request: Request = { ms };
        requests.set(event.request, request);
        const title = `Request ${event.request} at ${(ms / 1000).toFixed(1)} s`;
        const node = element("small");
        entries.push({
          ms,
          node,
          update(time) {
            const text =
              request.end && request.end.ms <= time
                ? title + request.end.duration
                : title;
            if (node.textContent !== text) node.textContent = text;
          },
        });
        break;
      }
      case "request.end": {
        const request = requests.get(event.request);
        if (!request) break;
        const seconds = ((ms - request.ms) / 1000).toFixed(1);
        const status = event.status === "ok" ? "" : `, ${event.status}`;
        request.end = { ms, duration: ` (${seconds} s${status})` };
        break;
      }
      case "usage":
        usage.push({ ms, event });
        break;
      case "reasoning.delta":
      case "text.delta": {
        if (
          !paragraph ||
          previous?.type !== event.type ||
          previous.request !== event.request
        ) {
          const stream = new Stream();
          paragraph = stream;
          const body = element("p");
          let node: HTMLElement = body;
          if (event.type === "reasoning.delta") {
            node = element("div", "transcript-reasoning");
            node.append(element("small", undefined, "Reasoning"), body);
          }
          entries.push({
            ms,
            node,
            update(time) {
              const text = stream.at(time);
              if (body.textContent !== text) body.textContent = text;
            },
          });
        }
        paragraph.append(ms, event.delta);
        break;
      }
      case "tool-call.delta": {
        const key = `${event.request}:${event.index}`;
        let call = drafts.get(key);
        if (!call) {
          call = { draft: new Stream() };
          drafts.set(key, call);
          entries.push(toolCard(ms, demo, "codemode", call));
        }
        call.draft.append(ms, event.delta);
        break;
      }
      case "tool.start": {
        // Streamed arguments carry a request/index pair, not Mira's call ID.
        const code = asRecord(event.input)?.code;
        let call: Call | undefined =
          event.name === "codemode" && typeof code === "string"
            ? Array.from(drafts.values()).find(
                (c) => !c.start && codePrefix(c.draft.text) === code,
              )
            : undefined;
        if (!call) {
          call = {};
          entries.push(toolCard(ms, demo, event.name, call));
        }
        call.start = { ms, input: event.input };
        tools.set(event.callId, call);
        break;
      }
      case "tool.end": {
        let call = tools.get(event.callId);
        if (!call) {
          call = {};
          entries.push(toolCard(ms, demo, event.name, call));
        }
        call.end = { ms, output: event.output, error: event.error };
        break;
      }
      case "submission":
        entries.push({ ms, node: element("p", undefined, "Policy submitted") });
        break;
    }
  }
  return {
    seek(ms: number) {
      const count = eventsThrough(events, ms);
      if (count === renderedEvents) return;
      renderedEvents = count;
      while (indexed < count) {
        append(events[indexed], events[indexed - 1]?.event);
        indexed++;
      }
      const follow = log.scrollHeight - log.clientHeight - log.scrollTop < 16;
      const target = eventsThrough(entries, ms);
      while (visible > target) entries[--visible].node.remove();
      while (visible < target) log.append(entries[visible++].node);
      for (let i = 0; i < visible; i++) entries[i].update?.(ms);
      if (follow) log.scrollTop = log.scrollHeight;
      updateMetrics(ms);
    },
  };

  function updateMetrics(ms: number) {
    let input = 0,
      output = 0,
      cost = 0,
      costs = 0,
      usageCount = 0,
      started = 0;
    for (const request of requests.values()) if (request.ms <= ms) started++;
    for (const entry of usage) {
      if (entry.ms > ms) break;
      const { inputTokens, outputTokens, costUsd } = entry.event;
      input += inputTokens;
      output += outputTokens;
      usageCount++;
      if (costUsd !== null) {
        costs++;
        cost += costUsd;
      }
    }
    const tokens = usageCount
      ? `${input.toLocaleString()} in, ${output.toLocaleString()} out`
      : "No token data";
    const charge = costs
      ? `$${cost.toFixed(6)}${costs < started ? " (partial)" : ""}`
      : "No cost data";
    const fields = [tokens, charge];
    if (origin === "prerecorded") fields.unshift("(prerecorded)");
    metrics.replaceChildren(
      ...fields.map((text) => element("span", undefined, text)),
    );
  }
}

import {
  conversation,
  schema as s,
  tool,
  type Json,
  type Model,
} from "@char/mira";
import { codemode, type Sandbox } from "@char/mira/codemode";
import { captureModel, credentialForms } from "./capture.ts";
import type { CapturedEvent } from "./recording.ts";

type ExperimentEvent = {
  ms: number;
  event: CapturedEvent;
};
export type AgentRun<Event = ExperimentEvent> = {
  apiKey: string;
  signal: AbortSignal;
  onEvent: (entry: Event) => void;
  sandbox: Sandbox;
  model?: Model;
  startedAt: number;
};

export type Evaluation<Submission> = {
  feedback: Json;
  submission?: Submission;
};

type Experiment<Submission> = {
  target: "solver" | "controller" | "policy";
  prompt: string;
  sourceLimit: number;
  description: string;
  limits: {
    runs: number;
    turns: number;
    deadlineMs?: number;
    tokensPerTurn?: number;
    charsPerTurn?: number;
    scriptMs: number;
  };
  evaluate(
    source: string,
    signal: AbortSignal,
  ): Promise<Evaluation<Submission>>;
  onSubmit?(submission: Submission, redact: (text: string) => string): void;
};

export async function runExperiment<Submission>(
  { apiKey, signal, onEvent, sandbox, model: provider, startedAt }: AgentRun,
  {
    target,
    prompt,
    sourceLimit,
    description,
    limits,
    evaluate,
    onSubmit,
  }: Experiment<Submission>,
): Promise<Submission> {
  signal.throwIfAborted();
  const deadline =
    limits.deadlineMs === undefined
      ? undefined
      : AbortSignal.timeout(limits.deadlineMs);
  const secrets = credentialForms(apiKey);
  const done = new AbortController();
  let source: string | undefined;
  let submission: Submission | undefined;
  let evaluating = false;
  let runs = 0;
  const { model, record, redact } = captureModel(apiKey, startedAt, onEvent, {
    model: provider,
    maxTokens: limits.tokensPerTurn,
    maxRequestChars: limits.charsPerTurn,
  });
  const chat = conversation({
    model,
    extensions: [
      codemode({
        sandbox,
        timeout: limits.scriptMs,
      }),
    ],
    tools: [
      tool({
        name: `write${target[0].toUpperCase()}${target.slice(1)}`,
        description: `Replace the current JavaScript ${target} source.`,
        input: s.object({
          source: s.stringWith({
            minLength: 1,
            maxLength: sourceLimit,
          }),
        }),
        execute(input) {
          if (submission !== undefined)
            throw new Error(`The submitted ${target} is frozen`);
          if (evaluating) throw new Error("A run is in progress");
          if (!input.source.trim() || input.source.length > sourceLimit)
            throw new Error("Invalid source length");
          if (secrets.some((secret) => input.source.includes(secret)))
            throw new Error("Source contains a credential");
          source = input.source;
          return { written: true };
        },
      }),
      tool({
        name: "run",
        description,
        input: s.object({}),
        async execute(_, { signal }): Promise<Json> {
          if (submission !== undefined)
            throw new Error(`The submitted ${target} is frozen`);
          if (evaluating) throw new Error("A run is in progress");
          if (source === undefined) throw new Error(`Write a ${target} first`);
          if (runs >= limits.runs) throw new Error("Evaluation limit reached");
          runs++;
          evaluating = true;
          try {
            const result = await evaluate(source, signal);
            signal.throwIfAborted();
            if (result.submission !== undefined) {
              submission = result.submission;
              onSubmit?.(submission, redact);
            }
            return result.feedback;
          } finally {
            evaluating = false;
          }
        },
      }),
    ],
  });
  const unsubscribe = chat.subscribe((event) => {
    if (event.type === "tool.start" || event.type === "tool.end") record(event);
    if (
      submission !== undefined &&
      event.type === "tool.end" &&
      event.name === "codemode" &&
      event.parentCallId === undefined
    )
      done.abort();
  });
  const run = chat.send(prompt, {
    signal: AbortSignal.any([
      signal,
      done.signal,
      ...(deadline ? [deadline] : []),
    ]),
    maxTurns: limits.turns,
  });
  try {
    await run.result;
  } catch (error) {
    signal.throwIfAborted();
    if (deadline?.aborted) throw new Error("Generation deadline reached");
    if (!done.signal.aborted) throw error;
  } finally {
    unsubscribe();
    run.abort();
  }
  signal.throwIfAborted();
  if (submission === undefined) throw new Error(`No ${target} submitted`);
  return submission;
}

import type { Json, Model } from "@char/mira";
import { openrouter } from "@char/mira/providers/openrouter";
import { modelId } from "#/src/blog/on-weight-space-programming/shared/model.ts";
import type { CapturedEvent } from "./recording.ts";

export function credentialForms(key: string) {
  return key ? [...new Set([key, JSON.stringify(key).slice(1, -1)])] : [];
}

export function captureModel(
  apiKey: string,
  startedAt: number,
  onEvent: (entry: { ms: number; event: CapturedEvent }) => void,
  options: {
    model?: Model;
    maxTokens?: number;
    maxRequestChars?: number;
  },
) {
  const provider =
    options.model ??
    openrouter({
      apiKey,
      fetch:
        options.maxTokens === undefined
          ? undefined
          : async (input, init) => {
              const body = JSON.parse(String(init?.body));
              const response = await fetch(input, {
                ...init,
                credentials: "omit",
                redirect: "error",
                body: JSON.stringify({
                  ...body,
                  max_tokens: options.maxTokens,
                }),
              });
              if (response.ok) return response;
              void response.body?.cancel().catch(() => {});
              return new Response(null, { status: response.status });
            },
    }).model(modelId);
  let request = 0;

  const secrets = credentialForms(apiKey);
  const longestSecret = Math.max(0, ...secrets.map((secret) => secret.length));

  function redact(text: string) {
    for (const secret of secrets) {
      text = text.replaceAll(secret, "[redacted]");
    }
    return text;
  }

  function redactJson(value: Json): Json {
    if (typeof value === "string") return redact(value);
    if (Array.isArray(value)) return value.map(redactJson);
    if (value !== null && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [
          redact(key),
          redactJson(child),
        ]),
      );
    }
    return value;
  }

  function record(event: CapturedEvent) {
    const ms = performance.now() - startedAt;
    switch (event.type) {
      case "reasoning.delta":
      case "text.delta":
      case "tool-call.delta":
        event = { ...event, delta: redact(event.delta) };
        break;
      case "tool.start":
      case "tool.end":
        event = redactJson(event as Json) as typeof event;
        break;
    }
    onEvent({ ms, event });
  }

  const model: Model = {
    provider: provider.provider,
    id: provider.id,
    async generate(input, emit) {
      const id = ++request;
      record({ type: "request.start", request: id });
      let status: "ok" | "error" | "aborted" = "error";
      const tails = new Map<string | number, string>();
      let chars = 0;
      let exceeded = false;
      try {
        const answer = await provider.generate(input, (delta) => {
          chars += delta.delta.length;
          if (chars > (options.maxRequestChars ?? Infinity)) {
            exceeded = true;
            throw new Error("Model output limit reached");
          }
          if (longestSecret > 1) {
            // Mask a chunk that would complete the credential in a split stream.
            // Keep the provider event's timestamp and never buffer raw headers.
            const stream =
              delta.type === "tool-call.delta" ? delta.index : delta.type;
            const tail = tails.get(stream) ?? "";
            const joined = tail + delta.delta;
            tails.set(stream, joined.slice(1 - longestSecret));
            const crossesChunk = secrets.some((secret) => {
              const from = Math.max(0, tail.length - secret.length + 1);
              const index = joined.indexOf(secret, from);
              return index >= 0 && index < tail.length;
            });
            record({
              ...delta,
              delta: crossesChunk ? "[redacted]" : delta.delta,
              request: id,
            });
          } else record({ ...delta, request: id });
          emit(delta);
        });
        if (answer.usage) {
          const {
            inputTokens,
            outputTokens,
            cacheReadTokens,
            cacheWriteTokens,
            raw,
          } = answer.usage;
          const cost = raw?.cost;
          record({
            type: "usage",
            request: id,
            inputTokens:
              inputTokens + (cacheReadTokens ?? 0) + (cacheWriteTokens ?? 0),
            outputTokens,
            costUsd:
              typeof cost === "number" && Number.isFinite(cost) ? cost : null,
          });
        }
        status = "ok";
        return answer;
      } catch (error) {
        if (input.signal?.aborted) {
          status = "aborted";
          input.signal.throwIfAborted();
        }
        if (exceeded) throw new Error("Model output limit reached");
        const http =
          error instanceof Error
            ? /^openrouter HTTP (\d{3}):/.exec(error.message)
            : null;
        throw new Error(
          http ? `OpenRouter HTTP ${http[1]}` : "Inference request failed",
        );
      } finally {
        record({ type: "request.end", request: id, status });
      }
    },
  };
  return { model, record, redact };
}

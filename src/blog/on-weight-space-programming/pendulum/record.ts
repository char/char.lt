import { readTextFile } from "avril:fs";
import { modelId } from "../shared/model.ts";
import { createRecorder } from "../shared/recorder.ts";
import {
  limits,
  parseRecording,
  prompt,
  runPendulumAgent,
  type Recording,
} from "#/src/assets/blog/on-weight-space-programming/mira/pendulum-run.ts";

const output = ".scratch/wsp-pendulum-recording-v1.json";
const recorder = createRecorder(output, limits.deadlineMs);
const recording: Recording = {
  version: 1,
  demo: "pendulum",
  modelId,
  prompt,
  events: [],
  attempts: [],
  elapsedMs: 0,
  status: "running",
};
const run = recorder.agent(recording.events, (entry) => {
  const { event } = entry;
  if (event.type === "tool.end" && event.name === "run") {
    console.log(
      `Attempt ${recording.attempts.length}: ${recording.attempts.at(-1)?.outcome ?? "failed"}`,
    );
    recorder.checkpoint(recording, `${output}.checkpoint`, () =>
      console.warn("Could not save the attempt checkpoint"),
    );
  }
});
try {
  await runPendulumAgent(run, recording.attempts);
  recording.status = "complete";
} catch (cause) {
  Object.assign(recording, recorder.failure(cause, 160));
}
// Keep the credential-checked take even if the player can't read it.
await recorder.save(recording);
parseRecording(JSON.parse(await readTextFile(output)));
console.log(`Saved ${recording.status} recording to ${output}`);
if (recording.status !== "complete") throw new Error(recording.error);

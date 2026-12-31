import { createRecorder } from "../shared/recorder.ts";
import {
  modelId,
  prompt,
  runAgent,
} from "#/src/assets/blog/on-weight-space-programming/mira/run.ts";
import type { Recording } from "#/src/assets/blog/on-weight-space-programming/mira/recording.ts";

const output = ".scratch/mira-recording-v1.json";
const recorder = createRecorder(output, 480_000);
const recording: Recording = {
  version: 1,
  modelId,
  prompt,
  status: "running",
  elapsedMs: 0,
  events: [],
};

await recorder.save(recording);
let saveError = false;
const timer = setInterval(() => {
  recorder.checkpoint(recording, output, () => {
    saveError = true;
  });
}, 2000);
try {
  const submission = await runAgent(recorder.agent(recording.events));
  recording.status = "complete";
  console.log(
    `Recorded ${submission.rollout.score} bricks in ${submission.rollout.actions.length} steps.`,
  );
} catch (error) {
  Object.assign(recording, recorder.failure(error));
  throw new Error(recording.error);
} finally {
  clearInterval(timer);
  await recorder.save(recording);
  if (saveError) console.warn("A periodic checkpoint could not be saved.");
  console.log(`Saved ${recording.status} recording to ${output}`);
}

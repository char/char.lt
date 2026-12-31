import { createRecorder } from "../shared/recorder.ts";
import { modelId } from "../shared/model.ts";
import {
  mazeAgentLimits,
  prompt,
  runMazeAgent,
} from "#/src/assets/blog/on-weight-space-programming/mira/maze-run.ts";
import {
  parseMazeRecording,
  type MazeRecording,
} from "#/src/assets/blog/on-weight-space-programming/mira/maze-recording.ts";

const output = ".scratch/wsp-maze-recording-v1.json";
const recorder = createRecorder(output, mazeAgentLimits.deadlineMs);
const take: MazeRecording = {
  status: "running",
  version: 1,
  demo: "maze",
  modelId,
  prompt,
  elapsedMs: 0,
  events: [],
};
let recording: MazeRecording;
try {
  const submission = await runMazeAgent(recorder.agent(take.events));
  recording = { ...take, status: "complete", submission };
} catch (cause) {
  recording = {
    ...take,
    ...recorder.failure(cause, 160),
  };
}
await recorder.save(recording);
parseMazeRecording(recording);
console.log(`Saved ${recording.status} recording to ${output}`);
if (recording.status !== "complete")
  throw new Error(recording.error ?? "Recording did not complete");

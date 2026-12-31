import { schema as s } from "@char/mira";
import { solverLimits } from "#/src/blog/on-weight-space-programming/maze/maze-solver.ts";
import { parseTake, recordingFields } from "./recording.ts";

const submission = s.object({
  source: s.stringWith({ minLength: 1, maxLength: solverLimits.source }),
  developmentCases: s.integerWith({ minimum: 1 }),
  blindCases: s.integerWith({ minimum: 1 }),
});
export type SolverSubmission = s.Infer<typeof submission>;

const common = { ...recordingFields, demo: s.literal("maze") };
const mazeRecordingSchema = s.union([
  s.object({ ...common, status: s.literal("complete"), submission }),
  s.object({
    ...common,
    status: s.enum(["running", "error", "aborted"]),
    error: s.optional(s.string),
  }),
]);
export type MazeRecording = s.Infer<typeof mazeRecordingSchema>;

export function parseMazeRecording(input: unknown) {
  return parseTake(mazeRecordingSchema, input);
}

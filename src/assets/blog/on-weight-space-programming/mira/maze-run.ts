import { credentialForms } from "./capture.ts";
import type { Sandbox } from "@char/mira/codemode";
import { runExperiment, type AgentRun, type Evaluation } from "./experiment.ts";
import {
  generateMaze,
  makeMaze,
  mazeSize,
} from "#/src/blog/on-weight-space-programming/maze/maze-board.ts";
import {
  solveMaze,
  solverLimits,
} from "#/src/blog/on-weight-space-programming/maze/maze-solver.ts";
import type { SolverSubmission } from "./maze-recording.ts";

export const mazeAgentLimits = {
  turns: 12,
  runs: 8,
  tokensPerTurn: 4096,
  charsPerTurn: 32_000,
  deadlineMs: 240_000,
  scriptMs: 26_000,
  scriptChars: 20_000,
  toolCallsPerScript: 6,
  scriptOutput: 2_000,
};

// Two equally short routes around a ring, alongside generated cases with
// different amounts of connectivity. The low-link case takes a winding route.
const tie = makeMaze(
  Array.from({ length: mazeSize }, (_, r) =>
    Array.from({ length: mazeSize }, (_, c) => {
      if (r === 1 && c === 1) return "S";
      if (r === 28 && c === 28) return "G";
      if (r < 1 || c < 1 || r > 28 || c > 28) return "#";
      return r === 1 || r === 28 || c === 1 || c === 28 ? "." : "#";
    }).join(""),
  ),
);
const development = [
  tie,
  ...[5, 23, 61, 136, 201, 500, 808].map((seed, i) =>
    generateMaze(seed, 4 + i * 6),
  ),
];
const blind = [
  generateMaze(0xc371, 7),
  generateMaze(0x7d030204, 29),
  generateMaze(0xcb49f03e, 42),
];

export const prompt = `Write a reusable JavaScript maze solver (not directions for a single maze) that returns a shortest path from S to G.

Define a synchronous function \`solve(maze)\`. Its only input is a rectangular array of ASCII row strings (30×30 in the tests): \`'#'\` is a wall, \`'.'\` is open, \`'S'\` is the sole start, and \`'G'\` is the sole goal. Every case has a route. Coordinates are zero-based \`[row, column]\` from the top left.

Move one cell up, down, left, or right per step. Don’t cross walls, move diagonally, or wrap around edges. Return an ordered array of integer \`[row, column]\` pairs starting at \`S\` and ending at \`G\`, containing no more cells than the maze. If several paths tie for shortest, any of them is fine. For format only, \`["S.G"]\` returns \`[[0,0],[0,1],[0,2]]\`.

Please call the optional synchronous global \`visit(row, column)\` as you explore cells so the visualization can display your search. These reports don’t affect acceptance; only the first ${solverLimits.visits} distinct valid cells are shown. Return the path separately.

Each maze runs in a fresh isolated sandbox with only the row strings and \`visit\` (no tools or network). Solver limits: at most ${solverLimits.source} characters of source and ${solverLimits.caseMs} ms per case.

Save and test your solver with the provided tools, awaiting updates and tests in order. Each test checks ${development.length} development cases, then ${blind.length} unseen cases if those pass. The host checks legality and shortest distance. The first solver to pass both batches is submitted automatically; do not optimize anything else.

Limits: ${mazeAgentLimits.runs} runs, ${mazeAgentLimits.turns} model turns, ${mazeAgentLimits.tokensPerTurn} output tokens (at most ${mazeAgentLimits.charsPerTurn} characters) per turn, and ${mazeAgentLimits.deadlineMs / 1000} seconds total. Each codemode script has at most ${mazeAgentLimits.scriptChars} characters, ${mazeAgentLimits.toolCallsPerScript} tool calls, ${mazeAgentLimits.scriptMs / 1000} seconds, and under ${mazeAgentLimits.scriptOutput} characters of printed and returned output, with no persistent script storage.`;

// Mira already isolates the script. This adapter narrows the payloads and
// call count for this demo without adding capabilities to its sandbox.
function boundedCodemode(sandbox: Sandbox, apiKey: string): Sandbox {
  const secrets = credentialForms(apiKey);
  return {
    limits: sandbox.limits,
    execute(options) {
      function checkInput(input: string, max: number) {
        if (input.length > max)
          throw new Error(`Tool input exceeds ${max} characters`);
        if (secrets.some((secret) => input.includes(secret)))
          throw new Error("Tool input contains a credential");
      }
      checkInput(options.code, mazeAgentLimits.scriptChars);
      let calls = 0;
      return sandbox.execute({
        ...options,
        code: `
          const script = new (Object.getPrototypeOf(async function () {}).constructor)("tools", "text", "store", "load", ${JSON.stringify(options.code)});
          const stringify = JSON.stringify, parse = JSON.parse, str = String, fail = Error;
          let remaining = ${mazeAgentLimits.scriptOutput};
          const bound = (output) => {
            remaining -= output.length + 1;
            if (remaining < 0) throw new fail("Codemode output limit reached");
            return output;
          };
          const noStorage = () => { throw new fail("Storage is disabled for this demo"); };
          try {
            const value = await script(tools, (x) => text(bound(typeof x === "object" ? stringify(x) : str(x))), noStorage, noStorage);
            if (value !== undefined) return parse(bound(stringify(value)));
          } catch (cause) {
            throw new fail(typeof cause?.message === "string" ? cause.message.slice(0, 200) : "Codemode failed");
          }
        `,
        async call(name, input, signal) {
          if (++calls > mazeAgentLimits.toolCallsPerScript)
            throw new Error("Tool call limit reached for this script");
          checkInput(JSON.stringify(input), mazeAgentLimits.scriptChars);
          return options.call(name, input, signal);
        },
      });
    },
  };
}

export async function runMazeAgent(run: AgentRun): Promise<SolverSubmission> {
  const { sandbox, apiKey } = run;
  const source = await runExperiment<string>(
    { ...run, sandbox: boundedCodemode(sandbox, apiKey) },
    {
      target: "solver",
      prompt,
      sourceLimit: solverLimits.source,
      limits: mazeAgentLimits,
      description:
        "Check the current source. Automatically submit the first source to pass both batches.",
      async evaluate(candidate, signal): Promise<Evaluation<string>> {
        for (const [index, maze] of development.entries()) {
          const result = await solveMaze(candidate, maze, sandbox, signal);
          if ("error" in result)
            return {
              feedback: {
                submitted: false,
                developmentPassed: index,
                failedCase: index + 1,
                error: result.error,
              },
            };
        }
        for (const maze of blind) {
          const result = await solveMaze(candidate, maze, sandbox, signal);
          if ("error" in result)
            return {
              feedback: {
                submitted: false,
                developmentPassed: development.length,
                error: "The solver did not pass the unseen batch",
              },
            };
        }
        return {
          submission: candidate,
          feedback: {
            submitted: true,
            developmentPassed: development.length,
            blindPassed: blind.length,
          },
        };
      },
    },
  );
  return {
    source,
    developmentCases: development.length,
    blindCases: blind.length,
  };
}

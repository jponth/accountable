// Stop hook: runs `npm run check:quick` when the agent finishes a turn.
// On failure it blocks the stop and sends the output back to the agent to fix.
// It blocks only once: when the agent is already continuing because of this hook
// (stop_hook_active), it lets it stop, so it can't loop forever.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8"));
if (input.stop_hook_active) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR || input.cwd;

// Nothing changed since the last commit: nothing new to check
const status = spawnSync("git", ["status", "--porcelain"], { cwd, encoding: "utf8" });
if (status.status === 0 && status.stdout.trim() === "") process.exit(0);

const run = spawnSync("npm", ["run", "check:quick"], {
  cwd,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
if (run.status === 0) process.exit(0);

const output = `${run.stdout}${run.stderr}`.trim().split("\n");
const tail = output.slice(-80).join("\n");
process.stderr.write(
  `npm run check:quick failed. Fix the cause, without loosening any rule, then run it again.\n\n${tail}\n`,
);
process.exit(2);

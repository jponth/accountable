// PreToolUse hook for the ui-check subagent (set in .claude/agents/ui-check.md).
// The Playwright MCP server writes files (screenshots, snapshots) into .playwright-mcp/.
// This lets a Playwright tool run only if any filename it is given is a bare name,
// so nothing can be written outside that folder.
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8"));
const filename = input.tool_input?.filename;

if (filename !== undefined && filename !== null) {
  const name = String(filename);
  if (!name || /[/\\]/.test(name) || name.includes("..") || name.startsWith("~")) {
    process.stderr.write(
      `Blocked by ui-check's file hook: "${name}" is not a bare filename. ` +
        "Pass a plain name such as dashboard-light.png; the Playwright MCP server saves it in .playwright-mcp/.\n",
    );
    process.exit(2);
  }
}
process.exit(0);

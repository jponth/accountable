// PreToolUse hook for the ui-check subagent (set in .claude/agents/ui-check.md).
// The Playwright MCP server saves a file with an explicit name relative to the workspace
// root (its --output-dir only covers automatically named files). So a Playwright tool may
// run only if any filename it is given is exactly .playwright-mcp/<bare name>, which
// git ignores. Nothing can be written anywhere else.
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8"));
const filename = input.tool_input?.filename;

if (filename !== undefined && filename !== null) {
  const name = String(filename);
  const bare = name.startsWith(".playwright-mcp/") ? name.slice(".playwright-mcp/".length) : "";
  if (!bare || /[/\\]/.test(bare) || bare.includes("..") || bare.startsWith("~")) {
    process.stderr.write(
      `Blocked by ui-check's file hook: "${name}" is not .playwright-mcp/<name>. ` +
        "Pass a filename such as .playwright-mcp/dashboard-light.png.\n",
    );
    process.exit(2);
  }
}
process.exit(0);

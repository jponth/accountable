// PreToolUse hook: blocks any edit to a .env file (.env.example and the like are fine).
// Covers the file tools, plus shell commands that write to, move or delete .env.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8"));
const tool = input.tool_name;
const args = input.tool_input ?? {};

function block() {
  process.stderr.write(
    "Editing .env is blocked by a project hook. Ask the user to change it themselves.\n",
  );
  process.exit(2);
}

if (tool === "Bash") {
  const command = String(args.command ?? "");
  // ".env" as a whole path segment, not .env.example or .envrc
  const env = String.raw`(^|[\s'"=/])\.env(?![\w.-])`;
  const writes = [
    String.raw`>>?\s*['"]?([\w./-]*/)?\.env(?![\w.-])`, // redirect into it
    String.raw`\b(tee|truncate|rm|mv|cp|ln|touch|chmod|dd)\b[^|;&]*` + env,
    String.raw`\b(sed|perl)\b[^|;&]*\s-[a-zA-Z]*i[^|;&]*` + env, // in-place edit
  ];
  if (writes.some((pattern) => new RegExp(pattern).test(command))) block();
  process.exit(0);
}

const path = String(args.file_path ?? args.notebook_path ?? "");
if (basename(path) === ".env") block();

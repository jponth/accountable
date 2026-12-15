// PreToolUse hook for the reviewer subagent (set in .claude/agents/reviewer.md).
// Lets a Bash command run only if every part of it is a read-only command on the list below.
// Anything else is blocked: unknown commands, writing redirects, $(...) and backticks.
import { readFileSync } from "node:fs";

// Git subcommands that only read
const GIT_READ = new Set([
  "diff",
  "log",
  "show",
  "status",
  "branch",
  "merge-base",
  "rev-parse",
  "rev-list",
  "ls-files",
  "ls-tree",
  "blame",
  "grep",
  "shortlog",
  "describe",
  "cat-file",
  "diff-tree",
  "name-rev",
]);

// Other commands that only read, each with the flags that would make it write or run something
const READ = {
  grep: [],
  rg: ["--pre"],
  ls: [],
  cat: [],
  head: [],
  tail: [],
  wc: [],
  find: ["-delete", "-exec", "-execdir", "-ok", "-okdir", "-fprint", "-fprint0", "-fprintf", "-fls"],
  sort: ["-o", "--output"],
  uniq: [],
  cut: [],
  diff: [],
  file: [],
  stat: [],
  pwd: [],
  echo: [],
  jq: [],
  basename: [],
  dirname: [],
  realpath: [],
};

// git branch flags that change branches, and git flags that write to a file
const GIT_BRANCH_WRITE = /^(-[dDmMcCfu]|--(delete|move|copy|force|set-upstream-to|unset-upstream|edit-description))/;
const GIT_WRITE = /^--output/;

function block(reason) {
  process.stderr.write(
    `Blocked by the reviewer's read-only hook: ${reason}. ` +
      "The reviewer only runs read-only commands (git diff, git log, git show, grep, ls, cat and the like).\n",
  );
  process.exit(2);
}

// A redirect is fine only when it goes to /dev/null or merges stderr and stdout
function checkRedirect(rest) {
  if (!/^>?\s*(&[12]|\/dev\/null)(?![\w/])/.test(rest)) block("writing to a file with a redirect");
}

// Splits a command into its parts (at ;, &, |, newlines), each a list of words, respecting quotes
function split(command) {
  const parts = [[]];
  let word = "";
  let quote = "";
  const endWord = () => {
    if (word) parts[parts.length - 1].push(word);
    word = "";
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote === "'") {
      if (c === "'") quote = "";
      else word += c;
      continue;
    }
    if (c === "`" || (c === "$" && command[i + 1] === "(")) block("command substitution");
    if (c === "\\") {
      word += command[++i] ?? "";
    } else if (quote === '"') {
      if (c === '"') quote = "";
      else word += c;
    } else if (c === "'" || c === '"') {
      quote = c;
    } else if (c === ">") {
      checkRedirect(command.slice(i + 1));
      if (word === "1" || word === "2") word = ""; // the stream number of 2>/dev/null
      endWord();
      i += command.slice(i + 1).match(/^>?\s*(&[12]|\/dev\/null)/)[0].length;
    } else if (/[;&|\n]/.test(c)) {
      endWord();
      parts.push([]);
    } else if (/\s/.test(c)) {
      endWord();
    } else {
      word += c;
    }
  }
  if (quote) block("unbalanced quotes");
  endWord();
  return parts.filter((part) => part.length > 0);
}

function checkGit(args) {
  const sub = args[0];
  if (!GIT_READ.has(sub)) block(`git ${sub ?? ""} is not a read-only git command`);
  if (args.some((arg) => GIT_WRITE.test(arg))) block("git writing to a file");
  if (sub === "branch" && args.some((arg) => GIT_BRANCH_WRITE.test(arg))) block("git branch changing a branch");
}

function checkPart(part) {
  const [name, ...args] = part;
  if (name === "git") return checkGit(args);
  const banned = READ[name];
  if (!banned) block(`${name} is not on the read-only list`);
  const bad = args.find((arg) => banned.some((flag) => arg === flag || arg.startsWith(`${flag}=`)));
  if (bad) block(`${name} ${bad} can write or run commands`);
}

const input = JSON.parse(readFileSync(0, "utf8"));
if (input.tool_name === "Bash") {
  split(String(input.tool_input?.command ?? "")).forEach(checkPart);
}
process.exit(0);

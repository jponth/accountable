// npm run test:postgres: the opt-in Postgres tests (test_postgres.py, test_search_postgres.py)
// against a throwaway Postgres 17 in Docker, which is removed afterwards whatever happens.
// Needs Docker running. Never touches Supabase or the local SQLite file.
import { spawnSync } from "node:child_process";

const NAME = "accountable-test-postgres";
const PORT = "55432";
const IMAGE = "postgres:17-alpine";

// Every Docker call has a time limit, so a Docker that's stuck starting can't hang the run.
const SECONDS = 1000;

function run(command, args, options = {}) {
  return spawnSync(command, args, { stdio: "inherit", ...options });
}

function quiet(command, args, timeout = 30 * SECONDS) {
  return spawnSync(command, args, { stdio: "ignore", timeout }).status === 0;
}

if (!quiet("docker", ["info"], 20 * SECONDS)) {
  console.error(
    "Docker isn't running or isn't answering. Start or restart Docker, then try again.",
  );
  process.exit(1);
}

quiet("docker", ["rm", "-f", NAME]);
const started = run(
  "docker",
  [
    "run",
    "-d",
    "--rm",
    "--name",
    NAME,
    "-e",
    "POSTGRES_HOST_AUTH_METHOD=trust",
    "-e",
    "POSTGRES_DB=scratch",
    "-p",
    `127.0.0.1:${PORT}:5432`,
    IMAGE,
  ],
  { timeout: 300 * SECONDS }, // the first run downloads the image
);
if (started.status !== 0) process.exit(started.status ?? 1);

let status = 1;
try {
  const ready = Array.from({ length: 60 }).some(() => {
    if (
      quiet("docker", ["exec", NAME, "pg_isready", "-U", "postgres", "-d", "scratch"], 10 * SECONDS)
    )
      return true;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000); // a second, on any OS
    return false;
  });
  if (!ready) throw new Error("Postgres didn't start within a minute");
  status =
    run(
      "uv",
      [
        "run",
        "pytest",
        "--no-cov",
        "backend/tests/test_postgres.py",
        "backend/tests/test_search_postgres.py",
      ],
      {
        env: {
          ...process.env,
          ACCOUNTABLE_TEST_POSTGRES_URL: `postgresql://postgres@127.0.0.1:${PORT}/scratch`,
        },
      },
    ).status ?? 1;
} catch (error) {
  console.error(error.message);
} finally {
  quiet("docker", ["rm", "-f", NAME]);
}
process.exit(status);

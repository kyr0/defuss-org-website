import { afterAll, beforeAll, expect, test } from "bun:test";
import { cpSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Run the real Makefile in a separate checkout without .env. One fixed directory bounds
// the disk use. Copying bun.lock again makes it newer than the last install there,
// so each run installs: from scratch the first time, as an update afterwards.
const root = resolve(import.meta.dir, "..");
const copy = join(tmpdir(), "defuss-org start");
const inputs = ["Makefile", "package.json", "bun.lock", "sources.json", "assets", "scripts", "src"];
const inherited = ["PORT", "MAKEFLAGS", "MFLAGS", "MAKELEVEL", "MAKEOVERRIDES"];
let blocker: ReturnType<typeof Bun.serve> | undefined;

function make(verb: string, env: Record<string, string> = {}) {
  const clean = Object.entries(process.env).filter(([key]) => !inherited.includes(key));
  const run = Bun.spawnSync(["make", verb], {
    cwd: copy,
    env: { ...Object.fromEntries(clean), ...env },
  });
  return { code: run.exitCode, text: run.stdout.toString() + run.stderr.toString() };
}

beforeAll(() => {
  mkdirSync(copy, { recursive: true });
  for (const name of inputs) cpSync(join(root, name), join(copy, name), { recursive: true });
  make("stop"); // A server left by an interrupted run.
  try {
    blocker = Bun.serve({ hostname: "127.0.0.1", port: 8080, fetch: () => new Response("other") });
  } catch (error) {
    // Another program already occupying the port is the state under test.
    if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") throw error;
  }
});

afterAll(async () => {
  make("stop");
  await blocker?.stop(true);
});

test("make start installs missing packages and prints a working URL beside a busy port 8080", async () => {
  const start = make("start");
  expect(start.text).toContain("bun install --frozen-lockfile");
  expect(start.code).toBe(0);
  const line = start.text.match(/^running pid=\d+ url=(http:\/\/127\.0\.0\.1:(\d+)\/)$/m);
  expect(line).not.toBeNull();
  expect(line![2]).not.toBe("8080");
  const page = await fetch(line![1]);
  expect(page.status).toBe(200);
  expect(await page.text()).toContain("<title>defuss ecosystem");

  expect(make("status").text.trim()).toBe(line![0]);
  const again = make("start");
  expect(again.text).toContain(line![0]);
  expect(again.text).not.toContain("bun install");
  expect(make("stop").code).toBe(0);
  expect(make("status").text).toContain("stopped");
}, 60_000);

test("make start fails when the requested PORT is busy", async () => {
  // The log keeps lines from earlier runs, so read only what this start appends.
  const log = join(copy, "var/log/defuss-org.stderr");
  const before = Bun.file(log).size;
  const start = make("start", { PORT: "8080" });
  expect(start.code).not.toBe(0);
  expect(start.text).toContain("not listening, see make log");
  expect(await Bun.file(log).slice(before).text()).toContain("EADDRINUSE");
}, 60_000);

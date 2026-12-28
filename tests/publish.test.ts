import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test, type TestContext } from "node:test";

const SCRIPT = resolve("src/publish.sh");
const BOT = { email: "41898282+github-actions[bot]@users.noreply.github.com", name: "github-actions[bot]" };
const OWNER = { email: "owner@example.com", name: "Owner" };
const DATE = "2026-01-02T03:04:05+05:30";

// A bare repository stands in for GitHub, and a clone of it for the runner's checkout.
function setUp(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "publish-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const work = join(root, "work");
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  const run = (cwd: string, args: string[], extra = {}) =>
    execFileSync("git", args, { cwd, encoding: "utf8", env: { ...env, ...extra }, stdio: "pipe" }).trim();
  run(root, ["init", "-q", "--bare", "-b", "main", "origin.git"]);
  run(root, ["init", "-q", "-b", "main", "work"]);
  const git = (...args: string[]) => run(work, args);
  git("remote", "add", "origin", join(root, "origin.git"));

  const write = (files: Record<string, string>) => {
    mkdirSync(join(work, "assets"), { recursive: true });
    for (const [file, text] of Object.entries(files)) writeFileSync(join(work, file), text);
  };
  const commit = (who: typeof BOT, message: string, files: Record<string, string>) => {
    write(files);
    git("add", "-A");
    run(work, ["commit", "-q", "-m", message], {
      GIT_AUTHOR_DATE: DATE,
      GIT_AUTHOR_EMAIL: who.email,
      GIT_AUTHOR_NAME: who.name,
      GIT_COMMITTER_DATE: DATE,
      GIT_COMMITTER_EMAIL: who.email,
      GIT_COMMITTER_NAME: who.name,
    });
    git("push", "-q", "origin", "main");
    return git("rev-parse", "HEAD");
  };
  const remote = (...args: string[]) => run(join(root, "origin.git"), args);
  // A git that fails at one step and otherwise works.
  const breakGit = (step: string) => {
    const bin = join(root, "bin");
    const real = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    mkdirSync(bin);
    writeFileSync(join(bin, "git"), `#!/bin/sh\n[ "$1" = "${step}" ] && exit 1\nexec "${real}" "$@"\n`, { mode: 0o755 });
    return { PATH: `${bin}:${process.env.PATH}` };
  };
  return {
    breakGit,
    commit,
    git,
    publish: (extra = {}) => spawnSync("bash", [SCRIPT], { cwd: work, encoding: "utf8", env: { ...env, ...extra } }),
    remote,
    subjects: () => remote("log", "--format=%an: %s", "main").split("\n"),
    write,
  };
}

test("a merge drops every bot commit below it and leaves one on top", (t) => {
  const repo = setUp(t);
  const first = repo.commit(OWNER, "feat: one (#1)", { "README.md": "v1", "code.ts": "1" });
  repo.commit(BOT, "chore: update README", { "README.md": "v2", "assets/a.svg": "a" });
  repo.commit(BOT, "chore: update README", { "README.md": "v3" });
  repo.commit(OWNER, "feat: two (#2)\n\nWhy it was done.", { "code.ts": "2" });
  repo.commit(BOT, "chore: update README", { "README.md": "v4" });
  repo.commit(OWNER, "feat: three (#3)", { "code.ts": "3" });
  repo.write({ "README.md": "v5" });

  const result = repo.publish();

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(repo.subjects(), [
    "github-actions[bot]: chore: update README",
    "Owner: feat: three (#3)",
    "Owner: feat: two (#2)",
    "Owner: feat: one (#1)",
  ]);
  assert.equal(repo.remote("rev-parse", "main~3"), first);
  assert.equal(repo.remote("show", "main:README.md"), "v5");
  assert.equal(repo.remote("show", "main:code.ts"), "3");
  // A replayed commit keeps its message, author and date, and only its own changes.
  assert.equal(repo.remote("log", "-1", "--format=%B", "main~2"), "feat: two (#2)\n\nWhy it was done.");
  assert.equal(repo.remote("log", "-1", "--format=%ae %aI", "main~2"), `${OWNER.email} ${DATE}`);
  assert.equal(repo.remote("show", "--format=", "--name-only", "main~2"), "code.ts");
});

test("a merge that also changed generated files is replayed without a conflict", (t) => {
  const repo = setUp(t);
  repo.commit(OWNER, "feat: one (#1)", { "README.md": "v1", "code.ts": "1" });
  repo.commit(BOT, "chore: update README", { "README.md": "v2" });
  repo.commit(OWNER, "feat: two (#2)", { "README.md": "v3", "code.ts": "2" });

  const result = repo.publish();

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(repo.subjects(), ["Owner: feat: two (#2)", "Owner: feat: one (#1)"]);
  assert.equal(repo.remote("show", "main:README.md"), "v3");
});

test("a daily run replaces the last bot commit and leaves the merge alone", (t) => {
  const repo = setUp(t);
  const merge = repo.commit(OWNER, "feat: one (#1)", { "README.md": "v1" });
  repo.commit(BOT, "chore: update README", { "README.md": "v2" });
  repo.write({ "README.md": "v3" });

  const result = repo.publish();

  assert.equal(result.status, 0, result.stderr);
  assert.equal(repo.remote("rev-parse", "main~1"), merge);
  assert.equal(repo.subjects().length, 2);
  assert.equal(repo.remote("show", "main:README.md"), "v3");
});

test("nothing is pushed when the page did not change", (t) => {
  const repo = setUp(t);
  repo.commit(OWNER, "feat: one (#1)", { "README.md": "v1" });
  const tip = repo.commit(BOT, "chore: update README", { "README.md": "v2" });

  const result = repo.publish();

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Nothing changed/);
  assert.equal(repo.remote("rev-parse", "main"), tip);
});

test("a merge that lands during the run is not overwritten", (t) => {
  const repo = setUp(t);
  repo.commit(OWNER, "feat: one (#1)", { "README.md": "v1" });
  const checkedOut = repo.commit(BOT, "chore: update README", { "README.md": "v2" });
  const landed = repo.commit(OWNER, "feat: two (#2)", { "code.ts": "2" });
  repo.git("reset", "-q", "--hard", checkedOut);
  repo.write({ "README.md": "v3" });

  const result = repo.publish();

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /stale info/);
  assert.equal(repo.remote("rev-parse", "main"), landed);
});

test("bot commits that piled up on top become one, even when the page did not change", (t) => {
  const repo = setUp(t);
  const merge = repo.commit(OWNER, "feat: one (#1)", { "README.md": "v1" });
  repo.commit(BOT, "chore: update README", { "README.md": "v2" });
  repo.commit(BOT, "chore: update README", { "README.md": "v3" });

  const result = repo.publish();

  assert.equal(result.status, 0, result.stderr);
  assert.equal(repo.remote("rev-parse", "main~1"), merge);
  assert.equal(repo.remote("show", "main:README.md"), "v3");
});

test("a replay that fails stops before the push", (t) => {
  const repo = setUp(t);
  repo.commit(OWNER, "feat: one (#1)", { "README.md": "v1", "code.ts": "1" });
  repo.commit(BOT, "chore: update README", { "README.md": "v2" });
  const tip = repo.commit(OWNER, "feat: two (#2)", { "code.ts": "2" });

  // Going on after this step would publish a merge without its README and drawings.
  const result = repo.publish(repo.breakGit("update-index"));

  assert.notEqual(result.status, 0);
  assert.equal(repo.remote("rev-parse", "main"), tip);
});

test("a commit under the bot's name that changes code is kept", (t) => {
  const repo = setUp(t);
  repo.commit(OWNER, "feat: one (#1)", { "README.md": "v1", "code.ts": "1" });
  const code = repo.commit(BOT, "chore: update README", { "README.md": "v2", "code.ts": "2" });
  repo.write({ "README.md": "v3" });

  const result = repo.publish();

  assert.equal(result.status, 0, result.stderr);
  assert.equal(repo.remote("rev-parse", "main~1"), code);
  assert.equal(repo.remote("show", "--format=", "--name-only", "main"), "README.md");
});

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { renderSarif } from "../src/sarif.js";
import { analyze } from "../src/index.js";
import { classifyGitHubError, redactSecrets } from "../src/action/errors.js";
import { mapPullRequestFiles } from "../src/action/map-files.js";

describe("SARIF export", () => {
  it("emits SARIF 2.1.0 results for findings", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "README.md"],
      files: [{ path: "src/billing.ts", status: "added", patch: "+export const n = 1;\n" }],
    });
    const sarif = JSON.parse(renderSarif(result)) as {
      version: string;
      runs: Array<{ results: Array<{ ruleId: string }> }>;
    };
    assert.equal(sarif.version, "2.1.0");
    assert.equal(sarif.runs[0]?.results[0]?.ruleId, "missing-tests");
  });

  it("marks SARIF execution unsuccessful when analysis is incomplete", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "src/config.ts", ".env.example"],
      files: [
        {
          path: "src/config.ts",
          status: "modified",
          patch: "+export const apiKey = process.env.BILLING_API_KEY;\n",
        },
      ],
    });
    const sarif = JSON.parse(renderSarif(result)) as {
      runs: Array<{ invocations: Array<{ executionSuccessful: boolean }> }>;
    };
    assert.equal(result.incomplete.length > 0, true);
    assert.equal(sarif.runs[0]?.invocations[0]?.executionSuccessful, false);
  });
});

describe("security helpers", () => {
  it("redacts tokens from error messages", () => {
    assert.equal(redactSecrets("token ghp_abcdefghijklmnopqrstuvwxyz1234 failed").includes("ghp_"), false);
  });

  it("classifies auth, permission, and rate-limit failures", () => {
    assert.match(classifyGitHubError({ status: 401, message: "Bad credentials" }), /rejected the token/);
    assert.match(classifyGitHubError({ status: 403, message: "Resource not accessible" }), /denied access/);
    assert.match(classifyGitHubError({ status: 403, message: "API rate limit exceeded" }), /rate limit/);
    assert.match(classifyGitHubError({ status: 429, message: "slow down" }), /rate limit/);
  });

  it("rejects unsafe pull request paths", () => {
    const mapped = mapPullRequestFiles([
      { filename: "../secret.ts", status: "added", patch: "+x" },
      { filename: "src/ok.ts", status: "added", patch: "+y" },
    ]);
    assert.deepEqual(mapped.unsafePaths, ["../secret.ts"]);
    assert.equal(mapped.files[0]?.path, "src/ok.ts");
  });
});

describe("CLI working tree", () => {
  it("analyzes untracked files and keeps advisory exit code 0", () => {
    const repo = mkdtempSync(join(tmpdir(), "mergeminder-cli-"));
    try {
      execFileSync("git", ["init"], { cwd: repo });
      execFileSync("git", ["config", "user.email", "qa@example.com"], { cwd: repo });
      execFileSync("git", ["config", "user.name", "QA"], { cwd: repo });
      writeFileSync(join(repo, "package.json"), '{"name":"demo"}\n');
      writeFileSync(join(repo, "index.ts"), "export const n = 1;\n");
      writeFileSync(join(repo, "index.test.ts"), "export const n = 1;\n");
      execFileSync("git", ["add", "."], { cwd: repo });
      execFileSync("git", ["commit", "-m", "init"], { cwd: repo });

      const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
      const clean = execFileSync(process.execPath, [cli, "check", "--format", "text"], {
        cwd: repo,
        encoding: "utf8",
      });
      assert.match(clean, /No completeness findings/);

      writeFileSync(join(repo, "added.ts"), "export const added = 2;\n");
      const nested = join(repo, "nested-repo");
      mkdirSync(nested);
      execFileSync("git", ["init"], { cwd: nested });
      const dirty = execFileSync(process.execPath, [cli, "check", "--format", "json"], {
        cwd: repo,
        encoding: "utf8",
      });
      const parsed = JSON.parse(dirty) as {
        findings: Array<{ evidence: string[] }>;
        incomplete: Array<{ evidence?: string[] }>;
      };
      assert.equal(parsed.findings.some((finding) => finding.evidence.includes("added.ts")), true);
      assert.equal(
        parsed.incomplete.some((item) => (item.evidence ?? []).some((path) => path.includes("nested-repo"))),
        false,
      );
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it("fails with a short error outside a Git working tree", () => {
    const dir = mkdtempSync(join(tmpdir(), "mergeminder-nogit-"));
    try {
      const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
      assert.throws(
        () =>
          execFileSync(process.execPath, [cli, "check"], {
            cwd: dir,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
          }),
        (error: unknown) => {
          const stderr = error && typeof error === "object" && "stderr" in error ? String(error.stderr) : "";
          assert.match(stderr, /Git working tree/);
          assert.equal(stderr.includes("usage: git"), false);
          return true;
        },
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

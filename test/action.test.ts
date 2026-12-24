import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { collectAnalysisInput } from "../src/action/collect.js";
import { escapeMarkdown, truncateUtf8 } from "../src/action/escape.js";
import { createGitHubDataSource } from "../src/action/github.js";
import { reconstructPullRequestInventory } from "../src/action/inventory.js";
import { mapPullRequestFiles } from "../src/action/map-files.js";
import { runMergeMinder } from "../src/action/run.js";
import { MAX_SUMMARY_BYTES, renderSummary } from "../src/action/summary.js";
import type { ActionRuntime, GitHubDataSource, PullRequestFile } from "../src/action/types.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function createRuntime(): ActionRuntime & {
  warnings: Array<{ message: string; title?: string }>;
  failures: string[];
  summaries: string[];
  infos: string[];
} {
  const warnings: Array<{ message: string; title?: string }> = [];
  const failures: string[] = [];
  const summaries: string[] = [];
  const infos: string[] = [];

  return {
    warnings,
    failures,
    summaries,
    infos,
    info(message) {
      infos.push(message);
    },
    warning(message, title) {
      warnings.push({ message, title });
    },
    setFailed(message) {
      failures.push(message);
    },
    async writeSummary(markdown) {
      summaries.push(markdown);
    },
  };
}

function createGitHub(overrides: Partial<GitHubDataSource> = {}): GitHubDataSource {
  return {
    async getPullRequest() {
      return { headSha: "forkhead", baseSha: "basesha", changedFiles: 1 };
    },
    async listPullRequestFiles() {
      return [
        {
          filename: "src/billing.ts",
          status: "added",
          patch: "@@ -0,0 +1 @@\n+export const total = 1;\n",
        },
      ];
    },
    async getRepositoryTree() {
      return {
        truncated: false,
        paths: ["package.json", "README.md"],
      };
    },
    async getFileContent() {
      return undefined;
    },
    ...overrides,
  };
}

describe("mapPullRequestFiles", () => {
  it("maps renamed files and preserves available patches", () => {
    const mapped = mapPullRequestFiles([
      {
        filename: "src/invoice.ts",
        previous_filename: "src/billing.ts",
        status: "renamed",
        patch: "@@ -1 +1 @@\n-old\n+new\n",
      },
    ]);

    assert.deepEqual(mapped.files, [
      {
        path: "src/invoice.ts",
        previousPath: "src/billing.ts",
        status: "renamed",
        patch: "@@ -1 +1 @@\n-old\n+new\n",
      },
    ]);
  });

  it("keeps files whose patches are missing", () => {
    const mapped = mapPullRequestFiles([{ filename: "src/config.ts", status: "modified" }]);
    assert.equal(mapped.files[0]?.path, "src/config.ts");
    assert.equal(mapped.files[0]?.patch, undefined);
  });

  it("maps added, modified, removed, copied, and changed statuses", () => {
    const mapped = mapPullRequestFiles([
      { filename: "added.ts", status: "added", patch: "+a" },
      { filename: "modified.ts", status: "modified", patch: "+b" },
      { filename: "removed.ts", status: "removed" },
      { filename: "copied.ts", status: "copied", patch: "+c" },
      { filename: "changed.ts", status: "changed", patch: "+d" },
    ]);

    assert.deepEqual(
      mapped.files.map((file) => [file.path, file.status]),
      [
        ["added.ts", "added"],
        ["modified.ts", "modified"],
        ["removed.ts", "removed"],
        ["copied.ts", "added"],
        ["changed.ts", "modified"],
      ],
    );
  });
});

describe("reconstructPullRequestInventory", () => {
  it("applies added, modified, removed, and renamed statuses to the base tree", () => {
    const inventory = reconstructPullRequestInventory(
      ["README.md", "src/old.ts", "src/keep.ts", "src/gone.ts"],
      [
        { path: "src/new.ts", status: "added" },
        { path: "src/keep.ts", status: "modified" },
        { path: "src/gone.ts", status: "removed" },
        { path: "src/renamed.ts", previousPath: "src/old.ts", status: "renamed" },
      ],
    );

    assert.deepEqual(inventory, ["README.md", "src/keep.ts", "src/new.ts", "src/renamed.ts"]);
  });
});

describe("createGitHubDataSource", () => {
  it("paginates pull request files and reads the requested repository tree", async () => {
    const pages: PullRequestFile[][] = [
      [{ filename: "a.ts", status: "modified", patch: "+a" }],
      [{ filename: "b.ts", status: "added", patch: "+b" }],
    ];
    const calls: string[] = [];

    const source = createGitHubDataSource({
      async paginate(_endpoint, params) {
        calls.push(`list:${params.per_page}`);
        return pages.flat();
      },
      rest: {
        pulls: {
          async get() {
            return { data: { changed_files: 2, head: { sha: "headsha" }, base: { sha: "basesha" } } };
          },
          listFiles: { endpoint: "listFiles" },
        },
        git: {
          async getCommit(params) {
            calls.push(`commit:${params.commit_sha}`);
            return { data: { tree: { sha: "treesha" } } };
          },
          async getTree(params) {
            calls.push(`tree:${params.tree_sha}:${params.recursive}`);
            return {
              data: {
                truncated: false,
                tree: [
                  { path: "a.ts", type: "blob" },
                  { path: "src", type: "tree" },
                  { path: "b.ts", type: "blob" },
                ],
              },
            };
          },
        },
        repos: {
          async getContent() {
            return { data: { type: "file", encoding: "utf8", content: "" } };
          },
        },
      },
    });

    const pullRequest = await source.getPullRequest("acme", "demo", 7);
    const files = await source.listPullRequestFiles("acme", "demo", 7);
    const tree = await source.getRepositoryTree("acme", "demo", pullRequest.baseSha);

    assert.equal(pullRequest.headSha, "headsha");
    assert.equal(pullRequest.baseSha, "basesha");
    assert.deepEqual(
      files.map((file) => file.filename),
      ["a.ts", "b.ts"],
    );
    assert.deepEqual(tree.paths, ["a.ts", "b.ts"]);
    assert.deepEqual(calls, ["list:100", "commit:basesha", "tree:treesha:true"]);
  });
});

describe("collectAnalysisInput", () => {
  it("fetches the base repository tree for fork pull requests and reconstructs inventory", async () => {
    const requestedShas: string[] = [];
    const collected = await collectAnalysisInput(
      createGitHub({
        async getPullRequest() {
          return { headSha: "fork-head-sha", baseSha: "base-sha", changedFiles: 2 };
        },
        async listPullRequestFiles() {
          return [
            { filename: "src/new.ts", status: "added", patch: "+export const n = 1;\n" },
            {
              filename: "src/renamed.ts",
              previous_filename: "src/old.ts",
              status: "renamed",
              patch: "@@ -1 +1 @@\n-old\n+new\n",
            },
          ];
        },
        async getRepositoryTree(_owner, _repo, sha) {
          requestedShas.push(sha);
          return { truncated: false, paths: ["README.md", "src/old.ts"] };
        },
      }),
      { owner: "acme", repo: "demo", pullNumber: 11 },
    );

    assert.deepEqual(requestedShas, ["base-sha"]);
    assert.equal(requestedShas.includes("fork-head-sha"), false);
    assert.deepEqual(collected.repositoryFiles, ["README.md", "src/new.ts", "src/renamed.ts"]);
  });

  it("omits repositoryFiles when the base tree is truncated", async () => {
    const collected = await collectAnalysisInput(
      createGitHub({
        async getRepositoryTree() {
          return { truncated: true, paths: ["src/billing.ts"] };
        },
      }),
      { owner: "acme", repo: "demo", pullNumber: 3 },
    );

    assert.equal(collected.repositoryFiles, undefined);
    assert.equal(collected.coverageIssues[0]?.code, "truncated-tree");
  });

  it("records missing patches as incomplete coverage", async () => {
    const collected = await collectAnalysisInput(
      createGitHub({
        async listPullRequestFiles() {
          return [{ filename: "src/config.ts", status: "modified" }];
        },
      }),
      { owner: "acme", repo: "demo", pullNumber: 3 },
    );

    assert.equal(collected.coverageIssues.some((issue) => issue.code === "missing-patches"), true);
    assert.deepEqual(collected.files[0], { path: "src/config.ts", status: "modified" });
  });

  it("reads environment example contents from the base branch", async () => {
    const collected = await collectAnalysisInput(
      createGitHub({
        async getRepositoryTree() {
          return { truncated: false, paths: ["package.json", ".env.example"] };
        },
        async getFileContent(_owner, _repo, path) {
          if (path === ".env.example") {
            return "PORT=3000\n";
          }
          return undefined;
        },
      }),
      { owner: "acme", repo: "demo", pullNumber: 3 },
    );

    assert.equal(collected.exampleFileContents[".env.example"], "PORT=3000\n");
  });

  it("reports incomplete coverage when more than 20 environment example files exist", async () => {
    const examplePaths = Array.from({ length: 21 }, (_, index) => `pkg${index}/.env.example`);
    const collected = await collectAnalysisInput(
      createGitHub({
        async getRepositoryTree() {
          return { truncated: false, paths: ["package.json", ...examplePaths] };
        },
        async getFileContent(_owner, _repo, path) {
          return path.endsWith(".env.example") ? "PORT=3000\n" : undefined;
        },
      }),
      { owner: "acme", repo: "demo", pullNumber: 3 },
    );

    assert.equal(Object.keys(collected.exampleFileContents).length, 20);
    assert.equal(collected.coverageIssues.some((issue) => issue.code === "unreadable-example-files"), true);
    assert.deepEqual(
      collected.coverageIssues.find((issue) => issue.code === "unreadable-example-files")?.paths,
      ["pkg9/.env.example"],
    );
  });

  it("loads configuration from the base branch SHA", async () => {
    const refs: string[] = [];
    await collectAnalysisInput(
      createGitHub({
        async getPullRequest() {
          return { headSha: "fork-head", baseSha: "base-sha", changedFiles: 1 };
        },
        async getFileContent(_owner, _repo, path, ref) {
          refs.push(`${path}@${ref}`);
          return path === ".mergeminder.yml" ? "mode: advisory\n" : undefined;
        },
      }),
      { owner: "acme", repo: "demo", pullNumber: 11 },
    );

    assert.equal(refs.includes(".mergeminder.yml@base-sha"), true);
    assert.equal(refs.includes(".mergeminder.yml@fork-head"), false);
  });

  it("reports incomplete coverage when the pull request file list is capped", async () => {
    const collected = await collectAnalysisInput(
      createGitHub({
        async getPullRequest() {
          return { headSha: "forkhead", baseSha: "basesha", changedFiles: 4 };
        },
        async listPullRequestFiles() {
          return [{ filename: "README.md", status: "modified", patch: "+docs\n" }];
        },
      }),
      { owner: "acme", repo: "demo", pullNumber: 8 },
    );

    assert.equal(collected.coverageIssues.some((issue) => issue.code === "incomplete-file-list"), true);
  });
});

describe("runMergeMinder", () => {
  it("passes collected files and repository paths into analyze and warns without failing", async () => {
    const runtime = createRuntime();
    await runMergeMinder(createGitHub(), { owner: "acme", repo: "demo", pullNumber: 9 }, runtime);

    assert.equal(runtime.failures.length, 0);
    assert.equal(runtime.warnings.some((warning) => warning.title === "missing-tests"), true);
    assert.match(runtime.summaries[0] ?? "", /missing\\-tests/);
    assert.match(runtime.summaries[0] ?? "", /src\/billing/);
    assert.doesNotMatch(runtime.summaries[0] ?? "", /\+export const total/);
    assert.equal(runtime.infos.some((line) => line.includes("+export const total")), false);
  });

  it("does not claim checks passed when coverage is incomplete", async () => {
    const runtime = createRuntime();
    await runMergeMinder(
      createGitHub({
        async getPullRequest() {
          return { headSha: "forkhead", baseSha: "basesha", changedFiles: 1 };
        },
        async listPullRequestFiles() {
          return [{ filename: "README.md", status: "modified", patch: "@@ -1 +1 @@\n-old\n+new\n" }];
        },
        async getRepositoryTree() {
          return { truncated: true, paths: ["README.md"] };
        },
      }),
      { owner: "acme", repo: "demo", pullNumber: 4 },
      runtime,
    );

    assert.equal(runtime.failures.length, 0);
    assert.match(runtime.summaries[0] ?? "", /not confirmed as passed/);
    assert.doesNotMatch(runtime.summaries[0] ?? "", /No completeness findings/);
    assert.equal(runtime.warnings.some((warning) => warning.title === "incomplete-coverage"), true);
  });

  it("surfaces GitHub API failures to the caller", async () => {
    await assert.rejects(
      () =>
        runMergeMinder(
          createGitHub({
            async getPullRequest() {
              throw new Error("GitHub API unavailable");
            },
          }),
          { owner: "acme", repo: "demo", pullNumber: 1 },
          createRuntime(),
        ),
      /GitHub API unavailable/,
    );
  });

  it("rejects an unsafe config path", async () => {
    await assert.rejects(
      () =>
        runMergeMinder(
          createGitHub(),
          { owner: "acme", repo: "demo", pullNumber: 2, configPath: "../.mergeminder.yml" },
          createRuntime(),
        ),
      /Unsafe config-path/,
    );
  });

  it("fails clearly on invalid configuration", async () => {
    await assert.rejects(
      () =>
        runMergeMinder(
          createGitHub({
            async getFileContent(_owner, _repo, path) {
              return path === ".mergeminder.yml" ? "checks: []\n" : undefined;
            },
          }),
          { owner: "acme", repo: "demo", pullNumber: 2 },
          createRuntime(),
        ),
      /checks must be an object/,
    );
  });

  it("fails the run in enforcement mode when findings exist", async () => {
    const runtime = createRuntime();
    await runMergeMinder(
      createGitHub({
        async getFileContent(_owner, _repo, path) {
          return path === ".mergeminder.yml" ? "mode: enforce\n" : undefined;
        },
      }),
      { owner: "acme", repo: "demo", pullNumber: 5 },
      runtime,
    );
    assert.equal(runtime.failures.length, 1);
  });
});

describe("renderSummary", () => {
  it("states that a complete run with no findings passed", () => {
    const markdown = renderSummary([], []);
    assert.match(markdown, /No completeness findings/);
    assert.match(markdown, /Coverage: complete/);
  });

  it("escapes malicious Markdown, HTML, and link payloads in findings and paths", () => {
    const markdown = renderSummary(
      [
        {
          checkId: "missing-tests",
          severity: "error",
          message: "See [click](https://evil.example) and <script>alert(1)</script>\nnext",
          evidence: ["src/`inject`.ts", "docs/a|b.md", "![x](https://evil.example/x.png)"],
          title: "Missing related test file",
          remediation: "Add a test.",
          confidence: "high",
        },
      ],
      [
        {
          code: "missing-patches",
          message: "Patch missing for <img src=x onerror=alert(1)>",
          paths: ["foo`bar.ts", "javascript:alert(1)"],
        },
      ],
    );

    assert.equal(markdown.includes("<script>"), false);
    assert.equal(markdown.includes("<img"), false);
    assert.equal(markdown.includes("[click](https://evil.example)"), false);
    assert.equal(markdown.includes("![x](https://evil.example/x.png)"), false);
    assert.equal(markdown.includes("`inject`"), false);
    assert.match(markdown, /&lt;script&gt;/);
    assert.match(markdown, /\\\[click\\\]\\\(https:\/\/evil\\.example\\\)/);
    assert.match(markdown, /src\/\\`inject\\`\\.ts/);
  });

  it("truncates summaries that exceed GitHub's 1 MiB limit", () => {
    const huge = "a".repeat(MAX_SUMMARY_BYTES);
    const markdown = renderSummary(
      [{
        checkId: "missing-docs",
        severity: "warning",
        message: huge,
        evidence: ["README.md"],
        title: "Missing documentation update",
        remediation: "Update the README.",
        confidence: "medium",
      }],
      [],
    );

    assert.equal(Buffer.byteLength(markdown, "utf8") <= MAX_SUMMARY_BYTES, true);
    assert.match(markdown, /Summary truncated/);
  });
});

describe("escapeMarkdown", () => {
  it("neutralizes backticks, pipes, brackets, HTML, and newlines", () => {
    const escaped = escapeMarkdown("`<b>|x|[y](z)\n`");
    assert.equal(escaped.includes("<b>"), false);
    assert.equal(escaped.includes("\n"), false);
    assert.match(escaped, /\\`/);
    assert.match(escaped, /\\\|/);
    assert.match(escaped, /\\\[y\\\]/);
  });
});

describe("truncateUtf8", () => {
  it("does not split a multibyte character when truncating", () => {
    const truncated = truncateUtf8("ééé", 5, "!");
    assert.equal(Buffer.byteLength(truncated, "utf8") <= 5, true);
  });
});

describe("secure action packaging", () => {
  it("uses a bundled node24 JavaScript Action and does not build during PR analysis", () => {
    const action = readFileSync(join(repoRoot, "action.yml"), "utf8");
    assert.match(action, /using:\s*node24/);
    assert.match(action, /main:\s*dist\/index\.js/);
    assert.doesNotMatch(action, /npm ci|npm install|npm run build|using:\s*composite/);
  });

  it("runs the published MergeMinder Action on pull_request with read-only permissions", () => {
    const workflow = readFileSync(join(repoRoot, ".github/workflows/mergeminder.yml"), "utf8");
    const active = workflow
      .split("\n")
      .filter((line) => !line.trim().startsWith("#"))
      .join("\n");

    assert.match(active, /^on:\n  pull_request:\n    types: \[opened, synchronize, reopened\]\n/m);
    assert.doesNotMatch(active, /workflow_dispatch/);
    assert.doesNotMatch(active, /pull_request_target/);
    assert.match(active, /permissions:\n  contents: read\n  pull-requests: read\n/);
    assert.doesNotMatch(active, /contents:\s*write|pull-requests:\s*write/);
    assert.match(
      active,
      /uses: Taskintamim\/mergeminder@a35f6a291f282a6e0a11a4e530e8a6fbc34f1dac/,
    );
    assert.match(active, /github-token: \$\{\{ github\.token \}\}/);
    assert.doesNotMatch(active, /uses:\s*\.\//);
    assert.doesNotMatch(active, /actions\/checkout/);
    assert.doesNotMatch(active, /npm ci|npm install|npm run build|npm build/);
    assert.equal((active.match(/uses:/g) ?? []).length, 1);
  });
});

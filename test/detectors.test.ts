import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyze } from "../src/index.js";
import { parseConfig } from "../src/config.js";
import { findingsByCheck } from "./helpers.js";

describe("missing-tests detector", () => {
  it("accepts unusual but related test names in the same package", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "src/billing.ts", "spec/billing.spec.ts"],
      files: [{ path: "src/billing.ts", status: "modified", patch: "+export const n = 1;\n" }],
    });
    assert.equal(findingsByCheck(result.findings, "missing-tests").length, 0);
  });

  it("does not claim behavioral coverage merely because a related test file exists", () => {
    const missing = analyze({
      repositoryFiles: ["package.json", "src/billing.ts"],
      files: [{ path: "src/billing.ts", status: "added", patch: "+export const n = 1;\n" }],
    });
    assert.match(missing.findings[0]?.remediation ?? "", /does not prove behavioral coverage/);
  });

  it("ignores generated files, stories, and removed production files", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "src/api.generated.ts", "src/Button.stories.tsx", "src/old.ts"],
      files: [
        { path: "src/api.generated.ts", status: "added", patch: "+export const a = 1;\n" },
        { path: "src/Button.stories.tsx", status: "added", patch: "+export default {};\n" },
        { path: "src/old.ts", status: "removed" },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "missing-tests").length, 0);
  });

  it("keeps related tests after a source rename when the old test name still matches", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "src/invoice.ts", "src/billing.test.ts"],
      files: [
        {
          path: "src/invoice.ts",
          previousPath: "src/billing.ts",
          status: "renamed",
          patch: "+export const n = 1;\n",
        },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "missing-tests").length, 0);
  });

  it("honors custom test patterns from configuration", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "src/billing.ts", "qa/billing_check.ts"],
      files: [{ path: "src/billing.ts", status: "added", patch: "+export const n = 1;\n" }],
      config: parseConfig({ tests: { patterns: ["qa/*_check.ts"] } }),
    });
    assert.equal(findingsByCheck(result.findings, "missing-tests").length, 0);
  });
});

describe("missing-env-example detector", () => {
  it("does not flag a key that is already documented in an unchanged example file", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "src/config.ts", ".env.example"],
      exampleFileContents: { ".env.example": "PORT=3000\nBILLING_API_KEY=\n" },
      files: [
        {
          path: "src/config.ts",
          status: "modified",
          patch: "@@ -1 +1,2 @@\n export const port = process.env.PORT;\n+export const apiKey = process.env.BILLING_API_KEY;\n",
        },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "missing-env-example").length, 0);
  });

  it("supports custom environment example locations", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "src/config.ts", "config/env.sample.yml"],
      exampleFileContents: { "config/env.sample.yml": "BILLING_API_KEY=\n" },
      files: [
        {
          path: "src/config.ts",
          status: "modified",
          patch: "+export const apiKey = process.env.BILLING_API_KEY;\n",
        },
        {
          path: "config/env.sample.yml",
          status: "modified",
          patch: "+BILLING_API_KEY=\n",
          content: "BILLING_API_KEY=\n",
        },
      ],
      config: parseConfig({ env: { exampleFiles: ["config/env.sample.yml"] } }),
    });
    assert.equal(findingsByCheck(result.findings, "missing-env-example").length, 0);
  });

  it("records incomplete analysis when example contents are unavailable", () => {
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
    assert.equal(result.incomplete.some((item) => item.checkId === "missing-env-example"), true);
    assert.equal(findingsByCheck(result.findings, "missing-env-example").length, 0);
  });

  it("does not emit findings when only some example files were readable", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "src/config.ts", ".env.example", "pkg/.env.example"],
      exampleFileContents: { ".env.example": "PORT=3000\n" },
      files: [
        {
          path: "src/config.ts",
          status: "modified",
          patch: "+export const apiKey = process.env.BILLING_API_KEY;\n",
        },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "missing-env-example").length, 0);
    assert.equal(result.incomplete.some((item) => item.checkId === "missing-env-example"), true);
  });

  it("does not treat a missing repository inventory as proof that no example file exists", () => {
    const result = analyze({
      files: [
        {
          path: "src/config.ts",
          status: "modified",
          patch: "+export const apiKey = process.env.BILLING_API_KEY;\n",
        },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "missing-env-example").length, 0);
    assert.equal(result.incomplete.some((item) => item.checkId === "missing-env-example"), true);
  });
});

describe("missing-migrations detector", () => {
  it("records incomplete analysis when a schema file has no patch", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "prisma/schema.prisma"],
      files: [{ path: "prisma/schema.prisma", status: "modified" }],
    });
    assert.equal(findingsByCheck(result.findings, "missing-migrations").length, 0);
    assert.equal(result.incomplete.some((item) => item.checkId === "missing-migrations"), true);
  });

  it("ignores comment-only Prisma schema edits", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "prisma/schema.prisma"],
      files: [
        {
          path: "prisma/schema.prisma",
          status: "modified",
          patch: "@@ -1 +1,2 @@\n model User {\n+  // display name\n   id Int @id\n",
        },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "missing-migrations").length, 0);
  });

  it("accepts Alembic migrations for model changes", () => {
    const result = analyze({
      repositoryFiles: ["pyproject.toml", "alembic.ini", "app/models.py", "alembic/versions/0001.py"],
      files: [
        { path: "app/models.py", status: "modified", patch: "+class User: pass\n" },
        { path: "alembic/versions/0002.py", status: "added", patch: "+revision = '2'\n" },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "missing-migrations").length, 0);
  });
});

describe("lockfile-mismatch detector", () => {
  it("does not invent a dependency change when the manifest patch is missing", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "package-lock.json"],
      files: [{ path: "package.json", status: "modified" }],
    });
    assert.equal(findingsByCheck(result.findings, "lockfile-mismatch").length, 0);
    assert.equal(result.incomplete.some((item) => item.checkId === "lockfile-mismatch"), true);
  });

  it("accepts a nested package lockfile update", () => {
    const result = analyze({
      repositoryFiles: ["packages/web/package.json", "packages/web/package-lock.json"],
      files: [
        {
          path: "packages/web/package.json",
          status: "modified",
          patch: '@@ -1 +1 @@\n+    "clsx": "^2.1.0"\n',
        },
        { path: "packages/web/package-lock.json", status: "modified", patch: "+lock\n" },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "lockfile-mismatch").length, 0);
  });

  it("does not treat a missing repository inventory as proof that no lockfile exists", () => {
    const result = analyze({
      files: [
        {
          path: "package.json",
          status: "modified",
          patch: '@@ -1 +1 @@\n+    "clsx": "^2.1.0"\n',
        },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "lockfile-mismatch").length, 0);
    assert.equal(result.incomplete.some((item) => item.checkId === "lockfile-mismatch"), true);
  });
});

describe("missing-docs detector", () => {
  it("records incomplete analysis when a public entrypoint has no patch", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "src/index.ts", "README.md"],
      files: [{ path: "src/index.ts", status: "modified" }],
    });
    assert.equal(findingsByCheck(result.findings, "missing-docs").length, 0);
    assert.equal(result.incomplete.some((item) => item.checkId === "missing-docs"), true);
  });

  it("accepts documentation updates under docs/", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "openapi.yaml", "docs/api.md"],
      files: [
        { path: "openapi.yaml", status: "modified", patch: "+  /invoices:\n" },
        { path: "docs/api.md", status: "modified", patch: "+Invoices\n" },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "missing-docs").length, 0);
  });

  it("does not flag missing docs when the repository inventory is unavailable", () => {
    const result = analyze({
      files: [{ path: "openapi.yaml", status: "modified", patch: "+  /invoices:\n" }],
    });
    assert.equal(findingsByCheck(result.findings, "missing-docs").length, 0);
    assert.equal(result.incomplete.some((item) => item.checkId === "missing-docs"), true);
  });
});

describe("configuration and exclusions", () => {
  it("can disable an individual check", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "README.md"],
      files: [{ path: "src/billing.ts", status: "added", patch: "+export const n = 1;\n" }],
      config: parseConfig({ checks: { "missing-tests": false } }),
    });
    assert.equal(findingsByCheck(result.findings, "missing-tests").length, 0);
  });

  it("excludes matching files from analysis", () => {
    const result = analyze({
      repositoryFiles: ["package.json", "legacy/billing.ts"],
      files: [{ path: "legacy/billing.ts", status: "added", patch: "+export const n = 1;\n" }],
      config: parseConfig({ exclude: ["legacy/**"] }),
    });
    assert.equal(result.findings.length, 0);
  });
});

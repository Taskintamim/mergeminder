import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyze } from "../src/index.js";
import { findingsByCheck, loadFixture } from "./helpers.js";

describe("analyze", () => {
  it("returns no findings for an empty change set", () => {
    const result = analyze({ files: [] });
    assert.deepEqual(result.findings, []);
  });

  it("flags a new JavaScript production file without related tests", () => {
    const result = analyze(loadFixture("js-added-without-tests.json"));
    const findings = findingsByCheck(result.findings, "missing-tests");
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.severity, "error");
    assert.deepEqual(findings[0]?.evidence, ["src/billing.ts"]);
  });

  it("does not flag a production change when a related test already exists", () => {
    const result = analyze(loadFixture("js-change-with-existing-tests.json"));
    assert.equal(findingsByCheck(result.findings, "missing-tests").length, 0);
  });

  it("flags a modified Python module when the repository has no related tests", () => {
    const result = analyze(loadFixture("python-modified-without-tests.json"));
    const findings = findingsByCheck(result.findings, "missing-tests");
    assert.equal(findings.length, 1);
    assert.deepEqual(findings[0]?.evidence, ["app/users.py"]);
  });

  it("accepts conventional Python test modules", () => {
    const result = analyze(loadFixture("python-with-related-tests.json"));
    assert.equal(findingsByCheck(result.findings, "missing-tests").length, 0);
  });

  it("treats renamed source and test files as related", () => {
    const result = analyze(loadFixture("renamed-source-keeps-tests.json"));
    assert.equal(findingsByCheck(result.findings, "missing-tests").length, 0);
  });

  it("does not use tests from another monorepo package as evidence", () => {
    const result = analyze(loadFixture("monorepo-package-isolation.json"));
    const findings = findingsByCheck(result.findings, "missing-tests");
    assert.equal(findings.length, 1);
    assert.deepEqual(findings[0]?.evidence, ["packages/web/src/format.ts"]);
  });

  it("skips missing-test confirmation for modified files when no repository index is provided", () => {
    const result = analyze({
      files: [{ path: "src/billing.ts", status: "modified" }],
    });
    assert.equal(findingsByCheck(result.findings, "missing-tests").length, 0);
  });

  it("flags a new environment variable without an example-file update", () => {
    const result = analyze({
      ...loadFixture("new-env-without-example.json"),
      exampleFileContents: { ".env.example": "PORT=3000\n" },
    });
    const findings = findingsByCheck(result.findings, "missing-env-example");
    assert.equal(findings.length, 1);
    assert.match(findings[0]?.message ?? "", /BILLING_API_KEY/);
    assert.ok(findings[0]?.evidence.includes("src/config.ts"));
    assert.ok(findings[0]?.evidence.includes(".env.example"));
  });

  it("passes when the environment example file documents the new key", () => {
    const result = analyze(loadFixture("new-env-with-example-update.json"));
    assert.equal(findingsByCheck(result.findings, "missing-env-example").length, 0);
  });

  it("detects new Python environment variables", () => {
    const result = analyze({
      ...loadFixture("python-env-without-example.json"),
      exampleFileContents: { ".env.example": "PORT=3000\n" },
    });
    const findings = findingsByCheck(result.findings, "missing-env-example");
    assert.equal(findings.length, 1);
    assert.match(findings[0]?.message ?? "", /DATABASE_URL/);
  });

  it("skips environment detection when a changed file has no patch or contents", () => {
    const result = analyze(loadFixture("missing-patch-skips-content-checks.json"));
    assert.equal(findingsByCheck(result.findings, "missing-env-example").length, 0);
    assert.equal(result.incomplete.some((item) => item.checkId === "missing-env-example"), true);
  });

  it("flags Prisma schema changes without a migration", () => {
    const result = analyze(loadFixture("prisma-schema-without-migration.json"));
    const findings = findingsByCheck(result.findings, "missing-migrations");
    assert.equal(findings.length, 1);
    assert.deepEqual(findings[0]?.evidence, ["prisma/schema.prisma"]);
  });

  it("passes Prisma schema changes that include a migration", () => {
    const result = analyze(loadFixture("prisma-schema-with-migration.json"));
    assert.equal(findingsByCheck(result.findings, "missing-migrations").length, 0);
  });

  it("flags Django model changes without a migration when a migrations layout exists", () => {
    const result = analyze(loadFixture("django-models-without-migration.json"));
    const findings = findingsByCheck(result.findings, "missing-migrations");
    assert.equal(findings.length, 1);
    assert.deepEqual(findings[0]?.evidence, ["users/models.py"]);
  });

  it("does not treat models.py as a schema file without a migrations or Alembic layout", () => {
    const result = analyze({
      repositoryFiles: ["app/models.py", "pyproject.toml"],
      files: [{ path: "app/models.py", status: "modified", patch: "+class User: pass\n" }],
    });
    assert.equal(findingsByCheck(result.findings, "missing-migrations").length, 0);
  });

  it("flags dependency updates that omit the lockfile", () => {
    const result = analyze(loadFixture("package-json-without-lockfile.json"));
    const findings = findingsByCheck(result.findings, "lockfile-mismatch");
    assert.equal(findings.length, 1);
    assert.deepEqual(findings[0]?.evidence, ["package.json", "package-lock.json"]);
  });

  it("ignores package.json script-only edits", () => {
    const result = analyze(loadFixture("package-json-scripts-only.json"));
    assert.equal(findingsByCheck(result.findings, "lockfile-mismatch").length, 0);
  });

  it("accepts a workspace root lockfile as the corresponding lockfile", () => {
    const result = analyze(loadFixture("workspace-root-lockfile.json"));
    const findings = findingsByCheck(result.findings, "lockfile-mismatch");
    assert.equal(findings.length, 1);
    assert.ok(findings[0]?.evidence.includes("pnpm-lock.yaml"));
  });

  it("does not require a lockfile when the repository does not have one", () => {
    const result = analyze({
      repositoryFiles: ["package.json"],
      files: [
        {
          path: "package.json",
          status: "modified",
          previousContent: '{ "dependencies": {} }\n',
          content: '{ "dependencies": { "lodash": "^4.17.21" } }\n',
        },
      ],
    });
    assert.equal(findingsByCheck(result.findings, "lockfile-mismatch").length, 0);
  });

  it("flags OpenAPI changes without documentation updates", () => {
    const result = analyze(loadFixture("openapi-without-docs.json"));
    const findings = findingsByCheck(result.findings, "missing-docs");
    assert.equal(findings.length, 1);
    assert.deepEqual(findings[0]?.evidence, ["openapi.yaml"]);
  });

  it("passes OpenAPI changes that update the README", () => {
    const result = analyze(loadFixture("openapi-with-docs.json"));
    assert.equal(findingsByCheck(result.findings, "missing-docs").length, 0);
  });

  it("flags public export changes without documentation updates", () => {
    const result = analyze(loadFixture("public-export-without-docs.json"));
    const findings = findingsByCheck(result.findings, "missing-docs");
    assert.equal(findings.length, 1);
    assert.deepEqual(findings[0]?.evidence, ["src/index.ts"]);
  });

  it("includes the required finding fields on every result", () => {
    const result = analyze(loadFixture("js-added-without-tests.json"));
    for (const finding of result.findings) {
      assert.equal(typeof finding.checkId, "string");
      assert.equal(typeof finding.severity, "string");
      assert.equal(typeof finding.message, "string");
      assert.ok(Array.isArray(finding.evidence));
      assert.ok(finding.evidence.length > 0);
      assert.equal(typeof finding.title, "string");
      assert.equal(typeof finding.remediation, "string");
      assert.equal(typeof finding.confidence, "string");
    }
  });
});

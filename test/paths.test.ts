import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findPackageRoot,
  isProductionSource,
  isTestFile,
  normalizePath,
} from "../src/paths.js";

describe("paths", () => {
  it("normalizes Windows separators and relative prefixes", () => {
    assert.equal(normalizePath(".\\src\\billing.ts"), "src/billing.ts");
  });

  it("classifies production and test files for JS, TS, and Python", () => {
    assert.equal(isProductionSource("src/billing.ts"), true);
    assert.equal(isProductionSource("src/billing.test.ts"), false);
    assert.equal(isTestFile("src/billing.test.ts"), true);
    assert.equal(isProductionSource("app/users.py"), true);
    assert.equal(isTestFile("tests/test_users.py"), true);
    assert.equal(isProductionSource("vite.config.ts"), false);
  });

  it("finds monorepo package roots from manifests", () => {
    const existing = new Set([
      "package.json",
      "packages/web/package.json",
      "packages/web/src/format.ts",
    ]);
    assert.equal(findPackageRoot("packages/web/src/format.ts", existing), "packages/web");
  });
});

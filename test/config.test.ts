import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConfigError, DEFAULT_CONFIG, parseConfig, parseConfigText } from "../src/config.js";

describe("parseConfig", () => {
  it("returns defaults when configuration is absent", () => {
    assert.deepEqual(parseConfig(undefined), DEFAULT_CONFIG);
    assert.equal(parseConfigText("").mode, "advisory");
  });

  it("parses YAML configuration", () => {
    const config = parseConfigText(`
version: 1
mode: enforce
checks:
  missing-docs: false
exclude:
  - dist/**
`);
    assert.equal(config.mode, "enforce");
    assert.equal(config.checks["missing-docs"].enabled, false);
    assert.deepEqual(config.exclude, ["dist/**"]);
  });

  it("rejects unknown keys and invalid severity", () => {
    assert.throws(() => parseConfig({ mystery: true }), ConfigError);
    assert.throws(() => parseConfig({ checks: { "missing-tests": { severity: "fatal" } } }), /severity/);
    assert.throws(() => parseConfigText("["), /Could not parse/);
  });
});

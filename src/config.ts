import { parse as parseYaml } from "yaml";
import type { CheckConfig, CheckId, MergeMinderConfig, PackageRule, Severity } from "./types.js";

export const CHECK_IDS: CheckId[] = [
  "missing-tests",
  "missing-env-example",
  "missing-migrations",
  "lockfile-mismatch",
  "missing-docs",
];

const SEVERITIES: Severity[] = ["error", "warning", "info"];

export const DEFAULT_CONFIG: MergeMinderConfig = {
  version: 1,
  mode: "advisory",
  checks: {
    "missing-tests": { enabled: true },
    "missing-env-example": { enabled: true },
    "missing-migrations": { enabled: true },
    "lockfile-mismatch": { enabled: true },
    "missing-docs": { enabled: true },
  },
  tests: { patterns: [] },
  env: { exampleFiles: [] },
  exclude: [],
  packages: {},
};

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asStringArray(value: unknown, field: string): string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || item.trim() === "")) {
    throw new ConfigError(`${field} must be an array of non-empty strings.`);
  }
  return value.map((item) => item.trim());
}

function parseSeverity(value: unknown, field: string): Severity | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || !SEVERITIES.includes(value as Severity)) {
    throw new ConfigError(`${field} must be one of: ${SEVERITIES.join(", ")}.`);
  }
  return value as Severity;
}

function parseCheckConfig(value: unknown, field: string, fallback: CheckConfig): CheckConfig {
  if (value === undefined) {
    return { ...fallback };
  }
  if (typeof value === "boolean") {
    return { enabled: value, severity: fallback.severity };
  }
  if (!isRecord(value)) {
    throw new ConfigError(`${field} must be a boolean or an object with enabled/severity.`);
  }

  const unknown = Object.keys(value).filter((key) => key !== "enabled" && key !== "severity");
  if (unknown.length > 0) {
    throw new ConfigError(`${field} has unknown keys: ${unknown.join(", ")}.`);
  }

  if (value.enabled !== undefined && typeof value.enabled !== "boolean") {
    throw new ConfigError(`${field}.enabled must be a boolean.`);
  }

  return {
    enabled: value.enabled ?? fallback.enabled,
    severity: parseSeverity(value.severity, `${field}.severity`) ?? fallback.severity,
  };
}

function parsePackages(value: unknown): Record<string, PackageRule> {
  if (value === undefined) {
    return {};
  }
  if (!isRecord(value)) {
    throw new ConfigError("packages must be an object keyed by package path.");
  }

  const packages: Record<string, PackageRule> = {};
  for (const [packagePath, rule] of Object.entries(value)) {
    if (!packagePath.trim()) {
      throw new ConfigError("packages keys must be non-empty package paths.");
    }
    if (!isRecord(rule)) {
      throw new ConfigError(`packages.${packagePath} must be an object.`);
    }
    const unknown = Object.keys(rule).filter((key) => key !== "exclude" && key !== "checks");
    if (unknown.length > 0) {
      throw new ConfigError(`packages.${packagePath} has unknown keys: ${unknown.join(", ")}.`);
    }

    const checks: PackageRule["checks"] = {};
    if (rule.checks !== undefined) {
      if (!isRecord(rule.checks)) {
        throw new ConfigError(`packages.${packagePath}.checks must be an object.`);
      }
      for (const [checkId, checkValue] of Object.entries(rule.checks)) {
        if (!CHECK_IDS.includes(checkId as CheckId)) {
          throw new ConfigError(`packages.${packagePath}.checks.${checkId} is not a known check.`);
        }
        checks[checkId as CheckId] = parseCheckConfig(
          checkValue,
          `packages.${packagePath}.checks.${checkId}`,
          DEFAULT_CONFIG.checks[checkId as CheckId],
        );
      }
    }

    packages[packagePath.replace(/\\/g, "/").replace(/\/+$/, "")] = {
      exclude: asStringArray(rule.exclude, `packages.${packagePath}.exclude`),
      checks,
    };
  }

  return packages;
}

export function parseConfig(raw: unknown): MergeMinderConfig {
  if (raw === undefined || raw === null || raw === "") {
    return structuredClone(DEFAULT_CONFIG);
  }
  if (!isRecord(raw)) {
    throw new ConfigError("MergeMinder configuration must be a YAML object.");
  }

  const allowed = new Set(["version", "mode", "checks", "tests", "env", "exclude", "packages"]);
  const unknown = Object.keys(raw).filter((key) => !allowed.has(key));
  if (unknown.length > 0) {
    throw new ConfigError(`Unknown configuration keys: ${unknown.join(", ")}.`);
  }

  if (raw.version !== undefined && raw.version !== 1) {
    throw new ConfigError("version must be 1.");
  }

  if (raw.mode !== undefined && raw.mode !== "advisory" && raw.mode !== "enforce") {
    throw new ConfigError("mode must be advisory or enforce.");
  }

  const checks = { ...DEFAULT_CONFIG.checks };
  if (raw.checks !== undefined) {
    if (!isRecord(raw.checks)) {
      throw new ConfigError("checks must be an object keyed by check ID.");
    }
    for (const [checkId, value] of Object.entries(raw.checks)) {
      if (!CHECK_IDS.includes(checkId as CheckId)) {
        throw new ConfigError(`Unknown check ID: ${checkId}.`);
      }
      checks[checkId as CheckId] = parseCheckConfig(value, `checks.${checkId}`, DEFAULT_CONFIG.checks[checkId as CheckId]);
    }
  }

  let tests = { ...DEFAULT_CONFIG.tests };
  if (raw.tests !== undefined) {
    if (!isRecord(raw.tests)) {
      throw new ConfigError("tests must be an object.");
    }
    const unknownTests = Object.keys(raw.tests).filter((key) => key !== "patterns");
    if (unknownTests.length > 0) {
      throw new ConfigError(`tests has unknown keys: ${unknownTests.join(", ")}.`);
    }
    tests = { patterns: asStringArray(raw.tests.patterns, "tests.patterns") };
  }

  let env = { ...DEFAULT_CONFIG.env };
  if (raw.env !== undefined) {
    if (!isRecord(raw.env)) {
      throw new ConfigError("env must be an object.");
    }
    const unknownEnv = Object.keys(raw.env).filter((key) => key !== "exampleFiles");
    if (unknownEnv.length > 0) {
      throw new ConfigError(`env has unknown keys: ${unknownEnv.join(", ")}.`);
    }
    env = { exampleFiles: asStringArray(raw.env.exampleFiles, "env.exampleFiles") };
  }

  return {
    version: 1,
    mode: raw.mode === "enforce" ? "enforce" : "advisory",
    checks,
    tests,
    env,
    exclude: asStringArray(raw.exclude, "exclude"),
    packages: parsePackages(raw.packages),
  };
}

export function parseConfigText(text: string, source = ".mergeminder.yml"): MergeMinderConfig {
  const trimmed = text.trim();
  if (!trimmed) {
    return structuredClone(DEFAULT_CONFIG);
  }

  try {
    return parseConfig(parseYaml(trimmed));
  } catch (error) {
    if (error instanceof ConfigError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : "Invalid YAML.";
    throw new ConfigError(`Could not parse ${source}: ${message}`);
  }
}

export function checkSettingsForPath(
  config: MergeMinderConfig,
  checkId: CheckId,
  packageRoot: string,
): CheckConfig {
  const base = config.checks[checkId];
  const packageRule = config.packages[packageRoot];
  const override = packageRule?.checks?.[checkId];
  return {
    enabled: override?.enabled ?? base.enabled,
    severity: override?.severity ?? base.severity,
  };
}

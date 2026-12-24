#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { analyze } from "./analyzer.js";
import { ConfigError, DEFAULT_CONFIG, parseConfigText } from "./config.js";
import { isEnvExampleFile } from "./paths.js";
import { renderSarif } from "./sarif.js";
import type { ChangedFile, FileStatus } from "./types.js";

function usage(): string {
  return `Usage: mergeminder check [--base <ref>] [--format text|json|sarif] [--config <path>]

Analyze the current git diff for missing supporting files.
Advisory findings are printed to stdout. Exit code is 1 only for invalid configuration or execution errors, unless --fail-on-findings is set.`;
}

function parseArgs(argv: string[]): {
  command: string;
  base: string;
  format: "text" | "json" | "sarif";
  configPath: string;
  failOnFindings: boolean;
} {
  const args = [...argv];
  const command = args.shift() ?? "check";
  let base = "HEAD";
  let format: "text" | "json" | "sarif" = "text";
  let configPath = ".mergeminder.yml";
  let failOnFindings = false;

  while (args.length > 0) {
    const token = args.shift();
    if (token === "--base") {
      base = args.shift() ?? "";
    } else if (token === "--format") {
      const value = args.shift();
      if (value !== "text" && value !== "json" && value !== "sarif") {
        throw new Error("format must be text, json, or sarif.");
      }
      format = value;
    } else if (token === "--config") {
      configPath = args.shift() ?? "";
    } else if (token === "--fail-on-findings") {
      failOnFindings = true;
    } else if (token === "--help" || token === "-h") {
      return { command: "help", base, format, configPath, failOnFindings };
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }

  return { command, base, format, configPath, failOnFindings };
}

function git(args: string[]): string {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    const stderr = error && typeof error === "object" && "stderr" in error ? String(error.stderr) : "";
    if (/not a git repository/i.test(stderr)) {
      throw new Error("Run mergeminder check inside a Git working tree.");
    }
    const firstLine = stderr.trim().split("\n")[0] ?? "";
    throw new Error(firstLine || "Git command failed. Run mergeminder check inside a Git working tree.");
  }
}

function mapStatus(code: string): FileStatus | undefined {
  if (code.startsWith("A")) return "added";
  if (code.startsWith("D")) return "removed";
  if (code.startsWith("R")) return "renamed";
  if (code.startsWith("M") || code.startsWith("C") || code.startsWith("T")) return "modified";
  return undefined;
}

function collectLocalDiff(base: string): { files: ChangedFile[]; repositoryFiles: string[] } {
  const range = base === "HEAD" ? ["diff", "--name-status", "-M", "HEAD"] : ["diff", "--name-status", "-M", `${base}...HEAD`];
  const nameStatus = git(range).trim();
  const files: ChangedFile[] = [];

  if (nameStatus) {
    for (const line of nameStatus.split("\n")) {
      const parts = line.split("\t");
      const status = mapStatus(parts[0] ?? "");
      if (!status) {
        continue;
      }
      const path = status === "renamed" ? parts[2] : parts[1];
      const previousPath = status === "renamed" ? parts[1] : undefined;
      if (!path) {
        continue;
      }

      const changed: ChangedFile = { path, status, previousPath };
      if (status !== "removed") {
        try {
          changed.patch = git(["diff", base === "HEAD" ? "HEAD" : `${base}...HEAD`, "--", path]);
        } catch {
          // Leave patch unset; analysis will report incomplete coverage for content-based checks.
        }
        if (existsSync(path) && statSync(path).isFile()) {
          changed.content = readFileSync(path, "utf8");
        }
      }
      files.push(changed);
    }
  }

  const tracked = git(["ls-files"]).split("\n").filter(Boolean);
  const untracked = git(["ls-files", "--others", "--exclude-standard"]).split("\n").filter(Boolean);
  const known = new Set(files.map((file) => file.path));

  for (const path of untracked) {
    if (known.has(path) || !existsSync(path) || !statSync(path).isFile()) {
      continue;
    }
    const changed: ChangedFile = { path, status: "added" };
    try {
      changed.content = readFileSync(path, "utf8");
      changed.patch = changed.content
        .split("\n")
        .map((line) => `+${line}`)
        .join("\n");
    } catch {
      // Leave content unset; content-based checks will report incomplete analysis.
    }
    files.push(changed);
  }

  const localFiles = [...tracked, ...untracked].filter((path) => existsSync(path) && statSync(path).isFile());
  return { files, repositoryFiles: [...new Set(localFiles)].sort() };
}

function loadConfig(configPath: string) {
  const resolved = resolve(configPath);
  if (!existsSync(resolved)) {
    return DEFAULT_CONFIG;
  }
  return parseConfigText(readFileSync(resolved, "utf8"), configPath);
}

function loadExampleContents(repositoryFiles: string[], extraNames: string[]): Record<string, string> {
  const contents: Record<string, string> = {};
  for (const path of repositoryFiles) {
    if (isEnvExampleFile(path, extraNames) && existsSync(path)) {
      contents[path] = readFileSync(path, "utf8");
    }
  }
  return contents;
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.command === "help" || options.command === "--help") {
    process.stdout.write(`${usage()}\n`);
    return;
  }
  if (options.command !== "check") {
    throw new Error(`Unknown command: ${options.command}\n${usage()}`);
  }

  const config = loadConfig(options.configPath);
  const local = collectLocalDiff(options.base);
  const result = analyze({
    files: local.files,
    repositoryFiles: local.repositoryFiles,
    exampleFileContents: loadExampleContents(local.repositoryFiles, config.env.exampleFiles),
    config,
  });

  if (options.format === "json") {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else if (options.format === "sarif") {
    process.stdout.write(renderSarif(result));
  } else {
    if (result.incomplete.length > 0) {
      process.stdout.write("Incomplete analysis:\n");
      for (const item of result.incomplete) {
        process.stdout.write(`- ${item.message}\n`);
      }
    }
    if (result.findings.length === 0) {
      process.stdout.write(
        result.incomplete.length > 0
          ? "No findings were produced from the available data.\n"
          : "No completeness findings.\n",
      );
    } else {
      for (const finding of result.findings) {
        process.stdout.write(
          `[${finding.severity}/${finding.confidence}] ${finding.checkId}: ${finding.message}\n  Evidence: ${finding.evidence.join(", ")}\n  Action: ${finding.remediation}\n`,
        );
      }
    }
  }

  if (options.failOnFindings && result.findings.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  const message = error instanceof ConfigError || error instanceof Error ? error.message : "Unknown CLI error.";
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});

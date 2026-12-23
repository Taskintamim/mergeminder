import type { NormalizedChangedFile } from "./types.js";

export function addedLines(file: NormalizedChangedFile): string[] {
  if (file.patch) {
    return file.patch
      .split("\n")
      .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
      .map((line) => line.slice(1));
  }

  if (file.content !== undefined && file.previousContent !== undefined) {
    const previous = new Set(file.previousContent.split("\n"));
    return file.content.split("\n").filter((line) => !previous.has(line));
  }

  if (file.status === "added" && file.content !== undefined) {
    return file.content.split("\n");
  }

  return [];
}

export function removedLines(file: NormalizedChangedFile): string[] {
  if (file.patch) {
    return file.patch
      .split("\n")
      .filter((line) => line.startsWith("-") && !line.startsWith("---"))
      .map((line) => line.slice(1));
  }

  if (file.content !== undefined && file.previousContent !== undefined) {
    const current = new Set(file.content.split("\n"));
    return file.previousContent.split("\n").filter((line) => !current.has(line));
  }

  return [];
}

export function hasTextualChangeData(file: NormalizedChangedFile): boolean {
  return Boolean(file.patch || file.content !== undefined || file.previousContent !== undefined);
}

const ENV_PATTERNS = [
  /\bprocess\.env\.([A-Z][A-Z0-9_]*)\b/g,
  /\bprocess\.env\[\s*['"]([A-Z][A-Z0-9_]*)['"]\s*\]/g,
  /\bimport\.meta\.env\.([A-Z][A-Z0-9_]*)\b/g,
  /\bos\.environ\.get\(\s*['"]([A-Z][A-Z0-9_]*)['"]/g,
  /\bos\.environ\[\s*['"]([A-Z][A-Z0-9_]*)['"]\s*\]/g,
  /\bos\.getenv\(\s*['"]([A-Z][A-Z0-9_]*)['"]/g,
];

export function extractEnvKeys(text: string): Set<string> {
  const keys = new Set<string>();
  for (const pattern of ENV_PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      if (match[1]) {
        keys.add(match[1]);
      }
    }
  }
  return keys;
}

export function extractEnvKeysFromLines(lines: string[]): Set<string> {
  return extractEnvKeys(lines.join("\n"));
}

export function exampleFileKeys(content: string): Set<string> {
  const keys = new Set<string>();
  for (const line of content.split("\n")) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/);
    if (match?.[1]) {
      keys.add(match[1]);
    }
  }
  return keys;
}

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
  "bundledDependencies",
  "bundleDependencies",
  "overrides",
  "resolutions",
  "pnpm",
  "packageManager",
] as const;

function dependencySnapshot(content: string): string | undefined {
  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const snapshot: Record<string, unknown> = {};
    for (const field of DEPENDENCY_FIELDS) {
      if (field in parsed) {
        snapshot[field] = parsed[field];
      }
    }
    return JSON.stringify(snapshot);
  } catch {
    return undefined;
  }
}

export function manifestTouchesDependencies(file: NormalizedChangedFile): boolean | undefined {
  if (file.path.endsWith("package.json") && file.content !== undefined && file.previousContent !== undefined) {
    const current = dependencySnapshot(file.content);
    const previous = dependencySnapshot(file.previousContent);
    if (current !== undefined && previous !== undefined) {
      return current !== previous;
    }
  }

  if (!hasTextualChangeData(file)) {
    return undefined;
  }

  const lines = [...addedLines(file), ...removedLines(file)];
  if (lines.length === 0 && file.status !== "added" && file.status !== "removed") {
    return undefined;
  }

  if (file.path.endsWith("package.json")) {
    const blob = `${file.patch ?? ""}\n${lines.join("\n")}`;
    if (DEPENDENCY_FIELDS.some((field) => blob.includes(`"${field}"`))) {
      return true;
    }
    if (lines.some((line) => /"[^"]+"\s*:\s*"(?:[~^>=<*]|workspace:|file:|npm:|git\+|https?:)/.test(line))) {
      return true;
    }
    if (file.status === "added" && file.content) {
      return DEPENDENCY_FIELDS.some((field) => file.content?.includes(`"${field}"`));
    }
    return false;
  }

  const blob = lines.join("\n").toLowerCase();
  if (file.path.endsWith("requirements.txt") || file.path.endsWith("requirements.in")) {
    return lines.some((line) => line.trim() && !line.trim().startsWith("#"));
  }
  if (file.path.endsWith("Pipfile") || file.path.endsWith("pyproject.toml")) {
    return /dependenc|requires|packages|tool\.poetry|project\.optional/.test(blob) || file.status === "added";
  }
  return true;
}

export function entrypointExportChanged(file: NormalizedChangedFile): boolean | undefined {
  if (!hasTextualChangeData(file)) {
    return undefined;
  }
  const lines = [...addedLines(file), ...removedLines(file)];
  if (file.path.endsWith(".py")) {
    return lines.some((line) => /^\s*(from\s+\S+\s+import|import\s+\S+|__all__\s*=)/.test(line));
  }
  return lines.some((line) => /\bexport\b/.test(line));
}

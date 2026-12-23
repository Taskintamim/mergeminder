import {
  exampleFileKeys,
  extractEnvKeysFromLines,
  addedLines,
  removedLines,
  hasTextualChangeData,
} from "../diff.js";
import { isEnvExampleFile, isIgnoredPath } from "../paths.js";
import type { Check, Finding, NormalizedChangedFile } from "../types.js";

function newEnvKeys(file: NormalizedChangedFile): Set<string> {
  const added = extractEnvKeysFromLines(addedLines(file));
  const removed = extractEnvKeysFromLines(removedLines(file));
  for (const key of removed) {
    added.delete(key);
  }

  if (file.previousContent) {
    const previous = extractEnvKeysFromLines(file.previousContent.split("\n"));
    for (const key of previous) {
      added.delete(key);
    }
  }

  return added;
}

export const missingEnvExampleCheck: Check = (context) => {
  const introduced = new Map<string, string[]>();

  for (const file of context.files) {
    if (file.status === "removed" || isIgnoredPath(file.path) || isEnvExampleFile(file.path)) {
      continue;
    }
    if (!hasTextualChangeData(file)) {
      continue;
    }

    for (const key of newEnvKeys(file)) {
      const paths = introduced.get(key) ?? [];
      paths.push(file.path);
      introduced.set(key, paths);
    }
  }

  if (introduced.size === 0) {
    return [];
  }

  const exampleFiles = [...context.existingPaths].filter(isEnvExampleFile).sort();
  const changedExamples = context.files.filter(
    (file) => file.status !== "removed" && isEnvExampleFile(file.path),
  );

  const documentedKeys = new Set<string>();
  let exampleContentsAvailable = false;
  for (const example of changedExamples) {
    if (example.content !== undefined) {
      exampleContentsAvailable = true;
      for (const key of exampleFileKeys(example.content)) {
        documentedKeys.add(key);
      }
    } else if (example.patch) {
      exampleContentsAvailable = true;
      for (const key of exampleFileKeys(addedLines(example).join("\n"))) {
        documentedKeys.add(key);
      }
    }
  }

  const findings: Finding[] = [];
  for (const [key, sourcePaths] of [...introduced.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (changedExamples.length > 0 && exampleContentsAvailable && documentedKeys.has(key)) {
      continue;
    }
    if (changedExamples.length > 0 && !exampleContentsAvailable) {
      continue;
    }

    const evidence = [...new Set([...sourcePaths, ...exampleFiles, ...changedExamples.map((file) => file.path)])];
    const message =
      exampleFiles.length === 0
        ? `New environment variable ${key} was introduced, and no environment example file was found or updated.`
        : changedExamples.length === 0
          ? `New environment variable ${key} was introduced without updating an environment example file.`
          : `New environment variable ${key} was introduced, but the updated environment example file does not include it.`;

    findings.push({
      checkId: "missing-env-example",
      severity: "error",
      message,
      evidence,
    });
  }

  return findings;
};

import {
  exampleFileKeys,
  extractEnvKeysFromLines,
  addedLines,
  removedLines,
  hasTextualChangeData,
} from "../diff.js";
import { createFinding, pushFinding } from "../findings.js";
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

function collectDocumentedKeys(context: Parameters<Check>[0]): {
  documentedKeys: Set<string>;
  contentsKnown: boolean;
} {
  const extraNames = context.config.env.exampleFiles;
  const documentedKeys = new Set<string>();
  let contentsKnown = false;

  for (const [path, contents] of Object.entries(context.exampleFileContents)) {
    if (!isEnvExampleFile(path, extraNames)) {
      continue;
    }
    contentsKnown = true;
    for (const key of exampleFileKeys(contents)) {
      documentedKeys.add(key);
    }
  }

  const changedExamples = context.files.filter(
    (file) => file.status !== "removed" && isEnvExampleFile(file.path, extraNames),
  );

  for (const example of changedExamples) {
    if (example.content !== undefined) {
      contentsKnown = true;
      for (const key of exampleFileKeys(example.content)) {
        documentedKeys.add(key);
      }
    } else if (example.patch) {
      contentsKnown = true;
      for (const key of exampleFileKeys(addedLines(example).join("\n"))) {
        documentedKeys.add(key);
      }
    } else if (example.previousContent) {
      contentsKnown = true;
      for (const key of exampleFileKeys(example.previousContent)) {
        documentedKeys.add(key);
      }
    }
  }

  return { documentedKeys, contentsKnown };
}

export const missingEnvExampleCheck: Check = (context) => {
  const extraNames = context.config.env.exampleFiles;
  const introduced = new Map<string, string[]>();

  for (const file of context.files) {
    if (file.status === "removed" || isIgnoredPath(file.path) || isEnvExampleFile(file.path, extraNames)) {
      continue;
    }
    if (!hasTextualChangeData(file)) {
      context.incomplete.push({
        checkId: "missing-env-example",
        message: `Could not inspect ${file.path} for new environment variables because no patch or file contents were available.`,
        evidence: [file.path],
      });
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

  const exampleFiles = [...context.existingPaths].filter((path) => isEnvExampleFile(path, extraNames)).sort();
  const changedExamples = context.files.filter(
    (file) => file.status !== "removed" && isEnvExampleFile(file.path, extraNames),
  );
  const { documentedKeys, contentsKnown } = collectDocumentedKeys(context);

  const unreadExamples = exampleFiles.filter((path) => {
    if (context.exampleFileContents[path] !== undefined) {
      return false;
    }
    const changed = context.filesByPath.get(path);
    return !(
      changed &&
      changed.status !== "removed" &&
      (changed.content !== undefined || Boolean(changed.patch) || changed.previousContent !== undefined)
    );
  });

  if (!context.hasRepositoryIndex || unreadExamples.length > 0 || (exampleFiles.length > 0 && !contentsKnown)) {
    context.incomplete.push({
      checkId: "missing-env-example",
      message: !context.hasRepositoryIndex
        ? "The repository inventory was unavailable, so MergeMinder cannot confirm whether new environment keys are already documented."
        : "Environment example files exist, but their contents were unavailable. MergeMinder cannot confirm whether new keys are already documented.",
      evidence: unreadExamples.length > 0 ? unreadExamples : exampleFiles,
    });
    return [];
  }

  const findings: Finding[] = [];
  for (const [key, sourcePaths] of [...introduced.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (documentedKeys.has(key)) {
      continue;
    }

    const evidence = [...new Set([...sourcePaths, ...exampleFiles, ...changedExamples.map((file) => file.path)])];
    const message =
      exampleFiles.length === 0
        ? `New environment variable ${key} was introduced, and no environment example file was found or updated.`
        : changedExamples.length === 0
          ? `New environment variable ${key} was introduced without updating an environment example file.`
          : `New environment variable ${key} was introduced, but the updated environment example file does not include it.`;

    pushFinding(
      findings,
      createFinding(context, {
        checkId: "missing-env-example",
        severity: "error",
        title: "Missing environment example entry",
        message,
        evidence,
        remediation: `Document ${key} in an environment example file such as .env.example. Do not commit secret values.`,
        confidence: contentsKnown || exampleFiles.length === 0 ? "high" : "medium",
      }),
    );
  }

  return findings;
};

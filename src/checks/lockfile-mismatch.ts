import { manifestTouchesDependencies } from "../diff.js";
import {
  ancestorDirs,
  basename,
  isJsManifest,
  isManifest,
  joinPath,
} from "../paths.js";
import type { AnalysisContext, Check, Finding } from "../types.js";

const JS_LOCKFILES = [
  "package-lock.json",
  "npm-shrinkwrap.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lockb",
  "bun.lock",
];

const PYTHON_LOCKFILES = ["poetry.lock", "Pipfile.lock", "uv.lock", "pdm.lock", "requirements.lock"];

function lockfileNamesFor(manifestPath: string): string[] {
  if (isJsManifest(manifestPath)) {
    return JS_LOCKFILES;
  }
  if (basename(manifestPath) === "Pipfile") {
    return ["Pipfile.lock"];
  }
  if (basename(manifestPath) === "pyproject.toml") {
    return ["poetry.lock", "uv.lock", "pdm.lock"];
  }
  return PYTHON_LOCKFILES;
}

function findExistingLockfiles(manifestPath: string, context: AnalysisContext): string[] {
  const names = lockfileNamesFor(manifestPath);
  const found: string[] = [];

  for (const dir of ancestorDirs(manifestPath)) {
    for (const name of names) {
      const candidate = joinPath(dir, name);
      if (context.existingPaths.has(candidate) || context.changedPaths.has(candidate)) {
        found.push(candidate);
      }
    }
  }

  return [...new Set(found)];
}

export const lockfileMismatchCheck: Check = (context) => {
  const findings: Finding[] = [];

  for (const file of context.files) {
    if (file.status === "removed" || !isManifest(file.path)) {
      continue;
    }

    const touchesDependencies = manifestTouchesDependencies(file);
    if (touchesDependencies === false) {
      continue;
    }

    const lockfiles = findExistingLockfiles(file.path, context);
    if (lockfiles.length === 0) {
      continue;
    }

    const lockfileUpdated = lockfiles.some((lockfile) => {
      const changed = context.filesByPath.get(lockfile);
      return Boolean(changed && changed.status !== "removed");
    });
    if (lockfileUpdated) {
      continue;
    }

    const reason =
      touchesDependencies === undefined
        ? `Dependency manifest ${file.path} changed, but corresponding lockfile ${lockfiles.join(", ")} was not updated.`
        : `Dependency changes in ${file.path} were not accompanied by an update to ${lockfiles.join(", ")}.`;

    findings.push({
      checkId: "lockfile-mismatch",
      severity: "error",
      message: reason,
      evidence: [file.path, ...lockfiles],
    });
  }

  return findings;
};

import { manifestTouchesDependencies } from "../diff.js";
import { createFinding, pushFinding } from "../findings.js";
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
      if (!context.hasRepositoryIndex) {
        context.incomplete.push({
          checkId: "lockfile-mismatch",
          message: `Could not confirm whether ${file.path} has a corresponding lockfile because the repository inventory was unavailable.`,
          evidence: [file.path],
        });
      }
      continue;
    }

    if (touchesDependencies === undefined) {
      context.incomplete.push({
        checkId: "lockfile-mismatch",
        message: `Could not confirm whether ${file.path} changed dependencies because no patch or file contents were available.`,
        evidence: [file.path, ...lockfiles],
      });
      continue;
    }

    const lockfileUpdated = lockfiles.some((lockfile) => {
      const changed = context.filesByPath.get(lockfile);
      return Boolean(changed && changed.status !== "removed");
    });
    if (lockfileUpdated) {
      continue;
    }

    pushFinding(
      findings,
      createFinding(context, {
        checkId: "lockfile-mismatch",
        severity: "error",
        title: "Lockfile not updated",
        message: `Dependency changes in ${file.path} were not accompanied by an update to ${lockfiles.join(", ")}.`,
        evidence: [file.path, ...lockfiles],
        remediation: `Update ${lockfiles.join(" or ")} in the same pull request after changing dependencies in ${file.path}.`,
        confidence: "high",
      }),
    );
  }

  return findings;
};

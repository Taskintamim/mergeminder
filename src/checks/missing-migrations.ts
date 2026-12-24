import { addedLines, hasTextualChangeData, removedLines } from "../diff.js";
import { createFinding, pushFinding } from "../findings.js";
import {
  basename,
  dirname,
  findPackageRoot,
  isMigrationFile,
  isPrismaSchema,
  joinPath,
  pathInRoot,
} from "../paths.js";
import type { AnalysisContext, Check, Finding, NormalizedChangedFile } from "../types.js";

function hasDjangoMigrationsLayout(filePath: string, existingPaths: Set<string>): boolean {
  const appDir = dirname(filePath);
  const candidates = [
    joinPath(appDir, "migrations"),
    joinPath(dirname(appDir), "migrations"),
  ];
  for (const existing of existingPaths) {
    if (candidates.some((dir) => existing === dir || existing.startsWith(`${dir}/`))) {
      return true;
    }
  }
  return false;
}

function hasAlembicLayout(existingPaths: Set<string>, packageRoot: string): boolean {
  for (const existing of existingPaths) {
    if (!pathInRoot(existing, packageRoot)) {
      continue;
    }
    if (basename(existing) === "alembic.ini" || /(^|\/)alembic\//.test(existing)) {
      return true;
    }
  }
  return false;
}

function isSchemaChange(filePath: string, context: AnalysisContext): boolean {
  if (isPrismaSchema(filePath)) {
    return true;
  }

  const name = basename(filePath);
  const packageRoot = findPackageRoot(filePath, context.existingPaths);

  if (name === "models.py" || /(^|\/)models\/[^/]+\.py$/.test(filePath)) {
    return hasDjangoMigrationsLayout(filePath, context.existingPaths) || hasAlembicLayout(context.existingPaths, packageRoot);
  }

  return false;
}

function isCommentOrBlank(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.length === 0 ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("--") ||
    trimmed.startsWith("*") ||
    trimmed.startsWith("/*") ||
    trimmed.startsWith("*/")
  );
}

function hasMeaningfulSchemaEdit(file: NormalizedChangedFile): boolean | undefined {
  if (!hasTextualChangeData(file)) {
    return undefined;
  }
  const lines = [...addedLines(file), ...removedLines(file)];
  if (lines.length === 0) {
    return file.status === "added" || file.status === "renamed";
  }
  return lines.some((line) => !isCommentOrBlank(line));
}

export const missingMigrationsCheck: Check = (context) => {
  const schemaFiles: NormalizedChangedFile[] = [];
  for (const file of context.files) {
    if (file.status === "removed") {
      continue;
    }
    if (!isSchemaChange(file.path, context)) {
      const name = basename(file.path);
      if (
        !context.hasRepositoryIndex &&
        (name === "models.py" || /(^|\/)models\/[^/]+\.py$/.test(file.path))
      ) {
        context.incomplete.push({
          checkId: "missing-migrations",
          message: `Could not confirm whether ${file.path} requires a migration because the repository inventory was unavailable.`,
          evidence: [file.path],
        });
      }
      continue;
    }
    const meaningful = hasMeaningfulSchemaEdit(file);
    if (meaningful === undefined) {
      context.incomplete.push({
        checkId: "missing-migrations",
        message: `Could not confirm whether ${file.path} contains a schema change because no patch or file contents were available.`,
        evidence: [file.path],
      });
      continue;
    }
    if (meaningful) {
      schemaFiles.push(file);
    }
  }

  if (schemaFiles.length === 0) {
    return [];
  }

  const findings: Finding[] = [];
  const grouped = new Map<string, string[]>();

  for (const file of schemaFiles) {
    const root = findPackageRoot(file.path, context.existingPaths);
    const paths = grouped.get(root) ?? [];
    paths.push(file.path);
    grouped.set(root, paths);
  }

  for (const [root, paths] of grouped) {
    const migrationChanged = context.files.some(
      (file) => file.status !== "removed" && isMigrationFile(file.path) && pathInRoot(file.path, root),
    );
    if (migrationChanged) {
      continue;
    }

    pushFinding(
      findings,
      createFinding(context, {
        checkId: "missing-migrations",
        severity: "error",
        title: "Missing database migration",
        message: `Database schema files changed without a corresponding migration file in this pull request.`,
        evidence: [...paths].sort(),
        remediation:
          "Add the migration file that belongs with this schema change, or disable missing-migrations for projects that intentionally apply schema changes without migrations.",
        confidence: "medium",
      }),
    );
  }

  return findings;
};

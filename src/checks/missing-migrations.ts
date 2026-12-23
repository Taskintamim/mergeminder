import {
  basename,
  dirname,
  findPackageRoot,
  isMigrationFile,
  isPrismaSchema,
  joinPath,
  pathInRoot,
} from "../paths.js";
import type { AnalysisContext, Check, Finding } from "../types.js";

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

export const missingMigrationsCheck: Check = (context) => {
  const schemaFiles = context.files.filter(
    (file) => file.status !== "removed" && isSchemaChange(file.path, context),
  );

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

    findings.push({
      checkId: "missing-migrations",
      severity: "error",
      message: `Database schema files changed without a corresponding migration file in this pull request.`,
      evidence: [...paths].sort(),
    });
  }

  return findings;
};

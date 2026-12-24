import { matchesAnyGlob } from "./glob.js";
import { DEFAULT_CONFIG } from "./config.js";
import { findPackageRoot, isUnsafePath, normalizePath } from "./paths.js";
import type { AnalysisContext, AnalysisInput, NormalizedChangedFile } from "./types.js";

function isExcluded(filePath: string, patterns: string[], packageRoot: string, packageExclude: string[]): boolean {
  if (matchesAnyGlob(filePath, patterns)) {
    return true;
  }
  if (packageRoot && matchesAnyGlob(filePath, packageExclude.map((pattern) => `${packageRoot}/${pattern}`.replace(/\/+/g, "/")))) {
    return true;
  }
  return matchesAnyGlob(filePath, packageExclude);
}

export function buildContext(input: AnalysisInput): AnalysisContext {
  const config = input.config ?? DEFAULT_CONFIG;
  const files: NormalizedChangedFile[] = [];

  for (const file of input.files) {
    const path = normalizePath(file.path);
    if (isUnsafePath(path) || (file.previousPath && isUnsafePath(file.previousPath))) {
      continue;
    }
    files.push({
      path,
      previousPath: file.previousPath ? normalizePath(file.previousPath) : undefined,
      status: file.status,
      patch: file.patch,
      content: file.content,
      previousContent: file.previousContent,
    });
  }

  const repositoryFiles = (input.repositoryFiles ?? []).map(normalizePath).filter((path) => !isUnsafePath(path));
  const provisionalPaths = new Set(repositoryFiles);
  for (const file of files) {
    if (file.status !== "removed") {
      provisionalPaths.add(file.path);
    }
  }

  const keptFiles = files.filter((file) => {
    const packageRoot = findPackageRoot(file.path, provisionalPaths);
    return !isExcluded(file.path, config.exclude, packageRoot, config.packages[packageRoot]?.exclude ?? []);
  });

  const filesByPath = new Map(keptFiles.map((file) => [file.path, file]));
  const changedPaths = new Set(keptFiles.map((file) => file.path));
  const existingPaths = new Set(
    repositoryFiles.filter((path) => {
      const packageRoot = findPackageRoot(path, provisionalPaths);
      return !isExcluded(path, config.exclude, packageRoot, config.packages[packageRoot]?.exclude ?? []);
    }),
  );
  const hasRepositoryIndex = Array.isArray(input.repositoryFiles);

  for (const file of keptFiles) {
    if (file.status === "removed") {
      existingPaths.delete(file.path);
      continue;
    }
    existingPaths.add(file.path);
    if (file.status === "renamed" && file.previousPath) {
      existingPaths.delete(file.previousPath);
    }
  }

  const exampleFileContents: Record<string, string> = {};
  for (const [path, contents] of Object.entries(input.exampleFileContents ?? {})) {
    const normalized = normalizePath(path);
    if (!isUnsafePath(normalized)) {
      exampleFileContents[normalized] = contents;
    }
  }

  return {
    files: keptFiles,
    filesByPath,
    changedPaths,
    existingPaths,
    hasRepositoryIndex,
    exampleFileContents,
    config,
    incomplete: [],
  };
}

import { normalizePath } from "./paths.js";
import type { AnalysisContext, AnalysisInput, NormalizedChangedFile } from "./types.js";

export function buildContext(input: AnalysisInput): AnalysisContext {
  const files: NormalizedChangedFile[] = input.files.map((file) => ({
    path: normalizePath(file.path),
    previousPath: file.previousPath ? normalizePath(file.previousPath) : undefined,
    status: file.status,
    patch: file.patch,
    content: file.content,
    previousContent: file.previousContent,
  }));

  const filesByPath = new Map(files.map((file) => [file.path, file]));
  const changedPaths = new Set(files.map((file) => file.path));
  const existingPaths = new Set((input.repositoryFiles ?? []).map(normalizePath));
  const hasRepositoryIndex = Array.isArray(input.repositoryFiles);

  for (const file of files) {
    if (file.status === "removed") {
      existingPaths.delete(file.path);
      continue;
    }
    existingPaths.add(file.path);
    if (file.status === "renamed" && file.previousPath) {
      existingPaths.delete(file.previousPath);
    }
  }

  return {
    files,
    filesByPath,
    changedPaths,
    existingPaths,
    hasRepositoryIndex,
  };
}

import { isUnsafePath, normalizePath } from "../paths.js";
import type { ChangedFile, FileStatus } from "../types.js";
import type { PullRequestFile } from "./types.js";

function mapStatus(status: string): FileStatus | undefined {
  switch (status) {
    case "added":
    case "copied":
      return "added";
    case "removed":
      return "removed";
    case "modified":
    case "changed":
      return "modified";
    case "renamed":
      return "renamed";
    case "unchanged":
      return undefined;
    default:
      return "modified";
  }
}

export function mapPullRequestFiles(files: PullRequestFile[]): {
  files: ChangedFile[];
  unsafePaths: string[];
} {
  const mapped: ChangedFile[] = [];
  const unsafePaths: string[] = [];

  for (const file of files) {
    const status = mapStatus(file.status);
    if (!status) {
      continue;
    }

    const path = normalizePath(file.filename ?? "");
    const previousPath = file.previous_filename ? normalizePath(file.previous_filename) : undefined;
    if (isUnsafePath(path) || (previousPath && isUnsafePath(previousPath))) {
      unsafePaths.push(file.filename || previousPath || "(empty path)");
      continue;
    }

    const changed: ChangedFile = {
      path,
      status,
    };

    if (previousPath) {
      changed.previousPath = previousPath;
    }
    if (file.patch) {
      changed.patch = file.patch;
    }

    mapped.push(changed);
  }

  return { files: mapped, unsafePaths };
}

export function filesMissingPatches(files: ChangedFile[]): string[] {
  return files
    .filter((file) => file.status !== "removed" && !file.patch)
    .map((file) => file.path);
}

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

export function mapPullRequestFiles(files: PullRequestFile[]): ChangedFile[] {
  const mapped: ChangedFile[] = [];

  for (const file of files) {
    const status = mapStatus(file.status);
    if (!status) {
      continue;
    }

    const changed: ChangedFile = {
      path: file.filename,
      status,
    };

    if (file.previous_filename) {
      changed.previousPath = file.previous_filename;
    }
    if (file.patch) {
      changed.patch = file.patch;
    }

    mapped.push(changed);
  }

  return mapped;
}

export function filesMissingPatches(files: ChangedFile[]): string[] {
  return files
    .filter((file) => file.status !== "removed" && !file.patch)
    .map((file) => file.path);
}

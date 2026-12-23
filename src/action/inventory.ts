import type { ChangedFile } from "../types.js";

export function reconstructPullRequestInventory(basePaths: string[], files: ChangedFile[]): string[] {
  const inventory = new Set(basePaths);

  for (const file of files) {
    if (file.status === "removed") {
      inventory.delete(file.path);
      continue;
    }

    if (file.status === "renamed") {
      if (file.previousPath) {
        inventory.delete(file.previousPath);
      }
      inventory.add(file.path);
      continue;
    }

    inventory.add(file.path);
  }

  return [...inventory].sort();
}

import { entrypointExportChanged } from "../diff.js";
import {
  findPackageRoot,
  isContractFile,
  isDocsFile,
  isPublicEntrypoint,
  pathInRoot,
} from "../paths.js";
import type { Check, Finding } from "../types.js";

export const missingDocsCheck: Check = (context) => {
  const relevantChanges: { path: string; root: string }[] = [];

  for (const file of context.files) {
    if (file.status === "removed") {
      continue;
    }

    if (isContractFile(file.path)) {
      relevantChanges.push({
        path: file.path,
        root: findPackageRoot(file.path, context.existingPaths),
      });
      continue;
    }

    if (!isPublicEntrypoint(file.path)) {
      continue;
    }

    const exportChanged = entrypointExportChanged(file);
    if (exportChanged === true) {
      relevantChanges.push({
        path: file.path,
        root: findPackageRoot(file.path, context.existingPaths),
      });
    }
  }

  if (relevantChanges.length === 0) {
    return [];
  }

  const docsChanged = context.files.filter((file) => file.status !== "removed" && isDocsFile(file.path));
  const findings: Finding[] = [];
  const seenRoots = new Set<string>();

  for (const change of relevantChanges) {
    if (seenRoots.has(change.root)) {
      continue;
    }
    seenRoots.add(change.root);

    const packageDocsUpdated = docsChanged.some(
      (file) => pathInRoot(file.path, change.root) || findPackageRoot(file.path, context.existingPaths) === "",
    );
    if (packageDocsUpdated) {
      continue;
    }

    const evidence = relevantChanges.filter((item) => item.root === change.root).map((item) => item.path);
    findings.push({
      checkId: "missing-docs",
      severity: "warning",
      message: `Public API or schema files changed without a related README or docs update.`,
      evidence: [...new Set(evidence)].sort(),
    });
  }

  return findings;
};

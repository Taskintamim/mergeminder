import { entrypointExportChanged, hasTextualChangeData } from "../diff.js";
import { createFinding, pushFinding } from "../findings.js";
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

    if (!hasTextualChangeData(file)) {
      context.incomplete.push({
        checkId: "missing-docs",
        message: `Could not confirm whether public exports in ${file.path} changed because no patch or file contents were available.`,
        evidence: [file.path],
      });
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

    if (!context.hasRepositoryIndex) {
      context.incomplete.push({
        checkId: "missing-docs",
        message:
          "Could not confirm whether documentation exists because the repository inventory was unavailable.",
        evidence: relevantChanges.filter((item) => item.root === change.root).map((item) => item.path),
      });
      continue;
    }

    const evidence = relevantChanges.filter((item) => item.root === change.root).map((item) => item.path);
    pushFinding(
      findings,
      createFinding(context, {
        checkId: "missing-docs",
        severity: "warning",
        title: "Missing documentation update",
        message: `Public API or schema files changed without a related README or docs update.`,
        evidence: [...new Set(evidence)].sort(),
        remediation:
          "Update the package README or a docs/documentation file so the public contract change is described for reviewers and consumers.",
        confidence: "medium",
      }),
    );
  }

  return findings;
};

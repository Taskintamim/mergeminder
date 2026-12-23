import { isProductionSource } from "../paths.js";
import { findRelatedTests } from "../related-tests.js";
import type { Check, Finding } from "../types.js";

export const missingTestsCheck: Check = (context) => {
  const findings: Finding[] = [];

  for (const file of context.files) {
    if (file.status === "removed" || !isProductionSource(file.path)) {
      continue;
    }

    const relatedTests = findRelatedTests(file.path, context.existingPaths);
    if (relatedTests.length > 0) {
      continue;
    }

    const canConfirmAbsence = context.hasRepositoryIndex || file.status === "added";
    if (!canConfirmAbsence) {
      continue;
    }

    findings.push({
      checkId: "missing-tests",
      severity: file.status === "added" ? "error" : "warning",
      message: `Changed production file ${file.path} has no related test file in the repository or pull request.`,
      evidence: [file.path],
    });
  }

  return findings;
};

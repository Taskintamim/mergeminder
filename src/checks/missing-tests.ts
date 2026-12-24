import { createFinding, pushFinding } from "../findings.js";
import { isProductionSource } from "../paths.js";
import { findRelatedTests, indexTestPaths } from "../related-tests.js";
import type { Check, Finding } from "../types.js";

export const missingTestsCheck: Check = (context) => {
  const findings: Finding[] = [];
  const extraPatterns = context.config.tests.patterns;
  const indexedTests = indexTestPaths(context.existingPaths, extraPatterns);

  for (const file of context.files) {
    if (file.status === "removed" || !isProductionSource(file.path, extraPatterns)) {
      continue;
    }

    const relatedTests = [
      ...findRelatedTests(file.path, context.existingPaths, extraPatterns, indexedTests),
      ...(file.previousPath
        ? findRelatedTests(file.previousPath, context.existingPaths, extraPatterns, indexedTests)
        : []),
    ];
    if (relatedTests.length > 0) {
      continue;
    }

    const canConfirmAbsence = context.hasRepositoryIndex || file.status === "added";
    if (!canConfirmAbsence) {
      context.incomplete.push({
        checkId: "missing-tests",
        message: `Could not confirm whether ${file.path} has a related test because the repository inventory was unavailable.`,
        evidence: [file.path],
      });
      continue;
    }

    pushFinding(
      findings,
      createFinding(context, {
        checkId: "missing-tests",
        severity: file.status === "added" ? "error" : "warning",
        title: "Missing related test file",
        message: `Changed production file ${file.path} has no related test file in the repository or pull request.`,
        evidence: [file.path],
        remediation:
          "Add a related test file using the project's naming convention, or configure tests.patterns if tests live under a custom path. A matching filename does not prove behavioral coverage.",
        confidence: file.status === "added" && context.hasRepositoryIndex ? "high" : "medium",
      }),
    );
  }

  return findings;
};

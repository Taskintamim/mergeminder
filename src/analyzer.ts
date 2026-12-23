import { lockfileMismatchCheck } from "./checks/lockfile-mismatch.js";
import { missingDocsCheck } from "./checks/missing-docs.js";
import { missingEnvExampleCheck } from "./checks/missing-env-example.js";
import { missingMigrationsCheck } from "./checks/missing-migrations.js";
import { missingTestsCheck } from "./checks/missing-tests.js";
import { buildContext } from "./context.js";
import type { AnalysisInput, AnalysisResult, Check, Finding } from "./types.js";

export const CHECKS: Check[] = [
  missingTestsCheck,
  missingEnvExampleCheck,
  missingMigrationsCheck,
  lockfileMismatchCheck,
  missingDocsCheck,
];

function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((left, right) => {
    const byCheck = left.checkId.localeCompare(right.checkId);
    if (byCheck !== 0) {
      return byCheck;
    }
    return left.evidence.join(",").localeCompare(right.evidence.join(","));
  });
}

export function analyze(input: AnalysisInput): AnalysisResult {
  const context = buildContext(input);
  const findings = CHECKS.flatMap((check) => check(context));
  return { findings: sortFindings(findings) };
}

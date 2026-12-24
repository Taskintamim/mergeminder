import { buildContext } from "./context.js";
import { RULES } from "./rules.js";
import type { AnalysisInput, AnalysisResult, Check, Finding } from "./types.js";

export const CHECKS: Check[] = RULES.map((rule) => rule.run);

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
  const findings = RULES.flatMap((rule) => rule.run(context));
  return {
    findings: sortFindings(findings),
    incomplete: context.incomplete,
  };
}

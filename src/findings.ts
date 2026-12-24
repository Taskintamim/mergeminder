import { checkSettingsForPath } from "./config.js";
import { findPackageRoot } from "./paths.js";
import type { AnalysisContext, CheckId, Confidence, Finding, Severity } from "./types.js";

export function createFinding(
  context: AnalysisContext,
  input: {
    checkId: CheckId;
    severity: Severity;
    message: string;
    evidence: string[];
    title: string;
    remediation: string;
    confidence: Confidence;
  },
): Finding | undefined {
  const primaryPath = input.evidence[0] ?? "";
  const packageRoot = findPackageRoot(primaryPath, context.existingPaths);
  const settings = checkSettingsForPath(context.config, input.checkId, packageRoot);
  if (!settings.enabled) {
    return undefined;
  }

  return {
    checkId: input.checkId,
    severity: settings.severity ?? input.severity,
    message: input.message,
    evidence: input.evidence,
    title: input.title,
    remediation: input.remediation,
    confidence: input.confidence,
  };
}

export function pushFinding(findings: Finding[], finding: Finding | undefined): void {
  if (finding) {
    findings.push(finding);
  }
}

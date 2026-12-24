import type { Finding } from "../types.js";
import { escapeMarkdown, truncateUtf8 } from "./escape.js";
import type { CoverageIssue } from "./types.js";

export const MAX_SUMMARY_BYTES = 1024 * 1024;
const TRUNCATION_NOTICE = "\n\nSummary truncated to stay within GitHub's 1 MiB job summary limit.\n";

export function renderSummary(
  findings: Finding[],
  coverageIssues: CoverageIssue[],
  mode: "advisory" | "enforce" = "advisory",
): string {
  const lines = ["## MergeMinder", "", "Don't miss what your PR needs.", ""];
  lines.push(
    mode === "enforce"
      ? "Mode: enforce. Findings fail this check."
      : "Mode: advisory. Findings are warnings and do not fail this check by default.",
    "",
  );

  if (coverageIssues.length > 0) {
    lines.push("### Coverage", "");
    lines.push("Analysis coverage was incomplete. Checks are not confirmed as passed.", "");
    for (const issue of coverageIssues) {
      lines.push(`- ${escapeMarkdown(issue.message)}`);
      if (issue.paths && issue.paths.length > 0) {
        lines.push(`  - Files: ${issue.paths.map((path) => escapeMarkdown(path)).join(", ")}`);
      }
    }
    lines.push("");
  } else {
    lines.push("Coverage: complete for the retrieved pull request files and reconstructed inventory.", "");
  }

  if (findings.length === 0) {
    if (coverageIssues.length > 0) {
      lines.push("No findings were produced from the available data.");
    } else {
      lines.push("No completeness findings.");
    }
    lines.push("");
    return truncateUtf8(lines.join("\n"), MAX_SUMMARY_BYTES, TRUNCATION_NOTICE);
  }

  lines.push(`### Findings (${findings.length})`, "");
  lines.push("| Check | Severity | Confidence | Explanation | Evidence | Suggested action |");
  lines.push("| --- | --- | --- | --- | --- | --- |");

  for (const finding of findings) {
    lines.push(
      `| ${escapeMarkdown(finding.checkId)} | ${escapeMarkdown(finding.severity)} | ${escapeMarkdown(finding.confidence)} | ${escapeMarkdown(finding.message)} | ${finding.evidence
        .map((path) => escapeMarkdown(path))
        .join(", ")} | ${escapeMarkdown(finding.remediation)} |`,
    );
  }

  lines.push("");
  lines.push("Confidence describes how strongly the available paths and patches support the finding. It is not a guarantee.");
  lines.push("");
  return truncateUtf8(lines.join("\n"), MAX_SUMMARY_BYTES, TRUNCATION_NOTICE);
}

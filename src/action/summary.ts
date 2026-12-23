import type { Finding } from "../types.js";
import { escapeMarkdown, truncateUtf8 } from "./escape.js";
import type { CoverageIssue } from "./types.js";

export const MAX_SUMMARY_BYTES = 1024 * 1024;
const TRUNCATION_NOTICE = "\n\nSummary truncated to stay within GitHub's 1 MiB job summary limit.\n";

export function renderSummary(findings: Finding[], coverageIssues: CoverageIssue[]): string {
  const lines = ["## MergeMinder", "", "Don't miss what your PR needs.", ""];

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
  lines.push("| Check | Severity | Explanation | Evidence |");
  lines.push("| --- | --- | --- | --- |");

  for (const finding of findings) {
    lines.push(
      `| ${escapeMarkdown(finding.checkId)} | ${escapeMarkdown(finding.severity)} | ${escapeMarkdown(finding.message)} | ${finding.evidence
        .map((path) => escapeMarkdown(path))
        .join(", ")} |`,
    );
  }

  lines.push("");
  return truncateUtf8(lines.join("\n"), MAX_SUMMARY_BYTES, TRUNCATION_NOTICE);
}

import { RULES } from "./rules.js";
import type { AnalysisResult, Finding } from "./types.js";

function sarifLevel(finding: Finding): "error" | "warning" | "note" {
  if (finding.severity === "error") {
    return "error";
  }
  if (finding.severity === "info") {
    return "note";
  }
  return "warning";
}

export function renderSarif(result: AnalysisResult): string {
  const sarif = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "MergeMinder",
            informationUri: "https://github.com/Taskintamim/mergeminder",
            rules: RULES.map((rule) => ({
              id: rule.id,
              name: rule.title,
              shortDescription: { text: rule.title },
            })),
          },
        },
        results: result.findings.map((finding) => ({
          ruleId: finding.checkId,
          level: sarifLevel(finding),
          message: { text: `${finding.message} ${finding.remediation}` },
          locations: finding.evidence.map((path) => ({
            physicalLocation: {
              artifactLocation: { uri: path },
            },
          })),
          properties: {
            confidence: finding.confidence,
            severity: finding.severity,
          },
        })),
        invocations: [
          {
            executionSuccessful: result.incomplete.length === 0,
            toolExecutionNotifications: result.incomplete.map((item) => ({
              level: "warning",
              message: { text: item.message },
            })),
          },
        ],
      },
    ],
  };

  return `${JSON.stringify(sarif, null, 2)}\n`;
}

import { analyze } from "../analyzer.js";
import { ConfigError, DEFAULT_CONFIG, parseConfigText } from "../config.js";
import { collectAnalysisInput } from "./collect.js";
import { classifyGitHubError, redactSecrets } from "./errors.js";
import { renderSummary } from "./summary.js";
import type { ActionRuntime, CoverageIssue, GitHubDataSource, PullRequestContext } from "./types.js";

export async function runMergeMinder(
  github: GitHubDataSource,
  context: PullRequestContext,
  runtime: ActionRuntime,
): Promise<void> {
  runtime.info(
    `Collecting pull request data for ${context.owner}/${context.repo}#${context.pullNumber}.`,
  );

  let collected;
  try {
    collected = await collectAnalysisInput(github, context);
  } catch (error) {
    if (error instanceof ConfigError) {
      throw error;
    }
    throw new Error(classifyGitHubError(error));
  }

  runtime.info(`Analyzing ${collected.files.length} changed file(s).`);

  let config = DEFAULT_CONFIG;
  try {
    config = collected.configText ? parseConfigText(collected.configText, context.configPath) : DEFAULT_CONFIG;
  } catch (error) {
    const message = error instanceof ConfigError ? error.message : "Invalid MergeMinder configuration.";
    throw new Error(redactSecrets(message));
  }

  const result = analyze({
    files: collected.files,
    repositoryFiles: collected.repositoryFiles,
    exampleFileContents: collected.exampleFileContents,
    config,
  });

  const coverageIssues: CoverageIssue[] = [
    ...collected.coverageIssues,
    ...result.incomplete.map((item) => ({
      code: "incomplete-check" as const,
      message: item.message,
      paths: item.evidence,
    })),
  ];

  for (const issue of coverageIssues) {
    runtime.warning(issue.message, "incomplete-coverage");
  }

  for (const finding of result.findings) {
    const text = `${finding.message} Evidence: ${finding.evidence.join(", ")}. ${finding.remediation}`;
    if (config.mode === "enforce" && (finding.severity === "error" || context.failOnFindings)) {
      runtime.error?.(text, finding.checkId);
      runtime.warning(text, finding.checkId);
    } else {
      runtime.warning(text, finding.checkId);
    }
  }

  await runtime.writeSummary(renderSummary(result.findings, coverageIssues, config.mode));

  const shouldFail =
    context.failOnFindings === true ||
    (config.mode === "enforce" && result.findings.some((finding) => finding.severity === "error"));

  if (shouldFail && result.findings.length > 0) {
    runtime.setFailed(
      `MergeMinder found ${result.findings.length} finding(s) and is running in enforcement mode.`,
    );
    return;
  }

  if (result.findings.length === 0 && coverageIssues.length === 0) {
    runtime.info("No completeness findings.");
    return;
  }

  runtime.info(
    `MergeMinder reported ${result.findings.length} finding(s) and ${coverageIssues.length} coverage warning(s).`,
  );
}

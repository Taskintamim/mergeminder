import { analyze } from "../analyzer.js";
import { collectAnalysisInput } from "./collect.js";
import { renderSummary } from "./summary.js";
import type { ActionRuntime, GitHubDataSource, PullRequestContext } from "./types.js";

export async function runMergeMinder(
  github: GitHubDataSource,
  context: PullRequestContext,
  runtime: ActionRuntime,
): Promise<void> {
  runtime.info(
    `Collecting pull request data for ${context.owner}/${context.repo}#${context.pullNumber}.`,
  );

  const collected = await collectAnalysisInput(github, context);
  runtime.info(`Analyzing ${collected.files.length} changed file(s).`);

  const result = analyze({
    files: collected.files,
    repositoryFiles: collected.repositoryFiles,
  });

  for (const issue of collected.coverageIssues) {
    runtime.warning(issue.message, "incomplete-coverage");
  }

  for (const finding of result.findings) {
    runtime.warning(`${finding.message} Evidence: ${finding.evidence.join(", ")}`, finding.checkId);
  }

  await runtime.writeSummary(renderSummary(result.findings, collected.coverageIssues));

  if (result.findings.length === 0 && collected.coverageIssues.length === 0) {
    runtime.info("No completeness findings.");
    return;
  }

  runtime.info(
    `MergeMinder reported ${result.findings.length} finding(s) and ${collected.coverageIssues.length} coverage warning(s).`,
  );
}

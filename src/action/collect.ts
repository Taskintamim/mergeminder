import { reconstructPullRequestInventory } from "./inventory.js";
import { filesMissingPatches, mapPullRequestFiles } from "./map-files.js";
import type { CollectionResult, CoverageIssue, GitHubDataSource, PullRequestContext } from "./types.js";

const MAX_LISTED_PULL_REQUEST_FILES = 3000;

export async function collectAnalysisInput(
  github: GitHubDataSource,
  context: PullRequestContext,
): Promise<CollectionResult> {
  const pullRequest = await github.getPullRequest(context.owner, context.repo, context.pullNumber);
  const listedFiles = await github.listPullRequestFiles(context.owner, context.repo, context.pullNumber);
  const files = mapPullRequestFiles(listedFiles);
  const coverageIssues: CoverageIssue[] = [];

  if (
    listedFiles.length >= MAX_LISTED_PULL_REQUEST_FILES ||
    (pullRequest.changedFiles > 0 && listedFiles.length < pullRequest.changedFiles)
  ) {
    coverageIssues.push({
      code: "incomplete-file-list",
      message: `GitHub returned ${listedFiles.length} changed files, but the pull request reports ${pullRequest.changedFiles}. Some files may be missing from the analysis.`,
    });
  }

  const missingPatches = filesMissingPatches(files);
  if (missingPatches.length > 0) {
    coverageIssues.push({
      code: "missing-patches",
      message: `${missingPatches.length} changed file(s) had no patch, so content-based checks may be incomplete.`,
      paths: missingPatches,
    });
  }

  const tree = await github.getRepositoryTree(context.owner, context.repo, pullRequest.baseSha);
  if (tree.truncated) {
    coverageIssues.push({
      code: "truncated-tree",
      message:
        "The base repository tree was truncated. Repository-wide file lookup was skipped to avoid incomplete coverage claims.",
    });
    return { files, coverageIssues };
  }

  return {
    files,
    repositoryFiles: reconstructPullRequestInventory(tree.paths, files),
    coverageIssues,
  };
}

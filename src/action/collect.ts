import { DEFAULT_CONFIG, parseConfigText } from "../config.js";
import { isEnvExampleFile, isUnsafePath } from "../paths.js";
import { reconstructPullRequestInventory } from "./inventory.js";
import { filesMissingPatches, mapPullRequestFiles } from "./map-files.js";
import type { CollectionResult, CoverageIssue, GitHubDataSource, PullRequestContext } from "./types.js";

const MAX_LISTED_PULL_REQUEST_FILES = 3000;
const MAX_EXAMPLE_FILE_FETCHES = 20;

export async function collectAnalysisInput(
  github: GitHubDataSource,
  context: PullRequestContext,
): Promise<CollectionResult> {
  const pullRequest = await github.getPullRequest(context.owner, context.repo, context.pullNumber);
  const listedFiles = await github.listPullRequestFiles(context.owner, context.repo, context.pullNumber);
  const mapped = mapPullRequestFiles(listedFiles);
  const files = mapped.files;
  const coverageIssues: CoverageIssue[] = [];
  const configPath = context.configPath ?? ".mergeminder.yml";

  if (mapped.unsafePaths.length > 0) {
    coverageIssues.push({
      code: "unsafe-path",
      message: "Some pull request paths were rejected because they were empty, absolute, or contained parent-directory segments.",
      paths: mapped.unsafePaths,
    });
  }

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

  if (isUnsafePath(configPath)) {
    throw new Error(`Unsafe config-path: ${configPath}`);
  }
  const configText = await github.getFileContent(context.owner, context.repo, configPath, pullRequest.baseSha);

  const tree = await github.getRepositoryTree(context.owner, context.repo, pullRequest.baseSha);
  if (tree.truncated) {
    coverageIssues.push({
      code: "truncated-tree",
      message:
        "The base repository tree was truncated. Repository-wide file lookup was skipped to avoid incomplete coverage claims.",
    });
    return { files, exampleFileContents: {}, configText, coverageIssues };
  }

  const repositoryFiles = reconstructPullRequestInventory(
    tree.paths.filter((path) => !isUnsafePath(path)),
    files,
  );
  let extraExampleFiles: string[] = [];
  if (configText) {
    extraExampleFiles = parseConfigText(configText, configPath).env.exampleFiles;
  } else {
    extraExampleFiles = DEFAULT_CONFIG.env.exampleFiles;
  }

  const examplePaths = repositoryFiles.filter((path) => isEnvExampleFile(path, extraExampleFiles));
  const exampleFileContents: Record<string, string> = {};
  const unreadable: string[] = [];

  for (const path of examplePaths.slice(0, MAX_EXAMPLE_FILE_FETCHES)) {
    try {
      const headChanged = files.find((file) => file.path === path && file.status !== "removed");
      const contents = await github.getFileContent(
        context.owner,
        context.repo,
        path,
        headChanged ? pullRequest.headSha : pullRequest.baseSha,
      );
      if (contents !== undefined) {
        exampleFileContents[path] = contents;
      } else {
        unreadable.push(path);
      }
    } catch {
      unreadable.push(path);
    }
  }

  if (examplePaths.length > MAX_EXAMPLE_FILE_FETCHES) {
    unreadable.push(...examplePaths.slice(MAX_EXAMPLE_FILE_FETCHES));
  }

  if (unreadable.length > 0) {
    coverageIssues.push({
      code: "unreadable-example-files",
      message: "Some environment example files could not be read, so documented keys may be incomplete.",
      paths: unreadable,
    });
  }

  return {
    files,
    repositoryFiles,
    exampleFileContents,
    configText,
    coverageIssues,
  };
}

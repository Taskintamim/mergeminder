import * as core from "@actions/core";
import * as github from "@actions/github";
import { createGitHubDataSource } from "./github.js";
import { runMergeMinder } from "./run.js";
import type { ActionRuntime } from "./types.js";

function createRuntime(): ActionRuntime {
  return {
    info(message) {
      core.info(message);
    },
    warning(message, title) {
      core.warning(message, title ? { title } : undefined);
    },
    setFailed(message) {
      core.setFailed(message);
    },
    async writeSummary(markdown) {
      await core.summary.addRaw(markdown).write();
    },
  };
}

async function main(): Promise<void> {
  const runtime = createRuntime();

  try {
    const pullRequest = github.context.payload.pull_request;
    if (!pullRequest) {
      throw new Error("MergeMinder must run on a pull_request event.");
    }

    const token = core.getInput("github-token") || process.env.GITHUB_TOKEN;
    if (!token) {
      throw new Error("A GitHub token is required to read pull request files.");
    }

    const octokit = github.getOctokit(token);
    await runMergeMinder(
      createGitHubDataSource(octokit),
      {
        owner: github.context.repo.owner,
        repo: github.context.repo.repo,
        pullNumber: pullRequest.number,
      },
      runtime,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown MergeMinder execution error.";
    runtime.setFailed(message);
  }
}

await main();

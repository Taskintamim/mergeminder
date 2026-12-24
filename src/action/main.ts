import * as core from "@actions/core";
import * as github from "@actions/github";
import { createGitHubDataSource } from "./github.js";
import { redactSecrets } from "./errors.js";
import { runMergeMinder } from "./run.js";
import type { ActionRuntime } from "./types.js";

function createRuntime(): ActionRuntime {
  return {
    info(message) {
      core.info(redactSecrets(message));
    },
    warning(message, title) {
      core.warning(redactSecrets(message), title ? { title } : undefined);
    },
    error(message, title) {
      core.error(redactSecrets(message), title ? { title } : undefined);
    },
    setFailed(message) {
      core.setFailed(redactSecrets(message));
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
    if (!Number.isInteger(pullRequest.number) || pullRequest.number <= 0) {
      throw new Error("The pull_request payload did not include a valid pull request number.");
    }

    const token = core.getInput("github-token") || process.env.GITHUB_TOKEN;
    if (!token) {
      throw new Error("A GitHub token is required to read pull request files.");
    }

    const failOnFindings = core.getInput("fail-on-findings") === "true";
    const configPath = core.getInput("config-path") || ".mergeminder.yml";

    const octokit = github.getOctokit(token);
    await runMergeMinder(
      createGitHubDataSource(octokit as never),
      {
        owner: github.context.repo.owner,
        repo: github.context.repo.repo,
        pullNumber: pullRequest.number,
        configPath,
        failOnFindings,
      },
      runtime,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown MergeMinder execution error.";
    runtime.setFailed(redactSecrets(message));
  }
}

await main();

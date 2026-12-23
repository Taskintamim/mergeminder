import type { GitHubDataSource, PullRequestDetails, PullRequestFile, RepositoryTree } from "./types.js";

interface GitHubOctokit {
  paginate: (
    endpoint: unknown,
    params: { owner: string; repo: string; pull_number: number; per_page: number },
  ) => Promise<PullRequestFile[]>;
  rest: {
    pulls: {
      get: (params: { owner: string; repo: string; pull_number: number }) => Promise<{
        data: { changed_files: number; head: { sha: string }; base: { sha: string } };
      }>;
      listFiles: unknown;
    };
    git: {
      getCommit: (params: { owner: string; repo: string; commit_sha: string }) => Promise<{
        data: { tree: { sha: string } };
      }>;
      getTree: (params: {
        owner: string;
        repo: string;
        tree_sha: string;
        recursive: string;
      }) => Promise<{
        data: {
          truncated?: boolean;
          tree: Array<{ path?: string; type?: string }>;
        };
      }>;
    };
  };
}

export function createGitHubDataSource(octokit: GitHubOctokit): GitHubDataSource {
  return {
    async getPullRequest(owner, repo, pullNumber): Promise<PullRequestDetails> {
      const response = await octokit.rest.pulls.get({
        owner,
        repo,
        pull_number: pullNumber,
      });
      return {
        headSha: response.data.head.sha,
        baseSha: response.data.base.sha,
        changedFiles: response.data.changed_files,
      };
    },

    async listPullRequestFiles(owner, repo, pullNumber): Promise<PullRequestFile[]> {
      const files = await octokit.paginate(octokit.rest.pulls.listFiles, {
        owner,
        repo,
        pull_number: pullNumber,
        per_page: 100,
      });

      return files.map((file) => ({
        filename: file.filename,
        status: file.status,
        previous_filename: file.previous_filename,
        patch: file.patch,
      }));
    },

    async getRepositoryTree(owner, repo, sha): Promise<RepositoryTree> {
      const commit = await octokit.rest.git.getCommit({
        owner,
        repo,
        commit_sha: sha,
      });
      const tree = await octokit.rest.git.getTree({
        owner,
        repo,
        tree_sha: commit.data.tree.sha,
        recursive: "true",
      });

      return {
        truncated: Boolean(tree.data.truncated),
        paths: tree.data.tree
          .filter((entry) => entry.type === "blob" && typeof entry.path === "string")
          .map((entry) => entry.path as string),
      };
    },
  };
}

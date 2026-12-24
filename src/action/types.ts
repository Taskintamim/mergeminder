import type { ChangedFile } from "../types.js";

export interface PullRequestFile {
  filename: string;
  status: string;
  previous_filename?: string;
  patch?: string;
}

export interface PullRequestDetails {
  headSha: string;
  baseSha: string;
  changedFiles: number;
}

export interface RepositoryTree {
  paths: string[];
  truncated: boolean;
}

export interface GitHubDataSource {
  getPullRequest(owner: string, repo: string, pullNumber: number): Promise<PullRequestDetails>;
  listPullRequestFiles(owner: string, repo: string, pullNumber: number): Promise<PullRequestFile[]>;
  getRepositoryTree(owner: string, repo: string, sha: string): Promise<RepositoryTree>;
  getFileContent(owner: string, repo: string, path: string, ref: string): Promise<string | undefined>;
}

export interface CoverageIssue {
  code:
    | "truncated-tree"
    | "missing-patches"
    | "incomplete-file-list"
    | "unsafe-path"
    | "unreadable-example-files"
    | "incomplete-check";
  message: string;
  paths?: string[];
}

export interface CollectionResult {
  files: ChangedFile[];
  repositoryFiles?: string[];
  exampleFileContents: Record<string, string>;
  configText?: string;
  coverageIssues: CoverageIssue[];
}

export interface ActionRuntime {
  info(message: string): void;
  warning(message: string, title?: string): void;
  error?(message: string, title?: string): void;
  setFailed(message: string): void;
  writeSummary(markdown: string): Promise<void>;
}

export interface PullRequestContext {
  owner: string;
  repo: string;
  pullNumber: number;
  configPath?: string;
  failOnFindings?: boolean;
}

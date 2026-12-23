export type FileStatus = "added" | "modified" | "removed" | "renamed";

export type Severity = "error" | "warning" | "info";

export interface ChangedFile {
  path: string;
  previousPath?: string;
  status: FileStatus;
  /** Unified diff for this file, when available. */
  patch?: string;
  /** File contents at the pull request head, when available. */
  content?: string;
  /** File contents at the pull request base, when available. */
  previousContent?: string;
}

export interface AnalysisInput {
  files: ChangedFile[];
  /**
   * Paths present on the pull request head commit.
   * When omitted, checks that need repository-wide lookup use only the changed-file set
   * and skip cases that would otherwise require unsupported assumptions.
   */
  repositoryFiles?: string[];
}

export interface Finding {
  checkId: string;
  severity: Severity;
  message: string;
  evidence: string[];
}

export interface AnalysisResult {
  findings: Finding[];
}

export interface NormalizedChangedFile {
  path: string;
  previousPath?: string;
  status: FileStatus;
  patch?: string;
  content?: string;
  previousContent?: string;
}

export interface AnalysisContext {
  files: NormalizedChangedFile[];
  filesByPath: Map<string, NormalizedChangedFile>;
  changedPaths: Set<string>;
  existingPaths: Set<string>;
  hasRepositoryIndex: boolean;
}

export type Check = (context: AnalysisContext) => Finding[];

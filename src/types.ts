export type FileStatus = "added" | "modified" | "removed" | "renamed";

export type Severity = "error" | "warning" | "info";

export type Confidence = "high" | "medium" | "low";

export type CheckId =
  | "missing-tests"
  | "missing-env-example"
  | "missing-migrations"
  | "lockfile-mismatch"
  | "missing-docs";

export type EnforcementMode = "advisory" | "enforce";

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

export interface CheckConfig {
  enabled: boolean;
  severity?: Severity;
}

export interface PackageRule {
  exclude?: string[];
  checks?: Partial<Record<CheckId, CheckConfig>>;
}

export interface MergeMinderConfig {
  version: 1;
  mode: EnforcementMode;
  checks: Record<CheckId, CheckConfig>;
  tests: {
    patterns: string[];
  };
  env: {
    exampleFiles: string[];
  };
  exclude: string[];
  packages: Record<string, PackageRule>;
}

export interface AnalysisInput {
  files: ChangedFile[];
  /**
   * Paths present on the pull request head commit.
   * When omitted, checks that need repository-wide lookup use only the changed-file set
   * and skip cases that would otherwise require unsupported assumptions.
   */
  repositoryFiles?: string[];
  /**
   * Contents of environment example files already present in the repository.
   * Used to avoid flagging keys that are already documented.
   */
  exampleFileContents?: Record<string, string>;
  config?: MergeMinderConfig;
}

export interface Finding {
  checkId: string;
  severity: Severity;
  message: string;
  evidence: string[];
  title: string;
  remediation: string;
  confidence: Confidence;
}

export interface IncompleteCheck {
  checkId: CheckId | "inventory";
  message: string;
  evidence: string[];
}

export interface AnalysisResult {
  findings: Finding[];
  incomplete: IncompleteCheck[];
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
  exampleFileContents: Record<string, string>;
  config: MergeMinderConfig;
  incomplete: IncompleteCheck[];
}

export type Check = (context: AnalysisContext) => Finding[];

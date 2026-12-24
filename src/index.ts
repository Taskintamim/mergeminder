export { analyze, CHECKS } from "./analyzer.js";
export { DEFAULT_CONFIG, parseConfig, parseConfigText, ConfigError } from "./config.js";
export { RULES } from "./rules.js";
export type {
  AnalysisInput,
  AnalysisResult,
  ChangedFile,
  CheckId,
  Confidence,
  FileStatus,
  Finding,
  IncompleteCheck,
  MergeMinderConfig,
  Severity,
} from "./types.js";

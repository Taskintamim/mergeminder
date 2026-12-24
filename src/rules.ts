import { lockfileMismatchCheck } from "./checks/lockfile-mismatch.js";
import { missingDocsCheck } from "./checks/missing-docs.js";
import { missingEnvExampleCheck } from "./checks/missing-env-example.js";
import { missingMigrationsCheck } from "./checks/missing-migrations.js";
import { missingTestsCheck } from "./checks/missing-tests.js";
import type { Check, CheckId } from "./types.js";

export interface RuleDefinition {
  id: CheckId;
  title: string;
  run: Check;
}

export const RULES: RuleDefinition[] = [
  { id: "missing-tests", title: "Missing tests", run: missingTestsCheck },
  { id: "missing-env-example", title: "Missing environment examples", run: missingEnvExampleCheck },
  { id: "missing-migrations", title: "Missing migrations", run: missingMigrationsCheck },
  { id: "lockfile-mismatch", title: "Lockfile mismatch", run: lockfileMismatchCheck },
  { id: "missing-docs", title: "Missing documentation", run: missingDocsCheck },
];

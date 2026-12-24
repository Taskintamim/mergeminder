import type { CheckId } from "./checks";

export type FileStatus = "added" | "modified" | "removed" | "renamed";
export type CheckState = "pass" | "warn" | "skip";

export interface DemoFile {
  path: string;
  status: FileStatus;
  additions: number;
  deletions: number;
}

export interface DemoFinding {
  checkId: CheckId;
  severity: "error" | "warning";
  message: string;
  evidence: string[];
}

export interface DemoScenario {
  id: string;
  label: string;
  description: string;
  prTitle: string;
  prNumber: number;
  branch: string;
  files: DemoFile[];
  findings: DemoFinding[];
  coverage: "complete" | "incomplete";
  coverageNotes: string[];
  checks: Record<CheckId, CheckState>;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "findings",
    label: "Findings present",
    description: "A sample billing change that is missing supporting files.",
    prTitle: "Add invoice totals to the billing API",
    prNumber: 184,
    branch: "feat/invoice-totals",
    files: [
      { path: "src/billing.ts", status: "modified", additions: 28, deletions: 4 },
      { path: "src/config.ts", status: "modified", additions: 3, deletions: 0 },
      { path: "prisma/schema.prisma", status: "modified", additions: 2, deletions: 0 },
      { path: "package.json", status: "modified", additions: 1, deletions: 0 },
      { path: "openapi.yaml", status: "modified", additions: 12, deletions: 0 },
    ],
    findings: [
      {
        checkId: "missing-tests",
        severity: "warning",
        message: "Changed production file src/billing.ts has no related test file in the repository or pull request.",
        evidence: ["src/billing.ts"],
      },
      {
        checkId: "missing-env-example",
        severity: "error",
        message: "New environment variable BILLING_API_KEY was introduced without updating an environment example file.",
        evidence: ["src/config.ts", ".env.example"],
      },
      {
        checkId: "missing-migrations",
        severity: "error",
        message: "Database schema files changed without a corresponding migration file in this pull request.",
        evidence: ["prisma/schema.prisma"],
      },
      {
        checkId: "lockfile-mismatch",
        severity: "error",
        message: "Dependency changes in package.json were not accompanied by an update to package-lock.json.",
        evidence: ["package.json", "package-lock.json"],
      },
      {
        checkId: "missing-docs",
        severity: "warning",
        message: "Public API or schema files changed without a related README or docs update.",
        evidence: ["openapi.yaml"],
      },
    ],
    coverage: "complete",
    coverageNotes: [],
    checks: {
      "missing-tests": "warn",
      "missing-env-example": "warn",
      "missing-migrations": "warn",
      "lockfile-mismatch": "warn",
      "missing-docs": "warn",
    },
  },
  {
    id: "complete",
    label: "Supporting files included",
    description: "The same feature with tests, examples, migration, lockfile, and docs.",
    prTitle: "Add invoice totals to the billing API",
    prNumber: 185,
    branch: "feat/invoice-totals",
    files: [
      { path: "src/billing.ts", status: "modified", additions: 28, deletions: 4 },
      { path: "src/billing.test.ts", status: "modified", additions: 36, deletions: 2 },
      { path: ".env.example", status: "modified", additions: 1, deletions: 0 },
      { path: "prisma/schema.prisma", status: "modified", additions: 2, deletions: 0 },
      { path: "prisma/migrations/20261224_add_total/migration.sql", status: "added", additions: 4, deletions: 0 },
      { path: "package.json", status: "modified", additions: 1, deletions: 0 },
      { path: "package-lock.json", status: "modified", additions: 18, deletions: 3 },
      { path: "README.md", status: "modified", additions: 6, deletions: 0 },
    ],
    findings: [],
    coverage: "complete",
    coverageNotes: [],
    checks: {
      "missing-tests": "pass",
      "missing-env-example": "pass",
      "missing-migrations": "pass",
      "lockfile-mismatch": "pass",
      "missing-docs": "pass",
    },
  },
  {
    id: "incomplete",
    label: "Incomplete coverage",
    description: "GitHub omitted a patch, so content-based checks cannot be confirmed.",
    prTitle: "Rotate billing credentials",
    prNumber: 186,
    branch: "chore/rotate-billing-key",
    files: [
      { path: "src/config.ts", status: "modified", additions: 0, deletions: 0 },
      { path: "README.md", status: "modified", additions: 2, deletions: 1 },
    ],
    findings: [],
    coverage: "incomplete",
    coverageNotes: [
      "1 changed file had no patch, so content-based checks may be incomplete.",
      "No findings were produced from the available data. Checks are not confirmed as passed.",
    ],
    checks: {
      "missing-tests": "pass",
      "missing-env-example": "skip",
      "missing-migrations": "pass",
      "lockfile-mismatch": "pass",
      "missing-docs": "pass",
    },
  },
];

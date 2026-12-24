export type CheckId =
  | "missing-tests"
  | "missing-env-example"
  | "missing-migrations"
  | "lockfile-mismatch"
  | "missing-docs";

export type FeatureLayout = "split" | "diff" | "pair" | "stack" | "editorial";

export interface CheckInfo {
  id: CheckId;
  title: string;
  summary: string;
  example: string;
  limitation: string;
  finding: string;
  evidence: string[];
  layout: FeatureLayout;
  files: Array<{
    path: string;
    note: string;
    tone: "changed" | "missing" | "present";
  }>;
  snippet: string;
}

export const CHECKS: CheckInfo[] = [
  {
    id: "missing-tests",
    title: "Missing tests",
    summary:
      "Flags changed JavaScript, TypeScript, or Python production files that have no related test file in the repository.",
    example: "src/billing.ts is added, and neither src/billing.test.ts nor tests/test_billing.py exists.",
    limitation: "A related test file can exist without covering the new behavior. MergeMinder does not judge test quality.",
    finding: "Changed production file src/billing.ts has no related test file in the repository or pull request.",
    evidence: ["src/billing.ts"],
    layout: "split",
    files: [
      { path: "src/billing.ts", note: "modified in this sample", tone: "changed" },
      { path: "src/billing.test.ts", note: "not found in inventory", tone: "missing" },
    ],
    snippet: `export function invoiceTotal(lines: Line[]) {
  return lines.reduce((sum, line) => sum + line.amount, 0);
}`,
  },
  {
    id: "missing-env-example",
    title: "Missing environment examples",
    summary:
      "Detects newly introduced environment variable reads and checks whether an example file such as .env.example was updated.",
    example: "A patch adds process.env.BILLING_API_KEY, but .env.example is unchanged.",
    limitation: "Detection depends on recognizable env access patterns and an available patch. Unusual loaders can be missed.",
    finding: "New environment variable BILLING_API_KEY was introduced without updating an environment example file.",
    evidence: ["src/config.ts", ".env.example"],
    layout: "diff",
    files: [
      { path: "src/config.ts", note: "adds BILLING_API_KEY", tone: "changed" },
      { path: ".env.example", note: "not updated", tone: "missing" },
    ],
    snippet: `+ const apiKey = process.env.BILLING_API_KEY;
  .env.example is unchanged`,
  },
  {
    id: "missing-migrations",
    title: "Missing migrations",
    summary:
      "Looks for schema changes, such as prisma/schema.prisma or Django models with a migrations layout, that are not accompanied by a migration file.",
    example: "prisma/schema.prisma adds User.name, and no prisma/migrations/** file is included.",
    limitation: "Projects that apply schema changes without migration files can receive a finding even if that workflow is intentional.",
    finding: "Database schema files changed without a corresponding migration file in this pull request.",
    evidence: ["prisma/schema.prisma"],
    layout: "pair",
    files: [
      { path: "prisma/schema.prisma", note: "schema changed", tone: "changed" },
      { path: "prisma/migrations/**", note: "no migration in this sample", tone: "missing" },
    ],
    snippet: `model Invoice {
  id     String @id
  total  Int
}`,
  },
  {
    id: "lockfile-mismatch",
    title: "Lockfile mismatch",
    summary:
      "When a dependency manifest changes and a matching lockfile exists, MergeMinder checks that the lockfile was updated in the same pull request.",
    example: "package.json adds lodash, but package-lock.json is not part of the change set.",
    limitation: "Repositories without a lockfile are not flagged. Workspace packages may be expected to update a root lockfile.",
    finding: "Dependency changes in package.json were not accompanied by an update to package-lock.json.",
    evidence: ["package.json", "package-lock.json"],
    layout: "stack",
    files: [
      { path: "package.json", note: "dependency added", tone: "changed" },
      { path: "package-lock.json", note: "present, but unchanged", tone: "missing" },
    ],
    snippet: `{
  "dependencies": {
    "lodash": "^4.17.21"
  }
}`,
  },
  {
    id: "missing-docs",
    title: "Missing documentation",
    summary:
      "Flags public contract changes, such as OpenAPI files or public entrypoint export changes, when no README or docs file is updated.",
    example: "openapi.yaml adds GET /invoices, and README.md is unchanged.",
    limitation: "Internal implementation changes are not treated as public API changes. Documentation quality is not reviewed.",
    finding: "Public API or schema files changed without a related README or docs update.",
    evidence: ["openapi.yaml"],
    layout: "editorial",
    files: [
      { path: "openapi.yaml", note: "public contract changed", tone: "changed" },
      { path: "README.md", note: "unchanged in this sample", tone: "missing" },
    ],
    snippet: `paths:
  /invoices:
    get:
      summary: List invoices`,
  },
];

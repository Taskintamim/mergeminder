export const FAQ_ITEMS = [
  {
    question: "Does MergeMinder use AI to review code?",
    answer:
      "No. The current Action runs deterministic checks against changed files, patches, and the reconstructed repository file list. It does not send code to an AI model.",
  },
  {
    question: "Will a finding fail my pull request?",
    answer:
      "Not by default. Findings are written to the job summary and posted as GitHub warning annotations. Optional enforcement can fail the check. A green check does not mean MergeMinder found nothing.",
  },
  {
    question: "What is the difference between severity and a warning?",
    answer:
      "The analyzer labels each finding with a severity of error or warning. GitHub Actions still reports every finding as a warning annotation. Severity is not a workflow failure.",
  },
  {
    question: "Can MergeMinder fix missing files automatically?",
    answer:
      "No. It reports evidence paths so a developer can add the missing tests, example values, migrations, lockfile updates, or documentation.",
  },
  {
    question: "Are false positives possible?",
    answer:
      "Yes. The checks use path and patch heuristics. A related test file may exist under an unexpected name, and a schema workflow may intentionally skip migration files.",
  },
  {
    question: "What permissions does the Action need?",
    answer:
      "contents: read and pull-requests: read. It reads pull request metadata, changed files, and the base repository tree. It does not request write access.",
  },
  {
    question: "Does it work with fork pull requests?",
    answer:
      "The Action reconstructs the file inventory from the base repository tree and the pull request file list, so it does not need to clone a private fork. Live fork compatibility has not been independently verified.",
  },
  {
    question: "What happens if GitHub omits a patch?",
    answer:
      "Content-based checks may be incomplete. MergeMinder reports incomplete coverage instead of claiming that every check passed.",
  },
  {
    question: "Can I configure the checks?",
    answer:
      "Yes. Add .mergeminder.yml on the base branch to enable or disable checks, change severity, set custom test patterns or environment example paths, and exclude files. Invalid configuration fails with a clear error.",
  },
] as const;

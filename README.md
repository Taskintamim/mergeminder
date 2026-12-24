# MergeMinder

**Don't miss what your PR needs.**

MergeMinder is a deterministic GitHub Action that inspects a pull request for supporting files that often belong with a code change: tests, environment examples, migrations, lockfiles, and documentation. Each finding cites evidence paths. Analysis is read-only and does not rewrite code.

The current Action runs five path- and patch-based checks. It does not send repository contents to an AI model.

Advisory mode is the default: findings are warnings, and the workflow can still succeed. Optional enforcement is available through configuration.

## Problem and solution

Pull requests often change production code, schema, dependencies, or public contracts without the files that make that change usable later. A reviewer then has to notice the gap by hand: a new module with no test file, a new environment variable with no example entry, a schema edit with no migration, a dependency bump with no lockfile update, or a public API change with no documentation update.

MergeMinder automates that completeness pass. On `pull_request` events it reads the changed files and the base repository tree, runs the five checks, and reports what it found. Findings appear as GitHub warning annotations and in the job summary. The workflow can still succeed when findings exist.

Use MergeMinder as a review aid. A related test file, example entry, migration, lockfile, or docs update can still be incomplete or low quality. The checks look for supporting files; they do not judge whether those files are sufficient.

## Deterministic checks

Every finding includes a check ID, analyzer severity, confidence, explanation, evidence paths, and a suggested action. Analyzer severity is `error`, `warning`, or `info`. In the default advisory mode, GitHub Actions posts every finding as a **warning** annotation. Confidence describes how strongly the available paths and patches support the finding. It is not a guarantee, and a matching test filename does not prove behavioral coverage.

### `missing-tests`

Flags changed JavaScript, TypeScript, or Python production files that have no related test file in the reconstructed repository inventory or the pull request.

Production files are `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs`, `.cjs`, `.mts`, `.cts`, and `.py`, excluding tests, type declaration files, `__init__.py`, ignored directories, and common config files such as `package.json` or `vite.config.ts`.

Related tests are matched by conventional names in the same package, for example:

- `src/billing.ts` → `src/billing.test.ts`, `src/billing.spec.ts`, `src/__tests__/billing.ts`
- `app/users.py` → `tests/test_users.py`, `app/users_test.py`

A new file with no related test is labeled `error`. A modified file with no related test is labeled `warning`. If the repository inventory is unavailable, modified files are skipped because absence cannot be confirmed.

**Example.** Adding `src/billing.ts` when the repository has `package.json`, `src/index.ts`, `src/index.test.ts`, and `README.md` produces:

```text
Changed production file src/billing.ts has no related test file in the repository or pull request.
Evidence: src/billing.ts
```

If `src/billing.test.ts` already exists, or a renamed source file keeps a matching renamed test, this check reports nothing.

### `missing-env-example`

Detects newly introduced environment variable reads and checks whether an example file was updated in the same pull request.

Recognized reads include `process.env.KEY`, `process.env['KEY']`, `import.meta.env.KEY`, `os.environ.get('KEY')`, `os.environ['KEY']`, and `os.getenv('KEY')`. Example files include `.env.example`, `.env.sample`, `.env.template`, `.env.defaults`, `example.env`, and `env.example`.

This check needs a patch or file contents. If GitHub omits the patch, the file is skipped and coverage is reported as incomplete.

**Example.** A patch that adds `process.env.BILLING_API_KEY` in `src/config.ts` while `.env.example` is unchanged produces:

```text
New environment variable BILLING_API_KEY was introduced without updating an environment example file.
Evidence: src/config.ts, .env.example
```

The same check also covers Python reads such as `os.getenv("DATABASE_URL")`. If the example file is updated and lists the new key, the check reports nothing.

### `missing-migrations`

Looks for schema changes that are not accompanied by a migration file in the same pull request and package.

Schema files are:

- `schema.prisma`
- `models.py` or `models/*.py` when a Django `migrations/` layout or Alembic layout (`alembic.ini` or `alembic/`) is present

Recognized migration paths include `prisma/migrations/`, `alembic/versions/`, `db/migrate/`, and `migrations/` files ending in `.py`, `.sql`, `.js`, or `.ts`.

**Example.** Editing `prisma/schema.prisma` to add `User.name` without a file under `prisma/migrations/` produces:

```text
Database schema files changed without a corresponding migration file in this pull request.
Evidence: prisma/schema.prisma
```

A Django `users/models.py` change is flagged the same way when `users/migrations/` already exists. A `models.py` file with no migrations or Alembic layout is left alone.

### `lockfile-mismatch`

When a dependency manifest changes and a matching lockfile already exists, MergeMinder checks that the lockfile was updated in the same pull request.

Manifests: `package.json`, `pyproject.toml`, `requirements.txt`, `requirements.in`, and `Pipfile`.

Lockfiles: `package-lock.json`, `npm-shrinkwrap.json`, `yarn.lock`, `pnpm-lock.yaml`, `bun.lockb`, `bun.lock`, `poetry.lock`, `Pipfile.lock`, `uv.lock`, `pdm.lock`, and `requirements.lock`. A workspace root lockfile counts for a nested package.

Script-only `package.json` edits are ignored. Repositories with no matching lockfile are not asked to add one.

**Example.** Adding `lodash` to `package.json` while `package-lock.json` stays unchanged produces:

```text
Dependency changes in package.json were not accompanied by an update to package-lock.json.
Evidence: package.json, package-lock.json
```

In a pnpm workspace, changing `packages/web/package.json` without updating the root `pnpm-lock.yaml` is also reported.

### `missing-docs`

Flags public contract changes when no README or docs file is updated in the same package, or at the repository root.

Contract files include OpenAPI and Swagger documents, GraphQL schemas, `.proto` files, and `*.schema.json`. Public entrypoints are `index.js` / `index.ts` (and related JS/TS extensions) and `__init__.py`, but only when the patch changes an export, import, or `__all__`.

Documentation files are names starting with `readme`, plus `.md`, `.mdx`, `.rst`, and `.txt` files under `docs/` or `documentation/`.

**Example.** Adding `GET /invoices` to `openapi.yaml` without updating `README.md` or `docs/` produces:

```text
Public API or schema files changed without a related README or docs update.
Evidence: openapi.yaml
```

A public export added to `src/index.ts` is flagged the same way. Internal files that are not contracts or public entrypoints are ignored. Documentation quality is not reviewed.

## How MergeMinder works

The published Action is a bundled Node.js 24 JavaScript Action (`dist/index.js`). A consuming workflow does not need to check out the repository, install dependencies, or build MergeMinder.

```mermaid
flowchart TD
  PR["pull_request opened, synchronize, or reopened"] --> API["Read PR metadata, changed files, and the base tree"]
  API --> Collect["Map files and reconstruct the head inventory"]
  Collect --> Coverage{"Coverage complete?"}
  Coverage -->|No| WarnCoverage["Warn about incomplete coverage"]
  Coverage -->|Yes| Analyze["Run the five deterministic checks"]
  WarnCoverage --> Analyze
  Analyze --> Report["Post warning annotations and write the job summary"]
```

1. The workflow starts on `pull_request` events of type `opened`, `synchronize`, or `reopened`.
2. The Action requires a GitHub token and a pull request payload. It reads pull request metadata, paginates the changed-file list, and loads the **base** commit tree.
3. The head inventory is reconstructed from that base tree plus the pull request file list: added and renamed paths are applied, removed paths are dropped. The Action does not clone a fork head to build this inventory.
4. If GitHub returns fewer files than the pull request reports, omits a patch, or truncates the tree, MergeMinder records a coverage warning. A truncated tree skips repository-wide lookup so the Action does not claim complete coverage from a partial file list.
5. `analyze()` runs the five checks against the changed files, available patches, and inventory.
6. Coverage issues and findings are posted as warning annotations. The Markdown job summary lists coverage, then a findings table. Summary text is escaped, and the summary is truncated if it would exceed GitHub's 1 MiB limit.
7. The Action calls `setFailed` only when analysis cannot complete, for example a missing token, a non-`pull_request` event, or a GitHub API error.

The analyzer is also exported as a library from `src/index.ts` for local use. The GitHub Action is the supported integration path.

## Installation

Pin the published Action by commit SHA:

```text
Taskintamim/mergeminder@a35f6a291f282a6e0a11a4e530e8a6fbc34f1dac
```

The verified published SHA is `a35f6a291f282a6e0a11a4e530e8a6fbc34f1dac`.

In the repository that should run the checks, add `.github/workflows/mergeminder.yml`:

```yaml
name: MergeMinder

on:
  pull_request:
    types: [opened, synchronize, reopened]

permissions:
  contents: read
  pull-requests: read

jobs:
  completeness:
    runs-on: ubuntu-latest
    steps:
      - name: Run MergeMinder
        uses: Taskintamim/mergeminder@a35f6a291f282a6e0a11a4e530e8a6fbc34f1dac
        with:
          github-token: ${{ github.token }}
```

Then open or update a pull request. Findings appear in the Checks annotations and in the job summary.

The `github-token` input is optional and defaults to `${{ github.token }}`. The token must be able to read pull request files and repository contents.

This repository's own workflow uses the same SHA, the same read-only permissions, and no checkout or install step.

The published pin above is the currently documented release commit. Later unreleased work on `main` is not that pin. After a new release, consumers should update the SHA.

### Configuration

If `.mergeminder.yml` is present on the **base** branch, MergeMinder loads it. Missing configuration keeps the current defaults. See [docs/configuration.md](docs/configuration.md).

```yaml
version: 1
mode: advisory
checks:
  missing-docs: false
exclude:
  - legacy/**
```

### Local CLI

```bash
npm ci
npm run build
node dist/src/cli.js check --base origin/main --format text
node dist/src/cli.js check --format json
node dist/src/cli.js check --format sarif
```

`npx mergeminder check` is the intended CLI entry after the package is published to npm. npm publication has not been verified.

### Runners

The Action uses `node24`. GitHub-hosted runners that support `runs.using: node24` can run it without a separate Node setup. Self-hosted runners must use a runner version that supports Node.js 24 Actions.

## GitHub permissions and security

MergeMinder needs:

| Permission | Access | Why |
| --- | --- | --- |
| `contents` | `read` | Read the base repository tree used to reconstruct the file inventory |
| `pull-requests` | `read` | Read pull request metadata and the changed-file list, including patches when GitHub provides them |

The Action does not request write access. It does not comment on the pull request, push commits, or change repository settings.

Security properties of the current implementation:

- Analysis is read-only. MergeMinder reports evidence paths; it does not generate tests, migrations, lockfiles, or documentation.
- The Action uses GitHub API metadata, patches, and file paths. It does not call an external AI API.
- The published Action is a bundled file. Pull request analysis does not run `npm install` or a project build.
- Job summary output escapes Markdown, HTML, and link payloads from finding text and file paths.
- The default workflow uses `pull_request`, not `pull_request_target`.

Treat the GitHub token as a secret with the minimum permissions above. Do not grant write scopes for this Action.

### Warning-only behavior

Findings do **not** fail the pull request.

| Layer | Behavior |
| --- | --- |
| Analyzer | Each finding has severity `error` or `warning` |
| GitHub Actions annotation | Every finding and every coverage issue is posted as a **warning** |
| Workflow result | Success is still possible when findings exist |
| Action failure | When MergeMinder cannot complete analysis, configuration is invalid, or enforcement is enabled and findings exist |

A green check means the Action finished. It does not mean MergeMinder found nothing. Read the annotations and the job summary. If coverage was incomplete, the summary states that checks are not confirmed as passed.

## Example findings and report

The following summary is the Markdown produced by the Action after a complete run with one finding. Paths and messages match the analyzer output for a new `src/billing.ts` file with no related test. The Action escapes Markdown special characters in table cells.

```markdown
## MergeMinder

Don't miss what your PR needs.

Coverage: complete for the retrieved pull request files and reconstructed inventory.

### Findings (1)

| Check | Severity | Explanation | Evidence |
| --- | --- | --- | --- |
| missing\-tests | error | Changed production file src/billing\.ts has no related test file in the repository or pull request\. | src/billing\.ts |
```

GitHub still shows that finding as a warning annotation titled `missing-tests`. The annotation text includes the explanation and evidence paths.

When GitHub omits a patch, the summary reports incomplete coverage instead of a clean pass:

```markdown
## MergeMinder

Don't miss what your PR needs.

### Coverage

Analysis coverage was incomplete. Checks are not confirmed as passed.

- 1 changed file\(s\) had no patch, so content\-based checks may be incomplete\.
  - Files: src/config\.ts

No findings were produced from the available data.
```

A complete run with no findings writes `No completeness findings.`

## Known limitations and false-positive risks

MergeMinder uses path and patch heuristics. Review every finding against the pull request.

**False positives and noisy findings**

- A related test may exist under an unexpected name or in a location the matcher does not associate with the production file.
- A matching test file can exist without covering the new behavior. MergeMinder does not measure coverage or test quality.
- A project may apply schema changes without migration files as an intentional workflow.
- A dependency change may be expected to update a lockfile in a later commit, or a workspace may use a lockfile layout the ancestor search does not find.
- A public contract change may be documented outside README files and `docs/` / `documentation/`.
- Environment detection depends on the recognized access patterns above. Unusual loaders can be missed, and a newly added key that is intentionally undocumented will still be reported.

**Incomplete coverage**

- GitHub may omit patches for large or binary files. Content-based checks (`missing-env-example`, some `lockfile-mismatch` and `missing-docs` cases) can then be incomplete.
- The pull request file list is treated as incomplete when GitHub returns fewer files than the pull request reports, or when 3000 files are listed.
- A truncated base tree skips repository-wide lookup. Checks that need the full inventory, such as confirming that a modified file has no related test, may then skip cases they cannot confirm.
- When coverage is incomplete, MergeMinder does not claim that every check passed.

**Scope limits**

- `missing-tests` applies to JavaScript, TypeScript, and Python production files only.
- The GitHub Action currently analyzes patches returned by the pull request files API. It does not download full file contents for every changed path.
- MergeMinder does not auto-fix findings and does not replace code review, CI tests, or security scanning.
- Inventory reconstruction from the base tree is covered by unit tests, including a mocked fork-style pull request. Live fork pull request compatibility has not been independently verified.

## Local development and testing

Requirements: Node.js 20 or later, and npm.

```bash
git clone https://github.com/Taskintamim/mergeminder.git
cd mergeminder
npm install
npm test
```

`npm test` compiles TypeScript and runs the Node.js test runner against `dist/test/*.test.js`. The suite covers the analyzer fixtures, path helpers, Action collection, summary escaping, and packaging checks.

Useful scripts:

| Command | Purpose |
| --- | --- |
| `npm test` | Compile and run unit tests |
| `npm run typecheck` | Typecheck without emitting files |
| `npm run build` | Compile TypeScript and bundle the Action to `dist/index.js` |
| `npm run bundle` | Rebuild only the bundled Action entry |
| `npm run check` | Typecheck, test, and build |

After changing Action or analyzer source, run `npm run build` so `dist/index.js` stays in sync with `src/`. The committed Action entry is `dist/index.js`; other `dist/` output is ignored except that bundle.

Analyzer fixtures live in `test/fixtures/`. Each fixture is an `AnalysisInput` with changed files and, when needed, a repository file list.

## Website development and preview

The repository includes a static website in `website/`. It documents the Action and includes an interactive sample report. The sample data is illustrative and is not a live GitHub repository.

```bash
cd website
npm install
npm run dev
```

Vite prints the local development URL.

Production build and local preview:

```bash
cd website
npm run build
npm run preview
```

Other website scripts: `npm run lint` runs Oxlint. The website is a separate npm package from the Action. Installing or building the website is not required to run MergeMinder in GitHub Actions.

## Project structure

```text
.
├── action.yml                 # GitHub Action metadata; runs dist/index.js on Node 24
├── dist/index.js              # Bundled Action entry
├── src/
│   ├── analyzer.ts            # Runs the five checks and sorts findings
│   ├── checks/                # One module per deterministic check
│   ├── context.ts             # Normalizes paths and builds the analysis context
│   ├── diff.ts                # Patch, env, manifest, and export helpers
│   ├── paths.ts               # Path classification and package-root lookup
│   ├── related-tests.ts       # Related test file matching
│   ├── types.ts               # Analyzer input and finding types
│   ├── index.ts               # Public analyzer exports
│   └── action/                # GitHub collection, coverage, summary, and runtime
├── test/                      # Unit tests and analyzer fixtures
├── .github/workflows/
│   └── mergeminder.yml        # This repository's pull request workflow
├── website/                   # Documentation and sample-report website
├── docs/                      # Configuration and release notes
├── CONTRIBUTING.md
├── CHANGELOG.md
└── SECURITY.md
```

## License

No `LICENSE` file is present. `package.json` currently marks the package as `UNLICENSED`. Choosing and publishing a license is an outstanding owner decision.

## Contributing

Contributions should keep the Action deterministic, read-only, and warning-only.

1. Open an issue or pull request that describes the check, bug, or documentation change.
2. Keep analyzer behavior covered by fixtures and tests in `test/`.
3. If you change `src/` in a way that affects the Action, run `npm test` and `npm run build`, and include the updated `dist/index.js`.
4. Preserve the published security model: read-only permissions, no install or build during pull request analysis, and warning annotations for findings.
5. Document only behavior that the code and tests actually implement. Do not describe live fork pull request results as verified unless that verification has been done.
6. Website changes belong in `website/` and should keep sample data labeled as illustrative.

Please keep pull requests focused. A check change should include the fixture that demonstrates the new finding or the case that should stay silent.

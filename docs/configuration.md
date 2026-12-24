# Configuration reference

MergeMinder reads `.mergeminder.yml` from the **base** branch of the pull request. Fork pull requests cannot change the configuration used for analysis. If the file is absent, the defaults below apply.

Invalid configuration fails the Action with a clear error. Unknown keys are rejected.

## Defaults

```yaml
version: 1
mode: advisory
checks:
  missing-tests:
    enabled: true
  missing-env-example:
    enabled: true
  missing-migrations:
    enabled: true
  lockfile-mismatch:
    enabled: true
  missing-docs:
    enabled: true
tests:
  patterns: []
env:
  exampleFiles: []
exclude: []
packages: {}
```

## Options

| Key | Purpose |
| --- | --- |
| `version` | Must be `1` when present. |
| `mode` | `advisory` (default) or `enforce`. Advisory mode never fails the workflow because of findings. |
| `checks.<id>.enabled` | Enable or disable one check. A boolean shorthand is also accepted. |
| `checks.<id>.severity` | Override analyzer severity: `error`, `warning`, or `info`. |
| `tests.patterns` | Extra test-file globs, such as `qa/*_check.ts`. |
| `env.exampleFiles` | Extra environment example paths, such as `config/env.sample.yml`. |
| `exclude` | File or directory globs skipped by every check. |
| `packages.<path>.exclude` | Package-specific exclusions. |
| `packages.<path>.checks` | Package-specific check enablement and severity. |

## Example

```yaml
version: 1
mode: advisory
checks:
  missing-tests:
    enabled: true
    severity: warning
  missing-docs: false
tests:
  patterns:
    - qa/*_check.ts
env:
  exampleFiles:
    - config/env.sample.yml
exclude:
  - legacy/**
packages:
  packages/web:
    checks:
      missing-migrations: false
```

## Enforcement

Keep `mode: advisory` unless the repository intentionally wants findings to fail the check. You can also set the Action input `fail-on-findings: true`. Existing installations that do not set this input keep the previous warning-only behavior.

## Action inputs

| Input | Default | Purpose |
| --- | --- | --- |
| `github-token` | `${{ github.token }}` | Read pull request files, the base tree, example files, and configuration. |
| `config-path` | `.mergeminder.yml` | Configuration path on the base branch. |
| `fail-on-findings` | `false` | Fail the Action when any finding is reported. |

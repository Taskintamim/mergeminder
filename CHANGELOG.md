# Changelog

## Unreleased

- Added `.mergeminder.yml` configuration with advisory mode as the default.
- Added optional enforcement through `mode: enforce` or `fail-on-findings`.
- Findings now include a suggested action and an evidence-based confidence level.
- Environment example contents are read from the repository so already documented keys are not flagged.
- Missing manifest patches now produce incomplete analysis instead of a lockfile finding.
- Added path validation, GitHub error classification, and token redaction.
- Added a local CLI (`mergeminder check`) with JSON and SARIF output.
- Added CI for typechecking, tests, Action bundling, dependency audit, and website build.

## 0.1.0

- Initial deterministic checks for missing tests, environment examples, migrations, lockfiles, and documentation.

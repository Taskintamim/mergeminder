# Security

MergeMinder is a read-only GitHub Action. It needs `contents: read` and `pull-requests: read`.

## Reporting

Report suspected vulnerabilities through a private GitHub security advisory on [Taskintamim/mergeminder](https://github.com/Taskintamim/mergeminder/security/advisories/new) if that feature is enabled, or by opening a GitHub issue that does not include secrets, tokens, or private repository data.

## Handling

- The Action reads pull request metadata, patches, the base tree, configuration, and environment example files.
- It does not request write permissions.
- Job summaries escape Markdown and HTML from finding text and paths.
- Tokens are redacted from Action logs and failure messages.
- Configuration is read from the base branch so a fork pull request cannot disable checks for its own analysis.

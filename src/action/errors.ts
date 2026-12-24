const TOKEN_PATTERNS = [
  /gh[pousr]_[A-Za-z0-9_]+/g,
  /github_pat_[A-Za-z0-9_]+/g,
  /Bearer\s+[A-Za-z0-9._\-]+/gi,
];

export function redactSecrets(message: string): string {
  return TOKEN_PATTERNS.reduce((current, pattern) => current.replace(pattern, "[redacted]"), message);
}

interface HttpError {
  status?: number;
  message?: string;
}

function asHttpError(error: unknown): HttpError {
  if (error && typeof error === "object") {
    return error as HttpError;
  }
  return {};
}

export function classifyGitHubError(error: unknown): string {
  const httpError = asHttpError(error);
  const status = httpError.status;
  const raw =
    error instanceof Error
      ? error.message
      : typeof httpError.message === "string"
        ? httpError.message
        : "Unknown GitHub API error.";
  const message = redactSecrets(raw);

  if (status === 401) {
    return "GitHub rejected the token. Provide a valid github-token with contents:read and pull-requests:read.";
  }
  if (status === 403 && /rate limit/i.test(message)) {
    return "GitHub API rate limit exceeded. Retry the workflow after the limit resets.";
  }
  if (status === 403) {
    return "GitHub denied access. Confirm the token has contents:read and pull-requests:read, including for fork pull requests.";
  }
  if (status === 404) {
    return "GitHub could not find the pull request or repository. Confirm the Action is running on a pull_request event with read access.";
  }
  if (status === 429) {
    return "GitHub API rate limit exceeded. Retry the workflow after the limit resets.";
  }
  if (status && status >= 500) {
    return `GitHub API returned ${status}. Retry the workflow; analysis did not complete.`;
  }

  return `MergeMinder could not complete GitHub API collection: ${message}`;
}

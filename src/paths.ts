const CONFIG_FILE =
  /(^|\/)(vite|vitest|jest|eslint|prettier|webpack|rollup|babel|tailwind|postcss|next|nuxt|svelte|astro|playwright|cypress)\.config\.[cm]?[jt]sx?$/i;

const JS_TS_EXT = /\.(?:[cm]?[jt]sx?)$/i;
const TEST_JS_TS = /\.(?:test|spec)\.[cm]?[jt]sx?$/i;

export function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+/g, "/");
}

export function dirname(filePath: string): string {
  const normalized = normalizePath(filePath);
  const index = normalized.lastIndexOf("/");
  return index === -1 ? "" : normalized.slice(0, index);
}

export function basename(filePath: string): string {
  const normalized = normalizePath(filePath);
  const index = normalized.lastIndexOf("/");
  return index === -1 ? normalized : normalized.slice(index + 1);
}

export function extname(filePath: string): string {
  const name = basename(filePath);
  const index = name.lastIndexOf(".");
  return index <= 0 ? "" : name.slice(index);
}

export function stem(filePath: string): string {
  const name = basename(filePath);
  const extension = extname(filePath);
  return extension ? name.slice(0, -extension.length) : name;
}

export function joinPath(...parts: string[]): string {
  return normalizePath(parts.filter((part) => part.length > 0).join("/"));
}

export function isIgnoredPath(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  return /(^|\/)(node_modules|dist|build|coverage|vendor|\.git|__pycache__|\.venv|venv)\//.test(
    `${normalized}/`,
  );
}

export function isUnsafePath(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  return (
    normalized.length === 0 ||
    normalized.includes("\0") ||
    normalized.startsWith("/") ||
    normalized.split("/").includes("..")
  );
}

export function isGeneratedOrAuxiliarySource(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  const name = basename(normalized).toLowerCase();
  return (
    /\.(?:stories|story)\.[cm]?[jt]sx?$/.test(name) ||
    /\.generated\./.test(name) ||
    /\.gen\.[cm]?[jt]sx?$/.test(name) ||
    /\.min\.[cm]?js$/.test(name) ||
    /(^|\/)(__generated__|generated|__mocks__|fixtures?)\//.test(normalized)
  );
}

export function isJsTsFile(filePath: string): boolean {
  return JS_TS_EXT.test(filePath) && !filePath.endsWith(".d.ts");
}

export function isPythonFile(filePath: string): boolean {
  return filePath.endsWith(".py");
}

export function isTestFile(filePath: string, extraPatterns: string[] = []): boolean {
  const normalized = normalizePath(filePath);
  const name = basename(normalized);

  if (TEST_JS_TS.test(name)) {
    return true;
  }
  if (/(^|\/)(__tests__|tests?)\//.test(normalized) && (isJsTsFile(normalized) || isPythonFile(normalized))) {
    return true;
  }
  if (isPythonFile(normalized) && (/^test_.*\.py$/.test(name) || /_test\.py$/.test(name) || name === "conftest.py")) {
    return true;
  }
  return extraPatterns.some((pattern) => {
    const escaped = pattern.replace(/[|\\{}()[\]^$+?.]/g, "\\$&").replace(/\*\*/g, ":::").replace(/\*/g, "[^/]*").replace(/:::/g, ".*");
    return new RegExp(`^${escaped}$`).test(normalized);
  });
}

export function isConfigFile(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  const name = basename(normalized);
  return (
    CONFIG_FILE.test(normalized) ||
    /^(tsconfig|jsconfig)(\..+)?\.json$/.test(name) ||
    name === "package.json" ||
    name === "pyproject.toml" ||
    name === "setup.py" ||
    name === "setup.cfg" ||
    name === "manage.py"
  );
}

export function isProductionSource(filePath: string, extraTestPatterns: string[] = []): boolean {
  const normalized = normalizePath(filePath);
  if (
    isIgnoredPath(normalized) ||
    isGeneratedOrAuxiliarySource(normalized) ||
    isTestFile(normalized, extraTestPatterns) ||
    isConfigFile(normalized)
  ) {
    return false;
  }
  if (normalized.endsWith(".d.ts") || basename(normalized) === "__init__.py") {
    return false;
  }
  return isJsTsFile(normalized) || isPythonFile(normalized);
}

export function isEnvExampleFile(filePath: string, extraNames: string[] = []): boolean {
  const normalized = normalizePath(filePath);
  const name = basename(normalized).toLowerCase();
  if (
    name === ".env.example" ||
    name === ".env.sample" ||
    name === ".env.template" ||
    name === ".env.defaults" ||
    name === "example.env" ||
    name === "env.example"
  ) {
    return true;
  }
  return extraNames.some((candidate) => normalizePath(candidate).toLowerCase() === normalized.toLowerCase());
}

export function isDocsFile(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  const name = basename(normalized).toLowerCase();
  if (name.startsWith("readme")) {
    return true;
  }
  return /(^|\/)(docs|documentation)\//.test(normalized) && /\.(md|mdx|rst|txt)$/i.test(name);
}

export function isLockfile(filePath: string): boolean {
  const name = basename(filePath);
  return (
    name === "package-lock.json" ||
    name === "npm-shrinkwrap.json" ||
    name === "yarn.lock" ||
    name === "pnpm-lock.yaml" ||
    name === "bun.lockb" ||
    name === "bun.lock" ||
    name === "poetry.lock" ||
    name === "Pipfile.lock" ||
    name === "uv.lock" ||
    name === "pdm.lock" ||
    name === "requirements.lock"
  );
}

export function isJsManifest(filePath: string): boolean {
  return basename(filePath) === "package.json";
}

export function isPythonManifest(filePath: string): boolean {
  const name = basename(filePath);
  return (
    name === "pyproject.toml" ||
    name === "requirements.txt" ||
    name === "requirements.in" ||
    name === "Pipfile"
  );
}

export function isManifest(filePath: string): boolean {
  return isJsManifest(filePath) || isPythonManifest(filePath);
}

export function isPrismaSchema(filePath: string): boolean {
  return basename(filePath) === "schema.prisma";
}

export function isMigrationFile(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  if (/(^|\/)prisma\/migrations\//.test(normalized)) {
    return true;
  }
  if (/(^|\/)alembic\/versions\//.test(normalized)) {
    return true;
  }
  if (/(^|\/)db\/migrate\//.test(normalized)) {
    return true;
  }
  if (/(^|\/)migrations\//.test(normalized) && /\.(py|sql|js|ts)$/.test(normalized)) {
    return !basename(normalized).startsWith("__");
  }
  return false;
}

export function isContractFile(filePath: string): boolean {
  const name = basename(filePath).toLowerCase();
  return (
    name === "openapi.json" ||
    name === "openapi.yaml" ||
    name === "openapi.yml" ||
    name === "swagger.json" ||
    name === "swagger.yaml" ||
    name === "swagger.yml" ||
    name.endsWith(".openapi.json") ||
    name.endsWith(".openapi.yaml") ||
    name.endsWith(".openapi.yml") ||
    name === "schema.graphql" ||
    name.endsWith(".graphql") ||
    name.endsWith(".gql") ||
    name.endsWith(".proto") ||
    name.endsWith(".schema.json")
  );
}

export function isPublicEntrypoint(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  const name = basename(normalized);
  if (name === "__init__.py") {
    return true;
  }
  return /^(index)\.[cm]?[jt]sx?$/.test(name) && !normalized.includes("/node_modules/");
}

export function ancestorDirs(filePath: string): string[] {
  const dirs: string[] = [];
  let current = dirname(filePath);
  while (true) {
    dirs.push(current);
    if (!current) {
      break;
    }
    current = dirname(current);
  }
  return dirs;
}

export function findPackageRoot(filePath: string, existingPaths: Set<string>): string {
  const markers = ["package.json", "pyproject.toml", "setup.py", "setup.cfg", "Pipfile", "requirements.txt"];
  for (const dir of ancestorDirs(filePath)) {
    for (const marker of markers) {
      const candidate = joinPath(dir, marker);
      if (existingPaths.has(candidate)) {
        return dir;
      }
    }
  }

  const normalized = normalizePath(filePath);
  const [first, second] = normalized.split("/");
  if (first && second && ["packages", "apps", "libs", "services"].includes(first)) {
    return `${first}/${second}`;
  }
  return "";
}

export function pathInRoot(filePath: string, root: string): boolean {
  if (!root) {
    return true;
  }
  return filePath === root || filePath.startsWith(`${root}/`);
}

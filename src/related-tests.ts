import {
  dirname,
  extname,
  findPackageRoot,
  isJsTsFile,
  isPythonFile,
  isTestFile,
  joinPath,
  pathInRoot,
  stem,
} from "./paths.js";

function jsTsTestCandidates(filePath: string, packageRoot: string): string[] {
  const dir = dirname(filePath);
  const name = stem(filePath);
  const extension = extname(filePath);
  const extensions = [extension, ".ts", ".tsx", ".js", ".jsx", ".mts", ".cts"];
  const uniqueExtensions = [...new Set(extensions.filter(Boolean))];
  const candidates: string[] = [];

  for (const ext of uniqueExtensions) {
    candidates.push(joinPath(dir, `${name}.test${ext}`));
    candidates.push(joinPath(dir, `${name}.spec${ext}`));
    candidates.push(joinPath(dir, "__tests__", `${name}${ext}`));
    candidates.push(joinPath(dir, "__tests__", `${name}.test${ext}`));
    candidates.push(joinPath(packageRoot, "tests", `${name}.test${ext}`));
    candidates.push(joinPath(packageRoot, "test", `${name}.test${ext}`));
    candidates.push(joinPath(packageRoot, "src", "__tests__", `${name}.test${ext}`));
  }

  return candidates;
}

function pythonTestCandidates(filePath: string, packageRoot: string): string[] {
  const dir = dirname(filePath);
  const name = stem(filePath);
  return [
    joinPath(dir, `test_${name}.py`),
    joinPath(dir, `${name}_test.py`),
    joinPath(packageRoot, "tests", `test_${name}.py`),
    joinPath(packageRoot, "tests", `${name}_test.py`),
    joinPath(packageRoot, "test", `test_${name}.py`),
    joinPath(packageRoot, "test", `${name}_test.py`),
    joinPath(packageRoot, `test_${name}.py`),
  ];
}

function looselyRelatedTest(
  productionPath: string,
  testPath: string,
  packageRoot: string,
  extraPatterns: string[] = [],
): boolean {
  if (!pathInRoot(testPath, packageRoot) || !isTestFile(testPath, extraPatterns)) {
    return false;
  }

  const productionStem = stem(productionPath);
  const testStem = stem(testPath)
    .replace(/\.test$/, "")
    .replace(/\.spec$/, "")
    .replace(/^test_/, "")
    .replace(/_test$/, "");

  if (testStem === productionStem) {
    return true;
  }

  return extraPatterns.length > 0 && testPath.includes(productionStem);
}

export function indexTestPaths(existingPaths: Iterable<string>, extraPatterns: string[] = []): string[] {
  const tests: string[] = [];
  for (const path of existingPaths) {
    if (isTestFile(path, extraPatterns)) {
      tests.push(path);
    }
  }
  return tests;
}

export function findRelatedTests(
  productionPath: string,
  existingPaths: Set<string>,
  extraPatterns: string[] = [],
  indexedTests?: string[],
): string[] {
  const packageRoot = findPackageRoot(productionPath, existingPaths);
  const candidates = isPythonFile(productionPath)
    ? pythonTestCandidates(productionPath, packageRoot)
    : isJsTsFile(productionPath)
      ? jsTsTestCandidates(productionPath, packageRoot)
      : [];

  const matches = new Set<string>();
  for (const candidate of candidates) {
    if (existingPaths.has(candidate)) {
      matches.add(candidate);
    }
  }

  const scan = indexedTests ?? existingPaths;
  for (const existing of scan) {
    if (looselyRelatedTest(productionPath, existing, packageRoot, extraPatterns)) {
      matches.add(existing);
    }
  }

  return [...matches].sort();
}

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AnalysisInput, Finding } from "../src/types.js";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "test", "fixtures");

export function loadFixture(name: string): AnalysisInput {
  return JSON.parse(readFileSync(join(fixturesDir, name), "utf8")) as AnalysisInput;
}

export function findingsByCheck(findings: Finding[], checkId: string): Finding[] {
  return findings.filter((finding) => finding.checkId === checkId);
}

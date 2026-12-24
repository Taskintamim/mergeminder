export const REPO_URL = "https://github.com/Taskintamim/mergeminder";
export const ISSUES_URL = "https://github.com/Taskintamim/mergeminder/issues";
export const CONFIG_DOCS_URL = "https://github.com/Taskintamim/mergeminder/blob/main/docs/configuration.md";
export const ACTION_REF = "Taskintamim/mergeminder@a35f6a291f282a6e0a11a4e530e8a6fbc34f1dac";

export const INSTALL_YAML = `name: MergeMinder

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
        uses: ${ACTION_REF}
        with:
          github-token: \${{ github.token }}
`;

export const CONFIG_YAML = `version: 1
mode: advisory
checks:
  missing-tests:
    enabled: true
  missing-docs: false
exclude:
  - legacy/**
`;

export const NAV_ITEMS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#installation", label: "Installation" },
  { href: "#configuration", label: "Configuration" },
  { href: "#documentation", label: "Documentation" },
] as const;

# Release instructions

These steps are for the repository owner. This document does not publish a release.

1. Confirm `npm run check` passes on `main`.
2. Confirm `dist/index.js` is committed and matches the current source.
3. Choose a version and update `CHANGELOG.md`.
4. Create a git tag for that version.
5. Publish a GitHub Release for the tag.
6. If Marketplace publication is desired, complete GitHub's Action Marketplace requirements, including a license chosen by the owner.
7. Update consuming workflows to the new commit SHA.

Pin consumers to a full commit SHA. Do not claim Marketplace publication until it has actually happened.

## Outstanding owner decisions

- No `LICENSE` file is present. `package.json` currently says `UNLICENSED`. The owner must choose whether and how to license the project.
- npm publication of the CLI package has not been verified.
- The currently documented Action pin is `a35f6a291f282a6e0a11a4e530e8a6fbc34f1dac`. Later commits, including this unreleased work, are not that pin.

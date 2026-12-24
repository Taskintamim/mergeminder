# Contributing

Thank you for helping improve MergeMinder.

## Development

Requirements: Node.js 20 or later.

```bash
npm ci
npm test
npm run build
```

The GitHub Action entry is the committed bundle at `dist/index.js`. After changing `src/`, run `npm run build` and include the updated bundle.

Website development lives in `website/`:

```bash
cd website
npm ci
npm run dev
```

## Expectations

- Keep the Action deterministic, read-only, and advisory by default.
- Add fixtures or unit tests for detector changes, including a negative case.
- Do not claim that a matching test filename proves behavioral coverage.
- Do not report complete coverage when GitHub data is incomplete.
- Do not add AI services or send repository contents to third parties.
- Document behavior that the code and tests actually implement.

## Pull requests

Keep changes focused. Describe the user-visible effect, the tests you ran, and any compatibility impact.

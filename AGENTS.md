# Working on Ten Minutes

Use Node 24.22.3. Run the same checks as CI from the repository root:

```sh
node test-config/check-repo.mjs
node --test test-config/check-repo.test.mjs test-config/image-pipeline.test.mjs
npm ci --ignore-scripts
npm run typecheck
npm run lint
npm test
npm run build
npx --no-install playwright install --only-shell chromium
npm run test:acceptance
```

On Linux, add `--with-deps` when installing Chromium. Configure local npm
settings outside the repository; lockfiles must use public npm URLs.
GitHub Actions uses hosted runners and requires no deployment credentials.

Keep the 80% line and branch coverage thresholds. Use synthetic notes only.
Never commit real notes, database files, credentials, or downloaded PDFs.
Preserve verbatim PDF content and the one-page constraint. There is no
authentication, medical advice, telemetry, or runtime external integration.

TypeScript, lint, browser, and test configuration lives in `test-config/`.
The root `tsconfig.json` is for editors. External GitHub Actions stay pinned
to full commit SHAs. Keep the Docker image non-root and the default Compose
port bound to loopback.

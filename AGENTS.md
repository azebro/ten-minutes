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

The acceptance run skips six tests that need Docker. The Image workflow runs
them on every pull request. To run them locally after `npm run build`:

```sh
docker build --tag ten-minutes:test .
TM08_DOCKER=1 TM08_IMAGE=ten-minutes:test TM10_IMAGE=ten-minutes:test \
  npm run test:acceptance -- --grep "Docker volume|built Linux runtime image"
```

Keep the 80% line and branch coverage thresholds. Use synthetic notes only.
Never commit real notes, database files, credentials, or downloaded PDFs.
Preserve verbatim PDF content and the one-page constraint. There is no
authentication, medical advice, telemetry, or runtime external integration.

TypeScript, lint, browser, and test configuration lives in `test-config/`.
The root `tsconfig.json` is for editors. External GitHub Actions stay pinned
to full commit SHAs. Keep the Docker image non-root and the default Compose
port bound to loopback.

## iPhone app

The app in `ios/` shares no code with the web app. It needs a Mac with Xcode 27
and iPhone 17 simulators for iOS 26.5 and iOS 27.0. GitHub does not test it, so
run these checks before every pull request that changes it:

```sh
xcodebuild test -project ios/TenMinutes.xcodeproj -scheme TenMinutes \
  -destination 'platform=iOS Simulator,name=iPhone 17,OS=26.5' \
  -destination 'platform=iOS Simulator,name=iPhone 17,OS=27.0'
xcrun swift-format lint --strict --recursive ios
```

To run the app on an iPhone, create `ios/Local.xcconfig`, which Git ignores, with
the line `DEVELOPMENT_TEAM = <your team ID>`. Do not choose a team in Xcode,
which would write the ID into the project file. Do not add iCloud, network
access or third-party packages.

To send a build to TestFlight, pass all tests on both iOS versions and merge.
For every build after the first, raise both `CURRENT_PROJECT_VERSION` entries in
the project file before that. Then run from `main`:

```sh
xcodebuild archive -project ios/TenMinutes.xcodeproj -scheme TenMinutes \
  -destination 'generic/platform=iOS' -allowProvisioningUpdates \
  -archivePath ios/build/TenMinutes.xcarchive &&
xcodebuild -exportArchive -allowProvisioningUpdates \
  -archivePath ios/build/TenMinutes.xcarchive \
  -exportOptionsPlist ios/ExportOptions.plist -exportPath ios/build/upload
```

This uploads the build, for internal testers only. It needs `ios/Local.xcconfig`,
an Apple account in Xcode and the app's record in App Store Connect. When Apple
has processed the build, install it from TestFlight and do the manual check in
the [spec](https://github.com/azebro/ten-minutes/blob/main/spec/SPEC-iphone-app.md).
A build stops opening after 90 days.

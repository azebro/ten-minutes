# Implementation Plan: Standalone fixes

Source spec: [`spec/SPEC-standalone-fixes.md`](../spec/SPEC-standalone-fixes.md)
V1, approved on 2026-12-30.

Status: approved on 2026-12-30. Tasks are tracked as issues on the "Ten Minutes" GitHub
project; this file is only the ordered index.

## Overview

Four small, independent fixes, delivered as one pull request with one commit per
fix. FIX-3 goes first, because only a real CI run can prove it and it then
checks the Docker image for the other three.

## Decisions

- **One pull request.** The fixes are small and share one set of checks.
- **One after another.** They share the build output and some files, such as the
  README and the changelog.
- **Draft pull request after the first task**, so that CI tests the riskiest part
  early. The owner merges.

## Tasks

| Order | Task | Criteria | Main files | How it is verified |
| --- | --- | --- | --- | --- |
| 1 | FIX-3: Docker tests in CI | AC-3.1 to AC-3.4 | `.github/workflows/image.yml`, `test-config/image-pipeline.test.mjs`, `tests/acceptance/tm-10.spec.ts`, `AGENTS.md`, `README.md` | Policy tests, the six tests run locally, then the pull request's Image run |
| 2 | FIX-1: HTTPS behind a proxy | AC-1.1 to AC-1.5 | `src/server/appointments.ts`, `tests/unit/server.test.ts`, `README.md`, `CHANGELOG.md` | Unit tests, then one browser run through a local HTTPS proxy |
| 3 | FIX-2: Printable symbols | AC-2.1 to AC-2.5 | `src/server/pdf.ts`, one unit test file, `CHANGELOG.md` | Unit tests, including every added character |
| 4 | FIX-4: Delete dialog wording | AC-4.1 and AC-4.2 | `src/client/App.tsx`, `tests/unit/app.test.tsx`, `tests/acceptance/tm-04.spec.ts`, `CHANGELOG.md` | Unit and acceptance tests |

No task depends on another. AC-0.1 to AC-0.3 apply to all of them.

## Checkpoints

- **After task 2:** all checks in `AGENTS.md` pass, and the draft pull request's
  Checks and Image runs are green.
- **After task 4:** all checks pass again, two independent reviews are done, their
  findings are resolved, and the pull request is ready to merge.

## Risks

| Risk | Impact | Answer |
| --- | --- | --- |
| GitHub's runners drop connections differently from Docker Desktop | Image run fails | The wait covers refused and dropped connections; the draft pull request shows it early |
| Playwright passes a run that skipped tests | The original problem returns | The workflow checks the results, and a policy test guards that check |
| A later Unicode or font change alters what prints | Notes stop exporting | A test covers the whole printable set |

## Open Questions

None.

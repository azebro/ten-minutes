# Session journal: azebro/ten-minutes

- Repository: azebro/ten-minutes
- Branch: main
- Base commit: e2c9381
- Device label: macOS
- Worker session ID: not supplied at launch (see note below)
- Coordinator session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5
- Preceding journal/handoff references: none (no earlier journal, handoff or persisted update ID exists)
- Handoff snapshot requested: no
- Journal timestamp source: launch metadata (host clock, UTC 2026-12-29T21:30:40Z)

Note: the launch batch did not supply a worker session ID, so the filename uses the UTC timestamp and the label `worker-session-unsupplied`. No ID was invented.

Evidence labels: "planned", "attempted", "verified" and "approved" are used as stated in the event. Nothing in this batch was approved for development or code change.

## Update U-001
- Timestamp: 2026-12-29T21:23:22Z
- Branch: main
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); worker session ID not supplied
- Update ID: U-001
- Action: Session start.
- Request: "familiarise yourself with the repo". Read-only task; no code change requested.

## Update U-002
- Timestamp: 2026-12-29T21:24:00Z (approximate, as supplied)
- Branch: main
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); worker session ID not supplied
- Update ID: U-002
- Action: Checkout state review.
- Observed:
  - main is clean and level with origin/main at e2c9381.
  - 5 commits in total.
  - No open pull requests.
  - Newest commit "Save uncommitted changes" added 26 agent skills under `.agents/skills` and `skills-lock.json`.
  - No memory directory, PRD or ADR exists in the repository.
  - Code comments cite PRD/ADR/TM/VD identifiers whose source documents are deliberately not distributed (see `docs/architecture/overview.md`).

## Update U-003
- Timestamp: 2026-12-29T21:25:00Z (approximate, as supplied)
- Branch: main
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); worker session ID not supplied
- Update ID: U-003
- Action: Open work review.
- Observed:
  - Issue #3 "[Feature]: iPhone-first iOS app with iCloud storage" is the only open issue.
  - It is in Backlog on the "Ten Minutes" GitHub project (number 17).
- Decision and rationale: none recorded. No PRD covers issue #3 yet, so the PRD gate applies before any development.
- Status: planned work only; not started.

## Update U-004
- Timestamp: 2026-12-29T21:29:00Z (approximate, as supplied)
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); worker session ID not supplied
- Update ID: U-004
- Action: Baseline verification in a throwaway clone (since deleted), Node 24.24.0.
- Verified:
  - Repository policy check passed.
  - 29 policy tests passed.
  - Typecheck passed.
  - Lint passed.
  - 76 unit tests passed (91.75% lines, 86.79% branches).
  - Build passed.
- Not run locally: acceptance tests, because the required Playwright Chromium build is not installed.
- GitHub Actions "Checks" passed on the same commit: 77 acceptance tests passed, 6 skipped.
- Skipped tests: the Docker tests in `tests/acceptance/tm-08.spec.ts` and `tests/acceptance/tm-10.spec.ts`. They need TM08_DOCKER/TM08_IMAGE or TM10_IMAGE, which the workflow does not set.

## Update U-005
- Timestamp: 2026-12-29T21:30:00Z (approximate, as supplied)
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); worker session ID not supplied
- Update ID: U-005
- Action: Findings, confirmed by running the built server. None fixed, because no fix was requested.
- Findings:
  - a. Every write returns 403 when the browser origin is https. Cause: `src/server/appointments.ts` compares Origin with a literal `http://` plus host. This breaks deployments behind a TLS-terminating proxy.
  - b. `src/server/pdf.ts` rejects common characters such as the degree sign, micro sign, one-half, pound and euro signs. Notes containing them cannot be exported, although the bundled fonts contain those glyphs. Unknown whether this is intended.
  - c. The delete dialog in `src/client/App.tsx` mentions "Older encrypted homelab backups", which does not match the standalone distribution. The wording is asserted by one unit test and one acceptance test.
  - d. Page-fit and PDF logic exist only on the server, so an iOS app without a server (issue #3) would have to reimplement them.
- Status: findings only; no fix attempted or approved.

## Update U-006
- Timestamp: 2026-12-29T21:30:40Z
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); worker session ID not supplied
- Update ID: U-006
- Action: Memory directory created and this journal started.
- Outcome: nothing committed; no Git staging, commit or push performed.
- Next step: waiting for the user to choose the next task.

## Final persisted update
- Final update ID: U-006

---

Batch 2 (appended later in this same journal file, UTC 2026-12-29T22:36:26Z host clock). Worker session ID for this batch: not supplied at launch; the existing filename is retained. Coordinator session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5. Worker IDs known: spec draft 11b3f8c0-3a16-4a04-a92f-b665263d0bbc; Gemini review b076509c-1cf0-4e64-a784-310be0869f54. The IDs of the GPT review worker and of the second spec-writer worker were not reported and are not recorded here. No handoff snapshot was requested.

## Update U-007
- Timestamp: 2026-12-29T21:41:26Z
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-007
- Action: Owner request.
- Request: address the four problems from U-005 using the spec-driven-development skill; then run a grill-me interview for issue #3.
- Status: requested (planned). Nothing started at this point.

## Update U-008
- Timestamp: 2026-12-29T21:50:00Z (approximate, as supplied)
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-008
- Action: Docker acceptance test discovery in a throwaway clone (since deleted). Docker Desktop was started for the test and stopped afterwards. Prototype only; no repository file changed.
- Observed:
  - Of the six Docker acceptance tests that CI skips (see U-004), four passed and two failed.
  - Cause: Docker Desktop opens the port before the app listens, so the first connections are dropped. The readiness check in `tests/acceptance/tm-10.spec.ts` retries only refused connections, not dropped ones.
  - The image itself is healthy.
- Verified (prototype): with dropped connections also retried, all six tests passed four times in a row (24 of 24 runs).
- Evidence status: machine-local only. The clone and its logs were deleted and were not transferred into the repository.

## Update U-009
- Timestamp: 2026-12-29T21:53:00Z (approximate, as supplied)
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-009
- Decision (owner): FIX-1. Accept `https://` origins automatically when the rest of the origin matches the request's Host (addresses U-005 item a).
- Declined alternative: a setting for the app's public address.
- Status: approved as a decision; no code written.

## Update U-010
- Timestamp: 2026-12-29T21:55:00Z (approximate, as supplied)
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-010
- Decision (owner): FIX-2. Print symbols, units and fractions as well (addresses U-005 item b).
- Declined alternative: adding Greek and Cyrillic letters.
- Prototype evidence (machine-local): 228 characters were added, none were lost, and each printed exactly as typed.
- Status: approved as a decision; no code written.

## Update U-011
- Timestamp: 2026-12-29T22:25:00Z (as supplied)
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); spec draft worker 11b3f8c0-3a16-4a04-a92f-b665263d0bbc (spec-writer, Claude Opus 5.6)
- Update ID: U-011
- Action: `spec/SPEC-standalone-fixes.md` version V1 drafted.
- Scope:
  - FIX-1: HTTPS behind a proxy.
  - FIX-2: printable symbols.
  - FIX-3: Docker tests in the Image workflow.
  - FIX-4: delete dialog wording (addresses U-005 item c).
- Placement: the spec is in `spec/` rather than `docs/`, because everything under `docs/` is published on the public website.
- Status: proposed. Not approved.

## Update U-012
- Timestamp: 2026-12-29T22:33:00Z (approximate, as supplied)
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); Gemini review worker b076509c-1cf0-4e64-a784-310be0869f54 (Gemini 4 Neon); GPT review worker ID not reported (GPT-6.3 Astra); second spec-writer worker ID not reported
- Update ID: U-012
- Action: two independent reviews of V1. Both verdicts were "approve with changes".
- Accepted:
  - The Image run fails if any of the six Docker tests is skipped.
  - Clearer acceptance criteria.
  - Removal of a line that tied the future iPhone app to the same character rule.
- Not adopted: a separate new test for the readiness helper. Reason given: the two failing tests already prove that fix on Docker Desktop.
- Follow-up: a second spec-writer worker (ID not reported) applied the accepted edits.
- Status: spec revised after review; still proposed and not approved.

## Update U-013
- Timestamp: 2026-12-29T22:34:00Z (as supplied)
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-013
- Finding for issue #3, to raise first in the interview: Apple App Review Guideline 5.1.3(ii), last updated 16 October 2026, says apps "may not store personal health information in iCloud".
- Conflict: this contradicts issue #3's plan for any release that goes through App Review.
- Status: open question for the owner. No decision recorded.

## Update U-014
- Timestamp: 2026-12-29T22:36:26Z (as supplied; host clock UTC 2026-12-29T22:36:26Z)
- Branch: main (base commit e2c9381)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-014
- Status snapshot:
  - The spec is `proposed` and awaits the owner's approval.
  - No planning, tests or code have started.
  - Nothing is committed. No Git staging, commit or push was performed by this logger.
- Next steps, in order:
  1. Owner approval of the spec.
  2. Plan and tasks, for approval.
  3. Implementation.
  4. Issue #3 interview, starting with the U-013 finding.

## Final persisted update
- Final update ID: U-014

---

Batch 3 (appended later in this same journal file; launch host clock UTC 2026-12-30T13:31:51Z). Coordinator session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5. This logger session ID: not supplied at launch; the existing filename is retained, as in earlier batches. Worker ID known for this batch: sync research 4776e51d-140d-450a-b298-05c8623686e7. Preceding journal reference: this file, final persisted update U-014. Branch for this batch: fix/standalone-fixes, created from main at e2c9381 (per launch metadata). Device: macOS. No handoff snapshot was requested. Where an event does not state a branch, the entry says so instead of guessing.

## Update U-015
- Timestamp: 2026-12-30T10:58:19Z
- Branch: not stated in event (see batch note)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-015
- Task: issue #3 (iPhone-first iOS app)
- Decision (owner): internal testers only for now.
- Status: approved decision.

## Update U-016
- Timestamp: 2026-12-30T11:05:00Z (approximate, as supplied)
- Branch: not stated in event (see batch note)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-016
- Task: issue #3. Correction to U-013.
- Correction: the U-013 restriction is not only a review rule. Section 3.3.3(D) of Apple's Developer Program License Agreement also bars using iCloud or CloudKit for "sensitive, individually-identifiable health information" unless Apple permits it in writing. It therefore applies to internal builds too.
- Status: finding; the owner was told. U-013 is not rewritten; this entry corrects it.

## Update U-017
- Timestamp: 2026-12-30T11:10:00Z (approximate, as supplied)
- Branch: not stated in event (see batch note)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-017
- Action: owner approved `spec/SPEC-standalone-fixes.md` version V1, all four fixes (FIX-1 to FIX-4; see U-011).
- Status: approved.

## Update U-018
- Timestamp: 2026-12-30T11:20:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes (planned)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-018
- Action: owner approved `tasks/plan.md`. Terms:
  - Branch `fix/standalone-fixes`.
  - One pull request with one commit per fix.
  - A draft pull request after the first fix.
  - The owner merges.
  - This work log is included in the pull request.
- Status: approved plan.

## Update U-019
- Timestamp: 2026-12-30T13:04:14Z
- Branch: not stated in event (see batch note)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-019
- Action: issues created and added to the "Ten Minutes" project:
  - #4 FIX-3
  - #5 FIX-4
  - #6 FIX-1
  - #7 FIX-2
- Fallback applied: the assigned worker model (MAI Code 2.1) was not available. Under the approved fallback, the main session (Claude Opus 5.6) implements, and GPT-6.3 Astra and Gemini 4 Neon review.
- Status: done (issues created); implementation fallback recorded as approved.

## Update U-020
- Timestamp: 2026-12-30T13:08:00Z (approximate, as supplied)
- Branch: not stated in event (see batch note)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-020
- Task: issue #3, interview round 1. Owner decisions for version 1:
  - Notes are stored on the iPhone only, while staying ready to store them elsewhere later.
  - Native SwiftUI app.
  - iPhone first; iPad and macOS later.
  - Saving is automatic.
  - Code lives in this repository under `ios/`.
  - No import from the web app.
  - The printed page follows the same rules as the web app.
  - No app lock in version 1; Face ID later.
- Status: approved decisions.

## Update U-021
- Timestamp: 2026-12-30T13:12:00Z (approximate, as supplied)
- Branch: not stated in event (see batch note)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-021
- Finding: another developer's free iPhone app with a similar name and purpose is already listed in the UK App Store. Its listing does not mention a printed page.
- Action: the owner was told and given the link.
- Status: finding; no decision recorded yet.

## Update U-022
- Timestamp: 2026-12-30T13:16:00Z (approximate, as supplied)
- Branch: not stated in event (see batch note)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-022
- Task: issue #3, interview round 2. Owner decisions:
  - Keep the name "Ten Minutes" for testing.
  - The owner is the only user of version 1 at first.
  - Notes are included in the iPhone's normal backups.
  - The list shows the date and the first words of the main concern.
  - iOS 26 and later.
- Still open: whether to continue, once the owner has looked at the other app (see U-021).
- Status: approved decisions; one question open.

## Update U-023
- Timestamp: 2026-12-30T13:20:00Z
- Branch: not stated in event (see batch note)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); sync research worker 4776e51d-140d-450a-b298-05c8623686e7
- Update ID: U-023
- Action: sync research finished. Findings:
  - Neither Apple rule (U-013 and the correction in U-016) has an exception for encrypted notes. iCloud sync therefore needs Apple's written permission.
  - A developer-run cloud database is allowed, but it brings full health-data duties under data protection law.
  - Possible later routes: a file the user chooses, AirDrop, or the user's own server.
  - Version 1 only needs a permanent ID and created and updated dates for each note.
- Caveat: this is not legal advice.
- Status: research finding; no decision recorded.

## Update U-024
- Timestamp: 2026-12-30T13:31:00Z
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-024
- Task: FIX-3 (Docker tests in the Image workflow; issue #4). Commit f798ad2. The spec and plan are in commit 3066f6f.
- Attempted and verified:
  - Test first: the new policy test failed, and two of the six Docker tests failed.
  - After the change: the policy test passes. All six Docker tests passed three times in a row locally.
  - The workflow step fails when a setting is missing or when fewer than six tests run.
- Status: done; branch pushed.
- Next steps, in order:
  1. Open the draft pull request.
  2. FIX-1 (issue #6), FIX-2 (issue #7) and FIX-4 (issue #5).

## Final persisted update
- Final update ID: U-024

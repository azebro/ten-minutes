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

---

Batch 4 (appended later in this same journal file; launch host clock UTC 2026-12-30T14:18:37Z). Coordinator session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5. Reviewer IDs: GPT-6.3 Astra b01bbec0-22fc-43c3-b02b-957803b775c2; Gemini 4 Neon 6217b074-0484-40f4-bce1-5916378be082. This logger session ID: not supplied at launch; the existing filename is retained. Preceding journal reference: this file, final persisted update U-024. Branch for this batch: fix/standalone-fixes, pull request #8 into main (per launch metadata). Device: macOS. No handoff snapshot was requested. Times marked approximate were supplied that way and are recorded as supplied.

## Update U-025
- Timestamp: 2026-12-30T13:35:31Z
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-025
- Task: FIX-1 (HTTPS behind a proxy; issue #6). Commit 45cad07.
- Verified:
  - Test first: only the two https test cases failed; after the change, all tests passed.
  - AC-1.5 checked once in Chromium through real proxies:
    - Caddy with default settings: full note workflow allowed.
    - nginx with the README line: full note workflow allowed.
    - nginx without that line: refused with HTTP 403.
- Status: done.

## Update U-026
- Timestamp: 2026-12-30T13:38:45Z
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-026
- Task: FIX-2 (printable symbols in PDF export; issue #7). Commit 63ccd47.
- Verified:
  - Two new acceptance tests failed first, then passed.
  - All 1,717 printable characters export exactly as typed (1,489 before the change, 228 added).
  - Expected counts were worked out separately using Python's Unicode tables.
- Status: done.

## Update U-027
- Timestamp: 2026-12-30T13:44:49Z
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-027
- Task: FIX-4 (delete dialog wording; issue #5). Commit d1397bc.
- Verified: the removed wording from U-005 item c no longer appears in `src/` or `tests/`.
- Status: done.

## Update U-028
- Timestamp: approximately 2026-12-30T13:55:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-028
- Task: CI and test-server hang (acceptance tests in `tests/acceptance/tm-05.spec.ts`).
- Observed:
  - CI failed on d1397bc.
  - One local run timed out in the same way: test servers hung while shutting down.
- Cause: closing the server waited for a connection that the browser had opened but never used.
- Reproduced on main as well, so the FIX commits did not cause it.
- Status: diagnosed; fixed in U-029.

## Update U-029
- Timestamp: 2026-12-30T14:07:53Z
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-029
- Task: follow-up commits after review.
- Commits:
  - 9e0186b: unit test for the printable rule.
  - 36451be: the Image workflow counts only tests that passed.
  - a60898a: the server stops without waiting for unused connections; includes a test that reproduces the hang.
- Status: done.

## Update U-030
- Timestamp: approximately 2026-12-30T14:14:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); reviewers as listed in the batch header
- Update ID: U-030
- Task: reviews of the branch.
- Outcomes:
  - GPT-6.3 Astra first rejected the branch because CI was red, then approved after the follow-up commits.
  - Gemini 4 Neon approved both times.
  - Both suggested one more condition for skipped tests; added in 395ed50.
- Not adopted: pinning the exact list of printable characters instead of counts per kind.
- Status: reviews recorded; approvals as stated by the reviewers.

## Update U-031
- Timestamp: approximately 2026-12-30T14:18:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes (commit 395ed50)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-031
- Verified (CI on 395ed50):
  - Checks: 79 acceptance tests passed; 6 skipped by design.
  - Image workflow: all 6 Docker tests passed, none skipped.
  - Unit tests: 88 pass.
- Spec status is now "implemented".
- Status: verified.

## Update U-032
- Timestamp: 2026-12-30T14:18:37Z
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-032
- Status snapshot and next steps (planned; none of these has happened yet):
  1. The owner merges pull request #8, which closes issues #4 to #7.
  2. Issue #3 interview: almost complete. Still open:
     - whether to continue, after the owner has looked at the similar app (U-021);
     - confirmation of the summary.
  3. After that: the requirements document for issue #3.

## Final persisted update
- Final update ID: U-032

---

Batch 5 (appended later in this same journal file; launch host clock UTC 2026-12-30T15:27:12Z). Coordinator session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5. Worker IDs: spec draft 5623b6ea-96bb-4bcd-a860-1c1f5f429d89; spec revision 41aaf0cf-44ea-4792-8897-13b3b3420046; GPT review 65299be3-0ea6-47f1-bdb4-f3782ffe4b8d; Gemini review db75c115-1191-4dc4-b907-2ad07a548b48. This logger session ID: not supplied at launch; the existing filename is retained. Preceding journal reference: this file, final persisted update U-032. Branch: fix/standalone-fixes. Device: macOS. No handoff snapshot was requested. Times marked approximate (~) were supplied that way and are recorded as supplied; U-033 to U-039 carry supplied times, and U-040 carries the launch host-clock time.

## Update U-033
- Timestamp: approximately 2026-12-30T14:25:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-033
- Event: pull request #8 marked ready for review. All checks green.
- Status: waiting for the owner to merge. Not merged by this session.

## Update U-034
- Timestamp: approximately 2026-12-30T14:27:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-034
- Decision: the owner chose to continue with the iPhone app. The owner asked for inspiration from the user experience of a similar app in the App Store.
- Scope of inspiration: ideas only. No artwork or wording was taken.

## Update U-035
- Timestamp: approximately 2026-12-30T14:32:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-035
- Attempted: feasibility test in a throwaway folder (outside the repository; not transferred).
- Method: Apple's text tools and the web app laid out 450 random notes.
- Observed: 449 of 450 notes laid out identically. The only difference was the fraction slash (U+2044) between digits.
- Status: verified as a one-off test. Not needed for version 1 after the decision in U-036.

## Update U-036
- Timestamp: approximately 2026-12-30T14:36:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-036
- Task: issue #3 (direction change).
- Decision (owner): the iPhone app has no printed page and no one-page view, because people will read from the phone in the room.
- Scope for version 1: medicines and allergies, kept once and reused, are included.
- Deferred to later versions: appointment date with countdown; ranked questions; symptom log with charts and photos.

## Update U-037
- Timestamp: approximately 2026-12-30T14:39:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-037
- Decisions (owner, after the second sketch):
  - build it;
  - remove "Current medications" from the note;
  - share as plain text.
- The owner confirmed the shared understanding. The interview for issue #3 is complete.
- Status: decisions approved by the owner.

## Update U-038
- Timestamp: approximately 2026-12-30T15:18:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); spec draft worker 5623b6ea-96bb-4bcd-a860-1c1f5f429d89
- Update ID: U-038
- Artefacts (repository-relative, not committed):
  - `spec/SPEC-iphone-app.md` (V1 draft), written by a spec-writer worker (Claude Opus 5.6).
  - `spec/images/iphone-v1-sketch.png` (sketch).
- Status: drafted. Not committed.

## Update U-039
- Timestamp: approximately 2026-12-30T15:26:00Z (approximate, as supplied)
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator); reviewers GPT review 65299be3-0ea6-47f1-bdb4-f3782ffe4b8d (GPT-6.3 Astra) and Gemini review db75c115-1191-4dc4-b907-2ad07a548b48 (Gemini 4 Neon)
- Update ID: U-039
- Outcome: both independent reviews returned "approve with changes".
- Accepted changes:
  - save at once when the phone locks;
  - never lose unsaved text between screens;
  - no autocorrect for medicines;
  - clearer headings for current medicines;
  - note text in the delete warning.
- Cut from version 1 to keep it simple:
  - a GitHub workflow for the app;
  - a coverage target;
  - two manual checks;
  - a timed retry;
  - the strictest file protection.
- Status: a second spec-writer worker (revision worker 41aaf0cf-44ea-4792-8897-13b3b3420046) is applying these edits. Revision not yet verified.

## Update U-040
- Timestamp: 2026-12-30T15:27:12Z
- Branch: fix/standalone-fixes
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-040
- Status snapshot and next steps (planned; none of these has happened yet):
  1. Check the revised spec (`spec/SPEC-iphone-app.md`) once the revision worker finishes.
  2. Ask the owner to approve the spec.
  3. Ask the owner to confirm the app identifier.
- Not started: planning, tests, or app code for the iPhone app.
- Not committed: the spec, the sketch, and this journal update.

## Final persisted update
- Final update ID: U-040

---

Batch 6 (appended later in this same journal file; launch host clock UTC 2026-12-30T16:03:36Z). Coordinator session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5. Worker IDs: none involved in these events (the build worker for IOS-1 and IOS-2 is not yet launched; its ID was not supplied). This logger session ID: not supplied at launch; the existing filename is retained. Preceding journal reference: this file, final persisted update U-040. Branch: feature/iphone-write-and-read, created from main at 4060b27. Device: macOS. No handoff snapshot was requested. Times marked approximate (~) were supplied that way and are recorded as supplied. Update U-041 has a supplied approximate time; U-042 to U-046 carry supplied times; U-047 carries the launch host-clock time.

## Update U-041
- Timestamp: approximately 2026-12-30T15:34:00Z (approximate, as supplied)
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-041
- Event: the revised `spec/SPEC-iphone-app.md` (V1) was checked and given to the owner for approval.
- Change made by the main session: "Not saved" and "Try again" belong to the writing screen and My details, not the reading screen.
- Status: submitted for owner approval.

## Update U-042
- Timestamp: 2026-12-30T15:41:04Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-042
- Decision (owner): iPhone spec V1 approved.
- Confirmed: app identifier `io.github.azebro.ten-minutes`.
- Requested: merge of pull request #8.

## Update U-043
- Timestamp: 2026-12-30T15:42:18Z
- Branch: feature/iphone-write-and-read (pull request #8 source branch, deleted after merge)
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-043
- Event: pull request #8 merged by rebase. Main is at 4060b27.
- Verified: the merged files match the reviewed branch exactly. The branch was deleted.
- Verified on main: checks Image and Documentation passed.
- Issue status: issues #4 to #7 are closed and Done.

## Update U-044
- Timestamp: approximately 2026-12-30T15:58:00Z (approximate, as supplied)
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-044
- Decision (owner): `tasks/plan.md` approved for the iPhone app.
- Plan contents:
  - three steps, one pull request each;
  - a TestFlight build after the first step and at the end;
  - one JSON file per note;
  - tests on iOS 26 and iOS 27 on the owner's Mac.

## Update U-045
- Timestamp: approximately 2026-12-30T15:58:00Z (approximate, as supplied)
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-045
- Standing permission (owner) for this plan: the main session merges each step itself once all checks are green and both reviewers approve.

## Update U-046
- Timestamp: approximately 2026-12-30T16:02:00Z (approximate, as supplied)
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-046
- Created: issues #9 (IOS-1), #10 (IOS-2), #11 (IOS-3), #12 (IOS-4), #13 (IOS-5) and #14 (IOS-6), as sub-issues of #3, and added to the project.
- Comment on #3: explains why the PDF and iCloud are out of version 1.
- Status: IOS-1 is in progress.

## Update U-047
- Timestamp: 2026-12-30T16:03:36Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-047
- Next (planned, not yet started): a build worker (MAI Code 2.1, available again) implements IOS-1, then IOS-2. Its work will be reviewed by Claude Opus 5.6 and Gemini 4 Neon.
- Attempted, verified, or approved: none in this update.

## Update U-048
- Timestamp: 2026-12-30T16:15:00Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-048
- Task: IOS-1. The build worker (MAI Code 2.1, high) failed after about eight minutes. The service reported that the requested model is not supported.
- Left behind by the worker: a project file, empty stubs and draft tests. No screens.
- Decision (approved fallback): the coordinating session (Claude Opus 5.6) builds IOS-1 and IOS-2 itself. The worker's leftover code was discarded.
- Consequence: the reviewers for this work are GPT-6.3 Astra and Gemini 4 Neon, not Claude and Gemini as planned in U-047.

## Update U-049
- Timestamp: 2026-12-30T16:36:00Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-049
- Finding (measured on iOS 26.5 and iOS 27.0 simulators): iOS puts its grey word suggestions into the text of a field before they are accepted. SwiftUI's own text fields report them. An app that saves while typing would store words nobody wrote.
- Decision: the text fields wrap UITextView (ios/TenMinutes/NoteField.swift) and leave out marked text that starts at the cursor. A word that is still being composed is kept, because the cursor follows it.
- Also measured: 10,000 characters draw completely with plain SwiftUI text, also at the largest text size.
- Also noted: when a person leaves a field in the middle of a word, iOS itself completes or corrects it, as in every app. The app stores the text as it then stands.

## Update U-050
- Timestamp: 2026-12-30T17:10:00Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-050
- Correction: an apparent fault, where the cursor jumped to the start of the text, was not a fault in the app. The test tool's plain tap on a text view taps the start of the text.
- Change: tests now tap a section title or an exact position.

## Update U-051
- Timestamp: 2026-12-30T18:01:48Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-051
- Task: IOS-1 (write a note and find it again) was built test-first and committed as 1b99bd7 on the feature branch.
- Verified on iOS 26.5: 19 unit tests and 8 screen tests pass, including Apple's accessibility audit in light and dark at the standard and the largest text size.
- Verified on iOS 27.0 before the last layout changes: the 7 functional screen tests passed. A complete run on iOS 27.0 is still to come.
- Board: #9 moved to In review, #10 to In progress.

## Update U-052
- Timestamp: 2026-12-30T18:05:00Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-052
- Task: IOS-2 (read it in the room) was built test-first: the reading screen, the "Read" button and keeping the phone awake.
- Status: not committed yet.

## Update U-053
- Timestamp: 2026-12-30T18:42:00Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-053
- Manual check on the smallest iPhone that runs iOS 26 found two faults that no automated test had caught. At the largest text size, the bar at the bottom covered the line being written. In landscape, it collided with the keyboard and the back button.
- Fix: when there is no room, the save status, "Try again" and "Read" move to the navigation bar.
- Added: a regression test and a landscape accessibility audit.

## Update U-054
- Timestamp: 2026-12-30T18:45:00Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-054
- Test environment: the Mac was short of memory because of other work. Three test runs hung before they started a test, always on a simulator that had just started.
- What works: build for testing first, restart the simulator, wait until it is ready, then test without building, on one simulator at a time.

## Update U-055
- Timestamp: 2026-12-30T18:50:00Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-055
- Review of agent memory: the stored fact that CI always skips the Docker tests was outdated. The Image workflow runs them since PR #8. The fact was voted down.
- Next (planned): a complete run on iOS 27.0, commit IOS-2, then the two independent reviews.

## Update U-056
- Timestamp: 2026-12-30T19:33:53Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-056
- IOS-2 (read it in the room) was committed as 303ead9. README, changelog and work log were committed as dc94eb8. Board: task #10 moved to In review.
- Two faults were found by looking at screenshots while all tests passed. The reading screen was blank after a layout change. On iOS 27, the simulator had ignored the switch to dark mode, so dark mode had not been tested there.
- Both were fixed before the commit. The tests now check from the pixels of a screenshot that text can be seen and that the mode really changed.

## Update U-057
- Timestamp: 2026-12-30T19:52:13Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-057
- First review round of dc94eb8. GPT-6.3 Astra (xhigh): changes required, with 3 major and 3 minor findings. Gemini 4 Neon (high): approve with minor fixes, with 1 major and 3 minor findings and 3 details. No blockers.
- All findings were accepted and fixed in 035064f, with new tests for the behaviour. Main points:
  - A file with the name of another note is reported instead of used.
  - A notes folder that cannot be opened is reported.
  - An emptied new note no longer comes back.
  - VoiceOver announces another failed attempt.
  - "Try again" reacts across its full height.
  - The signing file also applies to the test targets.

## Update U-058
- Timestamp: 2026-12-30T20:08:40Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-058
- Second and third review rounds: Gemini approved 035064f. GPT found two smaller points, then one remaining edge case of the first round: an empty draft could be stored for good after storage had failed.
- Fixed in f3168d0. Both reviewers approved f3168d0 with no open findings.

## Update U-059
- Timestamp: 2026-12-30T20:16:36Z
- Branch: feature/iphone-write-and-read
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-059
- Final verification at f3168d0 with the command from AGENTS.md: all 24 unit tests and 12 screen tests pass on both iOS 26.5 and iOS 27.0.
- Not verified yet, because it needs a real iPhone: VoiceOver and the screen staying on (RC-2 and RC-4 in the spec).
- Next (planned): open the pull request for IOS-1 and IOS-2 and merge it when all checks on GitHub are green (standing permission from the owner). Then IOS-3, the first TestFlight build.

## Update U-060
- Timestamp: 2026-12-30T20:39:05Z
- Branch: feature/iphone-first-build
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-060
- Pull request #15 with IOS-1 and IOS-2, the first usable iPhone version, was merged to main at 2026-12-30T20:21:27Z (1333072). Its checks were green. Board: tasks #9 and #10 are Done.
- IOS-3 (#11), the first TestFlight build, is in progress. Pull request #16 (5086c68) adds the app icon, upload settings for internal testers only and the release steps in AGENTS.md. The app's code does not change.
- Reviews of IOS-3: GPT-6.3 Astra (xhigh) and Gemini 4 Neon (high) both approved with minor fixes. All findings were about the release steps and were fixed. Both approved 5086c68 with no open findings.

## Update U-061
- Timestamp: 2026-12-30T20:39:05Z
- Branch: feature/iphone-first-build
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-061
- Owner's decision: the coordinator sets the app up in App Store Connect with the built-in browser, and the owner signs in himself. The name is "Ten Minutes", or "Ten Minutes Notes" if that is taken.
- "Ten Minutes" was free. The record now exists with the identifier io.github.azebro.ten-minutes, the SKU ten-minutes and English (U.K.) as its language.
- The group "Internal testers" was created with automatic distribution of new builds. The owner is its only tester. This setup is needed once, not for every build.
- Nothing has been uploaded yet.
- Next (planned): finish the tests on both iOS versions, merge pull request #16 and upload build 1 from main. Then the owner installs it from TestFlight, does the check RC-2 and tries the app before IOS-4 starts.

## Update U-062
- Timestamp: 2026-12-30T22:12:35Z
- Branch: main
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-062
- Before the merge of pull request #16, the complete test run failed once on iOS 26.5, in the screen test for text that is stored when the person leaves the app. The simulator's log showed the cause: the test ended the app 0.18 seconds after iOS had told it that it was leaving the screen, on a Mac that was short of memory. In six measured runs, the app needed 8 to 39 milliseconds to store the text.
- The old test also passed with that feature removed, so it proved nothing. It was rewritten: the save after typing fails first, so only leaving the app can store the text. The new test fails without the feature.
- GPT-6.3 Astra found a gap in the first version of the new test. An experiment confirmed it, and it was closed. Gemini 4 Neon had missed it and agreed after its own check. Both approved the final version (c60acce).
- At c60acce, all 24 unit tests and 12 screen tests pass on both iOS 26.5 and iOS 27.0. Three extra runs of the new test passed on iOS 27.0. The extra runs on iOS 26.5 were stopped because the Mac had run out of memory. They were not needed for the release.
- Pull request #16 was merged to main at 2026-12-30T21:46:45Z (dcb470d). The app's code did not change.

## Update U-063
- Timestamp: 2026-12-30T22:12:35Z
- Branch: main
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-063
- Version 1.0, build 1, was built from main (dcb470d) and uploaded at 2026-12-30T21:52Z. The archive was checked first: right name and identifier, iPhone only, no iCloud, no network code and no test-only settings. Apple has processed the build. Its status is "Testing", and it expires after 90 days.
- The group "Internal testers" now has two testers. The coordinator added only the owner. The owner will be asked whether the second one is intended.
- Board: task #11 moved to In review.
- Next (planned): the owner installs the build from TestFlight, does the check RC-2 on the iPhone and says what to change. IOS-4 starts after that.

## Update U-064
- Timestamp: 2026-12-31T14:13:44Z
- Branch: feature/iphone-my-details
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-064
- The owner installed build 1 from TestFlight and did the check RC-2 on an iPhone. The screen stays on while reading, and the phone locks itself as usual on the list. The owner asked for no changes.
- The second tester is intended: the owner added them.
- IOS-3 is complete. Board: task #11 is Done and closed, and task #12 (IOS-4, My details) is In progress.
- Design for IOS-4: My details is stored like a note, in a file of its own with its own ID, so it saves, fails and tries again in the same way. A file that cannot be read is never replaced, because new details get a new ID. The writing screen is used for both, with other sections and without "Read".

## Update U-065
- Timestamp: 2026-12-31T17:32:16Z
- Branch: feature/iphone-my-details
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-065
- IOS-4 (My details): the first version was written by the delegated worker with MAI Code 2.1, which is available again. The coordinator checked it and reworked parts of it: a second copy of the saving code, an unreported save on every change of screen, a misleading name, a test that could pass without checking anything, and a check of empty fields that were not empty.
- My details is now stored by the same code as a note, in a file of its own with its own ID. Committed as 358e996.
- Finding: iOS does not correct text that XCUITest types with typeText, only real taps on the on-screen keys. The test for automatic correction uses such taps.
- Seven copies of the app, each broken in one way, were tested. A test noticed every fault.

## Update U-066
- Timestamp: 2026-12-31T17:32:16Z
- Branch: feature/iphone-my-details
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-066
- Reviewers for code by Claude and MAI: GPT-6.3 Astra (high) and Gemini 4 Neon (high). First round on 358e996: GPT required changes (2 major, 2 minor), Gemini approved with 3 minor fixes.
- Fixed in 59eca24, with tests that failed first: a file that is both a note and My details is reported and not used; the date of the last change never goes back when the clock does; all composed text in My details is stored, wherever the cursor is.
- Not changed: Gemini suspected an empty button shape in landscape. Pictures from both iOS versions show none.
- Both reviewers approved 59eca24.

## Update U-067
- Timestamp: 2026-12-31T17:32:16Z
- Branch: feature/iphone-my-details
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-067
- iOS 26.5 passed on 59eca24, but two complete runs on iOS 27.0 failed because the Mac was short of memory: waiting times ran out, a tap got lost, a button was measured while its screen was moving, and simulator services crashed. Each failure was examined. The app was not at fault.
- The screen tests now wait longer, and until nothing moves (487c302). GPT found that this could hide a "Saved" that appears too late, so one test keeps its strict limit.
- With these tests, all 33 unit tests and 15 screen tests pass on both iOS 27.0 and iOS 26.5.
- The person button's touch area was measured on both iOS versions: 44 points across, as the spec requires.
- Next (planned): open the pull request for IOS-4 and merge it when all checks on GitHub are green. Then IOS-5: share, copy and delete.

## Update U-068
- Timestamp: 2026-12-31T17:39:17Z
- Branch: main
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-068
- Pull request #17 (IOS-4, My details) was merged when all checks on GitHub were green and both reviewers had approved, as the owner allows. main is at 7150b82.
- Board: task #12 is Done and closed, and task #13 (IOS-5, share, copy and delete) is In progress.

## Update U-069
- Timestamp: 2026-12-31T21:13:33Z
- Branch: feature/iphone-share-copy-delete
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-069
- IOS-5: the first version was written by the delegated worker with MAI Code 2.1. It reported BLOCKED on one accessibility check: on iOS 27, iOS's own alert shows the deletion warning with a contrast of only 3.1 to 1, and the spec asks for 4.5 to 1.
- Decision: the app asks with a sheet of its own. It shows the whole warning at every text size, and a failed deletion too. The coordinator also simplified the swipe buttons and rewrote the screen tests. Committed as 1701a2f.
- The swipe buttons have text only, because iOS adds pale captions to symbols. "Delete" does not have the destructive role, because iOS would then remove the row before the person confirms.
- Ten copies of the app, each broken in one way, were tested. A test noticed every fault.

## Update U-070
- Timestamp: 2026-12-31T21:13:33Z
- Branch: feature/iphone-share-copy-delete
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-070
- Reviewers for code by Claude and MAI: GPT-6.3 Astra (high) and Gemini 4 Neon (high). GPT found one major point on 1701a2f: a blank copy of a "No text" note was kept if the app ended. The other findings of both were minor.
- All findings were fixed in 65055a8. A blank copy is no longer stored, and the first words of a note have at most 200 characters; for both, a test failed first. The share, delete and accessibility tests check more, and VoiceOver announces a failed deletion first.
- Both reviewers approved 65055a8.

## Update U-071
- Timestamp: 2026-12-31T21:13:33Z
- Branch: feature/iphone-share-copy-delete
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-071
- With 65055a8, all 40 unit tests and 19 screen tests pass on both iOS 27.0 and iOS 26.5, in one complete run without repeats.
- The build number is now 2 (39fd837), for the final V1 build.
- Next (planned): open the pull request for IOS-5 and merge it when all checks on GitHub are green. Then IOS-6: check every criterion of the spec, check that build 2 keeps the notes of build 1, upload build 2 to TestFlight, and ask the owner for the last check on an iPhone.

## Update U-072
- Timestamp: 2026-12-31T21:29:32Z
- Branch: main
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-072
- Pull request #18 (IOS-5, share, copy and delete) was merged when all checks on GitHub were green and both reviewers had approved, as the owner allows. main is at 97ffc72. Merging gave the commits new IDs: 1701a2f is now dfc51b0, 65055a8 is 3575be1, and 39fd837 is c36957d.
- Board: task #13 is Done and closed, and task #14 (IOS-6, final V1 build) is In progress.

## Update U-073
- Timestamp: 2026-12-31T21:36:26Z
- Branch: docs/iphone-v1
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-073
- Upgrade check on iOS 26.5 and iOS 27.0, before the upload: build 1, built from dcb470d without the test setting, wrote three notes: a full one with emoji, line breaks and composed characters, a short one, and an emptied one. Build 2 was then installed over it. It found all three with every character the same, the stored files did not change, and My details got a file of its own.
- The first two attempts failed because of the check itself: it tapped a title behind the bar at the bottom, and it put the cursor in front of a letter. The recordings showed both. The app was not at fault. The check ran on the Mac only and is not in the repository.
- The criteria of the spec were compared with the tests, the code and the archive. The web app, the workflows and the published documentation have not changed since the iPhone work began.
- Not covered by a test: that VoiceOver speaks "Not saved" and a failed deletion. The code asks iOS to do it, and both reviewers read it, but nobody has heard it.

## Update U-074
- Timestamp: 2026-12-31T21:36:26Z
- Branch: docs/iphone-v1
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-074
- Build 2 was archived from main (97ffc72) and checked: name, identifier, version 1.0, build 2, iPhone only, no iCloud, no network code, no test setting. The upload succeeded at 2026-12-31T21:35:19Z.
- Its status in App Store Connect was not checked, because the sign-in there has expired. The owner will see the build in the TestFlight app when Apple has processed it.
- Next (planned): the owner's last check on an iPhone, RC-1 to RC-4. After that, bring the documentation up to date and settle issue #3.

## Update U-075
- Timestamp: 2027-01-01T15:10:03Z
- Branch: docs/iphone-v1
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-075
- The owner installed build 1.0 (2) from TestFlight and did the last check on an iPhone. All four parts passed: RC-1 (all notes from build 1 are there and unchanged), RC-2 (the reading screen stays on for two minutes, and the phone locks itself on the list), RC-3 (a shared note arrives complete) and RC-4 (every task works with VoiceOver). The owner asked for no changes.
- Version 1 is complete. One detail is still unheard: VoiceOver speaking "Not saved" (see U-073).

## Update U-076
- Timestamp: 2027-01-01T15:10:03Z
- Branch: docs/iphone-v1
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-076
- Decision by the owner: close issue #3. The approved spec leaves out iCloud sync, because of Apple's rules, and the PDF.
- New task #19 in the backlog: upload a newer build before 31 March 2027. A TestFlight build stops opening 90 days after its upload, and then the notes cannot be opened until a newer build is installed.
- The spec is marked as implemented and the plan as completed. README and CHANGELOG no longer say that the app is being built.
- Next (planned): merge these documents, close #14 and #3, and delete the temporary files on the Mac. After that, only #19 is open.

## Update U-077
- Timestamp: 2027-01-01T15:40:03Z
- Branch: main
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-077
- Pull request #20 was merged (main is at 9c9823d), issues #14 and #3 were closed, and the temporary files were deleted. The owner confirmed that version 1 is complete.
- At the owner's request, the code of build 1.0 (2), commit 97ffc72, has the Git tag ios-v1.0. The web app keeps its own version number.

## Update U-078
- Timestamp: 2027-01-01T15:40:03Z
- Branch: docs/iphone-v2-spec
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-078
- The owner chose the scope of version 2 and its order: 2.0 with the appointment date, ticking off questions, health conditions and "What was agreed" (#22), then 2.1 with photos (#23), then 2.2 with a symptom diary (#24). More languages, Italian first, are in the backlog (#21).
- Decisions of the owner for 2.0: a button at the end of the reading screen opens "What was agreed", and past notes always show the current medicines, allergies and conditions. The smaller decisions, shown together with a sketch, were accepted without changes.
- Checked: version 1.0 refuses a file that contains a section it does not know, and leaves it unchanged.
- Claude Opus 5.6 (max) is writing the capability map and the spec of 2.0. Next (planned): reviews by GPT-6.3 Astra and Gemini 4 Neon, then the owner's approval. Nothing is built before that.

## Update U-079
- Timestamp: 2027-01-01T16:38:14Z
- Branch: docs/iphone-v2-spec
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-079
- Drafted by Claude Opus 5.6 (max): `spec/capability-map.md` and `spec/SPEC-iphone-appointment.md` for version 2.0, with a sketch. Status of the spec: proposed.
- Found while drafting: version 1.0 would read a note that only gained a date, and drop the date at the next edit. So 2.0 must use a new format version, which 1.0 refuses (AC-13.3).
- First reviews by GPT-6.3 Astra (xhigh) and Gemini 4 Neon (high): both asked for changes. The main points, all adopted: a tick that can't be stored is reported on the reading screen, ticks follow clear rules when the text changes, one rule for every place that shows a date, distance in whole days, and no promise about going back to 1.0.
- Not adopted: dropping the rule that updating alone changes no file. It protects the notes during the update.
- After the revision, both approved with three small wording fixes, which are in.
- Next (planned): the owner approves the spec or asks for changes. Nothing is planned or built before that.

## Update U-080
- Timestamp: 2027-01-01T17:08:54Z
- Branch: docs/iphone-v2-spec
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-080
- The owner approved the spec of 2.0 and asked for the plan.
- Tried before planning, in a throwaway copy on iOS 26.5 and iOS 27.0: iOS's small date button is only 34 points high and can show "05/01/2027". So the app gets its own row, and iOS's calendar opens below it. Two things in that calendar stay outside the rules of V1: its month arrows (43 by 38 points) and its text, which grows only partly with the text size.
- Plan for 2.0 in `tasks/plan.md`: IOS-7 (#27), IOS-8 (#26), IOS-9 (#29), IOS-10 (#30), IOS-11 (#28) and IOS-12 (#25). All are parts of #22 and in the backlog.
- Reviews by GPT-6.3 Astra (xhigh) and Gemini 4 Neon (high): both asked for changes first and approve the current version. Main points: the appointment is stored as year, month, day, hour and minute, dates and ticks are saved at once, the list follows the day by itself, and a new 1.0 build, if one is needed, comes from the tag ios-v1.0.
- New rule for ticks: a tick belongs to the words of a question. It replaces "each has its own tick" in AC-10.5, which could not be kept in every case.
- Next (planned): the owner approves the plan with its two changes to the spec. Nothing is built before that.

## Update U-081
- Timestamp: 2027-01-01T17:15:53Z
- Branch: docs/iphone-v2-spec
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-081
- The owner approved the plan of 2.0 with its two changes to the spec, and asked to deliver the whole plan without stopping between the steps.
- As in V1, the coordinator merges each step when all tests pass, the checks on GitHub are green and both reviewers approve.
- Next (planned): merge the spec and the plan, then IOS-7 (#27), health conditions.

## Update U-082
- Timestamp: 2027-01-01T18:07:27Z
- Branch: feature/iphone-health-conditions
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-082
- Pull request #31 with the spec and the plan of 2.0 was merged.
- IOS-7 (health conditions, #27) was built test first by the coordinator: 1662a82 and cf87ffa. What 2.0 changes is stored in file version 2. Files from 1.0 stay as they are until their text changes.
- GPT-6.3 Astra (xhigh) and Gemini 4 Neon (high) approve it. GPT first asked for two more test cases, which are in. Its third point, that the newest file with My details counts if there are several, is a rule from V1 and stays.
- All 41 unit tests and 19 screen tests pass on iOS 27.0 and iOS 26.5, in one complete run.
- IOS-8 (appointment date, #26) is being built in a separate working copy by the delegated worker with MAI Code 2.1.
- Next (planned): open the pull request for IOS-7 and merge it when the checks on GitHub are green.

## Update U-083
- Timestamp: 2027-01-01T20:40:00Z
- Branch: feature/iphone-appointment-date
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-083
- Pull request #32 (health conditions) was merged at 18:10Z. Main is at 5f91cae and #27 is done.
- IOS-8 (appointment date, #26): MAI Code 2.1 built a first version from the approved criteria and stopped at a failing accessibility check. The coordinator simplified it and rewrote the tests (7bfb796). Fixed on the way: the calendar started its week on Sunday, and today's number was hard to read in dark mode. Nine copies with deliberate mistakes were all noticed by the tests.
- MAI Code 2.1 was also meant to build IOS-10 at the same time, but the service answered "400 The requested model is not supported". The owner was told. As agreed for this case, the coordinator builds the remaining steps.
- GPT-6.3 Astra and Gemini 4 Neon (both high) first asked for changes, and all were adopted in 0fa1362: a note whose stored date does not exist is reported as unreadable and never changed, the suggested time is worked out at the tap, setting the same date again changes nothing, and the tests are more reliable and allow less. Both approve it, also the later test change 93e924a.
- Found on a very busy Mac and fixed in the tests: two notes had the same creation time, so their order was random; the Simulator can ignore a change to light mode; and the accessibility check measured colours while it was changing the text size.
- iOS's own calendar needs a third exception from the rules of V1, which is in the spec and still has to be reported to the owner: its weekday names in light mode (3.4 to 1) and today's number in dark mode (4 to 1) have less contrast than 4.5 to 1.
- All 49 unit tests and 21 screen tests pass on iOS 27.0 and iOS 26.5, in one complete run at 93e924a.
- IOS-9 (#29), IOS-10 (#30) and IOS-11 (#28) are being prepared in separate working copies, tests first.
- Next (planned): open the pull request for IOS-8 and merge it when the checks on GitHub are green. Then finish IOS-9.

## Update U-084
- Timestamp: 2027-01-01T22:08:00Z
- Branch: feature/iphone-list-groups
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-084
- Pull request #33 (appointment date) was merged at 20:44Z. Main is at cf79764 and #26 is done.
- IOS-9 (see what comes next, #29) was built test first by the coordinator: 70ff473 and 6f10d37. The list has the groups Upcoming, No date yet and Past, and an upcoming appointment says how many calendar days away it is. The list follows the phone's day by itself.
- Two tests start the app in a time zone where midnight is about a minute away, and watch the real change of day, once with the list open and once with the app in the background. Checked in throwaway copies on iOS 26.5: an open list follows a change of the time zone at once, the look at the clock every minute does not close a row that is swiped open, and the list is right when the person comes back from a note after midnight.
- GPT-6.3 Astra (xhigh) and Gemini 4 Neon (high) approve it. Their ideas for the tests are in 6f10d37.
- All 53 unit tests and 24 screen tests pass on iOS 27.0 and iOS 26.5, in one complete run at 6f10d37.
- IOS-10 (ticks, #30) is built and approved by both reviewers. IOS-11 (what was agreed, #28) is built and in review. Both are in separate working copies on top of this branch and still need their complete test runs. The combined spec for 2.0 and the version number for IOS-12 (#25) are drafted.
- Next (planned): merge IOS-9 when the checks on GitHub are green and show the owner pictures of the list. Then IOS-10, IOS-11 and IOS-12 in this order.

## Update U-085
- Timestamp: 2027-01-01T23:07:00Z
- Branch: feature/iphone-ticks
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-085
- Pull request #34 (see what comes next) was merged at 22:11Z. Main is at 6c8dafe and #29 is done. The owner got pictures of the list. He was also told about the third exception for iOS's own calendar; his agreement is asked for at the end, together with the checks on the iPhone.
- IOS-10 (tick off questions, #30) was built test first by the coordinator: 5e85a54 and 95083cc. A tick is stored as the words of its question, so that it can't move to another one.
- GPT-6.3 Astra (xhigh) asked for one change, which is in: when a ticked question is edited, its tick is gone from the stored note at once, not only after the pause that text waits for. Gemini 4 Neon (high) approved the first version. Both approve the final one.
- All 61 unit tests and 26 screen tests pass on iOS 27.0 and iOS 26.5, in one complete run at 95083cc.
- IOS-11 (what was agreed, #28) and IOS-12 (release 2.0, #25) are built and approved by both reviewers, each in its own working copy on top of this branch. They still need their complete test runs, and the real 1.0 app has to be updated to 2.0 on both iOS versions.
- Next (planned): merge IOS-10 when the checks on GitHub are green, then IOS-11 and IOS-12 in this order, then the TestFlight build.

## Update U-086
- Timestamp: 2027-01-01T23:46:00Z
- Branch: feature/iphone-what-was-agreed
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-086
- Pull request #35 (tick off questions) was merged at 23:09Z. Main is at a68fe81 and #30 is done.
- IOS-11 (what was agreed, #28) was built test first by the coordinator: 387e8d0, 09d5684 and 36fb68c. The button "Write what was agreed" opens a new writing screen each time, with the cursor at the end of that section.
- Three problems were found by tests and reviews before the merge: SwiftUI reused the writing screen below the reading screen, so that no cursor appeared; a cursor that had been moved before stayed in the middle of the text (found by both reviewers); and on iOS 27.0 the section stayed behind the keyboard while the screen was sliding in, so it appears at once now.
- After "Read" and Back while typing, the keyboard and the cursor come back as in 1.0. This was compared with the old app on iOS 26.5.
- GPT-6.3 Astra (xhigh) and Gemini 4 Neon (high) asked for changes first and approve the final version. The simulators have no VoiceOver, so its focus is checked on the iPhone (RC-4).
- All 61 unit tests and 27 screen tests pass on iOS 27.0 and iOS 26.5, in one complete run of the same app code.
- IOS-12 (release 2.0, #25) is built and approved by both reviewers: one spec for the whole app, version 2.0 (3) and a test that pins down the file format.
- Next (planned): merge IOS-11 when the checks on GitHub are green. Then update the real 1.0 app to 2.0 on both iOS versions, run the complete tests for IOS-12, merge it and upload the TestFlight build.

## Update U-087
- Timestamp: 2027-01-02T00:44:00Z
- Branch: feature/iphone-2.0
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-087
- Pull request #36 (what was agreed) was merged at 23:48Z. Main is at c423007 and #28 is done. The owner got pictures of ticking off questions, writing what was agreed and reading it again.
- IOS-12 (release 2.0, #25): be53538, f37dd0f and 9544b98. A fresh spec-writer session (Claude Opus 5.6, max) folded 2.0 into `spec/SPEC-iphone-app.md`, so that one spec describes the whole app. The app has version 2.0 and build 3. A test pins down how 2.0 stores notes and My details.
- GPT-6.3 Astra (xhigh) and Gemini 4 Neon (high) first asked for changes, and all were adopted: the fold had added two hints to the criteria and was not exact in three other places, and the test of the file format did not check IDs and dates. Both approve the final version.
- The real update was tried on iOS 27.0 and iOS 26.5 with release builds. Version 1.0 from the tag ios-v1.0 wrote four notes and My details, then 2.0 was installed over it. 2.0 shows every text, and all files stayed byte for byte the same. After that, 2.0 gave one note a date and another one a tick, and changed only these two files, without touching their text. Version 1.0 then says that it can't read them, and leaves all files as they are.
- All 62 unit tests and 27 screen tests pass on iOS 27.0 and iOS 26.5, in one complete run of the same app code.
- Next (planned): merge IOS-12 when the checks on GitHub are green and upload build 2.0 (3) to TestFlight from main. Then ask the owner for the checks RC-1 to RC-4, for his agreement to the third exception for iOS's own calendar, and for the tag ios-v2.0.

## Update U-088
- Timestamp: 2027-01-02T14:27:00Z
- Branch: docs/iphone-2.0-released
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-088
- Pull request #37 (release 2.0) was merged on 2027-01-02 at 01:02Z. Main is at 8a49bcd.
- Build 2.0 (3) was made from 8a49bcd and uploaded to TestFlight on 2027-01-02 at 09:11Z, for internal testers only. The first try failed, because Xcode can't read its Apple account while the Mac's screen is locked.
- The owner checked the build on the iPhone. RC-1 to RC-4 all passed: all notes and My details are there after the update, the reading screen stays on and the list does not, a shared note arrives complete, and with VoiceOver a date can be set, a question ticked and "What was agreed" written.
- Decisions of the owner: the third exception for iOS's own calendar (pale weekday names in light mode and today's number in dark mode) is accepted, and the code of the build has the Git tag ios-v2.0.
- The next TestFlight build is needed before 2 April 2027 (#19).
- Version 2.0 is complete. Issues #25 and #22 are closed with the pull request of this branch.
- Open for later: photos (2.1, #23), a symptom diary (2.2, #24) and more languages, Italian first (#21). Nothing of this is specified or approved yet.

## Update U-089
- Timestamp: 2027-01-02T16:12:00Z
- Branch: iphone-languages-spec
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-089
- Pull request #38 is merged. Main is at 4ffd9e9.
- The owner chose the order of the next versions: 2.1 with Italian (#21), 2.2 with the symptom diary (#24), 2.3 with photos (#23). The issues and the capability map now say so. #21 is in progress.
- Decisions of the owner for 2.1, from an interview on 2027-01-02: only Italian, only the iPhone app, and the name stays Ten Minutes. iOS's settings choose the language; the app has no switch. A button at the end of the reading screen switches the titles, the date and the last line for the doctor. Only people with Italian on their iPhone see it, the app remembers the choice for all notes, and a shared note uses it too. The owner checks the Italian himself.
- Tried in a throwaway copy on iOS 26.5: iOS's settings offer both languages for the app, also on an iPhone with only one language, if the app asks for it. An app set to English still sees that the iPhone has Italian. Titles can change while the app runs, and VoiceOver is told their language. All Italian texts fit at the largest text size. On an American iPhone with 12-hour time, the calendar still shows 24 hours and starts the week on Monday.
- Spec: `spec/SPEC-iphone-languages.md` (V2.1, proposed), with a table of all 53 texts and a picture. Written and revised by two fresh spec-writer sessions (Claude Opus 5.6, max).
- GPT-6.3 Astra (xhigh) and Gemini 4 Neon (high) first asked for changes, and both approve the revised version. Main points: what ends the remembered choice, a picture that looked as if the app translated notes, and six better Italian texts.
- Next (planned): the owner approves the spec together with the Italian texts. No plan and no code before that.

## Update U-090
- Timestamp: 2027-01-02T21:32:00Z
- Branch: iphone-languages-spec
- Session ID: 84cc2964-0156-4cfd-9a2c-b2c5267ca5d5 (coordinator)
- Update ID: U-090
- The owner approved `spec/SPEC-iphone-languages.md` (V2.1), with the Italian texts, and asked to go on test-first. So the plan is recorded, but not put to him separately.
- Plan for 2.1 in `tasks/plan.md`, as three parts of #21: IOS-13, use the app in Italian (#39), IOS-14, show the doctor the titles in the other language (#40), and IOS-15, release 2.1 (#41).
- GPT-6.3 Astra (xhigh) and Gemini 4 Neon (high) asked for stricter checks first: messages that only appear when something fails, iOS's calendar on an American iPhone, no stored note touched by a change of the language, and tests that don't depend on each other. Gemini 4 Neon approves the revised plan. GPT-6.3 Astra asked for two more exact sentences, which are in.
- MAI Code 2.1 (dev-ui) is available again and builds IOS-13 in a working copy of its own, on the branch feature/iphone-italian.
- Next (planned): merge the spec and the plan, then review and test IOS-13.

## Final persisted update
- Final update ID: U-090

# Spec Delta: Standalone fixes - V1

Status: implemented

ID: `SPEC-standalone-fixes V1`. Date: 2026-12-29. The owner approved all four
fixes on 2026-12-30.

There is no original spec. The baseline for current behaviour is the
[README](../README.md), [AGENTS.md](../AGENTS.md) and the
[architecture overview](../docs/architecture/overview.md).

## Objective

Fix four small problems in the shipped app. They can ship in any order.

| Fix | Who is affected | How we will know it worked |
| --- | --- | --- |
| FIX-1: HTTPS behind a proxy | People using the app through an HTTPS proxy | The full note workflow works over HTTPS (AC-1.5) |
| FIX-2: Printable symbols | People noting temperatures, doses or prices | Those notes export exactly as typed (AC-2.1) |
| FIX-3: Test the Docker image in CI | Maintainers | All six Docker tests pass in CI (AC-3.1) |
| FIX-4: Delete dialog wording | People deleting a note | The dialog matches the README (AC-4.1) |

## Current Behavior

**FIX-1.** `src/server/appointments.ts` accepts a write only if `Origin` is
`http://` plus the request's `Host`. Behind an HTTPS proxy the browser sends an
`https://` origin. Every write (create, copy, save, delete, fit check, PDF
export) gets 403 "Use the app from its own origin.", even with forwarded headers.

**FIX-2.** `src/server/pdf.ts` prints Latin letters, printable ASCII and
punctuation. It blocks the micro sign and all non-ASCII symbols and numbers,
even those in both bundled Noto Sans fonts. A note with "38.5°C", "50 µg",
"½ tablet" or "£20" can be saved but not exported.

**FIX-3.** `.github/workflows/image.yml` builds the image but never runs it. CI
skips the six acceptance tests that need Docker (one in
`tests/acceptance/tm-08.spec.ts`, five in `tests/acceptance/tm-10.spec.ts`),
because no workflow sets `TM08_DOCKER`, `TM08_IMAGE` or `TM10_IMAGE`. Run
locally, two fail: "the runtime stores a note on mounted /data" and "the
read-only preview saves and reads a note in memory". The image is not at fault.
Docker Desktop opens the port before the app listens and drops the first
connections, but the readiness check in `tm-10.spec.ts` retries only refused
connections. With dropped ones retried too, all six passed four times in a row.

**FIX-4.** The delete dialog in `src/client/App.tsx` says "Older encrypted
homelab backups may still hold a copy." That describes one private installation.

## New Behavior

**FIX-1.** The server accepts a write when `Origin` is exactly `http://` or
`https://` followed by the request's `Host`, including any port. There is no new
setting. Forwarded headers are still not trusted.

The README section "Privacy and deployment limits" says the proxy must pass on
the original `Host` header. Caddy (with an HTTP upstream) and Traefik do so by
default. nginx replaces it and needs `proxy_set_header Host $http_host;`. The
match is exact, so a proxy that adds a port, such as `notes.example:443`, is not
supported.

**FIX-2.** Unicode symbols and numbers also print when both bundled fonts have
the glyph. So do both micro signs, U+00B5 and U+03BC, because pasted text often
contains the Greek letter. The rule applies to all six sections. Still blocked:

- characters the fonts lack, such as ≥, → and emoji
- tabs, non-breaking spaces, separate combining accents and soft hyphens
- Greek and Cyrillic letters other than U+03BC
- U+FFFC and U+FFFD, which stand for missing content

**FIX-3.** The Image workflow runs the six tests against the image it has just
built, for pull requests and for `main`. It fails unless all six run and pass.
The Checks workflow keeps skipping them. The readiness check keeps waiting while
connections are refused or dropped, until `/health` returns 200, the container
exits or the existing 10-second limit passes.

**FIX-4.** The dialog says "Downloaded PDFs and older backups may still hold a
copy."

## Success Criteria

- **AC-0.1** Each behaviour change starts with an automated test that fails
  without it.
- **AC-0.2** All checks in `AGENTS.md` pass. The 80% line and branch coverage
  thresholds stay.
- **AC-0.3** `CHANGELOG.md` lists FIX-1, FIX-2 and FIX-4 under "Unreleased".
- **AC-1.1** All six writes succeed with a matching `http://` or `https://`
  origin, with or without a port.
- **AC-1.2** A missing `Origin`, `null`, or another host, port or scheme still
  gets the same 403, whatever the forwarded headers say.
- **AC-1.3** With an accepted origin, a write whose content type is missing or
  not JSON still gets 415. Reads work as before.
- **AC-1.4** The README covers the `Host` rule, nginx and proxies that add a port.
- **AC-1.5** A browser can create, save, review, export, copy and delete a note
  through a real local HTTPS proxy. This is run once and recorded in the pull
  request, not automated, because it needs a certificate.
- **AC-2.1** Notes with "38.5°C", "50 µg" (either micro sign), "½ tablet" and
  "£20" each export as one page, exactly as typed.
- **AC-2.2** The printable characters are today's plus those FIX-2 describes,
  and no others. Each added character (228 with the current fonts) exports
  exactly as typed.
- **AC-2.3** A note with any blocked character above can be saved but not
  exported. The message is still
  `<section title>: character at position N cannot be printed.`
- **AC-2.4** The live fit check, saved fit and export agree in all six sections.
- **AC-2.5** The one-page limit, length caps and line budgets are unchanged.
- **AC-3.1** The pull request's Image run passes all six tests. The run fails if
  any of them fails, is skipped or does not run.
- **AC-3.2** The two tests that fail today pass on Docker Desktop, which drops
  the first connections. The readiness check still needs a 200 from `/health`.
  It still fails if the container exits, or after 10 seconds.
- **AC-3.3** A policy test fails if the Image workflow loses its pull request or
  `main` trigger, the six tests, the settings that enable them for the image
  just built, or the check for skipped tests.
- **AC-3.4** `AGENTS.md` explains how to run the six tests locally. The README
  sentence about CI matches what CI does.
- **AC-4.1** The dialog shows the new sentence. The word "homelab" no longer
  appears in `src/` or `tests/`.
- **AC-4.2** The rest of the dialog, its buttons and its keyboard behaviour are
  unchanged. Existing tests change only where they quote the old sentence.

## Constraints and Dependencies

- FIX-2 depends on the bundled fonts.
- FIX-3 uses standard GitHub-hosted runners and the existing 15-minute job
  limit. External actions stay pinned to full commit SHAs.

## Boundaries

- **Always:** keep PDF text verbatim and use synthetic notes only.
- **Ask first:** a new setting, other characters or origins, a longer job limit.
- **Never:** a new dependency, database change, telemetry or external service.
  No secrets, image push or deployment in the Image workflow.

## Out of Scope (Deferred)

- Greek and Cyrillic letters: the owner chose symbols only.
- Showing which character is blocked (some are invisible): a separate change.
- Extra fonts for characters such as ≥ or emoji: more than this problem needs.
- A public address or allowed-hosts setting: the owner chose an automatic rule.
- Built-in TLS or authentication: the operator's job, as the README says.
- Code comments that cite private planning documents: not visible to users.
- The iPhone app: covered by [issue #3](https://github.com/azebro/ten-minutes/issues/3).

## Open Questions

None.

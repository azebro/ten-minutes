# Implementation Plan: Ten Minutes for iPhone - V1

Source spec: [`spec/SPEC-iphone-app.md`](../spec/SPEC-iphone-app.md) V1,
approved on 2026-12-30. The plan for the four standalone fixes was completed and
is in the Git history.

Status: completed on 2027-01-01. The tasks were tracked as issues under #3 on the
"Ten Minutes" GitHub project; this file is only the ordered index.

## Overview

Three steps, each usable on the phone when it is finished: write a note and read
it in the room, then My details, then sharing, copying and deleting. The first
TestFlight build comes after the first step, so that the owner can try the app
early.

## Decisions

- **Storage: one small JSON file per note**, and one for My details, written
  atomically in the app's own folder. A damaged file affects one note, deleting
  a note removes its file, and any later way to sync can use the files. SwiftData
  would work too, but it adds a database and migrations that V1 does not need.
- **Shape: a note, one store that loads and saves, and four SwiftUI screens.**
  Nothing more. The store and the text for reading and sharing avoid iPhone-only
  frameworks, so that iPad and Mac can use them later.
- **Accessibility, dark mode and large text belong to every step**, not to a
  final one.
- **Signing details stay in a file on the owner's Mac** that Git ignores.
- **One pull request per step**, on a short-lived branch.

## Tasks

| Order | Task | Criteria | Depends on | How it is verified |
| --- | --- | --- | --- | --- |
| 1 | IOS-1: Write a note and find it again | AC-1.1 to AC-1.4, AC-2.1 to AC-2.8, AC-6.1 to AC-6.5, AC-8.1, AC-8.2 | none | Unit tests, including failed and unreadable storage; screen tests that restart the app |
| 2 | IOS-2: Read it in the room | AC-3.1 to AC-3.5, without My details and Share | IOS-1 | Unit tests for the text; screen tests at standard and largest text size |
| 3 | IOS-3: First TestFlight build | AC-8.3 | IOS-2 | All tests on iOS 26 and iOS 27, then RC-2 on the owner's iPhone |
| 4 | IOS-4: My details | AC-4.1 to AC-4.3, rest of AC-3.1 | IOS-2 | Unit and screen tests, with old and new notes |
| 5 | IOS-5: Share, copy and delete | AC-5.1 to AC-5.5, rest of AC-3.4 | IOS-4 | Unit and screen tests, including failed copies and deletes |
| 6 | IOS-6: Final V1 build | All criteria | IOS-3, IOS-5 | RC-1 to RC-4 on the owner's iPhone |

AC-7.1 to AC-7.4 (accessibility and appearance) apply to every screen in the task
that builds it. IOS-1 also adds the project, the Xcode entries in `.gitignore`
and the commands in `AGENTS.md`.

## Pull Requests

1. Write and read: IOS-1 and IOS-2
2. My details: IOS-4
3. Share, copy and delete: IOS-5

The build number and other release details go into the pull request before each
TestFlight build.

## Checkpoints

- **After each pull request:** all tests pass on iOS 26 and iOS 27, the web
  checks still pass, and two independent reviews are done.
- **After IOS-3:** the owner has tried the app and says what to change before the
  next step.
- **After IOS-6:** every criterion is met, and the app is ready for a real
  appointment.

## What the Owner Does

One short session for IOS-3: create the app in App Store Connect, install the
build from TestFlight, and check on the iPhone that the reading screen stays on.
IOS-6 needs a second one for the full manual check.

## Risks

| Risk | Impact | Answer |
| --- | --- | --- |
| Text is lost when the app closes while it is saving | High | Save at once when the app leaves the screen; tests cover failed saves and a killed app |
| A word that is still being typed is not saved | High | Tests on both iOS versions, with suggested and composed words |
| The TestFlight upload needs an Apple sign-in or approval | IOS-3 waits | IOS-4 and IOS-5 carry on meanwhile |
| Screen tests are slow or unreliable | Slower work | Logic is tested without the screen; screen tests cover only the main paths |

## Open Questions

None.

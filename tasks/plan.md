# Implementation Plan: Ten Minutes for iPhone - 2.0

Source spec: [`spec/SPEC-iphone-appointment.md`](../spec/SPEC-iphone-appointment.md)
V2.0, approved on 2027-01-01. It is the first of the three parts in the
[capability map](../spec/capability-map.md). The plan for V1 was completed and is
in the Git history.

Status: proposed on 2027-01-01. Tasks are tracked as issues under #22 on the
"Ten Minutes" GitHub project; this file is only the ordered index.

## Overview

Five small steps, each usable when it is finished, then one TestFlight build.
Health conditions come first: they are the smallest step and bring the new file
format. The appointment date follows, because it is the biggest step. Then come
the list, the ticks and what was agreed.

## Decisions

- **A note stays one small file.** It gets one more section, an optional
  appointment and its ticks. My details gets one more section. Writing, reading,
  sharing and saving treat new sections like the existing ones.
- **New file format, version 2.** 2.0 reads versions 1 and 2 and writes only 2,
  which 1.0 refuses, as AC-13.3 asks. No file is converted in advance.
- **The appointment is stored as year, month, day, hour and minute,** without a
  time zone, so that 10:30 stays 10:30 everywhere. Opening the calendar never
  changes it; only a choice of the person does.
- **The app's own row for the date, iOS's calendar below it.** Tried on iOS 26.5
  and 27.0: iOS's small date button is only 34 points high and can show
  "05/01/2027", which is easy to misread. So the row says "5 Jan 2027, 10:30", and
  a tap opens iOS's calendar in the same card.
- **Dates and ticks are saved at once.** Text is saved after a short pause, as
  today. A date or a tick must not wait while the person keeps typing.
- **A tick belongs to the words of a question,** not to its place. The app keeps the
  ticked questions and drops a tick as soon as its question is no longer in the
  text. So no change to other lines can move a tick to the wrong question. The same
  question written twice is ticked together.
- **The list follows the day by itself,** at midnight, in another time zone and
  when the app comes back. Day and time zone are passed in where groups and words
  such as "in 6 days" are worked out, so that tests can use any day and place.

## Tasks

| Order | Task | Criteria | Depends on | How it is verified |
| --- | --- | --- | --- | --- |
| 1 | IOS-7: Keep health conditions | AC-11.1, AC-11.2, AC-13.2 without the version number, AC-13.3 for text | none | Unit tests with files as 1.0 stores them: read completely, and unchanged byte for byte until their text changes; screen tests |
| 2 | IOS-8: Give a note an appointment date | AC-9.1 to AC-9.3, AC-9.8 to AC-9.11, dates in AC-12.5, AC-13.1 and AC-13.3 | IOS-7 | Unit tests in several time zones and for clock times that a change to summer time skips; screen tests that add, change and remove a date, with the accessibility check of the open calendar |
| 3 | IOS-9: See what comes next | AC-9.4 to AC-9.7, AC-9.12 | IOS-8 | Unit tests around midnight and in several time zones; a test that the open list regroups when the day changes; a screen test of the three groups |
| 4 | IOS-10: Tick off questions | AC-10.1 to AC-10.5, ticks in AC-12.5, AC-13.1 and AC-13.3 | IOS-7 | Unit tests for questions that are added, changed, split, reordered, deleted, written again, there twice, or changed into one that is already ticked; screen tests with a restart and with failed storage |
| 5 | IOS-11: Write down what was agreed | AC-12.1 to AC-12.4, rest of AC-12.5 | IOS-8, IOS-10 | Unit tests for order and copies; a screen test that taps the button where text already exists, types at once and goes back to the list |
| 6 | IOS-12: Release 2.0 | All criteria, with the version number in AC-13.2 | IOS-9, IOS-11 | The real 1.0 app is updated to 2.0 on iOS 26 and iOS 27 and every note is compared; then RC-1 to RC-4 on the owner's iPhone |

AC-7.1 to AC-7.4 (accessibility and appearance) apply to everything a task adds to
the screen. The tasks run one after the other, because they change the same few
files.

## Pull Requests

One for each task, with its changelog entry. IOS-12 brings the version number and
adds 2.0 to the V1 spec, so that one spec describes the whole app.

## Checkpoints

- **After each pull request:** all tests pass on iOS 26 and iOS 27, the web checks
  still pass, and two independent reviews are done. Then it is merged, as in V1.
- **After IOS-9 and IOS-11:** the owner gets pictures and can ask for changes. The
  work goes on meanwhile.
- **After IOS-12:** every criterion is met, and the app is ready for a real
  appointment.

## What the Owner Does

One short session for IOS-12: update the app from TestFlight and do RC-1 to RC-4.

## Risks

| Risk | Impact | Answer |
| --- | --- | --- |
| The update damages existing notes | High | Tests with files as 1.0 stores them; the real update is tried on both iOS versions before the upload |
| A tick ends up at the wrong question | High | Ticks follow the words, not the place; tests for every kind of change to the text |
| The app shows the wrong day or time | High | Tests around midnight, in other time zones and when the clocks change |
| The cursor does not appear after "Write what was agreed" | Medium | A test types right after the tap, on both iOS versions |
| 2.0 is not ready before build 1.0 (2) stops opening on about 31 March 2027 | High | By mid-March at the latest, the code tagged `ios-v1.0` goes to TestFlight again with a new build number (#19). `main` can't be used for that after IOS-7 |

## Open Questions

Two changes to the approved spec, for the owner to approve with this plan:

- AC-10.5: the same question written twice is ticked together. Before, each had its
  own tick, but when one of them is deleted or pasted, the app could not always
  tell which one.
- The exception for iOS's own calendar, under "What Must Not Change".

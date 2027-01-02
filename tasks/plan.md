# Implementation Plan: Ten Minutes for iPhone - 2.1

Source spec: [`spec/SPEC-iphone-languages.md`](../spec/SPEC-iphone-languages.md)
V2.1, approved on 2027-01-02. It is the second of the four parts in the
[capability map](../spec/capability-map.md). The plan for 2.0 was completed and is
in the Git history.

Status: in progress. Tasks are tracked as issues under #21 on the "Ten Minutes"
GitHub project; this file is only the ordered index.

## Overview

Three small steps: first the whole app in Italian, then the button that shows the
doctor the titles in the other language, then one TestFlight build.

## Decisions

- **One table holds all texts.** The app uses Apple's usual file for translations,
  with the English text as the key. The English texts stay as they are, and a text
  without Italian would show in English.
- **The tests find English that is left over.** The accessibility check already goes
  through all screens. It now runs in Italian too. There it fails if a screen shows
  a text that is not in the Italian table, not a date and not from the test's own
  notes. Another test in Italian shows the messages that only appear when something
  fails. A third one fails if a text in the table has no Italian. Together they also
  cover every later text, as AC-14.12 asks.
- **Every test decides the language itself,** so that it gives the same result on
  every Mac and doesn't depend on what an earlier test has left behind.
- **Dates follow the app's language, not the iPhone's region.** The app decides this
  in one place, for its own dates and for iOS's calendar.
- **The language of the titles is a setting of the app, not part of a note.** So no
  stored note changes, and 2.0 can still read all of them.
- **iOS's own setting is tried in the Settings app,** once on each iOS version before
  the upload. Apple's row for the language can't be tested well from inside the app.

## Tasks

| Order | Task | Criteria | Depends on | How it is verified |
| --- | --- | --- | --- | --- |
| 1 | IOS-13: Use the app in Italian | AC-14.1 to AC-14.10, AC-14.12 | none | A script compares every text with the approved table. Unit tests for Italian dates. The accessibility check in Italian, in light and dark, at the standard and the largest text size, which also finds English that is left over. Screen tests of the messages that only appear when something fails, of iOS's calendar on an American iPhone, and of the language rule: German alone gives English, German with Italian second gives Italian, American English gives UK English and Swiss Italian gives Italian |
| 2 | IOS-14: Show the doctor the titles in the other language | AC-15.1 to AC-15.10 | IOS-13 | Screen tests that switch the titles of a long note with ticks, with and without a date, and share it; that restart, open another note, change the app's language there and back, end the choice with the button, and remove and add Italian. A test of the language that VoiceOver is told for titles, last line and the person's words. The accessibility check of the button in both languages |
| 3 | IOS-15: Release 2.1 | AC-14.11, and all others once more | IOS-14 | The real 2.0 app is updated to 2.1 on iOS 26 and iOS 27. Every file is compared after the update, after each change of the language and after switching the titles. 2.0 then opens what 2.1 has changed. In iOS's Settings, the language is changed on both, right after typing. Then RC-1 to RC-4 on the owner's iPhone |

The tasks run one after the other, because they change the same few files.

## Pull Requests

One for each task, with its changelog entry. IOS-15 brings the version number and
adds 2.1 to `spec/SPEC-iphone-app.md`, so that one spec describes the whole app.

## Checkpoints

- **After each pull request:** all tests pass on iOS 26 and iOS 27, the web checks
  still pass, and two independent reviews are done. Then it is merged, as in 2.0.
- **After IOS-14:** the owner gets pictures and can ask for changes. The work goes on
  meanwhile.
- **After IOS-15:** every criterion is met.

## What the Owner Does

One short session for IOS-15: update the app from TestFlight and check that

- all notes and My details are still there (RC-1),
- the reading screen stays on for two minutes and the list does not (RC-2),
- a shared note arrives complete (RC-3),
- all screens look right in Italian, and VoiceOver reads the titles in the right voice
  in both languages (RC-4).

## Risks

| Risk | Impact | Answer |
| --- | --- | --- |
| An English text is overlooked | Medium | The check in Italian on all screens; the owner looks through the app once |
| Longer Italian words don't fit at the largest text size | Medium | All texts fitted when tried on iOS 26.5; the accessibility check runs in Italian on both iOS versions |
| The change to translated texts breaks something in English | Medium | No existing test is changed to suit the new code, except that it names its language |
| Apple refuses the upload because the file about the stored setting is missing or wrong | Medium | A test checks that the file is in the app, says why the app remembers the setting, and states that the app collects no data. The upload follows right after IOS-14, long before April |
| The tests take longer | Low | Most tests stay in English; only the accessibility check runs completely in both languages |
| 2.1 is not ready before build 2.0 (3) stops opening on about 2 April 2027 | High | By mid-March at the latest, a build of `main` goes to TestFlight in any case ([#19](https://github.com/azebro/ten-minutes/issues/19)) |

## Open Questions

None.

# Spec Delta: Before, during and after the appointment - iPhone 2.0

Status: implemented. The criteria now live in
[SPEC-iphone-app.md](SPEC-iphone-app.md). This file is only kept as the record of
what the owner approved.

ID: `SPEC-iphone-appointment V2.0`. Date: 2027-01-01. Based on the
[capability map](capability-map.md), an interview with the owner on 2027-01-01
and [issue #22](https://github.com/azebro/ten-minutes/issues/22). The owner approved
it on 2027-01-01. Items marked (P) were proposals, approved with the spec.

## Objective

[V1](https://github.com/azebro/ten-minutes/blob/ios-v1.0/spec/SPEC-iphone-app.md)
can't show which appointment is next, what has been asked or what was agreed.
2.0 can, and it adds health conditions. The NHS says: "tick each point off
during your appointment" and "Write down what you discussed and what happens
next" ([source](https://www.nhs.uk/nhs-services/gps/what-to-ask-your-doctor/)).

- **Who it is for:** the owner and one more tester, through internal TestFlight.
- **How we will know it worked:** at a real appointment, the owner finds the note
  at the top, ticks off questions, and leaves with what was agreed written down.

![Sketch of the four screens: list, writing, reading and My details](images/iphone-v2-sketch.png)

The sketch shows intent, not exact pixels. Where they differ, the criteria apply.

## Current Behavior

| V1 criteria that change | Today | Changed by |
| --- | --- | --- |
| AC-1.1, AC-1.4 | The list shows the newest note first, with the day it was started. A new note without text is not kept | AC-9.4 to AC-9.10 |
| AC-2.1, AC-2.3, AC-5.2 | A note has five sections, and a copy has all its text | AC-12.1, AC-12.5 |
| AC-2.5 to AC-2.7, AC-3.4 | Saving is measured from the last keystroke. Only the writing screen and My details say "Not saved" and offer "Try again". The reading screen has only two controls, Back and Share | AC-10.1, AC-12.3, AC-13.1 |
| AC-3.1, AC-3.2, AC-5.1, AC-5.3 | The writing screen, reading, sharing and the question before deleting show the day the note was started. Sharing has everything that reading shows, in the same order: the sections, medicines, allergies, then "Patient's own notes. Not medical advice." | AC-9.8, AC-9.9, AC-10.1, AC-11.2, AC-12.1, AC-12.3 |
| AC-4.1, AC-4.2 | My details holds medicines and allergies, which every note shows when read or shared | AC-11.1, AC-11.2 |

## Success Criteria

### 9. Appointment date and list

- **AC-9.1** A note can have an appointment date and time. They are optional and
  are set together on the writing screen.
- **AC-9.2 (P)** There, above the sections, the row "Appointment" offers "Add date
  and time". It starts at the next full hour: at 14:00 that is 15:00, and at 23:15
  it is 00:00 on the next day. Then the row shows both, and they can be changed,
  or removed together.
- **AC-9.3 (P)** Any date can be chosen, also a past one for an older note.
- **AC-9.4** The list has the groups "Upcoming", "No date yet" and "Past", in this
  order. Every note without a date, also from V1, is in "No date yet".
- **AC-9.5** An appointment is in "Upcoming" until its day ends, then in "Past".
- **AC-9.6 (P)** "Upcoming" shows the soonest appointment first, "No date yet" the
  newest note, and "Past" the latest appointment. Empty groups have no heading.
- **AC-9.7** In the list, an upcoming appointment says in plain words how far away
  it is, such as "in 6 days". It counts whole calendar days, never weeks or hours:
  "in 2 days", "tomorrow", then "today" all day, even after the appointment (P).
- **AC-9.8** Reading and sharing show the appointment's date and 24-hour time, such
  as "3 Sep 2026, 14:00", instead of the day the note was started. The list, the
  title of the writing screen and the question before deleting do the same (P).
- **AC-9.9** Without a date, they all say "Started 1 Jan 2027", also the shared
  text (P). The question before deleting still shows the first words or "No text".
- **AC-9.10 (P)** A note with a date but no text is kept and shown as "No text".
- **AC-9.11 (P)** The date and time stay as entered when the phone is in another
  time zone or the clocks change: 10:30 stays 10:30.
- **AC-9.12 (P)** Groups and words like "in 6 days" follow the phone's current
  calendar day. They are right whenever the list is shown, also after midnight or
  in another time zone while the app stayed open.

### 10. Ticking off questions

- **AC-10.1** When reading, each line of "Questions I want to ask" is one question
  with a circle to tick, in the same order. A line ends where the person started a
  new one, not where the screen wraps it. Ticks are not shared.
- **AC-10.2 (P)** A question is shown exactly as it was written. A blank line has
  no circle and stays blank. The circle and its question are one touch target.
- **AC-10.3 (P)** Ticking does not open the keyboard or move the text. VoiceOver
  says the question and whether it is ticked, also right after that changes.
- **AC-10.4** A tick stays until the person removes it or changes that question.
  Changes to other lines do not matter.
- **AC-10.5 (P)** A tick belongs to the words of a question. It is gone as soon as
  no line has these words any more, also if the question is written again later. If
  the same question is there twice, both are ticked together.

### 11. Health conditions

- **AC-11.1** My details has a new field, "My health conditions". Its hint is
  "Such as asthma or high blood pressure", and automatic correction is off (P).
- **AC-11.2** Every note, also a past one, is read and shared with the current
  conditions, medicines and allergies. They come in this order everywhere (P).

### 12. What was agreed

- **AC-12.1** The new section "What was agreed", for what the doctor said, comes
  after "What I'd like to leave with" and, when read or shared, before My details.
- **AC-12.2 (P)** Its hint is "What the doctor said, and what happens next".
- **AC-12.3** At the end of the reading screen, below all text, the button "Write
  what was agreed" opens the writing screen at that section.
- **AC-12.4 (P)** The cursor is then at the end of the text in that section, and
  with VoiceOver the focus is there too. Back then leads to the list.
- **AC-12.5** A copy starts without the date, the ticks and "What was agreed".

### 13. Storage and release

- **AC-13.1 (P)** Dates and ticks are stored within one second of a change, and
  otherwise like text (AC-2.4 to AC-2.8). If a tick can't be stored, the reading
  screen says "Not saved" and offers "Try again", as when writing (AC-2.7). It
  never says "Saved", so that nothing distracts while reading.
- **AC-13.2 (P)** The app version is 2.0. It reads every note and My details from
  V1 with all text and dates, and updating alone does not change their files.
- **AC-13.3 (P)** Version 1.0 says that it can't read what 2.0 has changed, and
  leaves it as it is, even if only a date or a tick is new.

## What Must Not Change

Everything else in V1 and the web app, above all the person's own words exactly
as typed, the one text field for all questions, how text is saved, large print,
the screen that stays on, no network and no iCloud. AC-7.1 to AC-7.4 cover every
new control.

One exception, approved with the plan: iOS's own calendar, which opens to choose
the date.

- Its month arrows are 43 by 38 points instead of 44 by 44 (AC-7.3). Swiping changes
  the month too.
- Its text grows only partly with the text size (AC-7.2).
- Found while building, accepted on 2027-01-02: its weekday names in light mode
  (3.4 to 1) and today's number in dark mode (4 to 1) have less contrast than 4.5
  to 1 (AC-7.3). VoiceOver says the weekday with each day.

## Testing Strategy

As in V1, with special care for the change of day, other time zones, the change
to summer time, and files written by 1.0. The manual checks for this build are
RC-1 to RC-3 as in V1, with 2.0 installed over 1.0, and RC-4 (VoiceOver) for the
new tasks: set a date, tick a question, write what was agreed.

## Constraints and Dependencies

- **TestFlight.** Build 1.0 (2) stops opening on about 31 March 2027. Uploading
  2.0 in time also settles [#19](https://github.com/azebro/ten-minutes/issues/19).
- **No way back.** Going back to 1.0 after using 2.0 is not supported (AC-13.3).

## Boundaries

As in V1. Approval of this spec covers the new fields named here, and no others.

## Out of Scope (Deferred)

- Photos (2.1), a symptom diary (2.2) and more languages (#21).
- Reminders, calendar entries, a large countdown and repeating appointments.
- Dragging questions, ticks in other sections, and the doctor's name or the place.
- A record of the medicines a person took at the time of a past appointment.

## Open Questions

None.

# Spec: Ten Minutes for iPhone - 2.0

Status: implemented

ID: `SPEC-iphone-app V2.0`. The owner approved V1 on 2026-12-30
([issue #3](https://github.com/azebro/ten-minutes/issues/3)) and 2.0 on 2027-01-01
([issue #22](https://github.com/azebro/ten-minutes/issues/22)). No open questions.

## Objective

A small iPhone app to prepare for a GP appointment, read the notes from the screen
in the room, tick off questions and write down what was agreed. The last two are
[NHS advice](https://www.nhs.uk/nhs-services/gps/what-to-ask-your-doctor/).

- **Who it is for:** the owner and one more tester, through internal TestFlight.
- **How we will know it worked:** the owner prepares a real appointment in the app,
  finds the note at the top of the list, reads from it in the room without needing
  paper, ticks off questions, and leaves with what was agreed written down.

![Sketch of the four screens: list, writing, reading and My details](images/iphone-v2-sketch.png)

## Tech Stack and Project Structure

- Swift and SwiftUI, built with Xcode 27, for iPhones with iOS 26 or later. All of
  them, from iPhone 11, can also run iOS 27. Tests use Swift Testing and XCTest.
- No third-party packages. Each note is a small file, and so is My details.
- App: `ios/TenMinutes/`. Unit tests: `ios/TenMinutesTests/`. Screen tests:
  `ios/TenMinutesUITests/`. Commands: [AGENTS.md](../AGENTS.md#iphone-app).
- The code follows Apple's Swift API Design Guidelines and swift-format's default
  settings. Comments explain why, not what. All text in the app is UK English.

## Testing Strategy

- Each behaviour starts with a failing test. Special care goes to the change of day,
  other time zones, the change to summer time, and files written by 1.0.
- Unit tests cover the logic, including failed storage and unreadable notes.
- Screen tests cover writing, reading, restarting and Apple's accessibility audit of
  all four screens, in light and dark, at the standard and the largest text size.
- Manual check on a real iPhone, once per TestFlight build:
  - **RC-1** The build installs over the last one (2.0 over 1.0) and keeps all notes
    and My details exactly.
  - **RC-2** With Auto-Lock at 30 seconds, the reading screen stays on for two
    minutes. The list does not.
  - **RC-3** A note sent through the share menu arrives complete.
- **RC-4** Once for 1.0, every task works with VoiceOver. Once for 2.0, the new
  tasks do: set a date, tick a question, write what was agreed.

## Success Criteria

Where the sketch differs, the criteria apply. "Blank" means no text, or only spaces
and line breaks. Criteria keep their numbers; groups 9 to 13 came with 2.0.

### 1. List

- **AC-1.1** The list shows each note's date and the first words of its main
  concern, as in AC-9.4 to AC-9.9. A copy counts as started on the day it was made.
- **AC-1.2** If the main concern is blank, the list uses the first section that is
  not, or says "No text".
- **AC-1.3** "New appointment", or choosing a note, opens the writing screen. "Read"
  there opens the reading screen.
- **AC-1.4** A new note that is left blank and without a date is not kept. A note
  that is emptied later stays, as "No text".

### 2. Writing and saving

| Section | Hint |
| --- | --- |
| My main concern today | The one thing you most want help with |
| What's happening and since when | When it started, how often, what changes it |
| What I've already tried | Medicines, rest, heat or ice. Did anything help? |
| Questions I want to ask | The one that matters most first |
| What I'd like to leave with | A test, a plan, or just an answer |
| What was agreed | What the doctor said, and what happens next |

- **AC-2.1** A note has exactly these sections, in this order. None is mandatory.
- **AC-2.2** A section shows its hint until something is typed. Hints never appear
  when reading or sharing.
- **AC-2.3** Text of any length (tested with 10,000 characters) and with any
  characters, including emoji and line breaks, is stored, read, shared and copied
  (see AC-12.5) exactly as it stands in the field, even a word still being typed.
- **AC-2.4** Notes and My details save as the person types. There is no Save button.
- **AC-2.5** While the app is in use, text is stored within one second of the last
  keystroke, and at once when the app leaves the screen or the phone is locked. It
  is still there after the app is closed or iOS ends it.
- **AC-2.6** When writing, "Saved" appears within one second of the last keystroke,
  once everything on the screen is stored, and never before that.
- **AC-2.7** If storing fails, the writing screen or My details says "Not saved" and
  offers "Try again". The text is kept, also when the person opens another screen.
  The app also tries again after the next change and when it is opened again.
- **AC-2.8** The latest text always wins. An earlier save never replaces it, and
  reading and sharing use it even if it is not saved yet.

### 3. Reading

- **AC-3.1** Reading shows the note's date (AC-9.8, AC-9.9), the sections, then the
  fields of My details, in one scroll. Blank ones are left out, with their titles.
- **AC-3.2** Reading and sharing end with "Patient's own notes. Not medical advice."
  On the reading screen, only "Write what was agreed" (AC-12.3) is below that.
- **AC-3.3** Reading text is larger than writing text: at least 22 points at the
  standard text size.
- **AC-3.4** The reading screen has only these controls: Back, Share, the circles
  (AC-10.1), "Write what was agreed" (AC-12.3) and, if something is not saved, "Try
  again" (AC-13.1). The keyboard never opens there.
- **AC-3.5** The phone stays awake while the reading screen is open, then sleeps as
  usual.

### 4. My details

- **AC-4.1** My details opens from the list. It has three fields for free text: "My
  health conditions" (AC-11.1), "My current medicines" (hint: "Name, dose and how
  often") and "My allergies" (hint: "What you react to, and what happens").
- **AC-4.2** Every note is read and shared with the latest My details (AC-11.2).
- **AC-4.3** Automatic correction is off in My details, because it can change the
  name of a medicine. Elsewhere the iPhone's keyboard settings apply.

### 5. Sharing, copying and deleting

- **AC-5.1** Share opens the iPhone's share menu with plain text: everything the
  reading screen shows of the note, in the same order, but no ticks (AC-10.1).
- **AC-5.2** Copy, in the list, makes a new note with the same text, except "What
  was agreed" (AC-12.5), and opens it for writing. The original does not change.
- **AC-5.3** Delete, in the list, first shows the note's date and first words
  (AC-9.8, AC-9.9), then warns: "This appointment will be deleted permanently.
  Copies made from it are not affected. Notes you have shared and older backups may
  still hold a copy." "Cancel" changes nothing.
- **AC-5.4** After "Delete permanently" the note is no longer in the app or its
  stored data, also after a restart.
- **AC-5.5** If copying or deleting fails, the app says so and nothing changes.

### 6. Storage and privacy

- **AC-6.1** Unless shared, all text stays on the iPhone and in its backups, if
  those are turned on. The list says so. Stored files are not excluded from backups.
- **AC-6.2** The app has no iCloud capability and makes no network requests.
- **AC-6.3** The app never lowers iOS's standard file protection for stored text.
- **AC-6.4** If stored text cannot be read when the app starts, for example after an
  update, the app says so and never overwrites or deletes it.
- **AC-6.5** Each note has a permanent unique ID, and the dates it was created and
  last changed.

### 7. Accessibility and appearance

- **AC-7.1** With VoiceOver, every control and field has a name, section titles are
  headings, and "Not saved" is announced.
- **AC-7.2** Text follows the iPhone's text size, up to the largest accessibility
  size. Nothing overlaps or is cut off, except the first words in the list.
- **AC-7.3** Touch targets are at least 44 by 44 points. Text contrast, hints
  included, is at least 4.5 to 1 in light and dark.
- **One exception:** iOS's own calendar for choosing the date. Its text grows only
  partly. Its month arrows are 43 by 38 points; swiping changes the month too. Found
  while building: its weekday names in light mode (3.4 to 1) and today's number in
  dark mode (4 to 1) have less contrast; VoiceOver says the weekday with each day.
- **AC-7.4** Every screen follows the iPhone's light or dark setting. Light uses the
  colours in `src/client/tokens.css`; dark has its own, as the web app has none.

### 8. Repository and release

- **AC-8.1** The web app and existing workflows do not change, and all checks in
  `AGENTS.md` still pass.
- **AC-8.2** The repository holds no signing identity, team ID, certificate, secret
  or Xcode user data. Git ignores the files that would contain them.
- **AC-8.3** The name under the icon is "Ten Minutes" and the app identifier is
  `io.github.azebro.ten-minutes`. Each TestFlight build passes all tests on iOS 26
  and iOS 27, then the manual check.

### 9. Appointment date and list

- **AC-9.1** A note can have an appointment date and time. They are optional and are
  set together on the writing screen.
- **AC-9.2** There, above the sections, the row "Appointment" offers "Add date and
  time". It starts at the next full hour: at 14:00 that is 15:00, and at 23:15 it is
  00:00 on the next day. Then the row shows both, and they can be changed, or
  removed together.
- **AC-9.3** Any date can be chosen, also a past one for an older note.
- **AC-9.4** The list has the groups "Upcoming", "No date yet" and "Past", in this
  order. Every note without a date, also from 1.0, is in "No date yet".
- **AC-9.5** An appointment is in "Upcoming" until its day ends, then in "Past".
- **AC-9.6** "Upcoming" shows the soonest appointment first, "No date yet" the
  newest note, and "Past" the latest appointment. Empty groups have no heading.
- **AC-9.7** In the list, an upcoming appointment says in plain words how far away
  it is, such as "in 6 days". It counts whole calendar days, never weeks or hours:
  "in 2 days", "tomorrow", then "today" all day, even after the appointment.
- **AC-9.8** Reading and sharing show the appointment's date and 24-hour time, such
  as "3 Sep 2026, 14:00", instead of the day the note was started. The list, the
  title of the writing screen and the question before deleting do the same.
- **AC-9.9** Without a date, they all say "Started 1 Jan 2027", also the shared
  text. The question before deleting still shows the first words or "No text".
- **AC-9.10** A note with a date but no text is kept and shown as "No text".
- **AC-9.11** The date and time stay as entered when the phone is in another time
  zone or the clocks change: 10:30 stays 10:30.
- **AC-9.12** Groups and words like "in 6 days" follow the phone's current calendar
  day. They are right whenever the list is shown, also after midnight or in another
  time zone while the app stayed open.

### 10. Ticking off questions

- **AC-10.1** When reading, each line of the text field "Questions I want to ask" is
  one question with a circle to tick, in the same order. A line ends where the
  person started a new one, not where the screen wraps it. Ticks are not shared.
- **AC-10.2** A question is shown exactly as it was written. A blank line has no
  circle and stays blank. The circle and its question are one touch target.
- **AC-10.3** Ticking does not open the keyboard or move the text. VoiceOver says
  the question and whether it is ticked, also right after that changes.
- **AC-10.4** A tick stays until the person removes it or changes that question.
  Changes to other lines do not matter.
- **AC-10.5** A tick belongs to the words of a question. It is gone as soon as no
  line has these words any more, also if the question is written again later. If the
  same question is there twice, both are ticked together.

### 11. Health conditions

- **AC-11.1** My details has the field "My health conditions". Its hint is "Such as
  asthma or high blood pressure", and automatic correction is off.
- **AC-11.2** Every note, also a past one, is read and shared with the current
  conditions, medicines and allergies. They come in this order everywhere.

### 12. What was agreed

- **AC-12.1** The section "What was agreed", for what the doctor said, comes after
  "What I'd like to leave with" and, when read or shared, before My details.
- **AC-12.2** Its hint is "What the doctor said, and what happens next".
- **AC-12.3** At the end of the reading screen, below all text, the button "Write
  what was agreed" opens the writing screen at that section.
- **AC-12.4** The cursor is then at the end of the text in that section, and with
  VoiceOver the focus is there too. Back then leads to the list.
- **AC-12.5** A copy starts without an appointment date, ticks or "What was agreed".

### 13. Storage and release

- **AC-13.1** Dates and ticks are stored within one second of a change, and
  otherwise like text (AC-2.4 to AC-2.8). If a tick can't be stored, the reading
  screen says "Not saved" and offers "Try again", as when writing (AC-2.7). It never
  says "Saved", so that nothing distracts while reading.
- **AC-13.2** The app version is 2.0. It reads every note and My details from 1.0
  with all text and dates, and updating alone does not change their files.
- **AC-13.3** Version 1.0 says that it can't read what 2.0 has changed, and leaves
  it as it is, even if only a date or a tick is new.

## Constraints and Boundaries

- **iCloud.** Apple restricts health information in iCloud, even if encrypted:
  [developer agreement, section 3.3.3(D)](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/#d333)
  and [App Review Guideline 5.1.3(ii)](https://developer.apple.com/app-store/review/guidelines/#5.1.3).
  The agreement's wording is broader than iCloud, so read it again before any public
  release. Possible later routes for sync are Apple's written permission, a file the
  person saves, AirDrop, or the person's own server. This is not legal advice.
- **Backups.** With iCloud Backup on, the iPhone's own backup copies the notes to
  iCloud. The person can turn that off for this app in Settings.
- **TestFlight.** The owner uploads builds from their Mac. Testers must be in the
  owner's App Store Connect team; Apple does not review the builds. A build stops
  opening 90 days after upload: the notes stay on the phone, but need a newer build
  by then. Deleting the app deletes them. Unlike the app, TestFlight
  [collects crash and usage information](https://www.apple.com/legal/privacy/data/en/test-flight/).
- **No way back.** Going back to 1.0 after using 2.0 is not supported (AC-13.3).
- **Name.** App Store Connect needs a unique name, so the record may have a suffix.
  A public release may need a new one, as another developer has a similar name.
- **Always:** synthetic notes in tests, previews and screenshots, never real ones.
- **Ask first:** new dependencies, network use, new fields, changes to the web app.
- **Never:** iCloud, analytics, health advice, AI content, or secrets in Git.

## Out of Scope (Deferred)

- [Later](capability-map.md): photos (2.1), a diary (2.2) and more languages (#21).
- Sync: Apple's rules. AC-6.5 only prepares for it.
- iPad and Mac: later. The app avoids choices that would block them.
- Face ID lock with stricter file protection, which blocks saving while the phone is
  locked. The iPhone's own lock and standard encryption are enough for now.
- Reminders, calendar entries, a large countdown and repeating appointments.
- Ranking or dragging questions, ticks in other sections, severity and charts.
- The doctor's name, the place, and the medicines at the time of a past appointment.
- Import from the web app, and a PDF, because the owner reads from the phone.
- A GitHub workflow for the iPhone app: tests run on the owner's Mac for now.

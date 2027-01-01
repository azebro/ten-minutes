# Spec: Ten Minutes for iPhone - V1

Status: implemented

ID: `SPEC-iphone-app V1`. Date: 2026-12-30. Based on
[issue #3](https://github.com/azebro/ten-minutes/issues/3) and an interview with
the owner, who approved it on 2026-12-30. Items marked (P) were proposals,
approved with the spec.

## Objective

A small iPhone app to prepare for a GP appointment and read the notes from the
screen in the room.

- **Who it is for:** the owner only, through internal TestFlight.
- **How we will know it worked:** the owner prepares a real appointment in the
  app and reads from it in the room, without needing paper.

![Sketch of the four screens: list, writing, reading and My details](images/iphone-v1-sketch.png)

The sketch shows intent, not exact pixels. Where they differ, the criteria
apply.

### Differences from issue #3

| Issue #3 asked for | V1 |
| --- | --- |
| One-page PDF | Dropped: the owner reads from the phone |
| iCloud storage and synchronisation | Deferred: Apple's rules |
| Visible sync states and conflict handling | Not needed without sync |
| Create, edit, review, reopen, copy and delete notes | Stays; reading replaces review |
| Own words only; no server, medical advice, AI content or telemetry | Stays |

## Tech Stack

- Swift and SwiftUI, built with Xcode 27, for iPhones with iOS 26 or later.
- Storage uses only what iOS provides, chosen in the plan. No third-party
  packages (P).
- Swift Testing, XCTest and swift-format, which come with Xcode.

## Commands

Run from the repository root, once the project exists.

```sh
xcodebuild build -project ios/TenMinutes.xcodeproj -scheme TenMinutes \
  -destination 'generic/platform=iOS Simulator'
xcodebuild test -project ios/TenMinutes.xcodeproj -scheme TenMinutes \
  -destination 'platform=iOS Simulator,name=iPhone 17,OS=26.5' \
  -destination 'platform=iOS Simulator,name=iPhone 17,OS=27.0'
xcrun swift-format lint --strict --recursive ios
```

## Project Structure

```text
ios/TenMinutes.xcodeproj    Xcode project with a shared scheme
ios/TenMinutes/             App code, colours and icon
ios/TenMinutesTests/        Unit tests
ios/TenMinutesUITests/      Screen and accessibility tests
```

## Code Style

Follow Apple's Swift API Design Guidelines and swift-format's default settings.
Comments explain why, not what. All text in the app is UK English.

## Testing Strategy

- Each behaviour starts with a failing test. Tests run on the owner's Mac, on
  iOS 26 and iOS 27.
- Unit tests cover the logic, including failed storage and unreadable notes.
- Screen tests cover writing, reading, restarting and Apple's accessibility
  audit of all four screens, in light and dark, at the standard and the largest
  text size.
- Manual check on a real iPhone, once per TestFlight build:
  - **RC-1** The build installs over the last one and keeps all notes and
    My details exactly.
  - **RC-2** With Auto-Lock at 30 seconds, the reading screen stays on for two
    minutes. The list does not.
  - **RC-3** A note sent through the share menu arrives complete.
- **RC-4 (P)** Once for V1: every task works with VoiceOver.

## Success Criteria

"Blank" means no text, or only spaces and line breaks.

### 1. List

- **AC-1.1 (P)** The list shows each note's creation date and the first words of
  its main concern, newest first. A copy has the date it was made.
- **AC-1.2 (P)** If the main concern is blank, the list uses the first section
  that is not, or says "No text".
- **AC-1.3 (P)** "New appointment", or choosing a note, opens the writing
  screen. "Read" there opens the reading screen.
- **AC-1.4 (P)** A new note that is left blank is not kept. A note that is
  emptied later stays, as "No text".

### 2. Writing and saving

| Section | Hint (P) |
| --- | --- |
| My main concern today | The one thing you most want help with |
| What's happening and since when | When it started, how often, what changes it |
| What I've already tried | Medicines, rest, heat or ice. Did anything help? |
| Questions I want to ask | The one that matters most first |
| What I'd like to leave with | A test, a plan, or just an answer |

- **AC-2.1** A note has exactly these sections, in this order. None is mandatory
  (P).
- **AC-2.2** A section shows its hint until something is typed. Hints never
  appear when reading or sharing.
- **AC-2.3** Text of any length (tested with 10,000 characters) and with any
  characters, including emoji and line breaks, is stored, read, shared and
  copied exactly as it stands in the field. That includes a word that is still
  being typed.
- **AC-2.4** Notes and My details save as the person types. There is no Save
  button.
- **AC-2.5 (P)** While the app is in use, text is stored within one second of
  the last keystroke, and at once when the app leaves the screen or the phone is
  locked. It is still there after the app is closed or iOS ends it.
- **AC-2.6 (P)** "Saved" appears within one second of the last keystroke, once
  all text on the screen is stored, and never before that.
- **AC-2.7 (P)** If storing fails, the writing screen or My details says "Not
  saved" and offers "Try again". The text is kept, also when the person moves to
  another screen. The app also tries again after the next change and when it is
  opened again.
- **AC-2.8 (P)** The latest text always wins. An earlier save never replaces it,
  and reading and sharing use it even if it is not saved yet.

### 3. Reading

- **AC-3.1** Reading shows the creation date, the sections, then
  "My current medicines" and "My allergies", in one scroll. Blank ones are left
  out, with their titles (P).
- **AC-3.2 (P)** Reading and sharing end with "Patient's own notes. Not medical
  advice."
- **AC-3.3 (P)** Reading text is larger than writing text: at least 22 points at
  the standard text size.
- **AC-3.4** The reading screen has only two controls, Back and Share. The
  keyboard never opens.
- **AC-3.5** The phone stays awake while the reading screen is open, then sleeps
  as usual.

### 4. My details

- **AC-4.1** My details opens from the list. It holds "My current medicines" and
  "My allergies" as free text.
- **AC-4.2** Every note, old or new, shows the latest medicines and allergies
  when read or shared.
- **AC-4.3 (P)** Automatic correction is off in My details, because it can
  change the name of a medicine. Elsewhere the iPhone's keyboard settings apply.

### 5. Sharing, copying and deleting

- **AC-5.1** Share opens the iPhone's share menu with plain text: everything the
  reading screen shows, in the same order.
- **AC-5.2** Copy, in the list, makes a new note with the same text and opens it
  for writing. The original does not change.
- **AC-5.3** Delete, in the list, first shows the note's date and first words,
  then warns: "This appointment will be deleted permanently. Copies made from it
  are not affected. Notes you have shared and older backups may still hold a
  copy." "Cancel" changes nothing.
- **AC-5.4 (P)** After "Delete permanently" the note is no longer in the app or
  its stored data, also after a restart.
- **AC-5.5** If copying or deleting fails, the app says so and nothing changes.

### 6. Storage and privacy

- **AC-6.1** Unless shared, all text stays on the iPhone and in its backups, if
  those are turned on. The list says so. Stored files are not excluded from
  backups.
- **AC-6.2** The app has no iCloud capability and makes no network requests.
- **AC-6.3 (P)** The app never lowers iOS's standard file protection for stored
  text.
- **AC-6.4 (P)** If stored text cannot be read when the app starts, for example
  after an update, the app says so and never overwrites or deletes it.
- **AC-6.5** Each note has a permanent unique ID, and the dates it was created
  and last changed.

### 7. Accessibility and appearance

- **AC-7.1** With VoiceOver, every control and field has a name, section titles
  are headings, and "Not saved" is announced.
- **AC-7.2** Text follows the iPhone's text size, up to the largest
  accessibility size. Nothing overlaps or is cut off, except the first words in
  the list.
- **AC-7.3** Touch targets are at least 44 by 44 points. Text contrast, hints
  included, is at least 4.5 to 1 in light and dark.
- **AC-7.4 (P)** Every screen follows the iPhone's light or dark setting. Light
  uses the colours in `src/client/tokens.css`; dark needs new ones, as the web
  app has none.

### 8. Repository and release

- **AC-8.1 (P)** The web app and existing workflows do not change, and all
  checks in `AGENTS.md` still pass.
- **AC-8.2 (P)** The repository holds no signing identity, team ID, certificate,
  secret or Xcode user data. Git ignores the files that would contain them.
- **AC-8.3** The name under the icon is "Ten Minutes" and the app identifier is
  `io.github.azebro.ten-minutes`. Each TestFlight build passes all tests on
  iOS 26 and iOS 27, then the manual check.

## Constraints and Dependencies

- **iCloud.** Apple's
  [developer agreement, section 3.3.3(D)](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/#d333)
  and [App Review Guideline 5.1.3(ii)](https://developer.apple.com/app-store/review/guidelines/#5.1.3)
  restrict health information in iCloud, with no exception for encrypted data.
  The agreement's wording is broader than iCloud, so read it again before any
  public release. Possible later routes for sync are Apple's written permission,
  a file the person saves, AirDrop, or the person's own server. This is not
  legal advice.
- **Backups.** With iCloud Backup on, the iPhone's own backup copies the notes
  to iCloud. The person can turn that off for this app in Settings.
- **TestFlight.** The owner uploads builds from their Mac (P). Testers must be
  in the owner's App Store Connect team; Apple does not review the builds. A
  build stops opening 90 days after upload. The notes stay on the phone, but
  need a newer build, which must be ready by then. Deleting the app deletes
  them. TestFlight itself
  [collects crash and usage information](https://www.apple.com/legal/privacy/data/en/test-flight/);
  the app adds none.
- **Name.** App Store Connect needs a unique name, so the record may need a
  suffix. A public release may need a different name, because another developer
  has a similar one.
- **iOS versions.** Every iPhone that can run iOS 26, from iPhone 11, can also
  run iOS 27.
- **Repository.** The website publishes `docs/`, not `spec/`.

## Boundaries

- **Always:** text exactly as it stands in the field; synthetic notes in tests,
  previews and screenshots.
- **Ask first:** a new dependency, any network use, any new field, any change to
  the web app.
- **Never:** iCloud or CloudKit, analytics, health advice, real notes or secrets
  in the repository.

## Out of Scope (Deferred)

- Sync: Apple's rules. AC-6.5 only prepares for it.
- iPad and Mac: later. V1 avoids choices that would block them.
- Face ID lock, with stricter file protection: the iPhone's own lock and iOS's
  standard encryption are enough for now. The stricter level blocks saving while
  the phone is locked.
- Appointment date with a countdown, ranked or ticked questions, symptom log,
  severity, charts and photos: not needed for a first real appointment.
- Import from the web app: V1 starts with new notes.
- A GitHub workflow for the iPhone app: tests run on the owner's Mac for now.

## Open Questions

None.

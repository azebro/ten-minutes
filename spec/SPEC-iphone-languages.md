# Spec Delta: Italian, and titles for the doctor - iPhone 2.1

Status: approved

ID: `SPEC-iphone-languages V2.1`. Date: 2027-01-02. Based on the
[capability map](capability-map.md), what was settled with the owner on 2027-01-02
and [issue #21](https://github.com/azebro/ten-minutes/issues/21). The owner approved
it on 2027-01-02, with the Italian texts. Items marked (P) were proposals, approved
with the spec. After a number, (P) covers the whole criterion; at the end of a
sentence, only that sentence.

## Objective

[2.0](SPEC-iphone-app.md) is only in English. 2.1 adds Italian. The person and the
doctor may not read the same language, so a button on the reading screen shows the
titles in the other one. The app never translates what the person wrote.

- **Who it is for:** the owner and one more tester, through internal TestFlight,
  when they or their doctor read Italian.
- **How we will know it worked:** with the app in Italian, the owner prepares for an
  appointment without meeting an English text of the app. One tap then gives the
  note English titles, for a doctor who does not read Italian.

![The app in Italian: list, writing screen, My details, the question before
deleting, and one note written in English, before and after its titles are
switched](images/iphone-languages-sketch.png)

The picture shows intent, not exact pixels. Where they differ, the criteria apply.

## Current Behavior

| 2.0 criteria that change | Today | Changed by |
| --- | --- | --- |
| All that quote a text or a date, such as AC-2.1, AC-5.3 and AC-9.7 to AC-9.9; also "All text in the app is UK English" under Tech Stack | The app's texts and dates, and iOS's calendar for choosing a date, are in UK English, whatever the iPhone is set to | AC-14.1 to AC-14.7 |
| AC-3.1, AC-3.2, AC-5.1, AC-9.8, AC-9.9 | Reading and sharing always show the titles, the date and the last line in English | AC-15.1 to AC-15.8 |
| AC-3.2, AC-3.4, AC-12.3 | "Write what was agreed" is the last thing on the reading screen. The only other controls are Back, Share, the circles and, if saving fails, "Try again" | AC-15.1 |
| AC-7.1 | VoiceOver reads the titles with the voice the iPhone is set to | AC-15.9 |
| AC-13.2 | The app version is 2.0, and it reads what 1.0 has stored | AC-14.11 |

## Success Criteria

### 14. The app in Italian

- **AC-14.1** Only Italian is added. The app's name stays "Ten Minutes".
- **AC-14.2 (P)** When the app is in Italian, all of its own texts are exactly those
  in the [table](#italian-texts): titles, hints, buttons, messages, dates and what
  VoiceOver says. They address the person with "tu", as iOS does. Only titles that
  the person has switched are in English (AC-15.3).
- **AC-14.3** iOS decides the app's language. There is no switch in the app, but
  iOS's Settings lets the person choose a language for this app alone.
- **AC-14.4 (P)** Without such a choice, it is the first language in the iPhone's
  list that the app has, otherwise UK English. So an iPhone in German with Italian
  second shows Italian, and one that is only in German shows English. English of any
  country gives UK English, and Italian of any country gives Italian.
- **AC-14.5 (P)** Settings offers both languages, under Apps > Ten Minutes, on every
  iPhone, also on one with a single language. iOS restarts the app after a change.
  Text that was just typed is still there, as in AC-2.5.
- **AC-14.6 (P)** Dates are Italian too, such as "7 gen 2027, 10:30", "Creato: 30
  dic 2026", "oggi", "domani" and "tra 6 giorni". The colon is there because "il"
  would be wrong before 8 and 11. In both languages, the app uses the 24-hour clock
  and weeks start on Monday, whatever region the iPhone is set to.
- **AC-14.7 (P)** iOS's calendar for choosing the date names months and weekdays in
  the app's language. The share menu and the keyboard stay as iOS sets them.
- **AC-14.8** The app never translates or changes what the person wrote.
- **AC-14.9 (P)** When the app is in English, every text, date and screen is as in
  2.0, apart from the new button and what it switches.
- **AC-14.10 (P)** AC-7.1 to AC-7.4, with the exception for iOS's calendar, also hold
  in Italian and for the new button, up to the largest text size, in light and dark.
- **AC-14.11 (P)** The app version is 2.1. It reads every note and My details from
  1.0 and 2.0 in full. Neither the update nor a change of language changes their
  files. 2.0 can still read what 2.1 has stored; 1.0 can't (AC-13.3).
- **AC-14.12 (P)** From 2.1 on, every new text has an English and an Italian
  version, also in the diary and the photos. A test fails if one has no Italian.

### 15. Titles for the doctor

In this group, "the titles" are the section titles, the date at the top and the last
line, "Patient's own notes. Not medical advice."

- **AC-15.1** At the end of the reading screen, below "Write what was agreed", a
  button switches the titles between English and Italian. It is there only if the
  iPhone has Italian: in its list of languages, or as the app's language. So it is
  also there when the app is set to English on an iPhone with Italian in its list.
  As in AC-14.4, Italian of any country counts (P).
- **AC-15.2 (P)** The button says "Show titles in Italian" while they are English,
  and "Show titles in English" while they are Italian. It is in the app's language:
  in Italian, it says "Mostra i titoli in italiano" or "Mostra i titoli in inglese".
- **AC-15.3 (P)** A tap switches all titles at once, also those of My details and
  "Started" in the date. The person's words, the ticks and the place in the text
  stay as they are.
- **AC-15.4 (P)** All buttons and "Not saved" stay in the app's language, because
  they are for the person, not for the doctor. So do the list, the writing screen,
  My details and the question before deleting.
- **AC-15.5** A shared note has the titles in the language they have on the screen.
- **AC-15.6** The app remembers the chosen language of the titles for all notes
  until the person changes it, also after a restart. A change of the app's language
  in Settings does not end the choice, even if both languages are then the same (P).
- **AC-15.7 (P)** Until the person chooses, the titles are in the app's language.
  Only the button ends the choice: when it brings the titles back to the app's
  language, they follow the app's language again from then on.
- **AC-15.8 (P)** While the iPhone has no Italian, there is no button, and the
  titles are in the app's language whatever was chosen before, so that nobody is
  stuck with titles they can't change. If Italian is added again, the choice
  applies again.
- **AC-15.9 (P)** The app tells iOS the language of the section titles and the last
  line, so that VoiceOver reads them with a voice of that language. iOS chooses the
  voice for everything else, also for the date at the top and the person's own words.
- **AC-15.10 (P)** The choice is only a language and holds nothing from the notes.
  It stays on the iPhone and in its backups (AC-6.1), and changes no stored note.

## What Must Not Change

Everything else in 2.0, above all the person's own words exactly as typed, how text
is saved, no network and no iCloud. The English texts, the web app and the format of
the stored files stay as they are. These files hold no titles, only neutral names
for the sections, so they fit both languages.

## Testing Strategy

As in 2.0, with special care for an iPhone in a third language, with and without
Italian in its list; an app set to English on an iPhone with Italian; Italian that
is removed, and added again, after the titles were switched; and files written by
1.0 and 2.0. Apple's accessibility audit runs on all four screens in both
languages (P).

The manual checks are RC-1 to RC-3 as in 2.0, with 2.1 installed over 2.0, and RC-4
once for 2.1: with the app in Italian, the owner looks through all screens, and with
VoiceOver hears the section titles in the right voice, in both languages (P).

## Constraints and Dependencies

- **Settings.** On an iPhone with a single language, iOS offers the choice only if
  the app [asks for it](https://developer.apple.com/videos/play/wwdc2024/10185/).
  Tried on iOS 26.5 on 2027-01-02: this works, an app set to English still sees that
  the iPhone has Italian, VoiceOver is told when a title changes its language, and
  iOS's calendar in the app shows 24-hour time and starts the week on Monday, also
  on an American iPhone set to 12-hour time.
- **Privacy manifest.** An app that remembers a setting must
  [tell Apple why](https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api),
  in a file inside the app, or Apple refuses the upload. The same file states that
  the app collects nothing.
- **TestFlight.** Build 2.0 (3) stops opening on about 2 April 2027. Uploading 2.1 in
  time also settles [#19](https://github.com/azebro/ten-minutes/issues/19).
- **Checking the Italian.** The owner did this with the approval, and does it once
  more on the iPhone. Before an App Store release, it is checked again with the
  store texts.

## Boundaries

As in 2.0. Approval of this spec covers Italian, the new button and its stored
choice, and no other language.

## Out of Scope (Deferred)

- A diary (2.2, [#24](https://github.com/azebro/ten-minutes/issues/24)) and photos
  (2.3, [#23](https://github.com/azebro/ten-minutes/issues/23)).
- Other languages: each needs its texts and someone who checks them. The button
  would then become a choice.
- Translating notes, a language for each note, and a language switch in the app.
- Italian in the web app, an Italian name for the app, and Italian TestFlight texts.
- Formal Italian ("Lei"), and changes to English texts.

## Open Questions

None.

## Italian Texts

The owner approved this table with the spec. The app must use exactly these texts.
Later changes to the Italian need only the owner's agreement (P). Notes in brackets
are not part of a text. Dates and numbers are examples.

| English | Italian |
| --- | --- |
| **List** | |
| Appointments | Appuntamenti |
| New appointment | Nuovo appuntamento |
| No appointments yet | Ancora nessun appuntamento |
| Upcoming | Prossimi |
| No date yet | Ancora senza data |
| Past | Passati |
| today | oggi |
| tomorrow | domani |
| in 6 days | tra 6 giorni |
| Started 30 Dec 2026 | Creato: 30 dic 2026 |
| No text | Nessun testo |
| Copy | Copia |
| Delete | Elimina |
| My details | I miei dati |
| Your notes stay on this iPhone and in its backups. | I tuoi appunti restano su questo iPhone e nei suoi backup. |
| Some of your text can't be read. It is still on this iPhone and has not been changed. | Una parte del tuo testo non può essere letta. È ancora su questo iPhone e non è stata modificata. |
| This appointment couldn't be copied. Nothing has changed. | Non è stato possibile copiare questo appuntamento. Non è cambiato nulla. |
| **Question before deleting** | |
| This appointment will be deleted permanently. Copies made from it are not affected. Notes you have shared and older backups may still hold a copy. | Questo appuntamento verrà eliminato definitivamente. Le copie che ne hai fatto non vengono eliminate. Gli appunti che hai condiviso e i vecchi backup potrebbero contenerne ancora una copia. |
| Delete permanently | Elimina definitivamente |
| Cancel | Annulla |
| This appointment couldn't be deleted. Nothing has changed. | Non è stato possibile eliminare questo appuntamento. Non è cambiato nulla. |
| **Writing screen** (titles are also on the reading screen and in a shared note) | |
| Appointment | Appuntamento |
| Add date and time | Aggiungi data e ora |
| Date and time (only said by VoiceOver) | Data e ora |
| Remove date and time | Rimuovi data e ora |
| My main concern today | Il mio problema principale oggi |
| The one thing you most want help with | La cosa per cui vorresti più aiuto |
| What's happening and since when | Che cosa succede e da quando |
| When it started, how often, what changes it | Quando è iniziato, ogni quanto succede, che cosa lo migliora o lo peggiora |
| What I've already tried | Che cosa ho già provato |
| Medicines, rest, heat or ice. Did anything help? | Farmaci, riposo, caldo o ghiaccio. Qualcosa ti ha aiutato? |
| Questions I want to ask | Le domande che voglio fare |
| The one that matters most first | Inizia dalla più importante |
| What I'd like to leave with | Che cosa vorrei ottenere dalla visita |
| A test, a plan, or just an answer | Un esame, un piano o anche solo una risposta |
| What was agreed | Che cosa abbiamo deciso |
| What the doctor said, and what happens next | Che cosa ha detto il medico e quali sono i prossimi passi |
| Read | Leggi |
| Saved | Salvato |
| Not saved | Non salvato |
| Try again | Riprova |
| **My details** (titles are also on the reading screen and in a shared note) | |
| My health conditions | I miei problemi di salute |
| Such as asthma or high blood pressure | Per esempio asma o pressione alta |
| My current medicines | I farmaci che prendo |
| Name, dose and how often | Nome, dose e ogni quanto li prendi |
| My allergies | Le mie allergie |
| What you react to, and what happens | Che cosa ti provoca una reazione e che cosa succede |
| These appear at the end of every appointment when you read it. | Queste informazioni compaiono alla fine di ogni appuntamento quando lo leggi. |
| **Reading screen** | |
| Patient's own notes. Not medical advice. | Appunti personali del paziente. Non sono un parere medico. |
| Share (only said by VoiceOver) | Condividi |
| Write what was agreed | Scrivi che cosa avete deciso |
| Show titles in Italian (new) | Mostra i titoli in italiano |
| Show titles in English (new) | Mostra i titoli in inglese |

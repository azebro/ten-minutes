# Changelog

## Unreleased

- Added a separate iPhone app, which is not in the App Store. It saves an
  appointment note as you type and shows it in large print while the screen
  stays on. There, questions can be ticked off, and a button leads to where the
  person writes what was agreed. A note can have the date and time of its
  appointment, and the list shows which appointment is next. Health conditions,
  medicines and allergies are written once and shown at the end of every note. A
  note can be shared as plain text, copied and deleted. The app does not
  exchange notes with the web app. Its version 1.0 can't read notes or My
  details that 2.0 has changed.
- Notes can be saved and exported when the app runs behind an HTTPS proxy. The
  README explains what the proxy has to pass on.
- Symbols, units and fractions such as °, µ, ½ and £ can be printed. Notes that
  contain them no longer block the PDF.
- The delete dialog says that downloaded PDFs and older backups may still hold a
  copy. It used to describe the backups of one private installation.
- Added the appointment-note-and-clock logo to the README and documentation
  header and favicon, with SVG and PNG assets.
- Added GitHub Pages HTML documentation with architecture, development guidance,
  and a synthetic design-reference gallery.
- Published as an independent MIT-licensed open-source project.
- Replaced private Factory automation with GitHub-hosted checks and image builds.
- Added standalone, loopback-only Docker Compose deployment with persistent storage.

## 0.1.1

- Screen reader users can jump directly to the start page's welcome card using the "Appointment preparation" landmark.

## 0.1.0

- Initial release of Ten Minutes, with note creation, editing, and deletion.
- Production uses a persistent SQLite volume with snapshot and migration scripts.

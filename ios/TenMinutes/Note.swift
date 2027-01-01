import Foundation

/// What the person writes, in the order it is read.
enum NoteSection: String, CaseIterable, Codable, CodingKeyRepresentable {
  case concern, happening, tried, questions, outcome, agreed
  case conditions, medicines, allergies

  /// The sections of a note.
  static let appointment: [Self] = [.concern, .happening, .tried, .questions, .outcome, .agreed]
  /// The sections of My details, which are kept once and read with every note.
  static let details: [Self] = [.conditions, .medicines, .allergies]

  var title: String {
    switch self {
    case .concern: "My main concern today"
    case .happening: "What's happening and since when"
    case .tried: "What I've already tried"
    case .questions: "Questions I want to ask"
    case .outcome: "What I'd like to leave with"
    case .agreed: "What was agreed"
    case .conditions: "My health conditions"
    case .medicines: "My current medicines"
    case .allergies: "My allergies"
    }
  }

  var hint: String {
    switch self {
    case .concern: "The one thing you most want help with"
    case .happening: "When it started, how often, what changes it"
    case .tried: "Medicines, rest, heat or ice. Did anything help?"
    case .questions: "The one that matters most first"
    case .outcome: "A test, a plan, or just an answer"
    case .agreed: "What the doctor said, and what happens next"
    case .conditions: "Such as asthma or high blood pressure"
    case .medicines: "Name, dose and how often"
    case .allergies: "What you react to, and what happens"
    }
  }
}

struct Note: Identifiable, Codable {
  /// The end of everything that is read or shared.
  static let disclaimer = "Patient's own notes. Not medical advice."

  let id: UUID
  let created: Date
  private(set) var changed: Date
  private var texts: [NoteSection: String] = [:]
  var appointment: Appointment? {
    didSet { markChanged() }
  }
  /// The questions that are ticked off. Each tick belongs to the words of a question, so that it
  /// can't move to another one when the text changes.
  private(set) var ticks: Set<String>?

  init() {
    id = UUID()
    created = .now
    changed = created
  }

  /// A new note with the same preparation, for another appointment.
  init(copying note: Note) {
    self.init()
    texts = note.texts
    texts[.agreed] = nil
  }

  subscript(section: NoteSection) -> String {
    get { texts[section, default: ""] }
    set {
      texts[section] = newValue
      if section == .questions { ticks = ticks?.intersection(questions) }
      markChanged()
    }
  }

  /// The lines of the questions, also blank ones.
  var questions: [String] {
    self[.questions].split(omittingEmptySubsequences: false, whereSeparator: \.isNewline)
      .map(String.init)
  }

  func isTicked(_ question: String) -> Bool {
    ticks?.contains(question) ?? false
  }

  mutating func setTicked(_ isTicked: Bool, _ question: String) {
    var ticks = ticks ?? []
    if isTicked {
      ticks.insert(question)
    } else {
      ticks.remove(question)
    }
    self.ticks = ticks
    markChanged()
  }

  private mutating func markChanged() {
    changed = max(changed, .now)  // The clock may have been put back.
  }

  var isBlank: Bool {
    appointment == nil && texts.values.allSatisfy(\.isBlank)
  }

  /// One line for the list, from the first section that has text.
  var firstWords: String {
    let text = NoteSection.allCases.map { self[$0] }.first { !$0.isBlank } ?? "No text"
    let words = text.split(maxSplits: 20, whereSeparator: \.isWhitespace).prefix(20)
    return String(words.joined(separator: " ").prefix(200))
  }

  /// The date that stands for the note wherever it is shown: its appointment, or the day it was
  /// started, as in "Started 30 Dec 2026".
  var date: String {
    appointment?.text ?? "Started \(created.day(in: .current))"
  }

  /// What is read or shared: the sections that have text, followed by those of My details.
  func readingSections(details: Note) -> [(section: NoteSection, text: String)] {
    NoteSection.allCases.compactMap { section in
      let text = (NoteSection.details.contains(section) ? details : self)[section]
      return text.isBlank ? nil : (section, text)
    }
  }

  func shareText(details: Note) -> String {
    let parts = readingSections(details: details).map { "\($0.section.title)\n\($0.text)" }
    return ([date] + parts + [Self.disclaimer]).joined(separator: "\n\n")
  }
}

extension String {
  /// Whether there is no text, or only spaces and line breaks.
  var isBlank: Bool {
    allSatisfy(\.isWhitespace)
  }
}

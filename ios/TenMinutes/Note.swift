import Foundation

/// The parts of a note, in the order they are written and read.
enum NoteSection: String, CaseIterable, Codable, CodingKeyRepresentable {
  case concern, happening, tried, questions, outcome

  var title: String {
    switch self {
    case .concern: "My main concern today"
    case .happening: "What's happening and since when"
    case .tried: "What I've already tried"
    case .questions: "Questions I want to ask"
    case .outcome: "What I'd like to leave with"
    }
  }

  var hint: String {
    switch self {
    case .concern: "The one thing you most want help with"
    case .happening: "When it started, how often, what changes it"
    case .tried: "Medicines, rest, heat or ice. Did anything help?"
    case .questions: "The one that matters most first"
    case .outcome: "A test, a plan, or just an answer"
    }
  }
}

struct Note: Identifiable, Codable {
  let id: UUID
  let created: Date
  private(set) var changed: Date
  private var texts: [NoteSection: String] = [:]

  init() {
    id = UUID()
    created = .now
    changed = created
  }

  subscript(section: NoteSection) -> String {
    get { texts[section, default: ""] }
    set {
      texts[section] = newValue
      changed = .now
    }
  }

  var isBlank: Bool {
    texts.values.allSatisfy(\.isBlank)
  }

  /// One line for the list, from the first section that has text.
  var firstWords: String {
    let text = NoteSection.allCases.map { self[$0] }.first { !$0.isBlank } ?? "No text"
    return text.split(maxSplits: 20, whereSeparator: \.isWhitespace).prefix(20)
      .joined(separator: " ")
  }

  /// The creation date, as in "30 Dec 2026".
  var date: String {
    created.formatted(
      .dateTime.day().month().year().locale(Locale(identifier: "en_GB")))
  }
}

extension String {
  /// Whether there is no text, or only spaces and line breaks.
  var isBlank: Bool {
    allSatisfy(\.isWhitespace)
  }
}

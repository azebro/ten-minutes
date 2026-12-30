import SwiftUI

extension View {
  /// Gives the navigation bar the colour of the page. By default, iOS lets the text behind it
  /// shine through, which makes the title hard to read when the text is large.
  func plainNavigationBar() -> some View {
    scrollEdgeEffectHidden(true, for: .all)
      .toolbarBackground(Color.page, for: .navigationBar)
      .toolbarBackgroundVisibility(.visible, for: .navigationBar)
  }
}

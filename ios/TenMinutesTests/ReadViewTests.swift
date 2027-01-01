import SwiftUI
import Testing
import UIKit

@testable import TenMinutes

struct ReadViewTests {
  @Test func thePhoneStaysAwakeOnlyWhileTheScreenIsOpen() async throws {
    let store = NoteStore(folder: .temporaryDirectory.appending(path: UUID().uuidString))
    let scene = try #require(UIApplication.shared.connectedScenes.first as? UIWindowScene)
    let window = UIWindow(windowScene: scene)
    let navigation = UINavigationController(rootViewController: UIViewController())
    window.rootViewController = navigation
    window.makeKeyAndVisible()
    #expect(!UIApplication.shared.isIdleTimerDisabled)

    let screen = UIHostingController(rootView: ReadView(store: store, id: store.startNote()) {})
    navigation.pushViewController(screen, animated: false)
    #expect(try await withinASecond { UIApplication.shared.isIdleTimerDisabled })
    navigation.popViewController(animated: false)
    #expect(try await withinASecond { !UIApplication.shared.isIdleTimerDisabled })
  }
}

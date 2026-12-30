/// Waits up to a second for the condition. It counts short steps instead of reading the
/// clock, so that a busy Mac does not use up the time.
func withinASecond(_ condition: () -> Bool) async throws -> Bool {
  for _ in 1...45 where !condition() {
    try await Task.sleep(for: .milliseconds(20))
  }
  return condition()
}

import SwiftUI

/// The date and time of the appointment. A tap opens iOS's calendar to choose them.
///
/// iOS's own small date button is hard to tap, and it can show "05/01/2027".
struct AppointmentCard: View {
  let appointment: Appointment?
  @Binding var isOpen: Bool
  let change: (Appointment?) -> Void
  @Environment(\.timeZone) private var timeZone

  var body: some View {
    let calendar = Calendar.withoutClockChanges(in: timeZone)
    Card(title: "Appointment") {
      button(appointment?.text ?? "Add date and time") {
        if appointment == nil { change(.next(after: .now, in: calendar)) }
        isOpen.toggle()
      }
      if isOpen, let appointment {
        DatePicker(
          "Date and time",
          selection: Binding {
            appointment.date(in: calendar)
          } set: {
            change(Appointment($0, in: calendar))
          }
        )
        .datePickerStyle(.graphical)
        .labelsHidden()
        .tint(.calendarTint)  // iOS writes today's number in white on it.
        .environment(\.locale, .british)
        .environment(\.calendar, calendar)
        .environment(\.timeZone, calendar.timeZone)
        .padding(.horizontal, 8)
        button("Remove date and time") {
          isOpen = false
          change(nil)
        }
      }
    }
  }

  private func button(_ title: String, action: @escaping () -> Void) -> some View {
    Button(action: action) {
      Text(title)
        .multilineTextAlignment(.leading)
        .padding(NoteField.insets)
        .frame(maxWidth: .infinity, minHeight: 44, alignment: .topLeading)
        .contentShape(.rect)
    }
  }
}

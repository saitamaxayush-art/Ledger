/** Every call the app can make. The real client and the mock both follow this. */
import type * as T from './types'

export interface Api {
  login(body: T.LoginBody): Promise<T.LoginResult>
  register(body: T.RegisterBody): Promise<T.RegisterResult>
  me(): Promise<T.User>

  users(): Promise<T.User[]>
  pendingUsers(): Promise<T.User[]>
  approveUser(id: string): Promise<T.User>
  rejectUser(id: string): Promise<{ id: string }>
  clubs(): Promise<T.Club[]>

  spaces(): Promise<T.Space[]>
  createSpace(body: T.SpaceBody): Promise<T.Space>
  updateSpace(id: string, body: T.SpaceBody): Promise<T.Space>
  deleteSpace(id: string): Promise<{ id: string }>

  items(): Promise<T.Item[]>
  createItem(body: T.ItemBody): Promise<T.Item>
  updateItem(id: string, body: T.ItemBody): Promise<T.Item>
  deleteItem(id: string): Promise<{ id: string }>
  itemAvailability(q: T.SlotQuery): Promise<T.ItemAvailability[]>

  availability(q: T.AvailabilityQuery): Promise<T.SpaceAvailability[]>

  bookings(q: T.BookingQuery): Promise<T.Booking[]>
  booking(id: string): Promise<T.Booking>
  createEvent(body: T.EventBookingBody): Promise<T.EventBookingResult>
  createExtraLecture(body: T.ExtraLectureBody): Promise<T.Booking>
  cancelBooking(id: string): Promise<T.Booking>

  timetable(q: T.TimetableQuery): Promise<T.TimetableEntry[]>
  importTimetable(csv: string): Promise<T.TimetableImportResult>
  cancelLecture(id: string, date: string): Promise<T.TimetableEntry>

  letter(id: string): Promise<T.Letter>
  signLetter(id: string, body: T.SignBody): Promise<T.Letter>
  rejectLetter(id: string, body: T.RejectBody): Promise<T.Letter>

  notifications(): Promise<T.Notification[]>
  readNotification(id: string): Promise<T.Notification>

  upcomingEvents(): Promise<T.UpcomingEvent[]>
  registerForEvent(bookingId: string): Promise<{ bookingId: string; registrationId: string; registrationStatus: string; ticketCode: string; registered: boolean; registeredCount: number }>
  unregisterForEvent(bookingId: string): Promise<{ bookingId: string; registered: boolean; registeredCount: number }>
  requestEventRefund(bookingId: string): Promise<{ bookingId: string; registrationId: string; registrationStatus: string }>
  refundRequests(): Promise<T.RefundRequest[]>
  clubEventStats(): Promise<T.ClubEventStat[]>
  processEventRefund(registrationId: string): Promise<{ registrationId: string; status: string }>

  history(): Promise<T.HistoryEntry[]>
}

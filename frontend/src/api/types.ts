/**
 * The shapes the backend sends and receives. docs/API.md describes the same contract in words.
 * JSON is camelCase, IDs are strings, dates are YYYY-MM-DD, times are HH:mm (Asia/Kolkata),
 * and timestamps are ISO 8601.
 */

export type Role = 'STUDENT' | 'CLUB_MEMBER' | 'FACULTY' | 'HOD' | 'ADMIN'
export type SpaceType = 'CLASSROOM' | 'HALL' | 'OPEN_AREA'
export type BookingType = 'EVENT' | 'EXTRA_LECTURE'
export type BookingStatus = 'PENDING_MENTOR' | 'PENDING_HOD' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
export type AvailabilityStatus = 'FREE' | 'HELD' | 'OCCUPIED'
export type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT'

export type ErrorCode = 'VALIDATION' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'SLOT_CLASH' | 'ITEM_UNAVAILABLE' | 'INVALID_STATE'

export type ApiOk<T> = { ok: true; data: T }
export type ApiFail = { ok: false; error: { code: ErrorCode; message: string; field?: string } }
export type ApiResponse<T> = ApiOk<T> | ApiFail

export interface User {
  id: string
  name: string
  role: Role
  department: string
  clubIds: string[]
  mentorOfClubIds: string[]
  approved?: boolean
}

export interface Club {
  id: string
  name: string
  department: string
}

export interface Space {
  id: string
  name: string
  type: SpaceType
  building: string
  floor: number
  capacity: number
}

export interface Item {
  id: string
  name: string
  totalQuantity: number
}

export interface ItemRequest {
  itemId: string
  quantity: number
}

export interface Booking {
  id: string
  type: BookingType
  status: BookingStatus
  spaceId: string
  date: string
  startTime: string
  endTime: string
  title: string
  /** User ID of the person who made the booking. */
  requestedBy: string
  clubId?: string
  className?: string
  subject?: string
  items: ItemRequest[]
  letterId?: string
  rejectionReason?: string
  isPaid?: boolean
  ticketPrice?: number
  createdAt: string
}

export interface LetterRecipient {
  userId: string
  name: string
  /** Which signing step this person is asked for. */
  step: 'MENTOR' | 'HOD'
}

export interface Signature {
  signerId: string
  signerName: string
  role: Role
  signedAt: string
  /** PNG data URL of the drawn signature. */
  imageDataUrl: string
}

export interface Letter {
  id: string
  bookingId: string
  body: string
  recipients: LetterRecipient[]
  signatures: Signature[]
  /** SHA-256 of the letter body, as hex. Shows the text has not changed since it was sent. */
  documentHash: string
}

export type NotificationType = 'SIGN_REQUEST' | 'SIGNED' | 'FORWARDED' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'BOOKED' | 'LECTURE_CANCELLED'

export interface Notification {
  id: string
  userId: string
  type: NotificationType
  message: string
  letterId?: string
  bookingId?: string
  read: boolean
  createdAt: string
}

export interface TimetableEntry {
  id: string
  day: Weekday
  startTime: string
  endTime: string
  spaceId: string
  className: string
  subject: string
  facultyId: string
  /** Only present when the timetable is asked for a date: true when this lecture is cancelled on that date. */
  cancelled?: boolean
}

export interface SpaceAvailability {
  spaceId: string
  status: AvailabilityStatus
  /** Why the space is held or occupied, for example "Lecture: SY CS-A, Data Structures". */
  reason?: string
  /** For a FREE space: the time it stays free until on that day, at most 18:00. */
  freeUntil?: string
  /** For a HELD or OCCUPIED space: the booking that blocks it, if it is a booking. */
  bookingId?: string
}

export interface ItemAvailability {
  itemId: string
  available: number
}

export type HistoryAction = 'REQUESTED' | 'SIGNED' | 'FORWARDED' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'BOOKED' | 'LECTURE_CANCELLED' | 'TIMETABLE_IMPORTED'

export interface HistoryEntry {
  id: string
  action: HistoryAction
  actorId: string
  actorName: string
  bookingId?: string
  letterId?: string
  /** A short line saying what happened, for example "Signed the letter for Coding night". */
  summary: string
  createdAt: string
}

/* Request bodies */

export type LoginBody = { username: string; password: string }
export type RegisterBody = {
  username: string
  password: string
  name: string
  role: Role
  department: string
  clubIds?: string[]
  mentorOfClubIds?: string[]
}
export type LoginResult = { token: string; user: User }
export type RegisterResult = { token?: string; user: User; pendingApproval?: boolean }

export interface UpcomingEvent {
  bookingId: string
  title: string
  date: string
  dayOfWeek: string
  startTime: string
  endTime: string
  spaceId: string
  spaceName: string
  building: string
  clubId: string
  clubName: string
  capacity: number
  isPaid: boolean
  ticketPrice: number
  registeredCount: number
  registeredByMe: boolean
  registrationId?: string
  registrationStatus?: 'CONFIRMED' | 'REFUND_REQUESTED' | 'REFUNDED'
  ticketCode?: string
}

export interface RefundRequest {
  registrationId: string
  bookingId: string
  eventTitle: string
  eventDate: string
  clubName: string
  ticketCode: string
  ticketPrice: number
  studentId: string
  studentName: string
  createdAt: string
}

export interface ClubEventAttendee {
  registrationId: string
  studentName: string
  ticketCode: string
  status: 'CONFIRMED' | 'REFUND_REQUESTED' | 'REFUNDED'
}

export interface ClubEventStat {
  bookingId: string
  title: string
  date: string
  dayOfWeek: string
  startTime: string
  endTime: string
  spaceName: string
  clubName: string
  isPaid: boolean
  ticketPrice: number
  capacity: number
  bookedCount: number
  refundRequestedCount: number
  refundedCount: number
  attendees: ClubEventAttendee[]
}

export type SlotQuery = { date: string; start: string; end: string }
export type AvailabilityQuery = SlotQuery & { type?: SpaceType }

export type BookingQuery = {
  date?: string
  clubId?: string
  /** Only bookings made by the signed-in user. */
  mine?: boolean
  type?: BookingType
  status?: BookingStatus
  /** Only bookings whose letter is waiting for the signed-in user's signature. */
  awaiting?: 'me'
}

export type EventBookingBody = {
  clubId: string
  title: string
  /** What the event is for. Goes into the letter. */
  purpose: string
  spaceId: string
  date: string
  startTime: string
  endTime: string
  items: ItemRequest[]
  isPaid?: boolean
  ticketPrice?: number
}
export type EventBookingResult = { booking: Booking; letter: Letter }

export type ExtraLectureBody = {
  className: string
  subject: string
  spaceId: string
  date: string
  startTime: string
  endTime: string
}

export type TimetableQuery = { date?: string; spaceId?: string }
export type TimetableImportResult = { imported: number }

export type SignBody = { signatureImage: string; forwardToHod: boolean }
export type RejectBody = { reason: string }

export type SpaceBody = Omit<Space, 'id'>
export type ItemBody = Omit<Item, 'id'>

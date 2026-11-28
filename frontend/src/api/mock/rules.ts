/**
 * Booking, clash, permission and approval rules. These live only in the mock.
 * The C++ backend should follow the same rules (docs/API.md lists them).
 */
import type { Booking, BookingStatus, Club, SpaceAvailability, TimetableEntry, User } from '../types'
import { ApiError } from '../errors'
import { DAY_END, DAY_START, isDate, isTime, overlaps, today, weekdayOf, nowTime } from '../../lib/time'
import type { Db } from './db'
import type { SeedUser } from './seed'

/** Pending requests hold their slot. Approved bookings occupy it. Rejected and cancelled ones free it. */
export const HOLDS: BookingStatus[] = ['PENDING_MENTOR', 'PENDING_HOD']
export const ACTIVE: BookingStatus[] = ['PENDING_MENTOR', 'PENDING_HOD', 'APPROVED']

export const fail = (code: ConstructorParameters<typeof ApiError>[0], message: string, field?: string): never => {
  throw new ApiError(code, message, field)
}

export function publicUser(u: SeedUser): User {
  const { username: _u, password: _p, ...rest } = u
  return rest
}

/* Permissions */

export const isMentorOf = (u: User, clubId?: string) => !!clubId && u.mentorOfClubIds.includes(clubId)
export const isHodFor = (u: User, club?: Club) => u.role === 'HOD' && !!club && club.department === u.department

/** Who may read a booking's letter. */
export function canSeeLetter(db: Db, u: User, booking: Booking) {
  if (u.role === 'ADMIN' || booking.requestedBy === u.id) return true
  const club = db.clubs.find((c) => c.id === booking.clubId)
  return (!!booking.clubId && u.clubIds.includes(booking.clubId)) || isMentorOf(u, booking.clubId) || isHodFor(u, club)
}

/** True when the letter is waiting for this user's signature right now. */
export function isAwaiting(db: Db, u: User, booking: Booking) {
  const club = db.clubs.find((c) => c.id === booking.clubId)
  if (booking.status === 'PENDING_MENTOR') return isMentorOf(u, booking.clubId)
  if (booking.status === 'PENDING_HOD') return isHodFor(u, club)
  return false
}

/* Slots */

export function checkSlot(date: string, start: string, end: string) {
  if (!isDate(date)) fail('VALIDATION', 'Choose a date.', 'date')
  if (!isTime(start)) fail('VALIDATION', 'Choose a start time.', 'startTime')
  if (!isTime(end)) fail('VALIDATION', 'Choose an end time.', 'endTime')
  if (end <= start) fail('VALIDATION', 'The end time must be after the start time.', 'endTime')
  if (start < DAY_START || end > DAY_END) fail('VALIDATION', `Bookings must be between ${DAY_START} and ${DAY_END}.`, 'startTime')
}

/** New bookings cannot start in the past. */
export function checkFuture(date: string, start: string) {
  const t = today()
  if (date < t || (date === t && start < nowTime())) fail('VALIDATION', 'That time has already passed. Choose a later time.', 'date')
  if (weekdayOf(date) === null) fail('VALIDATION', 'The campus is closed on Sundays. Choose another day.', 'date')
}

/** Lectures on the date's weekday, with the ones cancelled for that date marked. */
export function lecturesOn(db: Db, date: string): TimetableEntry[] {
  const day = weekdayOf(date)
  if (!day) return []
  return db.timetable
    .filter((e) => e.day === day)
    .map((e) => ({ ...e, cancelled: db.cancellations.some((c) => c.entryId === e.id && c.date === date) }))
}

type Blocker = { start: string; end: string; status: 'HELD' | 'OCCUPIED'; reason: string; bookingId?: string }

/** Everything that blocks a space on a date: lectures that are not cancelled, and active bookings. */
export function blockersFor(db: Db, spaceId: string, date: string): Blocker[] {
  const out: Blocker[] = []
  for (const e of lecturesOn(db, date)) {
    if (e.spaceId !== spaceId || e.cancelled) continue
    out.push({ start: e.startTime, end: e.endTime, status: 'OCCUPIED', reason: `Lecture: ${e.className}, ${e.subject}` })
  }
  for (const b of db.bookings) {
    if (b.spaceId !== spaceId || b.date !== date || !ACTIVE.includes(b.status)) continue
    const held = HOLDS.includes(b.status)
    const what = b.type === 'EXTRA_LECTURE' ? `Extra lecture: ${b.className}, ${b.subject}` : `${held ? 'Held' : 'Booked'}: ${b.title}`
    out.push({ start: b.startTime, end: b.endTime, status: held ? 'HELD' : 'OCCUPIED', reason: held ? `${what}, waiting for signatures` : what, bookingId: b.id })
  }
  return out.sort((a, b) => a.start.localeCompare(b.start))
}

/**
 * The vacancy rule. A space is OCCUPIED if a lecture or approved booking overlaps the window,
 * HELD if only a pending request overlaps it, and FREE otherwise.
 * A free space stays free until the next blocker that day, or 18:00.
 */
export function availabilityOf(db: Db, spaceId: string, date: string, start: string, end: string): SpaceAvailability {
  const blockers = blockersFor(db, spaceId, date)
  const hits = blockers.filter((b) => overlaps(start, end, b.start, b.end))
  const occupied = hits.find((b) => b.status === 'OCCUPIED')
  const held = hits.find((b) => b.status === 'HELD')
  const hit = occupied ?? held
  if (hit) return { spaceId, status: hit.status, reason: hit.reason, bookingId: hit.bookingId }
  const next = blockers.find((b) => b.start >= end)
  return { spaceId, status: 'FREE', freeUntil: next ? next.start : DAY_END }
}

export function assertSlotFree(db: Db, spaceId: string, date: string, start: string, end: string) {
  const a = availabilityOf(db, spaceId, date, start, end)
  if (a.status !== 'FREE') {
    const space = db.spaces.find((s) => s.id === spaceId)?.name ?? 'This space'
    fail('SLOT_CLASH', `${space} was just taken for part of that time (${a.reason}). Choose another time or space.`)
  }
}

/** How many of an item are free during a window: total minus what overlapping active bookings use. */
export function itemsFree(db: Db, itemId: string, date: string, start: string, end: string) {
  const item = db.items.find((i) => i.id === itemId)
  if (!item) return 0
  const used = db.bookings
    .filter((b) => b.date === date && ACTIVE.includes(b.status) && overlaps(start, end, b.startTime, b.endTime))
    .flatMap((b) => b.items)
    .filter((r) => r.itemId === itemId)
    .reduce((sum, r) => sum + r.quantity, 0)
  return Math.max(0, item.totalQuantity - used)
}

/**
 * The mock backend. It answers every call in the contract with the same shapes and error codes
 * the real backend will use, after a short delay. Turn it on with VITE_USE_MOCK=true.
 */
import type { Api } from '../contract'
import type {
  Booking, ErrorCode, HistoryAction, Item, ItemBody, Letter, NotificationType, Space, SpaceBody, SpaceType, TimetableEntry, User, Weekday,
} from '../types'
import { ApiError } from '../errors'
import { token } from '../storage'
import { isDate, isTime, overlaps, today, weekdayOf } from '../../lib/time'
import { hashText, load, nextId, reset, save, type Db } from './db'
import { composeLetterBody } from './letters'
import {
  ACTIVE, assertSlotFree, availabilityOf, canSeeLetter, checkFuture, checkSlot, fail, isAwaiting, isHodFor, isMentorOf, itemsFree, lecturesOn, publicUser,
} from './rules'

/* Demo controls, used by the "Demo data" menu in the app. */

let failNext: ErrorCode | null = null
const FORCED_MESSAGES: Record<ErrorCode, string> = {
  VALIDATION: 'Demo error: the server said some of the details are not valid.',
  UNAUTHORIZED: 'Demo error: your session has ended. Sign in again.',
  FORBIDDEN: 'Demo error: your account is not allowed to do this.',
  NOT_FOUND: 'Demo error: that record no longer exists.',
  SLOT_CLASH: 'Demo error: someone else just took this slot. Choose another time or space.',
  ITEM_UNAVAILABLE: 'Demo error: one of the items you asked for is no longer free at that time.',
  INVALID_STATE: 'Demo error: this record has changed since you opened it.',
}

export const mockControls = {
  /** The next call fails with this code, then calls work again. */
  failNextWith(code: ErrorCode | null) {
    failNext = code
  },
  get pendingFailure() {
    return failNext
  },
  reset,
}

/* Helpers */

const wait = () => new Promise((r) => setTimeout(r, 180 + Math.random() * 240))
const copy = <T>(v: T): T => structuredClone(v)
const nowIso = () => new Date().toISOString()

/** Runs one call: waits, applies a forced failure if one is set, loads the data and saves it after a change. */
async function call<T>(fn: (db: Db) => T | Promise<T>, opts: { write?: boolean } = {}): Promise<T> {
  await wait()
  if (failNext) {
    const code = failNext
    failNext = null
    throw new ApiError(code, FORCED_MESSAGES[code])
  }
  const db = await load()
  const result = await fn(db)
  if (opts.write) save(db)
  return copy(result)
}

function currentUser(db: Db): User {
  const t = token.get()
  const id = t?.startsWith('mock.') ? t.split('.')[1] : null
  const u = id ? db.users.find((x) => x.id === id) : undefined
  if (!u) return fail('UNAUTHORIZED', 'Your session has ended. Sign in again.')
  return publicUser(u)
}

function requireAdmin(u: User) {
  if (u.role !== 'ADMIN') fail('FORBIDDEN', 'Only admins can do this.')
}

function notify(db: Db, userIds: string[], type: NotificationType, message: string, booking: Booking) {
  for (const userId of new Set(userIds)) {
    db.notifications.push({ id: nextId(db, 'n'), userId, type, message, letterId: booking.letterId, bookingId: booking.id, read: false, createdAt: nowIso() })
  }
}

function record(db: Db, u: User, action: HistoryAction, summary: string, booking?: Booking) {
  db.history.push({ id: nextId(db, 'h'), action, actorId: u.id, actorName: u.name, bookingId: booking?.id, letterId: booking?.letterId, summary, createdAt: nowIso() })
}

const spaceName = (db: Db, id: string) => db.spaces.find((s) => s.id === id)?.name ?? 'the space'
const clubName = (db: Db, id?: string) => db.clubs.find((c) => c.id === id)?.name ?? 'A club'
const mentorsOf = (db: Db, clubId?: string) => db.users.filter((u) => isMentorOf(u, clubId))
const hodsOf = (db: Db, clubId?: string) => {
  const club = db.clubs.find((c) => c.id === clubId)
  return db.users.filter((u) => isHodFor(u, club))
}

function findBooking(db: Db, id: string) {
  return db.bookings.find((b) => b.id === id) ?? fail('NOT_FOUND', 'That booking does not exist.')
}

function letterParts(db: Db, id: string, u: User) {
  const letter = db.letters.find((l) => l.id === id) ?? fail('NOT_FOUND', 'That letter does not exist.')
  const booking = findBooking(db, letter.bookingId)
  if (!canSeeLetter(db, u, booking)) fail('FORBIDDEN', 'This letter is only visible to the club, the people asked to sign it, and admins.')
  return { letter, booking }
}

const SPACE_TYPES: SpaceType[] = ['CLASSROOM', 'HALL', 'OPEN_AREA']
const WEEKDAYS: Weekday[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

function checkSpaceBody(b: SpaceBody) {
  if (!b.name?.trim()) fail('VALIDATION', 'Give the space a name.', 'name')
  if (!SPACE_TYPES.includes(b.type)) fail('VALIDATION', 'Choose a space type.', 'type')
  if (!b.building?.trim()) fail('VALIDATION', 'Say which building the space is in.', 'building')
  if (!Number.isInteger(b.floor) || b.floor < 0 || b.floor > 20) fail('VALIDATION', 'Floor must be a whole number from 0 to 20.', 'floor')
  if (!Number.isInteger(b.capacity) || b.capacity < 1) fail('VALIDATION', 'Capacity must be a whole number above 0.', 'capacity')
  return { name: b.name.trim(), type: b.type, building: b.building.trim(), floor: b.floor, capacity: b.capacity }
}

function checkItemBody(b: ItemBody) {
  if (!b.name?.trim()) fail('VALIDATION', 'Give the item a name.', 'name')
  if (!Number.isInteger(b.totalQuantity) || b.totalQuantity < 0) fail('VALIDATION', 'Quantity must be a whole number, 0 or more.', 'totalQuantity')
  return { name: b.name.trim(), totalQuantity: b.totalQuantity }
}

/** Splits CSV text into rows. Handles quoted fields with commas in them. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (!line.trim()) continue
    const cells: string[] = []
    let cell = ''
    let quoted = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') (cell += '"'), i++
        else if (ch === '"') quoted = false
        else cell += ch
      } else if (ch === '"') quoted = true
      else if (ch === ',') cells.push(cell.trim()), (cell = '')
      else cell += ch
    }
    cells.push(cell.trim())
    rows.push(cells)
  }
  return rows
}

const CSV_HEADER = 'day,startTime,endTime,spaceId,className,subject,facultyId'

/* The mock API */

export const mockApi: Api = {
  login: (body) =>
    call((db) => {
      const u = db.users.find((x) => x.username === body.username?.trim().toLowerCase() && x.password === body.password)
      if (!u) return fail('UNAUTHORIZED', 'That username and password do not match a demo account.')
      if (u.approved === false) return fail('FORBIDDEN', 'Your account is waiting for admin approval. Ask an admin to approve it first.')
      return { token: `mock.${u.id}.${Math.random().toString(36).slice(2, 10)}`, user: publicUser(u) }
    }),

  register: (body) =>
    call(
      (db) => {
        const username = body.username?.trim().toLowerCase() ?? ''
        if (username.length < 3) fail('VALIDATION', 'Username must be at least 3 characters.', 'username')
        if (!body.password || body.password.length < 4) fail('VALIDATION', 'Password must be at least 4 characters.', 'password')
        if (!body.name?.trim()) fail('VALIDATION', 'Enter your full name.', 'name')
        if (db.users.some((x) => x.username === username)) fail('VALIDATION', 'That username is already taken.', 'username')
        const autoApproved = body.role === 'STUDENT'
        const created = {
          id: nextId(db, 'u'),
          username,
          password: body.password,
          name: body.name.trim(),
          role: body.role,
          department: body.department.trim() || 'Department A',
          clubIds: body.clubIds ?? [],
          mentorOfClubIds: body.mentorOfClubIds ?? [],
          approved: autoApproved,
        }
        db.users.push(created)
        if (autoApproved) {
          return { token: `mock.${created.id}.${Math.random().toString(36).slice(2, 10)}`, user: publicUser(created), pendingApproval: false }
        }
        return { user: publicUser(created), pendingApproval: true }
      },
      { write: true },
    ),

  me: () => call((db) => currentUser(db)),

  users: () =>
    call((db) => {
      currentUser(db)
      return db.users.map(publicUser)
    }),

  pendingUsers: () =>
    call((db) => {
      requireAdmin(currentUser(db))
      return db.users.filter((u) => u.approved === false).map(publicUser)
    }),

  approveUser: (id) =>
    call(
      (db) => {
        requireAdmin(currentUser(db))
        const u = db.users.find((x) => x.id === id) ?? fail('NOT_FOUND', 'That user does not exist.')
        u.approved = true
        return publicUser(u)
      },
      { write: true },
    ),

  rejectUser: (id) =>
    call(
      (db) => {
        requireAdmin(currentUser(db))
        const u = db.users.find((x) => x.id === id) ?? fail('NOT_FOUND', 'That user does not exist.')
        if (u.approved !== false) fail('INVALID_STATE', 'That account is already approved.')
        db.users = db.users.filter((x) => x.id !== id)
        return { id }
      },
      { write: true },
    ),

  clubs: () =>
    call((db) => {
      currentUser(db)
      return db.clubs
    }),

  spaces: () =>
    call((db) => {
      currentUser(db)
      return [...db.spaces].sort((a, b) => a.name.localeCompare(b.name))
    }),

  createSpace: (body) =>
    call(
      (db) => {
        requireAdmin(currentUser(db))
        const space: Space = { id: nextId(db, 's'), ...checkSpaceBody(body) }
        db.spaces.push(space)
        return space
      },
      { write: true },
    ),

  updateSpace: (id, body) =>
    call(
      (db) => {
        requireAdmin(currentUser(db))
        const space = db.spaces.find((s) => s.id === id) ?? fail('NOT_FOUND', 'That space does not exist.')
        Object.assign(space, checkSpaceBody(body))
        return space
      },
      { write: true },
    ),

  deleteSpace: (id) =>
    call(
      (db) => {
        requireAdmin(currentUser(db))
        if (!db.spaces.some((s) => s.id === id)) fail('NOT_FOUND', 'That space does not exist.')
        const upcoming = db.bookings.some((b) => b.spaceId === id && ACTIVE.includes(b.status) && b.date >= today())
        if (upcoming) fail('INVALID_STATE', 'This space has upcoming bookings. Cancel them before deleting it.')
        if (db.timetable.some((e) => e.spaceId === id)) fail('INVALID_STATE', 'The timetable uses this space. Import a timetable without it first.')
        db.spaces = db.spaces.filter((s) => s.id !== id)
        return { id }
      },
      { write: true },
    ),

  items: () =>
    call((db) => {
      currentUser(db)
      return [...db.items].sort((a, b) => a.name.localeCompare(b.name))
    }),

  createItem: (body) =>
    call(
      (db) => {
        requireAdmin(currentUser(db))
        const item: Item = { id: nextId(db, 'i'), ...checkItemBody(body) }
        db.items.push(item)
        return item
      },
      { write: true },
    ),

  updateItem: (id, body) =>
    call(
      (db) => {
        requireAdmin(currentUser(db))
        const item = db.items.find((i) => i.id === id) ?? fail('NOT_FOUND', 'That item does not exist.')
        Object.assign(item, checkItemBody(body))
        return item
      },
      { write: true },
    ),

  deleteItem: (id) =>
    call(
      (db) => {
        requireAdmin(currentUser(db))
        if (!db.items.some((i) => i.id === id)) fail('NOT_FOUND', 'That item does not exist.')
        const used = db.bookings.some((b) => ACTIVE.includes(b.status) && b.date >= today() && b.items.some((r) => r.itemId === id))
        if (used) fail('INVALID_STATE', 'Upcoming bookings use this item. Cancel them before deleting it.')
        db.items = db.items.filter((i) => i.id !== id)
        return { id }
      },
      { write: true },
    ),

  itemAvailability: (q) =>
    call((db) => {
      currentUser(db)
      checkSlot(q.date, q.start, q.end)
      return db.items.map((i) => ({ itemId: i.id, available: itemsFree(db, i.id, q.date, q.start, q.end) }))
    }),

  availability: (q) =>
    call((db) => {
      currentUser(db)
      checkSlot(q.date, q.start, q.end)
      if (q.type && !SPACE_TYPES.includes(q.type)) fail('VALIDATION', 'Unknown space type.', 'type')
      return db.spaces.filter((s) => !q.type || s.type === q.type).map((s) => availabilityOf(db, s.id, q.date, q.start, q.end))
    }),

  bookings: (q) =>
    call((db) => {
      const u = currentUser(db)
      return db.bookings
        .filter(
          (b) =>
            (!q.date || b.date === q.date) &&
            (!q.clubId || b.clubId === q.clubId) &&
            (!q.mine || b.requestedBy === u.id) &&
            (!q.type || b.type === q.type) &&
            (!q.status || b.status === q.status) &&
            (!q.awaiting || isAwaiting(db, u, b)),
        )
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    }),

  booking: (id) =>
    call((db) => {
      currentUser(db)
      return findBooking(db, id)
    }),

  createEvent: (body) =>
    call(
      async (db) => {
        const u = currentUser(db)
        if (u.role !== 'CLUB_MEMBER') fail('FORBIDDEN', 'Only club members can request a space for an event.')
        const club = db.clubs.find((c) => c.id === body.clubId) ?? fail('VALIDATION', 'Choose your club.', 'clubId')
        if (!u.clubIds.includes(club.id)) fail('FORBIDDEN', `You are not a member of ${club.name}.`)
        const title = body.title?.trim() ?? ''
        if (title.length < 3 || title.length > 80) fail('VALIDATION', 'The event name must be 3 to 80 characters.', 'title')
        const purpose = body.purpose?.trim() ?? ''
        if (purpose.length < 10 || purpose.length > 400) fail('VALIDATION', 'Describe the event in 10 to 400 characters.', 'purpose')
        const space = db.spaces.find((s) => s.id === body.spaceId) ?? fail('VALIDATION', 'Choose a space.', 'spaceId')
        checkSlot(body.date, body.startTime, body.endTime)
        checkFuture(body.date, body.startTime)
        const mentors = mentorsOf(db, club.id)
        if (mentors.length === 0) fail('VALIDATION', `${club.name} has no mentor yet. Ask an admin to add one.`, 'clubId')

        const items = (body.items ?? []).filter((r) => r.quantity > 0)
        for (const r of items) {
          const item = db.items.find((i) => i.id === r.itemId) ?? fail('VALIDATION', 'One of the items does not exist.', 'items')
          if (!Number.isInteger(r.quantity)) fail('VALIDATION', `Quantity for ${item.name} must be a whole number.`, 'items')
          const free = itemsFree(db, item.id, body.date, body.startTime, body.endTime)
          if (r.quantity > free) fail('ITEM_UNAVAILABLE', `Only ${free} of ${item.name.toLowerCase()} ${free === 1 ? 'is' : 'are'} free at that time. Lower the number and try again.`)
        }
        assertSlotFree(db, space.id, body.date, body.startTime, body.endTime)

        const booking: Booking = {
          id: nextId(db, 'b'), type: 'EVENT', status: 'PENDING_MENTOR', spaceId: space.id, date: body.date, startTime: body.startTime, endTime: body.endTime,
          title, requestedBy: u.id, clubId: club.id, items, createdAt: nowIso(),
        }
        const text = composeLetterBody({ booking, club, space, requester: u, items: db.items, purpose })
        const letter: Letter = {
          id: nextId(db, 'l'), bookingId: booking.id, body: text, signatures: [], documentHash: await hashText(text),
          recipients: mentors.map((m) => ({ userId: m.id, name: m.name, step: 'MENTOR' as const })),
        }
        booking.letterId = letter.id
        db.bookings.push(booking)
        db.letters.push(letter)
        notify(db, mentors.map((m) => m.id), 'SIGN_REQUEST', `${club.name} asks you to sign the letter for ${title}.`, booking)
        record(db, u, 'REQUESTED', `Requested ${space.name} for ${title}`, booking)
        return { booking, letter }
      },
      { write: true },
    ),

  createExtraLecture: (body) =>
    call(
      (db) => {
        const u = currentUser(db)
        if (u.role !== 'FACULTY' && u.role !== 'HOD') fail('FORBIDDEN', 'Only faculty can book an extra lecture.')
        const className = body.className?.trim() ?? ''
        const subject = body.subject?.trim() ?? ''
        if (!className) fail('VALIDATION', 'Say which class the lecture is for.', 'className')
        if (!subject) fail('VALIDATION', 'Say which subject the lecture is for.', 'subject')
        const space = db.spaces.find((s) => s.id === body.spaceId) ?? fail('VALIDATION', 'Choose a classroom.', 'spaceId')
        if (space.type !== 'CLASSROOM') fail('VALIDATION', 'Extra lectures can only be booked in classrooms.', 'spaceId')
        checkSlot(body.date, body.startTime, body.endTime)
        checkFuture(body.date, body.startTime)
        assertSlotFree(db, space.id, body.date, body.startTime, body.endTime)
        const booking: Booking = {
          id: nextId(db, 'b'), type: 'EXTRA_LECTURE', status: 'APPROVED', spaceId: space.id, date: body.date, startTime: body.startTime, endTime: body.endTime,
          title: `Extra lecture: ${subject}`, requestedBy: u.id, className, subject, items: [], createdAt: nowIso(),
        }
        db.bookings.push(booking)
        record(db, u, 'BOOKED', `Booked ${space.name} for an extra lecture`, booking)
        return booking
      },
      { write: true },
    ),

  cancelBooking: (id) =>
    call(
      (db) => {
        const u = currentUser(db)
        const booking = findBooking(db, id)
        if (booking.requestedBy !== u.id && u.role !== 'ADMIN') fail('FORBIDDEN', 'Only the person who made this booking, or an admin, can cancel it.')
        if (!ACTIVE.includes(booking.status)) fail('INVALID_STATE', `This booking is already ${booking.status === 'REJECTED' ? 'rejected' : 'cancelled'}.`)
        if (booking.date < today()) fail('INVALID_STATE', 'This booking has already happened.')
        booking.status = 'CANCELLED'
        const letter = db.letters.find((l) => l.id === booking.letterId)
        const others = (letter?.recipients.map((r) => r.userId) ?? []).concat(booking.requestedBy).filter((x) => x !== u.id)
        notify(db, others, 'CANCELLED', `${booking.title} on ${booking.date} was cancelled. ${spaceName(db, booking.spaceId)} is free again.`, booking)
        record(db, u, 'CANCELLED', `Cancelled ${booking.title}`, booking)
        return booking
      },
      { write: true },
    ),

  timetable: (q) =>
    call((db) => {
      currentUser(db)
      if (q.date && !isDate(q.date)) fail('VALIDATION', 'The date must look like 2026-12-04.', 'date')
      const list = q.date ? lecturesOn(db, q.date) : db.timetable
      return list
        .filter((e) => !q.spaceId || e.spaceId === q.spaceId)
        .sort((a, b) => WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day) || a.startTime.localeCompare(b.startTime))
    }),

  importTimetable: (csv) =>
    call(
      (db) => {
        const u = currentUser(db)
        requireAdmin(u)
        const rows = parseCsv(csv ?? '')
        if (rows.length === 0) fail('VALIDATION', 'The file is empty.', 'csv')
        if (rows[0].join(',').replace(/\s/g, '') !== CSV_HEADER) fail('VALIDATION', `The first line must be exactly: ${CSV_HEADER}`, 'csv')
        if (rows.length === 1) fail('VALIDATION', 'The file has a header but no lectures.', 'csv')
        const entries: TimetableEntry[] = []
        rows.slice(1).forEach((cells, i) => {
          const line = i + 2
          if (cells.length !== 7) fail('VALIDATION', `Line ${line}: expected 7 columns, found ${cells.length}.`, 'csv')
          const [dayRaw, startTime, endTime, spaceId, className, subject, facultyId] = cells
          const day = dayRaw.toUpperCase() as Weekday
          if (!WEEKDAYS.includes(day)) fail('VALIDATION', `Line ${line}: day must be one of ${WEEKDAYS.join(', ')}.`, 'csv')
          if (!isTime(startTime) || !isTime(endTime) || endTime <= startTime) fail('VALIDATION', `Line ${line}: times must be HH:mm and the end must be after the start.`, 'csv')
          if (!db.spaces.some((s) => s.id === spaceId)) fail('VALIDATION', `Line ${line}: no space has the ID "${spaceId}".`, 'csv')
          if (!className || !subject) fail('VALIDATION', `Line ${line}: class and subject cannot be empty.`, 'csv')
          const teacher = db.users.find((x) => x.id === facultyId)
          if (!teacher || (teacher.role !== 'FACULTY' && teacher.role !== 'HOD')) fail('VALIDATION', `Line ${line}: no faculty member has the ID "${facultyId}".`, 'csv')
          const clash = entries.findIndex((e) => e.day === day && e.spaceId === spaceId && overlaps(e.startTime, e.endTime, startTime, endTime))
          if (clash >= 0) fail('VALIDATION', `Line ${line} uses the same space at the same time as line ${clash + 2}.`, 'csv')
          entries.push({ id: `t-${db.seq + 1 + i}`, day, startTime, endTime, spaceId, className, subject, facultyId })
        })
        db.seq += entries.length + 1
        db.timetable = entries
        db.cancellations = []
        record(db, u, 'TIMETABLE_IMPORTED', `Imported a timetable with ${entries.length} lectures`)
        return { imported: entries.length }
      },
      { write: true },
    ),

  cancelLecture: (id, date) =>
    call(
      (db) => {
        const u = currentUser(db)
        const entry = db.timetable.find((e) => e.id === id) ?? fail('NOT_FOUND', 'That lecture is not in the timetable.')
        if (entry.facultyId !== u.id && u.role !== 'ADMIN') fail('FORBIDDEN', 'Only the faculty member who teaches this lecture, or an admin, can cancel it.')
        if (!isDate(date)) fail('VALIDATION', 'Choose a date.', 'date')
        if (weekdayOf(date) !== entry.day) fail('VALIDATION', 'That date is not a day this lecture runs.', 'date')
        if (date < today()) fail('VALIDATION', 'That date has already passed.', 'date')
        if (db.cancellations.some((c) => c.entryId === id && c.date === date)) fail('INVALID_STATE', 'This lecture is already cancelled on that date.')
        db.cancellations.push({ entryId: id, date })
        const summary = `Cancelled ${entry.subject} for ${entry.className} on ${date}. ${spaceName(db, entry.spaceId)} is free from ${entry.startTime} to ${entry.endTime}`
        if (entry.facultyId !== u.id) {
          db.notifications.push({ id: nextId(db, 'n'), userId: entry.facultyId, type: 'LECTURE_CANCELLED', message: `${u.name} cancelled your ${entry.subject} lecture on ${date}.`, read: false, createdAt: nowIso() })
        }
        record(db, u, 'LECTURE_CANCELLED', summary)
        return { ...entry, cancelled: true }
      },
      { write: true },
    ),

  letter: (id) =>
    call((db) => letterParts(db, id, currentUser(db)).letter),

  signLetter: (id, body) =>
    call(
      (db) => {
        const u = currentUser(db)
        const { letter, booking } = letterParts(db, id, u)
        if (booking.status !== 'PENDING_MENTOR' && booking.status !== 'PENDING_HOD') fail('INVALID_STATE', `This letter is already ${booking.status.toLowerCase()}, so it cannot be signed.`)
        if (!isAwaiting(db, u, booking)) fail('FORBIDDEN', 'This letter is not waiting for your signature.')
        if (typeof body.signatureImage !== 'string' || !body.signatureImage.startsWith('data:image/png;base64,') || body.signatureImage.length < 200)
          fail('VALIDATION', 'Draw your signature before signing.', 'signatureImage')
        if (body.signatureImage.length > 400_000) fail('VALIDATION', 'The signature image is too large.', 'signatureImage')

        letter.signatures.push({ signerId: u.id, signerName: u.name, role: u.role, signedAt: nowIso(), imageDataUrl: body.signatureImage })
        const club = clubName(db, booking.clubId)
        const space = spaceName(db, booking.spaceId)

        if (booking.status === 'PENDING_MENTOR' && body.forwardToHod) {
          const hods = hodsOf(db, booking.clubId)
          if (hods.length === 0) fail('VALIDATION', 'No HOD is set up for this club\'s department. Sign without sending to the HOD.', 'forwardToHod')
          booking.status = 'PENDING_HOD'
          for (const h of hods) if (!letter.recipients.some((r) => r.userId === h.id)) letter.recipients.push({ userId: h.id, name: h.name, step: 'HOD' })
          notify(db, hods.map((h) => h.id), 'SIGN_REQUEST', `${u.name} signed ${booking.title} (${club}) and sent it to you.`, booking)
          notify(db, [booking.requestedBy], 'FORWARDED', `${u.name} signed ${booking.title} and sent it to the HOD.`, booking)
          record(db, u, 'FORWARDED', `Signed ${booking.title} and sent it to the HOD`, booking)
        } else {
          booking.status = 'APPROVED'
          const mentors = letter.signatures.filter((s) => s.signerId !== u.id).map((s) => s.signerId)
          notify(db, [booking.requestedBy, ...mentors], 'APPROVED', `${booking.title} is approved. ${space} is booked.`, booking)
          record(db, u, 'SIGNED', `Signed the letter for ${booking.title}`, booking)
          record(db, u, 'APPROVED', `${space} booked for ${booking.title}`, booking)
        }
        return letter
      },
      { write: true },
    ),

  rejectLetter: (id, body) =>
    call(
      (db) => {
        const u = currentUser(db)
        const { letter, booking } = letterParts(db, id, u)
        if (booking.status !== 'PENDING_MENTOR' && booking.status !== 'PENDING_HOD') fail('INVALID_STATE', `This letter is already ${booking.status.toLowerCase()}.`)
        if (!isAwaiting(db, u, booking)) fail('FORBIDDEN', 'This letter is not waiting for your decision.')
        const reason = body.reason?.trim() ?? ''
        if (reason.length < 5) fail('VALIDATION', 'Give a reason of at least 5 characters, so the club knows what to change.', 'reason')
        if (reason.length > 400) fail('VALIDATION', 'Keep the reason under 400 characters.', 'reason')
        booking.status = 'REJECTED'
        booking.rejectionReason = reason
        const signers = letter.signatures.map((s) => s.signerId)
        notify(db, [booking.requestedBy, ...signers], 'REJECTED', `${u.name} rejected ${booking.title}.`, booking)
        record(db, u, 'REJECTED', `Rejected ${booking.title}`, booking)
        return letter
      },
      { write: true },
    ),

  notifications: () =>
    call((db) => {
      const u = currentUser(db)
      return db.notifications.filter((n) => n.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    }),

  upcomingEvents: () =>
    call((db) => {
      currentUser(db)
      const t = today()
      return db.bookings
        .filter((b) => b.type === 'EVENT' && b.status === 'APPROVED' && b.date >= t)
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
        .map((b) => {
          const sp = db.spaces.find((s) => s.id === b.spaceId)
          const cl = db.clubs.find((c) => c.id === b.clubId)
          return {
            bookingId: b.id,
            title: b.title,
            date: b.date,
            dayOfWeek: new Date(`${b.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long' }),
            startTime: b.startTime,
            endTime: b.endTime,
            spaceId: b.spaceId,
            spaceName: sp?.name ?? 'Campus space',
            building: sp?.building ?? '',
            clubId: b.clubId ?? '',
            clubName: cl?.name ?? 'Campus club',
            capacity: sp?.capacity ?? 0,
            isPaid: !!b.isPaid,
            ticketPrice: b.ticketPrice ?? 0,
            registeredCount: 0,
            registeredByMe: false,
          }
        })
    }),

  registerForEvent: (bookingId) =>
    call(() => ({
      bookingId,
      registrationId: 'er-mock',
      registrationStatus: 'CONFIRMED',
      ticketCode: `LDG-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      registered: true,
      registeredCount: 1,
    })),
  unregisterForEvent: (bookingId) => call(() => ({ bookingId, registered: false, registeredCount: 0 })),
  requestEventRefund: (bookingId) => call(() => ({ bookingId, registrationId: 'er-mock', registrationStatus: 'REFUND_REQUESTED' })),
  refundRequests: () => call(() => []),
  clubEventStats: () => call(() => []),
  processEventRefund: (registrationId) => call(() => ({ registrationId, status: 'REFUNDED' })),

  readNotification: (id) =>
    call(
      (db) => {
        const u = currentUser(db)
        const n = db.notifications.find((x) => x.id === id && x.userId === u.id) ?? fail('NOT_FOUND', 'That notification does not exist.')
        n.read = true
        return n
      },
      { write: true },
    ),

  history: () =>
    call((db) => {
      const u = currentUser(db)
      return db.history
        .filter((h) => {
          if (u.role === 'ADMIN' || h.actorId === u.id) return true
          const b = h.bookingId ? db.bookings.find((x) => x.id === h.bookingId) : undefined
          if (!b) return false
          return b.type === 'EVENT' ? canSeeLetter(db, u, b) : b.requestedBy === u.id
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    }),
}

/** Dates and times in the campus time zone. Dates are YYYY-MM-DD strings, times are HH:mm strings. */
import type { Weekday } from '../api/types'

export const ZONE = 'Asia/Kolkata'
export const DAY_START = '08:00'
export const DAY_END = '18:00'

/** Today's date at the campus. */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

/** The time now at the campus, as HH:mm. */
export function nowTime(): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const WEEKDAYS: (Weekday | null)[] = [null, 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
/** The weekday of a date, or null for Sunday (no lectures). */
export function weekdayOf(date: string): Weekday | null {
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]
}
export const WEEKDAY_NAMES: Record<Weekday, string> = { MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday' }

export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))
export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)

export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
export const fromMinutes = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** Two time ranges overlap when each starts before the other ends. Touching ends do not overlap. */
export const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) => aStart < bEnd && bStart < aEnd

/** Half-hour steps from 08:00 to 18:00, for time pickers. */
export const HALF_HOURS = Array.from({ length: 21 }, (_, i) => fromMinutes(8 * 60 + i * 30))

/** The next half hour from now, kept inside the working day. */
export function nextSlotStart(): string {
  const m = Math.ceil(toMinutes(nowTime()) / 30) * 30
  return fromMinutes(Math.min(Math.max(m, 8 * 60), 17 * 60))
}

const dateFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
const longDateFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const stampFormat = new Intl.DateTimeFormat('en-IN', { timeZone: ZONE, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

/** "Fri, 28 Nov" */
export const formatDate = (date: string) => dateFormat.format(new Date(`${date}T00:00:00Z`))
/** "Friday, 28 November 2026" */
export const formatLongDate = (date: string) => longDateFormat.format(new Date(`${date}T00:00:00Z`))
/** "28 Nov, 14:05" in campus time. */
export const formatStamp = (iso: string) => stampFormat.format(new Date(iso))

/** "Today", "Tomorrow", "Yesterday" or the short date. */
export function relativeDate(date: string) {
  const t = today()
  if (date === t) return 'Today'
  if (date === addDays(t, 1)) return 'Tomorrow'
  if (date === addDays(t, -1)) return 'Yesterday'
  return formatDate(date)
}

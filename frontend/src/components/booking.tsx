/** Pieces shared by the booking pages. */
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react'
import type { Booking, TimetableEntry } from '../api/types'
import { addDays, DAY_END, DAY_START, formatLongDate, HALF_HOURS, relativeDate, toMinutes, today } from '../lib/time'
import { BookingStatusLabel } from './Status'
import { Field } from './ui'

/* Date and time pickers */

export function DateStepper({ date, onChange, min }: { date: string; onChange: (d: string) => void; min?: string }) {
  const atMin = !!min && date <= min
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(addDays(date, -1))}
        disabled={atMin}
        className="grid size-10 place-items-center rounded-[6px] border border-line-strong hover:bg-text/[0.05] disabled:opacity-40"
        aria-label="Previous day"
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <input type="date" className="field w-auto" value={date} min={min} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="Date" />
      <button
        type="button"
        onClick={() => onChange(addDays(date, 1))}
        className="grid size-10 place-items-center rounded-[6px] border border-line-strong hover:bg-text/[0.05]"
        aria-label="Next day"
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      {date !== today() && (
        <button type="button" onClick={() => onChange(today())} className="px-2 text-sm font-semibold text-ink underline-offset-4 hover:underline">
          Today
        </button>
      )}
      <p className="w-full text-sm text-muted sm:w-auto sm:pl-2" aria-live="polite">
        {formatLongDate(date)}
      </p>
    </div>
  )
}

export type Slot = { date: string; start: string; end: string }

/** Date, start and end. Times move in half hours between 08:00 and 18:00. */
export function SlotFields({ slot, onChange, errors = {}, minDate }: { slot: Slot; onChange: (s: Slot) => void; errors?: Partial<Record<'date' | 'startTime' | 'endTime', string>>; minDate?: string }) {
  const setStart = (start: string) => {
    // Keep the same length when the start moves, as long as it fits in the day.
    const length = Math.max(30, toMinutes(slot.end) - toMinutes(slot.start))
    const end = HALF_HOURS.find((t) => toMinutes(t) >= toMinutes(start) + length) ?? DAY_END
    onChange({ ...slot, start, end: end > start ? end : DAY_END })
  }
  return (
    <div className="grid gap-4 sm:grid-cols-[1.3fr_1fr_1fr]">
      <Field label="Date" error={errors.date}>
        {(p) => <input {...p} type="date" className="field" value={slot.date} min={minDate} onChange={(e) => onChange({ ...slot, date: e.target.value })} required />}
      </Field>
      <Field label="From" error={errors.startTime}>
        {(p) => (
          <select {...p} className="field tabular-nums" value={slot.start} onChange={(e) => setStart(e.target.value)}>
            {HALF_HOURS.slice(0, -1).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Until" error={errors.endTime}>
        {(p) => (
          <select {...p} className="field tabular-nums" value={slot.end} onChange={(e) => onChange({ ...slot, end: e.target.value })}>
            {HALF_HOURS.filter((t) => t > slot.start).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
      </Field>
    </div>
  )
}

/* Booking rows */

export function BookingRow({ booking, spaceName, who, actions, showDate = false }: { booking: Booking; spaceName: string; who: string; actions?: ReactNode; showDate?: boolean }) {
  const kind = booking.type === 'EXTRA_LECTURE' ? [`Extra lecture for ${booking.className}`, who].filter(Boolean).join(', ') : who
  return (
    <li className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-line py-4 md:grid-cols-[5rem_minmax(0,1fr)_auto] md:items-center">
      <p className="text-sm leading-snug font-semibold tabular-nums">
        {showDate && <span className="mb-0.5 block text-[13px] font-normal text-muted">{relativeDate(booking.date)}</span>}
        {booking.startTime}
        <span className="block font-normal text-muted">{booking.endTime}</span>
      </p>
      <div className="min-w-0">
        <p className="font-semibold">
          {booking.letterId ? (
            <Link to={`/app/letters/${booking.letterId}`} className="underline-offset-4 hover:underline">
              {booking.title}
            </Link>
          ) : (
            booking.title
          )}
        </p>
        <p className="text-sm text-muted">
          {spaceName}
          {kind && <>, {kind}</>}
        </p>
        {booking.status === 'REJECTED' && booking.rejectionReason && <p className="mt-1 text-sm">Reason: {booking.rejectionReason}</p>}
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-x-4 gap-y-2 md:col-start-3 md:justify-end">
        <BookingStatusLabel status={booking.status} />
        {booking.letterId && (
          <Link to={`/app/letters/${booking.letterId}`} className="inline-flex items-center gap-1 text-sm font-semibold text-ink underline-offset-4 hover:underline">
            <FileText size={15} aria-hidden="true" />
            Letter
          </Link>
        )}
        {actions}
      </div>
    </li>
  )
}

/* Day strip: one space's day from 08:00 to 18:00 */

type Block = { start: string; end: string; kind: 'lecture' | 'held' | 'booked' | 'cancelled'; label: string }

export function blocksFor(spaceId: string, bookings: Booking[], lectures: TimetableEntry[]): Block[] {
  const out: Block[] = []
  for (const l of lectures) {
    if (l.spaceId !== spaceId) continue
    out.push({ start: l.startTime, end: l.endTime, kind: l.cancelled ? 'cancelled' : 'lecture', label: `${l.cancelled ? 'Cancelled: ' : 'Lecture: '}${l.subject}, ${l.className}` })
  }
  for (const b of bookings) {
    if (b.spaceId !== spaceId || b.status === 'REJECTED' || b.status === 'CANCELLED') continue
    const held = b.status === 'PENDING_MENTOR' || b.status === 'PENDING_HOD'
    out.push({ start: b.startTime, end: b.endTime, kind: held ? 'held' : 'booked', label: `${held ? 'Held' : 'Booked'}: ${b.title}` })
  }
  return out.sort((a, b) => a.start.localeCompare(b.start))
}

const BLOCK_STYLE: Record<Block['kind'], string> = {
  lecture: 'bg-booked/80',
  booked: 'bg-booked',
  held: 'hatched bg-pending/25 ring-1 ring-inset ring-pending',
  cancelled: 'border border-dashed border-line-strong bg-transparent',
}

export function DayStrip({ blocks, window }: { blocks: Block[]; window?: { start: string; end: string } }) {
  const start = toMinutes(DAY_START)
  const span = toMinutes(DAY_END) - start
  const pos = (t: string) => ((toMinutes(t) - start) / span) * 100
  const summary = blocks.filter((b) => b.kind !== 'cancelled').length
    ? blocks.filter((b) => b.kind !== 'cancelled').map((b) => `${b.start} to ${b.end} ${b.label}`).join('; ')
    : 'Nothing booked all day'
  return (
    <div>
      <div className="relative h-5 rounded-[3px] bg-free/[0.14]" role="img" aria-label={`Day from 08:00 to 18:00: ${summary}`}>
        {window && <div className="absolute inset-y-[-3px] rounded-[3px] border-2 border-ink" style={{ left: `${pos(window.start)}%`, width: `${pos(window.end) - pos(window.start)}%` }} />}
        {blocks.map((b, i) => (
          <div key={i} title={`${b.start} to ${b.end}. ${b.label}`} className={`absolute inset-y-0.5 rounded-[2px] ${BLOCK_STYLE[b.kind]}`} style={{ left: `${pos(b.start)}%`, width: `${pos(b.end) - pos(b.start)}%` }} />
        ))}
      </div>
      <div className="relative mt-1 h-3.5 text-[11px] text-muted tabular-nums" aria-hidden="true">
        {[8, 10, 12, 14, 16, 18].map((h) => (
          <span key={h} className={`absolute ${h === 8 ? '' : h === 18 ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: `${((h - 8) / 10) * 100}%` }}>
            {h}
          </span>
        ))}
      </div>
    </div>
  )
}

export function DayStripKey() {
  const items: [string, string][] = [
    ['bg-free/[0.14]', 'Free'],
    ['hatched bg-pending/25 ring-1 ring-inset ring-pending', 'Held by a request'],
    ['bg-booked', 'Booked or lecture'],
    ['border-2 border-ink', 'Your chosen time'],
  ]
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted">
      {items.map(([cls, label]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-5 rounded-[2px] ${cls}`} aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  )
}

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { StatusMark, type Status } from '../StatusMark'

export type DayBooking = { start: string; end: string; space: string; title: string; by: string; status: Status; statusText: string }

const TONE: Record<Status, string> = { free: 'text-free', held: 'text-pending', booked: 'text-booked' }

export function DayBookingsPreview({ day, bookings }: { day: string; bookings: DayBooking[] }) {
  return (
    <div className="@container">
      <div className="flex items-center justify-between">
        <h4 className="font-serif text-2xl">{day}</h4>
        <span className="flex gap-1.5" aria-hidden="true">
          {[ChevronLeft, ChevronRight].map((Icon, i) => (
            <span key={i} className="grid size-9 place-items-center rounded-[6px] border border-line">
              <Icon size={17} />
            </span>
          ))}
        </span>
      </div>
      <ul className="mt-3">
        {bookings.map((b) => (
          <li key={b.start + b.space} className="grid grid-cols-[4rem_1fr] gap-x-3 border-t border-line py-3.5 @lg:grid-cols-[5rem_1fr_auto]">
            <p className="text-sm leading-snug font-semibold tabular-nums">
              {b.start}
              <span className="block font-normal text-muted">{b.end}</span>
            </p>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">{b.title}</p>
              <p className="text-sm text-muted">{b.space}, booked by {b.by}</p>
            </div>
            <p className={`col-start-2 mt-1 flex items-center gap-1.5 text-sm font-semibold @lg:col-start-3 @lg:mt-0 ${TONE[b.status]}`}>
              <StatusMark status={b.status} />
              {b.statusText}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}

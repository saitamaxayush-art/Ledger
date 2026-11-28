import { Check, Users } from 'lucide-react'
import { StatusMark } from '../StatusMark'

export type VacantRoom = { name: string; seats: number; freeUntil: string }

export function ExtraLecturePreview({ when, rooms, selected }: { when: string; rooms: VacantRoom[]; selected: string }) {
  return (
    <div className="@container">
      <p className="text-sm text-muted">{when}</p>
      <p className="mt-0.5 font-serif text-2xl">{rooms.length} vacant classrooms</p>
      <ul className="mt-4 grid grid-cols-2 gap-3 @lg:grid-cols-4">
        {rooms.map((room) => {
          const on = room.name === selected
          return (
            <li key={room.name} className={`raised rounded-[6px] bg-surface p-3 ${on ? 'outline-2 outline-ink' : ''}`}>
              <p className="flex items-start justify-between gap-1 text-sm leading-tight font-semibold">
                {room.name}
                {on && <Check size={16} className="shrink-0 text-ink" aria-label="Selected" />}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-free">
                <StatusMark status="free" />
                Free until {room.freeUntil}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                <Users size={12} aria-hidden="true" />
                {room.seats} seats
              </p>
            </li>
          )
        })}
      </ul>
      <div className="mt-4 grid gap-3 @md:grid-cols-2">
        {[['Class', 'Demo Class'], ['Subject', 'Demo Subject']].map(([label, value]) => (
          <div key={label}>
            <p className="text-sm font-semibold">{label}</p>
            <p className="mt-1 rounded-[6px] border border-line px-3 py-2.5 text-sm">{value}</p>
          </div>
        ))}
      </div>
      <span className="mt-4 inline-block rounded-[6px] bg-ink px-4 py-2.5 text-sm font-semibold text-white">
        Book {selected}
      </span>
    </div>
  )
}

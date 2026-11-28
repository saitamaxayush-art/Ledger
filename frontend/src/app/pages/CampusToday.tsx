/**
 * "Campus today" on the overview: how many spaces are free right now, and how busy each hour of
 * today is. Every number comes from the same data as the rest of the app.
 */
import { useEffect, useRef, useState } from 'react'
import { useAvailability, useBookings, useSpaces, useTimetable } from '../../hooks/queries'
import { blocksFor } from '../../components/booking'
import { StatusMark } from '../../components/StatusMark'
import { DAY_END, DAY_START, fromMinutes, nowTime, overlaps, toMinutes, today } from '../../lib/time'

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts smoothly from the last value shown to the new one. */
function useCountUp(value: number) {
  const [shown, setShown] = useState(reduced() ? value : 0)
  const from = useRef(shown)
  useEffect(() => {
    if (reduced()) return setShown(value)
    const start = performance.now()
    const begin = from.current
    let frame = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 700)
      const v = Math.round(begin + (value - begin) * (1 - Math.pow(1 - t, 3)))
      from.current = v
      setShown(v)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return shown
}

/** The campus clock, updated every 20 seconds. */
function useNow() {
  const [now, setNow] = useState(nowTime())
  useEffect(() => {
    const timer = setInterval(() => setNow(nowTime()), 20_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

function Count({ value, label, status }: { value: number; label: string; status: 'free' | 'held' | 'booked' }) {
  const n = useCountUp(value)
  const tone = { free: 'text-free', held: 'text-pending', booked: 'text-booked' }[status]
  return (
    <div>
      <p className="font-serif text-[44px] leading-none tabular-nums md:text-[52px]">{n}</p>
      <p className={`mt-2 flex items-center gap-1.5 text-sm font-semibold ${tone}`}>
        <StatusMark status={status} />
        {label}
      </p>
    </div>
  )
}

export function CampusToday() {
  const date = today()
  const now = useNow()
  const open = now >= DAY_START && now < DAY_END
  const start = open ? now : DAY_START
  const end = fromMinutes(Math.min(toMinutes(start) + 30, toMinutes(DAY_END)))
  const spaces = useSpaces()
  const avail = useAvailability({ date, start, end })
  const bookings = useBookings({ date }, { live: true })
  const lectures = useTimetable({ date }, { live: true })

  const counts = { FREE: 0, HELD: 0, OCCUPIED: 0 }
  avail.data?.forEach((a) => counts[a.status]++)
  const total = spaces.data?.length ?? 0

  // For each hour, how many spaces have a lecture or booking in it.
  const hours = Array.from({ length: 10 }, (_, i) => 8 + i)
  const busy = hours.map((h) => {
    const s = fromMinutes(h * 60)
    const e = fromMinutes((h + 1) * 60)
    return (spaces.data ?? []).filter((sp) =>
      blocksFor(sp.id, bookings.data ?? [], lectures.data ?? []).some((b) => b.kind !== 'cancelled' && overlaps(s, e, b.start, b.end)),
    ).length
  })
  // Bars are scaled to the busiest hour, so the shape of the day is easy to read.
  const peak = Math.max(1, ...busy)
  const nowHour = Number(now.slice(0, 2))
  const dayPos = Math.max(0, Math.min(1, (toMinutes(now) - toMinutes(DAY_START)) / (toMinutes(DAY_END) - toMinutes(DAY_START))))
  const ready = !!(spaces.data && bookings.data && lectures.data)

  return (
    <section aria-labelledby="today-title" className="overflow-hidden rounded-[8px] border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5 md:px-6">
        <h2 id="today-title" className="font-serif text-[22px]">
          Campus today
        </h2>
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <span className="live-dot size-2 rounded-[2px] bg-free" aria-hidden="true" />
          Live, {now} campus time
        </p>
      </div>

      <div className="grid gap-8 px-5 py-6 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:gap-10 md:px-6">
        <div>
          <p className="text-sm text-muted">{open ? `Right now, out of ${total} spaces` : `At ${DAY_START}, out of ${total} spaces`}</p>
          <div className="mt-4 grid grid-cols-3 gap-4">
            <Count value={counts.FREE} label="Free" status="free" />
            <Count value={counts.HELD} label="Held" status="held" />
            <Count value={counts.OCCUPIED} label="In use" status="booked" />
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-sm text-muted">Spaces in use each hour, busiest {peak} of {total}</p>
          <div className="relative mt-4" role="img" aria-label={ready ? hours.map((h, i) => `${h}:00, ${busy[i]} in use`).join('; ') : 'Loading'}>
            <div className="flex h-28 items-end gap-1.5 sm:gap-2">
              {hours.map((h, i) => {
                const pct = (busy[i] / peak) * 100
                const current = open && h === nowHour
                return (
                  <div key={h} className="group relative flex h-full flex-1 flex-col justify-end" title={`${h}:00 to ${h + 1}:00, ${busy[i]} of ${total} spaces in use`}>
                    {ready && (
                      <div
                        className={`bar-grow rounded-t-[3px] ${current ? 'bg-ink' : h < nowHour && open ? 'bg-ink/25' : 'bg-ink/50'} group-hover:bg-ink/80`}
                        style={{ height: `${Math.max(pct, 3) * 0.86}%`, ['--i' as string]: i }}
                      />
                    )}
                    <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 rounded-[4px] bg-text px-1.5 py-0.5 text-[11px] font-semibold text-background opacity-0 transition-opacity group-hover:opacity-100">
                      {busy[i]}
                    </span>
                  </div>
                )
              })}
            </div>
            {/* The day's progress, with a marker that moves with the clock. */}
            <div className="relative mt-2 h-1 rounded-[2px] bg-sunken">
              <div className="absolute inset-y-0 left-0 rounded-[2px] bg-ink/40 transition-[width] duration-1000" style={{ width: `${dayPos * 100}%` }} />
              {open && <div className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-[3px] bg-ink transition-[left] duration-1000" style={{ left: `${dayPos * 100}%` }} />}
            </div>
            <div className="mt-1.5 flex text-[11px] text-muted tabular-nums" aria-hidden="true">
              {hours.map((h) => (
                <span key={h} className={`flex-1 text-center ${open && h === nowHour ? 'font-semibold text-ink' : ''}`}>
                  {h}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

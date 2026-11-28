/** Free rooms: pick a day and time and see which spaces are free, held or occupied. */
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { AvailabilityStatus, SpaceType } from '../../api/types'
import { useUser } from '../../auth/AuthProvider'
import { canBookLecture, canRequest } from '../../auth/roles'
import { useAvailability, useBookings, useSpaces, useTimetable } from '../../hooks/queries'
import { blocksFor, DayStrip, DayStripKey, SlotFields, type Slot } from '../../components/booking'
import { AvailabilityLabel } from '../../components/Status'
import { Empty, ErrorState, Loading, PageHeader, useTitle } from '../../components/ui'
import { buttonClass } from '../../components/LinkButton'
import { DAY_END, isDate, isTime, nextSlotStart, fromMinutes, toMinutes, today } from '../../lib/time'

export const SPACE_TYPE_LABEL: Record<SpaceType, string> = { CLASSROOM: 'Classroom', HALL: 'Hall', OPEN_AREA: 'Open area' }
const TYPES: { value: SpaceType | ''; label: string }[] = [
  { value: '', label: 'All spaces' },
  { value: 'CLASSROOM', label: 'Classrooms' },
  { value: 'HALL', label: 'Halls' },
  { value: 'OPEN_AREA', label: 'Open areas' },
]
const ORDER: Record<AvailabilityStatus, number> = { FREE: 0, HELD: 1, OCCUPIED: 2 }

/** The slot from the address bar, or the next hour today. */
export function slotFromParams(params: URLSearchParams): Slot {
  const start = params.get('start')
  const end = params.get('end')
  const date = params.get('date')
  const s = start && isTime(start) ? start : nextSlotStart()
  return {
    date: date && isDate(date) ? date : today(),
    start: s,
    end: end && isTime(end) && end > s ? end : fromMinutes(Math.min(toMinutes(s) + 60, toMinutes(DAY_END))),
  }
}

export default function Availability() {
  useTitle('Free rooms')
  const user = useUser()
  const [params, setParams] = useSearchParams()
  const slot = slotFromParams(params)
  const type = (params.get('type') ?? '') as SpaceType | ''
  const onlyFree = params.get('free') === '1'

  const update = (next: Partial<Slot> & { type?: string; free?: boolean }) => {
    const merged = { ...slot, ...next }
    const p = new URLSearchParams({ date: merged.date, start: merged.start, end: merged.end })
    const t = next.type ?? type
    if (t) p.set('type', t)
    if (next.free ?? onlyFree) p.set('free', '1')
    setParams(p, { replace: true })
  }

  const availability = useAvailability({ date: slot.date, start: slot.start, end: slot.end, type: type || undefined })
  const spaces = useSpaces()
  const bookings = useBookings({ date: slot.date }, { live: true })
  const lectures = useTimetable({ date: slot.date }, { live: true })

  const rows = useMemo(() => {
    if (!availability.data || !spaces.data) return []
    return availability.data
      .map((a) => ({ a, space: spaces.data.find((s) => s.id === a.spaceId)! }))
      .filter((r) => r.space && (!onlyFree || r.a.status === 'FREE'))
      .sort((x, y) => ORDER[x.a.status] - ORDER[y.a.status] || x.space.name.localeCompare(y.space.name))
  }, [availability.data, spaces.data, onlyFree])

  const counts = { FREE: 0, HELD: 0, OCCUPIED: 0 }
  availability.data?.forEach((a) => counts[a.status]++)
  const past = slot.date < today()

  const actionFor = (spaceId: string, spaceType: SpaceType) => {
    const q = new URLSearchParams({ space: spaceId, date: slot.date, start: slot.start, end: slot.end }).toString()
    if (canRequest(user)) return { to: `/app/request?${q}`, label: 'Request' }
    if (canBookLecture(user) && spaceType === 'CLASSROOM') return { to: `/app/extra-lecture?${q}`, label: 'Book lecture' }
    return null
  }

  return (
    <>
      <PageHeader title="Free rooms" intro="Choose a day and time to see which spaces are free. The list refreshes every 5 seconds, so a room someone has just taken will drop off." />

      <div className="no-print space-y-5 rounded-[8px] border border-line bg-surface p-4 md:p-5">
        <SlotFields slot={slot} onChange={(s) => update(s)} />
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div role="radiogroup" aria-label="Space type" className="flex flex-wrap gap-1.5">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={type === t.value}
                onClick={() => update({ type: t.value })}
                className={`rounded-[6px] border px-3 py-1.5 text-sm ${type === t.value ? 'border-ink bg-ink text-on-ink font-semibold' : 'border-line-strong hover:bg-text/[0.05]'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--ink)]" checked={onlyFree} onChange={(e) => update({ free: e.target.checked })} />
            Only show free spaces
          </label>
        </div>
      </div>

      <div className="mt-6 mb-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="flex flex-wrap gap-x-5 gap-y-1" aria-live="polite">
          {availability.data &&
            (['FREE', 'HELD', 'OCCUPIED'] as const).map((st) => (
              <span key={st} className="flex items-center gap-2">
                <AvailabilityLabel status={st} />
                <span className="text-sm tabular-nums">{counts[st]}</span>
              </span>
            ))}
        </p>
        <DayStripKey />
      </div>
      {past && <p className="mb-3 text-sm text-pending">This day has passed. You can look, but not book.</p>}

      {availability.isPending || spaces.isPending ? (
        <Loading rows={6} label="Loading free rooms" />
      ) : availability.isError || spaces.isError ? (
        <ErrorState error={availability.error ?? spaces.error} onRetry={() => (availability.refetch(), spaces.refetch())} />
      ) : rows.length === 0 ? (
        <Empty title={onlyFree ? 'No free spaces at this time' : 'No spaces of this type'}>
          {onlyFree ? 'Try a different time, or a shorter slot. Held spaces may free up if the request is rejected.' : 'An admin can add spaces on the Spaces and items page.'}
        </Empty>
      ) : (
        <ul data-rows className="border-b border-line">
          {rows.map(({ a, space }) => {
            const action = a.status === 'FREE' && !past ? actionFor(space.id, space.type) : null
            return (
              <li key={space.id} className="grid gap-x-6 gap-y-3 border-t border-line py-4 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,15rem)] md:items-center">
                <div>
                  <p className="font-semibold">{space.name}</p>
                  <p className="text-[13px] text-muted">
                    {SPACE_TYPE_LABEL[space.type]}, {space.building}, {space.floor === 0 ? 'ground floor' : `floor ${space.floor}`}, seats {space.capacity}
                  </p>
                </div>
                <DayStrip blocks={blocksFor(space.id, bookings.data ?? [], lectures.data ?? [])} window={{ start: slot.start, end: slot.end }} />
                <div className="flex items-center justify-between gap-3 md:justify-end">
                  <div className="min-w-0 md:text-right">
                    <AvailabilityLabel status={a.status} />
                    <p className="text-[13px] text-muted">
                      {a.status === 'FREE' ? `Free until ${a.freeUntil}` : a.reason}
                    </p>
                  </div>
                  {action && (
                    <Link to={action.to} className={buttonClass('line', 'sm')}>
                      {action.label}
                    </Link>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

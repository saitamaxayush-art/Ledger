/** A record of what happened to the bookings and letters you are part of. Admins see everything. */
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { HistoryAction } from '../../api/types'
import { useHistory } from '../../hooks/queries'
import { Empty, ErrorState, Loading, PageHeader, useTitle } from '../../components/ui'
import { formatLongDate, formatStamp, ZONE } from '../../lib/time'

const ACTION_TEXT: Record<HistoryAction, string> = {
  REQUESTED: 'Requested',
  SIGNED: 'Signed',
  FORWARDED: 'Sent to HOD',
  APPROVED: 'Booked',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  BOOKED: 'Extra lecture',
  LECTURE_CANCELLED: 'Lecture cancelled',
  TIMETABLE_IMPORTED: 'Timetable',
}
const ACTION_TONE: Partial<Record<HistoryAction, string>> = { APPROVED: 'text-free', BOOKED: 'text-free', REJECTED: 'text-booked', CANCELLED: 'text-muted', LECTURE_CANCELLED: 'text-muted' }

const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(new Date(iso))

export default function HistoryPage() {
  useTitle('History')
  const q = useHistory()
  const [filter, setFilter] = useState<HistoryAction | ''>('')

  const groups = useMemo(() => {
    const out: { day: string; entries: NonNullable<typeof q.data> }[] = []
    for (const h of q.data ?? []) {
      if (filter && h.action !== filter) continue
      const day = dayKey(h.createdAt)
      const last = out.at(-1)
      if (last?.day === day) last.entries.push(h)
      else out.push({ day, entries: [h] })
    }
    return out
  }, [q.data, filter])

  return (
    <>
      <PageHeader title="History" intro="Every request, signature, rejection and cancellation that involves you, newest first. Entries cannot be edited." />
      <label className="mb-6 block text-sm">
        <span className="mb-1 block font-semibold">Show</span>
        <select className="field w-auto py-2 text-sm" value={filter} onChange={(e) => setFilter(e.target.value as HistoryAction | '')}>
          <option value="">Everything</option>
          {(Object.keys(ACTION_TEXT) as HistoryAction[]).map((a) => (
            <option key={a} value={a}>
              {ACTION_TEXT[a]}
            </option>
          ))}
        </select>
      </label>

      {q.isPending ? (
        <Loading rows={6} label="Loading history" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : groups.length === 0 ? (
        <Empty title="Nothing here yet">{filter ? 'No entries of this kind.' : 'When you request, sign or cancel something, it is recorded here.'}</Empty>
      ) : (
        <div className="space-y-10">
          {groups.map((g) => (
            <section key={g.day}>
              <h2 className="mb-2 font-serif text-xl">{formatLongDate(g.day)}</h2>
              <ol className="border-b border-line">
                {g.entries.map((h) => (
                  <li key={h.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-line py-3 sm:grid-cols-[3.5rem_9rem_minmax(0,1fr)]">
                    <p className="text-sm text-muted tabular-nums">{formatStamp(h.createdAt).split(', ').at(-1)}</p>
                    <p className={`text-sm font-semibold ${ACTION_TONE[h.action] ?? ''}`}>{ACTION_TEXT[h.action]}</p>
                    <p className="col-start-2 text-[15px] sm:col-start-3">
                      {h.letterId ? (
                        <Link to={`/app/letters/${h.letterId}`} className="underline-offset-4 hover:underline">
                          {h.summary}
                        </Link>
                      ) : (
                        h.summary
                      )}
                      <span className="block text-[13px] text-muted">by {h.actorName}</span>
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </>
  )
}

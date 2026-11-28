/** Every booking on campus for one day, with filters. */
import { useSearchParams } from 'react-router'
import type { BookingStatus, BookingType } from '../../api/types'
import { useUser } from '../../auth/AuthProvider'
import { isAdmin } from '../../auth/roles'
import { useBookings, useLookups } from '../../hooks/queries'
import { BookingRow, DateStepper } from '../../components/booking'
import { CancelBookingButton, canCancel } from '../../components/CancelBooking'
import { BOOKING_STATUS_TEXT } from '../../components/Status'
import { Empty, ErrorState, Loading, PageHeader, useTitle } from '../../components/ui'
import { isDate, today } from '../../lib/time'

export default function Bookings() {
  useTitle('Bookings')
  const user = useUser()
  const [params, setParams] = useSearchParams()
  const date = isDate(params.get('date') ?? '') ? params.get('date')! : today()
  const type = (params.get('type') ?? '') as BookingType | ''
  const status = (params.get('status') ?? '') as BookingStatus | ''
  const mine = params.get('mine') === '1'

  const set = (key: string, value: string) => {
    const p = new URLSearchParams(params)
    if (value) p.set(key, value)
    else p.delete(key)
    setParams(p, { replace: true })
  }

  const q = useBookings({ date, type: type || undefined, status: status || undefined, mine: mine || undefined }, { live: true })
  const look = useLookups()
  const t = today()

  return (
    <>
      <PageHeader title="Bookings" intro="Everything booked or requested on campus for one day: events, extra lectures and requests still waiting for a signature." />

      <div className="no-print mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <DateStepper date={date} onChange={(d) => set('date', d === today() ? '' : d)} />
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block font-semibold">Type</span>
            <select className="field w-auto py-2 text-sm" value={type} onChange={(e) => set('type', e.target.value)}>
              <option value="">All types</option>
              <option value="EVENT">Events</option>
              <option value="EXTRA_LECTURE">Extra lectures</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-semibold">Status</span>
            <select className="field w-auto py-2 text-sm" value={status} onChange={(e) => set('status', e.target.value)}>
              <option value="">Any status</option>
              {(Object.keys(BOOKING_STATUS_TEXT) as BookingStatus[]).map((s) => (
                <option key={s} value={s}>
                  {BOOKING_STATUS_TEXT[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--ink)]" checked={mine} onChange={(e) => set('mine', e.target.checked ? '1' : '')} />
            Only mine
          </label>
        </div>
      </div>

      {q.isPending ? (
        <Loading rows={5} label="Loading bookings" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <Empty title="Nothing booked for this day">
          {type || status || mine ? 'No bookings match these filters. Clear a filter to see more.' : 'Every space is free apart from timetabled lectures. Check free rooms to see them.'}
        </Empty>
      ) : (
        <ul data-rows className="border-b border-line">
          {q.data.map((b) => (
            <BookingRow
              key={b.id}
              booking={b}
              spaceName={look.spaceName(b.spaceId)}
              who={b.clubId ? `${look.clubName(b.clubId)}, requested by ${look.userName(b.requestedBy)}` : look.userName(b.requestedBy)}
              actions={canCancel(b, user.id, isAdmin(user), t) && <CancelBookingButton booking={b} spaceName={look.spaceName(b.spaceId)} />}
            />
          ))}
        </ul>
      )}
    </>
  )
}

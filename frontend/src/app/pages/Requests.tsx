/** Letters: what is waiting for you, and the requests from your clubs. Admins see all of them. */
import { useState } from 'react'
import type { BookingStatus } from '../../api/types'
import { useUser } from '../../auth/AuthProvider'
import { canRequest, canSign, isAdmin, isMentor } from '../../auth/roles'
import { useBookings, useClubs, useLookups } from '../../hooks/queries'
import { BookingRow } from '../../components/booking'
import { CancelBookingButton, canCancel } from '../../components/CancelBooking'
import { BOOKING_STATUS_TEXT } from '../../components/Status'
import { Empty, ErrorState, Loading, PageHeader, Section, useTitle } from '../../components/ui'
import { LinkButton } from '../../components/LinkButton'
import { today } from '../../lib/time'

function Waiting() {
  const q = useBookings({ awaiting: 'me' }, { live: true })
  const look = useLookups()
  return (
    <Section title="Waiting for your signature" aside={q.data && <span className="text-muted">{q.data.length} waiting</span>}>
      {q.isPending ? (
        <Loading rows={2} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <Empty title="Nothing to sign">Letters sent to you appear here. You also get a notification for each one.</Empty>
      ) : (
        <ul data-rows className="border-b border-line">
          {q.data.map((b) => (
            <BookingRow key={b.id} booking={b} showDate spaceName={look.spaceName(b.spaceId)} who={`${look.clubName(b.clubId)}, requested by ${look.userName(b.requestedBy)}`} />
          ))}
        </ul>
      )}
    </Section>
  )
}

/** Event requests for a set of clubs, with a status filter. */
function ClubRequests({ title, clubIds, all = false }: { title: string; clubIds: string[]; all?: boolean }) {
  const user = useUser()
  const clubs = useClubs()
  const [clubId, setClubId] = useState('')
  const [status, setStatus] = useState<BookingStatus | ''>('')
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming')
  const q = useBookings({ type: 'EVENT', clubId: clubId || undefined, status: status || undefined })
  const look = useLookups()
  const t = today()
  const rows = (q.data ?? [])
    .filter((b) => all || (b.clubId && clubIds.includes(b.clubId)))
    .filter((b) => (when === 'upcoming' ? b.date >= t : b.date < t))
  if (when === 'past') rows.reverse()
  const options = clubs.data?.filter((c) => all || clubIds.includes(c.id)) ?? []

  return (
    <Section title={title}>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div role="radiogroup" aria-label="When" className="flex rounded-[6px] border border-line-strong p-0.5">
          {(['upcoming', 'past'] as const).map((w) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={when === w}
              onClick={() => setWhen(w)}
              className={`rounded-[4px] px-3 py-1.5 text-sm ${when === w ? 'bg-ink font-semibold text-on-ink' : 'hover:bg-text/[0.05]'}`}
            >
              {w === 'upcoming' ? 'Upcoming' : 'Past'}
            </button>
          ))}
        </div>
        {options.length > 1 && (
          <label className="text-sm">
            <span className="sr-only">Club</span>
            <select className="field w-auto py-2 text-sm" value={clubId} onChange={(e) => setClubId(e.target.value)}>
              <option value="">{all ? 'All clubs' : 'All your clubs'}</option>
              {options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-sm">
          <span className="sr-only">Status</span>
          <select className="field w-auto py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value as BookingStatus | '')}>
            <option value="">Any status</option>
            {(Object.keys(BOOKING_STATUS_TEXT) as BookingStatus[]).map((s) => (
              <option key={s} value={s}>
                {BOOKING_STATUS_TEXT[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {q.isPending ? (
        <Loading rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <Empty title={when === 'upcoming' ? 'No upcoming requests' : 'No past requests'} action={canRequest(user) && when === 'upcoming' ? <LinkButton to="/app/request" size="sm">Request a space</LinkButton> : undefined}>
          {status || clubId ? 'Nothing matches these filters.' : when === 'upcoming' ? 'Requests from these clubs will appear here.' : 'Earlier requests will appear here.'}
        </Empty>
      ) : (
        <ul data-rows className="border-b border-line">
          {rows.map((b) => (
            <BookingRow
              key={b.id}
              booking={b}
              showDate
              spaceName={look.spaceName(b.spaceId)}
              who={`${look.clubName(b.clubId)}, requested by ${look.userName(b.requestedBy)}`}
              actions={canCancel(b, user.id, isAdmin(user), t) && <CancelBookingButton booking={b} spaceName={look.spaceName(b.spaceId)} />}
            />
          ))}
        </ul>
      )}
    </Section>
  )
}

function DepartmentRequests() {
  const user = useUser()
  const clubs = useClubs()
  if (clubs.isPending) return <Loading rows={3} />
  const ids = clubs.data?.filter((c) => c.department === user.department).map((c) => c.id) ?? []
  return <ClubRequests title={`Clubs in ${user.department}`} clubIds={ids} />
}

export default function Requests() {
  useTitle('Letters')
  const user = useUser()
  return (
    <>
      <PageHeader
        title="Letters"
        intro="Each request for a space comes with a permission letter. It goes to the club's mentor, who may send it on to the HOD. The space is booked once the last person signs."
        actions={canRequest(user) && <LinkButton to="/app/request">Request a space</LinkButton>}
      />
      <div className="space-y-12">
        {canSign(user) && <Waiting />}
        {canRequest(user) && <ClubRequests title="Requests from your clubs" clubIds={user.clubIds} />}
        {isMentor(user) && <ClubRequests title="Clubs you mentor" clubIds={user.mentorOfClubIds} />}
        {user.role === 'HOD' && <DepartmentRequests />}
        {isAdmin(user) && <ClubRequests title="All requests" clubIds={[]} all />}
      </div>
    </>
  )
}

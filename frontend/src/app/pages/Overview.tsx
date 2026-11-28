/** The first page after signing in. It shows what needs this person's attention. */
import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { useUser } from '../../auth/AuthProvider'
import { canBookLecture, canRequest, canSign, isAdmin, roleLine } from '../../auth/roles'
import { useAvailability, useBookings, useLookups, useNotifications, useSpaces, useTimetable } from '../../hooks/queries'
import { BookingRow } from '../../components/booking'
import { Empty, ErrorState, Loading, Section, useTitle } from '../../components/ui'
import { AvailabilityLabel } from '../../components/Status'
import { LinkButton } from '../../components/LinkButton'
import { DAY_END, fromMinutes, nowTime, toMinutes, today, formatLongDate } from '../../lib/time'
import { LectureList } from './ExtraLecture'
import { CampusToday } from './CampusToday'

function greeting() {
  const h = Number(nowTime().slice(0, 2))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

/** Which spaces are free right now, for the next hour. */
function FreeNow() {
  const now = nowTime()
  const start = now < '08:00' ? '08:00' : now
  const end = fromMinutes(Math.min(toMinutes(start) + 60, toMinutes(DAY_END)))
  const closed = start >= DAY_END
  const q = useAvailability({ date: today(), start, end })
  const look = useLookups()
  const free = q.data?.filter((a) => a.status === 'FREE') ?? []

  return (
    <Section title="Free in the next hour" aside={<Link to="/app/availability" className="font-semibold text-ink underline-offset-4 hover:underline">All rooms</Link>}>
      {closed ? (
        <Empty title="The campus day has ended">Bookings run from 08:00 to 18:00. Check tomorrow's free rooms instead.</Empty>
      ) : q.isPending ? (
        <Loading rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : free.length === 0 ? (
        <Empty title="Nothing is free right now">Every space is in use or held until at least {end}.</Empty>
      ) : (
        <ul data-rows className="grid gap-px overflow-hidden rounded-[8px] border border-line bg-line sm:grid-cols-2">
          {free.slice(0, 6).map((a) => (
            <li key={a.spaceId} className="flex items-center justify-between gap-3 bg-surface px-4 py-3 transition-colors hover:bg-sunken">
              <div className="min-w-0">
                <p className="truncate font-semibold">{look.spaceName(a.spaceId)}</p>
                <p className="text-[13px] text-muted">Free until {a.freeUntil}</p>
              </div>
              <AvailabilityLabel status="FREE" />
            </li>
          ))}
        </ul>
      )}
      {free.length > 6 && <p className="mt-2 text-sm text-muted">And {free.length - 6} more.</p>}
    </Section>
  )
}

function Waiting() {
  const q = useBookings({ awaiting: 'me' }, { live: true })
  const look = useLookups()
  return (
    <Section title="Waiting for your signature" aside={<Link to="/app/requests" className="font-semibold text-ink underline-offset-4 hover:underline">All letters</Link>}>
      {q.isPending ? (
        <Loading rows={2} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <Empty title="No letters are waiting for you">When a club asks you to sign, the letter shows up here and in your notifications.</Empty>
      ) : (
        <ul data-rows className="border-b border-line">
          {q.data.map((b) => (
            <BookingRow key={b.id} booking={b} showDate spaceName={look.spaceName(b.spaceId)} who={look.clubName(b.clubId)} />
          ))}
        </ul>
      )}
    </Section>
  )
}

function MyRequests() {
  const q = useBookings({ mine: true, type: 'EVENT' })
  const look = useLookups()
  const upcoming = q.data?.filter((b) => b.date >= today()).slice(0, 5) ?? []
  return (
    <Section title="Your requests" aside={<Link to="/app/requests" className="font-semibold text-ink underline-offset-4 hover:underline">All letters</Link>}>
      {q.isPending ? (
        <Loading rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : upcoming.length === 0 ? (
        <Empty title="No upcoming requests" action={<LinkButton to="/app/request" size="sm">Request a space</LinkButton>}>
          Find a free room, fill in the event details, and your mentor gets the letter to sign.
        </Empty>
      ) : (
        <ul data-rows className="border-b border-line">
          {upcoming.map((b) => (
            <BookingRow key={b.id} booking={b} showDate spaceName={look.spaceName(b.spaceId)} who={look.clubName(b.clubId)} />
          ))}
        </ul>
      )}
    </Section>
  )
}

function AdminSummary() {
  const spaces = useSpaces()
  const lectures = useTimetable({ date: today() })
  const pending = useBookings({ status: 'PENDING_MENTOR' })
  const pendingHod = useBookings({ status: 'PENDING_HOD' })
  const links = [
    { to: '/app/admin/timetable', label: 'Timetable', note: lectures.data ? `${lectures.data.filter((l) => !l.cancelled).length} lectures today` : 'Loading' },
    { to: '/app/admin/allocations', label: 'Allocations', note: 'Items in use by date' },
    { to: '/app/admin/resources', label: 'Spaces and items', note: spaces.data ? `${spaces.data.length} spaces` : 'Loading' },
    { to: '/app/requests', label: 'Letters in progress', note: pending.data && pendingHod.data ? `${pending.data.length + pendingHod.data.length} waiting for a signature` : 'Loading' },
  ]
  return (
    <Section title="Admin">
      <ul className="grid gap-3 sm:grid-cols-2">
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} className="lift group flex items-start justify-between rounded-[8px] border border-line bg-surface px-4 py-3.5 hover:border-line-strong">
              <span>
                <span className="block font-semibold">{l.label}</span>
                <span className="text-sm text-muted">{l.note}</span>
              </span>
              <ArrowUpRight size={18} className="text-muted transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}

export default function Overview() {
  const user = useUser()
  useTitle('Overview')
  const notes = useNotifications()
  const unread = notes.data?.filter((n) => !n.read).length ?? 0

  return (
    <>
      <header className="mb-8">
        <p className="text-sm text-muted">{formatLongDate(today())}</p>
        <h1 className="mt-1 font-serif text-[34px] leading-tight md:text-[42px]">
          {greeting()}, {user.name}
        </h1>
        <p className="mt-2 text-muted">
          {roleLine(user)}
          {unread > 0 && (
            <>
              {'. '}
              <Link to="/app/notifications" className="font-semibold text-ink underline underline-offset-4">
                {unread} unread {unread === 1 ? 'notification' : 'notifications'}
              </Link>
            </>
          )}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <LinkButton to="/app/availability">Check free rooms</LinkButton>
          {canRequest(user) && <LinkButton to="/app/request" tone="line">Request a space</LinkButton>}
          {canBookLecture(user) && <LinkButton to="/app/extra-lecture" tone="line">Book an extra lecture</LinkButton>}
        </div>
      </header>

      <div className="mb-12">
        <CampusToday />
      </div>

      <div className="stagger-grid grid grid-cols-[minmax(0,1fr)] gap-12 xl:grid-cols-2">
        {canSign(user) && <Waiting />}
        {canRequest(user) && <MyRequests />}
        {canBookLecture(user) && (
          <Section title="Your lectures today" aside={<Link to="/app/extra-lecture" className="font-semibold text-ink underline-offset-4 hover:underline">Manage</Link>}>
            <LectureList date={today()} />
          </Section>
        )}
        {isAdmin(user) && <AdminSummary />}
        <FreeNow />
      </div>
    </>
  )
}

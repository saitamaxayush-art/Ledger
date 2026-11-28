/** Admin: which items are given out for a day and time, and to which bookings. */
import { useState } from 'react'
import { Link } from 'react-router'
import { useBookings, useItemAvailability, useItems, useLookups } from '../../../hooks/queries'
import { DateStepper, SlotFields, type Slot } from '../../../components/booking'
import { BookingStatusLabel } from '../../../components/Status'
import { Empty, ErrorState, Loading, PageHeader, Section, useTitle } from '../../../components/ui'
import { overlaps, today } from '../../../lib/time'

export default function Allocations() {
  useTitle('Allocations')
  const [slot, setSlot] = useState<Slot>({ date: today(), start: '08:00', end: '18:00' })
  const items = useItems()
  const free = useItemAvailability({ date: slot.date, start: slot.start, end: slot.end })
  const bookings = useBookings({ date: slot.date }, { live: true })
  const look = useLookups()

  const active = (bookings.data ?? []).filter(
    (b) => (b.status === 'PENDING_MENTOR' || b.status === 'PENDING_HOD' || b.status === 'APPROVED') && overlaps(slot.start, slot.end, b.startTime, b.endTime),
  )
  const withItems = active.filter((b) => b.items.length > 0)

  return (
    <>
      <PageHeader title="Allocations" intro="Items given out for a time window. Pending requests hold their items until they are signed or rejected, so they count as in use." />

      <div className="mb-8 space-y-4 rounded-[8px] border border-line bg-surface p-4 md:p-5">
        <DateStepper date={slot.date} onChange={(date) => setSlot({ ...slot, date })} />
        <SlotFields slot={slot} onChange={setSlot} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Section title="Items">
          {items.isPending || free.isPending ? (
            <Loading rows={5} />
          ) : items.isError || free.isError ? (
            <ErrorState error={items.error ?? free.error} onRetry={() => (items.refetch(), free.refetch())} />
          ) : items.data.length === 0 ? (
            <Empty title="No items yet">Add items on the Spaces and items page.</Empty>
          ) : (
            <ul data-rows className="border-b border-line">
              {items.data.map((item) => {
                const available = free.data.find((a) => a.itemId === item.id)?.available ?? item.totalQuantity
                const used = item.totalQuantity - available
                const pct = item.totalQuantity ? (used / item.totalQuantity) * 100 : 0
                return (
                  <li key={item.id} className="border-t border-line py-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-sm tabular-nums">
                        <span className="font-semibold">{used}</span> in use, {available} free of {item.totalQuantity}
                      </p>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-[2px] bg-free/[0.16]" role="img" aria-label={`${used} of ${item.totalQuantity} in use`}>
                      <div className={`h-full ${available === 0 ? 'bg-booked' : 'bg-ink'}`} style={{ width: `${pct}%` }} />
                    </div>
                    {available === 0 && <p className="mt-1 text-[13px] font-semibold text-booked">None left for this window</p>}
                  </li>
                )
              })}
            </ul>
          )}
        </Section>

        <Section title="Bookings using items">
          {bookings.isPending ? (
            <Loading rows={4} />
          ) : bookings.isError ? (
            <ErrorState error={bookings.error} onRetry={() => bookings.refetch()} />
          ) : withItems.length === 0 ? (
            <Empty title="No items given out">No booking in this window asked for items.</Empty>
          ) : (
            <ul data-rows className="border-b border-line">
              {withItems.map((b) => (
                <li key={b.id} className="border-t border-line py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold">
                      {b.letterId ? (
                        <Link to={`/app/letters/${b.letterId}`} className="underline-offset-4 hover:underline">
                          {b.title}
                        </Link>
                      ) : (
                        b.title
                      )}
                    </p>
                    <BookingStatusLabel status={b.status} />
                  </div>
                  <p className="text-sm text-muted tabular-nums">
                    {b.startTime} to {b.endTime}, {look.spaceName(b.spaceId)}, {look.clubName(b.clubId) || look.userName(b.requestedBy)}
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {b.items.map((r) => (
                      <li key={r.itemId} className="rounded-[4px] bg-sunken px-2 py-1 text-[13px]">
                        {r.quantity} × {look.itemName(r.itemId)}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  )
}

/** Student panel: browse upcoming approved campus events, pay via QR if paid, view tickets, and cancel/request refund. */
import { useState } from 'react'
import { CalendarDays, MapPin, Ticket, Users } from 'lucide-react'
import type { UpcomingEvent } from '../../api/types'
import { useUser } from '../../auth/AuthProvider'
import { useRegisterForEvent, useRequestEventRefund, useUnregisterForEvent, useUpcomingEvents } from '../../hooks/queries'
import { EventTicket, PaymentQrCode } from '../../components/EventTicket'
import { Button, Dialog, Empty, ErrorState, Loading, PageHeader, Section, useTitle } from '../../components/ui'
import { useToast } from '../../components/Toast'
import { formatLongDate } from '../../lib/time'

export default function StudentEvents() {
  useTitle('Upcoming events')
  const user = useUser()
  const q = useUpcomingEvents()
  const book = useRegisterForEvent()
  const cancel = useUnregisterForEvent()
  const refund = useRequestEventRefund()
  const toast = useToast()

  const [payingEvent, setPayingEvent] = useState<UpcomingEvent | null>(null)
  const [qrNonce, setQrNonce] = useState(() => String(Math.random()))
  const [ticketView, setTicketView] = useState<{ event: UpcomingEvent; ticketCode: string } | null>(null)

  const handleBookClick = (ev: UpcomingEvent) => {
    if (ev.isPaid) {
      setQrNonce(`${ev.bookingId}-${user.id}-${Date.now()}-${Math.random()}`)
      setPayingEvent(ev)
      return
    }
    book.mutate(ev.bookingId, {
      onSuccess: (res) => {
        toast(`Booked a seat for ${ev.title}!`)
        setTicketView({ event: ev, ticketCode: res.ticketCode })
      },
    })
  }

  const confirmPaidBooking = () => {
    if (!payingEvent) return
    const ev = payingEvent
    book.mutate(ev.bookingId, {
      onSuccess: (res) => {
        setPayingEvent(null)
        toast(`Payment recorded & ticket generated for ${ev.title}!`)
        setTicketView({ event: ev, ticketCode: res.ticketCode })
      },
    })
  }

  return (
    <>
      <PageHeader
        title="Upcoming events"
        intro="Approved campus events you can attend. Free events book immediately; paid events generate a payment QR and ticket."
      />

      <Section title="Approved events">
        {q.isPending ? (
          <Loading rows={4} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.data.length === 0 ? (
          <Empty title="No upcoming approved events">
            When clubs get their event permissions approved, their events will appear here for you to book.
          </Empty>
        ) : (
          <ul data-rows className="border-b border-line">
            {q.data.map((ev) => {
              const full = ev.capacity > 0 && ev.registeredCount >= ev.capacity
              const busy = book.isPending || cancel.isPending || refund.isPending
              const refundPending = ev.registrationStatus === 'REFUND_REQUESTED'
              return (
                <li
                  key={ev.bookingId}
                  className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold">{ev.title}</p>
                      <span className="rounded-[4px] border border-line px-2 py-0.5 text-xs text-muted">
                        {ev.clubName}
                      </span>
                      <span className="rounded-[4px] border border-line px-2 py-0.5 text-xs font-medium">
                        {ev.isPaid ? `Paid · Rs. ${ev.ticketPrice}` : 'Free'}
                      </span>
                      {ev.registeredByMe && !refundPending && (
                        <span className="rounded-[4px] bg-ink px-2 py-0.5 text-xs font-semibold text-on-ink">
                          Ticket: {ev.ticketCode}
                        </span>
                      )}
                      {refundPending && (
                        <span className="rounded-[4px] border border-line px-2 py-0.5 text-xs text-muted">
                          Refund awaiting club approval (ticket active)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays size={14} aria-hidden="true" />
                        {ev.dayOfWeek}, {formatLongDate(ev.date)} · {ev.startTime}–{ev.endTime}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={14} aria-hidden="true" />
                        {ev.spaceName}{ev.building ? ` (${ev.building})` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users size={14} aria-hidden="true" />
                        {ev.registeredCount}{ev.capacity > 0 ? ` / ${ev.capacity}` : ''} booked
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {ev.registeredByMe ? (
                      <>
                        {ev.ticketCode && (
                          <Button
                            size="sm"
                            tone="line"
                            onClick={() => setTicketView({ event: ev, ticketCode: ev.ticketCode! })}
                          >
                            <Ticket size={14} aria-hidden="true" />
                            View ticket
                          </Button>
                        )}
                        {!ev.isPaid ? (
                          <Button
                            size="sm"
                            tone="line"
                            disabled={busy}
                            onClick={() =>
                              cancel.mutate(ev.bookingId, {
                                onSuccess: () => toast(`Cancelled seat for ${ev.title}.`),
                              })
                            }
                          >
                            Cancel seat
                          </Button>
                        ) : !refundPending ? (
                          <Button
                            size="sm"
                            tone="line"
                            disabled={busy}
                            onClick={() =>
                              refund.mutate(ev.bookingId, {
                                onSuccess: () => toast(`Refund request sent to ${ev.clubName}.`),
                              })
                            }
                          >
                            Request refund &amp; cancel
                          </Button>
                        ) : null}
                      </>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busy || full}
                        onClick={() => handleBookClick(ev)}
                      >
                        {full ? 'Full' : ev.isPaid ? `Pay Rs. ${ev.ticketPrice} & book` : 'Book event'}
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Section>

      <Dialog
        open={!!payingEvent}
        onClose={() => setPayingEvent(null)}
        title={payingEvent ? `Pay Rs. ${payingEvent.ticketPrice} for ${payingEvent.title}` : 'Pay for event'}
      >
        {payingEvent && (
          <div className="space-y-4 text-center">
            <p className="text-sm text-muted">
              Scan this UPI QR code to pay <span className="font-semibold text-text">Rs. {payingEvent.ticketPrice}</span> to{' '}
              <span className="font-semibold text-text">{payingEvent.clubName}</span>, then confirm to generate your ticket.
            </p>
            <PaymentQrCode seed={qrNonce} />
            <p className="font-mono text-xs text-muted">UPI Ref: LEDGER-{payingEvent.bookingId.toUpperCase()}</p>
            <div className="flex justify-end gap-2 pt-2">
              <Button tone="line" onClick={() => setPayingEvent(null)}>
                Cancel
              </Button>
              <Button busy={book.isPending} onClick={confirmPaidBooking}>
                I&apos;ve paid — Generate ticket
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={!!ticketView}
        onClose={() => setTicketView(null)}
        title="Your event ticket"
      >
        {ticketView && (
          <div className="space-y-4">
            <EventTicket
              eventTitle={ticketView.event.title}
              clubName={ticketView.event.clubName}
              dayOfWeek={ticketView.event.dayOfWeek}
              date={ticketView.event.date}
              startTime={ticketView.event.startTime}
              endTime={ticketView.event.endTime}
              spaceName={ticketView.event.spaceName}
              building={ticketView.event.building}
              studentName={user.name}
              ticketCode={ticketView.ticketCode}
              isPaid={ticketView.event.isPaid}
              ticketPrice={ticketView.event.ticketPrice}
            />
            <div className="flex justify-end">
              <Button tone="line" onClick={() => setTicketView(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  )
}

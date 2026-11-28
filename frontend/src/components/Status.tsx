/** Status labels. Each status has a word and a shape, so colour is never the only signal. */
import type { AvailabilityStatus, BookingStatus } from '../api/types'
import { StatusMark } from './StatusMark'

export const BOOKING_STATUS_TEXT: Record<BookingStatus, string> = {
  PENDING_MENTOR: 'Waiting for mentor',
  PENDING_HOD: 'Waiting for HOD',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
}

const BOOKING_TONE: Record<BookingStatus, string> = {
  PENDING_MENTOR: 'text-pending',
  PENDING_HOD: 'text-pending',
  APPROVED: 'text-free',
  REJECTED: 'text-booked',
  CANCELLED: 'text-muted',
}

function BookingShape({ status }: { status: BookingStatus }) {
  return (
    <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true" className="shrink-0">
      {(status === 'PENDING_MENTOR' || status === 'PENDING_HOD') && <path d="M5.5 .8 10.6 10H.4Z" fill="currentColor" />}
      {status === 'APPROVED' && <circle cx="5.5" cy="5.5" r="4.6" fill="currentColor" />}
      {status === 'REJECTED' && <rect x="1" y="1" width="9" height="9" rx="1" fill="currentColor" />}
      {status === 'CANCELLED' && <rect x="1" y="4.5" width="9" height="2" rx="1" fill="currentColor" />}
    </svg>
  )
}

export function BookingStatusLabel({ status, className = '' }: { status: BookingStatus; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap ${BOOKING_TONE[status]} ${className}`}>
      <BookingShape status={status} />
      {BOOKING_STATUS_TEXT[status]}
    </span>
  )
}

const AVAIL = {
  FREE: { mark: 'free', text: 'Free', tone: 'text-free' },
  HELD: { mark: 'held', text: 'Held', tone: 'text-pending' },
  OCCUPIED: { mark: 'booked', text: 'Occupied', tone: 'text-booked' },
} as const

export function AvailabilityLabel({ status, className = '' }: { status: AvailabilityStatus; className?: string }) {
  const a = AVAIL[status]
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap ${a.tone} ${className}`}>
      <StatusMark status={a.mark} />
      {a.text}
    </span>
  )
}

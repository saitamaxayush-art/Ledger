export type Status = 'free' | 'held' | 'booked'

/** Each status has its own shape as well as its own colour. */
export function StatusMark({ status }: { status: Status }) {
  return (
    <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true" className="shrink-0">
      {status === 'free' && <circle cx="5.5" cy="5.5" r="4" fill="none" stroke="var(--free)" strokeWidth="2.2" />}
      {status === 'held' && <path d="M5.5 .8 10.6 10H.4Z" fill="var(--pending)" />}
      {status === 'booked' && <rect x="1" y="1" width="9" height="9" rx="1" fill="var(--booked)" />}
    </svg>
  )
}

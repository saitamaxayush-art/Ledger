/** A "Cancel" button with a confirmation step. Used wherever a person can cancel their own booking. */
import { useState } from 'react'
import type { Booking } from '../api/types'
import { errorMessage } from '../api'
import { useCancelBooking } from '../hooks/queries'
import { formatDate } from '../lib/time'
import { Button, Dialog, FormAlert } from './ui'
import { useToast } from './Toast'

export function CancelBookingButton({ booking, spaceName }: { booking: Booking; spaceName: string }) {
  const [open, setOpen] = useState(false)
  const cancel = useCancelBooking()
  const toast = useToast()
  const pending = booking.status === 'PENDING_MENTOR' || booking.status === 'PENDING_HOD'

  const confirm = () =>
    cancel.mutate(booking.id, {
      onSuccess: () => {
        setOpen(false)
        toast(`${booking.title} is cancelled. ${spaceName} is free again.`)
      },
    })

  return (
    <>
      <Button tone="danger" size="sm" onClick={() => (cancel.reset(), setOpen(true))}>
        {pending ? 'Withdraw' : 'Cancel'}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={pending ? 'Withdraw this request?' : 'Cancel this booking?'}>
        <p className="text-[15px]">
          {booking.title}, {spaceName}, {formatDate(booking.date)} from {booking.startTime} to {booking.endTime}.
          {pending ? ' The letter stops and the slot is released.' : ' The space becomes free for others.'} This cannot be undone.
        </p>
        {cancel.isError && (
          <div className="mt-4">
            <FormAlert>{errorMessage(cancel.error)}</FormAlert>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button tone="line" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Button tone="danger" busy={cancel.isPending} onClick={confirm}>
            {pending ? 'Withdraw request' : 'Cancel booking'}
          </Button>
        </div>
      </Dialog>
    </>
  )
}

/** The UI only offers cancelling where the backend would allow it. The backend still checks. */
export function canCancel(booking: Booking, userId: string, isAdmin: boolean, todayDate: string) {
  const active = booking.status === 'PENDING_MENTOR' || booking.status === 'PENDING_HOD' || booking.status === 'APPROVED'
  return active && booking.date >= todayDate && (booking.requestedBy === userId || isAdmin)
}

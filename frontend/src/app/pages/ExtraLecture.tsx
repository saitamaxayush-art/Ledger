/** Faculty book an extra lecture straight away, and can cancel a timetabled lecture to free its room. */
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { errorMessage, isApiError, type TimetableEntry } from '../../api'
import { useUser } from '../../auth/AuthProvider'
import { useAvailability, useBookings, useCancelLecture, useCreateExtraLecture, useLookups, useSpaces, useTimetable } from '../../hooks/queries'
import { BookingRow, DateStepper, SlotFields, type Slot } from '../../components/booking'
import { CancelBookingButton } from '../../components/CancelBooking'
import { Button, Dialog, Empty, ErrorState, Field, FormAlert, Loading, PageHeader, Section, useTitle } from '../../components/ui'
import { useToast } from '../../components/Toast'
import { formatDate, nowTime, today } from '../../lib/time'
import { slotFromParams } from './Availability'

/** The signed-in faculty member's timetabled lectures on one date, each with a cancel button. */
export function LectureList({ date }: { date: string }) {
  const user = useUser()
  const q = useTimetable({ date })
  const look = useLookups()
  const mine = q.data?.filter((e) => e.facultyId === user.id) ?? []
  if (q.isPending) return <Loading rows={2} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  if (mine.length === 0) return <Empty title="No timetabled lectures">You have no lectures in the timetable on {formatDate(date)}.</Empty>
  return (
    <ul data-rows className="border-b border-line">
      {mine.map((e) => (
        <li key={e.id} className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-line py-4 sm:grid-cols-[4.25rem_minmax(0,1fr)_auto] sm:items-center">
          <p className="text-sm leading-snug font-semibold tabular-nums">
            {e.startTime}
            <span className="block font-normal text-muted">{e.endTime}</span>
          </p>
          <div className="min-w-0">
            <p className={`font-semibold ${e.cancelled ? 'text-muted line-through' : ''}`}>{e.subject}</p>
            <p className="text-sm text-muted">
              {e.className}, {look.spaceName(e.spaceId)}
            </p>
          </div>
          <div className="col-start-2 sm:col-start-3">
            {e.cancelled ? (
              <p className="text-sm font-semibold text-muted">Cancelled for this day, room is free</p>
            ) : (
              <CancelLecture entry={e} date={date} spaceName={look.spaceName(e.spaceId)} />
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

function CancelLecture({ entry, date, spaceName }: { entry: TimetableEntry; date: string; spaceName: string }) {
  const [open, setOpen] = useState(false)
  const cancel = useCancelLecture()
  const toast = useToast()
  const over = date < today() || (date === today() && entry.endTime <= nowTime())
  if (over) return <p className="text-sm text-muted">Already over</p>
  return (
    <>
      <Button tone="danger" size="sm" onClick={() => (cancel.reset(), setOpen(true))}>
        Cancel for this day
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Cancel this lecture?">
        <p className="text-[15px]">
          {entry.subject} for {entry.className}, {formatDate(date)}, {entry.startTime} to {entry.endTime}. {spaceName} becomes free for that time, so others can book it. Other weeks are not affected.
        </p>
        {cancel.isError && (
          <div className="mt-4">
            <FormAlert>{errorMessage(cancel.error)}</FormAlert>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button tone="line" onClick={() => setOpen(false)}>
            Keep the lecture
          </Button>
          <Button
            tone="danger"
            busy={cancel.isPending}
            onClick={() =>
              cancel.mutate(
                { id: entry.id, date },
                {
                  onSuccess: () => {
                    setOpen(false)
                    toast(`${entry.subject} is cancelled on ${formatDate(date)}. ${spaceName} is free from ${entry.startTime} to ${entry.endTime}.`)
                  },
                },
              )
            }
          >
            Cancel lecture
          </Button>
        </div>
      </Dialog>
    </>
  )
}

type Errors = Partial<Record<'className' | 'subject' | 'spaceId' | 'date' | 'startTime' | 'endTime', string>>

export default function ExtraLecture() {
  useTitle('Extra lecture')
  const [params] = useSearchParams()
  const toast = useToast()
  const [className, setClassName] = useState('')
  const [subject, setSubject] = useState('')
  const [slot, setSlot] = useState<Slot>(() => slotFromParams(params))
  const [spaceId, setSpaceId] = useState(params.get('space') ?? '')
  const [errors, setErrors] = useState<Errors>({})
  const [banner, setBanner] = useState<string | null>(null)
  const [listDate, setListDate] = useState(today())

  const spaces = useSpaces()
  const availability = useAvailability({ date: slot.date, start: slot.start, end: slot.end, type: 'CLASSROOM' })
  const mine = useBookings({ mine: true, type: 'EXTRA_LECTURE' })
  const create = useCreateExtraLecture()
  const look = useLookups()

  const classrooms = spaces.data?.filter((s) => s.type === 'CLASSROOM') ?? []
  const status = (id: string) => availability.data?.find((a) => a.spaceId === id)
  const chosen = status(spaceId)
  const takenNow = !!chosen && chosen.status !== 'FREE'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setBanner(null)
    const errs: Errors = {}
    if (!className.trim()) errs.className = 'Say which class the lecture is for.'
    if (!subject.trim()) errs.subject = 'Say which subject.'
    if (!spaceId) errs.spaceId = 'Choose a classroom.'
    setErrors(errs)
    if (Object.keys(errs).length) {
      setTimeout(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus())
      return
    }
    create.mutate(
      { className, subject, spaceId, date: slot.date, startTime: slot.start, endTime: slot.end },
      {
        onSuccess: () => {
          toast(`Booked. ${look.spaceName(spaceId)} is yours on ${formatDate(slot.date)} from ${slot.start} to ${slot.end}.`)
          setSpaceId('')
        },
        onError: (err) => {
          if (isApiError(err, 'VALIDATION') && err.field) setErrors({ [err.field]: err.message })
          else if (isApiError(err, 'SLOT_CLASH')) setBanner(`${err.message} The classroom list has been refreshed.`)
          else setBanner(errorMessage(err))
        },
      },
    )
  }

  const upcoming = mine.data?.filter((b) => b.date >= today() && b.status === 'APPROVED') ?? []

  return (
    <>
      <PageHeader title="Extra lecture" intro="Extra lectures are booked straight away, with no letter to sign. You can also cancel one of your timetabled lectures for a day, which frees the room." />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 xl:grid-cols-2">
        <Section title="Book an extra lecture">
          {spaces.isPending ? (
            <Loading rows={4} />
          ) : spaces.isError ? (
            <ErrorState error={spaces.error} onRetry={() => spaces.refetch()} />
          ) : (
            <form onSubmit={submit} noValidate className="space-y-5 pt-2">
              {banner && <FormAlert>{banner}</FormAlert>}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Class" error={errors.className} hint="For example: SY Class A">
                  {(p) => <input {...p} className="field" value={className} onChange={(e) => setClassName(e.target.value)} />}
                </Field>
                <Field label="Subject" error={errors.subject}>
                  {(p) => <input {...p} className="field" value={subject} onChange={(e) => setSubject(e.target.value)} />}
                </Field>
              </div>
              <SlotFields slot={slot} onChange={setSlot} errors={errors} minDate={today()} />
              <Field label="Classroom" error={errors.spaceId ?? (takenNow ? `Not free at this time (${chosen?.reason}).` : undefined)}>
                {(p) => (
                  <select {...p} className="field" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
                    <option value="">Choose a classroom</option>
                    {classrooms.map((s) => {
                      const a = status(s.id)
                      const note = !a ? '' : a.status === 'FREE' ? `free until ${a.freeUntil}` : a.status === 'HELD' ? 'held' : 'occupied'
                      return (
                        <option key={s.id} value={s.id} disabled={!!a && a.status !== 'FREE' && s.id !== spaceId}>
                          {s.name}, seats {s.capacity}
                          {note && ` (${note})`}
                        </option>
                      )
                    })}
                  </select>
                )}
              </Field>
              <Button type="submit" busy={create.isPending} disabled={takenNow}>
                Book extra lecture
              </Button>
            </form>
          )}
        </Section>

        <Section title="Your timetabled lectures">
          <div className="mb-4">
            <DateStepper date={listDate} onChange={setListDate} />
          </div>
          <LectureList date={listDate} />
        </Section>
      </div>

      <Section title="Your upcoming extra lectures" className="mt-12">
        {mine.isPending ? (
          <Loading rows={2} />
        ) : mine.isError ? (
          <ErrorState error={mine.error} onRetry={() => mine.refetch()} />
        ) : upcoming.length === 0 ? (
          <Empty title="No extra lectures booked">Lectures you book above appear here, and you can cancel them.</Empty>
        ) : (
          <ul data-rows className="border-b border-line">
            {upcoming.map((b) => (
              <BookingRow key={b.id} booking={b} showDate spaceName={look.spaceName(b.spaceId)} who="" actions={<CancelBookingButton booking={b} spaceName={look.spaceName(b.spaceId)} />} />
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}

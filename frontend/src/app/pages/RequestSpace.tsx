/** Club members request a space for an event. The request holds the slot and goes to the club's mentor. */
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Minus, Plus } from 'lucide-react'
import { errorMessage, isApiError, type SpaceType } from '../../api'
import { useUser } from '../../auth/AuthProvider'
import { useAvailability, useBookings, useClubs, useCreateEvent, useItemAvailability, useItems, useSpaces, useTimetable, useUsers } from '../../hooks/queries'
import { blocksFor, DayStrip, SlotFields, type Slot } from '../../components/booking'
import { AvailabilityLabel } from '../../components/Status'
import { Button, ErrorState, Field, FormAlert, Loading, PageHeader, useTitle } from '../../components/ui'
import { useToast } from '../../components/Toast'
import { formatLongDate, today } from '../../lib/time'
import { slotFromParams, SPACE_TYPE_LABEL } from './Availability'

type Errors = Partial<Record<'clubId' | 'title' | 'purpose' | 'ticketPrice' | 'spaceId' | 'date' | 'startTime' | 'endTime' | 'items', string>>

export default function RequestSpace() {
  useTitle('Request a space')
  const user = useUser()
  const navigate = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()

  const [clubId, setClubId] = useState(user.clubIds[0] ?? '')
  const [title, setTitle] = useState('')
  const [purpose, setPurpose] = useState('')
  const [isPaid, setIsPaid] = useState(false)
  const [ticketPrice, setTicketPrice] = useState('100')
  const [slot, setSlot] = useState<Slot>(() => slotFromParams(params))
  const [spaceId, setSpaceId] = useState(params.get('space') ?? '')
  const [qty, setQty] = useState<Record<string, number>>({})
  const [errors, setErrors] = useState<Errors>({})
  const [banner, setBanner] = useState<string | null>(null)

  const clubs = useClubs()
  const users = useUsers()
  const spaces = useSpaces()
  const items = useItems()
  const availability = useAvailability({ date: slot.date, start: slot.start, end: slot.end })
  const itemsFree = useItemAvailability({ date: slot.date, start: slot.start, end: slot.end })
  const dayBookings = useBookings({ date: slot.date }, { live: true })
  const lectures = useTimetable({ date: slot.date }, { live: true })
  const create = useCreateEvent()

  const myClubs = clubs.data?.filter((c) => user.clubIds.includes(c.id)) ?? []
  const activeClubId = clubId || myClubs[0]?.id || ''
  const club = myClubs.find((c) => c.id === activeClubId)
  const mentors = users.data?.filter((u) => u.mentorOfClubIds.includes(activeClubId)) ?? []
  const status = (id: string) => availability.data?.find((a) => a.spaceId === id)
  const chosen = spaces.data?.find((s) => s.id === spaceId)
  const chosenStatus = status(spaceId)
  const takenNow = !!chosenStatus && chosenStatus.status !== 'FREE'

  const grouped = useMemo(() => {
    const g: Record<SpaceType, typeof spaces.data> = { HALL: [], OPEN_AREA: [], CLASSROOM: [] }
    spaces.data?.forEach((s) => g[s.type]!.push(s))
    return g
  }, [spaces.data])

  // Keep item counts within what is free when the time changes.
  useEffect(() => {
    if (!itemsFree.data) return
    setQty((q) => {
      const next = { ...q }
      for (const a of itemsFree.data) if ((next[a.itemId] ?? 0) > a.available) next[a.itemId] = a.available
      return next
    })
  }, [itemsFree.data])

  const freeOf = (itemId: string) => itemsFree.data?.find((a) => a.itemId === itemId)?.available
  const picked = Object.entries(qty).filter(([, n]) => n > 0)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setBanner(null)
    const errs: Errors = {}
    if (!activeClubId) errs.clubId = 'Choose your club.'
    if (title.trim().length < 3) errs.title = 'Give the event a name of at least 3 characters.'
    if (purpose.trim().length < 10) errs.purpose = 'Describe the event in at least 10 characters.'
    if (isPaid && (!Number.isInteger(Number(ticketPrice)) || Number(ticketPrice) <= 0)) errs.ticketPrice = 'Enter a whole-number ticket price above 0.'
    if (!spaceId) errs.spaceId = 'Choose a space.'
    setErrors(errs)
    if (Object.keys(errs).length) {
      setTimeout(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus())
      return
    }
    create.mutate(
      {
        clubId: activeClubId,
        title,
        purpose,
        spaceId,
        date: slot.date,
        startTime: slot.start,
        endTime: slot.end,
        items: picked.map(([itemId, quantity]) => ({ itemId, quantity })),
        isPaid,
        ticketPrice: isPaid ? Number(ticketPrice) : 0,
      },
      {
        onSuccess: ({ letter }) => {
          toast(`Sent to ${mentors.map((m) => m.name).join(' and ') || 'your mentor'}. The slot is held for you until they decide.`)
          navigate(`/app/letters/${letter.id}`)
        },
        onError: (err) => {
          if (isApiError(err, 'VALIDATION') && err.field) setErrors({ [err.field]: err.message })
          else if (isApiError(err, 'SLOT_CLASH')) setBanner(`${err.message} The list of spaces has been refreshed.`)
          else setBanner(errorMessage(err))
        },
      },
    )
  }

  if (clubs.isPending || spaces.isPending || items.isPending) return <Loading rows={6} label="Loading the form" />
  if (clubs.isError || spaces.isError || items.isError) return <ErrorState error={clubs.error ?? spaces.error ?? items.error} onRetry={() => (clubs.refetch(), spaces.refetch(), items.refetch())} />

  return (
    <>
      <PageHeader
        title="Request a space"
        intro="Your request holds the slot straight away. Your club's mentor signs the letter, and may send it to the HOD. Once signed, the space is booked."
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <form onSubmit={submit} noValidate className="space-y-9">
          {banner && <FormAlert>{banner}</FormAlert>}

          <fieldset className="space-y-5">
            <legend className="mb-4 font-serif text-[22px]">The event</legend>
            <Field label="Club" error={errors.clubId}>
              {(p) => (
                <select {...p} className="field" value={activeClubId} onChange={(e) => setClubId(e.target.value)}>
                  {myClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Event name" error={errors.title} hint="For example: Coding night kickoff">
              {(p) => <input {...p} className="field" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />}
            </Field>
            <Field label="What is the event?" error={errors.purpose} hint={`This goes into the letter after "The event is". ${purpose.length} of 400 characters.`}>
              {(p) => (
                <textarea
                  {...p}
                 
                  className="field min-h-24"
                  maxLength={400}
                  placeholder="a welcome session for new members, with short talks"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                />
              )}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Event entry">
                {(p) => (
                  <select {...p} className="field" value={isPaid ? 'paid' : 'unpaid'} onChange={(e) => setIsPaid(e.target.value === 'paid')}>
                    <option value="unpaid">Unpaid (free entry)</option>
                    <option value="paid">Paid (ticketed)</option>
                  </select>
                )}
              </Field>
              {isPaid && (
                <Field label="Ticket price (Rs.)" error={errors.ticketPrice}>
                  {(p) => (
                    <input
                      {...p}
                      type="number"
                      min={1}
                      inputMode="numeric"
                      className="field"
                      value={ticketPrice}
                      onChange={(e) => setTicketPrice(e.target.value)}
                    />
                  )}
                </Field>
              )}
            </div>
          </fieldset>

          <fieldset className="space-y-5">
            <legend className="mb-4 font-serif text-[22px]">When and where</legend>
            <SlotFields slot={slot} onChange={setSlot} errors={errors} minDate={today()} />
            <Field
              label="Space"
              error={errors.spaceId}
              hint={availability.isFetching && !availability.data ? 'Checking which spaces are free' : 'Only free spaces can be chosen. Held and occupied ones are listed so you can see why.'}
            >
              {(p) => (
                <select {...p} className="field" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
                  <option value="">Choose a space</option>
                  {(['HALL', 'OPEN_AREA', 'CLASSROOM'] as SpaceType[]).map((t) => (
                    <optgroup key={t} label={`${SPACE_TYPE_LABEL[t]}s`}>
                      {grouped[t]!.map((s) => {
                        const a = status(s.id)
                        const note = !a ? '' : a.status === 'FREE' ? `free until ${a.freeUntil}` : a.status === 'HELD' ? 'held' : 'occupied'
                        return (
                          <option key={s.id} value={s.id} disabled={!!a && a.status !== 'FREE' && s.id !== spaceId}>
                            {s.name}, seats {s.capacity}
                            {note && ` (${note})`}
                          </option>
                        )
                      })}
                    </optgroup>
                  ))}
                </select>
              )}
            </Field>
            {chosen && (
              <div className="rounded-[8px] border border-line bg-surface p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{chosen.name} on this day</p>
                  {chosenStatus && <AvailabilityLabel status={chosenStatus.status} />}
                </div>
                <DayStrip blocks={blocksFor(chosen.id, dayBookings.data ?? [], lectures.data ?? [])} window={{ start: slot.start, end: slot.end }} />
                {takenNow && (
                  <p role="alert" className="mt-3 text-sm font-medium text-booked">
                    {chosen.name} is not free for this time ({chosenStatus?.reason}). Choose another space or time.
                  </p>
                )}
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend className="mb-1 font-serif text-[22px]">Items</legend>
            <p className="mb-4 text-sm text-muted">Optional. Numbers show how many are free for the time you chose.</p>
            {errors.items && <p className="mb-3 text-sm font-medium text-booked">{errors.items}</p>}
            <ul data-rows className="border-b border-line">
              {items.data.map((item) => {
                const free = freeOf(item.id)
                const n = qty[item.id] ?? 0
                const set = (v: number) => setQty((q) => ({ ...q, [item.id]: Math.max(0, Math.min(free ?? item.totalQuantity, v)) }))
                return (
                  <li key={item.id} className="flex items-center justify-between gap-4 border-t border-line py-3">
                    <div className="min-w-0">
                      <p className="font-medium">{item.name}</p>
                      <p className="text-[13px] text-muted">{free === undefined ? 'Checking' : free === 0 ? 'None free at this time' : `${free} of ${item.totalQuantity} free`}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => set(n - 1)} disabled={n === 0} className="grid size-9 place-items-center rounded-[6px] border border-line-strong disabled:opacity-40" aria-label={`One fewer ${item.name}`}>
                        <Minus size={15} aria-hidden="true" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={free}
                        value={n}
                        onChange={(e) => set(Number(e.target.value) || 0)}
                        className="field w-16 px-2 text-center tabular-nums"
                        aria-label={`Number of ${item.name}`}
                      />
                      <button type="button" onClick={() => set(n + 1)} disabled={free !== undefined && n >= free} className="grid size-9 place-items-center rounded-[6px] border border-line-strong disabled:opacity-40" aria-label={`One more ${item.name}`}>
                        <Plus size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </fieldset>

          <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
            <Button type="submit" busy={create.isPending} disabled={takenNow}>
              Send to mentor
            </Button>
            <p className="text-sm text-muted">{mentors.length ? `Goes to ${mentors.map((m) => m.name).join(' and ')}.` : club ? `${club.name} has no mentor yet.` : ''}</p>
          </div>
        </form>

        <aside className="xl:sticky xl:top-8 xl:self-start" aria-label="Summary">
          <div className="paper rounded-[6px] p-5">
            <p className="text-xs font-semibold text-muted">Demo, not an official document</p>
            <p className="mt-3 font-serif text-lg leading-snug">{title.trim() || 'Your event'}</p>
            <p className="mt-1 text-sm text-muted">{club?.name}</p>
            <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Space</dt>
                <dd className="text-right font-semibold">{chosen?.name ?? 'Not chosen'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Date</dt>
                <dd className="text-right font-semibold">{slot.date ? formatLongDate(slot.date) : ''}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Time</dt>
                <dd className="font-semibold tabular-nums">
                  {slot.start} to {slot.end}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Items</dt>
                <dd className="text-right font-semibold">{picked.length ? picked.map(([id, n]) => `${n} ${items.data.find((i) => i.id === id)?.name.toLowerCase()}`).join(', ') : 'None'}</dd>
              </div>
            </dl>
            <ol className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
              <li>1. You send the request. The slot is held.</li>
              <li>2. {mentors[0]?.name ?? 'Your mentor'} signs, or rejects with a reason.</li>
              <li>3. If needed, the mentor sends it on to the HOD to sign.</li>
              <li>4. The space is booked and you get a notification.</li>
            </ol>
          </div>
        </aside>
      </div>
    </>
  )
}

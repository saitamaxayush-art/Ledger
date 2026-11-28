/** One permission letter: the letter itself, where it is in the signing route, and what you can do with it. */
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Check, Printer } from 'lucide-react'
import { errorMessage, isApiError, type Booking, type Letter, type User } from '../../api'
import { useUser } from '../../auth/AuthProvider'
import { isAdmin, ROLE_LABEL } from '../../auth/roles'
import { useBooking, useLetter, useLookups, useRejectLetter, useSignLetter } from '../../hooks/queries'
import { SignaturePad, type SignaturePadHandle } from '../../components/SignaturePad'
import { CancelBookingButton, canCancel } from '../../components/CancelBooking'
import { BookingStatusLabel } from '../../components/Status'
import { Button, ErrorState, Field, FormAlert, Loading, useTitle } from '../../components/ui'
import { useToast } from '../../components/Toast'
import { formatLongDate, formatStamp, today } from '../../lib/time'

/* The letter on paper */

function LetterSheet({ letter, booking }: { letter: Letter; booking: Booking }) {
  const look = useLookups()
  const space = look.space(booking.spaceId)
  const to = letter.recipients.map((r) => `${r.name} (${r.step === 'MENTOR' ? 'club mentor' : 'HOD'})`).join(', ')
  const awaitingHod = booking.status === 'PENDING_HOD' && !letter.signatures.some((s) => s.role === 'HOD')
  const awaitingMentor = booking.status === 'PENDING_MENTOR'

  return (
    <article className="paper relative overflow-hidden rounded-[4px] px-6 py-8 sm:px-10 sm:py-10" aria-label="Permission letter">
      <p aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[24deg] font-serif text-[clamp(5rem,18vw,10rem)] whitespace-nowrap text-[#17191b]/[0.05] select-none">
        Demo
      </p>
      <p className="text-xs font-semibold text-muted">Demo, not an official document</p>
      <div className="mt-6 flex flex-wrap justify-between gap-x-6 gap-y-1 font-serif text-[16px]">
        <p>To: {to}</p>
        <p className="text-muted">{formatStamp(booking.createdAt)}</p>
      </div>
      <h2 className="mt-4 font-serif text-[22px] leading-snug font-semibold">
        Subject: Permission to use {space?.name ?? 'a space'} for {booking.title}
      </h2>
      <div className="mt-5 space-y-4 font-serif text-[17px] leading-[1.65]">
        {letter.body.split('\n\n').map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-line py-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted">Space</dt>
          <dd className="font-semibold">{space?.name}</dd>
        </div>
        <div>
          <dt className="text-muted">Date</dt>
          <dd className="font-semibold">{formatLongDate(booking.date)}</dd>
        </div>
        <div>
          <dt className="text-muted">Time</dt>
          <dd className="font-semibold tabular-nums">
            {booking.startTime} to {booking.endTime}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Club</dt>
          <dd className="font-semibold">{look.clubName(booking.clubId)}</dd>
        </div>
      </dl>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {letter.signatures.map((s) => (
          <figure key={s.signerId + s.signedAt} className="rounded-[4px] border border-line px-4 pt-2 pb-3">
            {s.imageDataUrl ? (
              <img src={s.imageDataUrl} alt={`Signature of ${s.signerName}`} className="mx-auto h-16 max-w-full object-contain" />
            ) : (
              <p className="h-16 font-serif text-2xl italic">{s.signerName}</p>
            )}
            <figcaption className="mt-1 border-t border-line pt-2 text-[13px]">
              <span className="font-semibold">{s.signerName}</span>, {s.role === 'HOD' ? 'HOD' : 'club mentor'}
              <span className="block text-muted">Signed {formatStamp(s.signedAt)}</span>
            </figcaption>
          </figure>
        ))}
        {(awaitingMentor || awaitingHod) && (
          <div className="grid min-h-28 place-items-center rounded-[4px] border border-dashed border-line-strong px-4 text-center text-[13px] text-muted">
            Waiting for the {awaitingMentor ? 'club mentor' : 'HOD'} to sign
          </div>
        )}
      </div>

      <p className="mt-6 text-[11px] break-all text-muted" title="A fingerprint of the letter text. If the text changed, this would change too.">
        Document fingerprint (SHA-256): {letter.documentHash}
      </p>
    </article>
  )
}

/* Where the letter is on its route */

type Step = { label: string; state: 'done' | 'now' | 'skipped' | 'todo' | 'stopped'; note?: string }

function stepsFor(letter: Letter, booking: Booking): Step[] {
  const mentorSig = letter.signatures.find((s) => s.role !== 'HOD')
  const hodSig = letter.signatures.find((s) => s.role === 'HOD')
  const forwarded = letter.recipients.some((r) => r.step === 'HOD')
  const st = booking.status
  const stopped = st === 'REJECTED' || st === 'CANCELLED'
  const stopWord = st === 'REJECTED' ? 'Rejected' : 'Cancelled'

  return [
    { label: 'Request sent, slot held', state: 'done', note: formatStamp(booking.createdAt) },
    {
      label: 'Mentor signs',
      state: mentorSig ? 'done' : st === 'PENDING_MENTOR' ? 'now' : stopped ? 'stopped' : 'todo',
      note: mentorSig ? `${mentorSig.signerName}, ${formatStamp(mentorSig.signedAt)}` : stopped ? stopWord : 'Waiting',
    },
    {
      label: 'HOD signs, if needed',
      state: hodSig ? 'done' : st === 'PENDING_HOD' ? 'now' : stopped && forwarded ? 'stopped' : mentorSig && !forwarded ? 'skipped' : 'todo',
      note: hodSig ? `${hodSig.signerName}, ${formatStamp(hodSig.signedAt)}` : st === 'PENDING_HOD' ? 'Waiting' : mentorSig && !forwarded ? 'Not needed' : stopped && forwarded ? stopWord : undefined,
    },
    { label: 'Space booked', state: st === 'APPROVED' ? 'done' : stopped ? 'stopped' : 'todo', note: st === 'APPROVED' ? 'Booked' : stopped ? 'Slot released' : undefined },
  ]
}

function Route({ letter, booking }: { letter: Letter; booking: Booking }) {
  const steps = stepsFor(letter, booking)
  return (
    <ol className="relative">
      {steps.map((s, i) => (
        <li key={s.label} className="relative flex gap-3 pb-5 last:pb-0">
          {i < steps.length - 1 && (
            <span aria-hidden="true" className={`absolute top-6 bottom-0 left-[11px] w-0.5 ${s.state === 'done' ? 'bg-ink' : 'border-l-2 border-dashed border-line-strong'}`} />
          )}
          <span
            aria-hidden="true"
            className={`relative z-10 grid size-6 shrink-0 place-items-center rounded-[4px] border-2 text-[11px] font-bold ${
              s.state === 'done'
                ? 'border-ink bg-ink text-on-ink'
                : s.state === 'now'
                  ? 'border-pending bg-surface text-pending'
                  : s.state === 'stopped'
                    ? 'border-booked bg-surface text-booked'
                    : 'border-line-strong bg-surface text-muted'
            }`}
          >
            {s.state === 'done' ? <Check size={14} strokeWidth={3} /> : s.state === 'stopped' ? '×' : s.state === 'skipped' ? '–' : i + 1}
          </span>
          <div className="-mt-0.5">
            <p className={`font-semibold ${s.state === 'skipped' || s.state === 'todo' ? 'text-muted' : ''}`}>
              {s.label}
              <span className="sr-only">: {s.state === 'now' ? 'in progress' : s.state === 'done' ? 'done' : s.state === 'stopped' ? 'stopped' : s.state === 'skipped' ? 'skipped' : 'not yet'}</span>
            </p>
            {s.note && <p className="text-[13px] text-muted">{s.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

/* Signing */

/** Shrinks the drawn signature so it stays small in storage. */
function toPng(canvas: HTMLCanvasElement) {
  const max = 600
  if (canvas.width <= max) return canvas.toDataURL('image/png')
  const out = document.createElement('canvas')
  out.width = max
  out.height = Math.round((canvas.height / canvas.width) * max)
  out.getContext('2d')!.drawImage(canvas, 0, 0, out.width, out.height)
  return out.toDataURL('image/png')
}

function SignPanel({ letter, booking, user }: { letter: Letter; booking: Booking; user: User }) {
  const pad = useRef<SignaturePadHandle>(null)
  const toast = useToast()
  const sign = useSignLetter()
  const reject = useRejectLetter()
  const [signed, setSigned] = useState(false)
  const [forward, setForward] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const mentorStep = booking.status === 'PENDING_MENTOR'

  const explain = (e: unknown) =>
    isApiError(e, 'INVALID_STATE') ? `This letter changed while you had it open. ${errorMessage(e)} The page has been refreshed.` : errorMessage(e)

  const doSign = () => {
    setProblem(null)
    const img = pad.current?.getImage()
    if (!img) {
      setProblem('Draw your signature in the box first, or use the sample signature.')
      return
    }
    sign.mutate(
      { id: letter.id, signatureImage: toPng(img), forwardToHod: mentorStep && forward },
      {
        onSuccess: () => toast(mentorStep && forward ? 'Signed and sent to the HOD.' : `Signed. ${booking.title} is approved and the space is booked.`),
        onError: (e) => setProblem(explain(e)),
      },
    )
  }

  const doReject = () => {
    setProblem(null)
    if (reason.trim().length < 5) {
      setProblem('Give a reason of at least 5 characters, so the club knows what to change.')
      return
    }
    reject.mutate(
      { id: letter.id, reason },
      {
        onSuccess: () => toast(`Rejected. The club has been told, and the slot is released.`),
        onError: (e) => setProblem(explain(e)),
      },
    )
  }

  return (
    <section aria-labelledby="sign-title" className="rounded-[8px] border-2 border-ink/50 bg-surface p-5">
      <h2 id="sign-title" className="font-serif text-[22px]">
        Your signature is needed
      </h2>
      <p className="mt-1 text-sm text-muted">
        As {mentorStep ? 'the club mentor' : 'the HOD'}, sign to approve or reject with a reason. Signing as {user.name}.
      </p>

      {problem && (
        <div className="mt-4">
          <FormAlert>{problem}</FormAlert>
        </div>
      )}

      {!rejecting ? (
        <>
          <div className="mt-4 h-40 overflow-hidden rounded-[6px] border border-dashed border-line-strong bg-[#fdfdfb]">
            <SignaturePad ref={pad} label="Signature pad. Draw your signature with a mouse, finger or pen." onSigned={() => setSigned(true)} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <button type="button" className="font-semibold text-ink underline-offset-4 hover:underline" onClick={() => void pad.current?.signForMe(true)}>
              Use sample signature
            </button>
            <button
              type="button"
              className="text-muted underline-offset-4 hover:text-text hover:underline disabled:opacity-40"
              disabled={!signed}
              onClick={() => {
                pad.current?.clear()
                setSigned(false)
              }}
            >
              Clear
            </button>
          </div>

          {mentorStep && (
            <label className="mt-5 flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--ink)]" checked={forward} onChange={(e) => setForward(e.target.checked)} />
              <span>
                <span className="font-semibold">Also send to HOD</span>
                <span className="block text-muted">The HOD signs after you, and the space is booked only once they do.</span>
              </span>
            </label>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <Button busy={sign.isPending} onClick={doSign}>
              {mentorStep && forward ? 'Sign and send to HOD' : 'Sign letter'}
            </Button>
            <Button tone="danger" onClick={() => (setRejecting(true), setProblem(null))}>
              Reject
            </Button>
          </div>
        </>
      ) : (
        <div className="mt-4 space-y-4">
          <Field label="Reason for rejecting" hint="The club sees this. Say what they could change.">
            {(p) => <textarea {...p} className="field min-h-24" maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button tone="danger" busy={reject.isPending} onClick={doReject}>
              Reject letter
            </Button>
            <Button tone="line" onClick={() => (setRejecting(false), setProblem(null))}>
              Back to signing
            </Button>
          </div>
        </div>
      )}
      <p className="mt-4 text-[13px] text-muted">Your drawn signature is stored with this letter only.</p>
    </section>
  )
}

/* Page */

export default function LetterPage() {
  const { id } = useParams()
  const user = useUser()
  const letter = useLetter(id)
  const booking = useBooking(letter.data?.bookingId)
  const look = useLookups()
  useTitle(booking.data ? `Letter: ${booking.data.title}` : 'Letter')

  if (letter.isPending || (letter.data && booking.isPending)) return <Loading rows={6} label="Loading the letter" />
  if (letter.isError || booking.isError) {
    const e = letter.error ?? booking.error
    const title = isApiError(e, 'NOT_FOUND') ? 'This letter does not exist' : isApiError(e, 'FORBIDDEN') ? 'You cannot open this letter' : 'This letter could not be loaded'
    return (
      <div className="max-w-xl">
        <ErrorState asHeading title={title} error={e} onRetry={isApiError(e, 'NOT_FOUND') || isApiError(e, 'FORBIDDEN') ? undefined : () => letter.refetch()} />
        <Link to="/app/requests" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
          <ArrowLeft size={16} aria-hidden="true" /> All letters
        </Link>
      </div>
    )
  }

  const l = letter.data
  const b = booking.data!
  const step = b.status === 'PENDING_MENTOR' ? 'MENTOR' : b.status === 'PENDING_HOD' ? 'HOD' : null
  const mySignatureNeeded = !!step && l.recipients.some((r) => r.userId === user.id && r.step === step) && !l.signatures.some((s) => s.signerId === user.id)

  return (
    <>
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link to="/app/requests" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> All letters
        </Link>
        <Button tone="line" size="sm" onClick={() => window.print()}>
          <Printer size={15} aria-hidden="true" /> Print
        </Button>
      </div>

      <header className="mb-8">
        <h1 className="font-serif text-[34px] leading-tight md:text-[42px]">{b.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
          <BookingStatusLabel status={b.status} />
          <span>
            {look.clubName(b.clubId)}, requested by {look.userName(b.requestedBy)}
          </span>
        </div>
        {mySignatureNeeded && (
          <a href="#sign-title" className="no-print mt-4 inline-flex rounded-[6px] bg-ink px-4 py-2.5 text-sm font-semibold text-on-ink xl:hidden">
            Your signature is needed: go to signing
          </a>
        )}
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <LetterSheet letter={l} booking={b} />
        </div>
        <aside className="no-print space-y-6 xl:sticky xl:top-8 xl:self-start">
          {mySignatureNeeded && <SignPanel key={l.id + b.status} letter={l} booking={b} user={user} />}

          <section aria-labelledby="route-title" className="rounded-[8px] border border-line bg-surface p-5">
            <h2 id="route-title" className="mb-4 font-serif text-[22px]">
              Route
            </h2>
            <Route letter={l} booking={b} />
          </section>

          {b.status === 'REJECTED' && b.rejectionReason && (
            <section className="rounded-[8px] border border-booked/40 bg-booked/[0.05] p-5">
              <h2 className="font-semibold text-booked">Reason for rejecting</h2>
              <p className="mt-1.5 text-[15px]">{b.rejectionReason}</p>
              {b.requestedBy === user.id && (
                <Link to="/app/request" className="mt-3 inline-block text-sm font-semibold text-ink underline underline-offset-4">
                  Make a new request
                </Link>
              )}
            </section>
          )}

          {canCancel(b, user.id, isAdmin(user), today()) && (
            <section className="rounded-[8px] border border-line bg-surface p-5">
              <h2 className="font-semibold">{b.status === 'APPROVED' ? 'Plans changed?' : 'No longer needed?'}</h2>
              <p className="mt-1 mb-4 text-sm text-muted">
                {b.status === 'APPROVED' ? 'Cancel the booking so others can use the space.' : 'Withdraw the request to stop the letter and release the slot.'}
              </p>
              <CancelBookingButton booking={b} spaceName={look.spaceName(b.spaceId)} />
            </section>
          )}

          {!mySignatureNeeded && step && l.recipients.some((r) => r.userId === user.id) && (
            <p className="text-sm text-muted">You have signed this letter. It is now with the {step === 'HOD' ? 'HOD' : 'mentor'}.</p>
          )}
          {user.role !== 'CLUB_MEMBER' && !mySignatureNeeded && !step && (
            <p className="text-sm text-muted">Viewing as {ROLE_LABEL[user.role].toLowerCase()}. There is nothing left to sign.</p>
          )}
        </aside>
      </div>
    </>
  )
}

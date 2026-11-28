import { Check } from 'lucide-react'
import { InkSignature } from './InkSignature'

export type LetterDemo = { to: string; subject: string; body: string; facts: [string, string][] }

export function LetterPreview({ letter }: { letter: LetterDemo }) {
  return (
    <div className="@container">
      <div className="relative overflow-hidden">
        <p aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[22deg] font-serif text-[clamp(4rem,24cqw,11rem)] text-text/[0.05]">
          Demo
        </p>
        <p className="text-xs font-semibold text-muted">Demo, not an official document</p>
        <div className="mt-3 font-serif text-[16px] leading-relaxed @lg:text-[17px]">
          <p>To: {letter.to}</p>
          <p className="mt-1 font-semibold">Subject: {letter.subject}</p>
          <p className="mt-2">{letter.body}</p>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-y border-line py-3 text-sm @lg:grid-cols-4">
          {letter.facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="mt-3 rounded-[6px] border border-dashed border-[#a9aeab] px-3 pt-1">
        <InkSignature partial className="mx-auto h-16 w-full max-w-72" />
        <p className="border-t border-line py-1.5 text-xs text-muted">Mentor signature: Demo Mentor</p>
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm">
        <span className="grid size-5 place-items-center rounded-[4px] bg-ink text-white">
          <Check size={14} strokeWidth={3} aria-hidden="true" />
        </span>
        Also send to HOD
      </p>
      <div className="mt-3 flex gap-2 text-sm font-semibold">
        <span className="rounded-[6px] bg-ink px-4 py-2.5 text-white">Sign letter</span>
        <span className="rounded-[6px] border border-line px-4 py-2.5 text-booked">Reject with reason</span>
      </div>
    </div>
  )
}

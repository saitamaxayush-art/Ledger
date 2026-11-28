import { InkSignature } from '../components/preview/InkSignature'
import { anchorPoint, Anchor, Button, Still, type FrameProps } from './parts'

const STOPS = [
  { name: 'mentor', text: 'Mentor signs' },
  { name: 'hod', text: 'HOD signs, if needed' },
  { name: 'hall', text: 'Space booked' },
]

export default function FrameWalk({ width }: FrameProps) {
  const phone = width === 390
  const height = phone ? 940 : 1100
  // The first leg of the ink line drops through the air from the letter to the mentor's door.
  const door = anchorPoint('walk', width, 'door')
  const leg = door && {
    from: phone ? [30, 436] : [606, 330],
    bend: phone ? [-6, 640] : [-10, 520],
    to: [door[0] * width, door[1] * height],
  }
  return (
    <section className="relative overflow-hidden bg-plaster" style={{ height }}>
      <Still shot="walk" width={width} alt="An ink line runs from the signed letter to the mentor's room, then the HOD's room, then the hall, which is now booked" />
      {leg && (
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          <path d={`M${leg.from} Q${leg.bend} ${leg.to}`} fill="none" stroke="var(--ink)" strokeWidth={phone ? 2 : 3.5} strokeLinecap="round" />
        </svg>
      )}
      <div className={`absolute ${phone ? 'inset-x-5 top-6' : 'top-20 left-24 w-[390px]'}`}>
        <h2 className={`font-serif ${phone ? 'text-[32px] leading-tight' : 'text-[48px] leading-[1.08]'}`}>Sign here instead of walking over</h2>
        <p className={`mt-3 text-muted ${phone ? 'text-[15px] leading-snug' : 'text-lg leading-relaxed'}`}>
          Draw on the line. The letter goes to the mentor, to the HOD if needed, and then the hall is booked.
        </p>
        {!phone && <p className="mt-4 text-sm text-muted">Your drawing stays in this browser. It is not saved or sent.</p>}
      </div>

      {/* The paper letter. In Phase 2 this becomes a bending 3D sheet. */}
      <div className={`absolute ${phone ? 'top-[210px] right-6 left-6' : 'top-[52px] left-[600px] w-[500px]'}`} style={{ perspective: 1500 }}>
        <div
          className={`plane relative overflow-hidden bg-surface font-serif ${phone ? 'px-5 py-4' : 'px-11 py-9'}`}
          style={{
            transform: 'rotateX(9deg) rotateY(-7deg) rotateZ(1.2deg)',
            backgroundImage: 'linear-gradient(100deg, #fff 0%, #fff 52%, #f1f1ee 70%, #fff 86%, #f5f5f2 100%)',
          }}
        >
          <p aria-hidden="true" className="pointer-events-none absolute top-[46%] left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[24deg] text-[150px] text-text/[0.055]">Demo</p>
          <p className="font-sans text-xs font-semibold text-muted">Demo, not an official document</p>
          <p className={`mt-2 ${phone ? 'text-[15px]' : 'mt-4 text-[19px]'} font-semibold`}>Permission to use Demo Hall A</p>
          <p className={`mt-2 leading-relaxed ${phone ? 'text-[14px]' : 'text-[17px]'}`}>
            Demo Club requests Demo Hall A for Demo Workshop on 4 December 2026, from 10:00 to 13:00, with 1 projector, 2 microphones and 40 chairs.
          </p>
          <InkSignature className={`mt-2 w-3/5 ${phone ? 'h-12' : 'mt-5 h-20'}`} />
          <p className="border-t border-text/35 pt-1 text-sm">Signature of Demo Mentor</p>
        </div>
        <div className={`mt-4 flex gap-2 ${phone ? 'justify-center' : ''}`}>
          <Button>Sign for me</Button>
          <span className="rounded-[6px] bg-surface"><Button tone="line">Clear</Button></span>
        </div>
      </div>

      {STOPS.map((stop, i) => (
        <Anchor key={stop.name} shot="walk" width={width} name={stop.name}>
          <p className={`raised w-max -translate-x-1/2 -translate-y-full rounded-[6px] bg-surface font-serif ${phone ? 'px-2 py-1.5 text-[13px]' : 'px-4 py-2 text-[19px]'} ${phone && i === 1 ? '-mt-7' : ''}`}>
            {stop.text}
          </p>
        </Anchor>
      ))}
      {phone && <p className="absolute inset-x-5 bottom-4 text-center text-xs text-muted">Your drawing stays in this browser. It is not saved or sent.</p>}
    </section>
  )
}

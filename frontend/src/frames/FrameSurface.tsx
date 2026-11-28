import { APP_NAME } from '../config'
import { Anchor, Button, CursorRing, Still, type FrameProps } from './parts'

export default function FrameSurface({ width }: FrameProps) {
  const phone = width === 390
  return (
    <section className="relative overflow-hidden bg-plaster" style={{ height: phone ? 844 : 900 }}>
      <Still shot="surface" width={width} alt="A plaster surface with the plan of a campus rising out of it near the cursor" />
      {!phone && (
        <Anchor shot="surface" width={width} name="cursor">
          <CursorRing />
        </Anchor>
      )}
      <p className={`absolute font-serif leading-none ${phone ? 'top-6 left-5 text-[28px]' : 'top-11 left-24 text-[34px]'}`}>{APP_NAME}</p>
      <div className={`absolute ${phone ? 'inset-x-5 bottom-14' : 'bottom-24 left-24 w-[720px]'}`}>
        <h1 className={`font-serif font-normal tracking-[-0.012em] ${phone ? 'text-[42px] leading-[1.06]' : 'text-[68px] leading-[1.03]'}`}>
          Find a free room at VIT Pune and get it signed online
        </h1>
        <p className={`mt-5 text-muted ${phone ? 'text-base leading-relaxed' : 'max-w-[34rem] text-lg leading-relaxed'}`}>
          For clubs, faculty, HODs and admins. See what is free, who booked it, and sign permission letters from your screen.
        </p>
        <div className="mt-7 flex gap-3">
          <Button>Check free rooms</Button>
          <Button tone="line">Sign in</Button>
        </div>
      </div>
      {!phone && (
        <svg width="34" height="34" viewBox="0 0 34 34" className="absolute right-10 bottom-10" aria-hidden="true">
          <circle cx="17" cy="17" r="15" fill="none" stroke="var(--text)" strokeOpacity="0.16" strokeWidth="1.4" />
          <path d="M17 2a15 15 0 0 1 9.6 3.5" fill="none" stroke="var(--text)" strokeWidth="1.4" />
        </svg>
      )}
    </section>
  )
}

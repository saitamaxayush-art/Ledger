/**
 * The landing page. It has a fixed look (no theme toggle).
 * Live version: one 3D scene behind the page, driven by scroll.
 * Still version (reduced motion, or no WebGL): rendered images and a flat plan, with the same text and controls.
 */
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { APP_NAME, DISCLAIMER } from '../config'
import { LinkButton, buttonClass } from '../components/LinkButton'
import { SignaturePad, type SignaturePadHandle } from '../components/SignaturePad'
import { StatusMark } from '../components/StatusMark'
import { TimeRuler } from '../components/TimeRuler'
import { sound } from './sound'
import { SoundToggle, useLandingSound } from './SoundToggle'
import { DEMO_DAY, statusAt } from './demoDay'
import '@fontsource-variable/bricolage-grotesque/wdth.css'
import { FEATURES } from './features'
import { LETTER_TEXT, WALK } from './letter'
import type { RoomId } from './model/rooms'
import { RingCursor, ScrollRing } from './RingCursor'
import { setupScroll } from './scroll'
import { StaticPlan, StillCover } from './statics'
import { store } from './store'

const LiveScene = lazy(() => import('./LiveScene'))
if (import.meta.env.DEV) Object.assign(window, { __store: store })

function canRunLive() {
  if (new URLSearchParams(window.location.search).has('still')) return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
  )
}

const STOPS = ['Mentor signs', 'HOD signs, if needed', 'Space booked']
const STAGE_TEXT = [
  '',
  'The letter has reached the mentor, who signs it.',
  'The mentor sent it on. The HOD signs, if needed.',
  'Signed. Demo Hall A is now booked.',
]

function resetStore() {
  Object.assign(store, { toDay: 0, toFeatures: 0, toWalk: 0, toNight: 0, day: 0, features: 0, walk: 0, velocity: 0, overModel: false })
  store.pointer.moved = false
}

export default function LandingPage() {
  const [live] = useState(canRunLive)
  const finePointer = useMedia('(pointer: fine)')
  const narrow = useMedia('(max-width: 640px)')

  const [hour, setHourState] = useState(11)
  const userChoseHour = useRef(false)
  const [hoverRoom, setHoverRoom] = useState<RoomId | null>(null)
  const [signed, setSigned] = useState(false)
  const signedRef = useRef(false)
  const autoSigned = useRef(false)
  const [stage, setStage] = useState(0)
  const stageRef = useRef(0)
  const pad = useRef<SignaturePadHandle>(null)

  const dayRef = useRef<HTMLElement>(null)
  const featuresRef = useRef<HTMLElement>(null)
  const walkRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLElement>(null)

  const setHour = (h: number, byUser: boolean) => {
    if (byUser) {
      userChoseHour.current = true
      if (h !== store.hour) sound.step(h)
    }
    store.hour = h
    store.hourChangedAt = performance.now() / 1000
    setHourState(h)
  }

  const onSigned = () => {
    signedRef.current = true
    setSigned(true)
    store.signature = pad.current?.getImage() ?? null
    store.signatureVersion++
  }
  const signForMe = (animate: boolean) => pad.current?.signForMe(animate && live)
  const clear = () => {
    pad.current?.clear()
    signedRef.current = false
    autoSigned.current = false
    setSigned(false)
    store.signature = null
    store.signatureVersion++
  }

  useLandingSound()
  const nightSounded = useRef(false)

  useEffect(() => {
    document.title = `${APP_NAME}: free rooms and signed permission at VIT Pune`
    resetStore()
    store.hour = 11
    store.onHoverRoom = setHoverRoom
    store.onHoverPart = (x, kind, id) => {
      // In the day chapter, free and booked rooms sound different.
      const inDay = store.toDay > 0.5 && store.toFeatures < 0.5
      const status = inDay && id && id in DEMO_DAY ? (statusAt(id, store.hour).free ? 'free' : 'booked') : null
      sound.hover(x, kind, status)
    }
    return () => {
      store.onHoverRoom = () => {}
      store.onHoverPart = () => {}
      store.tooltip = null
      store.letterCard = null
      store.labels = []
    }
  }, [])

  // Pointer position for the 3D scene. A tap counts the same as a hover.
  useEffect(() => {
    if (!live) return
    const move = (e: PointerEvent) => {
      store.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      store.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
      store.pointer.moved = true
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', move)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', move)
    }
  }, [live])

  useEffect(() => {
    if (!live) return
    return setupScroll(
      { day: dayRef.current!, features: featuresRef.current!, walk: walkRef.current!, close: closeRef.current! },
      () => {
        // Until the visitor drags the time, scrolling through the day moves it.
        if (!userChoseHour.current) {
          const h = 8 + Math.round(store.day * 10)
          if (h !== store.hour) setHour(h, false)
        }
        // Never block the walk: sign for the visitor if they scroll on without signing.
        if (store.walk > WALK.autoSign && !signedRef.current && !autoSigned.current) {
          autoSigned.current = true
          void signForMe(true)
        }
        const w = store.walk
        const next = w < WALK.toMentor[1] ? 0 : w < WALK.toHod[1] ? 1 : w < WALK.booked[1] ? 2 : 3
        // The lights coming on at the end get their own slow, warm swell.
        if (store.toNight > 0.55 && !nightSounded.current) {
          nightSounded.current = true
          sound.nightfall()
        } else if (store.toNight < 0.35) nightSounded.current = false
        if (next !== stageRef.current) {
          if (next > stageRef.current) (next === 3 ? sound.booked() : next > 0 && sound.signed())
          stageRef.current = next
          setStage(next)
        }
      },
    )
    // signForMe and setHour only touch refs and the store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live])

  const ids = Object.keys(DEMO_DAY) as RoomId[]
  const freeCount = ids.filter((id) => statusAt(id, hour).free).length
  const hovered = hoverRoom ? statusAt(hoverRoom, hour) : null
  // On narrow screens the HOD label sits higher, so it does not cover the mentor label.
  const stopLabel = (text: string, i: number) => (
    <p
      className={`raised w-max -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-[6px] bg-surface px-3 py-1.5 font-display font-medium [font-stretch:90%] text-[15px] md:px-4 md:py-2 md:text-[21px] ${i === 1 ? 'max-lg:-mt-10' : ''}`}
    >
      {text}
    </p>
  )

  return (
    <div className="overflow-x-clip bg-plaster text-text">
      {live && (
        <Suspense fallback={null}>
          <LiveScene />
        </Suspense>
      )}
      {live && finePointer && <RingCursor />}
      <ScrollRing />

      <main className="relative z-10">
        {/* 1. Surface */}
        <section aria-labelledby="hero-title" className="relative h-svh min-h-[580px] overflow-hidden">
          {!live && <StillCover shot="surface" alt="A plaster surface with a campus model rising out of it" />}
          <Link to="/" onClick={() => window.scrollTo({ top: 0 })} className="absolute top-6 left-5 z-20 font-display text-[30px] leading-none font-bold [font-stretch:78%] tracking-[-0.04em] md:top-11 md:left-[6.6vw] md:text-[38px]">{APP_NAME}</Link>
          <SoundToggle className="absolute top-5 right-5 z-20 md:top-10 md:right-[6.6vw]" />
          <div className="absolute inset-x-5 bottom-14 md:right-auto md:bottom-[11vh] md:left-[6.6vw] md:w-[min(720px,54vw)]">
            <div className="text-wash">
              <h1 id="hero-title" className="font-display text-[clamp(3rem,6.1vw,5.5rem)] leading-[0.98] font-semibold [font-stretch:80%] tracking-[-0.04em]">
                Find a free room at VIT Pune and get it signed online
              </h1>
              <p className="mt-5 max-w-[36rem] text-lg leading-relaxed text-muted md:text-[21px]">
                For clubs, faculty, HODs and admins. See what is free, who booked it, and sign permission letters from your screen.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <LinkButton to="/app/availability">Check free rooms</LinkButton>
              <LinkButton to="/login" tone="line">Sign in</LinkButton>
            </div>
          </div>
        </section>

        {/* 2. The day */}
        <section ref={dayRef} aria-labelledby="day-title" className={live ? 'relative h-[230svh]' : 'relative'}>
          <div className={live ? 'sticky top-0 h-svh overflow-hidden' : 'relative flex min-h-svh flex-col'}>
            <div className="text-wash relative z-10 w-fit px-5 pt-7 md:px-[6.6vw] md:pt-14">
              <h2 id="day-title" className="font-display [font-stretch:84%] font-semibold tracking-[-0.03em] text-[clamp(2.4rem,4vw,3.6rem)] leading-[1.02]">Move through the day</h2>
              <p className="mt-2 text-base text-muted md:text-[20px]">
                {live
                  ? `Drag the time. Free rooms rise, booked rooms sink. ${finePointer ? 'Point at' : 'Tap'} a room for details.`
                  : 'Drag the time to see which rooms are free.'}
              </p>
            </div>
            {!live && (
              <div className="relative min-h-[280px] flex-1 px-4 py-6 md:px-[10vw]">
                <StaticPlan hour={hour} />
              </div>
            )}
            <div
              className={`raised z-10 rounded-[8px] bg-surface/95 p-4 md:px-8 md:py-5 ${
                live ? 'absolute inset-x-4 bottom-5 md:inset-x-[6.6vw] md:bottom-9' : 'mx-4 mb-8 md:mx-[6.6vw]'
              }`}
            >
              <TimeRuler hour={hour} compact={narrow} onChange={(h) => setHour(h, true)} />
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-sm md:text-base">
                <p className="flex items-center gap-2"><StatusMark status="free" />{freeCount} free{live ? ': raised, green base' : ''}</p>
                <p className="flex items-center gap-2"><StatusMark status="booked" />{ids.length - freeCount} booked{live ? ': sunk, red edge' : ''}</p>
                <p className="text-muted max-sm:w-full sm:ml-auto">Demo data</p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Features */}
        <section
          ref={featuresRef}
          aria-labelledby="features-title"
          className="relative px-4 py-[14vh] md:px-[6.6vw]"
          style={live ? undefined : { backgroundImage: 'url(/stills/relief-1440.webp)', backgroundSize: '100% auto' }}
        >
          <h2 id="features-title" className="sr-only">What you can do</h2>
          <div className="mx-auto flex max-w-[1500px] flex-col gap-[16vh]">
            {FEATURES.map((f, i) => (
              <article key={f.title} className={`flex flex-col gap-6 lg:items-center lg:gap-16 ${i % 2 ? 'lg:flex-row-reverse' : 'lg:flex-row'}`}>
                <div data-plane className="order-2 w-full lg:order-none lg:w-[min(820px,56vw)] lg:shrink-0" style={{ perspective: 1600 }}>
                  <div className="plane bendy relative overflow-hidden rounded-[8px] bg-surface p-4 md:p-8">
                    {f.ui}
                    <div className="bend-shade" aria-hidden="true" />
                  </div>
                </div>
                <div className="text-wash max-w-[30rem]">
                  <h3 className="font-display [font-stretch:84%] font-semibold tracking-[-0.03em] text-[clamp(2.3rem,3.6vw,3.25rem)] leading-[1.02]">{f.title}</h3>
                  <p className="mt-3 font-serif text-[20px] leading-[1.5] md:text-[25px]">{f.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 4. The signature walk */}
        <section ref={walkRef} aria-labelledby="walk-title" className={live ? 'relative h-[300svh]' : 'relative'}>
          <div className={live ? 'sticky top-0 h-svh overflow-hidden' : 'relative min-h-[max(100svh,860px)] overflow-hidden'}>
            {!live && (
              <StillCover
                shot="walk"
                alt="An ink line runs from the mentor's room to the HOD's room and on to the hall, which is now booked"
                pins={{ mentor: stopLabel(STOPS[0], 0), hod: stopLabel(STOPS[1], 1), hall: stopLabel(STOPS[2], 2) }}
              />
            )}
            <div className="relative z-10 grid gap-5 px-5 pt-6 md:px-[6.6vw] md:pt-[8vh] lg:grid-cols-[minmax(0,380px)_minmax(0,500px)] lg:gap-[5vw]">
              <div className="text-wash">
                <h2 id="walk-title" className="font-display [font-stretch:84%] font-semibold tracking-[-0.03em] text-[clamp(2.3rem,4vw,3.6rem)] leading-[1.02]">Sign here instead of walking over</h2>
                <p className="mt-3 text-base leading-snug text-muted md:text-[20px] md:leading-relaxed">
                  Draw on the line, or press Sign for me. The letter goes to the mentor, to the HOD if needed, and then the hall is booked.
                </p>
                <p className="mt-3 text-[13px] text-muted md:mt-4 md:text-[15px]">Your drawing stays in this browser. It is not saved or sent.</p>
              </div>
              <div className="w-full max-w-[500px]">
                <div
                  ref={(el) => {
                    store.letterCard = el
                  }}
                  className="plane relative overflow-hidden bg-surface px-5 py-4 font-serif md:px-9 md:py-7"
                >
                  <p aria-hidden="true" className="pointer-events-none absolute top-[46%] left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[24deg] text-[120px] text-text/[0.055] md:text-[150px]">
                    Demo
                  </p>
                  <p className="font-sans text-xs font-semibold text-muted">{LETTER_TEXT.notice}</p>
                  <p className="mt-2 text-base font-semibold md:mt-3 md:text-[20px]">{LETTER_TEXT.subject}</p>
                  <p className="mt-1.5 text-[15px] leading-relaxed md:mt-2 md:text-[18px]">{LETTER_TEXT.body}</p>
                  <div className="relative mt-2 h-16 border-b border-text/35 md:h-20">
                    <SignaturePad ref={pad} label="Signature line. Draw your signature here." onSigned={onSigned} />
                    {!signed && <p className="pointer-events-none absolute bottom-1.5 left-0 font-sans text-xs text-muted">Sign here</p>}
                  </div>
                  <p className="pt-1 text-sm">{LETTER_TEXT.signedBy}</p>
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" className={buttonClass('ink')} onClick={() => void signForMe(true)}>Sign for me</button>
                  <button type="button" className={`${buttonClass('line')} bg-surface disabled:opacity-50`} onClick={clear} disabled={!signed}>
                    Clear
                  </button>
                </div>
              </div>
            </div>
            <p className="sr-only" aria-live="polite">{live ? STAGE_TEXT[stage] : signed ? STAGE_TEXT[3] : ''}</p>
          </div>
        </section>

        {/* 5. Close */}
        <section ref={closeRef} aria-labelledby="close-title" className="relative flex h-svh min-h-[580px] flex-col overflow-hidden text-night-text">
          {!live && (
            <>
              <div className="absolute inset-0 bg-night" />
              <StillCover shot="night" alt="The campus model at night with a few windows lit" />
            </>
          )}
          <div className="night-fade relative z-10 flex flex-1 flex-col items-center px-5 pt-20 text-center md:pt-28">
            <h2 id="close-title" className="max-w-[900px] font-display [font-stretch:84%] font-semibold tracking-[-0.03em] text-[clamp(2.6rem,5vw,4.5rem)] leading-[1.02]">
              Check a room before you walk to it
            </h2>
            <div className="mt-8">
              <LinkButton to="/login" tone="night">Sign in</LinkButton>
            </div>
          </div>
          <footer className="night-fade relative z-10 flex flex-col items-center gap-3 px-5 pb-6 text-center text-[15px] md:flex-row md:justify-between md:px-[6.6vw] md:pb-9 md:text-left">
            <p>{APP_NAME}. {DISCLAIMER}</p>
            <nav aria-label="Legal" className="flex gap-6">
              <Link to="/privacy" className="underline underline-offset-4">Privacy</Link>
              <Link to="/terms" className="underline underline-offset-4">Terms</Link>
            </nav>
          </footer>
        </section>
      </main>

      {live && (
        <>
          <div ref={(el) => void (store.tooltip = el)} aria-hidden="true" className="pointer-events-none fixed top-0 left-0 z-30" style={{ visibility: 'hidden' }}>
            {hoverRoom && hovered && (
              <div className="raised w-max -translate-x-1/2 -translate-y-[calc(100%+16px)] rounded-[6px] bg-surface px-4 py-3">
                <p className="text-[15px] font-semibold">{DEMO_DAY[hoverRoom].name}</p>
                <p className={`mt-0.5 flex items-center gap-1.5 text-sm font-semibold ${hovered.free ? 'text-free' : 'text-booked'}`}>
                  <StatusMark status={hovered.free ? 'free' : 'booked'} />
                  {hovered.label}
                </p>
              </div>
            )}
          </div>
          {STOPS.map((text, i) => (
            <div
              key={text}
              ref={(el) => void (store.labels[i] = el)}
              aria-hidden="true"
              className="pointer-events-none fixed top-0 left-0 z-30"
              style={{ visibility: 'hidden' }}
            >
              {stopLabel(text, i)}
            </div>
          ))}
        </>
      )}
    </div>
  )
}

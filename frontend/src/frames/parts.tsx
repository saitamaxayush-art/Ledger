import type { CSSProperties, ReactNode } from 'react'
import allAnchors from './anchors.json'
import { buttonClass, type Tone } from '../components/LinkButton'

export type FrameWidth = 1440 | 390
export type FrameProps = { width: FrameWidth }

const anchors = allAnchors as unknown as Record<string, Record<string, [number, number]>>

export const anchorPoint = (shot: string, width: FrameWidth, name: string) => anchors[`${shot}-${width}`]?.[name]

export function Still({ shot, width, alt }: { shot: string; width: FrameWidth; alt: string }) {
  return <img src={`/stills/${shot}-${width}.webp`} alt={alt} className="absolute inset-0 size-full object-cover" />
}

/** Places HTML at a point of the 3D still. */
export function Anchor({ shot, width, name, children, style }: { shot: string; width: FrameWidth; name: string; children: ReactNode; style?: CSSProperties }) {
  const point = anchors[`${shot}-${width}`]?.[name]
  if (!point) return null
  return (
    <div className="absolute" style={{ left: `${point[0] * 100}%`, top: `${point[1] * 100}%`, ...style }}>
      {children}
    </div>
  )
}

export function CursorRing() {
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" className="-translate-x-1/2 -translate-y-1/2" aria-hidden="true">
      <circle cx="23" cy="23" r="21.5" fill="none" stroke="var(--text)" strokeWidth="1.2" />
      <circle cx="23" cy="23" r="2.4" fill="var(--text)" />
    </svg>
  )
}

/** Static mock of a control, for the review frames. */
export function Button({ children, tone = 'ink' }: { children: ReactNode; tone?: Tone }) {
  return <span className={buttonClass(tone)}>{children}</span>
}

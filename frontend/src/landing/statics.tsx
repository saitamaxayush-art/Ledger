/** Pieces used by the still version of the landing page (reduced motion, or no WebGL). */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import allAnchors from '../frames/anchors.json'
import { isPortrait, ROOMS, type RoomId } from './model/rooms'
import { DEMO_DAY, statusAt } from './demoDay'

const anchors = allAnchors as unknown as Record<string, Record<string, [number, number]>>

/** Pixel sizes the stills were rendered at. */
const STILL_SIZE: Record<string, [number, number]> = {
  'surface-1440': [1440, 900], 'surface-390': [390, 844],
  'walk-1440': [1440, 1100], 'walk-390': [390, 940],
  'night-1440': [1440, 900], 'night-390': [390, 844],
}

function useBox() {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<[number, number]>([0, 0])
  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => setBox([el.clientWidth, el.clientHeight]))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, box] as const
}

/**
 * A still that covers its box, with HTML pinned to points of the 3D model.
 * `pins` maps an anchor name to what should sit there.
 */
export function StillCover({ shot, alt, pins = {} }: { shot: 'surface' | 'walk' | 'night'; alt: string; pins?: Record<string, ReactNode> }) {
  const [ref, [w, h]] = useBox()
  const key = `${shot}-${w && isPortrait(w, h) ? 390 : 1440}`
  const [iw, ih] = STILL_SIZE[key]
  const scale = Math.max(w / iw, h / ih)
  const ox = (w - iw * scale) / 2
  const oy = (h - ih * scale) / 2
  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden">
      {w > 0 && <img src={`/stills/${key}.webp`} alt={alt} className="absolute inset-0 size-full object-cover" />}
      {w > 0 &&
        Object.entries(pins).map(([name, node]) => {
          const p = anchors[key]?.[name]
          if (!p) return null
          return (
            <div key={name} className="absolute z-20" style={{ left: ox + p[0] * iw * scale, top: oy + p[1] * ih * scale }}>
              {node}
            </div>
          )
        })}
    </div>
  )
}

/** A flat plan of the campus showing which rooms are free at an hour. Used instead of the 3D model. */
export function StaticPlan({ hour }: { hour: number }) {
  const ids = Object.keys(DEMO_DAY) as RoomId[]
  const free = ids.filter((id) => statusAt(id, hour).free).map((id) => DEMO_DAY[id].name)
  const short = (id: RoomId) => (id === 'hall' ? 'Hall A' : id === 'open' ? 'Open area' : `Room ${id.slice(1)}`)
  return (
    <svg viewBox="-13 -8.4 26 15.6" className="h-full w-full" role="img" aria-label={`Campus plan at ${hour}:00. Free: ${free.join(', ') || 'none'}.`}>
      {ROOMS.filter((r) => r.id in DEMO_DAY).map((r) => {
        const isFree = statusAt(r.id, hour).free
        return (
          <g key={r.id}>
            <rect
              x={r.x - r.w / 2}
              y={r.z - r.d / 2}
              width={r.w}
              height={r.d}
              rx={0.12}
              fill={isFree ? '#ffffff' : '#c9cbc8'}
              stroke={isFree ? 'var(--free)' : 'var(--booked)'}
              strokeWidth={isFree ? 0.09 : 0.14}
              style={isFree ? { filter: 'drop-shadow(0.12px 0.22px 0.25px rgb(40 44 42 / 0.35))' } : undefined}
            />
            {isFree ? (
              <circle cx={r.x - r.w / 2 + 0.42} cy={r.z - r.d / 2 + 0.42} r={0.16} fill="none" stroke="var(--free)" strokeWidth={0.07} />
            ) : (
              <rect x={r.x - r.w / 2 + 0.28} y={r.z - r.d / 2 + 0.28} width={0.28} height={0.28} fill="var(--booked)" />
            )}
            <text x={r.x} y={r.z + 0.18} textAnchor="middle" fontSize={0.5} fontFamily="var(--font-sans)" fontWeight={600} fill="#17191b">
              {short(r.id)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

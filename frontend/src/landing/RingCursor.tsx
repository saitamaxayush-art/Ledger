/**
 * A thin ring that follows the pointer with a short delay. The normal cursor stays.
 * It grows over links, buttons and the room under the pointer. Only for mouse and trackpad.
 */
import { useEffect, useRef } from 'react'
import { store } from './store'

export function RingCursor() {
  const ring = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ring.current!
    let x = -100
    let y = -100
    let tx = -100
    let ty = -100
    let size = 1
    let overControl = false
    let frame = 0

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      tx = e.clientX
      ty = e.clientY
      overControl = !!(e.target as Element).closest?.('a, button, input, canvas, [role="slider"]')
      el.style.opacity = '1'
    }
    const leave = () => (el.style.opacity = '0')
    const loop = () => {
      x += (tx - x) * 0.2
      y += (ty - y) * 0.2
      const target = overControl ? 1.55 : store.overModel ? 1.9 : 1
      size += (target - size) * 0.15
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${size.toFixed(3)})`
      el.style.color = store.toNight > 0.6 ? '#E8EAE7' : '#17191B'
      frame = requestAnimationFrame(loop)
    }
    window.addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', leave)
    frame = requestAnimationFrame(loop)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div ref={ring} aria-hidden="true" className="pointer-events-none fixed top-0 left-0 z-50 opacity-0 transition-opacity duration-300">
      <svg width="40" height="40" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="18.5" fill="none" stroke="currentColor" strokeWidth="1.1" />
      </svg>
    </div>
  )
}

/** Shows how far down the page you are, bottom right. */
export function ScrollRing() {
  const arc = useRef<SVGCircleElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let frame = 0
    const loop = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const p = max > 0 ? window.scrollY / max : 0
      arc.current!.style.strokeDashoffset = String(94.25 * (1 - p))
      wrap.current!.style.opacity = String(1 - store.toNight)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <div ref={wrap} aria-hidden="true" className="pointer-events-none fixed right-5 bottom-5 z-40 md:right-10 md:bottom-10">
      <svg width="34" height="34" viewBox="0 0 34 34" className="-rotate-90">
        <circle cx="17" cy="17" r="15" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.4" />
        <circle ref={arc} cx="17" cy="17" r="15" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="94.25" strokeDashoffset="94.25" />
      </svg>
    </div>
  )
}

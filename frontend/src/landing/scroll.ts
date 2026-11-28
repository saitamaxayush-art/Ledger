/**
 * Smooth scrolling (Lenis) and scroll progress (GSAP ScrollTrigger) for the landing page only.
 * Progress values go into `store`, where the 3D scene reads them.
 */
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { store } from './store'

gsap.registerPlugin(ScrollTrigger)

type Sections = { day: HTMLElement; features: HTMLElement; walk: HTMLElement; close: HTMLElement }
type Key = 'toDay' | 'day' | 'toFeatures' | 'features' | 'toWalk' | 'walk' | 'toNight'

export function setupScroll(sections: Sections, onTick: () => void) {
  const lenis = new Lenis({ lerp: 0.11 })
  lenis.on('scroll', ScrollTrigger.update)
  const raf = (time: number) => lenis.raf(time * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)

  const triggers: ScrollTrigger[] = []
  const track = (trigger: HTMLElement, start: string, end: string, key: Key) => {
    const set = (self: ScrollTrigger) => (store[key] = self.progress)
    triggers.push(ScrollTrigger.create({ trigger, start, end, onUpdate: set, onRefresh: set }))
  }
  track(sections.day, 'top bottom', 'top top', 'toDay')
  track(sections.day, 'top top', 'bottom bottom', 'day')
  track(sections.features, 'top bottom', 'top 25%', 'toFeatures')
  track(sections.features, 'top top', 'bottom bottom', 'features')
  track(sections.walk, 'top bottom', 'top top', 'toWalk')
  track(sections.walk, 'top top', 'bottom bottom', 'walk')
  track(sections.close, 'top bottom', 'bottom bottom', 'toNight')

  // Feature planes drift up a little faster than their text.
  const planes = gsap.utils.toArray<HTMLElement>('[data-plane]', sections.features)
  const tweens = planes.map((plane) =>
    gsap.fromTo(plane, { y: 90 }, { y: -60, ease: 'none', scrollTrigger: { trigger: plane, start: 'top bottom', end: 'bottom top', scrub: true } }),
  )

  // Scroll speed bends the planes, then they settle when scrolling stops.
  let lastY = window.scrollY
  const tick = (_t: number, deltaMs: number) => {
    const dt = Math.max(deltaMs, 1) / 1000
    const speed = (window.scrollY - lastY) / dt
    lastY = window.scrollY
    store.velocity += (speed - store.velocity) * Math.min(1, dt * 6)
    sections.features.style.setProperty('--bend', Math.max(-1, Math.min(1, store.velocity / 2200)).toFixed(3))
    sections.close.style.setProperty('--night', store.toNight.toFixed(3))
    onTick()
  }
  gsap.ticker.add(tick)

  document.fonts.ready.then(() => ScrollTrigger.refresh())

  return () => {
    gsap.ticker.remove(raf)
    gsap.ticker.remove(tick)
    triggers.forEach((t) => t.kill())
    tweens.forEach((t) => {
      t.scrollTrigger?.kill()
      t.kill()
    })
    lenis.destroy()
  }
}

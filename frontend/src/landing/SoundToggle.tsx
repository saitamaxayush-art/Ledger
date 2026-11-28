/** Sound switch for the landing page. Sound is on by default but starts only after the first click. */
import { useEffect, useSyncExternalStore } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { sound } from './sound'

export function useLandingSound() {
  useEffect(() => {
    const unlock = (e: Event) => {
      // The switch handles its own clicks.
      if (!(e.target as Element).closest?.('[data-sound-toggle]')) sound.unlock()
    }
    // Soft tick when the pointer moves onto a button or link.
    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const target = (e.target as Element).closest?.('a, button, [role="slider"], input[type="range"]')
      if (target && !target.contains(e.relatedTarget as Node)) sound.tick()
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    document.addEventListener('pointerover', over)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      document.removeEventListener('pointerover', over)
    }
  }, [])
}

export function SoundToggle({ className = '' }: { className?: string }) {
  const state = useSyncExternalStore(sound.subscribe, sound.state, () => 'locked' as const)
  const label = state === 'on' ? 'Sound on' : state === 'off' ? 'Sound off' : 'Turn on sound'
  return (
    <button
      type="button"
      data-sound-toggle
      onClick={(e) => {
        e.stopPropagation()
        if (state === 'locked') sound.unlock()
        else sound.toggle()
      }}
      aria-pressed={state === 'on'}
      className={`inline-flex items-center gap-2 rounded-[6px] border border-text/25 bg-plaster/70 px-3 py-1.5 text-[13px] font-semibold backdrop-blur-sm transition-colors hover:bg-plaster ${className}`}
    >
      {state === 'off' ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
      {label}
      {state === 'locked' && <span className="size-1.5 animate-pulse rounded-[2px] bg-ink motion-reduce:animate-none" aria-hidden="true" />}
    </button>
  )
}

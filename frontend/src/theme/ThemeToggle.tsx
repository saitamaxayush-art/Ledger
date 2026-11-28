/**
 * Light and dark switch. The new theme spreads out in a circle from the switch, using the
 * browser's View Transitions API where it exists. Elsewhere, and with reduced motion, it switches at once.
 */
import { useRef } from 'react'
import { flushSync } from 'react-dom'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from './ThemeProvider'

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { resolved, setChoice } = useTheme()
  const button = useRef<HTMLButtonElement>(null)
  const dark = resolved === 'dark'

  const flip = () => {
    const next = dark ? 'light' : 'dark'
    const doc = document as ViewTransitionDoc
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!doc.startViewTransition || reduce || !button.current) return setChoice(next)
    const box = button.current.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const transition = doc.startViewTransition(() => flushSync(() => setChoice(next)))
    void transition.ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
  }

  return (
    <button
      ref={button}
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={flip}
      className={`group relative inline-flex h-9 w-[4.5rem] shrink-0 items-center rounded-[8px] border border-line-strong bg-sunken p-1 transition-colors duration-500 hover:border-text/50 ${className}`}
    >
      {/* Track icons */}
      <Sun size={14} className={`absolute left-2.5 transition-opacity duration-500 ${dark ? 'opacity-60' : 'opacity-0'}`} aria-hidden="true" />
      <Moon size={14} className={`absolute right-2.5 transition-opacity duration-500 ${dark ? 'opacity-0' : 'opacity-60'}`} aria-hidden="true" />
      {/* Knob */}
      <span
        aria-hidden="true"
        className={`relative z-10 grid size-7 place-items-center rounded-[6px] shadow-sm transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.34,1.45,0.5,1)] group-active:scale-90 ${
          dark ? 'translate-x-[2.25rem] bg-ink text-on-ink' : 'translate-x-0 bg-surface text-pending'
        }`}
      >
        <Sun size={15} className={`absolute transition-all duration-500 ${dark ? 'scale-50 -rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100'}`} />
        <Moon size={15} className={`absolute transition-all duration-500 ${dark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 rotate-90 opacity-0'}`} />
      </span>
    </button>
  )
}

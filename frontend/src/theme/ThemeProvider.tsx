/**
 * Light and dark themes for the app pages. It follows the system setting until the person
 * picks one, then remembers the pick. The landing page does not use this.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { storage } from '../api/storage'

export type ThemeChoice = 'system' | 'light' | 'dark'
type Theme = { choice: ThemeChoice; resolved: 'light' | 'dark'; setChoice: (c: ThemeChoice) => void }

const KEY = 'ledger.theme'
const ThemeContext = createContext<Theme | null>(null)

const systemDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(() => {
    const saved = storage.get(KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  })
  const [dark, setDark] = useState(systemDark)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return
    const change = () => setDark(mq.matches)
    mq.addEventListener('change', change)
    return () => mq.removeEventListener('change', change)
  }, [])

  const value = useMemo<Theme>(
    () => ({
      choice,
      resolved: choice === 'system' ? (dark ? 'dark' : 'light') : choice,
      setChoice: (c) => {
        setChoiceState(c)
        if (c === 'system') storage.remove(KEY)
        else storage.set(KEY, c)
      },
    }),
    [choice, dark],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const t = useContext(ThemeContext)
  if (!t) throw new Error('useTheme must be used inside ThemeProvider')
  return t
}

/** Wraps a page so it uses the chosen theme. Also themes the page scrollbar and form controls. */
export function ThemeScope({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { resolved } = useTheme()
  // Layout effect, so the page colours change inside the theme switch's transition.
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    root.style.colorScheme = resolved
    return () => {
      delete root.dataset.theme
      root.style.colorScheme = ''
    }
  }, [resolved])
  return (
    <div data-theme={resolved} className={`min-h-svh bg-background text-text ${className}`}>
      {children}
    </div>
  )
}

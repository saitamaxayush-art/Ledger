/** Short confirmations shown at the bottom of the screen and read out by screen readers. */
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'

type ToastItem = { id: number; text: string; tone: 'ok' | 'error' }
const ToastContext = createContext<(text: string, tone?: 'ok' | 'error') => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const remove = (id: number) => setItems((all) => all.filter((t) => t.id !== id))
  const show = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random()
    setItems((all) => [...all.slice(-2), { id, text, tone }])
    setTimeout(() => remove(id), 6000)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:left-auto sm:items-end">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex max-w-sm items-start gap-3 rounded-[6px] bg-text px-4 py-3 text-sm text-background shadow-lg"
          >
            {t.tone === 'ok' ? <Check size={17} className="mt-px shrink-0" aria-hidden="true" /> : <X size={17} className="mt-px shrink-0" aria-hidden="true" />}
            <p className="flex-1">{t.text}</p>
            <button type="button" onClick={() => remove(t.id)} className="-m-1 rounded-[4px] p-1 opacity-70 hover:opacity-100" aria-label="Dismiss">
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)

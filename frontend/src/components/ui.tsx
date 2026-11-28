/** Small shared pieces for the app pages. */
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { AlertTriangle, Loader2, RotateCw } from 'lucide-react'
import { errorMessage } from '../api'
import { APP_NAME } from '../config'
import { buttonClass, type Tone } from './LinkButton'

/* Buttons */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; size?: 'md' | 'sm'; busy?: boolean }

export function Button({ tone = 'ink', size = 'md', busy = false, className = '', children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={`${buttonClass(tone, size)} ${className}`} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy && <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
      {children}
    </button>
  )
}

/* Page header */

export function PageHeader({ title, intro, actions }: { title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-[44rem]">
        <h1 className="font-serif text-[34px] leading-[1.1] md:text-[42px]">{title}</h1>
        {intro && <p className="mt-2.5 text-[15px] leading-relaxed text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function Section({ title, aside, children, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 ${className}`}>
      <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-line pb-2">
        <h2 className="font-serif text-[22px]">{title}</h2>
        {aside && <div className="text-sm">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

/* Form fields */

export function Field({
  label,
  hint,
  error,
  children,
  className = '',
}: {
  label: string
  hint?: ReactNode
  error?: string | null
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode
  className?: string
}) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-[13px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-[13px] font-medium text-booked">
          {error}
        </p>
      )}
    </div>
  )
}

/* Loading, empty and error states */

export function Loading({ rows = 4, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 py-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-t border-line pt-3" aria-hidden="true">
          <div className="skeleton h-9 w-14" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5" style={{ width: `${62 - ((i * 13) % 30)}%` }} />
            <div className="skeleton h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[8px] border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="font-serif text-xl">{title}</p>
      {children && <p className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry, title = 'This could not be loaded', asHeading = false }: { error: unknown; onRetry?: () => void; title?: string; asHeading?: boolean }) {
  const Title = asHeading ? 'h1' : 'p'
  return (
    <div role="alert" className="rounded-[8px] border border-booked/40 bg-booked/[0.05] px-5 py-5">
      <Title className="flex items-center gap-2 font-semibold text-booked">
        <AlertTriangle size={18} aria-hidden="true" />
        {title}
      </Title>
      <p className="mt-1.5 text-sm">{errorMessage(error)}</p>
      {onRetry && (
        <Button tone="line" size="sm" className="mt-4" onClick={onRetry}>
          <RotateCw size={15} aria-hidden="true" />
          Try again
        </Button>
      )}
    </div>
  )
}

/** A message inside a form, for errors from the server. */
export function FormAlert({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-[6px] border px-4 py-3 text-sm ${tone === 'error' ? 'border-booked/45 bg-booked/[0.06]' : 'border-ink/35 bg-ink/[0.06]'}`}
    >
      {children}
    </div>
  )
}

/* Dialog, built on the native dialog element so focus and Escape work without extra code. */

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby={`${title}-title`}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[8px] border border-line bg-surface p-0 text-text shadow-2xl"
    >
      {open && (
        <div className="p-6">
          <h2 id={`${title}-title`} className="font-serif text-2xl">
            {title}
          </h2>
          <div className="mt-4">{children}</div>
        </div>
      )}
    </dialog>
  )
}

/* Plain key and value list */

export function Facts({ items, columns = 2 }: { items: [string, ReactNode][]; columns?: 2 | 3 | 4 }) {
  const cols = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }[columns]
  return (
    <dl className={`grid grid-cols-1 gap-x-6 gap-y-3 ${cols}`}>
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-[13px] text-muted">{k}</dt>
          <dd className="font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Sets the browser tab title. */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title}: ${APP_NAME}`
  }, [title])
}

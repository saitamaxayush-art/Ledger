import type { ReactNode } from 'react'
import { Link } from 'react-router'

const TONES = {
  ink: 'btn-solid bg-ink text-on-ink hover:bg-ink-strong',
  line: 'border border-text/45 text-text hover:border-text hover:bg-text/[0.06]',
  night: 'btn-solid bg-night-ink text-night hover:bg-[#a5bcf4]',
  danger: 'border border-booked/60 text-booked hover:border-booked hover:bg-booked/[0.08]',
  quiet: 'text-text hover:bg-text/[0.06]',
}

export type Tone = keyof typeof TONES
const SIZES = { md: 'px-5 py-3 text-[15px]', sm: 'px-3.5 py-2 text-sm' }

export const buttonClass = (tone: Tone = 'ink', size: keyof typeof SIZES = 'md') =>
  `btn inline-flex items-center justify-center gap-2 rounded-[6px] font-semibold disabled:cursor-not-allowed disabled:opacity-55 ${SIZES[size]} ${TONES[tone]}`

export function LinkButton({ to, tone = 'ink', size = 'md', children }: { to: string; tone?: Tone; size?: 'md' | 'sm'; children: ReactNode }) {
  return (
    <Link to={to} className={buttonClass(tone, size)}>
      {children}
    </Link>
  )
}

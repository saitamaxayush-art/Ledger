/** A sample signature stroke. `partial` shows it midway through being drawn. */
export function InkSignature({ className = '', partial = false }: { className?: string; partial?: boolean }) {
  return (
    <svg viewBox="0 0 240 70" className={className} role="img" aria-label="Sample signature in blue ink">
      <path
        d="M8 48C22 20 38 8 42 18s-18 44-8 44 22-34 32-32-8 28 4 28 18-20 26-18-6 18 4 18 14-12 20-14 2 14 14 10 20-30 30-34-6 38 2 40 22-22 34-22 2 14 12 14 14-6 20-12"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={100}
        strokeDasharray={partial ? '74 100' : undefined}
      />
    </svg>
  )
}

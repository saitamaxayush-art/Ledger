/**
 * The time slider, drawn like a scale ruler. It is a native range input,
 * so arrow keys work without extra code.
 */
const MIN = 8
const MAX = 18
const clock = (h: number) => `${String(h).padStart(2, '0')}:00`

export function TimeRuler({ hour, compact = false, onChange }: { hour: number; compact?: boolean; onChange?: (hour: number) => void }) {
  const percent = ((hour - MIN) / (MAX - MIN)) * 100
  const labels = Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i).filter((h) => !compact || h % 2 === 0)

  return (
    <div className={`flex ${compact ? 'flex-col gap-1' : 'items-center gap-8'}`}>
      <output className={`font-serif leading-none tabular-nums ${compact ? 'text-[34px]' : 'w-32 text-[46px]'}`}>{clock(hour)}</output>
      <div className="flex-1">
        <div className="relative h-11">
          {/* Ruler ticks: a long mark each hour, a short one each half hour. */}
          <div className="absolute inset-x-3 inset-y-0" aria-hidden="true">
            {Array.from({ length: (MAX - MIN) * 2 + 1 }, (_, i) => (
              <span key={i} className={`absolute bottom-3 w-px bg-text/40 ${i % 2 ? 'h-2' : 'h-4'}`} style={{ left: `${(i / ((MAX - MIN) * 2)) * 100}%` }} />
            ))}
            <span className="absolute inset-x-0 bottom-3 h-px bg-text/40" />
            <span className="absolute top-0 bottom-1 w-6 -translate-x-1/2 rounded-[4px] border-2 border-ink bg-ink/10" style={{ left: `${percent}%` }}>
              <span className="absolute inset-y-1 left-1/2 w-0.5 -translate-x-1/2 bg-ink" />
            </span>
          </div>
          <input
            type="range"
            min={MIN}
            max={MAX}
            step={1}
            value={hour}
            readOnly={!onChange}
            onChange={(e) => onChange?.(Number(e.target.value))}
            aria-label="Time of day"
            aria-valuetext={clock(hour)}
            className="absolute inset-0 size-full cursor-ew-resize opacity-0"
          />
        </div>
        <div className="relative mx-3 h-4 text-xs text-muted tabular-nums" aria-hidden="true">
          {labels.map((h) => (
            <span key={h} className="absolute -translate-x-1/2" style={{ left: `${((h - MIN) / (MAX - MIN)) * 100}%` }}>
              {compact ? h : clock(h)}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

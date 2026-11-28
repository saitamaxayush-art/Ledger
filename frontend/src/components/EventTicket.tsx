/** Perforated event ticket (inspired by the uploaded cream-and-ink ticket) and payment QR SVG. */
import { useMemo } from 'react'
import { formatLongDate } from '../lib/time'

export interface TicketProps {
  eventTitle: string
  clubName: string
  dayOfWeek: string
  date: string
  startTime: string
  endTime: string
  spaceName: string
  building?: string
  studentName: string
  ticketCode: string
  isPaid: boolean
  ticketPrice: number
}

/** Draws a crisp SVG barcode from the unique ticket code. */
function TicketBarcode({ code }: { code: string }) {
  const bars = useMemo(() => {
    const out: { x: number; w: number }[] = []
    let x = 2
    for (let i = 0; i < code.length; i++) {
      const c = code.charCodeAt(i)
      const w1 = (c % 3) + 1
      const gap = ((c >> 2) % 2) + 1.5
      const w2 = ((c >> 4) % 2) + 1
      out.push({ x, w: w1 })
      x += w1 + gap
      out.push({ x, w: w2 })
      x += w2 + 1.5
    }
    return { bars: out, width: Math.max(80, x + 2) }
  }, [code])

  return (
    <svg viewBox={`0 0 ${bars.width} 36`} className="h-9 w-full max-w-[140px]" aria-hidden="true">
      {bars.bars.map((b, idx) => (
        <rect key={idx} x={b.x} y={0} width={b.w} height={36} fill="#1a1a1a" />
      ))}
    </svg>
  )
}

export function EventTicket({
  eventTitle,
  clubName,
  dayOfWeek,
  date,
  startTime,
  endTime,
  spaceName,
  building,
  studentName,
  ticketCode,
  isPaid,
  ticketPrice,
}: TicketProps) {
  return (
    <div className="relative mx-auto flex w-full max-w-[640px] flex-col overflow-hidden rounded-xl border border-[#d9d2c7] bg-[#faf8f5] text-[#1a1a1a] shadow-sm sm:flex-row">
      {/* Left dark stub */}
      <div className="relative flex items-center justify-between bg-[#1a1a1a] px-4 py-3 text-[#faf8f5] sm:w-14 sm:flex-col sm:justify-center sm:px-0 sm:py-4">
        <span className="hidden h-5 w-5 rounded-full bg-bg sm:absolute sm:-left-2.5 sm:top-1/2 sm:block sm:-translate-y-1/2" />
        <p className="font-mono text-[11px] tracking-widest uppercase sm:-rotate-90 sm:whitespace-nowrap">
          {ticketCode}
        </p>
      </div>

      {/* Main cream body */}
      <div className="flex-1 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#6b655c] uppercase">{clubName}</p>
            <h3 className="mt-1 font-serif text-2xl font-bold tracking-tight uppercase">{eventTitle}</h3>
          </div>
          <span className="shrink-0 rounded bg-[#1a1a1a] px-2.5 py-1 text-xs font-semibold text-[#faf8f5]">
            {isPaid ? `Rs. ${ticketPrice}` : 'FREE'}
          </span>
        </div>

        <div className="mt-4 inline-block rounded bg-[#efe9df] px-3 py-1.5 text-xs font-semibold tracking-wide uppercase">
          {dayOfWeek} · {formatLongDate(date)}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#e5dfd5] pt-3 text-xs">
          <div>
            <p className="text-[#6b655c]">Time</p>
            <p className="mt-0.5 font-semibold">{startTime} – {endTime}</p>
          </div>
          <div>
            <p className="text-[#6b655c]">Venue</p>
            <p className="mt-0.5 font-semibold">{spaceName}{building ? `, ${building}` : ''}</p>
          </div>
          <div className="col-span-2">
            <p className="text-[#6b655c]">Attendee</p>
            <p className="mt-0.5 font-semibold">{studentName}</p>
          </div>
        </div>
      </div>

      {/* Perforated divider + right stub */}
      <div className="relative flex flex-col items-center justify-between border-t border-dashed border-[#c4bcb0] bg-[#f2ede4] p-4 sm:w-44 sm:border-t-0 sm:border-l">
        <span className="hidden h-5 w-5 rounded-full border border-[#d9d2c7] bg-bg sm:absolute sm:-left-2.5 sm:-top-2.5 sm:block" />
        <span className="hidden h-5 w-5 rounded-full border border-[#d9d2c7] bg-bg sm:absolute sm:-bottom-2.5 sm:-left-2.5 sm:block" />
        <div className="text-center">
          <p className="text-[10px] font-semibold tracking-widest text-[#6b655c] uppercase">Individual Code</p>
          <p className="mt-1 font-mono text-sm font-bold tracking-wider">{ticketCode}</p>
        </div>
        <div className="my-3 w-full flex justify-center">
          <TicketBarcode code={ticketCode} />
        </div>
        <p className="text-[10px] tracking-wider text-[#6b655c] uppercase">VIT Pune · Ledger Pass</p>
      </div>
    </div>
  )
}

/** Generates a realistic 21x21 QR SVG matrix for paid event checkout. */
export function PaymentQrCode({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    const size = 21
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false))
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6
          const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4
          grid[r0 + r][c0 + c] = border || inner
        }
      }
    }
    drawFinder(0, 0)
    drawFinder(0, size - 7)
    drawFinder(size - 7, 0)

    let hash = 2166136261
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i)
      hash = Math.imul(hash, 16777619)
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8)
        if (inFinder) continue
        hash ^= (r * 31 + c * 17)
        hash = Math.imul(hash, 16777619)
        grid[r][c] = (hash >>> 31) === 1 || ((r + c) % 5 === 0 && (hash & 1) === 1)
      }
    }
    return grid
  }, [seed])

  return (
    <svg viewBox="0 0 21 21" className="mx-auto h-48 w-48 rounded-lg border border-line bg-white p-2" role="img" aria-label="Payment QR code">
      {cells.map((row, r) =>
        row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#111111" /> : null)),
      )}
    </svg>
  )
}

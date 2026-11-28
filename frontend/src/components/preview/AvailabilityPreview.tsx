import { CalendarDays, ChevronDown } from 'lucide-react'
import { StatusMark, type Status } from '../StatusMark'

export type AvailabilityRow = { space: string; kind: string; slots: Status[] }

const WORD: Record<Status, string> = { free: 'Free', held: 'Held', booked: 'Booked' }
const CELL: Record<Status, string> = {
  free: 'raised bg-surface text-free',
  held: 'hatched bg-surface text-pending',
  booked: 'bg-[#ecedeb] text-booked',
}

export function AvailabilityPreview({ date, hours, rows }: { date: string; hours: string[]; rows: AvailabilityRow[] }) {
  return (
    <div className="@container">
      <div className="flex flex-wrap gap-2 text-sm">
        {[date, `${hours[0]} to 15:00`, 'All space types'].map((value, i) => (
          <span key={value} className="flex items-center gap-2 rounded-[6px] border border-line bg-surface px-3 py-2">
            {i === 0 && <CalendarDays size={15} aria-hidden="true" />}
            {value}
            {i > 0 && <ChevronDown size={14} aria-hidden="true" />}
          </span>
        ))}
      </div>
      <table className="mt-4 w-full table-fixed border-separate border-spacing-1.5 text-left">
        <thead>
          <tr className="text-sm text-muted">
            <th className="w-[31%] font-medium @lg:w-[34%]">Space</th>
            {hours.map((h, i) => (
              <th key={h} className={`font-medium ${i > 2 ? 'hidden @lg:table-cell' : ''}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.space}>
              <th scope="row" className="pr-1 text-[13px] leading-tight font-semibold @lg:text-[15px]">
                {row.space}
                <span className="block text-xs font-normal text-muted">{row.kind}</span>
              </th>
              {row.slots.map((slot, i) => (
                <td key={hours[i]} className={`h-12 rounded-[5px] px-1 @lg:px-2.5 ${CELL[slot]} ${i > 2 ? 'hidden @lg:table-cell' : ''}`}>
                  <span className="flex items-center gap-1 text-[11px] font-semibold @lg:gap-1.5 @lg:text-[13px]">
                    <StatusMark status={slot} />
                    {WORD[slot]}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

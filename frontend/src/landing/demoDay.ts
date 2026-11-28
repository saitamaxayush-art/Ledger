/**
 * Demo timetable used only by the landing page.
 * The app pages get their data from src/api/ (added in Phase 3).
 */
/** The hour shown in the frame 2 still. */
export const STILL_HOUR = 11

export type Busy = { from: number; to: number; reason: string }

export const DEMO_DAY: Record<string, { name: string; busy: Busy[] }> = {
  c1: { name: 'Demo Classroom 1', busy: [{ from: 9, to: 12, reason: 'Timetabled lecture' }] },
  c2: { name: 'Demo Classroom 2', busy: [{ from: 13, to: 15, reason: 'Timetabled lecture' }] },
  c3: { name: 'Demo Classroom 3', busy: [{ from: 8, to: 10, reason: 'Timetabled lecture' }, { from: 14, to: 16, reason: 'Timetabled lecture' }] },
  c4: { name: 'Demo Classroom 4', busy: [{ from: 10, to: 13, reason: 'Timetabled lecture' }] },
  c5: { name: 'Demo Classroom 5', busy: [{ from: 15, to: 17, reason: 'Timetabled lecture' }] },
  c6: { name: 'Demo Classroom 6', busy: [{ from: 11, to: 12, reason: 'Extra lecture' }] },
  c7: { name: 'Demo Classroom 7', busy: [{ from: 8, to: 11, reason: 'Timetabled lecture' }, { from: 12, to: 14, reason: 'Timetabled lecture' }] },
  c8: { name: 'Demo Classroom 8', busy: [{ from: 9, to: 13, reason: 'Timetabled lecture' }] },
  hall: { name: 'Demo Hall A', busy: [{ from: 10, to: 13, reason: 'Club event' }] },
  open: { name: 'Demo Open Area', busy: [{ from: 16, to: 18, reason: 'Club event' }] },
}

export function statusAt(id: string, hour: number) {
  const { busy } = DEMO_DAY[id]
  const current = busy.find((b) => hour >= b.from && hour < b.to)
  if (current) return { free: false as const, label: `Booked: ${current.reason}` }
  const next = busy.filter((b) => b.from > hour).sort((a, b) => a.from - b.from)[0]
  const until = next ? next.from : 18
  return { free: true as const, label: `Free until ${String(until).padStart(2, '0')}:00` }
}

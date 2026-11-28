/** Demo content shown inside the landing feature planes. */
import type { AvailabilityRow } from '../components/preview/AvailabilityPreview'
import type { DayBooking } from '../components/preview/DayBookingsPreview'
import type { LetterDemo } from '../components/preview/LetterPreview'
import type { VacantRoom } from '../components/preview/ExtraLecturePreview'

export const HOURS = ['10:00', '11:00', '12:00', '13:00', '14:00']

export const ROWS: AvailabilityRow[] = [
  { space: 'Demo Classroom 1', kind: 'Classroom', slots: ['booked', 'booked', 'free', 'free', 'free'] },
  { space: 'Demo Classroom 2', kind: 'Classroom', slots: ['free', 'free', 'free', 'booked', 'booked'] },
  { space: 'Demo Classroom 3', kind: 'Classroom', slots: ['free', 'free', 'free', 'free', 'booked'] },
  { space: 'Demo Hall A', kind: 'Hall', slots: ['booked', 'booked', 'booked', 'free', 'held'] },
  { space: 'Demo Open Area', kind: 'Open area', slots: ['free', 'held', 'held', 'free', 'free'] },
]

export const BOOKINGS: DayBooking[] = [
  { start: '10:00', end: '13:00', space: 'Demo Hall A', title: 'Demo Workshop', by: 'Demo Club', status: 'booked', statusText: 'Approved' },
  { start: '11:00', end: '12:00', space: 'Demo Classroom 6', title: 'Extra lecture: Demo Subject', by: 'Demo Faculty', status: 'booked', statusText: 'Booked' },
  { start: '11:00', end: '13:00', space: 'Demo Open Area', title: 'Demo Practice Session', by: 'Demo Club', status: 'held', statusText: 'Waiting for mentor' },
  { start: '14:00', end: '16:00', space: 'Demo Hall A', title: 'Demo Talk', by: 'Demo Club Two', status: 'held', statusText: 'Waiting for HOD' },
]

export const LETTER: LetterDemo = {
  to: 'Demo Mentor, Demo Department',
  subject: 'Permission to use Demo Hall A',
  body: 'Demo Club requests Demo Hall A for Demo Workshop on 4 December 2026, from 10:00 to 13:00.',
  facts: [['Projector', '1'], ['Microphone', '2'], ['Chair', '40'], ['Club', 'Demo Club']],
}

export const VACANT: VacantRoom[] = [
  { name: 'Demo Classroom 2', seats: 60, freeUntil: '13:00' },
  { name: 'Demo Classroom 3', seats: 60, freeUntil: '14:00' },
  { name: 'Demo Classroom 5', seats: 40, freeUntil: '15:00' },
  { name: 'Demo Classroom 7', seats: 40, freeUntil: '12:00' },
]

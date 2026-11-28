/** The four features shown on the landing page, each with a real UI component and demo data. */
import type { ReactNode } from 'react'
import { AvailabilityPreview } from '../components/preview/AvailabilityPreview'
import { DayBookingsPreview } from '../components/preview/DayBookingsPreview'
import { ExtraLecturePreview } from '../components/preview/ExtraLecturePreview'
import { LetterPreview } from '../components/preview/LetterPreview'
import { BOOKINGS, HOURS, LETTER, ROWS, VACANT } from '../frames/demo'

export const FEATURES: { title: string; text: string; ui: ReactNode }[] = [
  {
    title: 'Find a free space',
    text: 'Pick a date and a time. Each classroom, hall and open area shows whether it is free, held or booked.',
    ui: <AvailabilityPreview date="4 Dec 2026" hours={HOURS} rows={ROWS} />,
  },
  {
    title: 'See who booked a day',
    text: 'One list for any date: the room, the hours, and the club or lecturer who has it.',
    ui: <DayBookingsPreview day="Friday, 4 December" bookings={BOOKINGS} />,
  },
  {
    title: 'Sign a permission letter',
    text: 'A mentor reads the letter, draws a signature and signs. They can send it on to the HOD, or reject it and say why.',
    ui: <LetterPreview letter={LETTER} />,
  },
  {
    title: 'Book an extra lecture',
    text: 'Faculty see only the classrooms that are vacant at that time. Pick one, enter the class and subject, and it is booked. No signature is needed.',
    ui: <ExtraLecturePreview when="4 December, 11:00 to 12:00" rooms={VACANT} selected="Demo Classroom 3" />,
  },
]

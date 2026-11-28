/**
 * All demo data in one place. Every name here is a placeholder, not a real person, room or club.
 * Booking dates are relative to today, so the demo always has something happening.
 * Demo accounts all use the password "demo".
 */
import type { Booking, Club, Item, Letter, Notification, Space, TimetableEntry, User, Weekday } from '../types'
import { addDays, today, weekdayOf } from '../../lib/time'

export type SeedUser = User & { username: string; password: string }

export const DEMO_PASSWORD = 'demo'

const DEPT_A = 'Department A'
const DEPT_B = 'Department B'

export const users: SeedUser[] = [
  { id: 'u-member', username: 'member', password: DEMO_PASSWORD, name: 'Demo Club Member', role: 'CLUB_MEMBER', department: DEPT_A, clubIds: ['club-coding', 'club-music'], mentorOfClubIds: [] },
  { id: 'u-member2', username: 'member2', password: DEMO_PASSWORD, name: 'Demo Club Member Two', role: 'CLUB_MEMBER', department: DEPT_B, clubIds: ['club-robotics'], mentorOfClubIds: [] },
  { id: 'u-mentor', username: 'mentor', password: DEMO_PASSWORD, name: 'Demo Mentor', role: 'FACULTY', department: DEPT_A, clubIds: [], mentorOfClubIds: ['club-coding', 'club-music'] },
  { id: 'u-mentor2', username: 'mentor2', password: DEMO_PASSWORD, name: 'Demo Mentor Two', role: 'FACULTY', department: DEPT_B, clubIds: [], mentorOfClubIds: ['club-robotics'] },
  { id: 'u-faculty', username: 'faculty', password: DEMO_PASSWORD, name: 'Demo Faculty', role: 'FACULTY', department: DEPT_A, clubIds: [], mentorOfClubIds: [] },
  { id: 'u-hod', username: 'hod', password: DEMO_PASSWORD, name: 'Demo HOD', role: 'HOD', department: DEPT_A, clubIds: [], mentorOfClubIds: [] },
  { id: 'u-hod2', username: 'hod2', password: DEMO_PASSWORD, name: 'Demo HOD Two', role: 'HOD', department: DEPT_B, clubIds: [], mentorOfClubIds: [] },
  { id: 'u-admin', username: 'admin', password: DEMO_PASSWORD, name: 'Demo Admin', role: 'ADMIN', department: 'Administration', clubIds: [], mentorOfClubIds: [] },
]

export const clubs: Club[] = [
  { id: 'club-coding', name: 'Coding Club (demo)', department: DEPT_A },
  { id: 'club-music', name: 'Music Club (demo)', department: DEPT_A },
  { id: 'club-robotics', name: 'Robotics Club (demo)', department: DEPT_B },
]

export const spaces: Space[] = [
  { id: 's-a101', name: 'Classroom A101', type: 'CLASSROOM', building: 'Building A', floor: 1, capacity: 60 },
  { id: 's-a102', name: 'Classroom A102', type: 'CLASSROOM', building: 'Building A', floor: 1, capacity: 60 },
  { id: 's-a201', name: 'Classroom A201', type: 'CLASSROOM', building: 'Building A', floor: 2, capacity: 72 },
  { id: 's-a202', name: 'Classroom A202', type: 'CLASSROOM', building: 'Building A', floor: 2, capacity: 72 },
  { id: 's-b101', name: 'Classroom B101', type: 'CLASSROOM', building: 'Building B', floor: 1, capacity: 48 },
  { id: 's-b102', name: 'Classroom B102', type: 'CLASSROOM', building: 'Building B', floor: 1, capacity: 48 },
  { id: 's-b201', name: 'Classroom B201', type: 'CLASSROOM', building: 'Building B', floor: 2, capacity: 60 },
  { id: 's-b202', name: 'Classroom B202', type: 'CLASSROOM', building: 'Building B', floor: 2, capacity: 60 },
  { id: 's-hall1', name: 'Seminar Hall 1', type: 'HALL', building: 'Building A', floor: 0, capacity: 220 },
  { id: 's-hall2', name: 'Seminar Hall 2', type: 'HALL', building: 'Building B', floor: 3, capacity: 140 },
  { id: 's-lawn', name: 'Open Area (lawn)', type: 'OPEN_AREA', building: 'Central lawn', floor: 0, capacity: 400 },
  { id: 's-court', name: 'Open Area (courtyard)', type: 'OPEN_AREA', building: 'Building B', floor: 0, capacity: 150 },
]

export const items: Item[] = [
  { id: 'i-mic', name: 'Wireless microphone', totalQuantity: 6 },
  { id: 'i-projector', name: 'Projector', totalQuantity: 3 },
  { id: 'i-speaker', name: 'Speaker set', totalQuantity: 2 },
  { id: 'i-chairs', name: 'Extra chairs', totalQuantity: 120 },
  { id: 'i-table', name: 'Folding table', totalQuantity: 20 },
  { id: 'i-extension', name: 'Extension board', totalQuantity: 15 },
]

/** One week of lectures. The same pattern repeats each week. */
function lectures(): TimetableEntry[] {
  const days: Weekday[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
  const pattern: [string, string, string, string, string, string][] = [
    // start, end, space, class, subject, faculty
    ['09:00', '10:00', 's-a101', 'SY Class A', 'Data Structures', 'u-faculty'],
    ['10:00', '11:00', 's-a101', 'SY Class A', 'Object Oriented Programming', 'u-mentor'],
    ['11:15', '12:15', 's-a102', 'TY Class A', 'Operating Systems', 'u-hod'],
    ['13:00', '15:00', 's-a201', 'SY Class B', 'Programming Lab', 'u-faculty'],
    ['09:00', '11:00', 's-b101', 'FY Class C', 'Engineering Drawing', 'u-mentor2'],
    ['14:00', '15:00', 's-b102', 'TY Class B', 'Thermodynamics', 'u-hod2'],
    ['15:15', '16:15', 's-a202', 'SY Class A', 'Discrete Mathematics', 'u-faculty'],
    ['10:00', '12:00', 's-b201', 'TY Class C', 'Machine Design', 'u-mentor2'],
  ]
  const out: TimetableEntry[] = []
  days.forEach((day, d) => {
    pattern.forEach(([startTime, endTime, spaceId, className, subject, facultyId], i) => {
      // Saturdays are lighter, and each day drops one lecture so the days differ.
      if (day === 'SAT' && i > 3) return
      if (i === d + 1) return
      out.push({ id: `t-${day.toLowerCase()}-${i}`, day, startTime, endTime, spaceId, className, subject, facultyId })
    })
  })
  return out
}

const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`).toISOString()

/** Bookings, letters and notifications for the demo, relative to today. */
function activity() {
  const t = today()
  // Skip Sundays so requests land on working days.
  const work = (offset: number) => {
    let d = addDays(t, offset)
    if (weekdayOf(d) === null) d = addDays(d, 1)
    return d
  }
  const earlier = addDays(t, -2)

  const bookings: Booking[] = [
    {
      id: 'b-1', type: 'EVENT', status: 'APPROVED', spaceId: 's-hall1', date: t, startTime: '14:00', endTime: '16:00',
      title: 'Coding night kickoff', requestedBy: 'u-member', clubId: 'club-coding', items: [{ itemId: 'i-mic', quantity: 2 }, { itemId: 'i-projector', quantity: 1 }],
      letterId: 'l-1', createdAt: at(earlier, '10:12'),
    },
    {
      id: 'b-2', type: 'EVENT', status: 'PENDING_MENTOR', spaceId: 's-lawn', date: work(1), startTime: '16:00', endTime: '18:00',
      title: 'Open mic evening', requestedBy: 'u-member', clubId: 'club-music', items: [{ itemId: 'i-speaker', quantity: 2 }, { itemId: 'i-mic', quantity: 3 }, { itemId: 'i-chairs', quantity: 60 }],
      letterId: 'l-2', createdAt: at(addDays(t, -1), '17:40'),
    },
    {
      id: 'b-3', type: 'EVENT', status: 'PENDING_HOD', spaceId: 's-hall2', date: work(2), startTime: '10:00', endTime: '13:00',
      title: 'Robot build workshop', requestedBy: 'u-member2', clubId: 'club-robotics', items: [{ itemId: 'i-table', quantity: 10 }, { itemId: 'i-extension', quantity: 8 }],
      letterId: 'l-3', createdAt: at(earlier, '15:05'),
    },
    {
      id: 'b-4', type: 'EVENT', status: 'REJECTED', spaceId: 's-hall1', date: work(3), startTime: '09:00', endTime: '12:00',
      title: 'Hackathon practice round', requestedBy: 'u-member', clubId: 'club-coding', items: [], letterId: 'l-4',
      rejectionReason: 'The hall is reserved for exam seating that morning. Please choose an afternoon.', createdAt: at(earlier, '09:30'),
    },
    {
      id: 'b-5', type: 'EXTRA_LECTURE', status: 'APPROVED', spaceId: 's-b202', date: t, startTime: '11:00', endTime: '12:00',
      title: 'Extra lecture: Data Structures', requestedBy: 'u-faculty', className: 'SY Class A', subject: 'Data Structures', items: [], createdAt: at(earlier, '12:00'),
    },
    {
      id: 'b-6', type: 'EVENT', status: 'PENDING_MENTOR', spaceId: 's-a202', date: work(1), startTime: '10:00', endTime: '11:00',
      title: 'Club elections', requestedBy: 'u-member', clubId: 'club-coding', items: [], letterId: 'l-6', createdAt: at(t, '08:20'),
    },
  ]

  const mentor = { userId: 'u-mentor', name: 'Demo Mentor', step: 'MENTOR' as const }
  const mentor2 = { userId: 'u-mentor2', name: 'Demo Mentor Two', step: 'MENTOR' as const }
  const hod2 = { userId: 'u-hod2', name: 'Demo HOD Two', step: 'HOD' as const }

  // Signatures are added with a drawn image when the store is first created (see db.ts).
  const letters: Omit<Letter, 'documentHash'>[] = [
    { id: 'l-1', bookingId: 'b-1', body: '', recipients: [mentor], signatures: [{ signerId: 'u-mentor', signerName: 'Demo Mentor', role: 'FACULTY', signedAt: at(earlier, '13:02'), imageDataUrl: '' }] },
    { id: 'l-2', bookingId: 'b-2', body: '', recipients: [mentor], signatures: [] },
    { id: 'l-3', bookingId: 'b-3', body: '', recipients: [mentor2, hod2], signatures: [{ signerId: 'u-mentor2', signerName: 'Demo Mentor Two', role: 'FACULTY', signedAt: at(addDays(t, -1), '11:45'), imageDataUrl: '' }] },
    { id: 'l-4', bookingId: 'b-4', body: '', recipients: [mentor], signatures: [] },
    { id: 'l-6', bookingId: 'b-6', body: '', recipients: [mentor], signatures: [] },
  ]

  const purposes: Record<string, string> = {
    'b-1': 'a welcome session for new members, with short talks and a plan for the semester',
    'b-2': 'an evening of student music performances, open to all students',
    'b-3': 'a hands-on session where members build and test small robots in teams',
    'b-4': 'a timed practice round to prepare teams for the inter-college hackathon',
    'b-6': 'electing the club committee for this semester',
  }

  const notifications: Notification[] = [
    { id: 'n-1', userId: 'u-mentor', type: 'SIGN_REQUEST', message: 'Music Club (demo) asks you to sign the letter for Open mic evening.', letterId: 'l-2', bookingId: 'b-2', read: false, createdAt: at(addDays(t, -1), '17:40') },
    { id: 'n-2', userId: 'u-mentor', type: 'SIGN_REQUEST', message: 'Coding Club (demo) asks you to sign the letter for Club elections.', letterId: 'l-6', bookingId: 'b-6', read: false, createdAt: at(t, '08:20') },
    { id: 'n-3', userId: 'u-hod2', type: 'SIGN_REQUEST', message: 'Demo Mentor Two signed Robot build workshop and sent it to you.', letterId: 'l-3', bookingId: 'b-3', read: false, createdAt: at(addDays(t, -1), '11:45') },
    { id: 'n-4', userId: 'u-member', type: 'APPROVED', message: 'Coding night kickoff is approved. Seminar Hall 1 is booked.', letterId: 'l-1', bookingId: 'b-1', read: true, createdAt: at(earlier, '13:02') },
    { id: 'n-5', userId: 'u-member', type: 'REJECTED', message: 'Demo Mentor rejected Hackathon practice round.', letterId: 'l-4', bookingId: 'b-4', read: false, createdAt: at(earlier, '16:30') },
    { id: 'n-6', userId: 'u-member2', type: 'FORWARDED', message: 'Demo Mentor Two signed Robot build workshop and sent it to the HOD.', letterId: 'l-3', bookingId: 'b-3', read: false, createdAt: at(addDays(t, -1), '11:45') },
  ]

  const history = [
    { id: 'h-1', action: 'REQUESTED', actorId: 'u-member', actorName: 'Demo Club Member', bookingId: 'b-1', letterId: 'l-1', summary: 'Requested Seminar Hall 1 for Coding night kickoff', createdAt: at(earlier, '10:12') },
    { id: 'h-2', action: 'SIGNED', actorId: 'u-mentor', actorName: 'Demo Mentor', bookingId: 'b-1', letterId: 'l-1', summary: 'Signed the letter for Coding night kickoff', createdAt: at(earlier, '13:02') },
    { id: 'h-3', action: 'APPROVED', actorId: 'u-mentor', actorName: 'Demo Mentor', bookingId: 'b-1', letterId: 'l-1', summary: 'Seminar Hall 1 booked for Coding night kickoff', createdAt: at(earlier, '13:02') },
    { id: 'h-4', action: 'REQUESTED', actorId: 'u-member2', actorName: 'Demo Club Member Two', bookingId: 'b-3', letterId: 'l-3', summary: 'Requested Seminar Hall 2 for Robot build workshop', createdAt: at(earlier, '15:05') },
    { id: 'h-5', action: 'FORWARDED', actorId: 'u-mentor2', actorName: 'Demo Mentor Two', bookingId: 'b-3', letterId: 'l-3', summary: 'Signed Robot build workshop and sent it to the HOD', createdAt: at(addDays(t, -1), '11:45') },
    { id: 'h-6', action: 'REQUESTED', actorId: 'u-member', actorName: 'Demo Club Member', bookingId: 'b-4', letterId: 'l-4', summary: 'Requested Seminar Hall 1 for Hackathon practice round', createdAt: at(earlier, '09:30') },
    { id: 'h-7', action: 'REJECTED', actorId: 'u-mentor', actorName: 'Demo Mentor', bookingId: 'b-4', letterId: 'l-4', summary: 'Rejected Hackathon practice round', createdAt: at(earlier, '16:30') },
    { id: 'h-8', action: 'BOOKED', actorId: 'u-faculty', actorName: 'Demo Faculty', bookingId: 'b-5', summary: 'Booked Classroom B202 for an extra lecture', createdAt: at(earlier, '12:00') },
    { id: 'h-9', action: 'REQUESTED', actorId: 'u-member', actorName: 'Demo Club Member', bookingId: 'b-2', letterId: 'l-2', summary: 'Requested Open Area (lawn) for Open mic evening', createdAt: at(addDays(t, -1), '17:40') },
    { id: 'h-10', action: 'REQUESTED', actorId: 'u-member', actorName: 'Demo Club Member', bookingId: 'b-6', letterId: 'l-6', summary: 'Requested Classroom A202 for Club elections', createdAt: at(t, '08:20') },
  ] as const

  return { bookings, letters, purposes, notifications, history }
}

export function createSeed() {
  return { users, clubs, spaces, items, timetable: lectures(), ...activity() }
}

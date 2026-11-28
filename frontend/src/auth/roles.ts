/** What each kind of account sees in the app. The backend still checks every action. */
import type { Role, User } from '../api/types'

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: 'Student',
  CLUB_MEMBER: 'Club member',
  FACULTY: 'Faculty',
  HOD: 'Head of department',
  ADMIN: 'Admin',
}

export const isMentor = (u: User) => u.mentorOfClubIds.length > 0
export const isAdmin = (u: User) => u.role === 'ADMIN'
export const isStudent = (u: User) => u.role === 'STUDENT'
export const notStudent = (u: User) => u.role !== 'STUDENT'
export const canRequest = (u: User) => u.role === 'CLUB_MEMBER'
export const canBookLecture = (u: User) => u.role === 'FACULTY' || u.role === 'HOD'
/** People who sign letters: mentors and HODs. */
export const canSign = (u: User) => isMentor(u) || u.role === 'HOD'
export const seesRequests = (u: User) => canRequest(u) || canSign(u) || isAdmin(u)

export function roleLine(u: User) {
  return isMentor(u) ? `${ROLE_LABEL[u.role]}, club mentor` : ROLE_LABEL[u.role]
}

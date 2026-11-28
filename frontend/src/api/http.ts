/** Talks to the real backend at /api. In development Vite forwards /api to localhost:8080. */
import type { Api } from './contract'
import { ApiError } from './errors'
import { token } from './storage'
import type { ApiResponse, ErrorCode } from './types'

const BASE = '/api'

type Query = Record<string, string | number | boolean | undefined>

function withQuery(path: string, query?: Query) {
  if (!query) return path
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '' && value !== false) params.set(key, String(value))
  const text = params.toString()
  return text ? `${path}?${text}` : path
}

async function request<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown, query?: Query): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const t = token.get()
  if (t) headers.Authorization = `Bearer ${t}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(BASE + withQuery(path, query), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError('NETWORK', 'Could not reach the server. Check that the backend is running, then try again.')
  }

  let json: ApiResponse<T>
  try {
    json = await res.json()
  } catch {
    throw new ApiError('SERVER', `The server sent a reply the app could not read (HTTP ${res.status}).`)
  }
  if (!json.ok) throw new ApiError(json.error.code as ErrorCode, json.error.message, json.error.field)
  return json.data
}

const get = <T>(path: string, query?: Query) => request<T>('GET', path, undefined, query)
const post = <T>(path: string, body: unknown = {}) => request<T>('POST', path, body)

export const httpApi: Api = {
  login: (body) => post('/auth/login', body),
  register: (body) => post('/auth/register', body),
  me: () => get('/auth/me'),

  users: () => get('/users'),
  pendingUsers: () => get('/users/pending'),
  approveUser: (id) => post(`/users/${id}/approve`),
  rejectUser: (id) => post(`/users/${id}/reject`),
  clubs: () => get('/clubs'),

  spaces: () => get('/spaces'),
  createSpace: (body) => post('/spaces', body),
  updateSpace: (id, body) => request('PUT', `/spaces/${id}`, body),
  deleteSpace: (id) => request('DELETE', `/spaces/${id}`),

  items: () => get('/items'),
  createItem: (body) => post('/items', body),
  updateItem: (id, body) => request('PUT', `/items/${id}`, body),
  deleteItem: (id) => request('DELETE', `/items/${id}`),
  itemAvailability: (q) => get('/items/availability', q),

  availability: (q) => get('/availability', q),

  bookings: (q) => get('/bookings', q),
  booking: (id) => get(`/bookings/${id}`),
  createEvent: (body) => post('/bookings/event', body),
  createExtraLecture: (body) => post('/bookings/extra-lecture', body),
  cancelBooking: (id) => post(`/bookings/${id}/cancel`),

  timetable: (q) => get('/timetable', q),
  importTimetable: (csv) => post('/timetable/import', { csv }),
  cancelLecture: (id, date) => post(`/timetable/${id}/cancel`, { date }),

  letter: (id) => get(`/letters/${id}`),
  signLetter: (id, body) => post(`/letters/${id}/sign`, body),
  rejectLetter: (id, body) => post(`/letters/${id}/reject`, body),

  notifications: () => get('/notifications'),
  readNotification: (id) => post(`/notifications/${id}/read`),

  upcomingEvents: () => get('/events/upcoming'),
  registerForEvent: (bookingId) => post(`/events/${bookingId}/register`),
  unregisterForEvent: (bookingId) => post(`/events/${bookingId}/unregister`),
  requestEventRefund: (bookingId) => post(`/events/${bookingId}/request-refund`),
  refundRequests: () => get('/events/refund-requests'),
  clubEventStats: () => get('/events/my-club-stats'),
  processEventRefund: (registrationId) => post(`/events/registrations/${registrationId}/refund`),

  history: () => get('/history'),
}

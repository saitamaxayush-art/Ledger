/**
 * Data hooks. Pages use these, never the API directly.
 * Availability and notifications refresh every 5 seconds. Every change refreshes everything.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, isApiError } from '../api'
import type * as T from '../api/types'

const LIVE = 5000

export const keys = {
  me: ['me'] as const,
  users: ['users'] as const,
  pendingUsers: ['pendingUsers'] as const,
  clubs: ['clubs'] as const,
  spaces: ['spaces'] as const,
  items: ['items'] as const,
  itemAvailability: (q: T.SlotQuery) => ['itemAvailability', q] as const,
  availability: (q: T.AvailabilityQuery) => ['availability', q] as const,
  bookings: (q: T.BookingQuery) => ['bookings', q] as const,
  booking: (id: string) => ['booking', id] as const,
  timetable: (q: T.TimetableQuery) => ['timetable', q] as const,
  letter: (id: string) => ['letter', id] as const,
  notifications: ['notifications'] as const,
  upcomingEvents: ['upcomingEvents'] as const,
  refundRequests: ['refundRequests'] as const,
  clubEventStats: ['clubEventStats'] as const,
  history: ['history'] as const,
}

/* Reads */

export const useUsers = () => useQuery({ queryKey: keys.users, queryFn: api.users, staleTime: 60_000 })
export const usePendingUsers = () => useQuery({ queryKey: keys.pendingUsers, queryFn: api.pendingUsers, refetchInterval: LIVE })
export const useClubs = () => useQuery({ queryKey: keys.clubs, queryFn: api.clubs, staleTime: 60_000 })
export const useSpaces = () => useQuery({ queryKey: keys.spaces, queryFn: api.spaces, staleTime: 30_000 })
export const useItems = () => useQuery({ queryKey: keys.items, queryFn: api.items, staleTime: 30_000 })

const validSlot = (q: T.SlotQuery) => !!q.date && !!q.start && !!q.end && q.end > q.start

export const useAvailability = (q: T.AvailabilityQuery) =>
  useQuery({ queryKey: keys.availability(q), queryFn: () => api.availability(q), refetchInterval: LIVE, enabled: validSlot(q), placeholderData: (prev) => prev })

export const useItemAvailability = (q: T.SlotQuery) =>
  useQuery({ queryKey: keys.itemAvailability(q), queryFn: () => api.itemAvailability(q), refetchInterval: LIVE, enabled: validSlot(q), placeholderData: (prev) => prev })

export const useBookings = (q: T.BookingQuery, opts: { live?: boolean; enabled?: boolean } = {}) =>
  useQuery({ queryKey: keys.bookings(q), queryFn: () => api.bookings(q), refetchInterval: opts.live ? LIVE : false, enabled: opts.enabled ?? true, placeholderData: (prev) => prev })

export const useBooking = (id: string | undefined) =>
  useQuery({ queryKey: keys.booking(id ?? ''), queryFn: () => api.booking(id!), enabled: !!id })

export const useTimetable = (q: T.TimetableQuery, opts: { live?: boolean } = {}) =>
  useQuery({ queryKey: keys.timetable(q), queryFn: () => api.timetable(q), refetchInterval: opts.live ? LIVE : false, placeholderData: (prev) => prev })

export const useLetter = (id: string | undefined) =>
  useQuery({ queryKey: keys.letter(id ?? ''), queryFn: () => api.letter(id!), enabled: !!id, refetchInterval: LIVE })

export const useNotifications = () => useQuery({ queryKey: keys.notifications, queryFn: api.notifications, refetchInterval: LIVE })
export const useUpcomingEvents = () => useQuery({ queryKey: keys.upcomingEvents, queryFn: api.upcomingEvents, refetchInterval: LIVE })
export const useRefundRequests = (enabled = true) =>
  useQuery({ queryKey: keys.refundRequests, queryFn: api.refundRequests, refetchInterval: LIVE, enabled })
export const useClubEventStats = (enabled = true) =>
  useQuery({ queryKey: keys.clubEventStats, queryFn: api.clubEventStats, refetchInterval: LIVE, enabled })

export const useHistory = () => useQuery({ queryKey: keys.history, queryFn: api.history })

/* Changes. Each one refreshes all data when it finishes, whether it worked or not. */

function useChange<A, R>(fn: (arg: A) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: (_data, error) => {
      // A clash means someone else changed things, so the fresh data matters most then.
      void client.invalidateQueries()
      if (isApiError(error, 'SLOT_CLASH') || isApiError(error, 'ITEM_UNAVAILABLE')) void client.refetchQueries({ type: 'active' })
    },
  })
}

export const useCreateEvent = () => useChange((b: T.EventBookingBody) => api.createEvent(b))
export const useCreateExtraLecture = () => useChange((b: T.ExtraLectureBody) => api.createExtraLecture(b))
export const useCancelBooking = () => useChange((id: string) => api.cancelBooking(id))
export const useSignLetter = () => useChange(({ id, ...b }: T.SignBody & { id: string }) => api.signLetter(id, b))
export const useRejectLetter = () => useChange(({ id, reason }: { id: string; reason: string }) => api.rejectLetter(id, { reason }))
export const useReadNotification = () => useChange((id: string) => api.readNotification(id))
export const useCancelLecture = () => useChange(({ id, date }: { id: string; date: string }) => api.cancelLecture(id, date))
export const useImportTimetable = () => useChange((csv: string) => api.importTimetable(csv))
export const useSaveSpace = () => useChange(({ id, body }: { id?: string; body: T.SpaceBody }) => (id ? api.updateSpace(id, body) : api.createSpace(body)))
export const useDeleteSpace = () => useChange((id: string) => api.deleteSpace(id))
export const useSaveItem = () => useChange(({ id, body }: { id?: string; body: T.ItemBody }) => (id ? api.updateItem(id, body) : api.createItem(body)))
export const useDeleteItem = () => useChange((id: string) => api.deleteItem(id))
export const useApproveUser = () => useChange((id: string) => api.approveUser(id))
export const useRejectUser = () => useChange((id: string) => api.rejectUser(id))
export const useRegisterForEvent = () => useChange((bookingId: string) => api.registerForEvent(bookingId))
export const useUnregisterForEvent = () => useChange((bookingId: string) => api.unregisterForEvent(bookingId))
export const useRequestEventRefund = () => useChange((bookingId: string) => api.requestEventRefund(bookingId))
export const useProcessEventRefund = () => useChange((registrationId: string) => api.processEventRefund(registrationId))

/** Looks up names by ID from lists the page already has. */
export function useLookups() {
  const users = useUsers()
  const clubs = useClubs()
  const spaces = useSpaces()
  const items = useItems()
  return {
    userName: (id?: string) => users.data?.find((u) => u.id === id)?.name ?? '',
    clubName: (id?: string) => clubs.data?.find((c) => c.id === id)?.name ?? '',
    space: (id?: string) => spaces.data?.find((s) => s.id === id),
    spaceName: (id?: string) => spaces.data?.find((s) => s.id === id)?.name ?? '',
    itemName: (id?: string) => items.data?.find((i) => i.id === id)?.name ?? '',
    ready: !!(users.data && clubs.data && spaces.data && items.data),
    error: users.error ?? clubs.error ?? spaces.error ?? items.error,
  }
}

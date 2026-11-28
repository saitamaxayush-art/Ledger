/** Writes the text of a permission letter. The real backend would do the same. */
import type { Booking, Club, Item, Space, User } from '../types'
import { formatLongDate } from '../../lib/time'

const SPACE_WORD = { CLASSROOM: 'classroom', HALL: 'hall', OPEN_AREA: 'open area' }

function listItems(booking: Booking, items: Item[]) {
  const parts = booking.items
    .filter((r) => r.quantity > 0)
    .map((r) => {
      const name = items.find((i) => i.id === r.itemId)?.name.toLowerCase() ?? 'item'
      return `${r.quantity} ${r.quantity === 1 ? name : name.replace(/(?<!s)$/, 's')}`
    })
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0]
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

export function composeLetterBody(a: { booking: Booking; club: Club; space: Space; requester: User; items: Item[]; purpose: string }) {
  const { booking, club, space, requester } = a
  const items = listItems(booking, a.items)
  return [
    `Respected Sir or Madam,`,
    `${club.name} requests permission to use ${space.name} (${SPACE_WORD[space.type]}, ${space.building}) for "${booking.title}" on ${formatLongDate(booking.date)}, from ${booking.startTime} to ${booking.endTime}.`,
    `The event is ${a.purpose.trim().replace(/\.$/, '')}.`,
    items ? `We also request ${items}.` : `We do not need any extra items.`,
    `The club will leave the space clean and as it was found, and will follow the college rules for events.`,
    `Submitted by ${requester.name}, on behalf of ${club.name}.`,
  ].join('\n\n')
}

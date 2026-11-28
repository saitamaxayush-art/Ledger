/**
 * The demo database. It lives in localStorage, so changes survive a reload and other tabs see them.
 * It is read again before every call, which is how two tabs can clash over the same slot.
 */
import type { Booking, Club, HistoryEntry, Item, Letter, Notification, Space, TimetableEntry } from '../types'
import { storage } from '../storage'
import { SAMPLE_SIGNATURE } from '../../landing/letter'
import { createSeed, type SeedUser } from './seed'
import { composeLetterBody } from './letters'

const KEY = 'ledger.mockdb'
const VERSION = 3

export type Db = {
  version: number
  seq: number
  users: SeedUser[]
  clubs: Club[]
  spaces: Space[]
  items: Item[]
  timetable: TimetableEntry[]
  /** Lectures cancelled on one date. */
  cancellations: { entryId: string; date: string }[]
  bookings: Booking[]
  letters: Letter[]
  notifications: Notification[]
  history: HistoryEntry[]
}

/** A stable hash of the letter text. SHA-256 where the browser allows it, otherwise a simple fallback. */
export async function hashText(text: string): Promise<string> {
  try {
    if (crypto?.subtle) {
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
      return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
    }
  } catch {
    /* falls through */
  }
  // crypto.subtle is missing on plain http from another device. This keeps the demo working there.
  let h1 = 0x811c9dc5, h2 = 0x01000193
  for (let i = 0; i < text.length; i++) {
    h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619)
    h2 = Math.imul(h2 ^ text.charCodeAt(i), 2246822519)
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4)
}

/** Draws the sample signature to a PNG, for the letters that start out signed. */
function sampleSignatureImage(): string {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 140
    const ctx = canvas.getContext('2d')!
    ctx.scale(2, 2)
    ctx.strokeStyle = '#1F3F8F'
    ctx.lineWidth = 2.2
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.stroke(new Path2D(SAMPLE_SIGNATURE))
    return canvas.toDataURL('image/png')
  } catch {
    return ''
  }
}

async function seed(): Promise<Db> {
  const s = createSeed()
  const image = sampleSignatureImage()
  const letters: Letter[] = []
  for (const l of s.letters) {
    const booking = s.bookings.find((b) => b.id === l.bookingId)!
    const body = composeLetterBody({
      booking,
      club: s.clubs.find((c) => c.id === booking.clubId)!,
      space: s.spaces.find((sp) => sp.id === booking.spaceId)!,
      requester: s.users.find((u) => u.id === booking.requestedBy)!,
      items: s.items,
      purpose: s.purposes[booking.id],
    })
    letters.push({ ...l, body, documentHash: await hashText(body), signatures: l.signatures.map((sig) => ({ ...sig, imageDataUrl: image })) })
  }
  return {
    version: VERSION,
    seq: 100,
    users: s.users,
    clubs: s.clubs,
    spaces: s.spaces,
    items: s.items,
    timetable: s.timetable,
    cancellations: [],
    bookings: s.bookings,
    letters,
    notifications: s.notifications,
    history: s.history.map((h) => ({ ...h })),
  }
}

let cache: Db | null = null

export async function load(): Promise<Db> {
  const raw = storage.get(KEY)
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Db
      if (parsed.version === VERSION) return (cache = parsed)
    } catch {
      /* damaged data is replaced below */
    }
  } else if (cache) {
    // Storage is unavailable, so this tab keeps its own copy.
    return cache
  }
  const fresh = await seed()
  save(fresh)
  return fresh
}

export function save(db: Db) {
  cache = db
  storage.set(KEY, JSON.stringify(db))
}

/** Puts the demo data back to how it started. */
export async function reset() {
  storage.remove(KEY)
  cache = null
  save(await seed())
}

export function nextId(db: Db, prefix: string) {
  db.seq += 1
  return `${prefix}-${db.seq}`
}

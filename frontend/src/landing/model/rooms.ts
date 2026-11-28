/** Room layout of the campus model, in model units. Kept free of Three.js so the still page can use it. */
export type RoomId = 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'c6' | 'c7' | 'c8' | 'hall' | 'open' | 'mentor' | 'hod'

export type RoomSpec = { id: RoomId; x: number; z: number; w: number; d: number; h: number }

const classroom = (id: RoomId, x: number, z: number): RoomSpec => ({ id, x, z, w: 2.9, d: 2.7, h: 0.95 })

export const ROOMS: RoomSpec[] = [
  classroom('c1', -9.4, -4.6), classroom('c2', -6.2, -4.6), classroom('c3', -3.0, -4.6), classroom('c4', 0.2, -4.6),
  classroom('c5', -9.4, 0.7), classroom('c6', -6.2, 0.7), classroom('c7', -3.0, 0.7), classroom('c8', 0.2, 0.7),
  { id: 'hall', x: 7.0, z: -3.3, w: 7.2, d: 6.2, h: 1.7 },
  { id: 'open', x: 7.0, z: 3.9, w: 7.2, d: 4.8, h: 1.0 },
  { id: 'mentor', x: -7.8, z: 5.2, w: 2.6, d: 2.2, h: 0.95 },
  { id: 'hod', x: -1.6, z: 5.2, w: 2.6, d: 2.2, h: 0.95 },
]

/** Narrow portrait screens use a closer camera. */
export const isPortrait = (width: number, height: number) => width / height < 0.8

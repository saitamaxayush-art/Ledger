/** Demo letter used on the landing page. */
export const LETTER_TEXT = {
  notice: 'Demo, not an official document',
  subject: 'Permission to use Demo Hall A',
  body: 'Demo Club requests Demo Hall A for Demo Workshop on 4 December 2026, from 10:00 to 13:00, with 1 projector, 2 microphones and 40 chairs.',
  signedBy: 'Signature of Demo Mentor',
}

/** A sample signature, in a 240 by 70 box. */
export const SAMPLE_SIGNATURE =
  'M8 48C22 20 38 8 42 18s-18 44-8 44 22-34 32-32-8 28 4 28 18-20 26-18-6 18 4 18 14-12 20-14 2 14 14 10 20-30 30-34-6 38 2 40 22-22 34-22 2 14 12 14 14-6 20-12'

/** Points along the walk where each stop is reached, as a fraction of the section. */
export const WALK = {
  autoSign: 0.1,
  handoff: [0.15, 0.2] as const,
  toMentor: [0.2, 0.38] as const,
  toHod: [0.45, 0.6] as const,
  toHall: [0.66, 0.84] as const,
  land: [0.84, 0.9] as const,
  booked: [0.88, 0.93] as const,
}

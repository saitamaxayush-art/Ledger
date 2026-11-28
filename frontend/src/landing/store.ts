/**
 * Values shared between the scroll code, the page and the 3D scene.
 * They change every frame, so they live in a plain object instead of React state.
 */
import type { RoomId } from './model/campus'

export const store = {
  /** Transition into each chapter, 0 to 1. */
  toDay: 0,
  toFeatures: 0,
  toWalk: 0,
  toNight: 0,
  /** Progress through pinned chapters, 0 to 1. */
  day: 0,
  features: 0,
  walk: 0,
  /** Scroll speed in pixels per second, smoothed. */
  velocity: 0,

  hour: 11,
  hourChangedAt: 0,

  /** Pointer position in normalised device coordinates. */
  pointer: { x: 0, y: 0, moved: false },

  /** Elements the scene positions every frame. */
  tooltip: null as HTMLElement | null,
  labels: [] as (HTMLElement | null)[],
  letterCard: null as HTMLElement | null,

  /** The signed letter, drawn into the 3D sheet. Bump `version` when it changes. */
  signature: null as HTMLCanvasElement | null,
  signatureVersion: 0,

  /** Called by the scene when the room under the pointer changes. */
  onHoverRoom: (_id: RoomId | null) => {},
  /** Called by the scene when the pointer moves onto a new object. x is its position across the campus. */
  onHoverPart: (_x: number, _kind: 'room' | 'prop', _id: RoomId | null) => {},
  /** Called by the scene when the ring cursor should grow over a room. */
  overModel: false,
}

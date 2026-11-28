/** Camera views for each frame, and shared pieces of the walk and night scenes. */
import * as THREE from 'three'

export type ShotName = 'surface' | 'day' | 'relief' | 'walk' | 'night'

export type View = {
  elevation: number
  azimuth: number
  /** How many world units fit across the frame width. */
  span: number
  target: [number, number]
  /** Where the target sits in the frame, from 0 to 1. */
  at: [number, number]
}

/** [wide screens, narrow portrait screens] */
export const VIEWS: Record<ShotName, [View, View]> = {
  surface: [
    { elevation: 76, azimuth: -7, span: 29, target: [4.5, -2], at: [0.745, 0.32] },
    { elevation: 74, azimuth: -7, span: 14.5, target: [5.2, -1.2], at: [0.55, 0.3] },
  ],
  day: [
    { elevation: 47, azimuth: -20, span: 32, target: [0, 0.4], at: [0.5, 0.455] },
    { elevation: 56, azimuth: -76, span: 15, target: [-0.4, 0.4], at: [0.5, 0.455] },
  ],
  relief: [
    { elevation: 84, azimuth: -90, span: 23, target: [0, 0], at: [0.5, 0.5] },
    { elevation: 84, azimuth: -90, span: 12, target: [0, 0], at: [0.5, 0.5] },
  ],
  walk: [
    { elevation: 52, azimuth: -12, span: 31.5, target: [0, 2], at: [0.5, 0.695] },
    { elevation: 62, azimuth: -4, span: 21.5, target: [-0.4, 2], at: [0.5, 0.72] },
  ],
  night: [
    { elevation: 27, azimuth: -27, span: 32.5, target: [0, 0], at: [0.5, 0.628] },
    { elevation: 34, azimuth: -48, span: 19, target: [0, 0], at: [0.5, 0.7] },
  ],
}

import { isPortrait } from './rooms'
export { isPortrait }

export function viewFor(shot: ShotName, width: number, height: number): View {
  if (!isPortrait(width, height)) return VIEWS[shot][0]
  // Portrait views are tuned for phones. Wider portrait screens, like tablets, see a little more.
  const v = VIEWS[shot][1]
  return { ...v, span: v.span * Math.min(1.5, Math.max(1, width / height / 0.46)) }
}

const lerp = THREE.MathUtils.lerp

export function mixView(a: View, b: View, t: number): View {
  if (t <= 0) return a
  if (t >= 1) return b
  return {
    elevation: lerp(a.elevation, b.elevation, t),
    azimuth: lerp(a.azimuth, b.azimuth, t),
    span: lerp(a.span, b.span, t),
    target: [lerp(a.target[0], b.target[0], t), lerp(a.target[1], b.target[1], t)],
    at: [lerp(a.at[0], b.at[0], t), lerp(a.at[1], b.at[1], t)],
  }
}

/** Points the camera for a view. Works for both the stills and the live page. */
export function placeCamera(camera: THREE.PerspectiveCamera, v: View, width: number, height: number) {
  camera.aspect = width / height
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  const distance = v.span / (2 * half * camera.aspect)
  const el = THREE.MathUtils.degToRad(v.elevation)
  const az = THREE.MathUtils.degToRad(v.azimuth)
  const target = new THREE.Vector3(v.target[0], 0, v.target[1])
  camera.position.set(
    target.x + distance * Math.cos(el) * Math.sin(az),
    distance * Math.sin(el),
    target.z + distance * Math.cos(el) * Math.cos(az),
  )
  camera.near = distance * 0.2
  camera.far = distance * 3
  camera.lookAt(target)
  const shift: [number, number] = [(0.5 - v.at[0]) * width, (0.5 - v.at[1]) * height]
  camera.userData.shift = shift
  camera.setViewOffset(width, height, shift[0], shift[1], width, height)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

/** The route a permission letter takes, on the ground. */
export const ROUTE = {
  mentorDoor: new THREE.Vector3(-7.8, 0.14, 6.75),
  hodDoor: new THREE.Vector3(-1.6, 0.14, 6.75),
  hallDoor: new THREE.Vector3(7, 0.14, 0.1),
  /** Mentor to HOD. Drawn dashed because this step is optional. */
  toHod: new THREE.CatmullRomCurve3(
    [[-7.8, 6.75], [-6.4, 7.35], [-4.6, 7.45], [-2.8, 7.2], [-1.6, 6.75]].map(([x, z]) => new THREE.Vector3(x, 0.14, z)),
    false,
    'catmullrom',
    0.2,
  ),
  /** HOD to the hall. */
  toHall: new THREE.CatmullRomCurve3(
    [[-1.6, 6.75], [0.2, 7.2], [1.9, 6.4], [2.55, 4.6], [2.6, 1.4], [3.2, 0.35], [5.2, 0.25], [7, 0.1]].map(
      ([x, z]) => new THREE.Vector3(x, 0.14, z),
    ),
    false,
    'catmullrom',
    0.2,
  ),
}

/** Ink line meshes. Each can be revealed bit by bit with setInkProgress. */
export type Ink = {
  group: THREE.Group
  dashes: THREE.Mesh[]
  solid: THREE.Mesh<THREE.TubeGeometry>
  dots: THREE.Mesh[]
}

const SOLID_SEGMENTS = 240
const RADIAL = 10

export function buildInk(color = '#1F3F8F'): Ink {
  const mat = new THREE.MeshBasicMaterial({ color })
  const group = new THREE.Group()
  const dashes: THREE.Mesh[] = []
  const pieces = 26
  for (let i = 0; i < pieces; i++) {
    const from = i / pieces
    const to = from + 0.58 / pieces
    const sub = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, k) => ROUTE.toHod.getPointAt(from + ((to - from) * k) / 11)))
    const dash = new THREE.Mesh(new THREE.TubeGeometry(sub, 16, 0.07, RADIAL), mat)
    dash.userData.from = from
    group.add(dash)
    dashes.push(dash)
  }
  const solid = new THREE.Mesh(new THREE.TubeGeometry(ROUTE.toHall, SOLID_SEGMENTS, 0.07, RADIAL), mat)
  group.add(solid)
  const dots = [ROUTE.mentorDoor, ROUTE.hodDoor, ROUTE.hallDoor].map((p) => {
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.07, 32), mat)
    dot.position.copy(p)
    group.add(dot)
    return dot
  })
  return { group, dashes, solid, dots }
}

/** 0 to 1 for each piece: the dot at the mentor, the dashed leg, the dot at the HOD, the solid leg, the dot at the hall. */
export function setInkProgress(ink: Ink, mentorDot: number, hodLeg: number, hodDot: number, hallLeg: number, hallDot: number) {
  ink.dots[0].visible = mentorDot > 0
  ink.dots[0].scale.setScalar(Math.max(mentorDot, 0.001))
  ink.dashes.forEach((d) => (d.visible = hodLeg > (d.userData.from as number)))
  ink.dots[1].visible = hodDot > 0
  ink.dots[1].scale.setScalar(Math.max(hodDot, 0.001))
  const count = Math.round(THREE.MathUtils.clamp(hallLeg, 0, 1) * SOLID_SEGMENTS) * RADIAL * 6
  ink.solid.geometry.setDrawRange(0, count)
  ink.solid.visible = count > 0
  ink.dots[2].visible = hallDot > 0
  ink.dots[2].scale.setScalar(Math.max(hallDot, 0.001))
}

/** Which windows light up at night, in the order they switch on. */
export const LIT_WINDOWS = ['hall:2', 'c5:0', 'c2:0', 'hall:8', 'mentor:0', 'c7:1', 'hall:1', 'c5:1', 'c8:1', 'hall:3', 'c1:2', 'hall:7']
export const LIT_COLOR = '#F4D8A2'
export const UNLIT_COLOR = '#1C1F22'

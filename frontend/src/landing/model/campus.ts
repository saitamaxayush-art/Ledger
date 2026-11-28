/**
 * The campus model, built only from simple procedural shapes.
 * Walls stay plaster. A few kinds of objects carry a muted colour that fades in
 * as they rise out of the surface. Both the still renderer and the live page use
 * the same functions below to pose the model.
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { ROOMS, type RoomId, type RoomSpec } from './rooms'

export { ROOMS, type RoomId }


export const PLASTER = '#D9DAD8'

/** Muted colours. None is close to the status green or red. */
export const TINTS = {
  crown: '#97AE8C',
  trunk: '#A4927A',
  hallSeat: '#8A9EBD',
  openSeat: '#CDAE6E',
  desk: '#C9B493',
  board: '#6C7A7D',
  device: '#585E62',
  ink: '#1F3F8F',
} as const
type TintName = keyof typeof TINTS

export const FREE_COLOR = '#1E7F5C'
export const BOOKED_COLOR = '#A8372E'

/** How high a free room is lifted on its plinth. */
const LIFT = 0.55

/** Anything that can rise, grow and take colour. */
export type Part = {
  index: number
  group: THREE.Group
  x: number
  z: number
  w: number
  d: number
  /** Top of the object in model units, used to place labels and tooltips. */
  top: number
  roomId?: RoomId
  tinted: { material: THREE.MeshLambertMaterial; tint: THREE.Color }[]
  /** Current animated values, kept here so the live page can smooth them. */
  rise: number
  grow: number
  colour: number
}

export type Room = {
  spec: RoomSpec
  part: Part
  windows: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[]
  plinth: THREE.Mesh
  glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  rim: THREE.Group
  edge: THREE.Group
  free: number
  booked: number
}

export type Campus = {
  root: THREE.Group
  rooms: Map<RoomId, Room>
  parts: Part[]
  plaster: THREE.MeshLambertMaterial
}

const plasterColor = new THREE.Color(PLASTER)

/** Soft coloured wash on the ground, drawn once and shared. */
let glowTexture: THREE.CanvasTexture | undefined
function getGlowTexture() {
  if (glowTexture) return glowTexture
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.shadowColor = FREE_COLOR
  ctx.shadowBlur = 34
  ctx.shadowOffsetX = size * 2
  ctx.fillStyle = FREE_COLOR
  for (let i = 0; i < 2; i++) ctx.fillRect(46 - size * 2, 46, size - 92, size - 92)
  glowTexture = new THREE.CanvasTexture(canvas)
  glowTexture.colorSpace = THREE.SRGBColorSpace
  return glowTexture
}

/** A thin frame around a footprint, with its own fading material. */
function outline(w: number, d: number, color: string, t: number) {
  const g = new THREE.Group()
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })
  for (const [bw, bd, x, z] of [[w + t, t, 0, -d / 2], [w + t, t, 0, d / 2], [t, d, -w / 2, 0], [t, d, w / 2, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.045, bd), mat)
    m.position.set(x, 0, z)
    g.add(m)
  }
  g.visible = false
  g.userData.material = mat
  return g
}

export function buildCampus(): Campus {
  const plaster = new THREE.MeshLambertMaterial({ color: PLASTER })
  const root = new THREE.Group()
  const rooms: Campus['rooms'] = new Map()
  const parts: Part[] = []

  // While one part is being built, tinted materials are created for it alone,
  // so its colour can fade in without affecting other parts.
  let current: Part['tinted'] = []
  const tintCache = new Map<TintName, THREE.MeshLambertMaterial>()
  const tint = (name: TintName) => {
    let m = tintCache.get(name)
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color: PLASTER })
      tintCache.set(name, m)
      current.push({ material: m, tint: new THREE.Color(TINTS[name]) })
    }
    return m
  }

  const geoCache = new Map<string, THREE.BufferGeometry>()
  const rounded = (w: number, h: number, d: number, r = 0.04) => {
    const key = `${w}|${h}|${d}|${r}`
    let g = geoCache.get(key)
    if (!g) {
      g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
      geoCache.set(key, g)
    }
    return g
  }
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, x: number, y: number, z: number, mat: THREE.Material = plaster) => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const box = (p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, mat?: THREE.Material, r?: number) =>
    add(p, rounded(w, h, d, r), x, y, z, mat)

  const instanced = (parent: THREE.Object3D, geo: THREE.BufferGeometry, places: THREE.Matrix4[], mat: THREE.Material = plaster) => {
    const mesh = new THREE.InstancedMesh(geo, mat, places.length)
    places.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.castShadow = mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    parent.add(mesh)
  }
  const at = (x: number, y: number, z: number, rotY = 0) => new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z)

  type Spot = { x: number; y: number; z: number; rot: number }
  const chairs = (parent: THREE.Object3D, spots: Spot[], mat: THREE.Material) => {
    instanced(parent, rounded(0.28, 0.2, 0.26, 0.04), spots.map((s) => at(s.x, s.y + 0.1, s.z, s.rot)), mat)
    instanced(
      parent,
      rounded(0.28, 0.34, 0.07, 0.03),
      spots.map((s) => at(s.x + Math.sin(s.rot) * 0.13, s.y + 0.29, s.z + Math.cos(s.rot) * 0.13, s.rot)),
      mat,
    )
  }

  const microphone = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const m = tint('device')
    add(parent, new THREE.CylinderGeometry(0.2, 0.22, 0.06, 32), x, y + 0.03, z, m)
    add(parent, new THREE.CylinderGeometry(0.035, 0.035, 0.85, 16), x, y + 0.48, z, m)
    const head = add(parent, new THREE.CapsuleGeometry(0.11, 0.16, 8, 24), x, y + 0.98, z + 0.05, m)
    head.rotation.x = 0.5
  }

  const projector = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    box(parent, 0.36, 0.4, 0.36, x, y + 0.2, z)
    box(parent, 0.7, 0.24, 0.52, x, y + 0.53, z, tint('device'), 0.08)
    const lens = add(parent, new THREE.CylinderGeometry(0.1, 0.1, 0.16, 24), x - 0.14, y + 0.53, z - 0.3, tint('board'))
    lens.rotation.x = Math.PI / 2
  }

  /** Low walls around a floor, with a doorway in the front wall. */
  const shell = (g: THREE.Group, w: number, d: number, h: number) => {
    const t = 0.14
    box(g, w, 0.14, d, 0, 0.07, 0)
    box(g, w, h, t, 0, h / 2, -d / 2 + t / 2)
    box(g, t, h * 0.82, d, -w / 2 + t / 2, (h * 0.82) / 2, 0)
    box(g, t, h * 0.82, d, w / 2 - t / 2, (h * 0.82) / 2, 0)
    const door = 0.8
    const side = (w - door) / 2
    box(g, side, h * 0.5, t, -w / 2 + side / 2, h * 0.25, d / 2 - t / 2)
    box(g, side, h * 0.5, t, w / 2 - side / 2, h * 0.25, d / 2 - t / 2)
  }

  const startPart = (x: number, z: number, w: number, d: number, top: number, roomId?: RoomId) => {
    current = []
    tintCache.clear()
    const group = new THREE.Group()
    group.position.set(x, 0, z)
    const part: Part = { index: parts.length, group, x, z, w, d, top, roomId, tinted: current, rise: 1, grow: 0, colour: 1 }
    parts.push(part)
    root.add(group)
    return part
  }
  const finishPart = (part: Part) => {
    part.group.traverse((o) => (o.userData.part = part.index))
  }

  for (const spec of ROOMS) {
    const { w, d, h, id } = spec
    const part = startPart(spec.x, spec.z, w, d, id === 'open' ? 1.4 : h, id)
    const g = part.group
    const windows: Room['windows'] = []

    if (id === 'hall') {
      shell(g, w, d, h)
      box(g, w - 0.5, 0.34, 1.5, 0, 0.17, -d / 2 + 0.95) // stage
      box(g, 3.2, 1.05, 0.1, 0, 0.95, -d / 2 + 0.34, tint('board')) // screen
      microphone(g, -1.5, 0.34, -d / 2 + 1.15)
      const focus = -d / 2 + 0.7
      const spots: Spot[] = []
      for (let row = 0; row < 6; row++) {
        const radius = 1.85 + row * 0.62
        const y = 0.14 + row * 0.085
        const count = 9 + row * 2
        for (let i = 0; i < count; i++) {
          const a = -0.92 + (1.84 * i) / (count - 1)
          const x = Math.sin(a) * radius
          const z = focus + Math.cos(a) * radius
          if (Math.abs(x) > w / 2 - 0.4 || z > d / 2 - 0.4 || Math.abs(a) < 0.07) continue
          spots.push({ x, y, z, rot: a })
        }
      }
      chairs(g, spots, tint('hallSeat'))
    } else if (id === 'open') {
      box(g, w, 0.1, d, 0, 0.05, 0) // paved court
      box(g, 2.8, 0.24, 0.9, 0, 0.17, -d / 2 + 0.65) // low platform
      box(g, 2.1, 1.1, 0.09, 0.2, 0.85, -d / 2 + 0.25, tint('board')) // projection screen
      microphone(g, -1.0, 0.29, -d / 2 + 0.75)
      projector(g, 0.15, 0.1, 1.85)
      const spots: Spot[] = []
      for (let row = 0; row < 4; row++)
        for (let i = 0; i < 10; i++) spots.push({ x: -2.7 + i * 0.54 + (i > 4 ? 0.54 : 0), y: 0.1, z: -0.55 + row * 0.6, rot: 0 })
      chairs(g, spots, tint('openSeat'))
    } else {
      shell(g, w, d, h)
      box(g, w * 0.62, h * 0.46, 0.07, 0, h * 0.58, -d / 2 + 0.2, tint('board')) // board
      box(g, 0.75, 0.3, 0.34, -w * 0.2, 0.29, -d / 2 + 0.62, tint('desk')) // teacher's desk
      const small = id === 'mentor' || id === 'hod'
      const cols = small ? 2 : 3
      const rowsN = small ? 1 : 3
      const desks: THREE.Matrix4[] = []
      const spots: Spot[] = []
      for (let r = 0; r < rowsN; r++)
        for (let c = 0; c < cols; c++) {
          const x = (c - (cols - 1) / 2) * (w / (cols + 0.5))
          const z = -d / 2 + 1.12 + r * 0.55
          desks.push(at(x, 0.35, z))
          spots.push({ x, y: 0.14, z: z + 0.27, rot: 0 })
        }
      instanced(g, rounded(0.56, 0.09, 0.24, 0.03), desks, tint('desk'))
      instanced(g, rounded(0.46, 0.2, 0.07, 0.02), desks.map((m) => m.clone().multiply(at(0, -0.13, 0))))
      chairs(g, spots, plaster)
    }

    // Window openings. Hidden by day, lit or dark at night.
    if (id !== 'open') {
      const geo = new THREE.PlaneGeometry(0.3, h * 0.24)
      const place = (x: number, y: number, z: number, rotY: number) => {
        const win = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#17191B' }))
        win.position.set(x, y, z)
        win.rotation.y = rotY
        win.visible = false
        g.add(win)
        windows.push(win)
      }
      for (const wx of id === 'hall' ? [-2.8, -2.1, -1.4, 1.4, 2.1, 2.8] : [-w * 0.32, w * 0.32]) place(wx, h * 0.27, d / 2 + 0.006, 0)
      for (const wz of id === 'hall' ? [-1.8, -0.6, 0.6, 1.8] : [-0.5, 0.5]) place(-w / 2 - 0.006, h * 0.45, wz, -Math.PI / 2)
    }

    finishPart(part)

    // Status pieces: a plinth and green light for free, a red edge for booked.
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 1, d - 0.3), plaster)
    plinth.position.set(spec.x, 0, spec.z)
    plinth.castShadow = plinth.receiveShadow = true
    plinth.visible = false
    plinth.userData.part = part.index
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.56, d * 1.56),
      new THREE.MeshBasicMaterial({ map: getGlowTexture(), transparent: true, opacity: 0, depthWrite: false }),
    )
    glow.rotation.x = -Math.PI / 2
    glow.position.set(spec.x, 0.012, spec.z)
    glow.visible = false
    const rim = outline(w, d, FREE_COLOR, 0.06)
    rim.position.set(spec.x, 0.05, spec.z)
    const edge = outline(w, d, BOOKED_COLOR, 0.078)
    edge.position.y = (id === 'open' ? 0.12 : h) + 0.03
    g.add(edge)
    root.add(plinth, glow, rim)

    rooms.set(id, { spec, part, windows, plinth, glow, rim, edge, free: 0, booked: 0 })
  }

  const prop = (x: number, z: number, size: number, top: number, build: (g: THREE.Group) => void) => {
    const part = startPart(x, z, size, size, top)
    build(part.group)
    finishPart(part)
  }

  // Walkways in front of the classroom blocks.
  for (const [x, z, w, d] of [[-4.6, -2.75, 12.9, 0.5], [-4.6, 2.55, 12.9, 0.5], [2.55, 0.4, 0.55, 10.4]]) {
    const part = startPart(x, z, w, d, 0.1)
    box(part.group, w, 0.09, d, 0, 0.045, 0)
    finishPart(part)
  }

  // Broad steps between the two blocks.
  prop(-4.6, -1.35, 1.6, 0.7, (g) => {
    for (let i = 0; i < 6; i++) box(g, 4.4 - i * 0.12, 0.11 * (6 - i), 0.27, 0, (0.11 * (6 - i)) / 2, i * 0.27 - 0.45)
  })

  // Trees: a round or tapered crown on a thin trunk.
  const crown = new THREE.IcosahedronGeometry(0.46, 4)
  const cone = new THREE.ConeGeometry(0.4, 1.05, 32)
  const trunk = new THREE.CylinderGeometry(0.06, 0.08, 0.55, 12)
  const trees: [number, number, number, boolean?][] = [
    [-9.9, -1.4, 1], [-8.8, -0.9, 0.7], [-1.2, -1.4, 0.9], [0.1, -1.0, 0.65], [1.4, -1.6, 1.05],
    [-11.8, -3.2, 0.9, true], [-11.7, -1.8, 1.1, true], [-11.9, -0.3, 0.85, true], [-11.6, 3.4, 1],
    [-10.4, 6.6, 0.8], [-5.2, 6.4, 0.7], [-4.2, 5.7, 0.95], [1.1, 6.7, 0.8], [11.6, -5.6, 1, true],
    [11.8, -4.0, 0.85, true], [11.5, 1.1, 0.9], [11.7, 5.9, 1.05], [-8, -7.1, 0.75], [-4.6, -7.3, 0.9], [-1.4, -7.0, 0.7],
  ]
  for (const [x, z, s, pointed] of trees)
    prop(x, z, 1.1 * s, 1.4 * s, (g) => {
      add(g, trunk, 0, 0.27 * s, 0, tint('trunk')).scale.setScalar(s)
      add(g, pointed ? cone : crown, 0, (pointed ? 0.97 : 0.82) * s, 0, tint('crown')).scale.setScalar(s)
    })

  // One signature stroke pressed into the plaster. Plain plaster, so the ink route stays the only blue line.
  prop(2.2, 7.6, 1.6, 0.2, (g) => {
    const pts = [
      [-3.1, 0.35], [-2.5, -0.55], [-2.15, -0.35], [-2.45, 0.5], [-1.7, -0.05], [-1.25, 0.1], [-1.05, -0.3],
      [-0.6, 0.15], [-0.2, -0.2], [0.15, 0.2], [0.75, -0.6], [0.55, 0.3], [1.35, -0.1], [2.1, 0.05], [3.2, -0.35],
    ].map(([x, z]) => new THREE.Vector3(x, 0.09, z))
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    add(g, new THREE.TubeGeometry(curve, 400, 0.085, 16), 0, 0, 0)
  })

  return { root, rooms, parts, plaster }
}

/**
 * Poses one part.
 * rise: 0 is pressed flat into the plaster, 1 is the full model.
 * grow: 0 is normal, 1 is the hovered size, lifted and tilted toward the cursor.
 * colour: 0 is plain plaster, 1 is the full tint.
 */
export function posePart(part: Part, rise: number, grow: number, colour: number, tiltX = 0, tiltZ = 0, lift = 0) {
  part.rise = rise
  part.grow = grow
  part.colour = colour
  const g = 1 + 0.14 * grow
  part.group.scale.set(g, (0.045 + 0.955 * THREE.MathUtils.clamp(rise, 0, 1)) * g, g)
  part.group.position.y = lift + 0.32 * grow
  part.group.rotation.set(tiltX * grow, 0, tiltZ * grow)
  for (const { material, tint } of part.tinted) material.color.lerpColors(plasterColor, tint, THREE.MathUtils.clamp(colour, 0, 1))
}

/** Free lifts the room onto a plinth with green light. Booked sinks it and adds a red edge. */
export function setStatus(room: Room, free: number, booked: number) {
  room.free = free
  room.booked = booked
  const lift = LIFT * free
  room.plinth.visible = free > 0.004
  room.plinth.scale.y = Math.max(lift, 0.001)
  room.plinth.position.y = lift / 2
  room.glow.visible = free > 0.004
  room.glow.material.opacity = 0.78 * free
  room.rim.visible = free > 0.004
  ;(room.rim.userData.material as THREE.MeshBasicMaterial).opacity = free
  room.edge.visible = booked > 0.004
  ;(room.edge.userData.material as THREE.MeshBasicMaterial).opacity = booked
}

/** Poses a room, taking its status into account. */
export function poseRoom(room: Room, rise: number, grow: number, colour: number, tiltX = 0, tiltZ = 0) {
  posePart(room.part, rise * (1 - 0.66 * room.booked), grow, colour, tiltX, tiltZ, LIFT * room.free)
}

/** World position of the top centre of a part, for labels. */
export function partTop(part: Part, target = new THREE.Vector3()) {
  return target.set(part.x, part.group.position.y + part.top * part.group.scale.y, part.z)
}

/** Builds the scene for each still image. The live page poses the same model over time. */
import * as THREE from 'three'
import { buildCampus, posePart, poseRoom, setStatus, type Campus, type RoomId } from './campus'
import { buildInk, LIT_COLOR, LIT_WINDOWS, placeCamera, setInkProgress, UNLIT_COLOR, viewFor, type ShotName } from './poses'
import { DEMO_DAY, STILL_HOUR, statusAt } from '../demoDay'

export type { ShotName }
export const COLORS = { plaster: '#D9DAD8', night: '#101214' }

export type Shot = {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  anchors: Record<string, THREE.Vector3>
  night: boolean
}

function poseAll(campus: Campus, rise: (i: number, x: number, z: number) => number, colour: (r: number) => number) {
  for (const part of campus.parts) {
    const r = rise(part.index, part.x, part.z)
    const room = part.roomId ? campus.rooms.get(part.roomId) : undefined
    if (room) poseRoom(room, r, 0, colour(r))
    else posePart(part, r, 0, colour(r))
  }
}

export function createShot(name: ShotName, width: number, height: number): Shot {
  const night = name === 'night'
  const campus = buildCampus()
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(night ? COLORS.night : COLORS.plaster)

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: night ? '#4A4D50' : COLORS.plaster }))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground, campus.root)

  const anchors: Shot['anchors'] = {}

  if (name === 'surface') {
    // The cursor sits over the hall. Forms rise near it, take colour, and the hall itself grows.
    const cursor = new THREE.Vector2(5.2, -2.2)
    poseAll(
      campus,
      (_, x, z) => 1 - THREE.MathUtils.smoothstep(cursor.distanceTo(new THREE.Vector2(x, z)), 2.5, 10.5),
      (r) => r * r,
    )
    poseRoom(campus.rooms.get('hall')!, 1, 0.5, 1, 0.03, -0.04)
    anchors.cursor = new THREE.Vector3(5.7, 0.9, -1.5)
  } else if (name === 'relief') {
    // Low relief, long enough to sit behind all four feature planes.
    const v = viewFor('relief', width, height)
    const copies = Math.ceil(((height / width) * v.span) / 24) + 1
    const all = [campus]
    for (let i = 1; i <= copies; i++) {
      const next = buildCampus()
      next.root.position.x = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 23
      next.root.rotation.y = i % 2 ? Math.PI : 0
      scene.add(next.root)
      all.push(next)
    }
    all.forEach((c) => poseAll(c, (i) => 0.02 + 0.06 * Math.abs(Math.sin(i * 1.7)), () => 0.35))
  } else {
    poseAll(campus, () => 1, () => 1)
  }

  if (name === 'day') {
    for (const id of Object.keys(DEMO_DAY) as RoomId[]) {
      const room = campus.rooms.get(id)!
      const free = statusAt(id, STILL_HOUR).free
      setStatus(room, free ? 1 : 0, free ? 0 : 1)
      poseRoom(room, 1, 0, 1)
    }
    anchors.hover = new THREE.Vector3(-3.0, 1.5, -4.6)
  }

  if (name === 'walk') {
    const ink = buildInk()
    setInkProgress(ink, 1, 1, 1, 1, 1)
    campus.root.add(ink.group)
    const hall = campus.rooms.get('hall')!
    setStatus(hall, 0, 1)
    poseRoom(hall, 1, 0, 1)
    anchors.door = new THREE.Vector3(-7.8, 0.14, 6.75)
    anchors.mentor = new THREE.Vector3(-7.8, 1.1, 5.2)
    anchors.hod = new THREE.Vector3(-1.6, 1.1, 5.2)
    anchors.hall = new THREE.Vector3(7.0, 0.9, -3.3)
  }

  if (night) {
    const on = new Set(LIT_WINDOWS)
    campus.rooms.forEach(({ windows, spec, part }, id) => {
      windows.forEach((w, i) => {
        w.visible = true
        w.material.color.set(on.has(`${id}:${i}`) ? LIT_COLOR : UNLIT_COLOR)
      })
      if (windows.some((_, i) => on.has(`${id}:${i}`))) {
        const glow = new THREE.PointLight('#F2C47C', id === 'hall' ? 5 : 2.2, 5.5, 1.6)
        glow.position.set(0, 0.75, spec.d / 2 + 0.5)
        part.group.add(glow)
      }
    })
  }

  const camera = new THREE.PerspectiveCamera(20, width / height, 1, 600)
  placeCamera(camera, viewFor(name, width, height), width, height)
  return { scene, camera, anchors, night }
}

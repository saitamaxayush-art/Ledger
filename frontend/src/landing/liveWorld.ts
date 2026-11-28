/**
 * The live landing scene. One campus and one camera serve every chapter.
 * Everything is worked out from the scroll values in `store`, so scrolling
 * back always reverses the motion.
 *
 * Hover has two layers:
 * - reveal: every form near the pointer rises out of the plaster and takes its colour;
 * - grow: the single room or tree under the pointer scales up, lifts and tilts toward it.
 */
import * as THREE from 'three'
import { buildCampus, partTop, PLASTER, posePart, poseRoom, setStatus, type Part, type RoomId } from './model/campus'
import { buildInk, LIT_COLOR, LIT_WINDOWS, mixView, placeCamera, ROUTE, setInkProgress, UNLIT_COLOR, viewFor, type View } from './model/poses'
import { DEMO_DAY, statusAt } from './demoDay'
import { store } from './store'
import { drawLetter } from './letterTexture'
import { WALK } from './letter'

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils
const range = (v: number, [a, b]: readonly [number, number]) => clamp((v - a) / (b - a), 0, 1)
const ease = (t: number) => t * t * (3 - 2 * t)

const NIGHT = new THREE.Color('#101214')
const PLASTER_COLOR = new THREE.Color(PLASTER)
const NIGHT_GROUND = new THREE.Color('#3E4144')
const LIT = new THREE.Color(LIT_COLOR)
const UNLIT = new THREE.Color(UNLIT_COLOR)

/** A faint mottle so the ground reads as plaster. */
function grainTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  for (let i = 0; i < size * size; i++) {
    const v = 252 + (Math.random() - 0.5) * 5
    img.data.set([v, v, v, 255], i * 4)
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(90, 90)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createWorld(scene: THREE.Scene) {
  const added: THREE.Object3D[] = []
  const put = (...objects: THREE.Object3D[]) => {
    scene.add(...objects)
    added.push(...objects)
  }
  const campus = buildCampus()
  scene.background = new THREE.Color(PLASTER)

  const groundMat = new THREE.MeshLambertMaterial({ color: '#E0E1DF', map: grainTexture() })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  put(ground, campus.root)

  // Light from the upper left of the picture, with a soft fill from the sky.
  const ambient = new THREE.AmbientLight('#ffffff', 0.97)
  const hemi = new THREE.HemisphereLight('#ffffff', '#c4c6c3', 0.73)
  const key = new THREE.DirectionalLight('#ffffff', 1.9)
  key.position.set(-24, 30, -13)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -19, right: 19, top: 15, bottom: -15, near: 5, far: 90 })
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.03
  key.shadow.radius = 4
  put(ambient, hemi, key, key.target)

  // Warm light inside rooms whose windows light up at night.
  const lit = LIT_WINDOWS.map((k) => {
    const [id, i] = k.split(':')
    return { room: campus.rooms.get(id as RoomId)!, index: Number(i) }
  })
  const roomLights = new Map<RoomId, THREE.PointLight>()
  for (const { room } of lit) {
    if (roomLights.has(room.spec.id)) continue
    const light = new THREE.PointLight('#F2C47C', 0, 5.5, 1.6)
    light.position.set(0, 0.75, room.spec.d / 2 + 0.5)
    room.part.group.add(light)
    roomLights.set(room.spec.id, light)
  }

  const ink = buildInk()
  campus.root.add(ink.group)

  // The permission letter as a sheet of paper.
  const SEG_X = 20
  const SEG_Y = 14
  let sheetGeo = new THREE.PlaneGeometry(1, 0.66, SEG_X, SEG_Y)
  let basePositions = Float32Array.from(sheetGeo.attributes.position.array)
  const sheetMat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true })
  const sheet = new THREE.Mesh(sheetGeo, sheetMat)
  sheet.castShadow = true
  sheet.visible = false
  put(sheet)
  let sheetAspect = 1.5
  let builtVersion = -1

  async function rebuildLetter() {
    builtVersion = store.signatureVersion
    const rect = store.letterCard?.getBoundingClientRect()
    if (rect && rect.width > 0) sheetAspect = rect.width / rect.height
    await Promise.all([
      document.fonts.load('600 18px "Newsreader Variable"'),
      document.fonts.load('600 12px "Instrument Sans Variable"'),
    ]).catch(() => {})
    const canvas = drawLetter(sheetAspect, store.signature)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    sheetMat.map?.dispose()
    sheetMat.map = tex
    sheetMat.needsUpdate = true
    sheetGeo.dispose()
    sheetGeo = new THREE.PlaneGeometry(1, 1 / sheetAspect, SEG_X, SEG_Y)
    basePositions = Float32Array.from(sheetGeo.attributes.position.array)
    sheet.geometry = sheetGeo
  }

  const raycaster = new THREE.Raycaster()
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const fieldCentre = new THREE.Vector3(5.2, 0, -2.2)
  const pointerOnGround = new THREE.Vector3(5.2, 0, -2.2)
  const ndc = new THREE.Vector2()
  let hovered: Part | null = null
  let hoveredRoom: RoomId | null = null
  let lastSounded: Part | null = null

  const growable = (p: Part) => !!p.roomId || p.w <= 1.3

  // Each room shows the status of the hour it last caught up with, so changes travel across the campus as a wave.
  const shownHour = new Map<RoomId, number>()

  const tmp = new THREE.Vector3()
  const tmp2 = new THREE.Vector3()
  const qCam = new THREE.Quaternion()
  const qFlat = new THREE.Quaternion()
  const qTravel = new THREE.Quaternion()
  const startPos = new THREE.Vector3()
  let startScale = 2

  function project(p: THREE.Vector3, camera: THREE.Camera, width: number, height: number) {
    tmp2.copy(p).project(camera)
    return [((tmp2.x + 1) / 2) * width, ((1 - tmp2.y) / 2) * height, tmp2.z] as const
  }

  function placeEl(el: HTMLElement | null, p: THREE.Vector3, opacity: number, camera: THREE.Camera, width: number, height: number) {
    if (!el) return
    const [x, y] = project(p, camera, width, height)
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
    el.style.opacity = opacity.toFixed(3)
    el.style.visibility = opacity > 0.01 ? 'visible' : 'hidden'
  }

  function update(dt: number, camera: THREE.PerspectiveCamera, width: number, height: number, time: number) {
    const s = store

    // Camera: one continuous move through the chapters.
    let v: View = viewFor('surface', width, height)
    v = mixView(v, viewFor('day', width, height), ease(s.toDay))
    v = mixView(v, viewFor('relief', width, height), ease(s.toFeatures))
    v = { ...v, target: [v.target[0], v.target[1] + (s.features - 0.5) * 6 * s.toFeatures * (1 - s.toWalk)] }
    v = mixView(v, viewFor('walk', width, height), ease(s.toWalk))
    v = mixView(v, viewFor('night', width, height), ease(s.toNight))
    placeCamera(camera, v, width, height)

    // How raised and coloured the model is in each chapter.
    let base = lerp(0, 1, ease(s.toDay))
    base = lerp(base, 0.06, ease(s.toFeatures))
    base = lerp(base, 1, ease(s.toWalk))
    let colourBase = lerp(0, 1, ease(s.toDay))
    colourBase = lerp(colourBase, 0.3, ease(s.toFeatures))
    colourBase = lerp(colourBase, 1, ease(s.toWalk))

    // Pointer: where it meets the ground, and which part is under it.
    if (s.pointer.moved) {
      ndc.set(s.pointer.x, s.pointer.y)
      raycaster.setFromCamera(ndc, camera)
      if (raycaster.ray.intersectPlane(groundPlane, tmp)) pointerOnGround.copy(tmp)
      const hits = raycaster.intersectObject(campus.root, true)
      const hit = hits.find((h) => h.object.userData.part !== undefined)
      const part = hit ? campus.parts[hit.object.userData.part as number] : null
      hovered = part && growable(part) ? part : null
      if (hit) pointerOnGround.set(hit.point.x, 0, hit.point.z)
    }
    fieldCentre.x = damp(fieldCentre.x, pointerOnGround.x, 6, dt)
    fieldCentre.z = damp(fieldCentre.z, pointerOnGround.z, 6, dt)
    s.overModel = hovered !== null
    // A soft note each time the pointer moves onto a new object.
    if (hovered !== lastSounded) {
      lastSounded = hovered
      if (hovered) s.onHoverPart(hovered.x, hovered.roomId ? 'room' : 'prop', hovered.roomId ?? null)
    }

    // Room status for the day chapter, and the hall in the walk chapter.
    const dayStrength = ease(s.toDay) * (1 - ease(s.toFeatures))
    const walkStrength = ease(s.toWalk) * (1 - ease(s.toNight))
    const sinceChange = performance.now() / 1000 - s.hourChangedAt
    for (const id of Object.keys(DEMO_DAY) as RoomId[]) {
      const room = campus.rooms.get(id)!
      const delay = ((room.spec.x + 12) / 24) * 0.35
      if (sinceChange >= delay || !shownHour.has(id)) shownHour.set(id, s.hour)
      const st = statusAt(id, shownHour.get(id)!)
      let free = dayStrength * (st.free ? 1 : 0)
      let booked = dayStrength * (st.free ? 0 : 1)
      if (id === 'hall') {
        const b = ease(range(s.walk, WALK.booked))
        free += walkStrength * (1 - b)
        booked += walkStrength * b
      }
      setStatus(room, damp(room.free, clamp(free, 0, 1), 7, dt), damp(room.booked, clamp(booked, 0, 1), 7, dt))
    }

    // Reveal and grow.
    for (const part of campus.parts) {
      const dist = Math.hypot(part.x - fieldCentre.x, part.z - fieldCentre.z)
      const field = 1 - smoothstep(dist, 2.2, 8.5)
      const riseTarget = base + (1 - base) * field
      const rise = damp(part.rise, riseTarget, riseTarget > part.rise ? 5 : 1.8, dt)
      const colourTarget = Math.max(rise * rise, colourBase)
      const colour = damp(part.colour, colourTarget, 4, dt)
      const growTarget = part === hovered ? 1 : 0
      const grow = damp(part.grow, growTarget, growTarget > part.grow ? 9 : 4.5, dt)
      const tiltX = clamp((pointerOnGround.z - part.z) / part.d, -1, 1) * 0.07
      const tiltZ = -clamp((pointerOnGround.x - part.x) / part.w, -1, 1) * 0.07
      const room = part.roomId ? campus.rooms.get(part.roomId) : undefined
      if (room) poseRoom(room, rise, grow, colour, tiltX, tiltZ)
      else posePart(part, rise, grow, colour, tiltX, tiltZ)
    }

    // Tooltip for the room under the pointer, in the day chapter.
    const roomId = hovered?.roomId && hovered.roomId in DEMO_DAY && dayStrength > 0.6 ? hovered.roomId : null
    if (roomId !== hoveredRoom) {
      hoveredRoom = roomId
      s.onHoverRoom(roomId)
    }
    if (hovered && roomId) placeEl(s.tooltip, partTop(hovered, tmp), 1, camera, width, height)
    else if (s.tooltip) {
      s.tooltip.style.opacity = '0'
      s.tooltip.style.visibility = 'hidden'
    }

    // Night: light fades down, then windows come on one by one.
    const n = ease(s.toNight)
    ;(scene.background as THREE.Color).lerpColors(PLASTER_COLOR, NIGHT, n)
    groundMat.color.set('#E0E1DF').lerp(NIGHT_GROUND, n)
    ambient.intensity = lerp(0.97, 0.05, n)
    hemi.intensity = lerp(0.73, 0.12, n)
    hemi.color.set('#ffffff').lerp(new THREE.Color('#7F90B4'), n)
    key.intensity = lerp(1.9, 0.32, n)
    key.color.set('#ffffff').lerp(new THREE.Color('#9DB0D0'), n)
    const nightOn = s.toNight > 0.02
    campus.rooms.forEach((room) => room.windows.forEach((w) => {
      w.visible = nightOn
      w.material.color.copy(UNLIT)
    }))
    const roomGlow = new Map<RoomId, number>()
    lit.forEach(({ room, index }, i) => {
      const on = range(s.toNight, [0.55 + i * 0.035, 0.6 + i * 0.035])
      room.windows[index].material.color.lerpColors(UNLIT, LIT, on)
      roomGlow.set(room.spec.id, Math.max(roomGlow.get(room.spec.id) ?? 0, on))
    })
    roomLights.forEach((light, id) => (light.intensity = (roomGlow.get(id) ?? 0) * (id === 'hall' ? 5 : 2.2)))

    // The walk: ink line, the travelling letter and the stop labels.
    const w = s.walk
    ink.group.visible = s.toWalk > 0.01 && s.toNight < 0.6
    setInkProgress(
      ink,
      range(w, [WALK.toMentor[1] - 0.03, WALK.toMentor[1]]),
      range(w, WALK.toHod),
      range(w, [WALK.toHod[1] - 0.03, WALK.toHod[1]]),
      range(w, WALK.toHall),
      range(w, [WALK.land[0], WALK.land[0] + 0.03]),
    )

    if (builtVersion !== s.signatureVersion) void rebuildLetter()

    const handoff = range(w, WALK.handoff)
    // The HTML letter (with its buttons) fades out as the 3D sheet takes its place.
    const cardBlock = s.letterCard?.parentElement
    if (cardBlock) {
      const o = s.toWalk > 0.5 ? 1 - handoff : 1
      cardBlock.style.opacity = o.toFixed(3)
      cardBlock.style.visibility = o > 0.01 ? 'visible' : 'hidden'
    }

    if (w < WALK.handoff[1] && s.letterCard) {
      // Start where the HTML letter sits on screen, at a size that matches it.
      const rect = s.letterCard.getBoundingClientRect()
      if (rect.width > 0) {
        ndc.set(((rect.left + rect.width / 2) / width) * 2 - 1, -(((rect.top + rect.height / 2) / height) * 2 - 1))
        raycaster.setFromCamera(ndc, camera)
        const forward = camera.getWorldDirection(tmp2)
        const along = camera.position.distanceTo(new THREE.Vector3(v.target[0], 0, v.target[1])) * 0.45
        startPos.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, along)
        const depth = along * raycaster.ray.direction.dot(forward)
        const fullHeight = 2 * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
        startScale = (rect.width / height) * fullHeight
      }
    }

    sheet.visible = s.toWalk > 0.5 && w > WALK.handoff[0] && sheetMat.map !== null
    if (sheet.visible) {
      qCam.copy(camera.quaternion)
      const yaw = Math.atan2(camera.position.x - v.target[0], camera.position.z - v.target[1])
      qFlat.setFromEuler(new THREE.Euler(-Math.PI / 2, yaw, 0, 'YXZ'))
      qTravel.copy(qFlat).slerp(qCam, 0.3)

      const lift = 1.25
      const mentorStop = tmp.copy(ROUTE.mentorDoor).setY(lift).clone()
      let scale = 1.7
      let fold = 0
      if (w < WALK.toHod[0]) {
        const a = ease(range(w, WALK.toMentor))
        const control = new THREE.Vector3(lerp(startPos.x, mentorStop.x, 0.5), Math.max(startPos.y, mentorStop.y) + 1.5, lerp(startPos.z, mentorStop.z, 0.5))
        const p0 = startPos.clone().multiplyScalar((1 - a) ** 2)
        const p1 = control.multiplyScalar(2 * (1 - a) * a)
        sheet.position.copy(p0).add(p1).addScaledVector(mentorStop, a * a)
        sheet.quaternion.copy(qCam).slerp(qTravel, a)
        scale = lerp(startScale, 1.7, a)
        fold = Math.sin(Math.PI * a) * 0.7
      } else if (w < WALK.toHall[0]) {
        const b = ease(range(w, WALK.toHod))
        sheet.position.copy(ROUTE.toHod.getPointAt(b)).setY(lift)
        sheet.quaternion.copy(qTravel)
        fold = Math.sin(Math.PI * b) * 0.4
      } else if (w < WALK.land[0]) {
        const c = ease(range(w, WALK.toHall))
        sheet.position.copy(ROUTE.toHall.getPointAt(c)).setY(lift)
        sheet.quaternion.copy(qTravel)
        fold = Math.sin(Math.PI * c) * 0.4
      } else {
        const d = ease(range(w, WALK.land))
        const hallTop = partTop(campus.rooms.get('hall')!.part, new THREE.Vector3()).add(new THREE.Vector3(0, 0.06, 0))
        const from = ROUTE.hallDoor.clone().setY(lift)
        sheet.position.lerpVectors(from, hallTop, d)
        sheet.position.y += Math.sin(Math.PI * d) * 1.1
        sheet.quaternion.copy(qTravel).slerp(qFlat, d)
        scale = lerp(1.7, 2.6, d)
      }
      sheet.scale.setScalar(scale)
      sheetMat.opacity = handoff

      // Bend the paper: edges curl with the fold, plus a slight flutter in flight.
      const pos = sheetGeo.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = basePositions[i * 3]
        const y = basePositions[i * 3 + 1]
        const z = fold * 0.16 * (2 * x) ** 2 + fold * 0.025 * Math.sin(time * 5 + y * 9 + x * 4)
        pos.setZ(i, z)
      }
      pos.needsUpdate = true
      sheetGeo.computeVertexNormals()
    }

    const labelFade = clamp(1 - s.toNight * 2.5, 0, 1) * (s.toWalk > 0.5 ? 1 : 0)
    const rooms = campus.rooms
    placeEl(s.labels[0], partTop(rooms.get('mentor')!.part, tmp), range(w, [WALK.toMentor[1] - 0.03, WALK.toMentor[1]]) * labelFade, camera, width, height)
    placeEl(s.labels[1], partTop(rooms.get('hod')!.part, tmp), range(w, [WALK.toHod[1] - 0.03, WALK.toHod[1]]) * labelFade, camera, width, height)
    placeEl(s.labels[2], partTop(rooms.get('hall')!.part, tmp), range(w, WALK.booked) * labelFade, camera, width, height)
  }

  function dispose() {
    for (const object of added) {
      scene.remove(object)
      object.traverse((o) => {
        const mesh = o as THREE.Mesh
        mesh.geometry?.dispose()
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
        mats.forEach((m) => {
          ;(m as THREE.MeshBasicMaterial).map?.dispose()
          m.dispose()
        })
      })
    }
  }

  return { update, dispose }
}

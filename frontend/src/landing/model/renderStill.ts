/**
 * Renders one high quality still. Many passes are averaged, each with the lights
 * moved a little, which gives soft shadows and darkened corners.
 */
import * as THREE from 'three'
import type { Shot } from './scenes'

export async function renderStill(shot: Shot, width: number, height: number, ratio = 1.5, samples = 96) {
  const W = Math.round(width * ratio)
  const H = Math.round(height * ratio)
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(W, H, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const { scene, camera, night } = shot
  // On flat ground these add up to about PI, so the ground renders as the exact plaster colour.
  const ambient = new THREE.AmbientLight('#ffffff', night ? 0.03 : 0.53)
  const key = new THREE.DirectionalLight(night ? '#9DB0D0' : '#ffffff', night ? 0.32 : 2.55)
  const sky = new THREE.DirectionalLight(night ? '#7F90B4' : '#ffffff', night ? 0.16 : 1.9)
  for (const light of [key, sky]) {
    light.castShadow = true
    light.shadow.mapSize.set(4096, 4096)
    const c = light.shadow.camera
    const reach = 34
    c.left = c.bottom = -reach
    c.right = c.top = reach
    c.near = 1
    c.far = 160
    light.shadow.bias = -0.0004
    light.shadow.normalBias = 0.025
    light.shadow.radius = 2
    scene.add(light)
  }
  scene.add(ambient)

  // Light comes from the upper left of the picture.
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize()
  const back = new THREE.Vector3(right.z, 0, -right.x)
  const keyDir = right.clone().multiplyScalar(-0.78).addScaledVector(back, 0.46)
  keyDir.y = 0.68
  keyDir.normalize()

  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  const sum = new Float32Array(W * H * 4)
  const pixels = new Uint8Array(W * H * 4)
  const gl = renderer.getContext()
  const [sx, sy] = camera.userData.shift as [number, number]

  for (let i = 0; i < samples; i++) {
    const jitter = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.3)
    key.position.copy(keyDir).add(jitter).normalize().multiplyScalar(70)
    // Evenly spread directions over the sky.
    const y = 0.12 + 0.88 * ((i + 0.5) / samples)
    const angle = i * 2.39996
    const r = Math.sqrt(1 - y * y)
    sky.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r).multiplyScalar(70)
    camera.setViewOffset(width, height, sx + random() - 0.5, sy + random() - 0.5, width, height)
    renderer.render(scene, camera)
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    for (let p = 0; p < sum.length; p++) sum[p] += pixels[p]
    if (i % 8 === 7) await new Promise((done) => setTimeout(done))
  }
  camera.setViewOffset(width, height, sx, sy, width, height)
  camera.updateMatrixWorld()

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(W, H)

  // A faint mottle so the surface reads as plaster and not as flat grey.
  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const u = (x - xi) ** 2 * (3 - 2 * (x - xi))
    const v = (y - yi) ** 2 * (3 - 2 * (y - yi))
    const a = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * u
    const b = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * u
    return a + (b - a) * v - 0.5
  }

  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const from = ((H - 1 - y) * W + x) * 4
      const to = (y * W + x) * 4
      const grain = night ? 0 : noise(x / 46, y / 46) * 2.6 + noise(x / 9, y / 9) * 1.6 + (hash(x, y) - 0.5) * 1.8
      // At night, lift the darkest tone so the ground matches the night background colour.
      const lift = night ? [9, 7, 5] : [0, 0, 0]
      for (let c = 0; c < 3; c++) image.data[to + c] = sum[from + c] / samples + grain + lift[c]
      image.data[to + 3] = 255
    }
  ctx.putImageData(image, 0, 0)

  const anchors = Object.fromEntries(
    Object.entries(shot.anchors).map(([name, point]) => {
      const p = point.clone().project(camera)
      return [name, [+((p.x + 1) / 2).toFixed(4), +((1 - p.y) / 2).toFixed(4)]]
    }),
  )
  renderer.dispose()
  return { dataUrl: canvas.toDataURL('image/webp', 0.9), anchors }
}

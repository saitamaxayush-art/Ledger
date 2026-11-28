/** The 3D canvas behind the landing page. Loaded on demand, so other pages never download it. */
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { createWorld } from './liveWorld'

function World() {
  const scene = useThree((s) => s.scene)
  const world = useRef<ReturnType<typeof createWorld> | null>(null)
  // Built in an effect so it is created once and fully removed on unmount.
  useEffect(() => {
    const w = createWorld(scene)
    world.current = w
    return () => {
      w.dispose()
      world.current = null
    }
  }, [scene])
  useFrame((state, dt) => {
    world.current?.update(Math.min(dt, 0.1), state.camera as THREE.PerspectiveCamera, state.size.width, state.size.height, state.clock.elapsedTime)
  })
  return null
}

export default function LiveScene() {
  const [dpr, setDpr] = useState(1.5)
  const [frameloop, setFrameloop] = useState<'always' | 'never'>('always')

  // Stop drawing while the tab is hidden.
  useEffect(() => {
    const onChange = () => setFrameloop(document.hidden ? 'never' : 'always')
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  return (
    <Canvas
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}
      dpr={[1, dpr]}
      flat
      shadows="percentage"
      frameloop={frameloop}
      camera={{ fov: 20, near: 1, far: 400, position: [0, 40, 10] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.5)} />
      <World />
    </Canvas>
  )
}

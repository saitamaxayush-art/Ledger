/**
 * A pad for drawing a signature with a mouse, finger or pen.
 * "Sign for me" draws a sample signature, so the pad also works from the keyboard.
 * Nothing drawn here leaves the browser unless the page that uses it sends it.
 */
import { forwardRef, useImperativeHandle, useRef } from 'react'
import SignatureCanvas from 'react-signature-canvas'
import { SAMPLE_SIGNATURE } from '../landing/letter'

export type SignaturePadHandle = {
  clear: () => void
  /** Draws the sample signature. Resolves when it has finished drawing. */
  signForMe: (animate: boolean) => Promise<void>
  /** The signature cropped to its ink, or null when empty. */
  getImage: () => HTMLCanvasElement | null
}

type Props = { label: string; onSigned: () => void; className?: string }

const INK = '#1F3F8F'

/** Copies the canvas, cropped to the area that has ink on it. */
function trimToInk(source: HTMLCanvasElement) {
  const { width, height } = source
  const data = source.getContext('2d')!.getImageData(0, 0, width, height).data
  let top = height, left = width, right = -1, bottom = -1
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 0) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
  if (right < 0) return null
  const out = document.createElement('canvas')
  out.width = right - left + 1
  out.height = bottom - top + 1
  out.getContext('2d')!.drawImage(source, left, top, out.width, out.height, 0, 0, out.width, out.height)
  return out
}

export const SignaturePad = forwardRef<SignaturePadHandle, Props>(function SignaturePad({ label, onSigned, className = '' }, ref) {
  const pad = useRef<SignatureCanvas>(null)
  const drawn = useRef(false)

  useImperativeHandle(ref, () => ({
    clear() {
      pad.current?.clear()
      drawn.current = false
    },
    signForMe(animate) {
      const p = pad.current
      if (!p) return Promise.resolve()
      p.clear()
      const canvas = p.getCanvas()
      const ctx = canvas.getContext('2d')!
      const ratio = canvas.width / canvas.offsetWidth
      const scale = Math.min((canvas.width * 0.62) / 240, (canvas.height * 0.82) / 70)
      const path = new Path2D(SAMPLE_SIGNATURE)
      const length = 900
      const draw = (t: number) => {
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.translate(canvas.width * 0.08, canvas.height * 0.08)
        ctx.scale(scale, scale)
        ctx.strokeStyle = INK
        ctx.lineWidth = (2.4 * ratio) / scale
        ctx.lineCap = ctx.lineJoin = 'round'
        ctx.setLineDash([length * t, length])
        ctx.stroke(path)
        ctx.restore()
      }
      return new Promise<void>((done) => {
        const finish = () => {
          draw(1)
          drawn.current = true
          onSigned()
          done()
        }
        if (!animate) return finish()
        const start = performance.now()
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / 1100)
          draw(t * t * (3 - 2 * t))
          if (t < 1) requestAnimationFrame(step)
          else finish()
        }
        requestAnimationFrame(step)
      })
    },
    getImage() {
      const p = pad.current
      if (!p || !drawn.current) return null
      return trimToInk(p.getCanvas())
    },
  }))

  return (
    <SignatureCanvas
      ref={pad}
      penColor={INK}
      minWidth={1.2}
      maxWidth={2.8}
      onEnd={() => {
        drawn.current = true
        onSigned()
      }}
      canvasProps={{ className: `block size-full touch-none cursor-crosshair ${className}`, 'aria-label': label, role: 'img' }}
    />
  )
})

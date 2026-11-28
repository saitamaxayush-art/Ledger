/** Phase 1 review page: the five landing frames as static layouts. */
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { APP_NAME } from '../config'
import FrameSurface from './FrameSurface'
import FrameDay from './FrameDay'
import FrameFeatures from './FrameFeatures'
import FrameWalk from './FrameWalk'
import FrameClose from './FrameClose'
import type { FrameProps, FrameWidth } from './parts'

const FRAMES: { title: string; Frame: ComponentType<FrameProps>; motion: string[] }[] = [
  {
    title: '1. Surface',
    Frame: FrameSurface,
    motion: [
      'The page opens almost flat. Within about 6 units of the cursor, walls, chairs and trees rise out of the plaster, then settle slowly when the cursor leaves.',
      'The soft light stays fixed at the upper left, so shadows grow as forms rise.',
      'The system cursor gets a thin ring that follows with a short delay. The small ring at bottom right fills with scroll progress.',
      'On touch screens a tap raises the forms at that point, and there is no custom cursor.',
    ],
  },
  {
    title: '2. The day',
    Frame: FrameDay,
    motion: [
      'This is the same scene and camera as frame 1. Scrolling tilts the camera from nearly overhead to an angled view while the whole campus stands up. The headline leaves as the model comes forward.',
      'Dragging the ruler, or pressing the arrow keys, changes the hour. Free rooms lift onto a plinth and their green base fades in. Booked rooms sink and take a red edge. Rooms start in a slight wave, not all at once.',
      'Hovering or tapping a room shows its name and its status text.',
    ],
  },
  {
    title: '3. Features',
    Frame: FrameFeatures,
    motion: [
      'The same camera moves back overhead and the model relaxes into a low relief behind the content.',
      'One plane is in focus at a time. Each slides up from below, and tilts and curves in proportion to scroll speed, then lies still when scrolling stops. Planes drift a little slower than their text.',
      'The planes stay real HTML, so the bend is a 3D tilt with moving shading. The letters themselves are not warped.',
      'Demo content only. These are the components the app pages will reuse.',
    ],
  },
  {
    title: '4. The signature walk (end state)',
    Frame: FrameWalk,
    motion: [
      'The section starts unsigned, with the letter held large above the model. The visitor signs with a mouse or finger, or presses "Sign for me". If they scroll past, a sample signature draws itself.',
      'Scroll then drives the walk: the sheet folds slightly and travels along the ink line to the mentor, then the HOD (dashed because it is optional), then drops onto the hall, which turns from free to booked. Scrolling back reverses it.',
      'Each label appears as the sheet reaches that stop. This still shows all three at once, with the letter back at the top so its layout can be reviewed.',
    ],
  },
  {
    title: '5. Close',
    Frame: FrameClose,
    motion: [
      'The plaster light fades down to night while the camera lowers. Windows then switch on one at a time, and the text appears once.',
    ],
  },
]

/** Shows a frame at its true pixel width, scaled down only if the window is narrower. */
function Artboard({ width, actualSize, children }: { width: FrameWidth; actualSize: boolean; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ scale: 1, height: 0 })

  useEffect(() => {
    const measure = () => {
      const scale = actualSize ? 1 : Math.min(1, outer.current!.clientWidth / width)
      setBox({ scale, height: inner.current!.offsetHeight * scale })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(outer.current!)
    observer.observe(inner.current!)
    measure()
    return () => observer.disconnect()
  }, [width, actualSize])

  return (
    <div ref={outer} className={actualSize ? 'overflow-x-auto' : 'overflow-hidden'} style={{ maxWidth: width }}>
      <div style={{ height: box.height, width: width * box.scale }}>
        <div ref={inner} style={{ width, transform: `scale(${box.scale})`, transformOrigin: '0 0' }}>
          {children}
        </div>
      </div>
    </div>
  )
}

export default function FramesPage() {
  const [params] = useSearchParams()
  const [actualSize, setActualSize] = useState(false)

  useEffect(() => {
    document.title = `${APP_NAME}: landing frames`
  }, [])

  // ?bare=2&w=390 shows one frame alone, for screenshots.
  const bare = Number(params.get('bare'))
  if (bare) {
    const width = (Number(params.get('w')) || 1440) as FrameWidth
    const { Frame } = FRAMES[bare - 1]
    return (
      <div style={{ width }}>
        <Frame width={width} />
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-[1920px] px-4 py-10 md:px-10">
      <h1 className="font-serif text-4xl">{APP_NAME} landing frames</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Phase 1: static layouts for review. Buttons and the slider do not work yet. Each frame appears at 1440 px and at 390 px, followed by a note on how it will move.
      </p>
      <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={actualSize} onChange={(e) => setActualSize(e.target.checked)} />
        Show at actual pixel size (large frames scroll sideways inside their box)
      </label>
      {FRAMES.map(({ title, Frame, motion }) => (
        <section key={title} className="mt-16 border-t border-line pt-6">
          <h2 className="font-serif text-3xl">{title}</h2>
          <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-5">
            {motion.map((note) => <li key={note}>{note}</li>)}
          </ul>
          {([1440, 390] as const).map((width) => (
            <figure key={width} className="mt-6">
              <figcaption className="mb-2 text-sm text-muted">{width} px wide</figcaption>
              <Artboard width={width} actualSize={actualSize}>
                <Frame width={width} />
              </Artboard>
            </figure>
          ))}
        </section>
      ))}
    </main>
  )
}

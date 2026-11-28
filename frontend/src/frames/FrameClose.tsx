import { APP_NAME, DISCLAIMER } from '../config'
import { Button, Still, type FrameProps } from './parts'

export default function FrameClose({ width }: FrameProps) {
  const phone = width === 390
  return (
    <section className="relative overflow-hidden bg-night text-night-text" style={{ height: phone ? 844 : 900 }}>
      <Still shot="night" width={width} alt="The campus model at night with a few windows lit" />
      <div className={`absolute inset-x-0 flex flex-col items-center text-center ${phone ? 'top-20 px-5' : 'top-28'}`}>
        <h2 className={`font-serif ${phone ? 'text-[36px] leading-tight' : 'max-w-[900px] text-[60px] leading-[1.08]'}`}>
          Check a room before you walk to it
        </h2>
        <div className="mt-8">
          <Button tone="night">Sign in</Button>
        </div>
      </div>
      <footer className={`absolute flex text-sm ${phone ? 'inset-x-5 bottom-5 flex-col items-center gap-3 text-center' : 'inset-x-24 bottom-9 items-center justify-between'}`}>
        <p>{APP_NAME}. {DISCLAIMER}</p>
        <nav className="flex gap-6 underline underline-offset-4">
          <span>Privacy</span>
          <span>Terms</span>
        </nav>
      </footer>
    </section>
  )
}

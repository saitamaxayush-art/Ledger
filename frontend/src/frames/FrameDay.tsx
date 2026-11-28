import { DEMO_DAY, STILL_HOUR, statusAt } from '../landing/demoDay'
import { StatusMark } from '../components/StatusMark'
import { TimeRuler } from '../components/TimeRuler'
import { Anchor, CursorRing, Still, type FrameProps } from './parts'

export default function FrameDay({ width }: FrameProps) {
  const phone = width === 390
  const ids = Object.keys(DEMO_DAY)
  const free = ids.filter((id) => statusAt(id, STILL_HOUR).free).length
  const hover = statusAt('c3', STILL_HOUR)

  return (
    <section className="relative overflow-hidden bg-plaster" style={{ height: phone ? 844 : 900 }}>
      <Still shot="day" width={width} alt={`Campus model at ${STILL_HOUR}:00. ${free} spaces are raised and free, ${ids.length - free} are sunk and booked.`} />
      <div className={`absolute ${phone ? 'inset-x-5 top-7' : 'top-14 left-24'}`}>
        <h2 className={`font-serif ${phone ? 'text-[34px] leading-tight' : 'text-[48px] leading-tight'}`}>Move through the day</h2>
        <p className={`mt-2 text-muted ${phone ? 'text-[15px]' : 'text-lg'}`}>Drag the time. Free rooms rise. Booked rooms sink.</p>
      </div>
      <Anchor shot="day" width={width} name="hover">
        <CursorRing />
        <div className={`raised absolute w-max rounded-[6px] bg-surface px-4 py-3 ${phone ? '-top-20 -left-8' : '-top-[5.5rem] left-5'}`}>
          <p className="text-[15px] font-semibold">{DEMO_DAY.c3.name}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-free">
            <StatusMark status="free" />
            {hover.label}
          </p>
        </div>
      </Anchor>
      <div className={`raised absolute rounded-[8px] bg-surface/95 ${phone ? 'inset-x-4 bottom-5 p-4' : 'inset-x-24 bottom-9 px-8 py-5'}`}>
        <TimeRuler hour={STILL_HOUR} compact={phone} />
        <div className={`mt-3 flex flex-wrap items-center gap-x-6 gap-y-1.5 ${phone ? 'text-[13px]' : 'text-sm'}`}>
          <p className="flex items-center gap-2"><StatusMark status="free" />{free} free: raised, green base</p>
          <p className="flex items-center gap-2"><StatusMark status="booked" />{ids.length - free} booked: sunk, red edge</p>
          <p className={`text-muted ${phone ? 'w-full' : 'ml-auto'}`}>Demo data</p>
        </div>
      </div>
    </section>
  )
}

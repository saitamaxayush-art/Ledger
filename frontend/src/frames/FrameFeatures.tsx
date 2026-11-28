import { FEATURES } from '../landing/features'
import { Still, type FrameProps } from './parts'

export default function FrameFeatures({ width }: FrameProps) {
  const phone = width === 390
  return (
    <section className="relative overflow-hidden bg-plaster" style={{ height: phone ? 2900 : 2480 }}>
      <Still shot="relief" width={width} alt="" />
      <div className={`relative flex h-full flex-col justify-around ${phone ? 'px-4 py-6' : 'px-24 py-10'}`}>
        {FEATURES.map((f, i) => {
          const planeFirst = i % 2 === 0
          return (
            <article key={f.title} className={phone ? 'flex flex-col' : `flex items-center gap-16 ${planeFirst ? '' : 'flex-row-reverse'}`}>
              {/* The slight tilt stands in for the bend that follows scroll speed. */}
              <div style={{ perspective: 1800 }} className={phone ? 'order-2 mt-5' : 'w-[790px] shrink-0'}>
                <div
                  className={`plane rounded-[8px] bg-surface ${phone ? 'p-4' : 'p-9'}`}
                  style={{ transform: phone ? undefined : `rotateX(3deg) rotateY(${planeFirst ? 4 : -4}deg)` }}
                >
                  {f.ui}
                </div>
              </div>
              {/* A soft patch of flat plaster keeps the text clear of the relief. */}
              <div className={`text-wash ${phone ? 'px-1' : ''}`}>
                <h2 className={`font-serif tracking-[-0.01em] ${phone ? 'text-[32px] leading-tight' : 'text-[44px] leading-[1.08]'}`}>{f.title}</h2>
                <p className={`mt-3 font-serif leading-[1.5] ${phone ? 'text-[18px]' : 'text-[23px]'}`}>{f.text}</p>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

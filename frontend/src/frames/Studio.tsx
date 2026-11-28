/** Internal page used by scripts/capture-stills.mjs. */
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { createShot, type ShotName } from '../landing/model/scenes'
import { renderStill } from '../landing/model/renderStill'

export default function Studio() {
  const [params] = useSearchParams()
  const [src, setSrc] = useState<string>()
  const shot = (params.get('shot') ?? 'surface') as ShotName
  const width = Number(params.get('w') ?? 1440)
  const height = Number(params.get('h') ?? 900)

  useEffect(() => {
    let live = true
    renderStill(createShot(shot, width, height), width, height).then((still) => {
      if (!live) return
      Object.assign(window, { __still: still })
      setSrc(still.dataUrl)
    })
    return () => {
      live = false
    }
  }, [shot, width, height])

  return src ? <img src={src} width={width} height={height} alt="Campus model still" /> : <p>Rendering the still</p>
}

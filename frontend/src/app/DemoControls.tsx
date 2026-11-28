/** Shown only when the app uses demo data: reset it, or make the next call fail to see error messages. */
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { FlaskConical } from 'lucide-react'
import { demo, type ErrorCode } from '../api'
import { ERROR_CODES } from '../api/errors'
import { Button, Dialog } from '../components/ui'
import { useToast } from '../components/Toast'

export function DemoControls() {
  const client = useQueryClient()
  const toast = useToast()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState<ErrorCode | ''>(demo?.pendingFailure ?? '')
  // The forced error is used up by the next request, so the menu catches up when that happens.
  useEffect(() => {
    if (!fail) return
    const timer = setInterval(() => !demo?.pendingFailure && setFail(''), 500)
    return () => clearInterval(timer)
  }, [fail])
  if (!demo) return null
  const controls = demo

  const reset = async () => {
    setBusy(true)
    await controls.reset()
    await client.invalidateQueries()
    setBusy(false)
    setConfirm(false)
    toast('Demo data is back to how it started.')
  }

  return (
    <>
    <details className="group rounded-[6px] border border-pending/45 bg-pending/[0.06] text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-semibold [&::-webkit-details-marker]:hidden">
        <FlaskConical size={16} className="text-pending" aria-hidden="true" />
        Demo data
        <span className="ml-auto text-xs font-normal text-muted group-open:hidden">Show</span>
      </summary>
      <div className="space-y-3 px-3 pt-1 pb-3">
        <p className="text-[13px] text-muted">Everything here is sample data kept in this browser. Nothing is sent anywhere.</p>
        <Button tone="line" size="sm" className="w-full" onClick={() => setConfirm(true)}>
          Reset demo data
        </Button>
        <label className="block">
          <span className="mb-1 block text-[13px] text-muted">Make the next request fail with</span>
          <select
            className="field py-1.5 text-sm"
            value={fail}
            onChange={(e) => {
              const code = (e.target.value || null) as ErrorCode | null
              controls.failNextWith(code)
              setFail(code ?? '')
              if (code) toast(`The next request will fail with ${code}.`)
            }}
          >
            <option value="">No error</option>
            {ERROR_CODES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>
    </details>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Reset demo data?">
        <p className="text-[15px]">All requests, signatures and changes made in this browser will be removed, and the starting sample data comes back.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button tone="line" onClick={() => setConfirm(false)}>
            Keep my changes
          </Button>
          <Button tone="danger" busy={busy} onClick={reset}>
            Reset demo data
          </Button>
        </div>
      </Dialog>
    </>
  )
}

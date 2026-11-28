/** Admin: import the weekly timetable from a CSV file, view it, and cancel a lecture on one date. */
import { useState, type ChangeEvent } from 'react'
import { Download, Upload } from 'lucide-react'
import { errorMessage, isApiError, type TimetableEntry, type Weekday } from '../../../api'
import { useCancelLecture, useImportTimetable, useLookups, useSpaces, useTimetable } from '../../../hooks/queries'
import { Button, Dialog, Empty, ErrorState, Field, FormAlert, Loading, PageHeader, Section, useTitle } from '../../../components/ui'
import { useToast } from '../../../components/Toast'
import { addDays, formatLongDate, today, weekdayOf, WEEKDAY_NAMES } from '../../../lib/time'

const DAYS: Weekday[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const HEADER = 'day,startTime,endTime,spaceId,className,subject,facultyId'

function nextDateFor(day: Weekday) {
  let d = today()
  for (let i = 0; i < 7 && weekdayOf(d) !== day; i++) d = addDays(d, 1)
  return d
}

const csvCell = (v: string) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

function toCsv(entries: TimetableEntry[]) {
  return [HEADER, ...entries.map((e) => [e.day, e.startTime, e.endTime, e.spaceId, e.className, e.subject, e.facultyId].map(csvCell).join(','))].join('\n')
}

function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ImportCard({ current }: { current: TimetableEntry[] }) {
  const [csv, setCsv] = useState('')
  const [confirm, setConfirm] = useState(false)
  const importer = useImportTimetable()
  const toast = useToast()
  const rows = csv.trim() ? csv.trim().split('\n').length - 1 : 0

  const readFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    importer.reset()
    file.text().then(setCsv)
    e.target.value = ''
  }

  const run = () =>
    importer.mutate(csv, {
      onSuccess: (r) => {
        setConfirm(false)
        setCsv('')
        toast(`Timetable imported: ${r.imported} lectures. Cancellations from the old timetable were cleared.`)
      },
      onError: () => setConfirm(false),
    })

  return (
    <Section title="Import a timetable">
      <p className="mb-4 max-w-2xl text-sm text-muted">
        Upload a CSV file with one lecture per line. The first line must be <code className="rounded-[3px] bg-sunken px-1 py-0.5 text-[13px] break-all text-text">{HEADER}</code>. Days are MON to SAT, times are HH:mm, and space and faculty IDs must already exist. Importing replaces the whole timetable.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-[6px] border border-text/45 px-3.5 py-2 text-sm font-semibold hover:bg-text/[0.06] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink">
          <Upload size={15} aria-hidden="true" />
          Choose CSV file
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={readFile} />
        </label>
        <Button tone="quiet" size="sm" onClick={() => downloadText('timetable.csv', toCsv(current))}>
          <Download size={15} aria-hidden="true" /> Download current timetable
        </Button>
      </div>
      <Field label="CSV text" hint={rows > 0 ? `${rows} lecture lines` : 'Choose a file, or paste the text here.'} error={importer.isError && isApiError(importer.error, 'VALIDATION') ? importer.error.message : null}>
        {(p) => <textarea {...p} className="field min-h-36 font-mono text-[13px]" spellCheck={false} value={csv} onChange={(e) => (importer.reset(), setCsv(e.target.value))} placeholder={`${HEADER}\nMON,09:00,10:00,s-a101,SY Class A,Data Structures,u-faculty`} />}
      </Field>
      {importer.isError && !isApiError(importer.error, 'VALIDATION') && (
        <div className="mt-3">
          <FormAlert>{errorMessage(importer.error)}</FormAlert>
        </div>
      )}
      <Button className="mt-4" disabled={!csv.trim()} onClick={() => setConfirm(true)}>
        Import timetable
      </Button>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Replace the timetable?">
        <p className="text-[15px]">
          The current timetable ({current.length} lectures) will be replaced by the {rows} lines in this file. Lectures cancelled for single days will be restored. Bookings are not changed.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button tone="line" onClick={() => setConfirm(false)}>
            Keep current
          </Button>
          <Button busy={importer.isPending} onClick={run}>
            Replace timetable
          </Button>
        </div>
      </Dialog>
    </Section>
  )
}

function CancelOnDate({ entry }: { entry: TimetableEntry }) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(nextDateFor(entry.day))
  const cancel = useCancelLecture()
  const toast = useToast()
  const look = useLookups()
  const wrongDay = !!date && weekdayOf(date) !== entry.day
  return (
    <>
      <Button tone="quiet" size="sm" onClick={() => (cancel.reset(), setDate(nextDateFor(entry.day)), setOpen(true))}>
        Cancel on a date
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Cancel a lecture for one day">
        <p className="mb-4 text-[15px]">
          {entry.subject}, {entry.className}, {WEEKDAY_NAMES[entry.day]}s {entry.startTime} to {entry.endTime} in {look.spaceName(entry.spaceId)}. The room becomes free on that date only.
        </p>
        <Field label="Date" error={wrongDay ? `Pick a ${WEEKDAY_NAMES[entry.day]}.` : cancel.isError ? errorMessage(cancel.error) : null} hint={date ? formatLongDate(date) : undefined}>
          {(p) => <input {...p} type="date" className="field" min={today()} value={date} onChange={(e) => (cancel.reset(), setDate(e.target.value))} />}
        </Field>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button tone="line" onClick={() => setOpen(false)}>
            Close
          </Button>
          <Button
            tone="danger"
            disabled={wrongDay || !date}
            busy={cancel.isPending}
            onClick={() =>
              cancel.mutate(
                { id: entry.id, date },
                {
                  onSuccess: () => {
                    setOpen(false)
                    toast(`${entry.subject} cancelled on ${formatLongDate(date)}. The teacher has been told.`)
                  },
                },
              )
            }
          >
            Cancel lecture
          </Button>
        </div>
      </Dialog>
    </>
  )
}

export default function Timetable() {
  useTitle('Timetable')
  const q = useTimetable({})
  const spaces = useSpaces()
  const look = useLookups()
  const [day, setDay] = useState<Weekday>(weekdayOf(today()) ?? 'MON')
  const [spaceId, setSpaceId] = useState('')
  const rows = q.data?.filter((e) => e.day === day && (!spaceId || e.spaceId === spaceId)) ?? []

  return (
    <>
      <PageHeader title="Timetable" intro="The weekly lecture timetable decides which classrooms are taken. Rooms with no lecture and no booking count as free." />
      <div className="space-y-12">
        <Section title="Weekly timetable" aside={q.data && <span className="text-muted">{q.data.length} lectures a week</span>}>
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div role="tablist" aria-label="Day" className="flex flex-wrap gap-1">
              {DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={day === d}
                  onClick={() => setDay(d)}
                  className={`rounded-[6px] px-3 py-1.5 text-sm ${day === d ? 'bg-ink font-semibold text-on-ink' : 'border border-line-strong hover:bg-text/[0.05]'}`}
                >
                  {WEEKDAY_NAMES[d].slice(0, 3)}
                </button>
              ))}
            </div>
            <select className="field w-auto py-2 text-sm" value={spaceId} onChange={(e) => setSpaceId(e.target.value)} aria-label="Space">
              <option value="">All spaces</option>
              {spaces.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          {q.isPending ? (
            <Loading rows={5} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : rows.length === 0 ? (
            <Empty title={`No lectures on ${WEEKDAY_NAMES[day]}`}>{spaceId ? 'Nothing in this space on this day.' : 'Import a timetable to add lectures.'}</Empty>
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-[15px]">
                <thead>
                  <tr className="border-b border-line text-[13px] text-muted">
                    <th className="py-2 pr-4 font-medium">Time</th>
                    <th className="py-2 pr-4 font-medium">Space</th>
                    <th className="py-2 pr-4 font-medium">Class and subject</th>
                    <th className="py-2 pr-4 font-medium">Faculty</th>
                    <th className="py-2 font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((e) => (
                    <tr key={e.id} className="border-b border-line">
                      <td className="py-3 pr-4 font-semibold whitespace-nowrap tabular-nums">
                        {e.startTime} to {e.endTime}
                      </td>
                      <td className="py-3 pr-4">{look.spaceName(e.spaceId)}</td>
                      <td className="py-3 pr-4">
                        {e.subject}
                        <span className="block text-[13px] text-muted">{e.className}</span>
                      </td>
                      <td className="py-3 pr-4">{look.userName(e.facultyId)}</td>
                      <td className="py-3 text-right">
                        <CancelOnDate entry={e} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
        <ImportCard current={q.data ?? []} />
      </div>
    </>
  )
}

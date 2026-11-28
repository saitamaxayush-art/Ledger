/** Admin: add, edit and remove spaces and items. */
import { useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { errorMessage, isApiError, type Item, type Space, type SpaceType } from '../../../api'
import { useApproveUser, useDeleteItem, useDeleteSpace, useItems, usePendingUsers, useRejectUser, useSaveItem, useSaveSpace, useSpaces } from '../../../hooks/queries'
import { Button, Dialog, Empty, ErrorState, Field, FormAlert, Loading, PageHeader, Section, useTitle } from '../../../components/ui'
import { useToast } from '../../../components/Toast'
import { SPACE_TYPE_LABEL } from '../Availability'

const blankSpace = { name: '', type: 'CLASSROOM' as SpaceType, building: '', floor: '0', capacity: '' }

/** The dialog only renders its contents while open, so each form starts fresh. */
function SpaceDialog({ space, open, onClose }: { space: Space | null; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={space ? 'Edit space' : 'Add a space'}>
      <SpaceForm space={space} onClose={onClose} />
    </Dialog>
  )
}

function SpaceForm({ space, onClose }: { space: Space | null; onClose: () => void }) {
  const save = useSaveSpace()
  const toast = useToast()
  const [f, setF] = useState(() =>
    space ? { name: space.name, type: space.type, building: space.building, floor: String(space.floor), capacity: String(space.capacity) } : blankSpace,
  )
  const fieldError = (name: string) => (isApiError(save.error, 'VALIDATION') && save.error.field === name ? save.error.message : null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(
      { id: space?.id, body: { name: f.name, type: f.type, building: f.building, floor: Number(f.floor), capacity: Number(f.capacity) } },
      {
        onSuccess: (s) => {
          toast(space ? `${s.name} saved.` : `${s.name} added.`)
          onClose()
        },
      },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {save.isError && !(isApiError(save.error, 'VALIDATION') && save.error.field) && <FormAlert>{errorMessage(save.error)}</FormAlert>}
      <Field label="Name" error={fieldError('name')}>
        {(p) => <input {...p} className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" error={fieldError('type')}>
          {(p) => (
            <select {...p} className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as SpaceType })}>
              {(Object.keys(SPACE_TYPE_LABEL) as SpaceType[]).map((t) => (
                <option key={t} value={t}>
                  {SPACE_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Building" error={fieldError('building')}>
          {(p) => <input {...p} className="field" value={f.building} onChange={(e) => setF({ ...f, building: e.target.value })} />}
        </Field>
        <Field label="Floor" error={fieldError('floor')} hint="0 is the ground floor">
          {(p) => <input {...p} type="number" inputMode="numeric" min={0} className="field" value={f.floor} onChange={(e) => setF({ ...f, floor: e.target.value })} />}
        </Field>
        <Field label="Seats" error={fieldError('capacity')}>
          {(p) => <input {...p} type="number" inputMode="numeric" min={1} className="field" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} />}
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button tone="line" onClick={onClose}>
          Close
        </Button>
        <Button type="submit" busy={save.isPending}>
          {space ? 'Save space' : 'Add space'}
        </Button>
      </div>
    </form>
  )
}

function ItemDialog({ item, open, onClose }: { item: Item | null; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={item ? 'Edit item' : 'Add an item'}>
      <ItemForm item={item} onClose={onClose} />
    </Dialog>
  )
}

function ItemForm({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const save = useSaveItem()
  const toast = useToast()
  const [name, setName] = useState(item?.name ?? '')
  const [total, setTotal] = useState(item ? String(item.totalQuantity) : '')
  const fieldError = (n: string) => (isApiError(save.error, 'VALIDATION') && save.error.field === n ? save.error.message : null)

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(
          { id: item?.id, body: { name, totalQuantity: Number(total) } },
          {
            onSuccess: (i) => {
              toast(item ? `${i.name} saved.` : `${i.name} added.`)
              onClose()
            },
          },
        )
      }}
    >
      {save.isError && !(isApiError(save.error, 'VALIDATION') && save.error.field) && <FormAlert>{errorMessage(save.error)}</FormAlert>}
      <Field label="Name" error={fieldError('name')}>
        {(p) => <input {...p} className="field" value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Field label="How many the college has" error={fieldError('totalQuantity')}>
        {(p) => <input {...p} type="number" inputMode="numeric" min={0} className="field" value={total} onChange={(e) => setTotal(e.target.value)} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button tone="line" onClick={onClose}>
          Close
        </Button>
        <Button type="submit" busy={save.isPending}>
          {item ? 'Save item' : 'Add item'}
        </Button>
      </div>
    </form>
  )
}

function ConfirmDelete({ name, open, onClose, onConfirm, busy, error }: { name: string; open: boolean; onClose: () => void; onConfirm: () => void; busy: boolean; error: unknown }) {
  return (
    <Dialog open={open} onClose={onClose} title={`Delete ${name}?`}>
      <p className="text-[15px]">It will be removed from the app. This cannot be undone.</p>
      {!!error && (
        <div className="mt-4">
          <FormAlert>{errorMessage(error)}</FormAlert>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button tone="line" onClick={onClose}>
          Keep it
        </Button>
        <Button tone="danger" busy={busy} onClick={onConfirm}>
          Delete
        </Button>
      </div>
    </Dialog>
  )
}

const iconButton = 'grid size-9 place-items-center rounded-[6px] text-muted hover:bg-text/[0.06] hover:text-text'

function Spaces() {
  const q = useSpaces()
  const del = useDeleteSpace()
  const toast = useToast()
  const [editing, setEditing] = useState<Space | null>(null)
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<Space | null>(null)
  return (
    <Section
      title="Spaces"
      aside={
        <Button size="sm" onClick={() => (setEditing(null), setOpen(true))}>
          <Plus size={15} aria-hidden="true" /> Add space
        </Button>
      }
    >
      {q.isPending ? (
        <Loading rows={5} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <Empty title="No spaces yet">Add classrooms, halls and open areas so people can book them.</Empty>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-[15px]">
            <thead>
              <tr className="border-b border-line text-[13px] text-muted">
                <th className="py-2 pr-4 font-medium">Name</th>
                <th className="py-2 pr-4 font-medium">Type</th>
                <th className="py-2 pr-4 font-medium">Where</th>
                <th className="py-2 pr-4 text-right font-medium">Seats</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((s) => (
                <tr key={s.id} className="border-b border-line">
                  <td className="py-2.5 pr-4 font-semibold">
                    {s.name}
                    <span className="block text-[12px] font-normal text-muted">ID {s.id}</span>
                  </td>
                  <td className="py-2.5 pr-4">{SPACE_TYPE_LABEL[s.type]}</td>
                  <td className="py-2.5 pr-4">
                    {s.building}, {s.floor === 0 ? 'ground floor' : `floor ${s.floor}`}
                  </td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{s.capacity}</td>
                  <td className="py-2.5">
                    <div className="flex justify-end">
                      <button type="button" className={iconButton} onClick={() => (setEditing(s), setOpen(true))} aria-label={`Edit ${s.name}`}>
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button type="button" className={iconButton} onClick={() => (del.reset(), setDeleting(s))} aria-label={`Delete ${s.name}`}>
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <SpaceDialog space={editing} open={open} onClose={() => setOpen(false)} />
      <ConfirmDelete
        name={deleting?.name ?? ''}
        open={!!deleting}
        onClose={() => setDeleting(null)}
        busy={del.isPending}
        error={del.error}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast(`${deleting.name} deleted.`)
              setDeleting(null)
            },
          })
        }
      />
    </Section>
  )
}

function Items() {
  const q = useItems()
  const del = useDeleteItem()
  const toast = useToast()
  const [editing, setEditing] = useState<Item | null>(null)
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<Item | null>(null)
  return (
    <Section
      title="Items"
      aside={
        <Button size="sm" onClick={() => (setEditing(null), setOpen(true))}>
          <Plus size={15} aria-hidden="true" /> Add item
        </Button>
      }
    >
      {q.isPending ? (
        <Loading rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <Empty title="No items yet">Add microphones, projectors, chairs and anything else clubs can ask for.</Empty>
      ) : (
        <ul data-rows className="border-b border-line">
          {q.data.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 border-t border-line py-2.5">
              <div>
                <p className="font-semibold">{i.name}</p>
                <p className="text-[13px] text-muted">{i.totalQuantity} in total</p>
              </div>
              <div className="flex">
                <button type="button" className={iconButton} onClick={() => (setEditing(i), setOpen(true))} aria-label={`Edit ${i.name}`}>
                  <Pencil size={16} aria-hidden="true" />
                </button>
                <button type="button" className={iconButton} onClick={() => (del.reset(), setDeleting(i))} aria-label={`Delete ${i.name}`}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ItemDialog item={editing} open={open} onClose={() => setOpen(false)} />
      <ConfirmDelete
        name={deleting?.name ?? ''}
        open={!!deleting}
        onClose={() => setDeleting(null)}
        busy={del.isPending}
        error={del.error}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast(`${deleting.name} deleted.`)
              setDeleting(null)
            },
          })
        }
      />
    </Section>
  )
}

function PendingAccounts() {
  const q = usePendingUsers()
  const approve = useApproveUser()
  const reject = useRejectUser()
  const toast = useToast()

  if (q.isPending || q.isError || q.data.length === 0) return null

  return (
    <Section title="Pending account approvals" className="mb-10">
      <ul data-rows className="border-b border-line">
        {q.data.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3">
            <div>
              <p className="font-semibold">{u.name}</p>
              <p className="text-[13px] text-muted">
                {u.role} · {u.department}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                tone="line"
                disabled={approve.isPending || reject.isPending}
                onClick={() =>
                  reject.mutate(u.id, {
                    onSuccess: () => toast(`Rejected ${u.name}.`),
                  })
                }
              >
                Reject
              </Button>
              <Button
                size="sm"
                busy={approve.isPending}
                disabled={approve.isPending || reject.isPending}
                onClick={() =>
                  approve.mutate(u.id, {
                    onSuccess: () => toast(`Approved ${u.name}.`),
                  })
                }
              >
                Approve
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

export default function Resources() {
  useTitle('Spaces and items')
  return (
    <>
      <PageHeader title="Spaces and items" intro="The rooms people can book and the items clubs can ask for. A space or item in use by upcoming bookings cannot be deleted." />
      <PendingAccounts />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Spaces />
        <Items />
      </div>
    </>
  )
}

/** Notifications about letters and bookings. Opening one marks it as read. */
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, FileCheck2, FileSignature, FileX2, Send, Trash2, Ban } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { api, errorMessage, type Notification, type NotificationType } from '../../api'
import { useNotifications, useReadNotification } from '../../hooks/queries'
import { Button, Empty, ErrorState, Loading, PageHeader, useTitle } from '../../components/ui'
import { useToast } from '../../components/Toast'
import { formatStamp } from '../../lib/time'

const ICON: Record<NotificationType, LucideIcon> = {
  SIGN_REQUEST: FileSignature,
  SIGNED: FileCheck2,
  FORWARDED: Send,
  APPROVED: FileCheck2,
  REJECTED: FileX2,
  CANCELLED: Trash2,
  BOOKED: FileCheck2,
  LECTURE_CANCELLED: Ban,
}

export default function Notifications() {
  useTitle('Notifications')
  const q = useNotifications()
  const read = useReadNotification()
  const navigate = useNavigate()
  const client = useQueryClient()
  const toast = useToast()
  const [show, setShow] = useState<'all' | 'unread'>('all')
  const [busyAll, setBusyAll] = useState(false)

  const unread = q.data?.filter((n) => !n.read) ?? []
  const list = show === 'unread' ? unread : (q.data ?? [])

  const open = (n: Notification) => {
    if (!n.read) read.mutate(n.id)
    if (n.letterId) navigate(`/app/letters/${n.letterId}`)
  }

  const readAll = async () => {
    setBusyAll(true)
    try {
      for (const n of unread) await api.readNotification(n.id)
      toast('All notifications marked as read.')
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setBusyAll(false)
      void client.invalidateQueries({ queryKey: ['notifications'] })
    }
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        intro="Requests to sign, letters that were signed or rejected, and cancelled bookings. This page checks for new ones every 5 seconds."
        actions={
          unread.length > 0 && (
            <Button tone="line" size="sm" busy={busyAll} onClick={readAll}>
              <CheckCheck size={16} aria-hidden="true" /> Mark all as read
            </Button>
          )
        }
      />

      <div role="radiogroup" aria-label="Show" className="mb-5 inline-flex rounded-[6px] border border-line-strong p-0.5">
        {(['all', 'unread'] as const).map((w) => (
          <button
            key={w}
            type="button"
            role="radio"
            aria-checked={show === w}
            onClick={() => setShow(w)}
            className={`rounded-[4px] px-3 py-1.5 text-sm ${show === w ? 'bg-ink font-semibold text-on-ink' : 'hover:bg-text/[0.05]'}`}
          >
            {w === 'all' ? 'All' : `Unread (${unread.length})`}
          </button>
        ))}
      </div>

      {q.isPending ? (
        <Loading rows={5} label="Loading notifications" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : list.length === 0 ? (
        <Empty title={show === 'unread' ? 'You are all caught up' : 'No notifications yet'}>
          {show === 'unread' ? 'Nothing new since you last looked.' : 'When a letter needs you, or one of yours changes, it shows up here.'}
        </Empty>
      ) : (
        <ul data-rows className="border-b border-line">
          {list.map((n) => {
            const Icon = ICON[n.type] ?? Bell
            return (
              <li key={n.id} className="border-t border-line">
                <div className={`flex items-start gap-4 py-4 ${n.read ? '' : ''}`}>
                  <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-[6px] ${n.read ? 'bg-sunken text-muted' : 'bg-ink/[0.12] text-ink'}`} aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={n.read ? 'text-text/80' : 'font-semibold'}>
                      {!n.read && <span className="sr-only">Unread: </span>}
                      {n.message}
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">{formatStamp(n.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                    {!n.read && (
                      <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                        <span className="size-2 rounded-[2px] bg-ink" aria-hidden="true" />
                        New
                      </span>
                    )}
                    {n.letterId ? (
                      <Button tone="line" size="sm" onClick={() => open(n)}>
                        Open letter
                      </Button>
                    ) : (
                      !n.read && (
                        <Button tone="quiet" size="sm" onClick={() => read.mutate(n.id)}>
                          Mark as read
                        </Button>
                      )
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

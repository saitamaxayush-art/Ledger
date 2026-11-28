/** The frame around every signed-in page: navigation, theme switch, demo controls and footer. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import {
  Bell, BookOpen, Boxes, Building2, CalendarDays, DoorOpen, FilePlus2, FileSignature, History, LayoutGrid, LogOut, Menu, Table2, X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { APP_NAME, DISCLAIMER } from '../config'
import { useAuth, useUser } from '../auth/AuthProvider'
import { canBookLecture, canRequest, isAdmin, isStudent, notStudent, roleLine, seesRequests } from '../auth/roles'
import { useNotifications } from '../hooks/queries'
import { ThemeScope } from '../theme/ThemeProvider'
import { ThemeToggle } from '../theme/ThemeToggle'
import type { User } from '../api/types'
import { DemoControls } from './DemoControls'

type NavItem = { to: string; label: string; icon: LucideIcon; show?: (u: User) => boolean; end?: boolean; badge?: 'unread' }

const NAV: { heading?: string; items: NavItem[] }[] = [
  {
    items: [
      { to: '/app', label: 'Upcoming events', icon: CalendarDays, show: isStudent, end: true },
      { to: '/app', label: 'Overview', icon: LayoutGrid, show: notStudent, end: true },
      { to: '/app/availability', label: 'Free rooms', icon: DoorOpen, show: notStudent },
      { to: '/app/bookings', label: 'Bookings', icon: CalendarDays, show: notStudent },
      { to: '/app/request', label: 'Request a space', icon: FilePlus2, show: canRequest },
      { to: '/app/requests', label: 'Letters', icon: FileSignature, show: seesRequests },
      { to: '/app/extra-lecture', label: 'Extra lecture', icon: BookOpen, show: canBookLecture },
      { to: '/app/notifications', label: 'Notifications', icon: Bell, badge: 'unread' },
      { to: '/app/history', label: 'History', icon: History, show: notStudent },
    ],
  },
  {
    heading: 'Admin',
    items: [
      { to: '/app/admin/timetable', label: 'Timetable', icon: Table2, show: isAdmin },
      { to: '/app/admin/allocations', label: 'Allocations', icon: Boxes, show: isAdmin },
      { to: '/app/admin/resources', label: 'Spaces and items', icon: Building2, show: isAdmin },
    ],
  },
]

function useUnread() {
  const { data } = useNotifications()
  return data?.filter((n) => !n.read).length ?? 0
}

function Nav({ user, unread }: { user: User; unread: number }) {
  return (
    <nav aria-label="Main" className="space-y-6">
      {NAV.map((group, g) => {
        const items = group.items.filter((i) => !i.show || i.show(user))
        if (items.length === 0) return null
        return (
          <div key={g}>
            {group.heading && <p className="mb-1.5 px-3 text-[13px] text-muted">{group.heading}</p>}
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-[6px] px-3 py-2 text-[15px] transition-colors ${
                        isActive ? 'bg-surface font-semibold text-text shadow-[inset_3px_0_0_var(--ink)]' : 'text-text/80 hover:bg-text/[0.05] hover:text-text'
                      }`
                    }
                  >
                    <item.icon size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span className="flex-1">{item.label}</span>
                    {item.badge === 'unread' && unread > 0 && (
                      <span className="min-w-6 rounded-[4px] bg-ink px-1.5 py-0.5 text-center text-xs font-semibold text-on-ink tabular-nums">
                        {unread}
                        <span className="sr-only"> unread</span>
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

function SidebarFoot({ user }: { user: User }) {
  const { logout } = useAuth()
  return (
    <div className="space-y-4">
      <DemoControls />
      <div className="flex items-center gap-3 border-t border-line pt-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-[13px] text-muted">{roleLine(user)}</p>
        </div>
        <button type="button" onClick={() => logout()} className="rounded-[6px] p-2 text-muted hover:bg-text/[0.06] hover:text-text" aria-label="Sign out" title="Sign out">
          <LogOut size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

function Brand() {
  return (
    <Link to="/" className="font-serif text-[28px] leading-none" title="Go to the home page">
      {APP_NAME}
    </Link>
  )
}

function MobileMenu({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLElement>('a, button')?.focus()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', key)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div ref={panel} role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-0 left-0 flex w-[min(19rem,86vw)] flex-col overflow-y-auto bg-panel p-4">
        <div className="mb-6 flex items-center justify-between">
          <Brand />
          <button type="button" onClick={onClose} className="rounded-[6px] p-2 hover:bg-text/[0.06]" aria-label="Close menu">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function AppLayout() {
  const user = useUser()
  const unread = useUnread()
  const [menu, setMenu] = useState(false)
  const location = useLocation()
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    setMenu(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <ThemeScope>
      <a href="#main" className="sr-only z-50 rounded-[6px] bg-ink px-4 py-2 text-on-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <div className="lg:grid lg:min-h-svh lg:grid-cols-[16rem_1fr]">
        {/* Sidebar on large screens */}
        <aside className="no-print sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-line bg-panel px-4 py-6 lg:flex">
          <div className="mb-8 px-3">
            <Brand />
          </div>
          <div className="flex-1">
            <Nav user={user} unread={unread} />
          </div>
          <div className="mt-8">
            <SidebarFoot user={user} />
          </div>
        </aside>

        {/* Top bar on small screens */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-panel/95 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setMenu(true)} className="-ml-2 rounded-[6px] p-2 hover:bg-text/[0.06]" aria-label="Open menu" aria-expanded={menu}>
            <Menu size={22} aria-hidden="true" />
          </button>
          <Brand />
          <div className="flex items-center gap-1">
          <ThemeToggle className="scale-90" />
          <Link to="/app/notifications" className="relative -mr-2 rounded-[6px] p-2 hover:bg-text/[0.06]" aria-label={`Notifications, ${unread} unread`}>
            <Bell size={21} aria-hidden="true" />
            {unread > 0 && <span className="absolute top-1 right-1 min-w-4 rounded-[3px] bg-ink px-1 text-center text-[11px] leading-4 font-semibold text-on-ink">{unread}</span>}
          </Link>
          </div>
        </header>
        <MobileMenu open={menu} onClose={() => setMenu(false)}>
          <div className="flex-1">
            <Nav user={user} unread={unread} />
          </div>
          <div className="mt-8">
            <SidebarFoot user={user} />
          </div>
        </MobileMenu>

        <div className="flex min-w-0 flex-col">
          <div className="no-print hidden items-center justify-end gap-3 px-10 pt-6 lg:flex">
            <span className="text-[13px] text-muted">Theme</span>
            <ThemeToggle />
          </div>
          <main id="main" ref={main} tabIndex={-1} className="mx-auto w-full max-w-[76rem] flex-1 px-4 py-8 outline-none sm:px-6 md:py-12 lg:px-10 lg:pt-4">
            {/* Keyed by address, so each page plays its short entrance once when opened. */}
            <div key={location.pathname} className="stagger">
              <Outlet />
            </div>
          </main>
          <footer className="no-print flex flex-col gap-2 border-t border-line px-4 py-5 text-[13px] text-muted sm:px-6 md:flex-row md:justify-between lg:px-10">
            <p>
              {APP_NAME}. {DISCLAIMER}
            </p>
            <nav aria-label="Legal" className="flex gap-5">
              <Link to="/privacy" className="underline underline-offset-4 hover:text-text">
                Privacy
              </Link>
              <Link to="/terms" className="underline underline-offset-4 hover:text-text">
                Terms
              </Link>
            </nav>
          </footer>
        </div>
      </div>
    </ThemeScope>
  )
}

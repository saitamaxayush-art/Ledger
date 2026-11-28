/** Route protection. Signed-out visitors go to the sign-in page; wrong roles see a clear message. */
import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { ShieldAlert } from 'lucide-react'
import type { User } from '../api/types'
import { useAuth } from './AuthProvider'
import { ROLE_LABEL } from './roles'
import { LinkButton } from '../components/LinkButton'
import { useTitle } from '../components/ui'

export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') {
    return (
      <div role="status" className="grid min-h-svh place-items-center bg-background text-muted">
        Checking your session
      </div>
    )
  }
  if (status === 'signedOut') {
    const next = location.pathname + location.search
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }
  return <Outlet />
}

export function RequireRole({ allow, who, children }: { allow: (u: User) => boolean; who: string; children: ReactNode }) {
  const { user } = useAuth()
  if (user && allow(user)) return <>{children}</>
  return <NoAccess who={who} />
}

function NoAccess({ who }: { who: string }) {
  const { user } = useAuth()
  useTitle('No access')
  return (
    <div className="max-w-xl py-10">
      <ShieldAlert size={28} className="text-booked" aria-hidden="true" />
      <h1 className="mt-4 font-serif text-[34px] leading-tight">This page is for {who}</h1>
      <p className="mt-3 text-muted">
        You are signed in as {user?.name}, {user ? ROLE_LABEL[user.role].toLowerCase() : ''}. Sign in with a different account to use this page.
      </p>
      <div className="mt-6">
        <LinkButton to="/app">Go to your overview</LinkButton>
      </div>
    </div>
  )
}

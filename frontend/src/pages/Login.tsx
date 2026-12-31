/** Sign in. Accounts come from the site admin; the page never asks for a college email password. */
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { APP_NAME, DISCLAIMER } from '../config'
import { errorMessage, isApiError, type Role } from '../api'
import { useAuth } from '../auth/AuthProvider'
import { ThemeScope } from '../theme/ThemeProvider'
import { ThemeToggle } from '../theme/ThemeToggle'
import { Button, Field, FormAlert, useTitle } from '../components/ui'

/** Seeded demo accounts. The password for all of them is "demo". */
const DEMO_ACCOUNTS = [
  { username: 'student', who: 'Student', does: 'Sees upcoming approved events and books a seat (separate from club members).' },
  { username: 'member', who: 'Club member', does: 'Requests a space for Coding Club or Music Club and follows the letter.' },
  { username: 'member2', who: 'Club member (Robotics)', does: 'Requests a space for Robotics Club (Department B).' },
  { username: 'mentor', who: 'Faculty, club mentor', does: 'Signs or rejects letters for Coding Club & Music Club, and can forward to HOD.' },
  { username: 'mentor2', who: 'Faculty, club mentor (Robotics)', does: 'Signs or rejects letters for Robotics Club.' },
  { username: 'faculty', who: 'Faculty', does: 'Books extra lectures and cancels a lecture to free its room.' },
  { username: 'hod', who: 'Head of department (Dept A)', does: 'Approves forwarded letters for Department A clubs and books extra lectures.' },
  { username: 'hod2', who: 'Head of department (Dept B)', does: 'Has a letter from Robotics Club waiting for a signature.' },
  { username: 'admin', who: 'Admin', does: 'Imports the timetable, approves new non-student accounts, and manages spaces/items.' },
]

const DEMO_CLUBS = [
  { id: 'club-coding', name: 'Coding Club (demo)' },
  { id: 'club-music', name: 'Music Club (demo)' },
  { id: 'club-robotics', name: 'Robotics Club (demo)' },
]

function safeNext(next: string | null) {
  return next && next.startsWith('/app') ? next : '/app'
}

export default function Login() {
  useTitle('Sign in')
  const { status, login, register, notice } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('STUDENT')
  const [department, setDepartment] = useState('Department A')
  const [clubId, setClubId] = useState('club-coding')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  if (status === 'signedIn') return <Navigate to={next} replace />

  const signIn = async (u: string, p: string, which: string) => {
    setError(null)
    setInfo(null)
    setBusy(which)
    try {
      await login(u, p)
      navigate(next, { replace: true })
    } catch (e) {
      setError(isApiError(e, 'UNAUTHORIZED') ? 'That username and password do not match an account. Check them and try again.' : errorMessage(e))
      setBusy(null)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'login') {
      if (!username.trim() || !password) {
        setError('Enter your username and password.')
        return
      }
      void signIn(username, password, 'form')
      return
    }

    if (!name.trim() || !username.trim() || !password) {
      setError('Fill in your name, username, and password.')
      return
    }
    setError(null)
    setInfo(null)
    setBusy('form')
    try {
      const res = await register({
        name: name.trim(),
        username: username.trim(),
        password,
        role,
        department,
        clubIds: role === 'CLUB_MEMBER' && clubId ? [clubId] : [],
        mentorOfClubIds: role === 'FACULTY' && clubId ? [clubId] : [],
      })
      if (res.pendingApproval) {
        setBusy(null)
        setMode('login')
        setPassword('')
        setInfo(`Account "${username.trim()}" created! An admin must approve your ${role.toLowerCase()} account before you can sign in.`)
        return
      }
      navigate(next, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(null)
    }
  }

  return (
    <ThemeScope className="flex flex-col">
      <header className="flex items-center justify-between px-5 py-5 md:px-10">
        <Link to="/" className="font-serif text-[28px] leading-none">
          {APP_NAME}
        </Link>
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-1.5 text-sm text-muted hover:text-text">
            <ArrowLeft size={16} aria-hidden="true" />
            Home
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[68rem] flex-1 gap-12 px-5 py-8 md:py-14 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-20">
        <section aria-labelledby="signin-title">
          <div className="flex gap-2 border-b border-line pb-3">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(null) }}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${mode === 'login' ? 'bg-text text-bg' : 'text-muted hover:text-text'}`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(null) }}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${mode === 'register' ? 'bg-text text-bg' : 'text-muted hover:text-text'}`}
            >
              Create account
            </button>
          </div>

          <h1 id="signin-title" className="mt-5 font-serif text-[40px] leading-[1.08]">
            {mode === 'login' ? `Sign in to ${APP_NAME}` : `Create a ${APP_NAME} account`}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            {mode === 'login'
              ? 'Use a demo account on the right, or enter your username and password.'
              : 'Register a new account with a role to test bookings and approvals.'}
          </p>

          <form onSubmit={(e) => void submit(e)} className="mt-8 space-y-5" noValidate>
            {(error || notice) && <FormAlert>{error ?? notice}</FormAlert>}
            {info && (
              <div className="rounded-[6px] border border-line bg-surface px-4 py-3 text-sm text-text" role="status">
                {info}
              </div>
            )}
            {mode === 'register' && (
              <Field label="Full name">
                {(p) => <input {...p} className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aarav Sharma" />}
              </Field>
            )}
            <Field label="Username">
              {(p) => <input {...p} className="field" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />}
            </Field>
            <Field label={`${APP_NAME} password`}>
              {(p) => <input {...p} type="password" className="field" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
            {mode === 'register' && (
              <>
                <Field label="Role">
                  {(p) => (
                    <select
                      {...p}
                      className="field"
                      value={role}
                      onChange={(e) => {
                        const nextRole = e.target.value as Role
                        setRole(nextRole)
                        if (nextRole === 'CLUB_MEMBER' && !clubId) setClubId(DEMO_CLUBS[0].id)
                      }}
                    >
                      <option value="STUDENT">Student (instant access)</option>
                      <option value="CLUB_MEMBER">Club member (requires admin approval)</option>
                      <option value="FACULTY">Faculty (requires admin approval)</option>
                      <option value="HOD">Head of department / HOD (requires admin approval)</option>
                      <option value="ADMIN">Admin (requires admin approval)</option>
                    </select>
                  )}
                </Field>
                <Field label="Department">
                  {(p) => (
                    <select {...p} className="field" value={department} onChange={(e) => setDepartment(e.target.value)}>
                      <option value="Department A">Department A</option>
                      <option value="Department B">Department B</option>
                      <option value="Administration">Administration</option>
                    </select>
                  )}
                </Field>
                {(role === 'CLUB_MEMBER' || role === 'FACULTY') && (
                  <Field label={role === 'CLUB_MEMBER' ? 'Club membership' : 'Mentor of club (optional)'}>
                    {(p) => (
                      <select {...p} className="field" value={clubId} onChange={(e) => setClubId(e.target.value)}>
                        {role === 'FACULTY' && <option value="">None (regular faculty)</option>}
                        {DEMO_CLUBS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                )}
              </>
            )}
            <Button type="submit" className="w-full" busy={busy === 'form'} disabled={!!busy}>
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
        </section>

        <section aria-labelledby="demo-title" className="lg:pt-2">
          <h2 id="demo-title" className="font-serif text-2xl">
            Demo accounts
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Seeded accounts for every role. The password for each is <span className="font-semibold text-text">demo</span>. Click any button to sign in immediately.
          </p>
          <ul className="mt-5 border-b border-line">
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.username} className="grid gap-x-6 gap-y-2 border-t border-line py-3.5 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="font-semibold">
                    {a.who} <span className="font-normal text-muted">({a.username} / demo)</span>
                  </p>
                  <p className="mt-0.5 text-sm text-muted">{a.does}</p>
                </div>
                <Button tone="line" size="sm" busy={busy === a.username} disabled={!!busy} onClick={() => void signIn(a.username, 'demo', a.username)}>
                  Sign in
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="flex flex-col gap-2 border-t border-line px-5 py-5 text-[13px] text-muted md:flex-row md:justify-between md:px-10">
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
    </ThemeScope>
  )
}

/** Sign in. Accounts come from the site admin; the page never asks for a college email password. */
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { APP_NAME, DISCLAIMER } from '../config'
import { USE_MOCK, errorMessage, isApiError } from '../api'
import { useAuth } from '../auth/AuthProvider'
import { ThemeScope } from '../theme/ThemeProvider'
import { ThemeToggle } from '../theme/ThemeToggle'
import { Button, Field, FormAlert, useTitle } from '../components/ui'

/** Demo accounts from the mock seed. The password for all of them is "demo". */
const DEMO_ACCOUNTS = [
  { username: 'member', who: 'Club member', does: 'Requests a space for Coding Club or Music Club and follows the letter.' },
  { username: 'mentor', who: 'Faculty, club mentor', does: 'Signs or rejects letters for the clubs they mentor, and can send one on to the HOD.' },
  { username: 'hod2', who: 'Head of department', does: 'Has a letter from Robotics Club waiting for a signature.' },
  { username: 'faculty', who: 'Faculty', does: 'Books extra lectures and cancels a lecture to free its room.' },
  { username: 'admin', who: 'Admin', does: 'Imports the timetable and manages spaces and items.' },
]

function safeNext(next: string | null) {
  return next && next.startsWith('/app') ? next : '/app'
}

export default function Login() {
  useTitle('Sign in')
  const { status, login, notice } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  if (status === 'signedIn') return <Navigate to={next} replace />

  const signIn = async (u: string, p: string, which: string) => {
    setError(null)
    setBusy(which)
    try {
      await login(u, p)
      navigate(next, { replace: true })
    } catch (e) {
      setError(isApiError(e, 'UNAUTHORIZED') ? 'That username and password do not match an account. Check them and try again.' : errorMessage(e))
      setBusy(null)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Enter your username and password.')
      return
    }
    void signIn(username, password, 'form')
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
          <h1 id="signin-title" className="font-serif text-[40px] leading-[1.08]">
            Sign in to {APP_NAME}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Use the username and password your site admin gave you. This is not your college email account, so never enter that password here.
          </p>

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            {(error || notice) && <FormAlert>{error ?? notice}</FormAlert>}
            <Field label="Username">
              {(p) => <input {...p} className="field" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />}
            </Field>
            <Field label={`${APP_NAME} password`}>
              {(p) => <input {...p} type="password" className="field" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
            <Button type="submit" className="w-full" busy={busy === 'form'} disabled={!!busy}>
              Sign in
            </Button>
          </form>
        </section>

        {USE_MOCK && (
          <section aria-labelledby="demo-title" className="lg:pt-2">
            <h2 id="demo-title" className="font-serif text-2xl">
              Demo accounts
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              Sample accounts with made-up names. The password for each is <span className="font-semibold text-text">demo</span>. Pick one to try that role.
            </p>
            <ul className="mt-5 border-b border-line">
              {DEMO_ACCOUNTS.map((a) => (
                <li key={a.username} className="grid gap-x-6 gap-y-2 border-t border-line py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <p className="font-semibold">
                      {a.who} <span className="font-normal text-muted">({a.username})</span>
                    </p>
                    <p className="mt-0.5 text-sm text-muted">{a.does}</p>
                  </div>
                  <Button tone="line" size="sm" busy={busy === a.username} disabled={!!busy} onClick={() => void signIn(a.username, 'demo', a.username)}>
                    Sign in as {a.who.split(',')[0].toLowerCase()}
                  </Button>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] text-muted">
              More accounts: member2 (Robotics Club), mentor2 (Robotics mentor), hod (Department A).
            </p>
          </section>
        )}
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

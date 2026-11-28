import { lazy, StrictMode, Suspense, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/newsreader/opsz.css'
import '@fontsource-variable/instrument-sans'
import './index.css'
import { ApiError } from './api/errors'
import { AuthProvider, UNAUTHORIZED_EVENT, useUser } from './auth/AuthProvider'
import { RequireAuth, RequireRole } from './auth/guards'
import { canBookLecture, canRequest, isAdmin, notStudent, seesRequests } from './auth/roles'
import { ThemeProvider } from './theme/ThemeProvider'
import { ToastProvider } from './components/Toast'
import Privacy from './pages/Privacy'
import Terms from './pages/Terms'
import NotFound from './pages/NotFound'

// The landing page carries the 3D and scroll code, so it loads separately.
const LandingPage = lazy(() => import('./landing/LandingPage'))
const FramesPage = lazy(() => import('./frames/FramesPage'))
// The still renderer is a developer tool, so it is left out of the production build.
const Studio = import.meta.env.DEV ? lazy(() => import('./frames/Studio')) : null

// App pages, each in its own chunk.
const Login = lazy(() => import('./pages/Login'))
const AppLayout = lazy(() => import('./app/AppLayout').then((m) => ({ default: m.AppLayout })))
const Overview = lazy(() => import('./app/pages/Overview'))
const StudentEvents = lazy(() => import('./app/pages/StudentEvents'))
const Availability = lazy(() => import('./app/pages/Availability'))
const Bookings = lazy(() => import('./app/pages/Bookings'))
const RequestSpace = lazy(() => import('./app/pages/RequestSpace'))
const Requests = lazy(() => import('./app/pages/Requests'))
const ExtraLecture = lazy(() => import('./app/pages/ExtraLecture'))
const Notifications = lazy(() => import('./app/pages/Notifications'))
const LetterPage = lazy(() => import('./app/pages/LetterPage'))
const HistoryPage = lazy(() => import('./app/pages/HistoryPage'))
const Timetable = lazy(() => import('./app/pages/admin/Timetable'))
const Allocations = lazy(() => import('./app/pages/admin/Allocations'))
const Resources = lazy(() => import('./app/pages/admin/Resources'))
const AppNotFound = lazy(() => import('./app/pages/AppNotFound'))

/** When any call says the session has ended, the sign-in state is cleared. */
const onError = (e: unknown) => {
  if (e instanceof ApiError && e.code === 'UNAUTHORIZED') window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      // Only network trouble is worth retrying. A clear answer from the server will not change.
      retry: (count, e) => (!(e instanceof ApiError) || e.code === 'NETWORK') && count < 2,
    },
  },
})

/** Keeps the sidebar on screen while a page's code loads. */
function Page({ el }: { el: ReactNode }) {
  return <Suspense fallback={<div role="status" aria-label="Loading" className="min-h-[50svh]" />}>{el}</Suspense>
}

function AppHome() {
  const user = useUser()
  return <Page el={user.role === 'STUDENT' ? <StudentEvents /> : <Overview />} />
}

function Only({ allow, who, el }: { allow: Parameters<typeof RequireRole>[0]['allow']; who: string; el: ReactNode }) {
  return (
    <RequireRole allow={allow} who={who}>
      <Page el={el} />
    </RequireRole>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={<div className="min-h-svh bg-background" />}>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/frames" element={<FramesPage />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/login" element={<Login />} />
                  <Route element={<RequireAuth />}>
                    <Route path="/app" element={<AppLayout />}>
                      <Route index element={<AppHome />} />
                      <Route path="availability" element={<Only allow={notStudent} who="club members, faculty and admins" el={<Availability />} />} />
                      <Route path="bookings" element={<Only allow={notStudent} who="club members, faculty and admins" el={<Bookings />} />} />
                      <Route path="request" element={<Only allow={canRequest} who="club members" el={<RequestSpace />} />} />
                      <Route path="requests" element={<Only allow={seesRequests} who="club members, mentors, HODs and admins" el={<Requests />} />} />
                      <Route path="extra-lecture" element={<Only allow={canBookLecture} who="faculty and HODs" el={<ExtraLecture />} />} />
                      <Route path="notifications" element={<Page el={<Notifications />} />} />
                      <Route path="letters/:id" element={<Only allow={notStudent} who="club members, mentors, HODs and admins" el={<LetterPage />} />} />
                      <Route path="history" element={<Only allow={notStudent} who="club members, faculty and admins" el={<HistoryPage />} />} />
                      <Route path="admin/timetable" element={<Only allow={isAdmin} who="admins" el={<Timetable />} />} />
                      <Route path="admin/allocations" element={<Only allow={isAdmin} who="admins" el={<Allocations />} />} />
                      <Route path="admin/resources" element={<Only allow={isAdmin} who="admins" el={<Resources />} />} />
                      <Route path="*" element={<Page el={<AppNotFound />} />} />
                    </Route>
                  </Route>
                  {Studio && <Route path="/studio" element={<Studio />} />}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
)

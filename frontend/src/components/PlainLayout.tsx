/** Simple layout for the legal pages and the 404 page. Follows the app's light or dark theme. */
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { APP_NAME, DISCLAIMER } from '../config'
import { ThemeScope } from '../theme/ThemeProvider'

export function PlainLayout({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title}: ${APP_NAME}`
  }, [title])
  return (
    <ThemeScope className="flex flex-col">
      <header className="border-b border-line px-5 py-5 md:px-10">
        <Link to="/" className="font-serif text-[26px] leading-none">{APP_NAME}</Link>
      </header>
      <main className="mx-auto w-full max-w-[44rem] flex-1 px-5 py-12 md:py-16">{children}</main>
      <footer className="flex flex-col gap-3 border-t border-line px-5 py-6 text-sm text-muted md:flex-row md:justify-between md:px-10">
        <p>{APP_NAME}. {DISCLAIMER}</p>
        <nav aria-label="Legal" className="flex gap-6">
          <Link to="/privacy" className="underline underline-offset-4">Privacy</Link>
          <Link to="/terms" className="underline underline-offset-4">Terms</Link>
        </nav>
      </footer>
    </ThemeScope>
  )
}

/** Long-form text styles for the legal pages. */
export const prose = 'space-y-4 leading-relaxed [&_h2]:mt-10 [&_h2]:font-serif [&_h2]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5'

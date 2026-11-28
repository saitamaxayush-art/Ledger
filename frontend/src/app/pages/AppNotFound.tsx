import { LinkButton } from '../../components/LinkButton'
import { useTitle } from '../../components/ui'

export default function AppNotFound() {
  useTitle('Page not found')
  return (
    <div className="max-w-xl py-10">
      <h1 className="font-serif text-[34px] leading-tight">This page does not exist</h1>
      <p className="mt-3 text-muted">The address may be mistyped, or the page may have moved.</p>
      <div className="mt-6">
        <LinkButton to="/app">Go to your overview</LinkButton>
      </div>
    </div>
  )
}

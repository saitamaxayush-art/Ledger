import { PlainLayout } from '../components/PlainLayout'
import { LinkButton } from '../components/LinkButton'

export default function NotFound() {
  return (
    <PlainLayout title="Page not found">
      <h1 className="font-serif text-4xl">This page does not exist</h1>
      <p className="mt-4 text-muted">The address may be mistyped, or the page may have moved.</p>
      <div className="mt-8">
        <LinkButton to="/">Go to the home page</LinkButton>
      </div>
    </PlainLayout>
  )
}

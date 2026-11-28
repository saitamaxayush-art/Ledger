import { APP_NAME } from '../config'
import { PlainLayout, prose } from '../components/PlainLayout'

export default function Terms() {
  return (
    <PlainLayout title="Terms">
      <p className="rounded-[6px] border border-pending/40 bg-surface px-4 py-3 text-sm">
        Draft for a student course project. It has not been reviewed and should be checked before any real use.
      </p>
      <h1 className="mt-8 font-serif text-4xl">Terms</h1>
      <div className={`mt-6 ${prose}`}>
        <p>
          {APP_NAME} is a student course project. It is not an official VIT Pune website, and it is not run or approved by VIT Pune.
        </p>
        <h2>Demo data and letters</h2>
        <ul>
          <li>Rooms, clubs, people and bookings shown in demo mode are made up.</li>
          <li>Letters made in demo mode carry a "Demo, not an official document" watermark. They do not give permission to use any space.</li>
          <li>A booking shown here does not replace your department's own process unless the college has agreed to it.</li>
        </ul>
        <h2>Using the site</h2>
        <ul>
          <li>Use only the account given to you, and sign only letters you are allowed to sign.</li>
          <li>Do not enter false event details or book spaces you do not plan to use.</li>
          <li>Admins may remove bookings or accounts that break these rules.</li>
        </ul>
        <h2>No guarantee</h2>
        <p>
          The site may have mistakes or be unavailable. Check with the department before relying on a booking for an important event.
        </p>
        <h2>Contact</h2>
        <p>[Contact name], [Contact email]. These placeholders must be filled in before any real use.</p>
        <p className="text-sm text-muted">Last updated: [Date]</p>
      </div>
    </PlainLayout>
  )
}

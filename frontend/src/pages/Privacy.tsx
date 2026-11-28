import { APP_NAME } from '../config'
import { PlainLayout, prose } from '../components/PlainLayout'

export default function Privacy() {
  return (
    <PlainLayout title="Privacy">
      <p className="rounded-[6px] border border-pending/40 bg-surface px-4 py-3 text-sm">
        Draft for a student course project. It has not been reviewed and should be checked before any real use.
      </p>
      <h1 className="mt-8 font-serif text-4xl">Privacy</h1>
      <div className={`mt-6 ${prose}`}>
        <p>
          {APP_NAME} is a student course project for booking rooms and signing permission letters at VIT Pune. It is not an official
          VIT Pune website. This page says what the site stores and why.
        </p>
        <h2>What the site stores</h2>
        <ul>
          <li>Your account details, given by the site admin: name, role, department and the clubs you belong to or mentor.</li>
          <li>Bookings and requests you make: space, date, time, items, event details, class and subject.</li>
          <li>Permission letters, including the signature you draw when you sign one, your name, and the time you signed.</li>
          <li>Notifications about letters and bookings that involve you.</li>
          <li>Timetables uploaded by admins, which include faculty names and the classes they teach.</li>
        </ul>
        <h2>What stays in your browser</h2>
        <ul>
          <li>Your sign-in session and your light or dark theme choice, kept in your browser's local storage.</li>
          <li>In demo mode, all demo data is kept in your browser's local storage and never leaves your device. You can reset it at any time.</li>
          <li>The signature you draw on the home page stays on that page. It is not saved or sent anywhere.</li>
        </ul>
        <h2>What the site does not do</h2>
        <ul>
          <li>No analytics, advertising or tracking cookies.</li>
          <li>No third-party services. Fonts are served from this site.</li>
          <li>It never asks for your college email password.</li>
        </ul>
        <h2>Who can see your data</h2>
        <p>
          Other signed-in users see bookings for each space, so they can tell when it is free. Letters are visible to the club that
          asked, the people asked to sign, the people sent a copy, and admins.
        </p>
        <h2>Contact</h2>
        <p>
          Questions or requests to remove your data: [Contact name], [Contact email]. These placeholders must be filled in before any real use.
        </p>
        <p className="text-sm text-muted">Last updated: [Date]</p>
      </div>
    </PlainLayout>
  )
}

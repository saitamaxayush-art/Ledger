# Ledger (frontend)

Student course project. Not an official VIT Pune website.

Ledger shows which rooms are free at the campus and moves club event requests through signed permission letters: the club asks, the mentor signs (and can send it to the HOD), and the space is booked.

## Run it

```bash
npm install      # only the first time
npm run dev      # then open http://localhost:5173
```

Stop it with Ctrl + C.

Click **Sign in** and pick a demo account. Every demo account's password is `demo`.

## Demo data or the real backend

The file `.env` decides where data comes from.

- `VITE_USE_MOCK=true` (the default): the app uses sample data kept in your browser. No backend is needed. Use **Demo data, Reset demo data** in the app's sidebar to start over.
- `VITE_USE_MOCK=false`: the app calls the backend at `/api`. During development Vite forwards these calls to `http://localhost:8080`.

Restart `npm run dev` after changing `.env`.

The backend must follow [docs/API.md](docs/API.md): every endpoint, type, error code and rule is written there.

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Checks types and makes the production build in `dist/` |
| `npm run typecheck` | Checks types only |
| `npm run preview` | Serves the production build at http://localhost:4173 |
| `npm run stills` | Re-renders the 3D images in `public/stills` (keep `npm run dev` running; needs Google Chrome) |

## Where things are

| Path | Contents |
|---|---|
| `src/config.ts` | The app name and footer line |
| `src/api/` | Types, the real API client (`http.ts`), and the switch between it and the mock (`index.ts`) |
| `src/api/mock/` | The mock backend. All booking, clash, permission and approval rules live here (`rules.ts`), and all sample data is in `seed.ts` |
| `src/hooks/queries.ts` | Data hooks the pages use. They refresh availability and notifications every 5 seconds |
| `src/auth/` | Sign-in state, role checks and route protection |
| `src/theme/` | Light and dark themes for the app pages |
| `src/app/` | The signed-in app: layout and pages |
| `src/components/` | Shared UI pieces |
| `src/landing/` | The landing page, its 3D scene and scroll code |
| `src/pages/` | Sign-in, Privacy, Terms and the 404 page |
| `src/frames/` | Phase 1 review page (`/frames`) |
| `docs/API.md` | The contract for the C++ backend |

## Pages

| Address | Who | What |
|---|---|---|
| `/` | Everyone | Landing page. Add `?still` to see the version used with reduced motion or without WebGL. |
| `/login` | Everyone | Sign in, with demo accounts |
| `/app` | Signed in | Overview of what needs you |
| `/app/availability` | Signed in | Free rooms for a day and time |
| `/app/bookings` | Signed in | All bookings for a day |
| `/app/request` | Club members | Request a space for an event |
| `/app/requests` | Club members, mentors, HODs, admins | Letters waiting for you, and club requests |
| `/app/letters/:id` | People involved | A letter: sign, reject, withdraw or print |
| `/app/extra-lecture` | Faculty, HODs | Book an extra lecture, or cancel a timetabled one |
| `/app/notifications` | Signed in | Notifications |
| `/app/history` | Signed in | Record of what happened |
| `/app/admin/timetable` | Admins | Import and view the timetable |
| `/app/admin/allocations` | Admins | Items in use by time |
| `/app/admin/resources` | Admins | Add, edit and delete spaces and items |
| `/privacy`, `/terms` | Everyone | Draft legal pages with placeholders to fill in |

## Status

All five phases are built. The Privacy and Terms pages are drafts: fill in `[Contact name]`, `[Contact email]` and `[Date]` and have them reviewed before any real use.

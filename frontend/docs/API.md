# Ledger API contract

This is the contract between the Ledger frontend and the backend (to be written in C++). The frontend's mock in `src/api/mock/` follows it exactly, so the app behaves the same against either one. The TypeScript types are in `src/api/types.ts`.

## Basics

- **Base path:** `/api`. In development, Vite forwards `/api` to `http://localhost:8080`, so the backend should listen on port 8080.
- **Format:** JSON in both directions, with camelCase keys. Send `Content-Type: application/json` on requests that have a body.
- **IDs** are strings.
- **Dates** are `YYYY-MM-DD`, **times** are `HH:mm` (24-hour, Asia/Kolkata), and **timestamps** are ISO 8601, for example `2026-11-28T09:12:00.000Z`.
- **Working day:** bookings must fall between `08:00` and `18:00`. There are no lectures or bookings on Sundays.
- **Switching the frontend to the real backend:** set `VITE_USE_MOCK=false` in `.env` and restart `npm run dev`.

## Responses

Every response has the same envelope.

```json
{ "ok": true, "data": { } }
```

```json
{ "ok": false, "error": { "code": "SLOT_CLASH", "message": "Seminar Hall 1 was just taken for part of that time.", "field": "spaceId" } }
```

- `message` is shown to the user as it is, so write it in plain language and say what to do next.
- `field` is optional. When a `VALIDATION` error is about one form field, set it to that field's name (for example `title`), and the form shows the message under that field.

| Code | HTTP status | When |
|---|---|---|
| `VALIDATION` | 400 | The input is missing, malformed or breaks a rule (end time before start time, a date in the past, a bad CSV line) |
| `UNAUTHORIZED` | 401 | No token, an unknown or expired token, or a wrong username or password at login |
| `FORBIDDEN` | 403 | Signed in, but this role or person may not do this |
| `NOT_FOUND` | 404 | The ID does not exist |
| `SLOT_CLASH` | 409 | The space is held or occupied for part of the requested time |
| `ITEM_UNAVAILABLE` | 409 | Not enough of an item is free for the requested time |
| `INVALID_STATE` | 409 | The record is in the wrong state for this action (signing a rejected letter, cancelling a cancelled booking) |

When the frontend gets `UNAUTHORIZED` on any call other than login, it signs the user out and shows the sign-in page.

## Authentication

1. `POST /api/auth/login` with a username and password returns a token.
2. Send it on every other call as `Authorization: Bearer <token>`.

Usernames and passwords are issued by the admin for Ledger only. The app must never ask for a college email password.

## Types

### Enums

| Type | Values |
|---|---|
| `Role` | `CLUB_MEMBER`, `FACULTY`, `HOD`, `ADMIN` |
| `SpaceType` | `CLASSROOM`, `HALL`, `OPEN_AREA` |
| `BookingType` | `EVENT`, `EXTRA_LECTURE` |
| `BookingStatus` | `PENDING_MENTOR`, `PENDING_HOD`, `APPROVED`, `REJECTED`, `CANCELLED` |
| `AvailabilityStatus` | `FREE`, `HELD`, `OCCUPIED` |
| `Weekday` | `MON`, `TUE`, `WED`, `THU`, `FRI`, `SAT` |
| `NotificationType` | `SIGN_REQUEST`, `SIGNED`, `FORWARDED`, `APPROVED`, `REJECTED`, `CANCELLED`, `BOOKED`, `LECTURE_CANCELLED` |
| `HistoryAction` | `REQUESTED`, `SIGNED`, `FORWARDED`, `APPROVED`, `REJECTED`, `CANCELLED`, `BOOKED`, `LECTURE_CANCELLED`, `TIMETABLE_IMPORTED` |

A faculty member who mentors a club has role `FACULTY` (or `HOD`) and a non-empty `mentorOfClubIds`. There is no separate mentor role.

### Objects

```ts
User          { id, name, role: Role, department, clubIds: string[], mentorOfClubIds: string[] }
Club          { id, name, department }
Space         { id, name, type: SpaceType, building, floor: number, capacity: number }
Item          { id, name, totalQuantity: number }
ItemRequest   { itemId, quantity: number }

Booking {
  id, type: BookingType, status: BookingStatus,
  spaceId, date, startTime, endTime, title,
  requestedBy,              // user ID
  clubId?,                  // events only
  className?, subject?,     // extra lectures only
  items: ItemRequest[],     // empty for extra lectures
  letterId?,                // events only
  rejectionReason?,         // set when REJECTED
  createdAt
}

Letter          { id, bookingId, body, recipients: LetterRecipient[], signatures: Signature[], documentHash }
LetterRecipient { userId, name, step: "MENTOR" | "HOD" }
Signature       { signerId, signerName, role: Role, signedAt, imageDataUrl }

Notification  { id, userId, type: NotificationType, message, letterId?, bookingId?, read: boolean, createdAt }

TimetableEntry { id, day: Weekday, startTime, endTime, spaceId, className, subject, facultyId, cancelled? }

SpaceAvailability { spaceId, status: AvailabilityStatus, reason?, freeUntil?, bookingId? }
ItemAvailability  { itemId, available: number }

HistoryEntry { id, action: HistoryAction, actorId, actorName, bookingId?, letterId?, summary, createdAt }
```

Notes on fields:

- `Letter.body` is plain text. Paragraphs are separated by a blank line (`\n\n`).
- `Letter.documentHash` is the SHA-256 of `body`, as 64 lowercase hex characters.
- `Signature.imageDataUrl` is a PNG data URL (`data:image/png;base64,...`), at most about 400 KB.
- `TimetableEntry.cancelled` is only sent when the timetable is asked for a `date`. It is `true` when that lecture is cancelled on that date.
- `SpaceAvailability.reason` says why a space is held or occupied, for example `Lecture: SY Class A, Data Structures` or `Held: Open mic evening, waiting for signatures`.
- `SpaceAvailability.freeUntil` is only set for `FREE`: the start of the next lecture or booking that day, or `18:00`.
- `SpaceAvailability.bookingId` is set when a booking (not a lecture) causes `HELD` or `OCCUPIED`.
- `HistoryEntry.summary` is a short line for people, for example `Signed the letter for Coding night kickoff`.

## Endpoints

All endpoints except login need the Bearer token.

### Auth

| Method and path | Body | Returns | Errors |
|---|---|---|---|
| `POST /auth/login` | `{ username, password }` | `{ token, user: User }` | `UNAUTHORIZED` |
| `GET /auth/me` | | `User` | `UNAUTHORIZED` |

### People and clubs

| Method and path | Returns | Who |
|---|---|---|
| `GET /users` | `User[]` (never passwords) | Any signed-in user. The app uses it to show names. |
| `GET /clubs` | `Club[]` | Any signed-in user |

### Spaces and items

| Method and path | Body | Returns | Who |
|---|---|---|---|
| `GET /spaces` | | `Space[]`, sorted by name | Anyone signed in |
| `POST /spaces` | `{ name, type, building, floor, capacity }` | `Space` | Admin |
| `PUT /spaces/:id` | same as POST | `Space` | Admin |
| `DELETE /spaces/:id` | | `{ id }` | Admin |
| `GET /items` | | `Item[]`, sorted by name | Anyone signed in |
| `POST /items` | `{ name, totalQuantity }` | `Item` | Admin |
| `PUT /items/:id` | same as POST | `Item` | Admin |
| `DELETE /items/:id` | | `{ id }` | Admin |
| `GET /items/availability?date&start&end` | | `ItemAvailability[]` for every item | Anyone signed in |

Rules:

- Space: `name` and `building` cannot be empty; `floor` is a whole number from 0 to 20; `capacity` is a whole number above 0.
- Item: `name` cannot be empty; `totalQuantity` is a whole number, 0 or more.
- A space cannot be deleted while it has upcoming active bookings, or while the timetable uses it (`INVALID_STATE`).
- An item cannot be deleted while upcoming active bookings use it (`INVALID_STATE`).

### Availability

`GET /availability?date&start&end&type` returns `SpaceAvailability[]`, one for each space. `type` is optional and filters by `SpaceType`.

The vacancy rule for a space and a time window on a date:

1. Collect the space's **blockers** on that date:
   - timetable lectures on that weekday that are **not cancelled** for that date (they count as occupied)
   - bookings with status `APPROVED` (occupied)
   - bookings with status `PENDING_MENTOR` or `PENDING_HOD` (held)
   - `REJECTED` and `CANCELLED` bookings do not block anything
2. If an occupying blocker overlaps the window, the space is `OCCUPIED`. Otherwise, if a holding blocker overlaps, it is `HELD`. Otherwise it is `FREE`.
3. Two ranges overlap when `aStart < bEnd` and `bStart < aEnd`. A booking ending at 14:00 does not clash with one starting at 14:00.
4. For a `FREE` space, `freeUntil` is the start of the next blocker that begins at or after the window's end, or `18:00`.

The frontend asks for availability every 5 seconds while a page shows it.

### Bookings

| Method and path | Body | Returns |
|---|---|---|
| `GET /bookings?date&clubId&mine&type&status&awaiting` | | `Booking[]`, sorted by date then start time |
| `GET /bookings/:id` | | `Booking` |
| `POST /bookings/event` | see below | `{ booking: Booking, letter: Letter }` |
| `POST /bookings/extra-lecture` | see below | `Booking` |
| `POST /bookings/:id/cancel` | `{}` | `Booking` |

Query filters for `GET /bookings`. All are optional and combine with AND:

- `date`: only that date
- `clubId`: only that club's events
- `mine=true`: only bookings made by the signed-in user
- `type`: `EVENT` or `EXTRA_LECTURE`
- `status`: one `BookingStatus`
- `awaiting=me`: only bookings whose letter is waiting for the signed-in user's signature. That is `PENDING_MENTOR` for a club the user mentors, or `PENDING_HOD` for a club in the HOD's department.

Every signed-in user can list bookings, because people need to see why a room is taken.

#### Event request: `POST /bookings/event`

```json
{
  "clubId": "club-coding",
  "title": "Coding night kickoff",
  "purpose": "a welcome session for new members, with short talks",
  "spaceId": "s-hall1",
  "date": "2026-12-04",
  "startTime": "14:00",
  "endTime": "16:00",
  "items": [{ "itemId": "i-mic", "quantity": 2 }]
}
```

Checks, in this order:

1. The user's role is `CLUB_MEMBER` (`FORBIDDEN`) and they belong to `clubId` (`FORBIDDEN`).
2. `title` is 3 to 80 characters and `purpose` is 10 to 400 (`VALIDATION`, with `field`).
3. The space exists, and the times are valid: within 08:00 to 18:00, end after start, not in the past, not a Sunday (`VALIDATION`).
4. The club has at least one mentor (`VALIDATION`).
5. Each item exists, has a whole-number quantity, and has enough free for the window (`ITEM_UNAVAILABLE`). Free means `totalQuantity` minus what overlapping active bookings already use.
6. The space is `FREE` for the window (`SLOT_CLASH`).

On success:

- The booking is created with status `PENDING_MENTOR`, so it **holds** the slot straight away.
- A letter is created. Its `body` is written by the server, and its `recipients` are every mentor of the club, with step `MENTOR`.
- Each mentor gets a `SIGN_REQUEST` notification, and a `REQUESTED` history entry is added.

#### Extra lecture: `POST /bookings/extra-lecture`

```json
{ "className": "SY Class A", "subject": "Data Structures", "spaceId": "s-a101", "date": "2026-12-04", "startTime": "11:00", "endTime": "12:00" }
```

- Only `FACULTY` or `HOD` (`FORBIDDEN`).
- `className` and `subject` cannot be empty. The space must be a `CLASSROOM`. Time rules are the same as for events.
- Clash check as above (`SLOT_CLASH`).
- It is booked straight away: status `APPROVED`, no letter, `title` set to `Extra lecture: <subject>`. A `BOOKED` history entry is added.

#### Cancel: `POST /bookings/:id/cancel`

- Only the person who made the booking, or an admin (`FORBIDDEN`).
- Only while the status is `PENDING_MENTOR`, `PENDING_HOD` or `APPROVED`, and the date is today or later (`INVALID_STATE`).
- The status becomes `CANCELLED` and the slot is released. Everyone on the letter and the requester (apart from the person cancelling) get a `CANCELLED` notification.

### Letters and signing

| Method and path | Body | Returns |
|---|---|---|
| `GET /letters/:id` | | `Letter` |
| `POST /letters/:id/sign` | `{ signatureImage, forwardToHod }` | `Letter` |
| `POST /letters/:id/reject` | `{ reason }` | `Letter` |

Who can read a letter: admins, the requester, members of the club, mentors of the club, and the HOD of the club's department. Anyone else gets `FORBIDDEN`.

Signing and rejecting follow the approval flow:

```
club member requests ──> PENDING_MENTOR ── mentor signs ─────────────────────> APPROVED
                              │                │
                              │                └─ signs + forwardToHod ──> PENDING_HOD ── HOD signs ──> APPROVED
                              │                                                │
                              └── mentor rejects ──> REJECTED                  └── HOD rejects ──> REJECTED
```

`POST /letters/:id/sign`:

1. The booking must be `PENDING_MENTOR` or `PENDING_HOD` (`INVALID_STATE`).
2. The user must be the one it is waiting for: a mentor of the club at `PENDING_MENTOR`, or the club department's HOD at `PENDING_HOD` (`FORBIDDEN`).
3. `signatureImage` must be a PNG data URL (`VALIDATION`, field `signatureImage`).
4. A `Signature` is added.
5. If the status was `PENDING_MENTOR` and `forwardToHod` is true:
   - the status becomes `PENDING_HOD`
   - the HOD is added to `recipients` with step `HOD`
   - the HOD gets `SIGN_REQUEST`, and the requester gets `FORWARDED`
   - if the department has no HOD, return `VALIDATION` with field `forwardToHod`
6. Otherwise the status becomes `APPROVED`. The space is now booked, and the requester and earlier signers get `APPROVED`.

`forwardToHod` is ignored when the HOD signs.

`POST /letters/:id/reject`:

- Same state and permission checks as signing.
- `reason` is 5 to 400 characters (`VALIDATION`, field `reason`).
- The status becomes `REJECTED`, `rejectionReason` is set, and the slot is released. The requester and earlier signers get `REJECTED`.

### Timetable

| Method and path | Body | Returns | Who |
|---|---|---|---|
| `GET /timetable?date&spaceId` | | `TimetableEntry[]` | Anyone signed in |
| `POST /timetable/import` | `{ csv }` | `{ imported: number }` | Admin |
| `POST /timetable/:id/cancel` | `{ date }` | `TimetableEntry` (with `cancelled: true`) | The lecture's faculty member, or an admin |

`GET /timetable`:

- Without `date`, it returns the whole weekly timetable.
- With `date`, it returns that weekday's lectures, each with `cancelled` set. Sundays return an empty list.

`POST /timetable/import` takes the CSV text as a JSON string and **replaces** the whole timetable. It also clears every single-day cancellation. The first line must be exactly:

```
day,startTime,endTime,spaceId,className,subject,facultyId
```

For example:

```
day,startTime,endTime,spaceId,className,subject,facultyId
MON,09:00,10:00,s-a101,SY Class A,Data Structures,u-faculty
MON,10:00,11:00,s-a101,SY Class A,"Object Oriented Programming, Theory",u-mentor
```

Each line must have seven columns. Fields that contain commas go in double quotes. Any of these returns `VALIDATION` with the line number in the message, for example `Line 7: no space has the ID "s-x9".`:

- the day is not one of `MON` to `SAT`
- the times are invalid, or the end is not after the start
- the space ID or faculty ID does not exist
- the class or subject is empty
- two lines use the same space at overlapping times on the same day

`POST /timetable/:id/cancel` cancels one lecture on one date, which frees the room for that slot.

- The date must fall on the lecture's weekday and must not be in the past (`VALIDATION`).
- Cancelling the same date twice returns `INVALID_STATE`.
- If an admin cancels someone else's lecture, that faculty member gets a `LECTURE_CANCELLED` notification.

### Notifications

| Method and path | Returns |
|---|---|
| `GET /notifications` | The signed-in user's `Notification[]`, newest first |
| `POST /notifications/:id/read` | The updated `Notification`. `NOT_FOUND` if it is not the user's. |

The frontend asks for notifications every 5 seconds.

### History

`GET /history` returns `HistoryEntry[]`, newest first:

- **Admins** see every entry.
- **Everyone else** sees entries they made, plus entries about bookings they can see. For events, that follows the same rule as reading the letter. For extra lectures, it means bookings they made.

History entries are never edited or deleted.

## Demo accounts (mock only)

The mock in `src/api/mock/seed.ts` has these accounts. All of them use the password `demo`. Every name is a placeholder.

| Username | Role | Notes |
|---|---|---|
| `member` | Club member | Coding Club and Music Club |
| `member2` | Club member | Robotics Club |
| `mentor` | Faculty | Mentor of Coding Club and Music Club, Department A |
| `mentor2` | Faculty | Mentor of Robotics Club, Department B |
| `faculty` | Faculty | Not a mentor; teaches lectures |
| `hod` | HOD | Department A |
| `hod2` | HOD | Department B |
| `admin` | Admin | |

The mock keeps its data in the browser's localStorage under `ledger.mockdb`. The "Reset demo data" button in the app restores the starting data. In the app's "Demo data" menu you can also make the next request fail with any error code, to see how each error looks.

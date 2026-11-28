# Ledger C++17 Backend

A C++17 MVC backend for **Ledger** (VIT Pune room/space booking & signed-permission system), built to match `frontend/docs/API.md` and `frontend/src/api/http.ts`.

## Architecture (MVC + OOP)

```
backend/
  seed/                  Committed seed JSON files (users, clubs, spaces, items, timetable)
  scripts/               API smoke-test script (test_api.ps1)
  src/
    models/              Domain entities, IRepository<T>, JsonRepository<T>, LedgerDomain rules (no HTTP)
    controllers/         BaseController + concrete REST controllers (no direct file/SQL I/O)
    views/               JsonView envelope serializer ({ ok, data } / { ok, error })
    routes/              Router (CORS + polymorphic controller registration)
    utils/               Config, DateTime (IST), Crypto (salted SHA-256 + tokens), Exceptions, Seeder
    main.cpp             Entry point — wires dependencies and starts server on port 8080
  CMakeLists.txt         C++17 build using FetchContent (cpp-httplib, nlohmann/json, PicoSHA2)
```

### Storage Choice
Uses **JSON files in `/data`** via `nlohmann::json` and a generic `JsonRepository<T>` implementing `IRepository<T>`, with `std::mutex` thread-safety and atomic temp-file + rename writes. `/data` is gitignored; `backend/seed/` holds the committed seed data.

### OOP Concepts Used
- **Abstraction**: `IRepository<T>` (pure virtual CRUD), `User` (pure virtual `role()`), `BaseController` (pure virtual `registerRoutes()`).
- **Inheritance & Polymorphism**: `ClubMemberUser`, `FacultyUser`, `HodUser`, `AdminUser` override virtual permission checks; concrete controllers override `registerRoutes()` and are stored via `std::unique_ptr<BaseController>`.
- **Encapsulation**: Private members with validated setters in `Space`, `Item`, `Booking`, `Letter`, `Config`.
- **Templates**: `IRepository<T>` and `JsonRepository<T>`.
- **Operator Overloading**: `Space::operator<`, `Item::operator<`, `Booking::operator<`, `TimetableEntry::operator<`.
- **Custom Exceptions**: `AppException` hierarchy (`ValidationException`, `UnauthorizedException`, `ForbiddenException`, `NotFoundException`, `BookingConflictException`, `ItemUnavailableException`, `InvalidStateException`).

## Class Diagram

```mermaid
classDiagram
    class IRepository~T~ {
        <<interface>>
        +findAll()* vector~T~
        +findById(id)* optional~T~
        +save(entity)* void
        +remove(id)* bool
        +replaceAll(items)* void
    }
    class JsonRepository~T~ {
        -filePath_ string
        -mutex_ mutex
        +findAll() vector~T~
        +findById(id) optional~T~
        +save(entity) void
        +remove(id) bool
        +replaceAll(items) void
    }
    IRepository <|.. JsonRepository

    class User {
        <<abstract>>
        -id_ string
        -username_ string
        -passwordHash_ string
        -role()* Role
        +canRequestEventFor(clubId) bool
        +canBookExtraLecture() bool
        +canManageResources() bool
        +canSignAsMentorFor(clubId) bool
        +canSignAsHodFor(dept) bool
    }
    class ClubMemberUser
    class FacultyUser
    class HodUser
    class AdminUser
    User <|-- ClubMemberUser
    User <|-- FacultyUser
    User <|-- HodUser
    User <|-- AdminUser

    class BaseController {
        <<abstract>>
        #domain_ shared_ptr~LedgerDomain~
        +registerRoutes(server)* void
    }
    class AuthController
    class UserClubController
    class SpaceController
    class ItemController
    class BookingController
    class LetterController
    class TimetableController
    class NotificationHistoryController
    BaseController <|-- AuthController
    BaseController <|-- UserClubController
    BaseController <|-- SpaceController
    BaseController <|-- ItemController
    BaseController <|-- BookingController
    BaseController <|-- LetterController
    BaseController <|-- TimetableController
    BaseController <|-- NotificationHistoryController

    class Space
    class Item
    class Booking
    class Letter
    class TimetableEntry
    class Notification
    class HistoryEntry
    class LedgerDomain
    LedgerDomain o-- IRepository
```

## Build & Run (Windows)

Prerequisites: CMake 3.16+ and a C++17 compiler (MinGW-w64 GCC 11+ or Visual Studio 2022).

```powershell
# From repository root: e:\OOP CP\Ledger
cmake -S backend -B backend/build -G Ninja
cmake --build backend/build
./backend/build/ledger_server.exe
```

*(If using Visual Studio instead of Ninja: `cmake -S backend -B backend/build` then `cmake --build backend/build --config Release` and run `.\backend\build\Release\ledger_server.exe`.)*

### Environment Variables (Optional)
- `LEDGER_PORT` (default `8080`)
- `LEDGER_DATA_DIR` (default `data`)
- `LEDGER_SEED_DIR` (default `backend/seed`)
- `LEDGER_TOKEN_SECRET` (optional signing secret; random ephemeral secret generated if unset)
- `LEDGER_CORS_ORIGINS` (comma-separated allowed origins)

### Connecting the Frontend
In `frontend/.env`, set:
```env
VITE_USE_MOCK=false
```
Then restart `npm run dev` in `/frontend`. Vite proxies `/api` to `http://localhost:8080`.

## API Endpoints

All endpoints except `POST /api/auth/login` and `GET /api/health` require `Authorization: Bearer <token>`.

| Method & Path | Purpose | Example Request |
|---|---|---|
| `POST /api/auth/login` | Sign in & get token | `curl -X POST http://localhost:8080/api/auth/login -H "Content-Type: application/json" -d '{"username":"member","password":"demo"}'` |
| `GET /api/auth/me` | Current user profile | `curl http://localhost:8080/api/auth/me -H "Authorization: Bearer $TOKEN"` |
| `GET /api/users` | List users (no passwords) | `curl http://localhost:8080/api/users -H "Authorization: Bearer $TOKEN"` |
| `POST /api/users` | *(Extra, Admin)* Create user | `{"username":"u2","password":"secret","name":"New User","role":"CLUB_MEMBER","department":"Department A","clubIds":["club-coding"]}` |
| `GET /api/clubs` | List clubs | `curl http://localhost:8080/api/clubs -H "Authorization: Bearer $TOKEN"` |
| `GET /api/spaces` | List spaces sorted by name | `curl http://localhost:8080/api/spaces -H "Authorization: Bearer $TOKEN"` |
| `POST /api/spaces` | *(Admin)* Create space | `{"name":"Lab 1","type":"CLASSROOM","building":"Building A","floor":2,"capacity":40}` |
| `PUT /api/spaces/:id` | *(Admin)* Update space | `{"name":"Lab 1","type":"CLASSROOM","building":"Building A","floor":2,"capacity":45}` |
| `DELETE /api/spaces/:id` | *(Admin)* Delete space | `curl -X DELETE http://localhost:8080/api/spaces/s-1 -H "Authorization: Bearer $TOKEN"` |
| `GET /api/items` | List items sorted by name | `curl http://localhost:8080/api/items -H "Authorization: Bearer $TOKEN"` |
| `POST /api/items` | *(Admin)* Create item | `{"name":"Laser Pointer","totalQuantity":5}` |
| `PUT /api/items/:id` | *(Admin)* Update item | `{"name":"Laser Pointer","totalQuantity":8}` |
| `DELETE /api/items/:id` | *(Admin)* Delete item | `curl -X DELETE http://localhost:8080/api/items/i-1 -H "Authorization: Bearer $TOKEN"` |
| `GET /api/items/availability` | Free item counts for slot | `GET /api/items/availability?date=2026-12-04&start=14:00&end=16:00` |
| `GET /api/availability` | Space availability for slot | `GET /api/availability?date=2026-12-04&start=14:00&end=16:00&type=HALL` |
| `GET /api/bookings` | List/filter bookings | `GET /api/bookings?mine=true` or `?awaiting=me` |
| `GET /api/bookings/:id` | Get one booking | `GET /api/bookings/b-1` |
| `POST /api/bookings/event` | Request event + generate letter | `{"clubId":"club-coding","title":"Tech Talk","purpose":"A talk on modern C++ design","spaceId":"s-hall1","date":"2026-12-04","startTime":"14:00","endTime":"16:00","items":[{"itemId":"i-mic","quantity":2}]}` |
| `POST /api/bookings/extra-lecture` | *(Faculty/HOD)* Book lecture | `{"className":"SY Class A","subject":"OOP","spaceId":"s-a101","date":"2026-12-04","startTime":"11:00","endTime":"12:00"}` |
| `POST /api/bookings/:id/cancel` | Cancel booking | `POST /api/bookings/b-1/cancel` |
| `GET /api/letters/:id` | View permission letter | `GET /api/letters/l-1` |
| `POST /api/letters/:id/sign` | Sign (and optionally forward) | `{"signatureImage":"data:image/png;base64,...","forwardToHod":false}` |
| `POST /api/letters/:id/reject` | Reject letter with reason | `{"reason":"Hall reserved for exams."}` |
| `GET /api/timetable` | Weekly or date timetable | `GET /api/timetable?date=2026-12-04` |
| `POST /api/timetable/import` | *(Admin)* Replace via CSV | `{"csv":"day,startTime,endTime,spaceId,className,subject,facultyId\n..."}` |
| `POST /api/timetable/:id/cancel` | Cancel lecture on date | `{"date":"2026-12-04"}` |
| `GET /api/notifications` | User's notifications | `GET /api/notifications` |
| `POST /api/notifications/:id/read` | Mark notification read | `POST /api/notifications/n-1/read` |
| `GET /api/history` | Audit history | `GET /api/history` |

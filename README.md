# CSI Event Registration & Attendance Portal

A full-stack web portal where students register for college CSI chapter events, and admins (organizers) create events, manage registrations, mark attendance, export registrant lists and see an attendance dashboard.

## 🔗 Live demo

| | Link |
|---|---|
| **Web app** | **https://csi-event-portal.vercel.app** |
| **API docs (Swagger)** | https://csi-event-portal.onrender.com/docs |

> The backend runs on Render's free plan, so the first request after a period of inactivity can take about 50 seconds while the server wakes up.

**Hosting:** Vercel (React frontend) · Render (FastAPI backend) · TiDB Cloud (MySQL-compatible database)

---

## Screenshots

**Login**
![Login page](docs/screenshots/login.jpg)

**Admin dashboard:** totals, plus registrations vs attendance per event (computed with SQL `GROUP BY`)
![Admin dashboard](docs/screenshots/dashboard.jpg)

**Dashboard chart and table:** hover a bar to see the attendance rate
![Dashboard chart](docs/screenshots/dashboard-chart.jpg)

**Manage events:** create, edit and delete events with seat limits
![Manage events](docs/screenshots/manage-events.jpg)

**Registrants:** mark attendance and export to CSV
![Registrants](docs/screenshots/registrants.jpg)

---

## Features

**Students:** sign up, log in and log out · browse upcoming events with live seats-left · open an event's details pop-up with a live countdown and seats meter · register or cancel · "My registrations" page with upcoming and past events and attendance status.

**Everyone:** light/dark mode toggle in the navbar (remembers your choice and follows your device setting the first time).

**Admins:** create, edit and delete events with a seat limit · view the registrants for each event · mark or unmark attendance · export registrants as CSV · dashboard with registrations and attendance rate per event (SQL `GROUP BY`) drawn with Recharts.

**Business rules enforced by the API** (not just hidden in the UI):

| Rule | How it's enforced | Response |
|---|---|---|
| No double registration | Check + DB `UNIQUE(user_id, event_id)` | 409 |
| No registration when full | Count vs `seat_limit` inside a row lock | 409 |
| No registration for past events | `event_date <= now` check | 400 |
| Admin-only actions | `require_admin` dependency | 403 |
| Students only see/cancel their own registrations | Queries filtered by `current_user.id`; other users' ids return 404 | 404 |
| Password ≥ 8 characters | Pydantic `Field(min_length=8)` | 422 with a readable message |

---

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React (Vite), Tailwind CSS v4, React Router, Axios, Recharts |
| Backend | FastAPI, SQLAlchemy 2.0, Pydantic v2 |
| Auth | JWT (PyJWT) + bcrypt, role-based (student / admin) |
| Database | SQLite (local) → MySQL / TiDB Cloud via `DATABASE_URL` |
| Tests | pytest + FastAPI TestClient (20 tests) |
| Deploy | Vercel (frontend), Render (backend), TiDB Cloud Serverless (DB) |

---

## Folder structure

```
csi-event-portal/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app, CORS, error handler, routers
│   │   ├── config.py         # reads env variables (no secrets in code)
│   │   ├── database.py       # engine, session, Base, get_db dependency
│   │   ├── models.py         # User, Event, Registration tables
│   │   ├── schemas.py        # Pydantic request/response models
│   │   ├── auth.py           # bcrypt, JWT, get_current_user, require_admin
│   │   ├── create_admin.py   # CLI to create/promote an admin
│   │   └── routers/
│   │       ├── auth.py           # /auth/register, /auth/login, /auth/me
│   │       ├── events.py         # /events CRUD + pagination
│   │       ├── registrations.py  # register, cancel, my list, registrants, attendance, CSV
│   │       └── admin.py          # /admin/stats (GROUP BY)
│   ├── tests/                # pytest suite
│   ├── requirements.txt
│   ├── pytest.ini
│   ├── .python-version
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/              # client.js (Axios + interceptors), services.js
│   │   ├── context/          # AuthContext.jsx
│   │   ├── components/       # Navbar, ProtectedRoute, EventCard, EventForm, Pagination, Feedback
│   │   ├── pages/            # Login, Register, Events, MyRegistrations
│   │   │   └── admin/        # Dashboard, AdminEvents, EventForm, Registrants
│   │   ├── utils.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vercel.json           # SPA rewrite so /admin/... works on refresh
│   ├── package.json
│   └── .env.example
├── render.yaml               # optional Render Blueprint
└── README.md
```

---

## Database schema

```
users                         events                          registrations
─────────────────────         ─────────────────────────       ─────────────────────────────
id            PK              id           PK                 id             PK
name          varchar(100)    title        varchar(200)       user_id        FK → users.id   (CASCADE)
email         varchar(255) UQ description  text               event_id       FK → events.id  (CASCADE)
password_hash varchar(255)    venue        varchar(200)       attended       bool, default false
role          'student'|'admin' event_date datetime (UTC)     registered_at  datetime (UTC)
created_at    datetime        seat_limit   int (> 0)          UNIQUE (user_id, event_id)
                              created_by   FK → users.id
                              created_at   datetime

users 1 ──< registrations >── 1 events        users(admin) 1 ──< events (created_by)
```

All datetimes are stored in **UTC**. The API returns them with a `Z` suffix and the browser shows them in local time (IST for you).

---

## API overview

Interactive docs: **`/docs`** (Swagger UI). Click **Authorize** and paste the `access_token` from `/auth/login`.

| Method | Path | Who | Success | Notes |
|---|---|---|---|---|
| POST | `/auth/register` | public | 201 | always creates a **student** |
| POST | `/auth/login` | public | 200 | returns `{access_token, token_type, user}` |
| GET | `/auth/me` | logged in | 200 | current user |
| GET | `/events?page=1&size=9&upcoming=true` | logged in | 200 | paginated `{items,total,page,size,pages}` with `seats_left` |
| GET | `/events/{id}` | logged in | 200 | 404 if missing |
| POST | `/events` | admin | 201 | date must be in the future |
| PATCH | `/events/{id}` | admin | 200 | partial update; seat limit can't go below current registrations (409) |
| DELETE | `/events/{id}` | admin | 204 | also deletes its registrations |
| POST | `/events/{id}/registrations` | student | 201 | 409 duplicate/full, 400 past event |
| GET | `/registrations/me` | logged in | 200 | only your own |
| DELETE | `/registrations/{id}` | owner | 204 | 404 if not yours; 400 after the event starts |
| GET | `/events/{id}/registrations` | admin | 200 | registrant list |
| PATCH | `/registrations/{id}/attendance` | admin | 200 | body `{ "attended": true }` |
| GET | `/events/{id}/registrations/export` | admin | 200 | `text/csv` download |
| GET | `/admin/stats` | admin | 200 | per-event registrations, attended, rate |
| GET | `/health` | public | 200 | used by Render health checks |

Error format is always `{"detail": "Human readable message"}`, including 422 validation errors.

---

## Local setup

Prerequisites: **Python 3.11+** and **Node.js 20.19+**.

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate      macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env            # Windows: copy .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(48))"
# paste the output as JWT_SECRET in .env

uvicorn app.main:app --reload
```

Open http://localhost:8000/docs. A `csi_portal.db` SQLite file is created automatically.

### 2. Create an admin

Public sign-up only creates students, so admins are created from the command line:

```bash
cd backend
python -m app.create_admin --name "CSI Admin" --email admin@college.edu
# prompts for a password; running it for an existing email promotes that user to admin
```

### 3. Run the tests

```bash
cd backend
pytest -v
```

The tests use a separate in-memory SQLite database, so your dev data is never touched.

### 4. Frontend

```bash
cd frontend
npm install
cp .env.example .env            # VITE_API_URL=http://localhost:8000
npm run dev
```

Open http://localhost:5173.

### Environment variables

| Where | Variable | Example | Purpose |
|---|---|---|---|
| backend | `JWT_SECRET` | 64 random chars | signs tokens (**required**) |
| backend | `DATABASE_URL` | `sqlite:///./csi_portal.db` | DB connection |
| backend | `FRONTEND_ORIGIN` | `http://localhost:5173,https://x.vercel.app` | CORS allow-list (comma-separated) |
| backend | `ACCESS_TOKEN_EXPIRE_MINUTES` | `120` | token lifetime |
| frontend | `VITE_API_URL` | `https://csi-portal-api.onrender.com` | backend base URL |

---

## Deployment (about 20 minutes, all free tiers)

Render's free disk is wiped on every redeploy or restart, so **SQLite would lose all data in production**. Use TiDB Cloud (free, MySQL-compatible) for the deployed database.

### Step 0: Push to GitHub
```bash
git init && git add . && git commit -m "CSI event portal"
git branch -M main
git remote add origin https://github.com/<you>/csi-event-portal.git
git push -u origin main
```
Check that `.env` files were **not** committed (`.gitignore` excludes them).

### Step 1: Database on TiDB Cloud
1. Sign up at https://tidbcloud.com and create a **Serverless** cluster (free).
2. Click **Connect** and choose **Connect With: SQLAlchemy** and **PyMySQL**. Generate a password.
3. In the SQL editor (or Chat2Query) run: `CREATE DATABASE csi_portal;`
4. Build your URL (one line):
   ```
   mysql+pymysql://<USER>:<PASSWORD>@<HOST>:4000/csi_portal?ssl_verify_cert=true&ssl_verify_identity=true&ssl_ca=/etc/ssl/certs/ca-certificates.crt
   ```
   If your password contains `@ : / ? #`, URL-encode it (for example, `@` becomes `%40`).

### Step 2: Backend on Render
1. https://render.com → **New → Web Service** → connect your GitHub repo.
2. Settings:
   - **Root Directory:** `backend`
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Instance type:** Free
   - **Health Check Path** (Advanced): `/health`
3. Environment variables:
   - `PYTHON_VERSION` = `3.12.8`
   - `JWT_SECRET` = a fresh random string (not the same as your local one)
   - `DATABASE_URL` = the TiDB URL from step 1
   - `FRONTEND_ORIGIN` = `http://localhost:5173` for now (you'll update it in step 4)
4. Deploy, then open `https://<service>.onrender.com/docs`. Tables are created on startup.

(Alternatively, use **New → Blueprint** with the included `render.yaml`.)

### Step 3: Create the production admin
Render's free plan has no shell, so run the script **on your laptop** against the production database:
```bash
cd backend
# macOS/Linux:
DATABASE_URL="<TiDB URL>" JWT_SECRET=any-value python -m app.create_admin --name "CSI Admin" --email admin@college.edu
# Windows PowerShell:
$env:DATABASE_URL="<TiDB URL>"; $env:JWT_SECRET="any-value"; python -m app.create_admin --name "CSI Admin" --email admin@college.edu
```
On Windows, `/etc/ssl/certs/ca-certificates.crt` doesn't exist. For this one local command, replace the `ssl_ca=...` part with the path printed by `python -c "import certifi; print(certifi.where())"` (`pip install certifi` if needed).

### Step 4: Frontend on Vercel
1. https://vercel.com → **Add New → Project** → import the repo.
2. **Root Directory:** `frontend` (Vercel detects Vite automatically).
3. Environment variable: `VITE_API_URL` = `https://<service>.onrender.com` (no trailing slash).
4. Deploy and copy your URL, e.g. `https://csi-events.vercel.app`.
5. Back in Render, set `FRONTEND_ORIGIN` = `https://csi-events.vercel.app` (add `,http://localhost:5173` if you still develop locally). Render redeploys automatically.

`vercel.json` rewrites every path to `index.html`, so refreshing `/admin/dashboard` doesn't return a 404.

### Common deployment problems
| Symptom | Fix |
|---|---|
| Browser console shows a **CORS error** | `FRONTEND_ORIGIN` must exactly match the Vercel URL: `https`, no trailing slash |
| First request takes ~50 s | Render free instances sleep after 15 min idle; the UI waits up to 60 s |
| `Missing required environment variable JWT_SECRET` | Set it in Render → Environment |
| SSL / `Access denied` from TiDB | Check user, password (URL-encoded) and that the `ssl_*` params are present |
| Vercel calls `localhost:8000` | `VITE_API_URL` is baked in at build time, so set it and **redeploy** |

---

## Design decisions (interview notes)

- **FastAPI dependencies for auth.** `get_current_user` decodes the JWT and loads the user. `require_admin` builds on it. Each route declares what it needs in its signature, so authorization is visible and can't be forgotten in the middle of a function.
- **Role is read from the database, not trusted from the token.** Demoting an admin takes effect immediately, without waiting for the token to expire.
- **bcrypt directly instead of passlib.** passlib is unmaintained and breaks with recent bcrypt versions. Passwords are capped at 72 bytes because bcrypt silently ignores anything longer.
- **Business rules in the API, with the DB as the last line of defence.** The UI hides buttons for convenience only. The API checks every rule, and the `UNIQUE(user_id, event_id)` constraint stops a double-click race that slips past the first check.
- **Seat-limit race condition.** Registration does `SELECT ... FOR UPDATE` on the event row, so on MySQL/TiDB two students can't both take the last seat. SQLite serialises writes on its own.
- **404 instead of 403 for other people's registrations.** This avoids revealing that a registration id exists (data isolation).
- **No "seats_left" column.** The value is calculated from `COUNT(registrations)` so it can never drift out of sync.
- **Stats in SQL.** `LEFT JOIN` + `GROUP BY` + `SUM(CASE WHEN attended ...)` runs in one query, and events with zero registrations still appear.
- **UTC everywhere.** Render servers run in UTC and users are in IST. Storing UTC and converting in the browser avoids "the event shows 5½ hours off" bugs.
- **JWT in memory + localStorage, as required.** The trade-off is that localStorage is readable by JavaScript, so an XSS bug could steal the token. React escapes output by default, which reduces that risk. An httpOnly cookie is the more secure alternative but needs CSRF protection.
- **Axios interceptors.** One place attaches the token and one place handles 401 (auto-logout), instead of repeating that logic on every page.
- **Dark mode with one CSS block.** Tailwind v4 colours are CSS variables, so a `.dark` class re-maps the palette for the whole app. No `dark:` classes were needed in each component, so the feature touched only 3 files.
- **Live countdown.** The details pop-up re-renders only the countdown every second (`setInterval` with cleanup), so the rest of the page doesn't re-render.
- **CSV formula-injection guard.** A student named `=HYPERLINK(...)` would execute in Excel, so cells starting with `= + - @` are prefixed with `'`.
- **Readable validation errors.** A custom handler turns Pydantic's error list into one sentence, so the frontend can show `detail` directly.
- **`create_all` instead of Alembic.** This keeps a one-week project simple. For a real product, Alembic migrations would be the next step.

## Assumptions I made

1. Public sign-up creates **students only**; admins are created with `app/create_admin.py` (otherwise anyone could make themselves an admin).
2. Admins **cannot register** for events (403). The admin account is an organizer account.
3. Any admin can manage any event, not only the events they created.
4. Students can't cancel once an event has started, so attendance records stay intact.
5. An admin can't reduce the seat limit below the number already registered (409).
6. Deleting an event deletes its registrations (with a confirmation in the UI).
7. Students see upcoming events only; admins can see past events too (`upcoming=false`).
8. Attendance can be marked at any time (organizers may mark at the door before the start time).

---

## Manual test checklist

**Auth**
- [ ] Sign up with a 7-character password: a clear error is shown
- [ ] Sign up twice with the same email: "account already exists"
- [ ] Wrong password: "Incorrect email or password"
- [ ] Refresh the page while logged in: you stay logged in
- [ ] Clear `csi_token` in DevTools → Application → Local Storage, then click anything: you're sent to login
- [ ] Logged-in student visits `/admin/dashboard`: redirected to `/events`
- [ ] Logged-out user visits `/my-registrations`: redirected to login, then back after logging in

**Student**
- [ ] Event cards show seats left and a fill bar; pagination appears after 9 events
- [ ] Register: the button changes to "You're registered" and seats left drops by 1
- [ ] Cancel from the events page and from My registrations
- [ ] Event with 1 seat: student A registers, then student B sees "Event full"
- [ ] Call `POST /events/{id}/registrations` twice in `/docs`: 409
- [ ] Student B can't cancel student A's registration id via `/docs`: 404

**Admin**
- [ ] Create an event with a past date: error shown
- [ ] Edit an event, reducing the seat limit below current registrations: error shown
- [ ] Delete an event that has registrations: confirmation, then it disappears from the student's list
- [ ] Registrants page: tick attendance, refresh, and the tick persists
- [ ] Export CSV: the file opens in Excel with the correct rows
- [ ] Dashboard: the chart and table match the registrants pages; empty state shows with no events

**Dark mode and event details**
- [ ] Click 🌙 in the navbar: every page turns dark, including the dashboard chart; refresh and it stays dark
- [ ] Click **Details** on an event: the pop-up shows a countdown that ticks every second and a seats meter
- [ ] Press Esc or click outside the pop-up: it closes
- [ ] Register from inside the pop-up: the seats meter updates immediately

**Responsive and errors**
- [ ] DevTools mobile view (375 px): the hamburger menu works and tables scroll sideways
- [ ] Stop the backend and reload a page: "Cannot reach the server" with a Try again button
- [ ] Swagger `/docs` loads in production

---

## Build phases (how the code maps to the plan)

| Phase | Files |
|---|---|
| 1. Backend foundation | `config.py`, `database.py`, `models.py`, `schemas.py`, `auth.py`, `routers/auth.py`, `create_admin.py` |
| 2. Event CRUD | `routers/events.py` |
| 3. Registrations, attendance, stats, CSV, tests | `routers/registrations.py`, `routers/admin.py`, `tests/` |
| 4. React auth | `api/`, `context/AuthContext.jsx`, `LoginPage`, `RegisterPage`, `ProtectedRoute` |
| 5. Student and admin pages | `pages/`, `pages/admin/` (except the dashboard), `EventCard`, `EventForm` |
| 6. Dashboard and polish | `DashboardPage.jsx`, `Feedback.jsx`, `Navbar.jsx` |
| 7. Deployment | `render.yaml`, `vercel.json`, this README |

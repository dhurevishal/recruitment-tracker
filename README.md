# 🎯 RecruitTrack — Recruitment Tracker MVP

Full-stack recruitment pipeline tracker: React + Node.js/Express + SQLite (via WebAssembly — no native build tools needed).

## Folder Structure

```
recruitment-tracker/
├── backend/
│   ├── routes/
│   │   ├── candidates.js     CRUD + search
│   │   ├── jobs.js           CRUD + filter
│   │   ├── applications.js   Pipeline tracking + auto activity log
│   │   ├── activityLog.js    Notes per application
│   │   └── dashboard.js      Aggregated stats
│   ├── db.js                 SQLite schema + connection
│   ├── server.js             Express entry point
│   ├── seed.js               Sample data (8 candidates, 8 jobs, 12 apps)
│   └── package.json
├── frontend/
│   ├── public/index.html
│   └── src/
│       ├── components/UI.jsx     Shared UI: modals, badges, loading
│       ├── pages/
│       │   ├── Dashboard.jsx     Stats, pipeline bar, top clients
│       │   ├── Candidates.jsx    Table + search + detail view
│       │   ├── Jobs.jsx          Table + filter by status
│       │   ├── Pipeline.jsx      Table + Kanban board + notes panel
│       │   └── ActivityLog.jsx   Timestamped log feed
│       ├── api.js                API helpers
│       ├── App.jsx               Sidebar nav + page routing
│       └── index.css             Dark theme design system
└── README.md
```

## Quick Start

### Prerequisites
- Node.js v18+  (no Python, no C++ compiler needed — SQLite runs as WASM)

### Step 1 — Install dependencies

```bash
cd backend  && npm install
cd ../frontend && npm install
```

### Step 2 — Seed the database

```bash
cd backend
npm run seed
```

Loads: 8 candidates, 8 jobs across Wisecor / Sceniuz / DataLumin / Diagonal, 12 applications, 9 activity log entries.

### Step 3 — Start the backend (Terminal 1)

```bash
cd backend
npm start          # production
# or
npm run dev        # auto-reload with nodemon
```

API runs at **http://localhost:5000**

### Step 4 — Start the frontend (Terminal 2)

```bash
cd frontend
npm start
```

App runs at **http://localhost:3000** — requests are automatically proxied to the backend.

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/dashboard` | Stats, stage breakdown, activity feed |
| GET | `/api/candidates?search=` | List / search candidates |
| POST | `/api/candidates` | Create candidate |
| GET/PUT/DELETE | `/api/candidates/:id` | Read / update / delete |
| GET | `/api/jobs?status=Open` | List / filter jobs |
| POST | `/api/jobs` | Create job |
| GET/PUT/DELETE | `/api/jobs/:id` | Read / update / delete |
| GET | `/api/applications?stage=&job_id=` | List / filter pipeline |
| POST | `/api/applications` | Link candidate to job |
| GET/PUT/DELETE | `/api/applications/:id` | Read (with log) / update stage / delete |
| GET | `/api/activity-log?application_id=` | Get logs |
| POST | `/api/activity-log` | Add note |
| DELETE | `/api/activity-log/:id` | Delete log entry |

---

## Features

| Feature | Details |
|---------|---------|
| Dashboard | Stat cards, pipeline bar chart, top clients, recent activity |
| Candidates | Add / edit / delete, live search, detail modal with applications |
| Jobs | Add / edit / delete, filter Open/Closed, applicants per job |
| Pipeline — Table | Inline stage dropdown, notes panel, delete |
| Pipeline — Kanban | Drag-free board, click card to open notes panel |
| Activity Log | Auto-logged on stage moves + manual notes, timestamped |

---

## Data Model

```
Candidate   id · name · email · phone · resume_url · current_company · experience · notes
Job         id · title · client_name · status (Open|Closed)
Application id · candidate_id · job_id · stage · status · last_updated
ActivityLog id · application_id · note · timestamp
```

**Pipeline stages:** Applied → Screening → Interview 1 → Interview 2 → Offer → Hired | Rejected

---

## Tech Notes

- **SQLite via `node-sqlite3-wasm`** — pure WebAssembly, works on any OS without build tools
- WASM initialises in ~500 ms on first start; server waits for it before binding
- Frontend uses React 18 with no UI framework — plain CSS variables for the dark theme
- `proxy` in `frontend/package.json` routes `/api/*` calls to backend in development

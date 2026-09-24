# Habit Tracker

A clean, self-hosted habit tracker for you and your friends. Configure your own
habits, group them into categories (Health, Work, Study, …), tick them off each
day, and see your streaks and analytics.

- **Daily view** — check off habits (or count towards a goal, e.g. 8 glasses of water).
- **Monthly view** — a calendar grid of every habit × every day; click cells to edit past days.
- **Analytics** — completion rate, streaks, per-category breakdown, and a daily trend chart.
- **Manage** — create/edit/archive habits and categories, with per-category colours.
- **Profiles** — lightweight per-name profiles so friends each get their own data.

## Tech

- **Backend:** Node.js + Express + **SQLite** (`better-sqlite3`).
- **Frontend:** plain HTML/CSS/JS + [Chart.js] — no build step.
- The Express server serves the API *and* the static frontend, so it's a single service.

## Run locally

```bash
# install backend deps
npm run install:backend

# (optional) seed a demo profile with sample habits + history
npm run seed

# start the server
npm start
# → http://localhost:5000
```

The database is created automatically at `backend/data/habits.db`. Set the
`DB_PATH` env var to store it elsewhere.

## Deploy to Render

This repo includes a `render.yaml` blueprint.

1. Push to GitHub and create a new **Web Service** on Render from this repo
   (or use *New → Blueprint* and point it at the repo).
2. Render uses:
   - **Build:** `cd backend && npm install`
   - **Start:** `node backend/server.js`
3. Open the service URL — the app is served from the same port.

### ⚠️ Data persistence on Render

Render's **free tier has an ephemeral filesystem** — the SQLite file is wiped on
every deploy and on the automatic restarts free instances receive. That's fine
for trying it out, but you'll lose history.

To keep data permanently:

1. Attach a **persistent disk** (a paid feature) — in the dashboard under
   *Settings → Disks*, mount it at `/data`.
2. Set an env var `DB_PATH=/data/habits.db`.

The `render.yaml` has both of these ready to uncomment.

## Configuration

| Env var     | Default                     | Description                                  |
|-------------|-----------------------------|----------------------------------------------|
| `PORT`      | `5000`                      | Port the server listens on (Render sets this) |
| `DB_PATH`   | `backend/data/habits.db`    | Where the SQLite file lives                   |

## API overview

| Method | Path                                   | Purpose                          |
|--------|----------------------------------------|----------------------------------|
| GET/POST | `/api/users`                         | List / create-or-login a profile |
| GET/POST | `/api/users/:id/categories`          | List / create categories         |
| PUT/DELETE | `/api/categories/:id`              | Edit / delete a category         |
| GET/POST | `/api/users/:id/habits`              | List / create habits             |
| PUT/DELETE | `/api/habits/:id`                  | Edit / delete a habit            |
| POST   | `/api/habits/:id/logs`                 | Upsert a day's value (0 clears)  |
| GET    | `/api/users/:id/day/:date`             | Daily tracker data               |
| GET    | `/api/users/:id/month/:YYYY-MM`        | Monthly grid data                |
| GET    | `/api/users/:id/analytics?days=30`     | Analytics summary + series       |

## Note

Profiles have no passwords — anyone with the URL can pick any profile. It's built
for a small, trusted circle of friends. Don't put sensitive data in it, and keep
the URL private (or add real authentication before opening it up widely).

[Chart.js]: https://www.chartjs.org/

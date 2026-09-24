const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

// DB_PATH lets you point at a persistent disk on Render (see README).
// Defaults to a file next to the backend so local dev "just works".
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'habits.db');

// Make sure the parent directory exists (e.g. a mounted disk path).
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_name ON users (LOWER(name));

    CREATE TABLE IF NOT EXISTS categories (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL,
      name       TEXT NOT NULL,
      color      TEXT NOT NULL DEFAULT '#6366f1',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      UNIQUE (user_id, name)
    );

    CREATE TABLE IF NOT EXISTS habits (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      INTEGER NOT NULL,
      category_id  INTEGER,
      name         TEXT NOT NULL,
      description  TEXT DEFAULT '',
      type         TEXT NOT NULL DEFAULT 'check',   -- 'check' | 'count'
      target_value REAL NOT NULL DEFAULT 1,          -- for 'count': daily goal
      unit         TEXT DEFAULT '',                  -- e.g. 'glasses', 'min', 'pages'
      active       INTEGER NOT NULL DEFAULT 1,
      sort_order   INTEGER NOT NULL DEFAULT 0,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id)     REFERENCES users (id)      ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_habits_user ON habits (user_id);

    CREATE TABLE IF NOT EXISTS logs (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      habit_id   INTEGER NOT NULL,
      log_date   TEXT NOT NULL,                      -- 'YYYY-MM-DD'
      value      REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (habit_id) REFERENCES habits (id) ON DELETE CASCADE,
      UNIQUE (habit_id, log_date)
    );
    CREATE INDEX IF NOT EXISTS idx_logs_habit_date ON logs (habit_id, log_date);
  `);
}

module.exports = { db, initDb, DB_PATH };

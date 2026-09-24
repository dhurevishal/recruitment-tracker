// Optional demo data so a fresh deploy has something to look at.
// Run with: npm run seed   (from the backend folder, or `npm run seed` at root)
const { db, initDb } = require('./db');

initDb();

function upsertUser(name) {
  const existing = db.prepare('SELECT * FROM users WHERE LOWER(name) = LOWER(?)').get(name);
  if (existing) return existing;
  const info = db.prepare('INSERT INTO users (name) VALUES (?)').run(name);
  return db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
}

function ensureCategory(userId, name, color, order) {
  const existing = db
    .prepare('SELECT * FROM categories WHERE user_id = ? AND name = ?')
    .get(userId, name);
  if (existing) return existing;
  const info = db
    .prepare('INSERT INTO categories (user_id, name, color, sort_order) VALUES (?, ?, ?, ?)')
    .run(userId, name, color, order);
  return db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
}

function ensureHabit(userId, categoryId, name, type, target, unit, order) {
  const existing = db
    .prepare('SELECT * FROM habits WHERE user_id = ? AND name = ?')
    .get(userId, name);
  if (existing) return existing;
  const info = db
    .prepare(
      `INSERT INTO habits (user_id, category_id, name, type, target_value, unit, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, categoryId, name, type, target, unit, order);
  return db.prepare('SELECT * FROM habits WHERE id = ?').get(info.lastInsertRowid);
}

const user = upsertUser('Demo');

const health = ensureCategory(user.id, 'Health', '#22c55e', 0);
const work = ensureCategory(user.id, 'Work', '#3b82f6', 1);
const study = ensureCategory(user.id, 'Study', '#a855f7', 2);
ensureCategory(user.id, 'Personal', '#f59e0b', 3);

const habits = [
  ensureHabit(user.id, health.id, 'Drink water', 'count', 8, 'glasses', 0),
  ensureHabit(user.id, health.id, 'Exercise', 'check', 1, '', 1),
  ensureHabit(user.id, health.id, 'Sleep 7+ hours', 'check', 1, '', 2),
  ensureHabit(user.id, work.id, 'Deep work', 'count', 120, 'min', 3),
  ensureHabit(user.id, work.id, 'Inbox zero', 'check', 1, '', 4),
  ensureHabit(user.id, study.id, 'Read', 'count', 20, 'pages', 5),
];

// Backfill ~21 days of plausible logs
const upsertLog = db.prepare(
  `INSERT INTO logs (habit_id, log_date, value) VALUES (?, ?, ?)
   ON CONFLICT (habit_id, log_date) DO UPDATE SET value = excluded.value`
);
for (let i = 0; i < 21; i++) {
  const date = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
  for (const habit of habits) {
    if (Math.random() < 0.72) {
      const value =
        habit.type === 'count'
          ? Math.round(habit.target_value * (0.5 + Math.random()))
          : 1;
      upsertLog.run(habit.id, date, value);
    }
  }
}

console.log(`Seeded demo user "${user.id}" with ${habits.length} habits and sample logs.`);

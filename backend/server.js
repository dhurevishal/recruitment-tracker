const path = require('path');
const express = require('express');
const cors = require('cors');
const { db, initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

initDb();

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const todayISO = () => new Date().toISOString().slice(0, 10);

// wrap sync route handlers so thrown errors become clean JSON 500s
const h = (fn) => (req, res) => {
  try {
    fn(req, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

// ---------------------------------------------------------------------------
// Users (lightweight profiles — you + friends, no passwords for now)
// ---------------------------------------------------------------------------
app.get('/api/users', h((req, res) => {
  const users = db.prepare('SELECT * FROM users ORDER BY name COLLATE NOCASE').all();
  res.json(users);
}));

app.post('/api/users', h((req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name is required' });

  const existing = db
    .prepare('SELECT * FROM users WHERE LOWER(name) = LOWER(?)')
    .get(name);
  if (existing) return res.json(existing); // returning existing = friendly "login"

  const info = db.prepare('INSERT INTO users (name) VALUES (?)').run(name);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);

  seedDefaultCategories(user.id);
  res.status(201).json(user);
}));

function seedDefaultCategories(userId) {
  const defaults = [
    ['Health', '#22c55e'],
    ['Work', '#3b82f6'],
    ['Study', '#a855f7'],
    ['Personal', '#f59e0b'],
  ];
  const stmt = db.prepare(
    'INSERT INTO categories (user_id, name, color, sort_order) VALUES (?, ?, ?, ?)'
  );
  defaults.forEach(([name, color], i) => stmt.run(userId, name, color, i));
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
app.get('/api/users/:userId/categories', h((req, res) => {
  const rows = db
    .prepare('SELECT * FROM categories WHERE user_id = ? ORDER BY sort_order, name')
    .all(req.params.userId);
  res.json(rows);
}));

app.post('/api/users/:userId/categories', h((req, res) => {
  const name = (req.body.name || '').trim();
  const color = req.body.color || '#6366f1';
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const max = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM categories WHERE user_id = ?')
    .get(req.params.userId).m;
  try {
    const info = db
      .prepare('INSERT INTO categories (user_id, name, color, sort_order) VALUES (?, ?, ?, ?)')
      .run(req.params.userId, name, color, max + 1);
    res.status(201).json(db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid));
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'A category with that name already exists' });
    }
    throw e;
  }
}));

app.put('/api/categories/:id', h((req, res) => {
  const { name, color } = req.body;
  const cur = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Category not found' });
  db.prepare('UPDATE categories SET name = ?, color = ? WHERE id = ?').run(
    (name || cur.name).trim(),
    color || cur.color,
    req.params.id
  );
  res.json(db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id));
}));

app.delete('/api/categories/:id', h((req, res) => {
  db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Habits
// ---------------------------------------------------------------------------
app.get('/api/users/:userId/habits', h((req, res) => {
  const includeArchived = req.query.all === '1';
  const rows = db
    .prepare(
      `SELECT h.*, c.name AS category_name, c.color AS category_color
         FROM habits h
         LEFT JOIN categories c ON c.id = h.category_id
        WHERE h.user_id = ? ${includeArchived ? '' : 'AND h.active = 1'}
        ORDER BY c.sort_order, h.sort_order, h.name`
    )
    .all(req.params.userId);
  res.json(rows);
}));

app.post('/api/users/:userId/habits', h((req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Habit name is required' });
  const type = req.body.type === 'count' ? 'count' : 'check';
  const target = type === 'count' ? Number(req.body.target_value) || 1 : 1;

  const max = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM habits WHERE user_id = ?')
    .get(req.params.userId).m;

  const info = db
    .prepare(
      `INSERT INTO habits (user_id, category_id, name, description, type, target_value, unit, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.params.userId,
      req.body.category_id || null,
      name,
      (req.body.description || '').trim(),
      type,
      target,
      (req.body.unit || '').trim(),
      max + 1
    );
  res.status(201).json(db.prepare('SELECT * FROM habits WHERE id = ?').get(info.lastInsertRowid));
}));

app.put('/api/habits/:id', h((req, res) => {
  const cur = db.prepare('SELECT * FROM habits WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Habit not found' });
  const b = req.body;
  const type = b.type === 'count' || b.type === 'check' ? b.type : cur.type;
  db.prepare(
    `UPDATE habits
        SET name = ?, description = ?, category_id = ?, type = ?,
            target_value = ?, unit = ?, active = ?
      WHERE id = ?`
  ).run(
    (b.name ?? cur.name).trim(),
    (b.description ?? cur.description) || '',
    b.category_id === undefined ? cur.category_id : b.category_id || null,
    type,
    b.target_value !== undefined ? Number(b.target_value) || 1 : cur.target_value,
    (b.unit ?? cur.unit) || '',
    b.active !== undefined ? (b.active ? 1 : 0) : cur.active,
    req.params.id
  );
  res.json(db.prepare('SELECT * FROM habits WHERE id = ?').get(req.params.id));
}));

app.delete('/api/habits/:id', h((req, res) => {
  db.prepare('DELETE FROM habits WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Logs — upsert a single habit/day entry
// ---------------------------------------------------------------------------
app.post('/api/habits/:id/logs', h((req, res) => {
  const habit = db.prepare('SELECT * FROM habits WHERE id = ?').get(req.params.id);
  if (!habit) return res.status(404).json({ error: 'Habit not found' });

  const date = req.body.date;
  if (!isDate(date)) return res.status(400).json({ error: 'date must be YYYY-MM-DD' });
  const value = Number(req.body.value) || 0;

  if (value <= 0) {
    db.prepare('DELETE FROM logs WHERE habit_id = ? AND log_date = ?').run(habit.id, date);
    return res.json({ habit_id: habit.id, log_date: date, value: 0 });
  }
  db.prepare(
    `INSERT INTO logs (habit_id, log_date, value) VALUES (?, ?, ?)
     ON CONFLICT (habit_id, log_date) DO UPDATE SET value = excluded.value`
  ).run(habit.id, date, value);
  res.json(db.prepare('SELECT * FROM logs WHERE habit_id = ? AND log_date = ?').get(habit.id, date));
}));

// Logs for a single day (daily tracker)
app.get('/api/users/:userId/day/:date', h((req, res) => {
  const { userId, date } = req.params;
  if (!isDate(date)) return res.status(400).json({ error: 'date must be YYYY-MM-DD' });
  const rows = db
    .prepare(
      `SELECT h.id AS habit_id, h.name, h.type, h.target_value, h.unit,
              h.category_id, c.name AS category_name, c.color AS category_color,
              COALESCE(l.value, 0) AS value
         FROM habits h
         LEFT JOIN categories c ON c.id = h.category_id
         LEFT JOIN logs l ON l.habit_id = h.id AND l.log_date = ?
        WHERE h.user_id = ? AND h.active = 1
        ORDER BY c.sort_order, h.sort_order, h.name`
    )
    .all(date, userId);
  res.json(rows);
}));

// Logs for a whole month (monthly grid): { 'YYYY-MM-DD': { habitId: value } }
app.get('/api/users/:userId/month/:month', h((req, res) => {
  const { userId, month } = req.params; // 'YYYY-MM'
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ error: 'month must be YYYY-MM' });
  const rows = db
    .prepare(
      `SELECT l.habit_id, l.log_date, l.value
         FROM logs l
         JOIN habits h ON h.id = l.habit_id
        WHERE h.user_id = ? AND l.log_date LIKE ?`
    )
    .all(userId, `${month}-%`);
  const byDate = {};
  for (const r of rows) {
    (byDate[r.log_date] ||= {})[r.habit_id] = r.value;
  }
  res.json(byDate);
}));

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------
function completed(type, value, target) {
  return type === 'count' ? value >= target && value > 0 : value >= 1;
}

app.get('/api/users/:userId/analytics', h((req, res) => {
  const userId = req.params.userId;
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 7), 365);

  const end = todayISO();
  const start = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);

  const habits = db
    .prepare(
      `SELECT h.*, c.name AS category_name, c.color AS category_color
         FROM habits h LEFT JOIN categories c ON c.id = h.category_id
        WHERE h.user_id = ? AND h.active = 1
        ORDER BY c.sort_order, h.sort_order`
    )
    .all(userId);

  const logs = db
    .prepare(
      `SELECT l.* FROM logs l JOIN habits h ON h.id = l.habit_id
        WHERE h.user_id = ? AND l.log_date BETWEEN ? AND ?`
    )
    .all(userId, start, end);

  // index logs by habit -> date -> value
  const byHabit = {};
  for (const l of logs) (byHabit[l.habit_id] ||= {})[l.log_date] = l.value;

  // build ordered list of dates in range
  const dates = [];
  for (let i = 0; i < days; i++) {
    dates.push(new Date(Date.now() - (days - 1 - i) * 86400000).toISOString().slice(0, 10));
  }

  const perHabit = habits.map((habit) => {
    const hl = byHabit[habit.id] || {};
    let done = 0;
    for (const d of dates) if (completed(habit.type, hl[d] || 0, habit.target_value)) done++;

    // streaks use ALL logs up to today, not just the window
    const allLogs = db
      .prepare('SELECT log_date, value FROM logs WHERE habit_id = ? ORDER BY log_date')
      .all(habit.id);
    const doneSet = new Set(
      allLogs.filter((l) => completed(habit.type, l.value, habit.target_value)).map((l) => l.log_date)
    );
    const { current, longest } = computeStreaks(doneSet);

    return {
      id: habit.id,
      name: habit.name,
      category_name: habit.category_name,
      category_color: habit.category_color,
      type: habit.type,
      unit: habit.unit,
      target_value: habit.target_value,
      completions: done,
      possible: days,
      rate: days ? Math.round((done / days) * 100) : 0,
      current_streak: current,
      longest_streak: longest,
    };
  });

  // per-day overall completion trend
  const trend = dates.map((d) => {
    let done = 0;
    for (const habit of habits) {
      if (completed(habit.type, (byHabit[habit.id] || {})[d] || 0, habit.target_value)) done++;
    }
    return { date: d, completed: done, total: habits.length };
  });

  // per-category rollup
  const catMap = {};
  for (const ph of perHabit) {
    const key = ph.category_name || 'Uncategorised';
    const c = (catMap[key] ||= { name: key, color: ph.category_color || '#94a3b8', completions: 0, possible: 0 });
    c.completions += ph.completions;
    c.possible += ph.possible;
  }
  const categories = Object.values(catMap).map((c) => ({
    ...c,
    rate: c.possible ? Math.round((c.completions / c.possible) * 100) : 0,
  }));

  const totalDone = perHabit.reduce((s, p) => s + p.completions, 0);
  const totalPossible = perHabit.reduce((s, p) => s + p.possible, 0);

  res.json({
    range: { start, end, days },
    summary: {
      habit_count: habits.length,
      overall_rate: totalPossible ? Math.round((totalDone / totalPossible) * 100) : 0,
      total_completions: totalDone,
      best_streak: perHabit.reduce((m, p) => Math.max(m, p.longest_streak), 0),
    },
    habits: perHabit,
    categories,
    trend,
  });
}));

function computeStreaks(doneSet) {
  if (doneSet.size === 0) return { current: 0, longest: 0 };
  const dayMs = 86400000;

  // current streak: count back from today (or yesterday) while days are done
  let current = 0;
  let cursor = new Date(todayISO());
  if (!doneSet.has(cursor.toISOString().slice(0, 10))) cursor = new Date(cursor - dayMs);
  while (doneSet.has(cursor.toISOString().slice(0, 10))) {
    current++;
    cursor = new Date(cursor - dayMs);
  }

  // longest streak across all done days
  const sorted = [...doneSet].sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]);
    const cur = new Date(sorted[i]);
    if ((cur - prev) === dayMs) run++;
    else run = 1;
    if (run > longest) longest = run;
  }
  return { current, longest };
}

// ---------------------------------------------------------------------------
// Static frontend + SPA fallback
// ---------------------------------------------------------------------------
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('*', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));

app.listen(PORT, () => console.log(`Habit tracker running on http://localhost:${PORT}`));

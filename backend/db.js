const { createClient } = require('@libsql/client');

let client = null;

function getDb() {
  if (!client) throw new Error('Database not initialised. Call initDb() first.');
  return client;
}

async function initDb() {
  client = createClient({
    url:       process.env.TURSO_URL   || 'file:./recruitment.db',
    authToken: process.env.TURSO_TOKEN || undefined,
  });

  // Create schema
  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT,
      resume_url TEXT,
      current_company TEXT,
      experience INTEGER DEFAULT 0,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      client_name TEXT NOT NULL,
      status TEXT DEFAULT 'Open',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      candidate_id INTEGER NOT NULL,
      job_id INTEGER NOT NULL,
      stage TEXT DEFAULT 'Applied',
      status TEXT DEFAULT 'Active',
      last_updated TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
      UNIQUE(candidate_id, job_id)
    );
    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL,
      note TEXT NOT NULL,
      timestamp TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
    );
  `);

  console.log('✅ Database ready');
  return client;
}

// Helper: run a SELECT and return all rows as plain objects
async function all(sql, args = []) {
  const result = await client.execute({ sql, args });
  return result.rows.map(r => ({ ...r }));
}

// Helper: run a SELECT and return first row or null
async function get(sql, args = []) {
  const result = await client.execute({ sql, args });
  return result.rows.length ? { ...result.rows[0] } : null;
}

// Helper: run INSERT/UPDATE/DELETE, return { lastInsertRowid, changes }
async function run(sql, args = []) {
  const result = await client.execute({ sql, args });
  return { lastInsertRowid: Number(result.lastInsertRowid), changes: result.rowsAffected };
}

module.exports = { initDb, getDb, all, get, run };

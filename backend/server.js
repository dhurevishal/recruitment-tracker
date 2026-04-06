const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { initDb, getDb, DB_PATH } = require('./db');

const app  = express();
const PORT = process.env.PORT || 5000;
const IS_PROD = process.env.NODE_ENV === 'production';

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── API routes (registered after DB is ready) ───────────────────────────────
function registerRoutes() {
  app.use('/api/candidates',   require('./routes/candidates'));
  app.use('/api/jobs',         require('./routes/jobs'));
  app.use('/api/applications', require('./routes/applications'));
  app.use('/api/activity-log', require('./routes/activityLog'));
  app.use('/api/dashboard',    require('./routes/dashboard'));

  app.get('/api/health', (_req, res) =>
    res.json({ status: 'ok', env: process.env.NODE_ENV || 'development', db: DB_PATH })
  );

  // ── Serve built React app in production ────────────────────────────────────
  // Render runs everything from the repo root, so the build output is at:
  //   <repo-root>/frontend/build
  // __dirname here is <repo-root>/backend
  if (IS_PROD) {
    const buildDir = path.join(__dirname, '..', 'frontend', 'build');
    app.use(express.static(buildDir));
    // Any route not matched by /api/* falls through to React's index.html
    app.get('*', (_req, res) =>
      res.sendFile(path.join(buildDir, 'index.html'))
    );
    console.log('📦  Serving static build from:', buildDir);
  }
}

// ── DB init with WASM retry loop ────────────────────────────────────────────
function startServer() {
  const { Database } = require('node-sqlite3-wasm');
  let attempts = 0;

  const tryInit = () => {
    attempts++;
    try {
      const instance = new Database(DB_PATH);
      initDb(instance);
      registerRoutes();
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`\n🚀  RecruitTrack running on port ${PORT}`);
        if (!IS_PROD) console.log(`   API: http://localhost:${PORT}/api/health`);
      });
    } catch (err) {
      if (attempts < 40) {
        setTimeout(tryInit, 50);   // WASM needs ~300-600 ms to initialise
      } else {
        console.error('❌  SQLite failed to initialise:', err.message);
        process.exit(1);
      }
    }
  };

  tryInit();
}

startServer();
module.exports = app;

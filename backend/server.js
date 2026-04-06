const express  = require('express');
const cors     = require('cors');
const path     = require('path');
const { initDb } = require('./db');

const app    = express();
const PORT   = process.env.PORT || 5000;
const IS_PROD = process.env.NODE_ENV === 'production';

app.use(cors());
app.use(express.json());

async function start() {
  await initDb();

  app.use('/api/candidates',   require('./routes/candidates'));
  app.use('/api/jobs',         require('./routes/jobs'));
  app.use('/api/applications', require('./routes/applications'));
  app.use('/api/activity-log', require('./routes/activityLog'));
  app.use('/api/dashboard',    require('./routes/dashboard'));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', env: process.env.NODE_ENV || 'dev' }));

  if (IS_PROD) {
    const buildDir = path.join(__dirname, '..', 'frontend', 'build');
    app.use(express.static(buildDir));
    app.get('*', (_req, res) => res.sendFile(path.join(buildDir, 'index.html')));
    console.log('📦  Serving React build from:', buildDir);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀  RecruitTrack running on port ${PORT}`);
  });
}

start().catch(err => {
  console.error('❌  Failed to start:', err.message);
  process.exit(1);
});

module.exports = app;

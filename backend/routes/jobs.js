const express = require('express');
const router  = express.Router();
const { getDb } = require('../db');

router.get('/', (req, res) => {
  const db = getDb();
  const { status } = req.query;
  let rows;
  if (status) {
    rows = db.prepare(`
      SELECT j.*, COUNT(a.id) as application_count FROM jobs j
      LEFT JOIN applications a ON j.id=a.job_id
      WHERE j.status=? GROUP BY j.id ORDER BY j.created_at DESC
    `).all([status]);
  } else {
    rows = db.prepare(`
      SELECT j.*, COUNT(a.id) as application_count FROM jobs j
      LEFT JOIN applications a ON j.id=a.job_id
      GROUP BY j.id ORDER BY j.created_at DESC
    `).all();
  }
  res.json(rows);
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const job = db.prepare('SELECT * FROM jobs WHERE id=?').get([req.params.id]);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  const applications = db.prepare(`
    SELECT a.*, c.name as candidate_name, c.email, c.current_company, c.experience
    FROM applications a JOIN candidates c ON a.candidate_id=c.id
    WHERE a.job_id=? ORDER BY a.last_updated DESC
  `).all([req.params.id]);
  res.json({ ...job, applications });
});

router.post('/', (req, res) => {
  const db = getDb();
  const { title, client_name, status } = req.body;
  if (!title || !client_name) return res.status(400).json({ error: 'Title and client name required' });
  const r = db.prepare('INSERT INTO jobs (title,client_name,status) VALUES (?,?,?)').run([title, client_name, status||'Open']);
  res.status(201).json(db.prepare('SELECT * FROM jobs WHERE id=?').get([r.lastInsertRowid]));
});

router.put('/:id', (req, res) => {
  const db = getDb();
  const ex = db.prepare('SELECT * FROM jobs WHERE id=?').get([req.params.id]);
  if (!ex) return res.status(404).json({ error: 'Job not found' });
  const { title, client_name, status } = req.body;
  db.prepare(`UPDATE jobs SET title=?,client_name=?,status=?,updated_at=datetime('now') WHERE id=?`)
    .run([title||ex.title, client_name||ex.client_name, status||ex.status, req.params.id]);
  res.json(db.prepare('SELECT * FROM jobs WHERE id=?').get([req.params.id]));
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  const r = db.prepare('DELETE FROM jobs WHERE id=?').run([req.params.id]);
  if (r.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

module.exports = router;

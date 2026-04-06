const express = require('express');
const router  = express.Router();
const { getDb } = require('../db');

router.get('/', (req, res) => {
  const db = getDb();
  const { search } = req.query;
  let rows;
  if (search) {
    const like = `%${search}%`;
    rows = db.prepare(`
      SELECT * FROM candidates
      WHERE name LIKE ? OR email LIKE ? OR current_company LIKE ?
      ORDER BY created_at DESC
    `).all([like, like, like]);
  } else {
    rows = db.prepare('SELECT * FROM candidates ORDER BY created_at DESC').all();
  }
  res.json(rows);
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const candidate = db.prepare('SELECT * FROM candidates WHERE id = ?').get([req.params.id]);
  if (!candidate) return res.status(404).json({ error: 'Candidate not found' });
  const applications = db.prepare(`
    SELECT a.*, j.title as job_title, j.client_name
    FROM applications a JOIN jobs j ON a.job_id = j.id
    WHERE a.candidate_id = ? ORDER BY a.last_updated DESC
  `).all([req.params.id]);
  res.json({ ...candidate, applications });
});

router.post('/', (req, res) => {
  const db = getDb();
  const { name, email, phone, resume_url, current_company, experience, notes } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });
  try {
    const r = db.prepare(`
      INSERT INTO candidates (name,email,phone,resume_url,current_company,experience,notes)
      VALUES (?,?,?,?,?,?,?)
    `).run([name, email, phone||null, resume_url||null, current_company||null, experience||0, notes||null]);
    res.status(201).json(db.prepare('SELECT * FROM candidates WHERE id=?').get([r.lastInsertRowid]));
  } catch (e) {
    if (e.message && e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already exists' });
    res.status(500).json({ error: e.message });
  }
});

router.put('/:id', (req, res) => {
  const db = getDb();
  const ex = db.prepare('SELECT * FROM candidates WHERE id=?').get([req.params.id]);
  if (!ex) return res.status(404).json({ error: 'Candidate not found' });
  const { name, email, phone, resume_url, current_company, experience, notes } = req.body;
  try {
    db.prepare(`
      UPDATE candidates SET name=?,email=?,phone=?,resume_url=?,current_company=?,experience=?,notes=?,
      updated_at=datetime('now') WHERE id=?
    `).run([
      name??ex.name, email??ex.email, phone??ex.phone, resume_url??ex.resume_url,
      current_company??ex.current_company, experience??ex.experience, notes??ex.notes,
      req.params.id
    ]);
    res.json(db.prepare('SELECT * FROM candidates WHERE id=?').get([req.params.id]));
  } catch (e) {
    if (e.message && e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already exists' });
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  const r = db.prepare('DELETE FROM candidates WHERE id=?').run([req.params.id]);
  if (r.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

module.exports = router;

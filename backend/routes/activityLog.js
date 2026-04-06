const express = require('express');
const router  = express.Router();
const { getDb } = require('../db');

router.get('/', (req, res) => {
  const db = getDb();
  const { application_id } = req.query;
  if (application_id) {
    return res.json(db.prepare('SELECT * FROM activity_log WHERE application_id=? ORDER BY timestamp DESC').all([application_id]));
  }
  res.json(db.prepare(`
    SELECT al.*, a.stage, c.name as candidate_name, j.title as job_title
    FROM activity_log al
    JOIN applications a ON al.application_id=a.id
    JOIN candidates c ON a.candidate_id=c.id
    JOIN jobs j ON a.job_id=j.id
    ORDER BY al.timestamp DESC LIMIT 100
  `).all());
});

router.post('/', (req, res) => {
  const db = getDb();
  const { application_id, note } = req.body;
  if (!application_id || !note) return res.status(400).json({ error: 'application_id and note required' });
  if (!db.prepare('SELECT id FROM applications WHERE id=?').get([application_id]))
    return res.status(404).json({ error: 'Application not found' });
  const r = db.prepare('INSERT INTO activity_log (application_id,note) VALUES (?,?)').run([application_id, note]);
  res.status(201).json(db.prepare('SELECT * FROM activity_log WHERE id=?').get([r.lastInsertRowid]));
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  const r = db.prepare('DELETE FROM activity_log WHERE id=?').run([req.params.id]);
  if (r.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

module.exports = router;

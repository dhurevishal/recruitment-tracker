const express = require('express');
const router  = express.Router();
const { getDb } = require('../db');

const STAGES = ['Applied','Screening','Interview 1','Interview 2','Offer','Hired','Rejected'];

router.get('/', (req, res) => {
  const db = getDb();
  const { stage, job_id, candidate_id } = req.query;
  let sql = `
    SELECT a.*, c.name as candidate_name, c.email, c.current_company, c.experience,
           j.title as job_title, j.client_name, j.status as job_status
    FROM applications a
    JOIN candidates c ON a.candidate_id=c.id
    JOIN jobs j ON a.job_id=j.id
    WHERE 1=1
  `;
  const params = [];
  if (stage)        { sql += ' AND a.stage=?';        params.push(stage); }
  if (job_id)       { sql += ' AND a.job_id=?';       params.push(job_id); }
  if (candidate_id) { sql += ' AND a.candidate_id=?'; params.push(candidate_id); }
  sql += ' ORDER BY a.last_updated DESC';
  res.json(db.prepare(sql).all(params.length ? params : undefined));
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const app = db.prepare(`
    SELECT a.*, c.name as candidate_name, c.email, c.phone, c.current_company, c.experience,
           j.title as job_title, j.client_name
    FROM applications a
    JOIN candidates c ON a.candidate_id=c.id
    JOIN jobs j ON a.job_id=j.id
    WHERE a.id=?
  `).get([req.params.id]);
  if (!app) return res.status(404).json({ error: 'Application not found' });
  const logs = db.prepare('SELECT * FROM activity_log WHERE application_id=? ORDER BY timestamp DESC').all([req.params.id]);
  res.json({ ...app, activity_log: logs });
});

router.post('/', (req, res) => {
  const db = getDb();
  const { candidate_id, job_id, stage } = req.body;
  if (!candidate_id || !job_id) return res.status(400).json({ error: 'candidate_id and job_id required' });
  const stageVal = STAGES.includes(stage) ? stage : 'Applied';
  try {
    const r = db.prepare('INSERT INTO applications (candidate_id,job_id,stage) VALUES (?,?,?)').run([candidate_id, job_id, stageVal]);
    db.prepare('INSERT INTO activity_log (application_id,note) VALUES (?,?)').run([r.lastInsertRowid, `Application created at stage: ${stageVal}`]);
    const app = db.prepare(`
      SELECT a.*, c.name as candidate_name, j.title as job_title, j.client_name
      FROM applications a JOIN candidates c ON a.candidate_id=c.id JOIN jobs j ON a.job_id=j.id
      WHERE a.id=?
    `).get([r.lastInsertRowid]);
    res.status(201).json(app);
  } catch (e) {
    if (e.message && e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Candidate already applied to this job' });
    res.status(500).json({ error: e.message });
  }
});

router.put('/:id', (req, res) => {
  const db = getDb();
  const ex = db.prepare('SELECT * FROM applications WHERE id=?').get([req.params.id]);
  if (!ex) return res.status(404).json({ error: 'Application not found' });
  const newStage  = STAGES.includes(req.body.stage) ? req.body.stage : ex.stage;
  const newStatus = req.body.status || ex.status;
  db.prepare(`UPDATE applications SET stage=?,status=?,last_updated=datetime('now') WHERE id=?`)
    .run([newStage, newStatus, req.params.id]);
  if (newStage !== ex.stage) {
    db.prepare('INSERT INTO activity_log (application_id,note) VALUES (?,?)').run([req.params.id, `Stage moved from "${ex.stage}" to "${newStage}"`]);
  }
  const updated = db.prepare(`
    SELECT a.*, c.name as candidate_name, j.title as job_title, j.client_name
    FROM applications a JOIN candidates c ON a.candidate_id=c.id JOIN jobs j ON a.job_id=j.id
    WHERE a.id=?
  `).get([req.params.id]);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  const r = db.prepare('DELETE FROM applications WHERE id=?').run([req.params.id]);
  if (r.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

module.exports = router;

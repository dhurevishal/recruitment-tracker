const express = require('express');
const router  = express.Router();
const { all, get, run } = require('../db');

const STAGES = ['Applied','Screening','Interview 1','Interview 2','Offer','Hired','Rejected'];

router.get('/', async (req, res) => {
  try {
    const { stage, job_id, candidate_id } = req.query;
    let sql = `SELECT a.*, c.name as candidate_name, c.email, c.current_company, c.experience,
                      j.title as job_title, j.client_name, j.status as job_status
               FROM applications a
               JOIN candidates c ON a.candidate_id=c.id
               JOIN jobs j ON a.job_id=j.id WHERE 1=1`;
    const params = [];
    if (stage)        { sql += ' AND a.stage=?';        params.push(stage); }
    if (job_id)       { sql += ' AND a.job_id=?';       params.push(job_id); }
    if (candidate_id) { sql += ' AND a.candidate_id=?'; params.push(candidate_id); }
    sql += ' ORDER BY a.last_updated DESC';
    res.json(await all(sql, params));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const app = await get(
      `SELECT a.*, c.name as candidate_name, c.email, c.phone, c.current_company, c.experience,
              j.title as job_title, j.client_name
       FROM applications a JOIN candidates c ON a.candidate_id=c.id JOIN jobs j ON a.job_id=j.id
       WHERE a.id=?`, [req.params.id]
    );
    if (!app) return res.status(404).json({ error: 'Application not found' });
    const logs = await all('SELECT * FROM activity_log WHERE application_id=? ORDER BY timestamp DESC', [req.params.id]);
    res.json({ ...app, activity_log: logs });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', async (req, res) => {
  try {
    const { candidate_id, job_id, stage } = req.body;
    if (!candidate_id || !job_id) return res.status(400).json({ error: 'candidate_id and job_id required' });
    const stageVal = STAGES.includes(stage) ? stage : 'Applied';
    const r = await run('INSERT INTO applications (candidate_id,job_id,stage) VALUES (?,?,?)', [candidate_id, job_id, stageVal]);
    await run('INSERT INTO activity_log (application_id,note) VALUES (?,?)', [r.lastInsertRowid, `Application created at stage: ${stageVal}`]);
    const app = await get(
      `SELECT a.*, c.name as candidate_name, j.title as job_title, j.client_name
       FROM applications a JOIN candidates c ON a.candidate_id=c.id JOIN jobs j ON a.job_id=j.id
       WHERE a.id=?`, [r.lastInsertRowid]
    );
    res.status(201).json(app);
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Candidate already applied to this job' });
    res.status(500).json({ error: e.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const ex = await get('SELECT * FROM applications WHERE id=?', [req.params.id]);
    if (!ex) return res.status(404).json({ error: 'Application not found' });
    const newStage  = STAGES.includes(req.body.stage) ? req.body.stage : ex.stage;
    const newStatus = req.body.status || ex.status;
    await run(`UPDATE applications SET stage=?,status=?,last_updated=datetime('now') WHERE id=?`, [newStage, newStatus, req.params.id]);
    if (newStage !== ex.stage) {
      await run('INSERT INTO activity_log (application_id,note) VALUES (?,?)',
        [req.params.id, `Stage moved from "${ex.stage}" to "${newStage}"`]);
    }
    const updated = await get(
      `SELECT a.*, c.name as candidate_name, j.title as job_title, j.client_name
       FROM applications a JOIN candidates c ON a.candidate_id=c.id JOIN jobs j ON a.job_id=j.id
       WHERE a.id=?`, [req.params.id]
    );
    res.json(updated);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    const r = await run('DELETE FROM applications WHERE id=?', [req.params.id]);
    if (r.changes === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

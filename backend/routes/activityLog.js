const express = require('express');
const router  = express.Router();
const { all, get, run } = require('../db');

router.get('/', async (req, res) => {
  try {
    const { application_id } = req.query;
    if (application_id) {
      return res.json(await all('SELECT * FROM activity_log WHERE application_id=? ORDER BY timestamp DESC', [application_id]));
    }
    res.json(await all(
      `SELECT al.*, a.stage, c.name as candidate_name, j.title as job_title
       FROM activity_log al
       JOIN applications a ON al.application_id=a.id
       JOIN candidates c ON a.candidate_id=c.id
       JOIN jobs j ON a.job_id=j.id
       ORDER BY al.timestamp DESC LIMIT 100`
    ));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', async (req, res) => {
  try {
    const { application_id, note } = req.body;
    if (!application_id || !note) return res.status(400).json({ error: 'application_id and note required' });
    const app = await get('SELECT id FROM applications WHERE id=?', [application_id]);
    if (!app) return res.status(404).json({ error: 'Application not found' });
    const r = await run('INSERT INTO activity_log (application_id,note) VALUES (?,?)', [application_id, note]);
    res.status(201).json(await get('SELECT * FROM activity_log WHERE id=?', [r.lastInsertRowid]));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    const r = await run('DELETE FROM activity_log WHERE id=?', [req.params.id]);
    if (r.changes === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

const express = require('express');
const router  = express.Router();
const { all, get, run } = require('../db');

router.get('/', async (req, res) => {
  try {
    const { status } = req.query;
    let rows;
    if (status) {
      rows = await all(
        'SELECT j.*, COUNT(a.id) as application_count FROM jobs j LEFT JOIN applications a ON j.id=a.job_id WHERE j.status=? GROUP BY j.id ORDER BY j.created_at DESC',
        [status]
      );
    } else {
      rows = await all(
        'SELECT j.*, COUNT(a.id) as application_count FROM jobs j LEFT JOIN applications a ON j.id=a.job_id GROUP BY j.id ORDER BY j.created_at DESC'
      );
    }
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const job = await get('SELECT * FROM jobs WHERE id = ?', [req.params.id]);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    const applications = await all(
      'SELECT a.*, c.name as candidate_name, c.email, c.current_company, c.experience FROM applications a JOIN candidates c ON a.candidate_id=c.id WHERE a.job_id=? ORDER BY a.last_updated DESC',
      [req.params.id]
    );
    res.json({ ...job, applications });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', async (req, res) => {
  try {
    const { title, client_name, status } = req.body;
    if (!title || !client_name) return res.status(400).json({ error: 'Title and client name required' });
    const r = await run('INSERT INTO jobs (title,client_name,status) VALUES (?,?,?)', [title, client_name, status||'Open']);
    res.status(201).json(await get('SELECT * FROM jobs WHERE id = ?', [r.lastInsertRowid]));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    const ex = await get('SELECT * FROM jobs WHERE id = ?', [req.params.id]);
    if (!ex) return res.status(404).json({ error: 'Job not found' });
    const { title, client_name, status } = req.body;
    await run(
      `UPDATE jobs SET title=?,client_name=?,status=?,updated_at=datetime('now') WHERE id=?`,
      [title||ex.title, client_name||ex.client_name, status||ex.status, req.params.id]
    );
    res.json(await get('SELECT * FROM jobs WHERE id = ?', [req.params.id]));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    const r = await run('DELETE FROM jobs WHERE id = ?', [req.params.id]);
    if (r.changes === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

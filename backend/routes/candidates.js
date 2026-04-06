const express = require('express');
const router  = express.Router();
const { all, get, run } = require('../db');

router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let rows;
    if (search) {
      const like = `%${search}%`;
      rows = await all(
        'SELECT * FROM candidates WHERE name LIKE ? OR email LIKE ? OR current_company LIKE ? ORDER BY created_at DESC',
        [like, like, like]
      );
    } else {
      rows = await all('SELECT * FROM candidates ORDER BY created_at DESC');
    }
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const candidate = await get('SELECT * FROM candidates WHERE id = ?', [req.params.id]);
    if (!candidate) return res.status(404).json({ error: 'Candidate not found' });
    const applications = await all(
      'SELECT a.*, j.title as job_title, j.client_name FROM applications a JOIN jobs j ON a.job_id = j.id WHERE a.candidate_id = ? ORDER BY a.last_updated DESC',
      [req.params.id]
    );
    res.json({ ...candidate, applications });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', async (req, res) => {
  try {
    const { name, email, phone, resume_url, current_company, experience, notes } = req.body;
    if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });
    const r = await run(
      'INSERT INTO candidates (name,email,phone,resume_url,current_company,experience,notes) VALUES (?,?,?,?,?,?,?)',
      [name, email, phone||null, resume_url||null, current_company||null, experience||0, notes||null]
    );
    res.status(201).json(await get('SELECT * FROM candidates WHERE id = ?', [r.lastInsertRowid]));
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already exists' });
    res.status(500).json({ error: e.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const ex = await get('SELECT * FROM candidates WHERE id = ?', [req.params.id]);
    if (!ex) return res.status(404).json({ error: 'Candidate not found' });
    const { name, email, phone, resume_url, current_company, experience, notes } = req.body;
    await run(
      `UPDATE candidates SET name=?,email=?,phone=?,resume_url=?,current_company=?,experience=?,notes=?,updated_at=datetime('now') WHERE id=?`,
      [name??ex.name, email??ex.email, phone??ex.phone, resume_url??ex.resume_url,
       current_company??ex.current_company, experience??ex.experience, notes??ex.notes, req.params.id]
    );
    res.json(await get('SELECT * FROM candidates WHERE id = ?', [req.params.id]));
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already exists' });
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const r = await run('DELETE FROM candidates WHERE id = ?', [req.params.id]);
    if (r.changes === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

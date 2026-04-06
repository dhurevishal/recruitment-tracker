const express = require('express');
const router  = express.Router();
const { all, get } = require('../db');

router.get('/', async (req, res) => {
  try {
    const [
      { count: totalCandidates }   = {},
      { count: totalJobs }          = {},
      { count: openJobs }           = {},
      { count: totalApplications }  = {},
      { count: hiredCount }         = {},
      { count: rejectedCount }      = {},
    ] = await Promise.all([
      get('SELECT COUNT(*) as count FROM candidates'),
      get('SELECT COUNT(*) as count FROM jobs'),
      get("SELECT COUNT(*) as count FROM jobs WHERE status='Open'"),
      get('SELECT COUNT(*) as count FROM applications'),
      get("SELECT COUNT(*) as count FROM applications WHERE stage='Hired'"),
      get("SELECT COUNT(*) as count FROM applications WHERE stage='Rejected'"),
    ]);

    const [stageBreakdown, recentActivity, topClients] = await Promise.all([
      all('SELECT stage, COUNT(*) as count FROM applications GROUP BY stage ORDER BY count DESC'),
      all(`SELECT al.*, c.name as candidate_name, j.title as job_title
           FROM activity_log al
           JOIN applications a ON al.application_id=a.id
           JOIN candidates c ON a.candidate_id=c.id
           JOIN jobs j ON a.job_id=j.id
           ORDER BY al.timestamp DESC LIMIT 10`),
      all(`SELECT j.client_name, COUNT(a.id) as applications
           FROM jobs j LEFT JOIN applications a ON j.id=a.job_id
           GROUP BY j.client_name ORDER BY applications DESC LIMIT 5`),
    ]);

    res.json({ totalCandidates, totalJobs, openJobs, totalApplications, hiredCount, rejectedCount, stageBreakdown, recentActivity, topClients });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

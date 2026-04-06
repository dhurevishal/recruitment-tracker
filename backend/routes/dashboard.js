const express = require('express');
const router  = express.Router();
const { getDb } = require('../db');

router.get('/', (req, res) => {
  const db = getDb();
  const g = sql => db.prepare(sql).get().count;
  res.json({
    totalCandidates:   g('SELECT COUNT(*) as count FROM candidates'),
    totalJobs:         g('SELECT COUNT(*) as count FROM jobs'),
    openJobs:          g("SELECT COUNT(*) as count FROM jobs WHERE status='Open'"),
    totalApplications: g('SELECT COUNT(*) as count FROM applications'),
    hiredCount:        g("SELECT COUNT(*) as count FROM applications WHERE stage='Hired'"),
    rejectedCount:     g("SELECT COUNT(*) as count FROM applications WHERE stage='Rejected'"),
    stageBreakdown: db.prepare(`
      SELECT stage, COUNT(*) as count FROM applications GROUP BY stage ORDER BY count DESC
    `).all(),
    recentActivity: db.prepare(`
      SELECT al.*, c.name as candidate_name, j.title as job_title
      FROM activity_log al
      JOIN applications a ON al.application_id=a.id
      JOIN candidates c ON a.candidate_id=c.id
      JOIN jobs j ON a.job_id=j.id
      ORDER BY al.timestamp DESC LIMIT 10
    `).all(),
    topClients: db.prepare(`
      SELECT j.client_name, COUNT(a.id) as applications
      FROM jobs j LEFT JOIN applications a ON j.id=a.job_id
      GROUP BY j.client_name ORDER BY applications DESC LIMIT 5
    `).all(),
  });
});

module.exports = router;

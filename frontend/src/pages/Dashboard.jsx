import { useState, useEffect } from 'react';
import { api, STAGE_COLORS } from '../api';
import { StageBadge, Loading, StageBar } from '../components/UI';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDashboard().then(d => { setData(d); setLoading(false); });
  }, []);

  if (loading) return <Loading />;

  const { totalCandidates, totalJobs, openJobs, totalApplications, hiredCount, rejectedCount, stageBreakdown, recentActivity, topClients } = data;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>Dashboard</h2>
          <p className="text-muted text-sm mt-4">Recruitment pipeline overview</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Candidates</div>
          <div className="stat-value accent">{totalCandidates}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Open Jobs</div>
          <div className="stat-value success">{openJobs}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Applications</div>
          <div className="stat-value">{totalApplications}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Hired</div>
          <div className="stat-value success">{hiredCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Rejected</div>
          <div className="stat-value danger">{rejectedCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Jobs</div>
          <div className="stat-value">{totalJobs}</div>
        </div>
      </div>

      <div className="two-col" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="section-title">Pipeline Stages</div>
          {stageBreakdown.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <StageBar stages={stageBreakdown} />
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {stageBreakdown.map(s => (
              <div key={s.stage} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: STAGE_COLORS[s.stage] || '#888', flexShrink: 0 }} />
                  <span style={{ fontSize: 13 }}>{s.stage}</span>
                </div>
                <span style={{ fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 600 }}>{s.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="section-title">Top Clients</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {topClients.map((c, i) => (
              <div key={c.client_name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: 'var(--text-dim)', fontSize: 11, fontFamily: 'var(--mono)', width: 16 }}>#{i + 1}</span>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{c.client_name}</span>
                </div>
                <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text-muted)' }}>{c.applications} apps</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="section-title">Recent Activity</div>
        {recentActivity.length === 0 ? (
          <p className="text-muted text-sm">No activity yet</p>
        ) : (
          <div className="activity-list">
            {recentActivity.map(log => (
              <div key={log.id} className="activity-item">
                <div className="activity-dot" />
                <div>
                  <div className="activity-note">{log.note}</div>
                  <div className="activity-meta">
                    {log.candidate_name} → {log.job_title} · {new Date(log.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

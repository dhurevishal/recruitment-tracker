import { useState, useEffect } from 'react';
import { api } from '../api';
import { Loading, EmptyState, StageBadge } from '../components/UI';

export default function ActivityLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getLogs().then(data => { setLogs(data); setLoading(false); });
  }, []);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>Activity Log</h2>
          <p className="text-muted text-sm mt-4">Last 100 updates across all applications</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        {loading ? <Loading /> : logs.length === 0 ? (
          <EmptyState icon="📋" text="No activity recorded yet" />
        ) : (
          <div className="activity-list" style={{ padding: '0 20px' }}>
            {logs.map(log => (
              <div key={log.id} className="activity-item">
                <div className="activity-dot" />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div>
                      <div className="activity-note">{log.note}</div>
                      <div className="activity-meta" style={{ marginTop: 4 }}>
                        <span style={{ color: 'var(--accent)', fontWeight: 500 }}>{log.candidate_name}</span>
                        {' → '}
                        <span>{log.job_title}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <StageBadge stage={log.stage} />
                      <div className="activity-meta" style={{ marginTop: 4 }}>
                        {new Date(log.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </div>
                    </div>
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

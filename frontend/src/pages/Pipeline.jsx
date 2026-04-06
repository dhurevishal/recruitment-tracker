import { useState, useEffect } from 'react';
import { api, STAGES, STAGE_COLORS } from '../api';
import { Modal, ConfirmModal, EmptyState, Loading, StageBadge } from '../components/UI';

function ApplicationModal({ onClose, onSave, loading }) {
  const [candidates, setCandidates] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [form, setForm] = useState({ candidate_id: '', job_id: '', stage: 'Applied' });

  useEffect(() => {
    Promise.all([api.getCandidates(), api.getJobs('Open')]).then(([c, j]) => {
      setCandidates(c); setJobs(j);
      if (c[0]) setForm(f => ({ ...f, candidate_id: c[0].id }));
      if (j[0]) setForm(f => ({ ...f, job_id: j[0].id }));
    });
  }, []);

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-group">
          <label>Candidate *</label>
          <select value={form.candidate_id} onChange={e => setForm(f => ({ ...f, candidate_id: e.target.value }))}>
            {candidates.map(c => <option key={c.id} value={c.id}>{c.name} — {c.current_company || c.email}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Job *</label>
          <select value={form.job_id} onChange={e => setForm(f => ({ ...f, job_id: e.target.value }))}>
            {jobs.map(j => <option key={j.id} value={j.id}>{j.title} ({j.client_name})</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Initial Stage</label>
          <select value={form.stage} onChange={e => setForm(f => ({ ...f, stage: e.target.value }))}>
            {STAGES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div className="modal-footer" style={{ padding: '16px 0 0', borderTop: '1px solid var(--border)', marginTop: 16 }}>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={() => onSave(form)} disabled={loading}>
          {loading ? 'Linking...' : 'Link Application'}
        </button>
      </div>
    </>
  );
}

function ActivityPanel({ appId, onClose }) {
  const [app, setApp] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.getApplication(appId).then(setApp); }, [appId]);

  async function addNote() {
    if (!note.trim()) return;
    setSaving(true);
    await api.addLog({ application_id: appId, note });
    setNote('');
    const updated = await api.getApplication(appId);
    setApp(updated);
    setSaving(false);
  }

  if (!app) return <Loading />;

  return (
    <Modal title={`${app.candidate_name} → ${app.job_title}`} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <StageBadge stage={app.stage} />
          <span className="text-muted text-sm">{app.client_name}</span>
          <span className="text-muted text-sm">·</span>
          <span className="text-muted text-sm">{app.current_company} · {app.experience}y</span>
        </div>

        <div>
          <div className="section-title">Move Stage</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {STAGES.map(s => (
              <button
                key={s}
                className="btn btn-ghost btn-sm"
                style={app.stage === s ? { borderColor: STAGE_COLORS[s], color: STAGE_COLORS[s] } : {}}
                onClick={async () => {
                  await api.updateApplication(app.id, { stage: s });
                  const updated = await api.getApplication(app.id);
                  setApp(updated);
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="section-title">Add Note</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="Add a note..." onKeyDown={e => e.key === 'Enter' && addNote()} />
            <button className="btn btn-primary" onClick={addNote} disabled={saving}>Add</button>
          </div>
        </div>

        <div>
          <div className="section-title">Activity Log</div>
          {app.activity_log?.length === 0 ? (
            <p className="text-muted text-sm">No activity yet</p>
          ) : (
            <div className="activity-list">
              {app.activity_log?.map(l => (
                <div key={l.id} className="activity-item">
                  <div className="activity-dot" />
                  <div>
                    <div className="activity-note">{l.note}</div>
                    <div className="activity-meta">{new Date(l.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default function Pipeline() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState('table'); // 'table' | 'kanban'
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [filterStage, setFilterStage] = useState('');
  const [filterJob, setFilterJob] = useState('');

  const load = async () => {
    setLoading(true);
    const params = {};
    if (filterStage) params.stage = filterStage;
    if (filterJob) params.job_id = filterJob;
    const data = await api.getApplications(params);
    setApplications(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, [filterStage, filterJob]);

  async function handleCreate(form) {
    setSaving(true);
    try {
      await api.createApplication(form);
      setModal(null);
      load();
    } catch (e) {
      alert(e.message);
    }
    setSaving(false);
  }

  async function handleDelete(id) {
    await api.deleteApplication(id);
    setConfirm(null);
    load();
  }

  const byStage = STAGES.reduce((acc, s) => ({ ...acc, [s]: applications.filter(a => a.stage === s) }), {});
  const uniqueJobs = [...new Set(applications.map(a => JSON.stringify({ id: a.job_id, title: a.job_title })))].map(s => JSON.parse(s));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>Pipeline</h2>
          <p className="text-muted text-sm mt-4">{applications.length} applications</p>
        </div>
        <div className="flex gap-8">
          <button className={`btn ${view === 'table' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setView('table')}>≡ Table</button>
          <button className={`btn ${view === 'kanban' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setView('kanban')}>⊞ Kanban</button>
          <button className="btn btn-primary" onClick={() => setModal('add')}>+ Link Application</button>
        </div>
      </div>

      <div className="search-bar">
        <select value={filterStage} onChange={e => setFilterStage(e.target.value)} style={{ width: 'auto', padding: '8px 12px' }}>
          <option value="">All Stages</option>
          {STAGES.map(s => <option key={s}>{s}</option>)}
        </select>
        <select value={filterJob} onChange={e => setFilterJob(e.target.value)} style={{ width: 'auto', padding: '8px 12px' }}>
          <option value="">All Jobs</option>
          {uniqueJobs.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
      </div>

      {loading ? <Loading /> : view === 'table' ? (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            {applications.length === 0 ? <EmptyState icon="📋" text="No applications found" /> : (
              <table>
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Job</th>
                    <th>Client</th>
                    <th>Stage</th>
                    <th>Last Updated</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map(a => (
                    <tr key={a.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{a.candidate_name}</div>
                        <div className="text-muted text-sm">{a.current_company} · {a.experience}y</div>
                      </td>
                      <td>{a.job_title}</td>
                      <td>
                        <span style={{ background: 'var(--bg3)', padding: '2px 8px', borderRadius: 4, fontSize: 11, fontFamily: 'var(--mono)' }}>
                          {a.client_name}
                        </span>
                      </td>
                      <td>
                        <select
                          className="stage-select"
                          value={a.stage}
                          onChange={async e => {
                            await api.updateApplication(a.id, { stage: e.target.value });
                            load();
                          }}
                          style={{ color: STAGE_COLORS[a.stage] }}
                        >
                          {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="text-muted text-sm mono">{new Date(a.last_updated).toLocaleDateString('en-IN')}</td>
                      <td>
                        <div className="flex gap-8">
                          <button className="btn btn-ghost btn-sm" onClick={() => { setSelected(a.id); setModal('detail'); }}>📝 Notes</button>
                          <button className="btn-icon" onClick={() => setConfirm(a.id)}>🗑️</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        <div className="kanban">
          {STAGES.map(stage => (
            <div key={stage} className="kanban-col">
              <div className="kanban-col-header" style={{ background: `${STAGE_COLORS[stage]}22`, color: STAGE_COLORS[stage] }}>
                <span>{stage}</span>
                <span style={{ background: `${STAGE_COLORS[stage]}33`, padding: '1px 7px', borderRadius: 10, fontSize: 10 }}>
                  {byStage[stage].length}
                </span>
              </div>
              <div className="kanban-cards">
                {byStage[stage].length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-dim)', fontSize: 11, padding: '20px 0' }}>—</div>
                ) : byStage[stage].map(a => (
                  <div key={a.id} className="kanban-card" onClick={() => { setSelected(a.id); setModal('detail'); }}>
                    <div className="candidate-name">{a.candidate_name}</div>
                    <div className="job-title">{a.job_title}</div>
                    <div className="client">{a.client_name}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {modal === 'add' && (
        <Modal title="Link Application" onClose={() => setModal(null)}>
          <ApplicationModal onClose={() => setModal(null)} onSave={handleCreate} loading={saving} />
        </Modal>
      )}

      {modal === 'detail' && selected && (
        <ActivityPanel appId={selected} onClose={() => { setModal(null); setSelected(null); load(); }} />
      )}

      {confirm && (
        <ConfirmModal
          message="Remove this application from the pipeline?"
          onConfirm={() => handleDelete(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

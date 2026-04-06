import { useState, useEffect } from 'react';
import { api } from '../api';
import { Modal, ConfirmModal, EmptyState, Loading, StatusBadge } from '../components/UI';

const EMPTY = { title: '', client_name: '', status: 'Open' };

function JobForm({ initial = EMPTY, onSave, onCancel, loading }) {
  const [form, setForm] = useState(initial);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-group">
          <label>Job Title *</label>
          <input value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Senior Data Analyst" />
        </div>
        <div className="form-group">
          <label>Client Name *</label>
          <input value={form.client_name} onChange={e => set('client_name', e.target.value)} placeholder="e.g. Wisecor" />
        </div>
        <div className="form-group">
          <label>Status</label>
          <select value={form.status} onChange={e => set('status', e.target.value)}>
            <option>Open</option>
            <option>Closed</option>
          </select>
        </div>
      </div>
      <div className="modal-footer" style={{ padding: '16px 0 0', borderTop: '1px solid var(--border)', marginTop: 16 }}>
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" onClick={() => onSave(form)} disabled={loading}>
          {loading ? 'Saving...' : 'Save Job'}
        </button>
      </div>
    </>
  );
}

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [detail, setDetail] = useState(null);
  const [filter, setFilter] = useState('');

  const load = async (status) => {
    setLoading(true);
    const data = await api.getJobs(status || undefined);
    setJobs(data);
    setLoading(false);
  };

  useEffect(() => { load(filter); }, [filter]);

  async function handleSave(form) {
    setSaving(true);
    try {
      if (selected) {
        await api.updateJob(selected.id, form);
      } else {
        await api.createJob(form);
      }
      setModal(null);
      setSelected(null);
      load(filter);
    } catch (e) {
      alert(e.message);
    }
    setSaving(false);
  }

  async function handleDelete(id) {
    await api.deleteJob(id);
    setConfirm(null);
    load(filter);
  }

  async function openDetail(j) {
    const data = await api.getJob(j.id);
    setDetail(data);
    setModal('view');
  }

  const clients = [...new Set(jobs.map(j => j.client_name))];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>Jobs</h2>
          <p className="text-muted text-sm mt-4">{jobs.filter(j => j.status === 'Open').length} open · {jobs.length} total</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setSelected(null); setModal('add'); }}>
          + Add Job
        </button>
      </div>

      <div className="search-bar">
        <select value={filter} onChange={e => setFilter(e.target.value)} style={{ width: 'auto', padding: '8px 12px' }}>
          <option value="">All Status</option>
          <option value="Open">Open</option>
          <option value="Closed">Closed</option>
        </select>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          {loading ? <Loading /> : jobs.length === 0 ? (
            <EmptyState icon="💼" text="No jobs found" />
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Job Title</th>
                  <th>Client</th>
                  <th>Status</th>
                  <th>Applications</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map(j => (
                  <tr key={j.id}>
                    <td>
                      <span className="fw-500" style={{ cursor: 'pointer', color: 'var(--accent)' }} onClick={() => openDetail(j)}>
                        {j.title}
                      </span>
                    </td>
                    <td>
                      <span style={{ background: 'var(--bg3)', padding: '3px 8px', borderRadius: 4, fontSize: 12, fontFamily: 'var(--mono)' }}>
                        {j.client_name}
                      </span>
                    </td>
                    <td><StatusBadge status={j.status} /></td>
                    <td className="mono">{j.application_count}</td>
                    <td className="text-muted text-sm mono">{new Date(j.created_at).toLocaleDateString('en-IN')}</td>
                    <td>
                      <div className="flex gap-8">
                        <button className="btn-icon" onClick={() => { setSelected(j); setModal('edit'); }}>✏️</button>
                        <button className="btn-icon" onClick={() => setConfirm(j.id)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {(modal === 'add' || modal === 'edit') && (
        <Modal title={modal === 'add' ? 'Add Job' : 'Edit Job'} onClose={() => { setModal(null); setSelected(null); }}>
          <JobForm
            initial={selected ? { title: selected.title, client_name: selected.client_name, status: selected.status } : EMPTY}
            onSave={handleSave}
            onCancel={() => { setModal(null); setSelected(null); }}
            loading={saving}
          />
        </Modal>
      )}

      {modal === 'view' && detail && (
        <Modal title={detail.title} onClose={() => { setModal(null); setDetail(null); }}>
          <div style={{ marginBottom: 8 }}>
            <span style={{ background: 'var(--bg3)', padding: '4px 10px', borderRadius: 4, fontSize: 12, fontFamily: 'var(--mono)' }}>{detail.client_name}</span>
            {' '}
            <StatusBadge status={detail.status} />
          </div>
          <div className="section-title" style={{ marginTop: 16 }}>Applications ({detail.applications?.length || 0})</div>
          {detail.applications?.length === 0 ? (
            <p className="text-muted text-sm">No applications yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {detail.applications?.map(a => (
                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg3)', padding: '10px 12px', borderRadius: 6 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{a.candidate_name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{a.current_company} · {a.experience}y exp</div>
                  </div>
                  <span className={`badge badge-${a.stage.toLowerCase().replace(/ /g, '')}`}>{a.stage}</span>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}

      {confirm && (
        <ConfirmModal
          message="Delete this job? All associated applications will also be removed."
          onConfirm={() => handleDelete(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

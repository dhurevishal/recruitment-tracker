import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { Modal, ConfirmModal, EmptyState, Loading, StageBadge } from '../components/UI';

const EMPTY = { name: '', email: '', phone: '', resume_url: '', current_company: '', experience: '', notes: '' };

function CandidateForm({ initial = EMPTY, onSave, onCancel, loading }) {
  const [form, setForm] = useState(initial);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <>
      <div className="form-grid">
        <div className="form-group">
          <label>Name *</label>
          <input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Full name" />
        </div>
        <div className="form-group">
          <label>Email *</label>
          <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="email@example.com" />
        </div>
        <div className="form-group">
          <label>Phone</label>
          <input value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+91 98765 43210" />
        </div>
        <div className="form-group">
          <label>Current Company</label>
          <input value={form.current_company} onChange={e => set('current_company', e.target.value)} placeholder="Company name" />
        </div>
        <div className="form-group">
          <label>Experience (years)</label>
          <input type="number" value={form.experience} onChange={e => set('experience', e.target.value)} placeholder="0" min="0" />
        </div>
        <div className="form-group">
          <label>Resume URL</label>
          <input value={form.resume_url} onChange={e => set('resume_url', e.target.value)} placeholder="https://drive.google.com/..." />
        </div>
        <div className="form-group full">
          <label>Notes</label>
          <textarea value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Any relevant notes about the candidate..." />
        </div>
      </div>
      <div className="modal-footer" style={{ padding: '16px 0 0', borderTop: '1px solid var(--border)', marginTop: 16 }}>
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" onClick={() => onSave(form)} disabled={loading}>
          {loading ? 'Saving...' : 'Save Candidate'}
        </button>
      </div>
    </>
  );
}

export default function Candidates() {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null); // null | 'add' | 'edit' | 'view'
  const [selected, setSelected] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [detail, setDetail] = useState(null);

  const load = useCallback(async (q) => {
    setLoading(true);
    const data = await api.getCandidates(q);
    setCandidates(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search, load]);

  async function handleSave(form) {
    setSaving(true);
    try {
      if (selected) {
        await api.updateCandidate(selected.id, form);
      } else {
        await api.createCandidate(form);
      }
      setModal(null);
      setSelected(null);
      load(search);
    } catch (e) {
      alert(e.message);
    }
    setSaving(false);
  }

  async function handleDelete(id) {
    await api.deleteCandidate(id);
    setConfirm(null);
    load(search);
  }

  async function openDetail(c) {
    const data = await api.getCandidate(c.id);
    setDetail(data);
    setModal('view');
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>Candidates</h2>
          <p className="text-muted text-sm mt-4">{candidates.length} total</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setSelected(null); setModal('add'); }}>
          + Add Candidate
        </button>
      </div>

      <div className="search-bar">
        <div className="search-input-wrap">
          <span className="search-icon">🔍</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search name, email, company..."
          />
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          {loading ? <Loading /> : candidates.length === 0 ? (
            <EmptyState icon="👤" text="No candidates found" />
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Company</th>
                  <th>Exp</th>
                  <th>Phone</th>
                  <th>Resume</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map(c => (
                  <tr key={c.id}>
                    <td>
                      <span className="fw-500" style={{ cursor: 'pointer', color: 'var(--accent)' }} onClick={() => openDetail(c)}>
                        {c.name}
                      </span>
                    </td>
                    <td className="text-muted mono text-sm">{c.email}</td>
                    <td>{c.current_company || <span className="text-muted">—</span>}</td>
                    <td className="mono">{c.experience}y</td>
                    <td className="text-muted text-sm">{c.phone || '—'}</td>
                    <td>
                      {c.resume_url ? (
                        <a href={c.resume_url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">View ↗</a>
                      ) : <span className="text-muted">—</span>}
                    </td>
                    <td>
                      <div className="flex gap-8">
                        <button className="btn-icon" title="Edit" onClick={() => { setSelected(c); setModal('edit'); }}>✏️</button>
                        <button className="btn-icon" title="Delete" onClick={() => setConfirm(c.id)}>🗑️</button>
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
        <Modal title={modal === 'add' ? 'Add Candidate' : 'Edit Candidate'} onClose={() => { setModal(null); setSelected(null); }}>
          <CandidateForm
            initial={selected || EMPTY}
            onSave={handleSave}
            onCancel={() => { setModal(null); setSelected(null); }}
            loading={saving}
          />
        </Modal>
      )}

      {modal === 'view' && detail && (
        <Modal title={detail.name} onClose={() => { setModal(null); setDetail(null); }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid" style={{ gap: 10 }}>
              {[['Email', detail.email], ['Phone', detail.phone], ['Company', detail.current_company], ['Experience', detail.experience + ' years']].map(([k, v]) => (
                <div key={k}>
                  <div className="text-muted text-sm">{k}</div>
                  <div style={{ fontWeight: 500 }}>{v || '—'}</div>
                </div>
              ))}
            </div>
            {detail.notes && (
              <div>
                <div className="text-muted text-sm mb-4">Notes</div>
                <div style={{ background: 'var(--bg3)', padding: '10px 12px', borderRadius: 6, fontSize: 13 }}>{detail.notes}</div>
              </div>
            )}
            <div>
              <div className="section-title">Applications ({detail.applications?.length || 0})</div>
              {detail.applications?.length === 0 ? (
                <p className="text-muted text-sm">No applications yet</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {detail.applications?.map(a => (
                    <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg3)', padding: '10px 12px', borderRadius: 6 }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 500 }}>{a.job_title}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{a.client_name}</div>
                      </div>
                      <StageBadge stage={a.stage} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}

      {confirm && (
        <ConfirmModal
          message="Delete this candidate? All their applications will also be removed."
          onConfirm={() => handleDelete(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

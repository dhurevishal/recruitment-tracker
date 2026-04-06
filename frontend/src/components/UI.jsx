import { STAGE_COLORS } from '../api';

export function StageBadge({ stage }) {
  const key = stage?.toLowerCase().replace(/ /g, '');
  const colorMap = {
    applied: 'badge-applied',
    screening: 'badge-screening',
    interview1: 'badge-interview1',
    interview2: 'badge-interview2',
    offer: 'badge-offer',
    hired: 'badge-hired',
    rejected: 'badge-rejected',
  };
  return <span className={`badge ${colorMap[key] || 'badge-applied'}`}>{stage}</span>;
}

export function StatusBadge({ status }) {
  return <span className={`badge badge-${status?.toLowerCase()}`}>{status}</span>;
}

export function Modal({ title, onClose, children, footer }) {
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="btn-icon" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ message, onConfirm, onCancel }) {
  return (
    <Modal title="Confirm Delete" onClose={onCancel} footer={
      <>
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-danger" onClick={onConfirm}>Delete</button>
      </>
    }>
      <p style={{ color: 'var(--text-muted)' }}>{message}</p>
    </Modal>
  );
}

export function EmptyState({ icon, text }) {
  return (
    <div className="empty-state">
      <div className="emoji">{icon || '📭'}</div>
      <p>{text || 'No data found'}</p>
    </div>
  );
}

export function Loading() {
  return <div className="loading"><span>⏳</span> Loading...</div>;
}

export function StageBar({ stages }) {
  const total = stages.reduce((s, x) => s + x.count, 0);
  return (
    <div style={{ display: 'flex', gap: 4, height: 6, borderRadius: 3, overflow: 'hidden', background: 'var(--bg3)' }}>
      {stages.map(s => (
        <div key={s.stage} style={{
          flex: s.count,
          background: STAGE_COLORS[s.stage] || '#444',
          transition: 'flex 0.4s',
        }} title={`${s.stage}: ${s.count}`} />
      ))}
    </div>
  );
}

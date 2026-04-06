import { useState } from 'react';
import './index.css';
import Dashboard from './pages/Dashboard';
import Candidates from './pages/Candidates';
import Jobs from './pages/Jobs';
import Pipeline from './pages/Pipeline';
import ActivityLog from './pages/ActivityLog';

const NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: '◈' },
  { key: 'candidates', label: 'Candidates', icon: '👥' },
  { key: 'jobs', label: 'Jobs', icon: '💼' },
  { key: 'pipeline', label: 'Pipeline', icon: '⟶' },
  { key: 'activity', label: 'Activity Log', icon: '📋' },
];

const PAGE_TITLES = {
  dashboard: 'Dashboard',
  candidates: 'Candidates',
  jobs: 'Jobs',
  pipeline: 'Pipeline',
  activity: 'Activity Log',
};

export default function App() {
  const [page, setPage] = useState('dashboard');

  const renderPage = () => {
    switch (page) {
      case 'dashboard': return <Dashboard />;
      case 'candidates': return <Candidates />;
      case 'jobs': return <Jobs />;
      case 'pipeline': return <Pipeline />;
      case 'activity': return <ActivityLog />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h1>🎯 RecruitTrack</h1>
          <span>Recruitment Pipeline MVP</span>
        </div>
        <nav className="sidebar-nav">
          {NAV.map(n => (
            <button
              key={n.key}
              className={`nav-item ${page === n.key ? 'active' : ''}`}
              onClick={() => setPage(n.key)}
            >
              <span className="icon">{n.icon}</span>
              {n.label}
            </button>
          ))}
        </nav>
        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>Clients</div>
          {['Wisecor', 'Sceniuz', 'DataLumin', 'Diagonal'].map(c => (
            <div key={c} style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, fontFamily: 'var(--mono)' }}>
              · {c}
            </div>
          ))}
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <span className="topbar-title">{PAGE_TITLES[page]}</span>
          <div className="topbar-right">
            <span style={{ fontSize: 12, color: 'var(--text-dim)', fontFamily: 'var(--mono)' }}>
              {new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}
            </span>
          </div>
        </header>
        {renderPage()}
      </main>
    </div>
  );
}

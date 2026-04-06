const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  // Dashboard
  getDashboard: () => request('/dashboard'),

  // Candidates
  getCandidates: (search) => request(`/candidates${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  getCandidate: (id) => request(`/candidates/${id}`),
  createCandidate: (data) => request('/candidates', { method: 'POST', body: data }),
  updateCandidate: (id, data) => request(`/candidates/${id}`, { method: 'PUT', body: data }),
  deleteCandidate: (id) => request(`/candidates/${id}`, { method: 'DELETE' }),

  // Jobs
  getJobs: (status) => request(`/jobs${status ? `?status=${status}` : ''}`),
  getJob: (id) => request(`/jobs/${id}`),
  createJob: (data) => request('/jobs', { method: 'POST', body: data }),
  updateJob: (id, data) => request(`/jobs/${id}`, { method: 'PUT', body: data }),
  deleteJob: (id) => request(`/jobs/${id}`, { method: 'DELETE' }),

  // Applications
  getApplications: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/applications${q ? `?${q}` : ''}`);
  },
  getApplication: (id) => request(`/applications/${id}`),
  createApplication: (data) => request('/applications', { method: 'POST', body: data }),
  updateApplication: (id, data) => request(`/applications/${id}`, { method: 'PUT', body: data }),
  deleteApplication: (id) => request(`/applications/${id}`, { method: 'DELETE' }),

  // Activity Log
  getLogs: (application_id) => request(`/activity-log${application_id ? `?application_id=${application_id}` : ''}`),
  addLog: (data) => request('/activity-log', { method: 'POST', body: data }),
};

export const STAGES = ['Applied', 'Screening', 'Interview 1', 'Interview 2', 'Offer', 'Hired', 'Rejected'];

export const STAGE_COLORS = {
  'Applied': '#6366f1',
  'Screening': '#f59e0b',
  'Interview 1': '#3b82f6',
  'Interview 2': '#8b5cf6',
  'Offer': '#10b981',
  'Hired': '#059669',
  'Rejected': '#ef4444',
};

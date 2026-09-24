'use strict';

// ---------------------------------------------------------------------------
// State + tiny API client
// ---------------------------------------------------------------------------
const state = {
  user: null,
  categories: [],
  habits: [],
  dailyDate: todayISO(),
  monthlyMonth: todayISO().slice(0, 7),
  analyticsDays: 30,
};
let trendChart = null;
let categoryChart = null;

const api = {
  async req(method, url, body) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body !== undefined) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Request failed (${res.status})`);
    }
    return res.status === 204 ? null : res.json();
  },
  get: (u) => api.req('GET', u),
  post: (u, b) => api.req('POST', u, b),
  put: (u, b) => api.req('PUT', u, b),
  del: (u) => api.req('DELETE', u),
};

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------
function todayISO() { return new Date().toISOString().slice(0, 10); }
function isoAddDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function fmtLong(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function monthLabel(ym) {
  const d = new Date(ym + '-01T00:00:00');
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}
function daysInMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}
function isWeekend(iso) {
  const d = new Date(iso + 'T00:00:00').getDay();
  return d === 0 || d === 6;
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------------------------------------------------------------------
// Toast + theme
// ---------------------------------------------------------------------------
let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
}
function initTheme() {
  const saved = localStorage.getItem('ht-theme');
  if (saved) document.documentElement.setAttribute('data-theme', saved);
  else if (window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.setAttribute('data-theme', 'dark');
  document.getElementById('theme-toggle').onclick = () => {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', cur);
    localStorage.setItem('ht-theme', cur);
    if (!document.getElementById('view-analytics').classList.contains('hidden')) renderAnalytics();
  };
}
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

// ---------------------------------------------------------------------------
// Auth / profiles
// ---------------------------------------------------------------------------
async function loadUsers() {
  const users = await api.get('/api/users');
  const list = document.getElementById('user-list');
  list.innerHTML = users.length
    ? users.map((u) => `<button class="user-pill" data-id="${u.id}">${esc(u.name)}</button>`).join('')
    : '<span class="muted" style="font-size:13px">No profiles yet — create the first one below.</span>';
  list.querySelectorAll('.user-pill').forEach((b) =>
    (b.onclick = () => enterApp(users.find((u) => u.id == b.dataset.id))));
}

async function enterApp(user) {
  state.user = user;
  localStorage.setItem('ht-user', JSON.stringify(user));
  document.getElementById('login').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('current-user').textContent = user.name;
  await refreshConfig();
  switchView('daily');
}

async function refreshConfig() {
  const [categories, habits] = await Promise.all([
    api.get(`/api/users/${state.user.id}/categories`),
    api.get(`/api/users/${state.user.id}/habits?all=1`),
  ]);
  state.categories = categories;
  state.habits = habits;
}

// ---------------------------------------------------------------------------
// View routing
// ---------------------------------------------------------------------------
function switchView(view) {
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === view));
  ['daily', 'monthly', 'analytics', 'manage'].forEach((v) =>
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== view));
  if (view === 'daily') renderDaily();
  else if (view === 'monthly') renderMonthly();
  else if (view === 'analytics') renderAnalytics();
  else if (view === 'manage') renderManage();
}

// ---------------------------------------------------------------------------
// DAILY
// ---------------------------------------------------------------------------
async function renderDaily() {
  const root = document.getElementById('view-daily');
  const date = state.dailyDate;
  root.innerHTML = `
    <div class="view-head">
      <button class="icon-btn" id="d-prev">‹</button>
      <h2 id="d-title">${date === todayISO() ? 'Today' : fmtLong(date)}</h2>
      <button class="icon-btn" id="d-next">›</button>
      <div class="spacer"></div>
      <input type="date" id="d-date" value="${date}" max="${todayISO()}" style="width:auto" />
      ${date !== todayISO() ? '<button class="btn btn-ghost btn-sm" id="d-today">Today</button>' : ''}
    </div>
    <div id="d-body" class="muted">Loading…</div>`;

  root.querySelector('#d-prev').onclick = () => { state.dailyDate = isoAddDays(date, -1); renderDaily(); };
  root.querySelector('#d-next').onclick = () => {
    if (date < todayISO()) { state.dailyDate = isoAddDays(date, 1); renderDaily(); }
  };
  root.querySelector('#d-date').onchange = (e) => { state.dailyDate = e.target.value; renderDaily(); };
  const todayBtn = root.querySelector('#d-today');
  if (todayBtn) todayBtn.onclick = () => { state.dailyDate = todayISO(); renderDaily(); };

  const rows = await api.get(`/api/users/${state.user.id}/day/${date}`);
  const body = root.querySelector('#d-body');
  if (!rows.length) {
    body.className = '';
    body.innerHTML = `<div class="empty">No active habits yet.<br><button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="switchView('manage')">Add a habit</button></div>`;
    return;
  }

  // group by category (keep config order)
  const groups = new Map();
  for (const r of rows) {
    const key = r.category_id ?? 'none';
    if (!groups.has(key)) groups.set(key, { name: r.category_name || 'Uncategorised', color: r.category_color || '#94a3b8', items: [] });
    groups.get(key).items.push(r);
  }

  body.className = '';
  body.innerHTML = [...groups.values()].map((g) => `
    <div class="cat-group">
      <p class="cat-label"><span class="cat-swatch" style="background:${g.color}"></span>${esc(g.name)}</p>
      ${g.items.map((r) => dailyRow(r)).join('')}
    </div>`).join('');

  body.querySelectorAll('[data-habit]').forEach((el) => wireDailyRow(el));
}

function dailyRow(r) {
  const done = r.type === 'count' ? r.value >= r.target_value && r.value > 0 : r.value >= 1;
  if (r.type === 'count') {
    return `
      <div class="habit-row ${done ? 'done' : ''}" data-habit="${r.habit_id}" data-type="count" data-target="${r.target_value}" data-value="${r.value}">
        <div class="habit-main">
          <div class="habit-name">${esc(r.name)}</div>
          <div class="habit-sub">Goal: ${r.target_value} ${esc(r.unit || '')}</div>
        </div>
        <div class="counter">
          <button data-act="dec">−</button>
          <span class="val"><b class="cur">${r.value}</b> <small>/ ${r.target_value}${r.unit ? ' ' + esc(r.unit) : ''}</small></span>
          <button data-act="inc">+</button>
        </div>
      </div>`;
  }
  return `
    <div class="habit-row ${done ? 'done' : ''}" data-habit="${r.habit_id}" data-type="check" data-value="${r.value}">
      <div class="check ${done ? 'on' : ''}" data-act="toggle">${done ? '✓' : ''}</div>
      <div class="habit-main">
        <div class="habit-name">${esc(r.name)}</div>
        ${r.unit ? `<div class="habit-sub">${esc(r.unit)}</div>` : ''}
      </div>
    </div>`;
}

function wireDailyRow(el) {
  const habitId = el.dataset.habit;
  const save = async (value) => {
    try {
      await api.post(`/api/habits/${habitId}/logs`, { date: state.dailyDate, value });
    } catch (e) { toast(e.message); }
  };
  if (el.dataset.type === 'check') {
    el.querySelector('[data-act="toggle"]').onclick = async () => {
      const now = Number(el.dataset.value) >= 1 ? 0 : 1;
      el.dataset.value = now;
      const check = el.querySelector('.check');
      check.classList.toggle('on', now === 1);
      check.textContent = now === 1 ? '✓' : '';
      el.classList.toggle('done', now === 1);
      await save(now);
    };
  } else {
    const target = Number(el.dataset.target);
    const step = target >= 30 ? Math.max(1, Math.round(target / 8)) : 1;
    const apply = async (next) => {
      next = Math.max(0, next);
      el.dataset.value = next;
      el.querySelector('.cur').textContent = next;
      el.classList.toggle('done', next >= target && next > 0);
      await save(next);
    };
    el.querySelector('[data-act="inc"]').onclick = () => apply(Number(el.dataset.value) + step);
    el.querySelector('[data-act="dec"]').onclick = () => apply(Number(el.dataset.value) - step);
  }
}

// ---------------------------------------------------------------------------
// MONTHLY
// ---------------------------------------------------------------------------
async function renderMonthly() {
  const root = document.getElementById('view-monthly');
  const ym = state.monthlyMonth;
  root.innerHTML = `
    <div class="view-head">
      <button class="icon-btn" id="m-prev">‹</button>
      <h2>${monthLabel(ym)}</h2>
      <button class="icon-btn" id="m-next">›</button>
      <div class="spacer"></div>
      <span class="muted" style="font-size:13px">Click a cell to toggle / cycle a day</span>
    </div>
    <div id="m-body" class="muted">Loading…</div>`;

  root.querySelector('#m-prev').onclick = () => { state.monthlyMonth = shiftMonth(ym, -1); renderMonthly(); };
  root.querySelector('#m-next').onclick = () => {
    if (ym < todayISO().slice(0, 7)) { state.monthlyMonth = shiftMonth(ym, 1); renderMonthly(); }
  };

  const habits = state.habits.filter((h) => h.active);
  const data = await api.get(`/api/users/${state.user.id}/month/${ym}`);
  const body = root.querySelector('#m-body');
  if (!habits.length) { body.className = ''; body.innerHTML = `<div class="empty">No active habits yet.</div>`; return; }

  const nDays = daysInMonth(ym);
  const today = todayISO();
  const days = Array.from({ length: nDays }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);

  const head = `<tr><th class="habit-col">Habit</th>${days.map((d, i) => {
    const isToday = d === today;
    return `<th class="day-th ${isToday ? 'today' : ''}" title="${fmtLong(d)}">${i + 1}</th>`;
  }).join('')}<th style="padding:0 10px">%</th></tr>`;

  const rows = habits.map((h) => {
    let done = 0, possible = 0;
    const cells = days.map((d) => {
      const future = d > today;
      const v = (data[d] && data[d][h.id]) || 0;
      const isDone = h.type === 'count' ? v >= h.target_value && v > 0 : v >= 1;
      if (!future) { possible++; if (isDone) done++; }
      const color = h.category_color || cssVar('--accent');
      return `<td class="cell ${isDone ? 'done' : ''} ${isWeekend(d) ? 'weekend' : ''}"
                  data-habit="${h.id}" data-date="${d}" data-type="${h.type}" data-target="${h.target_value}" data-value="${v}"
                  ${future ? 'data-future="1"' : ''}>
                <div class="mark" style="${isDone ? `background:${color};` : ''}"></div></td>`;
    }).join('');
    const rate = possible ? Math.round((done / possible) * 100) : 0;
    return `<tr><td class="habit-col">${esc(h.name)}</td>${cells}<td class="row-rate">${rate}%</td></tr>`;
  }).join('');

  body.className = '';
  body.innerHTML = `<div class="grid-wrap"><table class="month"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;

  body.querySelectorAll('.cell').forEach((cell) => {
    if (cell.dataset.future) return;
    cell.onclick = () => toggleMonthCell(cell, data);
  });
}

async function toggleMonthCell(cell, data) {
  const { habit, date, type, target } = cell.dataset;
  let value = Number(cell.dataset.value);
  const tgt = Number(target);
  if (type === 'check') {
    value = value >= 1 ? 0 : 1;
  } else {
    // cycle: 0 -> full goal -> 0
    value = value >= tgt && value > 0 ? 0 : tgt;
  }
  const habitObj = state.habits.find((h) => h.id == habit);
  const isDone = type === 'count' ? value >= tgt && value > 0 : value >= 1;
  cell.dataset.value = value;
  cell.classList.toggle('done', isDone);
  cell.querySelector('.mark').style.background = isDone ? (habitObj.category_color || cssVar('--accent')) : '';
  try {
    await api.post(`/api/habits/${habit}/logs`, { date, value });
    (data[date] ||= {})[habit] = value;
    // update the row % live
    recalcMonthRow(cell.closest('tr'));
  } catch (e) { toast(e.message); }
}

function recalcMonthRow(tr) {
  const cells = [...tr.querySelectorAll('.cell')].filter((c) => !c.dataset.future);
  const done = cells.filter((c) => c.classList.contains('done')).length;
  tr.querySelector('.row-rate').textContent = cells.length ? Math.round((done / cells.length) * 100) + '%' : '0%';
}

function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// ANALYTICS
// ---------------------------------------------------------------------------
async function renderAnalytics() {
  const root = document.getElementById('view-analytics');
  const days = state.analyticsDays;
  root.innerHTML = `
    <div class="view-head">
      <h2>Analytics</h2>
      <div class="spacer"></div>
      <select id="a-range" style="width:auto">
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="365">Last year</option>
      </select>
    </div>
    <div id="a-body" class="muted">Loading…</div>`;
  const sel = root.querySelector('#a-range');
  sel.value = String(days);
  sel.onchange = (e) => { state.analyticsDays = Number(e.target.value); renderAnalytics(); };

  const a = await api.get(`/api/users/${state.user.id}/analytics?days=${days}`);
  const body = root.querySelector('#a-body');
  body.className = '';

  if (!a.habits.length) { body.innerHTML = `<div class="empty">Add some habits and start logging to see analytics.</div>`; return; }

  const s = a.summary;
  const topHabit = [...a.habits].sort((x, y) => y.rate - x.rate)[0];
  body.innerHTML = `
    <div class="stat-grid">
      <div class="stat"><div class="label">Overall completion</div><div class="value">${s.overall_rate}<small>%</small></div></div>
      <div class="stat"><div class="label">Active habits</div><div class="value">${s.habit_count}</div></div>
      <div class="stat"><div class="label">Best streak</div><div class="value">${s.best_streak}<small> days</small></div></div>
      <div class="stat"><div class="label">Total check-ins</div><div class="value">${s.total_completions}</div></div>
    </div>
    <div class="chart-grid">
      <div class="chart-card wide">
        <p class="section-title">Daily completion trend</p>
        <div class="chart-box"><canvas id="trendChart"></canvas></div>
      </div>
      <div class="chart-card">
        <p class="section-title">Completion by category</p>
        <div class="chart-box"><canvas id="categoryChart"></canvas></div>
      </div>
      <div class="chart-card">
        <p class="section-title">Habit performance</p>
        <div class="habit-rate-list">
          ${a.habits.map((h) => rateItem(h)).join('')}
        </div>
      </div>
    </div>`;

  drawTrend(a.trend);
  drawCategory(a.categories);
}

function rateItem(h) {
  const color = h.category_color || cssVar('--series-1');
  return `
    <div class="rate-item">
      <div class="rate-name" title="${esc(h.name)}">${esc(h.name)}</div>
      <div class="rate-bar"><span style="width:${h.rate}%;background:${color}"></span></div>
      <div class="rate-meta">${h.rate}%<div class="streak">🔥 ${h.current_streak} · best ${h.longest_streak}</div></div>
    </div>`;
}

function drawTrend(trend) {
  const ctx = document.getElementById('trendChart');
  if (trendChart) trendChart.destroy();
  const grid = cssVar('--border');
  const text = cssVar('--text-secondary');
  const line = cssVar('--series-1');
  const labels = trend.map((t) => t.date.slice(5));
  const pct = trend.map((t) => (t.total ? Math.round((t.completed / t.total) * 100) : 0));
  trendChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: '% habits completed',
        data: pct,
        borderColor: line,
        backgroundColor: line + '22',
        borderWidth: 2,
        fill: true,
        tension: 0.3,
        pointRadius: 0,
        pointHoverRadius: 5,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        y: { min: 0, max: 100, ticks: { color: text, callback: (v) => v + '%' }, grid: { color: grid } },
        x: { ticks: { color: text, maxTicksLimit: 12, autoSkip: true }, grid: { display: false } },
      },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => c.parsed.y + '% completed' } } },
    },
  });
}

function drawCategory(categories) {
  const ctx = document.getElementById('categoryChart');
  if (categoryChart) categoryChart.destroy();
  const text = cssVar('--text-secondary');
  const grid = cssVar('--border');
  categoryChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: categories.map((c) => c.name),
      datasets: [{
        label: 'Completion %',
        data: categories.map((c) => c.rate),
        backgroundColor: categories.map((c) => c.color),
        borderRadius: 6,
        borderSkipped: false,
        maxBarThickness: 46,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        y: { min: 0, max: 100, ticks: { color: text, callback: (v) => v + '%' }, grid: { color: grid } },
        x: { ticks: { color: text }, grid: { display: false } },
      },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => c.parsed.y + '% completed' } } },
    },
  });
}

// ---------------------------------------------------------------------------
// MANAGE (habits + categories)
// ---------------------------------------------------------------------------
function renderManage() {
  const root = document.getElementById('view-manage');
  root.innerHTML = `
    <div class="view-head"><h2>Manage habits & categories</h2></div>
    <div class="manage-grid">
      <div>
        <div class="card">
          <p class="section-title">Categories</p>
          <div id="cat-list"></div>
          <form id="cat-form" style="margin-top:12px">
            <div class="row-2">
              <input id="cat-name" placeholder="New category" maxlength="30" />
              <input id="cat-color" type="color" value="#6366f1" style="width:100%;height:40px;padding:4px" />
            </div>
            <button class="btn btn-ghost btn-sm" style="margin-top:10px;width:100%">Add category</button>
          </form>
        </div>
      </div>
      <div class="card">
        <p class="section-title">Habits</p>
        <div id="habit-list"></div>
        <button class="btn btn-primary btn-sm" id="new-habit" style="margin-top:12px">+ New habit</button>
      </div>
    </div>`;

  renderCategoryList();
  renderHabitList();

  root.querySelector('#cat-form').onsubmit = async (e) => {
    e.preventDefault();
    const name = root.querySelector('#cat-name').value.trim();
    if (!name) return;
    try {
      await api.post(`/api/users/${state.user.id}/categories`, { name, color: root.querySelector('#cat-color').value });
      await refreshConfig();
      renderCategoryList();
      root.querySelector('#cat-name').value = '';
      toast('Category added');
    } catch (err) { toast(err.message); }
  };
  root.querySelector('#new-habit').onclick = () => openHabitModal();
}

function renderCategoryList() {
  const list = document.getElementById('cat-list');
  if (!list) return;
  if (!state.categories.length) { list.innerHTML = '<div class="muted" style="font-size:13px">No categories yet.</div>'; return; }
  list.innerHTML = state.categories.map((c) => {
    const count = state.habits.filter((h) => h.category_id === c.id).length;
    return `
      <div class="list-item">
        <span class="swatch" style="background:${c.color}"></span>
        <div class="grow"><div class="title">${esc(c.name)}</div><div class="sub">${count} habit${count === 1 ? '' : 's'}</div></div>
        <button class="btn btn-danger btn-sm" data-del-cat="${c.id}">Delete</button>
      </div>`;
  }).join('');
  list.querySelectorAll('[data-del-cat]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Delete this category? Its habits become uncategorised.')) return;
    await api.del(`/api/categories/${b.dataset.delCat}`);
    await refreshConfig();
    renderCategoryList(); renderHabitList();
    toast('Category deleted');
  }));
}

function renderHabitList() {
  const list = document.getElementById('habit-list');
  if (!list) return;
  if (!state.habits.length) { list.innerHTML = '<div class="muted" style="font-size:13px">No habits yet — add your first one.</div>'; return; }
  list.innerHTML = state.habits.map((h) => {
    const cat = state.categories.find((c) => c.id === h.category_id);
    const typeLabel = h.type === 'count' ? `${h.target_value} ${esc(h.unit || '')}/day` : 'Yes / No';
    return `
      <div class="list-item">
        <span class="swatch" style="background:${cat ? cat.color : '#94a3b8'}"></span>
        <div class="grow">
          <div class="title">${esc(h.name)} ${h.active ? '' : '<span class="badge">archived</span>'}</div>
          <div class="sub">${cat ? esc(cat.name) : 'Uncategorised'} · ${typeLabel}</div>
        </div>
        <button class="btn btn-ghost btn-sm" data-edit="${h.id}">Edit</button>
      </div>`;
  }).join('');
  list.querySelectorAll('[data-edit]').forEach((b) =>
    (b.onclick = () => openHabitModal(state.habits.find((h) => h.id == b.dataset.edit))));
}

function openHabitModal(habit) {
  const editing = !!habit;
  const h = habit || { name: '', description: '', category_id: state.categories[0]?.id || null, type: 'check', target_value: 1, unit: '', active: 1 };
  const catOpts = state.categories.map((c) => `<option value="${c.id}" ${c.id === h.category_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal">
      <h3>${editing ? 'Edit habit' : 'New habit'}</h3>
      <div class="field"><label>Name</label><input id="h-name" value="${esc(h.name)}" maxlength="60" placeholder="e.g. Drink water" /></div>
      <div class="field"><label>Category</label><select id="h-cat"><option value="">Uncategorised</option>${catOpts}</select></div>
      <div class="field">
        <label>Type</label>
        <select id="h-type">
          <option value="check" ${h.type === 'check' ? 'selected' : ''}>Yes / No (done or not)</option>
          <option value="count" ${h.type === 'count' ? 'selected' : ''}>Measurable (count towards a goal)</option>
        </select>
      </div>
      <div class="row-2" id="count-fields" style="${h.type === 'count' ? '' : 'display:none'}">
        <div class="field"><label>Daily goal</label><input id="h-target" type="number" min="1" value="${h.target_value}" /></div>
        <div class="field"><label>Unit</label><input id="h-unit" value="${esc(h.unit || '')}" placeholder="glasses, min…" /></div>
      </div>
      ${editing ? `<div class="field"><label>Status</label><select id="h-active"><option value="1" ${h.active ? 'selected' : ''}>Active</option><option value="0" ${h.active ? '' : 'selected'}>Archived</option></select></div>` : ''}
      <div class="modal-actions">
        ${editing ? '<button class="btn btn-danger" id="h-delete" style="margin-right:auto">Delete</button>' : ''}
        <button class="btn btn-ghost" id="h-cancel">Cancel</button>
        <button class="btn btn-primary" id="h-save">${editing ? 'Save' : 'Create'}</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);

  const close = () => backdrop.remove();
  backdrop.onclick = (e) => { if (e.target === backdrop) close(); };
  backdrop.querySelector('#h-cancel').onclick = close;
  backdrop.querySelector('#h-type').onchange = (e) =>
    (backdrop.querySelector('#count-fields').style.display = e.target.value === 'count' ? '' : 'none');

  backdrop.querySelector('#h-save').onclick = async () => {
    const payload = {
      name: backdrop.querySelector('#h-name').value.trim(),
      category_id: backdrop.querySelector('#h-cat').value || null,
      type: backdrop.querySelector('#h-type').value,
      target_value: Number(backdrop.querySelector('#h-target')?.value) || 1,
      unit: backdrop.querySelector('#h-unit')?.value.trim() || '',
    };
    if (editing) payload.active = Number(backdrop.querySelector('#h-active').value);
    if (!payload.name) { toast('Name is required'); return; }
    try {
      if (editing) await api.put(`/api/habits/${h.id}`, payload);
      else await api.post(`/api/users/${state.user.id}/habits`, payload);
      await refreshConfig();
      renderHabitList(); renderCategoryList();
      close();
      toast(editing ? 'Habit saved' : 'Habit created');
    } catch (err) { toast(err.message); }
  };

  const delBtn = backdrop.querySelector('#h-delete');
  if (delBtn) delBtn.onclick = async () => {
    if (!confirm('Delete this habit and all its logs? This cannot be undone.')) return;
    await api.del(`/api/habits/${h.id}`);
    await refreshConfig();
    renderHabitList(); renderCategoryList();
    close();
    toast('Habit deleted');
  };
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
window.switchView = switchView;

function initTabs() {
  document.getElementById('tabs').querySelectorAll('.tab').forEach((t) =>
    (t.onclick = () => switchView(t.dataset.view)));
  document.getElementById('switch-user').onclick = () => {
    localStorage.removeItem('ht-user');
    location.reload();
  };
  document.getElementById('login-form').onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('login-name').value.trim();
    if (!name) return;
    try {
      const user = await api.post('/api/users', { name });
      enterApp(user);
    } catch (err) { toast(err.message); }
  };
}

async function boot() {
  initTheme();
  initTabs();
  await loadUsers();
  const saved = localStorage.getItem('ht-user');
  if (saved) {
    try {
      const users = await api.get('/api/users');
      const u = users.find((x) => x.id === JSON.parse(saved).id);
      if (u) return enterApp(u);
    } catch { /* fall through to login */ }
  }
}

boot();

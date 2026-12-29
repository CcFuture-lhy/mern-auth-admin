(() => {
  const SESSION_KEY = 'stackpulse_mern_session_v1';

  let users = [
    { id: 'u1', name: 'Aarav Mehta', email: 'admin@stackpulse.dev', role: 'Admin', status: 'Active', lastLogin: '2026-12-29 12:04' },
    { id: 'u2', name: 'Neha Kapoor', email: 'editor@stackpulse.dev', role: 'Editor', status: 'Active', lastLogin: '2026-12-29 10:42' },
    { id: 'u3', name: 'Daniel Brooks', email: 'd.brooks@stackpulse.dev', role: 'Editor', status: 'Active', lastLogin: '2026-12-28 19:15' },
    { id: 'u4', name: 'Priya Nair', email: 'p.nair@stackpulse.dev', role: 'Viewer', status: 'Suspended', lastLogin: '2026-12-26 14:22' }
  ];

  let modules = [
    { id: 'm1', name: 'RBAC User Management', desc: 'Express /api/users CRUD + role guards', enabled: true },
    { id: 'm2', name: 'Audit Trail Logger', desc: 'MongoDB capped collection for auth events', enabled: true },
    { id: 'm3', name: 'Webhook & API Keys', desc: 'Scoped service tokens for external integrations', enabled: false },
    { id: 'm4', name: 'Billing & Usage Metering', desc: 'Ready-to-mount Stripe subscription module', enabled: false }
  ];

  let auditLogs = [
    { time: '2026-12-29 12:04', actor: 'admin@stackpulse.dev', event: 'POST /api/auth/login', route: 'Public -> JWT Issued', outcome: '200 OK' },
    { time: '2026-12-29 11:18', actor: 'editor@stackpulse.dev', event: 'GET /api/admin/metrics', route: 'verifyJWT -> Passed', outcome: '200 OK' },
    { time: '2026-12-29 10:05', actor: 'unauthenticated', event: 'GET /api/admin/users', route: 'ProtectedRoute Guard', outcome: '401 Blocked' }
  ];

  const TRAFFIC = [
    { day: 'Wed', val: 420 },
    { day: 'Thu', val: 580 },
    { day: 'Fri', val: 640 },
    { day: 'Sat', val: 510 },
    { day: 'Sun', val: 490 },
    { day: 'Mon', val: 760 },
    { day: 'Tue', val: 890, peak: true }
  ];

  let session = loadSession();

  function loadSession() {
    try {
      const s = sessionStorage.getItem(SESSION_KEY);
      return s ? JSON.parse(s) : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(s) {
    session = s;
    if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else sessionStorage.removeItem(SESSION_KEY);
  }

  function makeToken(email) {
    const raw = btoa(`${email}:${Date.now()}`).replace(/=/g, '');
    return `eyJhbGciOiJIUzI1NiJ9.${raw.slice(0, 22)}.sig`;
  }

  function nowStr() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function toast(msg) {
    const stack = document.getElementById('toastStack');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  function logAudit(actor, event, route, outcome) {
    auditLogs.unshift({ time: nowStr(), actor, event, route, outcome });
  }

  function renderAuthOrApp() {
    const authEl = document.getElementById('authScreen');
    const appEl = document.getElementById('appShell');
    if (!session) {
      authEl.classList.remove('hidden');
      appEl.classList.add('hidden');
      return;
    }
    authEl.classList.add('hidden');
    appEl.classList.remove('hidden');

    document.getElementById('sessUserName').textContent = session.name;
    document.getElementById('sessUserMeta').textContent = `${session.role} · ${session.email}`;
    document.getElementById('sessTokenPreview').textContent = `JWT: ${session.token}`;
    renderAllPanels();
  }

  function renderAllPanels() {
    const activeCount = users.filter(u => u.status === 'Active').length;
    const enabledMods = modules.filter(m => m.enabled).length;

    document.getElementById('kpiGrid').innerHTML = [
      { label: 'Active Users', val: activeCount, delta: `${users.length} total accounts` },
      { label: 'Active JWT Sessions', val: 14, delta: 'httpOnly refresh rotation' },
      { label: 'Auth Success Rate', val: '99.4%', delta: 'bcrypt + rate limiter' },
      { label: 'Enabled Modules', val: `${enabledMods}/${modules.length}`, delta: 'Extensible registry' }
    ].map(k => `
      <div class="kpi-card">
        <div class="kpi-label">${k.label}</div>
        <div class="kpi-val">${k.val}</div>
        <div class="kpi-delta">${k.delta}</div>
      </div>
    `).join('');

    const maxVal = Math.max(...TRAFFIC.map(t => t.val));
    document.getElementById('chartBars').innerHTML = TRAFFIC.map(t => `
      <div class="bar-col">
        <span class="bar-val">${t.val}</span>
        <div class="bar-fill ${t.peak ? 'peak' : ''}" style="height:${Math.round((t.val / maxVal) * 120)}px"></div>
        <span class="bar-lbl">${t.day}</span>
      </div>
    `).join('');

    const modEl = document.getElementById('moduleList');
    modEl.innerHTML = modules.map(m => `
      <div class="mod-row">
        <div>
          <div class="mod-name">${m.name}</div>
          <div class="mod-desc">${m.desc}</div>
        </div>
        <button class="btn-sm toggle-mod-btn" data-id="${m.id}" type="button">${m.enabled ? 'Enabled' : 'Enable'}</button>
      </div>
    `).join('');

    modEl.querySelectorAll('.toggle-mod-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mod = modules.find(x => x.id === btn.dataset.id);
        if (!mod) return;
        mod.enabled = !mod.enabled;
        logAudit(session.email, `PATCH /api/modules/${mod.id}`, 'requireRole(Admin)', mod.enabled ? 'Enabled' : 'Disabled');
        renderAllPanels();
        toast(`${mod.name} ${mod.enabled ? 'enabled' : 'disabled'}`);
      });
    });

    renderUsersTable();
    renderAuditTable();
  }

  function renderUsersTable() {
    const q = document.getElementById('userSearch').value.trim().toLowerCase();
    const role = document.getElementById('userRoleFilter').value;
    const filtered = users.filter(u => {
      if (role !== 'all' && u.role !== role) return false;
      if (q && !`${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = filtered.map(u => `
      <tr>
        <td><strong>${u.name}</strong></td>
        <td style="font-family:var(--mono);font-size:12.5px;">${u.email}</td>
        <td>${u.role}</td>
        <td><span class="badge ${u.status === 'Active' ? 'ok' : 'muted'}">${u.status}</span></td>
        <td style="font-variant-numeric:tabular-nums;">${u.lastLogin}</td>
        <td class="right">
          <button class="btn-sm toggle-user-btn" data-id="${u.id}" type="button">${u.status === 'Active' ? 'Suspend' : 'Activate'}</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.toggle-user-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const u = users.find(x => x.id === btn.dataset.id);
        if (!u) return;
        u.status = u.status === 'Active' ? 'Suspended' : 'Active';
        logAudit(session.email, `PATCH /api/users/${u.id}`, 'requireRole(Admin)', `Status -> ${u.status}`);
        renderAllPanels();
        toast(`Updated ${u.name} to ${u.status}`);
      });
    });
  }

  function renderAuditTable() {
    document.getElementById('auditTableBody').innerHTML = auditLogs.map(l => `
      <tr>
        <td style="font-family:var(--mono);font-size:12px;">${l.time}</td>
        <td>${l.actor}</td>
        <td style="font-family:var(--mono);font-size:12px;">${l.event}</td>
        <td>${l.route}</td>
        <td><span class="badge ${l.outcome.includes('401') ? 'muted' : 'ok'}">${l.outcome}</span></td>
      </tr>
    `).join('');
  }

  const PANEL_META = {
    overview: ['Dashboard Overview', 'Protected route active — authenticated via JWT session middleware.', '/admin/overview'],
    users: ['Users & Role Management', 'Create accounts, filter by role, and toggle active access.', '/admin/users'],
    sessions: ['Active Sessions & Audit Logs', 'Real-time trace of authentication and protected API route access.', '/admin/sessions'],
    architecture: ['MERN Code Structure & Setup', 'Clean MongoDB, Express, React, and Node.js folder layout.', '/admin/architecture']
  };

  function switchPanel(name) {
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === `panel-${name}`));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.panel === name));
    document.getElementById('panelTitle').textContent = PANEL_META[name][0];
    document.getElementById('panelSub').textContent = PANEL_META[name][1];
    document.getElementById('routeBadge').textContent = PANEL_META[name][2];
    document.getElementById('sidebar').classList.remove('open');
  }

  // Auth Tabs & Forms
  document.getElementById('tabSignIn').addEventListener('click', () => {
    document.getElementById('tabSignIn').classList.add('active');
    document.getElementById('tabRegister').classList.remove('active');
    document.getElementById('signInForm').classList.remove('hidden');
    document.getElementById('registerForm').classList.add('hidden');
  });

  document.getElementById('tabRegister').addEventListener('click', () => {
    document.getElementById('tabRegister').classList.add('active');
    document.getElementById('tabSignIn').classList.remove('active');
    document.getElementById('registerForm').classList.remove('hidden');
    document.getElementById('signInForm').classList.add('hidden');
  });

  document.querySelectorAll('.cred-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('loginEmail').value = btn.dataset.email;
      document.getElementById('loginPassword').value = btn.dataset.pass;
    });
  });

  document.getElementById('signInForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const pass = document.getElementById('loginPassword').value;
    const err = document.getElementById('loginError');
    err.classList.add('hidden');
    if (!email || pass.length < 6) {
      err.textContent = 'Enter a valid email and password (min 6 characters).';
      err.classList.remove('hidden');
      return;
    }
    const existing = users.find(u => u.email.toLowerCase() === email);
    const userObj = existing || { name: email.split('@')[0], email, role: 'Admin' };
    saveSession({ name: userObj.name, email: userObj.email, role: userObj.role, token: makeToken(email) });
    logAudit(email, 'POST /api/auth/login', 'JWT Access + Refresh Issued', '200 OK');
    renderAuthOrApp();
    toast(`Signed in as ${userObj.name} (${userObj.role})`);
  });

  document.getElementById('registerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const pass = document.getElementById('regPassword').value;
    const err = document.getElementById('regError');
    err.classList.add('hidden');
    if (pass.length < 8) {
      err.textContent = 'Password must be at least 8 characters.';
      err.classList.remove('hidden');
      return;
    }
    const newUser = { id: `u${Date.now()}`, name, email, role: 'Admin', status: 'Active', lastLogin: nowStr() };
    users.unshift(newUser);
    saveSession({ name, email, role: 'Admin', token: makeToken(email) });
    logAudit(email, 'POST /api/auth/register', 'bcrypt hash + JWT Issued', '201 Created');
    renderAuthOrApp();
    toast(`Account created & signed in as ${name}`);
  });

  document.getElementById('signOutBtn').addEventListener('click', () => {
    const actor = session?.email || 'user';
    logAudit(actor, 'POST /api/auth/logout', 'Session Revoked -> Redirect /login', '200 OK');
    saveSession(null);
    renderAuthOrApp();
  });

  // Nav & Modals
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchPanel(btn.dataset.panel));
  });
  document.getElementById('menuBtn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  ['userSearch', 'userRoleFilter'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderUsersTable);
    document.getElementById(id).addEventListener('change', renderUsersTable);
  });

  document.getElementById('openAddUserBtn').addEventListener('click', () => {
    document.getElementById('addUserModal').classList.remove('hidden');
  });
  ['closeUserModal', 'cancelUserModal'].forEach(id => {
    document.getElementById(id).addEventListener('click', () => {
      document.getElementById('addUserModal').classList.add('hidden');
    });
  });

  document.getElementById('addUserForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const u = {
      id: `u${Date.now()}`,
      name: fd.get('name').trim(),
      email: fd.get('email').trim().toLowerCase(),
      role: fd.get('role'),
      status: 'Active',
      lastLogin: 'Invited'
    };
    users.unshift(u);
    logAudit(session.email, 'POST /api/users', 'requireRole(Admin)', `Created ${u.email}`);
    e.target.reset();
    document.getElementById('addUserModal').classList.add('hidden');
    switchPanel('users');
    renderAllPanels();
    toast(`Added user ${u.name} (${u.role})`);
  });

  renderAuthOrApp();
})();

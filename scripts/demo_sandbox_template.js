// Isolated Demo Mode Sandbox Injected Before Application Scripts
(function () {
  var SLUG = window.__DEMO_SLUG__ || 'app';
  var BASE = '/demos/' + SLUG;
  window.__DEMO_MODE__ = true;

  // Guard window.history.pushState & replaceState so non-Router apps (papa, storage,
  // testbank, st-school, st-sc, ram-potfolio) stay scoped inside /demos/<slug>/
  function scopeDemoUrl(url) {
    if (typeof url !== 'string' || !url) return url;
    if (url.indexOf('http://') === 0 || url.indexOf('https://') === 0 || url.indexOf('//') === 0) {
      return url;
    }
    if (url.charAt(0) === '/') {
      if (url === BASE || url.indexOf(BASE + '/') === 0 || url.indexOf(BASE + '?') === 0 || url.indexOf(BASE + '#') === 0) {
        return url;
      }
      return BASE + (url === '/' ? '/' : url);
    }
    return url;
  }

  var origPushState = window.history.pushState.bind(window.history);
  var origReplaceState = window.history.replaceState.bind(window.history);
  window.history.pushState = function (state, title, url) {
    return origPushState(state, title, url !== undefined ? scopeDemoUrl(url) : url);
  };
  window.history.replaceState = function (state, title, url) {
    return origReplaceState(state, title, url !== undefined ? scopeDemoUrl(url) : url);
  };

  // Ensure plain root-relative <a href="/..."> links stay inside /demos/<slug>
  document.addEventListener(
    'click',
    function (e) {
      var target = e.target;
      if (!target || !target.closest) return;
      var anchor = target.closest('a[href]');
      if (!anchor) return;
      var href = anchor.getAttribute('href');
      if (!href || href.charAt(0) !== '/' || href.indexOf('//') === 0) return;
      if (href.indexOf(BASE) === 0 || href.indexOf('/demo-api/') === 0) return;
      anchor.setAttribute('href', scopeDemoUrl(href));
    },
    true
  );

  var BLOCKED_DOMAINS = [
    'supabase.co',
    'supabase.in',
    'firebaseio.com',
    'firestore.googleapis.com',
    'identitytoolkit.googleapis.com',
    'securetoken.googleapis.com',
    'generativelanguage.googleapis.com',
    'api.stripe.com',
    'checkout.stripe.com',
    'api.razorpay.com',
    'checkout.razorpay.com',
    'twilio.com',
    'sendgrid.com',
    'resend.com',
  ];

  function isBlockedExternal(urlStr) {
    try {
      var u = new URL(urlStr, window.location.origin);
      if (u.origin === window.location.origin) return false;
      for (var i = 0; i < BLOCKED_DOMAINS.length; i++) {
        if (u.hostname.indexOf(BLOCKED_DOMAINS[i]) !== -1) return true;
      }
      if (u.hostname === 'demo-mode.invalid' || u.hostname.indexOf('.invalid') !== -1) return true;
    } catch (e) {}
    return false;
  }

  function jsonResponse(data, status, headersObj) {
    var headers = Object.assign({ 'Content-Type': 'application/json', 'X-Demo-Mode': 'true' }, headersObj || {});
    return Promise.resolve(
      new Response(JSON.stringify(data), {
        status: status || 200,
        headers: headers,
      })
    );
  }

  var DEMO_PROFILES = [
    {
      id: 'demo-user-admin',
      email: 'admin@esecurityin.demo',
      full_name: 'Vikramaditya Rao (Admin)',
      role: 'admin',
      department: 'Security Operations',
      job_title: 'Lead Security Architect',
      is_active: true,
      created_at: '2026-01-10T09:00:00Z',
    },
    {
      id: 'demo-user-emp1',
      email: 'ananya@esecurityin.demo',
      full_name: 'Ananya Verma',
      role: 'employee',
      department: 'Application Security',
      job_title: 'Senior VAPT Analyst',
      is_active: true,
      created_at: '2026-01-12T09:00:00Z',
    },
    {
      id: 'demo-user-emp2',
      email: 'rohan@esecurityin.demo',
      full_name: 'Rohan Kulkarni',
      role: 'employee',
      department: 'Cloud Infrastructure',
      job_title: 'DevSecOps Engineer',
      is_active: true,
      created_at: '2026-01-15T09:00:00Z',
    },
  ];

  var DEMO_SUPA_TABLES = {
    profiles: DEMO_PROFILES,
    projects: [
      { id: 'proj-1', name: 'Enterprise SOC Audit Q2', client: 'FinCore India', status: 'active', priority: 'high', deadline: '2026-12-30', created_at: '2026-02-01T10:00:00Z', updated_at: '2026-02-10T10:00:00Z' },
      { id: 'proj-2', name: 'Zero-Trust IAM Rollout', client: 'MedGrid Health', status: 'active', priority: 'critical', deadline: '2026-12-22', created_at: '2026-02-03T10:00:00Z', updated_at: '2026-02-11T10:00:00Z' },
    ],
    work_items: [
      { id: 'wi-1', project_id: 'proj-1', title: 'OWASP API Top 10 Pentest', description: 'Validate token scoping & IDOR checks', status: 'in_progress', priority: 'high', due_date: '2026-12-20', created_at: '2026-02-05T09:00:00Z', updated_at: '2026-02-10T09:00:00Z' },
      { id: 'wi-2', project_id: 'proj-2', title: 'RBAC Policy Verification', description: 'Audit least-privilege admin roles', status: 'pending', priority: 'medium', due_date: '2026-12-24', created_at: '2026-02-06T09:00:00Z', updated_at: '2026-02-10T09:00:00Z' },
    ],
    work_assignments: [
      { id: 'wa-1', work_item_id: 'wi-1', employee_id: 'demo-user-admin', assigned_at: '2026-02-05T09:00:00Z' },
      { id: 'wa-2', work_item_id: 'wi-2', employee_id: 'demo-user-emp1', assigned_at: '2026-02-06T09:00:00Z' },
    ],
    daily_reports: [
      { id: 'dr-1', employee_id: 'demo-user-admin', report_date: new Date().toISOString().slice(0, 10), summary: 'Completed API gateway rate-limit verification & reviewed VAPT deliverables.', blockers: 'None', hours_logged: 7.5, status: 'submitted', created_at: new Date().toISOString() },
    ],
    daily_work_entries: [],
    notifications: [
      { id: 'n-1', user_id: 'demo-user-admin', title: 'Demo Mode Sandbox Ready', message: 'Connected to isolated sample workspace data.', is_read: false, created_at: new Date().toISOString() },
    ],
    audit_logs: [
      { id: 'al-1', actor_id: 'demo-user-admin', action: 'DEMO_SESSION_INIT', target_type: 'system', details: 'Isolated demo session initialized', created_at: new Date().toISOString() },
    ],
  };

  function handleSupabaseMock(urlStr, init) {
    try {
      var u = new URL(urlStr, window.location.origin);
      var path = u.pathname;
      if (path.indexOf('/auth/v1/') !== -1) {
        if (path.indexOf('/token') !== -1 || path.indexOf('/signup') !== -1) {
          var activeUser = {
            id: 'demo-user-admin',
            aud: 'authenticated',
            role: 'authenticated',
            email: 'admin@esecurityin.demo',
            user_metadata: { full_name: 'Vikramaditya Rao (Demo Admin)', role: 'admin' },
          };
          var sessionPayload = {
            access_token: 'demo-access-token',
            refresh_token: 'demo-refresh-token',
            token_type: 'bearer',
            expires_in: 3600,
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            user: activeUser,
          };
          sessionStorage.setItem('demo_supa_session_' + SLUG, JSON.stringify(sessionPayload));
          return jsonResponse(sessionPayload);
        }
        if (path.indexOf('/user') !== -1) {
          return jsonResponse({ id: 'demo-user-admin', email: 'admin@esecurityin.demo', role: 'authenticated' });
        }
        if (path.indexOf('/logout') !== -1) {
          sessionStorage.removeItem('demo_supa_session_' + SLUG);
          return jsonResponse({});
        }
        return jsonResponse({ data: null, error: null });
      }
      if (path.indexOf('/rest/v1/') !== -1) {
        var method = ((init && init.method) || 'GET').toUpperCase();
        var table = path.split('/rest/v1/')[1].split('/')[0];
        var storeKey = 'demo_supa_' + SLUG + '_' + table;
        var existing;
        try {
          existing = JSON.parse(sessionStorage.getItem(storeKey) || 'null');
        } catch (e) { existing = null; }
        if (!Array.isArray(existing)) {
          existing = DEMO_SUPA_TABLES[table] ? DEMO_SUPA_TABLES[table].slice() : [];
        }
        var acceptHeader = (init && init.headers && (init.headers.Accept || init.headers.accept)) || '';
        var wantsSingle = acceptHeader.indexOf('vnd.pgrst.object') !== -1;

        if (method === 'GET' || method === 'HEAD') {
          var idFilter = u.searchParams.get('id');
          if (idFilter && idFilter.indexOf('eq.') === 0) {
            var targetId = idFilter.slice(3);
            var matched = existing.filter(function (r) { return r.id === targetId; });
            return jsonResponse(wantsSingle ? (matched[0] || DEMO_PROFILES[0]) : matched);
          }
          if (wantsSingle) {
            return jsonResponse(existing[0] || DEMO_PROFILES[0]);
          }
          return jsonResponse(existing);
        }
        if (method === 'POST') {
          var bodyObj = {};
          try { bodyObj = JSON.parse((init && init.body) || '{}'); } catch (e) {}
          var itemsToInsert = Array.isArray(bodyObj) ? bodyObj : [bodyObj];
          var created = itemsToInsert.map(function (item) {
            return Object.assign({ id: 'demo-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), created_at: new Date().toISOString() }, item);
          });
          var updated = existing.concat(created);
          sessionStorage.setItem(storeKey, JSON.stringify(updated));
          return jsonResponse(wantsSingle ? created[0] : created, 201);
        }
        if (method === 'PATCH' || method === 'PUT') {
          return jsonResponse(wantsSingle ? (existing[0] || {}) : existing, 200);
        }
        if (method === 'DELETE') {
          return jsonResponse([], 200);
        }
      }
    } catch (e) {}
    return jsonResponse({ demoBlocked: true, message: 'External network call isolated in Demo Mode.' }, 200);
  }

  var origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var urlStr = typeof input === 'string' ? input : (input && input.url) || '';
    if (isBlockedExternal(urlStr)) {
      if (urlStr.indexOf('supabase') !== -1 || urlStr.indexOf('demo-mode.invalid') !== -1) {
        return handleSupabaseMock(urlStr, init);
      }
      return jsonResponse({ demoBlocked: true, message: 'External production endpoint blocked in Demo Mode.' }, 200);
    }

    // Rewrite demo /api/* calls to isolated /demo-api/<slug>/api/*
    try {
      var parsed = new URL(urlStr, window.location.origin);
      if (parsed.origin === window.location.origin && parsed.pathname.indexOf('/api/') === 0) {
        var nextUrl = '/demo-api/' + SLUG + parsed.pathname + parsed.search;
        var nextInit = Object.assign({}, init || {});
        var headers = new Headers(nextInit.headers || (typeof input !== 'string' && input.headers) || {});
        headers.set('X-Demo-Slug', SLUG);
        var sid = sessionStorage.getItem('demo_sid_' + SLUG);
        if (!sid) {
          sid = 'sid-' + Math.random().toString(36).slice(2, 10);
          sessionStorage.setItem('demo_sid_' + SLUG, sid);
        }
        headers.set('X-Demo-Session', sid);
        nextInit.headers = headers;
        return origFetch(nextUrl, nextInit);
      }
    } catch (e) {}

    return origFetch(input, init);
  };

  // Block external beacons and WebSockets from demos
  if (navigator.sendBeacon) {
    navigator.sendBeacon = function () { return true; };
  }
  var OrigWS = window.WebSocket;
  window.WebSocket = function (url) {
    if (typeof url === 'string' && url.indexOf(window.location.host) === -1) {
      return { close: function () {}, send: function () {}, addEventListener: function () {} };
    }
    return new OrigWS(url);
  };

  // Inject unobtrusive Demo Mode Banner once DOM is ready
  function mountBanner() {
    if (document.getElementById('__demo_mode_bar__')) return;
    var bar = document.createElement('div');
    bar.id = '__demo_mode_bar__';
    bar.style.cssText =
      'position:fixed;bottom:12px;right:12px;z-index:2147483647;background:rgba(15,23,42,0.92);color:#fef3c7;border:1px solid rgba(251,191,36,0.45);border-radius:10px;padding:6px 12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;display:flex;align-items:center;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,0.35);backdrop-filter:blur(8px);';
    bar.innerHTML =
      '<span style="font-weight:600;letter-spacing:0.03em;">DEMO MODE — ISOLATED DATA</span>' +
      '<button id="__demo_reset_btn__" type="button" style="background:rgba(251,191,36,0.18);color:#fde68a;border:1px solid rgba(251,191,36,0.4);border-radius:6px;padding:2px 8px;font-size:10px;font-weight:700;cursor:pointer;">Reset Demo</button>';
    document.body.appendChild(bar);
    var btn = document.getElementById('__demo_reset_btn__');
    if (btn) {
      btn.addEventListener('click', function () {
        var sid = sessionStorage.getItem('demo_sid_' + SLUG) || 'default';
        sessionStorage.clear();
        origFetch('/demo-api/' + SLUG + '/reset', {
          method: 'POST',
          headers: { 'X-Demo-Session': sid },
        }).finally(function () {
          window.location.href = BASE + '/';
        });
      });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountBanner);
  } else {
    mountBanner();
  }
})();

/* ============================================================
   D-TECH Rewards — shared frontend runtime
   Provides one consistent shell, session, API, dialogs, toasts,
   points sync and form helpers for every page.
   ============================================================ */
(function (global) {
  'use strict';

  var API_URL = 'https://crimson-art-f482.lefa4082.workers.dev';
  var SPRITE_URL = 'assets/icons.svg';
  var LOGO_URL = 'assets/img/logo.svg';
  var spriteReady = false;

  /* ---------- icons ---------- */

  function loadSprite() {
    return fetch(SPRITE_URL)
      .then(function (r) {
        if (!r.ok) throw new Error('sprite unavailable');
        return r.text();
      })
      .then(function (svg) {
        var holder = document.createElement('div');
        holder.id = 'dt-sprite';
        holder.setAttribute('aria-hidden', 'true');
        holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
        holder.innerHTML = svg;
        document.body.appendChild(holder);
        spriteReady = true;
      })
      .catch(function () { spriteReady = false; });
  }

  function icon(name, cls) {
    var href = (spriteReady ? '#' : SPRITE_URL + '#') + name;
    return '<svg class="' + (cls || 'icon') + '" aria-hidden="true"><use href="' + href + '"></use></svg>';
  }

  /* ---------- utilities ---------- */

  function paintIcons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(function (el) {
      el.innerHTML = icon(el.getAttribute('data-icon'), 'icon');
    });
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatNumber(value) {
    var n = Number(value) || 0;
    return n.toLocaleString('en-ZA');
  }

  function randPoints(multiplier) {
    var pts = Math.floor(Math.random() * 25) + 1;
    return Math.max(1, Math.round(pts * multiplier));
  }

  /* ---------- session ---------- */

  var session = {
    get: function () {
      try { return JSON.parse(localStorage.getItem('dtech_user') || 'null'); }
      catch (e) { return null; }
    },
    set: function (data) {
      localStorage.setItem('dtech_user', JSON.stringify(data));
    },
    clear: function () {
      localStorage.removeItem('dtech_user');
      localStorage.removeItem('dtech_pending_points');
    },
    require: function () {
      var user = session.get();
      if (!user || !user.username || !user.token) {
        location.replace('index.html');
        return null;
      }
      return user;
    }
  };

  function logout() {
    session.clear();
    location.replace('index.html');
  }

  /* ---------- API ---------- */

  function api(path, options) {
    options = options || {};
    var headers = { 'Content-Type': 'application/json' };
    if (options.headers) {
      Object.keys(options.headers).forEach(function (k) { headers[k] = options.headers[k]; });
    }
    return fetch(API_URL + path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = {};
        try { data = text ? JSON.parse(text) : {}; } catch (e) {}
        if (!res.ok) {
          var err = new Error(data.error || ('Request failed (' + res.status + ')'));
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  function fetchBalance() {
    var user = session.get();
    if (!user) return Promise.reject(new Error('Not signed in'));
    return api('/user?username=' + encodeURIComponent(user.username)).then(function (data) {
      return Number(data.points) || 0;
    });
  }

  /* ---------- toasts ---------- */

  function toastRegion() {
    var region = document.getElementById('dt-toasts');
    if (!region) {
      region = document.createElement('div');
      region.id = 'dt-toasts';
      region.className = 'toast-region';
      region.setAttribute('aria-live', 'polite');
      document.body.appendChild(region);
    }
    return region;
  }

  var toastIcons = { success: 'check-circle', error: 'alert-triangle', warning: 'alert-triangle', info: 'info' };

  function toast(opts) {
    if (typeof opts === 'string') opts = { message: opts };
    opts = opts || {};
    var type = opts.type || 'info';
    var region = toastRegion();
    var el = document.createElement('div');
    el.className = 'toast toast--' + type;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML =
      icon(toastIcons[type] || 'info', 'icon toast__icon') +
      '<div class="toast__body">' +
        (opts.title ? '<div class="toast__title">' + escapeHtml(opts.title) + '</div>' : '') +
        (opts.message ? '<div class="toast__message">' + escapeHtml(opts.message) + '</div>' : '') +
      '</div>' +
      '<button class="toast__close" type="button" aria-label="Dismiss notification">' + icon('x', 'icon') + '</button>';

    function dismiss() {
      if (el.classList.contains('is-leaving')) return;
      el.classList.add('is-leaving');
      setTimeout(function () { el.remove(); }, 220);
    }
    el.querySelector('.toast__close').addEventListener('click', dismiss);
    region.appendChild(el);
    if (opts.duration !== 0) setTimeout(dismiss, opts.duration || 4200);
    return el;
  }

  /* ---------- inline notices ---------- */

  function notice(opts) {
    opts = opts || {};
    var host = typeof opts.host === 'string' ? document.querySelector(opts.host) : opts.host;
    if (!host) return null;
    var type = opts.type || 'info';
    var el = document.createElement('div');
    el.className = 'notice notice--' + type;
    el.setAttribute('role', type === 'danger' || type === 'warning' ? 'alert' : 'status');
    el.innerHTML =
      icon(type === 'success' ? 'check-circle' : (type === 'info' ? 'info' : 'alert-triangle'), 'icon') +
      '<div class="notice__body">' + (opts.html || '') + '</div>' +
      (opts.dismissible === false ? '' : '<button class="notice__close" type="button" aria-label="Dismiss">' + icon('x', 'icon') + '</button>');
    if (opts.dismissible !== false) {
      el.querySelector('.notice__close').addEventListener('click', function () { el.remove(); });
    }
    host.appendChild(el);
    return el;
  }

  /* ---------- dialogs (replace alert / confirm / prompt) ---------- */

  function dialog(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var root = document.createElement('div');
      root.className = 'modal-root';
      root.innerHTML =
        '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="dt-dialog-title">' +
          '<div class="modal__head">' +
            '<div><div class="modal__title" id="dt-dialog-title">' + escapeHtml(opts.title || 'Please confirm') + '</div>' +
            (opts.description ? '<div class="modal__desc">' + escapeHtml(opts.description) + '</div>' : '') + '</div>' +
            '<button class="modal__close" type="button" aria-label="Close">' + icon('x', 'icon') + '</button>' +
          '</div>' +
          '<div class="modal__body">' + (opts.bodyHtml || '') + '</div>' +
          '<div class="modal__actions">' +
            (opts.hideCancel ? '' : '<button type="button" class="btn btn--secondary" data-dt-cancel>' + escapeHtml(opts.cancelText || 'Cancel') + '</button>') +
            '<button type="button" class="btn ' + (opts.danger ? 'btn--danger' : 'btn--primary') + '" data-dt-confirm>' + escapeHtml(opts.confirmText || 'Confirm') + '</button>' +
          '</div>' +
        '</div>';

      var input = root.querySelector('[data-dt-input]');
      var confirmBtn = root.querySelector('[data-dt-confirm]');
      var settled = false;

      function finish(confirmed) {
        if (settled) return;
        settled = true;
        var value = input ? input.value.trim() : null;
        root.remove();
        document.removeEventListener('keydown', onKey);
        resolve({ confirmed: confirmed, value: value });
      }
      function onKey(e) {
        if (e.key === 'Escape') finish(false);
        if (e.key === 'Enter' && input) { e.preventDefault(); finish(true); }
      }

      root.addEventListener('click', function (e) {
        if (e.target === root) finish(false);
      });
      var cancelBtn = root.querySelector('[data-dt-cancel]');
      if (cancelBtn) cancelBtn.addEventListener('click', function () { finish(false); });
      root.querySelector('.modal__close').addEventListener('click', function () { finish(false); });
      confirmBtn.addEventListener('click', function () { finish(true); });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(root);
      (input || confirmBtn).focus();
    });
  }

  function confirm(opts) {
    if (typeof opts === 'string') opts = { title: opts };
    return dialog(opts).then(function (r) { return r.confirmed; });
  }

  function alertBox(opts) {
    if (typeof opts === 'string') opts = { description: opts };
    return dialog({
      title: opts.title || 'Notice',
      description: opts.description,
      bodyHtml: opts.bodyHtml || '',
      cancelText: opts.cancelText || 'Close',
      confirmText: opts.confirmText || 'OK',
      danger: !!opts.danger,
      hideCancel: true
    });
  }

  function promptBox(opts) {
    return dialog({
      title: opts.title || 'Enter a value',
      description: opts.description || '',
      cancelText: opts.cancelText || 'Cancel',
      confirmText: opts.confirmText || 'Save',
      bodyHtml:
        '<div class="field">' +
          '<label class="label" for="dt-dialog-input">' + escapeHtml(opts.label || 'Value') + '</label>' +
          '<input class="input" id="dt-dialog-input" data-dt-input type="' + (opts.type || 'text') + '" value="' + escapeHtml(opts.value == null ? '' : opts.value) + '" placeholder="' + escapeHtml(opts.placeholder || '') + '">' +
        '</div>'
    }).then(function (r) { return r.confirmed ? r.value : null; });
  }

  /* ---------- buttons / fields ---------- */

  function setLoading(el, loading, loadingText) {
    if (!el) return;
    if (loading) {
      if (el.dataset.originalHtml === undefined) el.dataset.originalHtml = el.innerHTML;
      el.innerHTML = '<span class="btn__spinner"></span> ' + escapeHtml(loadingText || 'Working…');
      el.disabled = true;
    } else if (el.dataset.originalHtml !== undefined) {
      el.innerHTML = el.dataset.originalHtml;
      delete el.dataset.originalHtml;
      el.disabled = false;
    }
  }

  function fieldError(input, message) {
    if (!input) return;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    var box = input.closest('.field');
    var err = box ? box.querySelector('.error-text') : null;
    if (err) {
      err.textContent = message || '';
      err.classList.toggle('is-visible', !!message);
    }
  }

  function clearErrors(form) {
    if (!form) return;
    form.querySelectorAll('[aria-invalid="true"]').forEach(function (el) { fieldError(el, ''); });
  }

  /* ---------- network & points ---------- */

  function measureNetwork() {
    var start = performance.now();
    return fetch('index.html?cb=' + Math.random(), { cache: 'no-store' })
      .then(function (r) { return r.text(); })
      .then(function () {
        var duration = performance.now() - start;
        return duration < 800 ? 'good' : (duration < 2500 ? 'okay' : 'bad');
      })
      .catch(function () { return 'bad'; });
  }

  var pending = {
    adWatches: function () {
      var m = document.cookie.match(/(?:^|; )pending_navigation_points=([^;]*)/);
      return m ? (parseInt(m[1], 10) || 0) : 0;
    },
    clearAdWatches: function () {
      document.cookie = 'pending_navigation_points=0; path=/; max-age=31536000';
    },
    failedAd: function () {
      var m = document.cookie.match(/(?:^|; )ad_watch_failed=([^;]*)/);
      return m ? (parseInt(m[1], 10) || 0) : 0;
    },
    clearFailedAd: function () {
      document.cookie = 'ad_watch_failed=0; path=/; max-age=31536000';
    },
    local: function () {
      return parseInt(localStorage.getItem('dtech_pending_points'), 10) || 0;
    },
    setLocal: function (n) {
      localStorage.setItem('dtech_pending_points', String(Math.max(0, n)));
    },
    /* Convert watched ads into local points. Returns a result summary. */
    process: function (onEarned) {
      var failed = pending.failedAd() > 0;
      if (failed) pending.clearFailedAd();

      var watches = pending.adWatches();
      if (watches <= 0) return Promise.resolve({ failed: failed, earned: 0, watches: 0, network: null });

      pending.clearAdWatches();
      var total = pending.local();
      var earned = 0;

      return measureNetwork().then(function (network) {
        var multiplier = network === 'okay' ? 0.7 : (network === 'bad' ? 0.5 : 1);
        for (var i = 0; i < watches; i++) {
          var pts = randPoints(multiplier);
          total += pts;
          earned += pts;
        }
        pending.setLocal(total);
        if (typeof onEarned === 'function') onEarned(earned, network);
        return { failed: failed, earned: earned, watches: watches, network: network };
      });
    },
    /* Push locally accumulated points to the server (app origin only). */
    sync: function (user) {
      var amount = pending.local();
      if (amount <= 0) return Promise.resolve(0);
      return api('/sync-points', {
        method: 'POST',
        body: JSON.stringify({ username: user.username, token: user.token, points: amount })
      }).then(function () {
        pending.setLocal(0);
        return amount;
      });
    }
  };

  /* ---------- app shell ---------- */

  var navItems = [
    { key: 'dashboard', href: 'dashboard.html', label: 'Dashboard', icon: 'home' },
    { key: 'earn', href: 'berserker.html', label: 'Earn', icon: 'zap' },
    { key: 'withdraw', href: 'withdraw.html', label: 'Withdraw', icon: 'wallet' },
    { key: 'profile', href: 'profile.html', label: 'Profile', icon: 'user' },
    { key: 'help', href: 'help.html', label: 'Help', icon: 'help-circle' }
  ];

  function brandMark() {
    return '<img class="brand__logo" src="' + LOGO_URL + '" alt="" width="40" height="40">' +
      '<div class="brand__text"><span class="brand__name">D-TECH</span><span class="brand__sub">Rewards</span></div>';
  }

  function navLinks(active, cls) {
    return navItems.map(function (item) {
      return '<a class="' + cls + (item.key === active ? ' is-active' : '') + '" href="' + item.href + '"' +
        (item.key === active ? ' aria-current="page"' : '') + '>' +
        icon(item.icon) + '<span>' + item.label + '</span></a>';
    }).join('');
  }

  function mountShell(active, meta) {
    meta = meta || {};
    var user = session.get();
    var content = document.getElementById('page-content');
    if (!user || !content) return;

    var sidebar = document.createElement('aside');
    sidebar.className = 'sidebar';
    sidebar.innerHTML =
      '<a class="brand" href="dashboard.html" aria-label="D-TECH Rewards home">' + brandMark() + '</a>' +
      '<nav class="nav" aria-label="Main navigation">' + navLinks(active, 'nav__link') + '</nav>' +
      '<div class="sidebar__spacer"></div>' +
      '<div class="sidebar__card">' +
        '<div class="sidebar__card-icon">' + icon('sparkles') + '</div>' +
        '<div class="sidebar__card-title">New here?</div>' +
        '<div class="sidebar__card-text">Learn how points work and how to cash out.</div>' +
        '<a class="btn btn--secondary btn--sm btn--block" href="help.html">Read the guide</a>' +
      '</div>' +
      '<div class="user-chip">' +
        '<div class="avatar avatar--sm" data-avatar>M</div>' +
        '<div class="user-chip__meta"><div class="user-chip__name" data-username>' + escapeHtml(user.username) + '</div>' +
        '<div class="user-chip__role">Member</div></div>' +
        '<button class="user-chip__logout" type="button" aria-label="Log out" data-logout>' + icon('logout') + '</button>' +
      '</div>';

    var main = document.createElement('div');
    main.className = 'main';
    var topbar = document.createElement('header');
    topbar.className = 'topbar';
    topbar.innerHTML =
      '<a class="topbar__brand" href="dashboard.html">' + brandMark() + '</a>' +
      '<div class="topbar__title"><h2>' + escapeHtml(meta.title || 'Dashboard') + '</h2>' +
      (meta.subtitle ? '<p>' + escapeHtml(meta.subtitle) + '</p>' : '') + '</div>' +
      '<div class="topbar__right">' +
        '<span class="balance-chip">' + icon('zap') + '<span data-balance>0</span> pts</span>' +
        '<a class="btn btn--icon btn--ghost topbar__avatar" href="profile.html" aria-label="View profile">' + icon('user') + '</a>' +
      '</div>';
    main.appendChild(topbar);
    main.appendChild(content);

    var bottom = document.createElement('nav');
    bottom.className = 'bottom-nav';
    bottom.setAttribute('aria-label', 'Mobile navigation');
    bottom.innerHTML = navLinks(active, 'bottom-nav__link');

    var app = document.createElement('div');
    app.className = 'app';
    app.appendChild(sidebar);
    app.appendChild(main);
    app.appendChild(bottom);
    document.body.insertBefore(app, document.body.firstChild);

    sidebar.querySelector('[data-logout]').addEventListener('click', function () {
      confirm({ title: 'Log out?', description: 'You can sign back in at any time.', confirmText: 'Log out', danger: true })
        .then(function (ok) { if (ok) logout(); });
    });

    setUserName(user.username);
    setBalance(user.points || 0);
  }

  function mountDocHeader(active) {
    var content = document.getElementById('page-content');
    if (!content) return;
    var header = document.createElement('header');
    header.className = 'doc-header';
    header.innerHTML =
      '<a class="brand" href="dashboard.html" aria-label="D-TECH Rewards home">' + brandMark() + '</a>' +
      '<nav class="doc-nav" aria-label="Documentation navigation">' +
        '<a href="dashboard.html">App</a>' +
        '<a href="help.html"' + (active === 'help' ? ' aria-current="page"' : '') + '>Help</a>' +
        '<a href="terms.html"' + (active === 'terms' ? ' aria-current="page"' : '') + '>Terms</a>' +
        '<a href="privacy.html"' + (active === 'privacy' ? ' aria-current="page"' : '') + '>Privacy</a>' +
      '</nav>';
    document.body.insertBefore(header, document.body.firstChild);
    document.body.classList.add('doc-page');
  }

  function setBalance(value) {
    var text = formatNumber(value);
    document.querySelectorAll('[data-balance]').forEach(function (el) { el.textContent = text; });
  }

  function setUserName(name) {
    document.querySelectorAll('[data-username]').forEach(function (el) { el.textContent = name; });
    var initials = String(name || '?').trim().charAt(0).toUpperCase();
    document.querySelectorAll('[data-avatar]').forEach(function (el) { el.textContent = initials; });
  }

  /* ---------- export ---------- */

  global.DT = {
    API_URL: API_URL,
    ready: loadSprite(),
    icon: icon,
    paintIcons: paintIcons,
    escapeHtml: escapeHtml,
    format: formatNumber,
    session: session,
    logout: logout,
    requireAuth: session.require,
    api: api,
    fetchBalance: fetchBalance,
    toast: toast,
    notice: notice,
    dialog: dialog,
    confirm: confirm,
    alert: alertBox,
    prompt: promptBox,
    setLoading: setLoading,
    fieldError: fieldError,
    clearErrors: clearErrors,
    measureNetwork: measureNetwork,
    pending: pending,
    mountShell: mountShell,
    mountDocHeader: mountDocHeader,
    setBalance: setBalance,
    setUserName: setUserName,
    navItems: navItems
  };
})(window);

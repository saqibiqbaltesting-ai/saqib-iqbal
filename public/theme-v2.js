/* Saqib Iqbal — theme v2 runtime
   1. Puts theme-v2.css last in the cascade so it beats the inline kit styles.
   2. Rebuilds the hero into a two-column layout with a profile card.
   3. Client half of the self-healing layer (server half: routes/self-heal.ts). */
(function () {
  'use strict';
  if (window.__sqV2) return;
  window.__sqV2 = true;

  /* ---------- 1. cascade ---------- */
  /* The kit injects <style> blocks inside <body>, so a head link can never
     win the cascade. Keep the head link for first paint and append a second
     reference at the end of <body>: the sheet is cached, so it costs nothing
     and it lands after every inline block. */
  try {
    var link = document.querySelector('link[href*="theme-v2.css"]');
    if (link && link.parentNode) link.parentNode.appendChild(link);
    var addTail = function () {
    if (!document.getElementById('v2-tail')) {
      var st = document.createElement('style');
      st.id = 'v2-tail';
      st.textContent = [
        'html body #sq-cookie{left:12px!important;right:12px!important;width:auto!important;',
        'max-width:none!important;transform:none!important;white-space:normal!important;',
        'display:flex!important;align-items:center;justify-content:space-between;gap:10px;',
        'font-size:11.5px!important;line-height:1.35!important;padding:9px 12px!important;',
        'bottom:84px!important;border-radius:999px!important;',
        'background:rgba(18,18,24,.94)!important;border:1px solid rgba(255,255,255,.14)!important;',
        'box-shadow:0 12px 30px rgba(0,0,0,.45)!important;color:#e9e2d4!important;z-index:11000!important}',
        'html body #sq-cookie button{border-radius:999px!important;padding:7px 14px!important}',
        'html body #sq-cookie span{white-space:normal!important}',
        'html body .btn-primary{background:linear-gradient(120deg,var(--v2-accent),var(--v2-accent-2))!important;',
        'color:var(--v2-accent-ink)!important;border-color:transparent!important}',
        'html body .btn-ghost{background:transparent!important;color:var(--v2-ink)!important;',
        'border-color:var(--v2-line-2)!important}',
        '@media(min-width:641px){html body #sq-cookie{left:50%!important;right:auto!important;',
        'transform:translateX(-50%)!important;bottom:18px!important;',
        'max-width:calc(100vw - 32px)!important;width:auto!important}}'
      ].join('');
      document.body.appendChild(st);
    }
    };
    if (document.body) addTail();
    else document.addEventListener('DOMContentLoaded', addTail);
  } catch (e) {}

  /* ---------- 2. hero ---------- */
  function hero() {
    var h = document.querySelector('.hero');
    if (!h || h.classList.contains('v2-hero')) return;
    if (h.querySelector('.v2-hero-side')) return;

    var main = document.createElement('div');
    main.className = 'v2-hero-main';
    while (h.firstChild) main.appendChild(h.firstChild);

    var side = document.createElement('aside');
    side.className = 'v2-hero-side';
    side.setAttribute('aria-label', 'Profile summary');
    side.innerHTML =
      '<div class="v2-portrait"><img src="/favicon-dp.jpg" alt="Saqib Iqbal" loading="lazy" width="320" height="320"></div>' +
      '<div class="v2-chips">' +
        '<span class="v2-chip v2-chip--accent">Hafiz-e-Quran</span>' +
        '<span class="v2-chip">ICS</span>' +
        '<span class="v2-chip">Layyah</span>' +
      '</div>' +
      '<div class="v2-mini">' +
        '<div><b>17</b><span>Age</span></div>' +
        '<div><b>89%</b><span>Matric</span></div>' +
        '<div><b>1st</b><span>Position</span></div>' +
      '</div>';

    h.appendChild(main);
    h.appendChild(side);
    h.classList.add('v2-hero');
  }

  /* ---------- 3. self-heal (client) ---------- */
  var HEAL_URL = '/v1/x/self-heal';
  var seen = {};
  var burst = 0;

  function report(payload) {
    try {
      return fetch(HEAL_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }

  function safeKeys() {
    /* only our own keys — never touch another app's storage */
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('sq-') === 0) out.push(k);
      }
    } catch (e) {}
    return out;
  }

  function repairStorage() {
    var fixed = 0;
    safeKeys().forEach(function (k) {
      var v = null;
      try { v = localStorage.getItem(k); } catch (e) { return; }
      if (v === null) return;
      if (/^[[{]/.test(v.trim())) {
        try { JSON.parse(v); } catch (e) { try { localStorage.removeItem(k); fixed++; } catch (e2) {} }
      }
    });
    return fixed;
  }

  function clearSiteCache() {
    try {
      if (window.caches && caches.keys) {
        caches.keys().then(function (ks) {
          ks.forEach(function (k) { if (/sq|saqib/i.test(k)) caches.delete(k); });
        }).catch(function () {});
      }
    } catch (e) {}
  }

  function apply(action) {
    if (!action || action === 'none') return;
    if (action === 'storage') { repairStorage(); return; }
    if (action === 'cache') { clearSiteCache(); return; }
    if (action === 'cache-reload') {
      clearSiteCache();
      if (!sessionStorage.getItem('sq-heal-reload')) {
        sessionStorage.setItem('sq-heal-reload', '1');
        setTimeout(function () { location.reload(); }, 400);
      }
      return;
    }
    if (action === 'reload') {
      if (!sessionStorage.getItem('sq-heal-reload')) {
        sessionStorage.setItem('sq-heal-reload', '1');
        setTimeout(function () { location.reload(); }, 600);
      }
    }
  }

  function handle(kind, message, where) {
    try {
      var key = kind + '|' + String(message).slice(0, 120);
      if (seen[key]) return;
      seen[key] = 1;
      burst++;
      setTimeout(function () { burst = Math.max(0, burst - 1); }, 10000);

      /* local recovery first: it is instant and needs no network */
      if (kind === 'storage') repairStorage();
      if (burst >= 4) clearSiteCache();

      report({
        kind: kind,
        message: String(message || '').slice(0, 300),
        where: String(where || '').slice(0, 200),
        page: location.pathname + location.hash,
        ua: navigator.userAgent
      }).then(function (res) {
        if (res && res.action) apply(res.action);
      });
    } catch (e) {}
  }

  window.addEventListener('error', function (e) {
    if (e.target && e.target !== window && e.target.tagName) {
      /* a resource failed: images/video get a quiet placeholder, not a reload */
      var t = e.target;
      if (t.tagName === 'IMG') {
        t.style.visibility = 'hidden';
        handle('resource', 'image failed: ' + (t.currentSrc || t.src || ''), 'img');
      }
      return;
    }
    handle('error', e.message, (e.filename || '') + ':' + (e.lineno || 0));
  }, true);

  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    handle('promise', (r && (r.message || r)) || 'unhandled rejection', 'promise');
  });

  /* a fetch that dies should retry once before the feature gives up */
  try {
    var rawFetch = window.fetch;
    if (rawFetch && !rawFetch.__sqHealed) {
      var wrapped = function (input, init) {
        return rawFetch(input, init).catch(function (err) {
          var url = typeof input === 'string' ? input : (input && input.url) || '';
          if (/\/v1\/x\//.test(url)) {
            handle('network', 'fetch failed: ' + url, url);
            return new Promise(function (res) { setTimeout(res, 500); })
              .then(function () { return rawFetch(input, init); });
          }
          throw err;
        });
      };
      wrapped.__sqHealed = true;
      window.fetch = wrapped;
    }
  } catch (e) {}

  /* ---------- 4. deep links: /?theme=cyber&lang=ur ---------- */
  function deepLink() {
    try {
      var qs = new URLSearchParams(location.search);
      var th = qs.get('theme');
      var VALID = ['midnight','luxury','cyber','minimal','creative','ocean','emerald','royal','rose','sunset'];
      if (th && VALID.indexOf(th) >= 0) {
        document.documentElement.setAttribute('data-sq-theme', th);
        document.documentElement.classList.toggle('theme-light', th === 'luxury' || th === 'minimal');
        try { localStorage.setItem('sq-theme', th); } catch (e) {}
      }
    } catch (e) {}
  }

  /* late-mounted sections mean a #hash can miss on first paint */
  function hashScroll() {
    if (!location.hash) return;
    var id = location.hash.slice(1);
    if (!id) return;
    var el = document.getElementById(id);
    if (!el) return;
    var y = el.getBoundingClientRect().top + window.scrollY - 76;
    if (Math.abs(window.scrollY - y) > 40) window.scrollTo({ top: y, behavior: 'smooth' });
  }

  /* ---------- 5. boot ---------- */
  function boot() {
    if (window.SQ_PAGE === 'more') document.body.classList.add('v2-more');
    deepLink();
    hero();
    hashScroll();
    try {
      if (localStorage.getItem('sq-a11y') === '1') document.documentElement.classList.add('v2-a11y');
    } catch (e) {}
    /* one-time cleanup of the keys older builds could corrupt */
    try { if (!sessionStorage.getItem('sq-heal-once')) { sessionStorage.setItem('sq-heal-once', '1'); repairStorage(); } } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 700);
  setTimeout(boot, 2200);
})();

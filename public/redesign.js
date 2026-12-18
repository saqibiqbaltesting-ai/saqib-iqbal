/* ==========================================================================
   REDESIGN CONTROLLER — style switcher (4 styles) + dark/light bridge
   ========================================================================== */
(function () {
  if (window.__sqRedesign) return;
  window.__sqRedesign = 1;

  var KEY = "sq-style";
  var STYLES = [
    { id: "glass", name: "Glass" },
    { id: "editorial", name: "Editorial" },
    { id: "playful", name: "Playful" },
    { id: "cyber", name: "Cyber" }
  ];
  var root = document.documentElement;

  function getStyle() {
    try {
      var v = localStorage.getItem(KEY);
      if (v && STYLES.some(function (s) { return s.id === v; })) return v;
    } catch (e) {}
    return "glass";
  }

  function applyStyle(id) {
    root.setAttribute("data-style", id);
    try { localStorage.setItem(KEY, id); } catch (e) {}
    syncPanel();
  }

  /* ---- dark / light: delegate to the app's own theme toggle so React stays in sync ---- */
  function isLight() {
    return root.classList.contains("theme-light");
  }
  function setMode(light) {
    if (isLight() === light) return;
    var btn = document.querySelector(".theme-toggle");
    if (btn) {
      btn.click();
      /* the synthetic click bubbles to document and would close the panel */
      if (panel) panel.style.display = "block";
      return;
    }
    // fallback: flip the class + stored value directly
    root.classList.toggle("theme-light", light);
    try { localStorage.setItem("portfolio-theme", light ? "light" : "dark"); } catch (e) {}
    syncPanel();
  }

  /* ---------------------------------------------------------------- UI ---- */
  var panel = null;

  function buildUI() {
    if (document.querySelector(".sq-style-btn")) return;

    var btn = document.createElement("button");
    btn.className = "sq-style-btn";
    btn.type = "button";
    btn.title = "Design";
    btn.setAttribute("aria-label", "Change design style");
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="9"></circle>' +
      '<circle cx="9" cy="9.5" r="1.2" fill="currentColor" stroke="none"></circle>' +
      '<circle cx="14.5" cy="9" r="1.2" fill="currentColor" stroke="none"></circle>' +
      '<circle cx="15" cy="14.5" r="1.2" fill="currentColor" stroke="none"></circle>' +
      '<circle cx="9.5" cy="14.5" r="1.2" fill="currentColor" stroke="none"></circle>' +
      "</svg>";
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      togglePanel();
    });
    document.body.appendChild(btn);

    panel = document.createElement("div");
    panel.className = "sq-style-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Design settings");
    panel.style.display = "none";

    var grid = STYLES.map(function (s) {
      return (
        '<button class="sq-style-opt" type="button" data-style-id="' + s.id + '" aria-pressed="false">' +
        '<span class="sq-style-swatch ' + s.id + '"></span>' +
        "<span>" + s.name + "</span>" +
        "</button>"
      );
    }).join("");

    panel.innerHTML =
      "<h4>Design style</h4>" +
      '<div class="sq-style-grid">' + grid + "</div>" +
      '<div class="sq-style-row">' +
      "<span>Appearance</span>" +
      '<div class="sq-style-seg">' +
      '<button type="button" data-mode="dark">Dark</button>' +
      '<button type="button" data-mode="light">Light</button>' +
      "</div></div>";

    panel.addEventListener("click", function (e) {
      e.stopPropagation();
      var opt = e.target.closest ? e.target.closest("[data-style-id]") : null;
      if (opt) { applyStyle(opt.getAttribute("data-style-id")); return; }
      var mode = e.target.closest ? e.target.closest("[data-mode]") : null;
      if (mode) { setMode(mode.getAttribute("data-mode") === "light"); }
    });

    document.body.appendChild(panel);

    document.addEventListener("click", function () { hidePanel(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") hidePanel();
    });

    syncPanel();
  }

  function togglePanel() {
    if (!panel) return;
    var open = panel.style.display !== "none";
    panel.style.display = open ? "none" : "block";
  }
  function hidePanel() {
    if (panel) panel.style.display = "none";
  }

  function syncPanel() {
    if (!panel) return;
    var cur = getStyle();
    var opts = panel.querySelectorAll("[data-style-id]");
    for (var i = 0; i < opts.length; i++) {
      opts[i].setAttribute("aria-pressed", String(opts[i].getAttribute("data-style-id") === cur));
    }
    var light = isLight();
    var dk = panel.querySelector('[data-mode="dark"]');
    var lt = panel.querySelector('[data-mode="light"]');
    if (dk) dk.setAttribute("aria-pressed", String(!light));
    if (lt) lt.setAttribute("aria-pressed", String(light));
  }

  /* ---- keep the panel's dark/light state in sync when the app toggles ---- */
  function watchTheme() {
    try {
      var mo = new MutationObserver(function () { syncPanel(); });
      mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    } catch (e) {}
  }

  /* ---- font picker: remember when the user explicitly chose a font ---- */
  function watchFontPicker() {
    document.addEventListener(
      "click",
      function (e) {
        var t = e.target;
        if (!t || !t.closest) return;
        if (t.closest(".font-row-item")) {
          try { localStorage.setItem("sq-fontpick", "1"); } catch (err) {}
          root.setAttribute("data-fontpick", "1");
        }
      },
      true
    );
    try {
      if (localStorage.getItem("sq-fontpick") === "1") root.setAttribute("data-fontpick", "1");
    } catch (e) {}
  }

  /* the legacy theme module calls applyTheme('midnight') on boot, which strips
     .theme-light and throws away the saved light/dark choice — put it back */
  function enforceTheme() {
    var want = null;
    try { want = localStorage.getItem("portfolio-theme"); } catch (e) {}
    if (want !== "light" && want !== "dark") return;
    root.classList.toggle("theme-light", want === "light");
  }

  /* ---- top scrim: the top-bar controls are individually fixed with a
     5% translucent fill, so scrolled content used to bleed straight through
     them. A soft band behind the bar keeps the row readable on every style. */
  function buildScrim() {
    if (document.getElementById("sq-top-scrim")) return;
    var d = document.createElement("div");
    d.id = "sq-top-scrim";
    d.setAttribute("aria-hidden", "true");
    document.body.appendChild(d);
  }

  function boot() {
    applyStyle(getStyle());
    buildScrim();
    buildUI();
    watchTheme();
    watchFontPicker();
    enforceTheme();
    setTimeout(enforceTheme, 0);
    setTimeout(enforceTheme, 400);
    setTimeout(enforceTheme, 1200);
    window.addEventListener("load", enforceTheme);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();

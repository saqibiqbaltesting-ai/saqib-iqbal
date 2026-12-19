# Notes for agents working on this repo

Static site (`public/`) + a small Vercel/Node API (`api/`, `routes/`).
Dev server: `http://localhost:12000` (served through the work-1 host).

## CSS cascade — read before adding styles
The kit injects `<style>` blocks **inside `<body>`** (index.html, more.html,
enhancements.js). A stylesheet linked in `<head>` can never beat them, no matter
how specific the selector. Two working options:

1. `theme-v2.css` — linked last in `<head>` **and** re-appended to `<body>` by
   `theme-v2.js` (`#v2-tail` style block) for the handful of rules that must win.
2. Inline styles set from JS with `style.setProperty(prop, value, 'important')`
   (used for the cookie pill, which the kit styles with `!important`).

If a rule "does nothing", check whether the property is set with `!important`
inside a body `<style>` block before rewriting selectors.

## Asset versioning
`public/index.html` and `public/more.html` pin `?v=N` on every asset. Bump the
query for any file you change and bump the cache name in `public/sw.js`
(`sq-pwa-vN`) so returning visitors get the new code.

## Urdu text
Sher/ghazal text must use `public/fonts/nastaliq-400.woff2` /
`nastaliq-700.woff2` (`@font-face` at the top of `theme-v2.css`). Any family
stack for Urdu needs `'Noto Nastaliq Urdu'` first — a plain `serif` fallback
renders tofu boxes on machines without Urdu fonts.

## Repo hygiene
`node_modules/` is **not** tracked (see `.gitignore`). Do not add build output,
`.env*`, or logs to git.

## Verifying layout
`public/_view.html` (kept out of git) is handy for breakpoint checks:
`/_view.html?w=390&h=844&url=/more?theme=midnight`. Delete it before committing.

## ui-2026.css (current skin)
`public/ui-2026.css` is the live design system: it is loaded last in `<head>`
and re-appended to `<body>` at runtime, so it wins the cascade. Change colours,
type and shape there, not in `main.css` / `theme-v2.css` / `redesign.css`.
Its token block re-maps every legacy variable (`--gold`, `--accent`, `--v2-*`,
`--rd-*`) onto the `--ui-*` set — use the `--ui-*` tokens in new rules.

Runtime-injected widgets (contact form, growth hub, kit overlays, dots menu)
carry inline styles with the old gold palette. Neutralise them with
`html body <selector> { ... !important }`; plain `!important` beats inline
styles, `html body` beats most kit selectors. Anything injected after load
must be restyled by id/class, never by markup edit.

Error and legal pages (`404`, `500`, `offline`, `privacy`, `terms`, `secret`)
are standalone HTML with inline CSS — they do not load the main sheets, so
copy the palette into them when the identity changes.

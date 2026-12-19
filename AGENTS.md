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

## Spacing model (vertical rhythm)
The shell layers three paddings above the hero: `.page` top padding, the hero's
own `padding-top`, and `.hero-top`'s `padding-top`. `redesign.css` sets
`html[data-style] body .hero { padding-top: clamp(64px,18vw,96px) !important }`
(0,1,3 specificity), so an override needs the same `html[data-style] body .hero`
selector — `html body .hero` is not enough and the extra ~70px reappears on
phones. Current values: `.page` 72px desktop / 68px tablet / 64px phone, hero
8px, `.hero-top` 0.

Other fixed points: `.section` `clamp(34px,4vw,50px)`, `.me-lines p` 9px,
`.footer-note` `margin-top:36px`, `#sq-dps-cards` full width (the kit pins it to
a centred 640px box).

Below 1024px `theme-v2.css` puts `.v2-portrait { grid-row: span 2 }` and
`.v2-mini { grid-column: 2 }` on the profile card; those create a phantom second
column when the card stacks. Reset both in the `max-width: 900px` block.

Layout audit trick (no test suite): build a throwaway `public/_probe.html` that
iframes the page at a fixed width, then read geometry back through
`localStorage` and `browser_get_storage`. Widths in an iframe differ from the
real window, so measure at the width you actually care about. Delete the probe
before committing.

## Light theme text visibility
`theme-v2.css` flattens `.sq-daily-card` (and friends) to `var(--v2-surface)` with
`!important`, which turned the Roz-ka-Sher card into white text on a white surface
in light mode. ui-2026.css re-paints it with the accent gradient. Two related traps:
- the kit writes per-language colours as **inline** `style="color:#f0db4f"` on
  `.sq-stack-item`; only a stylesheet `!important` rule beats inline styles.
- `.sq-daily-text` inherited `font-family: Georgia` which has no Urdu glyphs, so
  words rendered as tofu boxes. Use `var(--sq-sher-font, 'Noto Nastaliq Urdu')`.

## Page tail (/more)
`redesign.css` reserves `padding-bottom: 96px` on `#sq-page-nav.sq-nav-tail` for the
cookie bar. Override with `html[data-style] body #sq-page-nav.sq-nav-tail` (higher
specificity than `html[data-style] #sq-page-nav.sq-nav-tail`) and re-apply the 96px
only while `#sq-cookie` is still in the DOM via `:has()`.

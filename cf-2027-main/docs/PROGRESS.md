# CyberFest 2027 — visual upgrade progress

Read this first after a context reset. Branch: `feat/conclave-arenas` (from `fix/standalone-hardening`).

## How the project works
- Static site, no framework build. `src/` is the source of truth; `node tools/build.mjs` regenerates `app/app.js`.
  - `src/Main.html` + `src/Main.js`: hero/intro bird animation (14 feather pieces), nav, scene bar, section rail.
  - `src/Sections.html` + `src/Sections.js`: all content sections (about → footer).
  - `src/runtime.js`: tiny template runtime (`{{binding}}`, `<sc-for>`, `<sc-if>`, `<dc-import>`), React 18 UMD.
- Scroll-driven CSS vars set by `Sections.frame()`: `data-sp="e"` → `--e` (enter 0..1), `"t"` → `--t`, `"p"` (pinned) → `--p`.
  When reduced motion is on, nothing is live and every var falls back to its default (usually 1 = final state).
- Local preview with production headers/CSP: `node tools/serve.mjs 5174` (launch config `cf-2027`).
- Perf probe: `tools/perf-probe.js` (idle rAF/s, scroll frame timing, transfer size).
- Emblem source space ≈ 1720×890; piece boxes in `Main.js setupPieces()` (L1–L6 left wing, R1–R6 right wing, CT/CB body).

## Direction (chosen)
"One emblem, two wings." The bird is the brand's strongest asset and the intro already splits it toward two arenas.
- CTF = the left wing. Six feathers = six expected categories. Dark, precise: feathers sit unlit until a category is
  chosen (touch/keyboard/pointer), then that feather is revealed in ice blue. Theme: hidden signals, discovery.
- Hackathon = the right wing. Pinned sequence: loose parts (Ideate) → feathers snap into their slots along
  construction marks (Build) → solid wing joins the body (Impact). Theme: construction, working prototype.
- Rejected: editorial-poster-only direction (less specific to CyberFest); blueprint/terminal direction (generic hacker look).
- Palette unchanged (#060709 ground, #ECEFF3 paper, #9CCFEA ice signal). Space Grotesk / DM Sans / IBM Plex Mono kept.
- No new dependencies. Replace canvas network + morphing blobs with feather artwork (cheaper, on-brand).

## Baseline (before) — evidence
Screenshots: `docs/shots/before-*.jpg`. Measured in the Claude desktop browser pane (Chromium, emulated viewport,
fast Windows PC — NOT a real Android phone).
- 1440×900 warm scroll pass: p50 16.7ms, p90 16.8ms, 2–3 frames >33ms, one 333ms hitch. Transfer 165KB, 22 requests, DOM 810.
- 390×844: page height 20,137px (~24 screens). Scroll p50 16.7, p90 16.8–16.9, 1–3 frames >33ms.
- Idle rAF/s: first reading (≤5) was an artefact of a throttled pane. Re-measured A/B against a baseline worktree
  (`../cf-2027-baseline`, launch config `cf-2027-baseline`, port 5175) under identical conditions: baseline ≈114/s at
  top and schedule, 174/s at CTF (hero tick + dust loop never stop; CTF canvas loop on top).
- Weaknesses: CTF top half mostly empty on desktop; category list is hover-only (no touch/keyboard); network canvas
  barely visible on desktop; 3× "To be announced" cells. Hackathon blobs read as generic filler, phone version is a
  block mosaic; three identical dashed "Theme to be announced" cards; repeated TBA across event/schedule/sessions.

## Log
- Split app.js → src/ + tools/build.mjs (verified identical templates/classes).
- Round 1 (2bbac86): CTF = left wing with categories as buttons; Hackathon = right wing assembly in pinned stage;
  festival→conclave; TBA consolidation (schedule rows, speaker circles, theme cards, essentials). Critic: CTF lost its
  CTF subject (wing ≠ flags), feedback off-screen, half-body reads as "X", template repetition (eyebrows, rails).
  Perf/a11y: hero loops forever, dim steps 1.95:1, vh jump on Android, full re-render on scroll state, dialog focus.
- Round 2 (aa21265): capture board (hatched → explored white → cleared body), ghost opposite wings, board+list same
  row, phone mini board; hero loops pause off-screen (idle rAF 114/s → 0 past the hero); rail + numbered eyebrows
  removed; step floor 0.7; earlier reveals + focus-within; vh threshold; shouldComponentUpdate; menu focus trap and
  restore; dock label; register email; static fallback. Phone page 20,137 → 16,826px.
- Rejected: drop "Think. Break. Solve." (club's own slogan, in og metadata); radio pattern for categories (buttons
  are open-and-mark actions, aria-pressed kept).

- Round 3 (4de3f4e, 0e6d108, 23b0e4e): app/boot.js (non-blocking React load, SRI, unpkg fallback, no inline
  scripts, CSP hashes dropped); CTF board beside list (desktop) / sticky above list capped at 28vh (phone);
  aria-current + spoken explored state; cleared body ice blue; Register left-aligned with reunited bird; eyebrows only
  on arenas; partners as one honest line (no slot counts, no hatching); phone header Sections button; dock split into
  label + next button; menu navigation focuses the target section; phone intro 1.8H.
- Final reviews: design critic reports no remaining high/medium issues beyond those fixed in 23b0e4e; a11y/perf
  reviewer confirms boot.js failure path and CSP; remaining items below are low.

## Final measurements (Chromium emulation, fast Windows PC, localhost; NOT a real Android phone)
390x844, baseline worktree vs current, same session:
- Page height 20,137 -> ~15,000px; DOM nodes 746 -> 573; transfer 192 -> 155KB.
- Idle rAF/s past the hero: 112-174 -> 0. Scroll pass p50/p90: 17.5/18.2ms -> 16.7/16.8ms.
- Warm-cache load: FCP 144 -> 44ms (static fallback paints before React), LCP 144 -> 116ms, DCL 101 -> 20ms.

## Known limitations / next
- Not tested on a real low-end Android phone; numbers above are emulation on a fast PC.
- Sessions keeps its "Expert sessions" label (it anchors the two-column header on the light section).
- Reduced motion: hero shows the static first scene; scene-5 hero buttons stay hidden (header Register and the
  sections below remain available).
- Google Fonts stylesheet is still render-blocking; hero pieces keep will-change after the hero.
- Dock still hides on scroll down (menu now also reachable from the header on phones).
- Baseline worktree for A/B lives at ../cf-2027-baseline (remove with `git worktree remove ../cf-2027-baseline`).

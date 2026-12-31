# Independent Agent-as-Judge Evaluation Report (`JUDGE_REPORT.md`)

- **Evaluator Role**: Independent Agent-as-Judge (`teamwork_reviewer`, Gate 2 Shard A)
- **Repository**: `/Users/ford/dev/stellate` (`next` at `9714fe464` + working tree overhaul)
- **Evaluation Basis**: Direct repository & CSS/JS/C++ inspection, read-only automated verification suites, and live headless Chromium inspection (`1440×900` desktop and `390×844` mobile touch) across the Stellate 88 web studio and `site/` promo website.
- **Verdict**: **PASS** — **6 / 6 rubric criteria >= 4 (mean 4.67 / 5), 0 blockers**.

---

## 1. Quantitative Rubric Scorecard

Scale: `1` = broken/unacceptable · `3` = uneven · `4` = production-quality · `5` = exemplary  
Pass threshold: **`>= 4` on every criterion, `0` blockers**.

| # | Criterion | Score | Status | Key Evidence Summary |
| :--- | :--- | :---: | :---: | :--- |
| 1 | **Visual Hierarchy & 4-Surface Contrast** | **5 / 5** | PASS | Unified `--pl-ground` (`#e8ebeb`) → `--pl-face` (`#fcfcfa`) → `--pl-up` (`#ffffff`) → `--pl-ink` (`#1c1e21`) tokens across app & `site/`; clear primary/secondary contrast and tabular numerals; zero page errors. |
| 2 | **Grid Alignment (`docs/GRID.md` + `grid-check.mjs`)** | **4 / 5** | PASS | `6415/6544` sizes on grid (**98%**, up from 96%); `node tools/grid-check.mjs --check` passes with 0 regressions; non-exempt chrome CSS cleaned while respecting hardware exemptions; `0px` horizontal overflow on all tested desktop & phone views. |
| 3 | **Submenu Organization for Long Menus** | **5 / 5** | PASS | `P.menu` declarative `{ label, items }` cascades with edge-flipping, `ArrowRight`/`ArrowLeft`/`Escape` keyboard navigation, and `< 720px` single-column `.pl-sub-back` drill-back; `songMenu`, `trackMenu`, and `chalkMenu` cleanly grouped. |
| 4 | **Cohesive Modern Icon Set & Zero Old Icon Misuse** | **5 / 5** | PASS | `405` SVG glyphs current in [`ui/kit/iconsvg.js`](../../ui/kit/iconsvg.js); `tests/icons-svg.test.mjs` **5/5** pass (`wave (stage.lfo)` & `wave (stage.canon)` added); **0** `art/instruments/` icons in Map view, chrome, or `site/`. |
| 5 | **View-by-View Coverage & UX Quality** | **4 / 5** | PASS | All 11 views/workflows verified end-to-end (Mixer `Final Mix -> Reverb -> Delay`, front-and-center Lab Main Mix, direct LFO click without `mods` tab, non-modal Map zoom + `+ Bus` + `Tab` toggle, offline+online deduplicated Scores, exact SPL caret, overlap-free Notation, Canvas guides/`Dots`, 3D Room acoustics/physics, non-blob App Builder, ~240–300+ char One-Line songs, guided Genre Editor). |
| 6 | **Promo Website (`site/index.html` + `site/find-*.html`)** | **5 / 5** | PASS | Imports `daw/kit/plain.css`, preserves 4-surface palette & grid tokens, `0px` horizontal overflow at `1440×900` & `390×844`, mobile nav/Find drawers work, zero broken local links/assets, Tour & Features aligned with overhauled capabilities, [`site/instruments.js`](../../site/instruments.js) & [`site/retire.js`](../../site/retire.js) intact. |

---

## 2. Automated Verification Matrix (Independently Executed)

| Check Command | Result | Exact Observed Output |
| :--- | :--- | :--- |
| `npm run quality:check` | **PASS** | DSP Registry Parity 8/8; Command Graph Audit 2395 commands (0 duplicates, 0 missing handlers); `s88m::` math clean (`Guitar.cpp`, `Stage.cpp` fixed); 241 C++ headers clean; 13 RT files clean. |
| `npm run spl:check` | **PASS** | All 21 SPL parity & index checks up to date (`2707` SPL files, `1340` entries, `ui/library-index.json` & `ui/spl/strings.json` synced). |
| `npm run typecheck` | **PASS** | `typecheck: ok (842/2946 files at standard, 2107 in ledger)` + `kits:check` ok (`26` kits, acyclic DAG, `.mjs`/`.d.ts` parity, `33` handbook examples) + `names` + `cache_tags` + `os_packages`. |
| `node tools/grid-check.mjs` & `--check` | **PASS** | `6415 of 6544 sizes are on the grid (98%)`. Non-exempt chrome files (`atlas-time.css`, `surface.css`, `daw.css`, `wave-view.css`, `room-recording.css`, `lesson-writing.css`) reduced to `0`; `--check` exits `0`. |
| `node tools/make_icon_svgs.mjs --check` & `node tests/icons-svg.test.mjs` | **PASS** | `ui/kit/iconsvg.js is current: 405 icons, every one drawn`; `5 passed` (`stage.lfo`, `stage.canon`, style & filename checks). |
| `node tests/doc-links.test.mjs` | **PASS** | `doc links: 22139 in 769 files, all lead somewhere`. |
| `node tools/genres.js --check` & `node --test tests/drawers.test.mjs` | **PASS** | `540 genres and 7 studies from their scripts equal ui/genres.json`; packed drawers (`540 genres, 7 studies, 549 patches, 108 kits, 177 ops`) match. |
| `node --test tests/one-line.test.mjs` | **PASS** | `32 passed` across all 15 compositions (`acid`..`waltz`) and parser semantics. |
| `node --test tests/m2-overhaul.test.mjs` | **PASS** | PDMX `work_best=1` deduplication & multi-attribute filters, offline `ui/room-scores.js` (478 works), Lab `.lab-main-mix`, and `Final Mix -> Reverb -> Delay` serial `S.mix.inserts` chain with undo. |
| `node --test tests/wave1-acceptance.test.mjs` | **PASS** | Headless Chromium black-box suite (`6/6` passed): `songMenu`/`trackMenu` submenus & keyboard nav, offline Scores room, Lab Main Mix & Master `Final Mix -> Reverb -> Delay`, non-modal Map zoom + `+ Bus`, `Tab` 5-view cycling, `mods` tab removal & direct LFO click. |
| `node --test tests/table/{room,radiation,piano-air,hearing,made,plate}.test.mjs` | **PASS** | `62 passed`, `0 failed` across room acoustics, wall finishes, radiation, piano-air coupling, and physics plates. |
| `node tests/score-engrave.test.mjs` & `tests/notation-regressions.test.mjs` | **PASS** | All engraving & notation regression tests passed (`0` failures). |
| `node --test tests/notes-heard.test.mjs tests/mends10-web.test.mjs tests/arrange-picture.test.mjs tests/daw-devices.test.mjs tests/labs-song.test.mjs tests/fx-pictures.test.mjs` | **PASS** | `40 passed`, `0 failed` (`1` skipped because `CHROME_PATH` env was unset for inline Model Lab check). |
| `node tests/later.test.mjs` | **PASS** | `109` startup scripts + `391` lazy scripts verified up to date. |
| `node tools/rehearse.mjs post-rock` | **PASS** | All 4 takes (`producer`/`guitarist` × main/held) completed with `0` silent steps. |
| `node --test tests/model-lab-drawings.test.mjs tests/next-acceptance.test.mjs` | **PASS** | Model Lab SVG drawings & `next` acceptance tests pass. |
| `node --test tests/instrument-tree.test.mjs` | **NOTE (Pre-existing)** | Fails only on stale assertion at `tests/instrument-tree.test.mjs:222` (`assert.equal(instKitCount, 77)` vs `81` InstrumentKit patches already present at base `9714fe464` and expected by `tests/browser/model-lab.mjs:55`). Not caused by overhaul. |

---

## 3. Criterion-by-Criterion & View-by-View Findings

### 3.1 Visual Hierarchy & 4-Surface Contrast (`5 / 5`)
- **Tokens verified in live DOM** at both `1440×900` and `390×844`: `--pl-ground: #e8ebeb`, `--pl-face: #fcfcfa`, `--pl-up: #ffffff`, `--pl-ink: #1c1e21`, `--pl-dark: #1c1e21`, `--mod: 6px`, `--unit: 36px` (desktop) / `45px` (phone).
- Primary actions use dark ink (`--pl-dark` `#1c1e21` with `#fff` label) or `--pl-hot` on the promo hero, secondary buttons use raised `--pl-button-face` / `--pl-button-edge`, active toggles use `--pl-active` (`#dcebea`) with `--pl-active-ink` (`#145b5c`), and `output` readouts enforce `tabular-nums`.

### 3.2 Grid Alignment (`4 / 5`)
- `ui/atlas-time.css` (`35 → 0`), `ui/surface.css` (`15 → 0`), `ui/daw.css` (`10 → 0`), `ui/kit/wave-view.css` (`15 → 0`), `ui/room-recording.css` (`12 → 0`), `ui/kit/lesson-writing.css` (`5 → 0`), and `ui/handwriting.css` (`23 → 2`) were systematically brought onto `6px`/`36px`/`42px` scales.
- Hardware/domain exemptions per [`docs/GRID.md`](../GRID.md) (`stellate-85.css`, `parts.css`, `hw-controls.css`, `rack-matrix.css`, `rack.css`, `drone-machine.css`, `hundred-panel.css`, `rack-case.css`) remain intact.
- **Live viewport audit**: `document.documentElement.scrollWidth === window.innerWidth` (`overflowX === 0`) across Arrange, Mixer, SPL Editor, Notation, Compose/Genre Editor, Scores, and Map at both `1440×900` and `390×844`.
- *Non-blocking observation*: Compact secondary badges inside Arrange track headers (`[data-k="tr0.kit"]`, `tr0.lanes`, `tr0.menu`) measure `16×24px`; `w: 16` is slightly narrower than the `24px` ideal minimum in [`docs/HIG.md`](../HIG.md).

### 3.3 Submenu Organization (`5 / 5`)
- [`ui/kit/plain.js`](../../ui/kit/plain.js) `P.menu` implements declarative submenus (`{ label, items }`) with `.pl-sub` cascading panels, RTL/viewport edge collision flipping, `ArrowRight`/`ArrowLeft`/`Escape` keyboard traversal, and `< 720px` single-column `.pl-sub-back` drill-back.
- Live Chromium verified:
  - `songMenu`: `Settings` submenu (`Language`, `Note names`, `Shortcuts`) opens on click/hover/`ArrowRight`, closes back on `ArrowLeft`/`Escape`.
  - `trackMenu`: right-click menu exposes nested submenus cleanly.
  - `chalkMenu` (Canvas): condensed to `7` top-level items with `4` submenus (`Layer 1 · Layers`, `Style & Track`, `Clear entire canvas`, `More · New chalk`).
  - Phone (`390×844`): clicking `Settings` in `songMenu` drills in place with `button.pl-sub-back` (`"Settings"`, `subPopCount === 0`) and returns cleanly.

### 3.4 Cohesive Modern Icon Set & Zero Old Icon Misuse (`5 / 5`)
- `S88Icons` (`405` SVG icons in [`ui/kit/iconsvg.js`](../../ui/kit/iconsvg.js)) and [`ui/kit/synth-icons.js`](../../ui/kit/synth-icons.js) (`S88SynthIcons`) render consistently across tracks, mixer, effects, library, and Map view.
- `grep` across `ui/` and `site/` (excluding `ui/art/`) confirms `art/instruments/` appears only at `ui/daw-devices.js:227` for Model Lab's own 3D panel illustrations; Map view (`.za-map img[src*="art/instruments"] === 0`) and `site/` have zero old icon misuse.

### 3.5 View-by-View Coverage & UX Quality (`4 / 5`)
- **Arrange, Mixer (`Final Mix -> Reverb -> Delay`), Labs Main Mix & Direct LFOs**:
  - `dock.mods` is completely removed (`count === 0`). Dock tabs on instrument tracks are `['Clip', '<Instrument>', 'FX', 'Mix']`.
  - Clicking an LFO mover chip (`[data-k="mover.3"]`) opens inline `[data-card^="lfos"]` directly inside the `sound` tab.
  - Opening any Effect Lab (`VERBLAB`, etc.) places `.lab-main-mix` directly inside `.lab-flow` at `grid-row: 1; grid-column: 1 / -1` with live Wet/Dry readout and Mix slider.
  - Mixer master finishing chain (`[data-k="mxmaster.chain"]` → `[data-k="mx.finishing"]`) renders the 3-stage `Main -> Reverb -> Delay` flow wired via `S.mix.inserts` / `LabGrid` joins with per-stage power toggles and undo support.
- **Map View & Command Graph `Tab` Switching**:
  - Zoom-triggered auto-modals (`opensAt`) are disabled: `Meta+wheel` zoom into `t0.strip` and `bus0` produces `0` `.za-f[data-in=lock]` overlays (`front === null`) and reveals inline `Near` controls (`[data-k="near.lv0"]`, `[data-k="near.bus0.mute"]`, `[data-k="near.buslv0"]`). Explicit click still opens `place.open`.
  - `[data-k="map.bus"]` adds buses cleanly on the Map scene.
  - Unmodified `Tab` on bare song canvas or `.bar .pl-seg` cycles all 5 views (`Arrange -> Notation -> Room -> Canvas -> Map -> Arrange`) without hijacking `Tab` focus traversal inside controls (`[data-k="tr0.mute"]` focus test passed).
- **Scores Room**:
  - Works both **offline/standalone** (`478` normalized built-in works with `instruments`, `tags`, and `level`) and **online** (PDMX `work_best=1` grouping in [`tools/scores/store.mjs`](../../tools/scores/store.mjs)).
  - Deduplicates duplicate arrangements into single work rows (e.g., `Scott Joplin -> The Entertainer (2 versions)` opening an arrangement picker column), sorts `Traditional` last, and filters interactively via tag chips (`sc.tag.*`) and search.
- **SPL Editor**:
  - [`ui/room-script.css`](../../ui/room-script.css) locks `.r-script .page > pre`, `pre > div`, and `textarea` to identical `24px` line-height and `12px` top padding.
  - Live Chromium click tests verify exact `selectionStart`: desktop click on line 5 → `{ lineIdx: 4, col: 10 }`, line 8 → `{ lineIdx: 7, col: 5 }`; mobile (`390×844`) click on line 2 below a 77-char wrapped line → `{ lineIdx: 1, col: 4 }`.
- **Notation**:
  - [`ui/os/doc/score-engrave.js`](../../ui/os/doc/score-engrave.js) implements `restHitBox` + `overlapArea` collision packing across multi-voice noteheads, stems, beams, accidentals, dots, and placed rests.
  - Direct multi-voice `score.begin` probe (`4` rests, `4` notes/chords in 2 voices) and `river` SVG bounding-box inspection confirm `0` rest-over-note overlaps.
- **Canvas & 3D Room**:
  - Canvas (`#lab:handwriting/in`) renders clear pitch/drum lines, beat tinting, hover pitch badge, live `pitch · bar.beat` draw pill, `+ 4 bars` extension pill, `chalkMenu` submenus, and explicit `Dots` beat-subdivision options (`By hand (free chatter)`, `1/8 (· · 2/beat)`, …, `1/32 (········ 8/beat)`) with live `Angle > 50°` status (`[data-k="dots-info"]`).
  - 3D Room fixes in `Band.h`, `Scatter.h`, `ui/room/hud/hud.js`, and `ui/table/page.js` ensure wall-finish/mix invalidation, smooth tail transitions, `Escape` closing transform overlay, and Alt-orbit / Shift-pan / zoom wheel ergonomics, backed by 62/62 passing acoustic/physics tests.
- **App Builder, One-Line Songs & Genre Editor**:
  - App Builder (both inside `#room:script/in` via `script-mode-builder` and standalone `apps/app-builder/index.html`) renders `0` `.s88-ab-node` blobs, using flat grid-snapped studio panels/widgets, 7 palette tabs (including `Kits` & `Starters`), and 4 inspector tabs (`Properties`, `Sound & FX`, `Rules`, `LLM`) with `0px` overflow.
  - One-Line songs include 15 full ~240–300+ character multi-section compositions (`acid`, `blues`, `drone`, `dub`, `fugue`, `gamelan`, `jungle`, `lofi`, `maths`, `minuet`, `phases`, `round`, `samba`, `techno`, `waltz`), all verified via Script REPL `lines` and `tests/one-line.test.mjs`.
  - Genre Editor (`#room:compose/in`) organizes `540` genres + `7` studies, displays a 4-step `.w-guide`, supports `+ Blank` / `From song`, drum/chord/theme/section editing, auditioning, and saving under `Yours`.

### 3.6 Promo Website (`site/index.html` + `site/find-*.html`) (`5 / 5`)
- Uses `@import url("daw/kit/plain.css")` and `calc(N * var(--mod))` spacing throughout [`site/home.css`](../../site/home.css) and [`site/find.css`](../../site/find.css).
- `0` broken local asset or page links across all `site/*.html` files; `0` `art/instruments/` references; `site/instruments.js` and `site/retire.js` preserved intact.
- Mobile (`390×844`) hamburger menu (`.mast .menu` → `#links`) and Find shortcut drawer (`.mast .find-toggle` → `#shortcuts`) both open cleanly with `0px` horizontal overflow across home and `find-*.html` pages.

---

## 4. Non-Blocking Follow-Up Notes (0 Blockers)

1. **Pre-existing stale count in `tests/instrument-tree.test.mjs:222`**: `assert.equal(instKitCount, 77)` fails against the `81` InstrumentKit entries present in `ui/presets/patches.json` (which `tests/browser/model-lab.mjs:55` already checks as `81`). Recommend updating `77 → 81` in a quick test-sync commit.
2. **Compact track-header badge width**: `[data-k="tr*.kit"]`, `tr*.lanes`, and `tr*.menu` measure `16×24px` (`24px` height on grid, `16px` width slightly narrower than `24px` desktop minimum in [`docs/HIG.md`](../HIG.md)).
3. **Playwright fallback in shared browser helper**: `tests/wave1-acceptance.test.mjs` includes a `FALLBACK_CHROME` path when Playwright's default cache version (`1260`) is absent and `1248` is installed, whereas `tests/browser/site.mjs` calls `chromium.launch` directly without fallback.

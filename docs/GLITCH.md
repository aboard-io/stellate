# STELLATE 88 — Glitch & Wipe Engine

Pure, canvas-free image processing modules in `ui/lib/glitch/` (`jpeg.js`, `motion.js`, `effects.js`, `wipes.js`, `worker.js`, `index.mjs`) with freestanding C++17 parity kernels in `src/vse88/glitch/`. Frames are `{ data: Uint8ClampedArray, w, h }` RGBA buffers. Every effect and wipe is deterministic by `seed`, allocates no per-frame memory after the first frame, and bounds frame history to at most 32 frames so seeking matches linear playback.

## Calling it

```js
import { effects, wipes } from './ui/lib/glitch/index.mjs';

const fx = effects.make('jpeg-crush', effects.PRESETS['jpeg-crush'][1].settings, 42);
const out = fx.frame({ data, w, h }, t, drive); // drive: number | { amount, ...perControl }

const wp = wipes.make('jpeg-collapse', { floor: 8, passes: 3, scatter: 45 }, 42);
const mix = wp.frame(frameA, frameB, progress, drive); // exact A at 0, exact B at 1
```

In a Web Worker or Node `worker_threads`, load `ui/lib/glitch/worker.js` and post `{ id, name, settings, seed, t, a, b, drive?, keep?, deadline? }` transferring `a.data.buffer` (and `b.data.buffer`). Replies arrive strictly in request order with a transferred `ArrayBuffer` (`{ id, ok, dropped: false, data, w, h, t, ms }`), or `{ id, ok: true, dropped: true, reason: 'late' }` when a newer frame is already queued or `deadline` has passed (set `keep: true` for offline export).

## Sixteen effects (`effects.SPECS` and `effects.PRESETS`)

Every effect exposes control metadata in `effects.SPECS` and three plain-word menu presets (`mild`, `strong`, `ruined`) in `effects.PRESETS[id]`.

| ID | What happens to the data | Settings (`range` / default) | Presets (mild / strong / ruined) |
|---|---|---|---|
| `jpeg-crush` | Real 8×8 AAN DCT, Annex K quantisation, subsampling and multi-pass re-encode | `quality` 1–95 (14), `passes` 1–8 (3), `chroma` 444/422/420 (`420`) | Soft web / Heavy re-save / Deep fried |
| `broken-tables` | Encodes at Q=62 then decodes DCT coeffs through mismatched quant tables | `tableScale` ¼–8× (3.2), `entries` 1–64 (30), `colour` 0–100% (65) | Ringing edges / Wrong matrix / Shattered grid |
| `dc-drift` | Biases differential DC prediction along block runs before resetting | `bias` ±64 (26), `run` 1–128 (20), `channel` Y/Cb/Cr (`Cr`) | Slight hue slip / Neon bands / Runaway luma |
| `wrong-order` | Permutes quantized 8×8 MCU blocks inside a hold window before IDCT | `distance` 1–64 (16), `affected` 0–100% (22), `hold` 1–16f (4) | Loose tiles / Torn blocks / Scrambled deck |
| `restart-loss` | Real Huffman scan with DRI/RST markers; corrupts slices and conceals until next RST | `interval` 1–64 (16), `loss` 0–100% (18), `conceal` 0–8f (3) | Single drop / Broken stream / Lost signal |
| `datamosh` | Half-pixel 16×16 motion vectors warp a held reference frame with gated residuals | `vectorGain` 0–4× (1.8), `residual` 0–100% (12), `reset` 1–64f (24) | Soft melt / Heavy bloom / Total smear |
| `lost-p-frames` | Omits predicted P-frame updates in bursts, decoding against stale references | `loss` 0–100% (45), `burst` 1–12f (5), `refresh` 2–64f (20) | Brief stutter / Dropped beats / Starved feed |
| `vector-freeze` | Captures one measured motion field and repeatedly warps later frames with it | `hold` 1–32f (12), `gain` ±3× (1.4), `residual` 0–100% (15) | Short glide / Locked drift / Reverse pull |
| `interlace` | Weaves odd or even scanlines from an earlier ring-buffer frame | `gap` 1–6f (2), `field` odd/even (`odd`), `mix` 0–100% (85) | Fine comb / Broadcast weave / Wide double |
| `head-switch` | Leaves upper lines clean; bends and adds RF noise to the lower tape-head band | `height` 1–25% (12), `slip` ±96px (58), `jitter` 0–24px (18) | Worn VCR / Bent bottom / Chewed ribbon |
| `chroma-delay` | Shifts and low-pass blurs Cb and Cr planes horizontally while Y stays sharp | `cb` ±32px (-9), `cr` ±32px (11), `blur` 0–12px (4) | Old cable / Third copy VHS / Colour spill |
| `sync-loss` | Rolls vertical raster and slips line starts only in unlocked horizontal bands | `drift` ±64px (30), `roll` ±2 scr/s (0.35), `lock` 0–100% (58) | Shaky lock / Rolling hold / No sync |
| `buffer-reuse` | Copies persistent square tiles from an older ring-buffer frame across epochs | `age` 1–32f (10), `tile` 8–128px (32), `reuse` 0–100% (24) | Ghost tiles / Frozen memory / Stuck frame |
| `pixel-sort` | Counting-sorts contiguous pixel runs whose luma lies in `[low, high]` | `low` 0–255 (42), `high` 0–255 (255), `axis` X/Y (`X`), `length` 2–512px (320) | Subtle melt / Bright streaks / Long drag |
| `feedback` | Zooms, rotates and blends the delayed output back into input with soft ceiling | `return` 0–99% (68), `zoom` 90–110% (103.5), `turn` ±15° (2.5), `delay` 1–8f (2) | Soft trails / Echo spiral / Deep tunnel |
| `dropout` | Replaces clustered tape-drop runs with shifted earlier scanlines plus RF comet heads | `length` 2–256px (128), `density` 0–100% (36), `lineOffset` 1–12 (5) | Light flecks / Tape comets / Torn oxide |

## Ten wipes (`wipes.SPECS` and `wipes.PRESETS`)

Every wipe moves both A and B, returns bit-exact A at `t <= 0` and bit-exact B at `t >= 1`, and peaks damage near `t = 0.5`. Each has three to five menu presets beside its default, in `wipes.PRESETS[id]`: they differ in the way the picture goes, not only in how much. The video editor shows them in the wipe's Preset menu.

To see them, run `node tools/glitch_sheet.mjs OUT.png --presets`. It draws the middle of each wipe with each preset. A new preset gives every setting, and `tests/glitch.test.mjs` fails when two of a wipe look alike.

| ID | How B replaces A | Settings (`range` / default) | Presets |
|---|---|---|---|
| `jpeg-collapse` | Re-encodes A harder across passes, swaps in B's coded MCUs, restores quality | `floor` 1–40 (7), `passes` 1–6 (3), `scatter` 0–100% (38) | Soft sweep / Loose blocks / Crushed sweep / Falls to bits |
| `table-swap` | Decodes A through mismatched B quantisation tables while replacing MCUs | `mismatch` 1–8× (4.2), `band` 1–64 (36), `spread` 0–100% (42) | Soft ripple / Hard edges / Static / Patchwork |
| `dc-flood` | B's block DC averages invade A with drift before B's AC detail arrives | `bias` ±64 (26), `run` 1–64 (20), `detailLag` 0–100% (48) | Dark flood / Bright flood / Fine stripes / Blocks first |
| `restart-tear` | Splices independent restart intervals and corrupts seam entropy slices | `interval` 1–64 (12), `skips` 0–8 (2), `scatter` 0–100% (36) | Clean tear / Ragged edge / Long strips / Scraps |
| `motion-theft` | Measures B's motion vectors to warp A until B's residuals restore B | `gain` 0–4× (2), `residual` 0–100% (35), `refresh` 1–32f (12) | Double picture / Slow ghost / Long smear / Quick settle |
| `decoder-catch-up` | Holds stale A tiles in bursts while progressively refreshing tiles from B | `burst` 1–12f (4), `tile` 8–64px (24), `recovery` 0–100% (55) | Fine grain / Big tiles / Movement first |
| `field-change` | Replaces one interlaced field parity with B ahead of the other | `gap` 1–8f (3), `field` odd/even (`odd`), `comb` 0–100% (45) | Soft fade / Wide comb / One field late / Torn fields |
| `tape-splice` | Sweeps a jittery head-switch boundary across the frame from A to B | `slip` ±96px (48), `band` 1–30% (14), `jitter` 0–32px (12) | Clean splice / Long bend / Rough tape / Kink |
| `colour-arrives-first` | Brings in B's shifted, blurred Cb/Cr channels ahead of B's luma | `lead` 0–100% (55), `delay` ±32px (14), `blur` 0–16px (6) | Tint first / Split colours / Worn cable / Faded colour |
| `feedback-tunnel` | Recirculates zoomed/rotated A while admitting growing blocks of B | `return` 0–98% (76), `zoom` 90–115% (105), `turn` ±20° (5) | Straight in / Falling away / Whirlpool |

## How to add a new effect

1. **Declare metadata** in `SPECS` in `ui/lib/glitch/effects.js`: `{ id, name, category, history, about, controls }` with `min`, `max`, `step`, `unit`, `default`, and `words` for every control (`history` <= 32).
2. **Add three menu presets** in `PRESETS[id]` (`mild`, `strong`, `ruined`) with plain-word names and values inside the declared control ranges.
3. **Implement the frame kernel** inside `make()` in `ui/lib/glitch/effects.js`: allocate all typed-array scratch once in `ensureSize(w, h)`, use `rand01(baseSeed, ...)` instead of `Math.random()`, respect `drive` (`p._drive`), and keep lines under 110 chars with one statement per line.
4. **Add a taste measure and test** in `tests/glitch.test.mjs` that catches the effect's cheap mistake (never flat noise or uniform mosaic), plus determinism and seek-equals-play coverage.
5. **Verify by eye and gate**: run `node tools/glitch_sheet.mjs /tmp/sheet.png`, `perl -e 'alarm 90; exec @ARGV' node tests/glitch.test.mjs`, and `node tools/products.mjs --homeless`.

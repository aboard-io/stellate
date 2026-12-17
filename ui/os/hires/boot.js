// STELLATE 88 system software: the start-up screen (spec 13.8). The logotype, the memory test, the systems coming
// online and the extensions, drawn from the start-up log (ui/model.js, window.S88Boot) and nothing else but the small
// print (BS.smallPrint): every line is a part that loaded or a check that ran, in the order it happened, with what it found and how long it took. The
// memory test is the machine's fiction; its sizes are the memory map's (M.MEMORY). It stays up while the machine
// loads, at least MIN_MS; a tap, a click or a key skips the rest of it (or, while loading, goes straight on when the
// last part is in). A part that fails is shown here, in words, with what to do. The setting (setup.boot, the song
// menu; MORE in LO-RES) is FULL, SHORT (no memory test; the plugin's, which opens often) or OFF. Loaded after the
// toolkit, so it draws while the rest of DMAOS loads. Defines window.S88BootScreen (V.boot).
(function () {
'use strict';
const G = window.S88G, K = window.S88K, M = window.S88, B = window.S88Boot;
const BS = window.S88BootScreen = /** @type {S88BootScreenApi} */ ({});

// How long the screen stays up at the least, in ms. FULL, 1200: time to read the logotype and see the lines land; a
// screen that comes and goes in less than about a second reads as a flicker, not as a screen. Short enough that a
// reload costs little, and a tap skips it. Loading that takes longer keeps it up longer, never more: past this, it
// goes the moment the last part is in. SHORT, 400: only so it never flashes.
BS.MIN_MS = { full: 1200, short: 400, off: 0 };
BS.MEMTEST_MS = 900; // the memory test counts the map in this long (inside MIN_MS)
BS.STUCK_MS = 20000; // a part still loading this long after the rest is in: said to have failed (as the engine's guard)
BS.MODES = ['full', 'short', 'off'];
BS.NAMES = { full: 'FULL', short: 'SHORT', off: 'OFF' };
/** @param {unknown} v @returns {v is BootMode} */
const isMode = v => BS.MODES.includes(/** @type {BootMode} */ (v));
const store = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } };
// the mode: the host's (a headless run says off), then ?boot=, then the setting, then FULL (the plugin: SHORT)
BS.mode = () => {
  const h = window.S88BootMode; if (isMode(h)) return h;
  const q = typeof location !== 'undefined' && /[?&]boot=(full|short|off|0|1)(&|$)/.exec(location.search || '');
  if (q) return q[1] === '0' ? 'off' : q[1] === '1' ? 'full' : /** @type {BootMode} */ (q[1]); // (the pattern's: full, short or off)
  const st = store(); let v = null; try { v = st && st.getItem('s88.boot'); } catch (e) { /* none */ }
  if (isMode(v)) return v;
  return M.plugin ? 'short' : 'full';
};
BS.setMode = (/** @type {BootMode} */ m) => { const st = store(); try { if (st) st.setItem('s88.boot', m); } catch (e) { /* private mode */ } };

// The small print under the logotype (HI-RES): the maker's line, then a notice that changes with the day. Stellate
// Computer Music's own words, 1988 to 1991 (the story: the head of docs/STELLATE88.md). Not the start-up log's: the
// one line on this screen that is not a part that loaded.
BS.MAKER = '(C) 1988 STELLATE COMPUTER MUSIC LTD.';
BS.NOTICES = [
  'PATENTS PENDING IN FOUR COUNTRIES.',
  'THE MOST ADVANCED MUSIC COMPUTER YOU WILL NEVER SEE IN A SHOP.',
  'VSE-88 VIDEO CARD SOLD SEPARATELY. KARAOKE IS THE FUTURE.',
  'REGISTER YOUR STELLATE 88 TO RECEIVE THE NEWSLETTER (QUARTERLY, WHILE IT LASTS).',
  'DEALER ENQUIRIES WELCOME. VERY WELCOME.',
  'NOT A TOY. NOT A HOME COMPUTER. A COMPUTER MUSIC SYSTEM.',
  'NOW SHOWING ON LOCAL CABLE, BETWEEN THE WEATHER AND THE SCHOOL CLOSINGS.',
  'DO NOT OPERATE NEAR A MONO CABLE FEED.',
];
BS.smallPrint = (d = new Date()) => BS.MAKER + '  ' + BS.NOTICES[Math.floor(d.getTime() / 86400000) % BS.NOTICES.length];

// ======================================================================= the state
// The Studio Hub opens immediately without a splash wall; the 1988 hardware splash screen
// now lives inside the STELLATE 88 DAW studio (BS.launchDawSplash) unless ?boot=full|short is passed.
const explicitBoot = typeof location !== 'undefined' && /[?&]boot=(full|short|1)(&|$)/.test(location.search || '');
const S = BS.state = /** @type {BootScreenState} */ ({ open: explicitBoot, s0: null, mode: BS.mode(), skip: false, ready: false, readyAt: 0, crash: null, choice: null, asked: false, last: 0 });
BS.dawBooted = explicitBoot;
BS.showing = () => S.open;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
// the machine's own lines (the native STELLATE 88's devices, timed by the machine), merged with DMAOS's by time
/** @type {BootLine[]} */
let mlog = [];
let mlogAt = -1;
const machineLog = () => {
  const w = window.S88Web;
  if (!w || typeof w.machineLog !== 'function') return mlog;
  const n = w.machineLog.version ? w.machineLog.version() : 0;
  if (n !== mlogAt) { mlogAt = n; try { mlog = w.machineLog() || []; } catch (e) { mlog = []; } }
  return mlog;
};
BS.lines = () => machineLog().concat(B.lines).slice().sort((a, b) => a.t - b.t);
// the extensions: what a check finds there (a page registered, a table loaded, a capability the host has)
const V = () => window.S88V, C = () => window.S88C;
BS.EXT = [
  { id: 'voice', after: 'samples', label: 'VOICE', icon: 'ex:voice', test: () => typeof V().voicePanel === 'function' && M.VOICE_TYPES && M.VOICE_TYPES.length + ' SINGERS' },
  { id: 'table', after: 'tables', label: 'TABLE', icon: 'ex:table', test: () => V().page('table') && M.TABLE_ROM.length && M.TABLE_ROM.length + ' SETS' },
  { id: 'cube', after: 'tables', label: 'CUBE', icon: 'ex:cube', test: () => { const n = M.TABLE_ROM.filter(t => t.dims && t.dims[1] > 1 && t.dims[2] > 1).length; return n && n + ' CUBES'; } },
  { id: 'subs', after: 'engine', label: 'SUBS', icon: 'ex:subs', test: () => C().get('sub.add') && 'IN NOTES' },
  { id: 'mangles', after: 'grooves', label: 'MANGLES', icon: 'ex:mangles', test: () => M.MANGLES && M.MANGLES.length && M.MANGLES.length + ' KINDS' },
  { id: 'chords', after: 'sounds', label: 'CHORDS', icon: 'ex:chords', test: () => V().page('chords') && M.song && (M.song.progs || []).length + ' SEQUENCES' },
  { id: 'remix', after: 'effects', label: 'TRANSITION', icon: 'ex:remix', test: () => M.REMIX_MODES && M.REMIX_MODES.length && M.REMIX_MODES.length + ' MOVES' },
  { id: 'smart', after: 'effects', label: 'SMART MIX', icon: 'ex:smart', test: () => typeof M.smartMix === 'function' && C().get('mix.smart') && 'ON THE MXA-88' },
  { id: 'band', after: 'band', label: 'COMPOSE', icon: 'ex:band', test: () => M.band && M.band.genres && M.band.genres().length && M.band.genres().length + ' GENRES' },
  { id: 'lores', after: 'sounds', label: 'LO-RES', icon: 'ex:lores', test: () => { const lo = V().lo; return lo && lo.pages.length && '320 X 200'; } },
  { id: 'midi', after: 'audio', label: 'MIDI', icon: 'ex:midi', test: () => M.plugin ? 'FROM THE HOST' : window.S88Web && window.S88Web.native ? 'IO-88' : typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function' ? 'WEB MIDI' : null },
  { id: 'floppy', after: 'grooves', label: 'FLOPPY', icon: 'ex:floppy', test: () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined' && 'SONGS AS PNG' },
];
// run the checks, in order, each a line of the log as it runs (main.js, when the rest is in)
// each extension is checked as soon as the part it stands on is in (its `after` line done), so the row fills one by
// one with the loading, not all at once at the end; main.js runs the rest when everything is in (final)
BS.extensions = (/** @type {boolean | undefined} */ final) => {
  for (const x of BS.EXT) {
    if (B.line && B.line('ext:' + x.id)) continue; // (noted already)
    const dep = x.after && B.line ? B.line(x.after) : null;
    if (!final && (!dep || dep.state !== 'ok')) continue;
    let r = null; try { r = x.test(); } catch (e) { r = null; } if (r) B.note('ext:' + x.id, x.label, String(r), { icon: x.icon, group: 'ext' });
  }
};
// main.js: the screen's start is over (err: it could not start at all)
BS.settled = (/** @type {unknown} */ err) => { S.ready = true; S.readyAt = B.clock(); if (err) { S.crash = String(err && /** @type {{ message?: string }} */ (err).message || err); S.open = true; } if (S.open && !S.loop) startLoop(); };
// open it again over the log as it stands (the tests; the start-up of this session, shown once more)
BS.replay = (mode = BS.mode()) => { Object.assign(S, { open: true, s0: null, mode, skip: false, go: false, crash: null, choice: null, asked: false }); };
// Power on the iconic Stellate 88 hardware splash when entering the STELLATE 88 DAW studio
BS.launchDawSplash = (force = false) => {
  const m = BS.mode();
  if (m === 'off' || (!force && BS.dawBooted)) return false;
  BS.dawBooted = true;
  BS.replay(m);
  return true;
};
// main.js: a press or a key while it shows. -> true if it took it
BS.input = (/** @type {{ metaKey?: boolean, ctrlKey?: boolean } | null | undefined} */ e) => {
  if (!S.open || K.dialog || S.crash) return false;
  if (e && (e.metaKey || e.ctrlKey)) return false; // (the menu's keys)
  S.skip = true; // (while loading: the rest of the lines at once)
  if (S.ready && !busy(BS.lines()).length) S.go = true; // (all in: this press opens the machine)
  return true;
};

// ======================================================================= the logotype
// STELLATE 88 in its own letters: six cells by eight, two-cell stems, set italic (each row a little right of the one
// under it), the lower rows split by speed lines; STELLATE in chrome, the 88 in the eight track colours a row each,
// and before it the badge's eight bars. c: a cell's size in pixels (7 at HI-RES, 3 at LO-RES).
/** @type {Record<string, string[]>} */
const GLYPHS = {
  S: ['.####.', '##..##', '##....', '.####.', '....##', '....##', '##..##', '.####.'],
  T: ['######', '######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..'],
  E: ['######', '##....', '##....', '#####.', '##....', '##....', '##....', '######'],
  L: ['##....', '##....', '##....', '##....', '##....', '##....', '##....', '######'],
  A: ['.####.', '##..##', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  8: ['.####.', '##..##', '##..##', '.####.', '##..##', '##..##', '##..##', '.####.'],
};
const CHROME = ['white', 'white', 'g13', 'g12', 'g11', 'g10', 'g9', 'g8'];
// the colour cycle, as a 1988 title screen: the 88's rows and the badge's bars run through the eight track colours
// (a step every CYCLE_MS), and a glint runs along STELLATE's chrome now and then; still under reduced motion
const CYCLE_MS = 110, GLINT_MS = 2600;
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
BS.cyclePhase = (/** @type {number} */ t) => calm() ? 0 : Math.floor(t / CYCLE_MS) % 8;
const geom = (/** @type {number} */ c) => ({ adv: 7 * c, space: 4 * c, slant: c >= 5 ? 2 : 1, bars: 8 * Math.max(2, c - 2) + 3 * c, drop: Math.max(1, c >> 1) });
// the logotype's width at cell c
BS.logoWidth = (/** @type {number} */ c) => { const g = geom(c); return g.bars + 8 * g.adv + g.space + 2 * g.adv - c + 7 * g.slant; };
// the speed lines: a lower row loses its bottom pixels (HI-RES 1, 2, 3; LO-RES 1 on the last two)
const rowH = (/** @type {number} */ c, /** @type {number} */ r) => c >= 5 ? c - Math.max(0, r - 4) : c - (r >= 6 ? 1 : 0);
BS.logo = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ c) => {
  const g = geom(c), sx = (/** @type {number} */ r) => (7 - r) * g.slant;
  const cells = (/** @type {number} */ x0, /** @type {string[]} */ rows, /** @type {(r: number) => Colour} */ colour, dx = 0, dy = 0) => rows.forEach((row, r) => { for (let i = 0; i < 6; ++i) if (row[i] === '#') G.fill(x0 + sx(r) + i * c + dx, y + r * c + dy, c, rowH(c, r), colour(r)); });
  const parts = []; let cx = x;
  // the badge: eight bars, each a track colour
  const bw = Math.max(2, c - 2), bg = Math.max(1, (g.bars - 3 * c - 8 * bw) / 7 | 0);
  for (let i = 0; i < 8; ++i) parts.push({ bar: i, x: cx + i * (bw + bg) });
  cx += g.bars;
  for (const ch of 'STELLATE') { parts.push({ ch, x: cx }); cx += g.adv; }
  cx += g.space;
  for (const ch of '88') { parts.push({ ch, x: cx, eights: true }); cx += g.adv; }
  // the shadow first, then the letters; the colours cycling (the phase), the glint a letter of STELLATE lit white
  const t = now(), ph = BS.cyclePhase(t), gl = calm() ? -1 : Math.floor((t % GLINT_MS) / 70) - 4; // (the glint's letter: 0..7, else none)
  let li = 0;
  for (const pass of [0, 1]) for (const p of parts) {
    const d = pass ? 0 : g.drop;
    if (p.bar != null) { for (let r = 0; r < 8; ++r) G.fill(p.x + sx(r) + d, y + r * c + d, bw, rowH(c, r), pass ? G.TRACK[(p.bar + ph) % 8] : 'g2'); continue; }
    const lit = pass && !p.eights && li++ === gl;
    cells(p.x, GLYPHS[p.ch], pass ? (p.eights ? r => G.TRACK[(r + ph) % 8] : lit ? () => 'white' : r => CHROME[r]) : () => 'g2', d, d);
  }
  return { w: cx - x - c + 7 * g.slant, h: 8 * c, word: x + g.bars };
};
// text set out across a width, letter by letter (the line under the logotype)
const spaced = (/** @type {number} */ x, /** @type {number} */ cy, /** @type {number} */ w, /** @type {string} */ s, /** @type {Colour} */ col, /** @type {FontName} */ f) => {
  const n = s.length, tw = [...s].reduce((a, ch) => a + G.tw(ch, f), 0), gap = n > 1 ? Math.max(0, (w - tw) / (n - 1)) : 0;
  let cx = x; for (const ch of s) { G.text(Math.round(cx), cy, ch, col, f); cx += G.tw(ch, f) + gap; }
};
// the eight track colours as a rule
const rule = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { for (let i = 0; i < 8; ++i) { const a = Math.round(x + w * i / 8), b = Math.round(x + w * (i + 1) / 8); G.fill(a, y, b - a, h, G.TRACK[i]); } };

// ======================================================================= the memory test
const KB = 1024;
// the regions counted, from the memory map: [name, address, bytes]; the sample ROM's size once it is known
BS.regions = () => {
  const mm = /** @type {Partial<S88Model['MEMORY']>} */ (M.MEMORY || {}), out = /** @type {BootRegion[]} */ (/** @type {[string, { at: number, size: number } | undefined][]} */ ([['ROM', mm.rom], ['RAM', mm.ram], ['VIDEO', mm.vram], ['VSE-88', mm.vse]]).filter(([, r]) => r && r.size).map(([n, r]) => ({ name: n, at: /** @type {{ at: number }} */ (r).at, size: /** @type {{ size: number }} */ (r).size }))); // (filtered: each has one)
  const sl = B.line('samples'), srom = mm.sampleRom || (sl && sl.bytes) || 0;
  if (srom) out.push({ name: 'SAMPLE ROM', at: null, size: srom });
  if (mm.sampleRam) out.push({ name: 'SAMPLE RAM', at: null, size: mm.sampleRam });
  return out;
};
// how far the count has got: bytes counted per region, in order, the whole map known so far in MEMTEST_MS (the
// sample ROM's size, when it is known only once the library is in, joins the count then); skipped or past MIN_MS, all
const counted = (/** @type {BootRegion[]} */ regs, /** @type {number} */ el) => {
  const all = S.skip || el >= BS.MIN_MS[S.mode], total = regs.reduce((a, r) => a + r.size, 0);
  let left = all ? Infinity : total * Math.min(1, el / BS.MEMTEST_MS);
  return regs.map(r => { const n = Math.min(r.size, left); left -= n; return n; });
};
const kText = (/** @type {number} */ n) => Math.floor(n / KB) + 'K';
const hex6 = (/** @type {number} */ n) => '$' + n.toString(16).toUpperCase().padStart(6, '0');

// ======================================================================= what shows now
// the lines revealed so far: all that happened, paced over MIN_MS so they land one by one (a line is never shown
// before it happens; past MIN_MS, or skipped, or failed, each shows the moment it happens)
const reveal = (/** @type {BootLine[]} */ lines, /** @type {number} */ el) => {
  if (S.skip || B.failed().length || el >= BS.MIN_MS[S.mode] || S.mode === 'off') return lines;
  return lines.slice(0, Math.ceil(lines.length * Math.min(1, el / BS.MIN_MS[S.mode])));
};
// (a part that loads behind the machine, the browser's ROMs, does not hold the start: B.behind lists them)
const busy = (/** @type {BootLine[]} */ lines) => lines.filter(l => l.state === 'busy' && !(B.behind || []).includes(l.id));
const msText = (/** @type {BootLine} */ l) => { const ms = l.state === 'busy' ? B.clock() - l.t : l.ms || 0; return ms < 1 ? '<1 MS' : Math.round(ms) + ' MS'; };
const dots = () => '.'.repeat(1 + Math.floor(now() / 250) % 3);
/** @type {Record<string, [string, Colour] | undefined>} */
const STATUS = { ok: ['OK', 'ok'], fail: ['FAIL', 'rec'] };

// ======================================================================= HI-RES, 1024 x 640
/** @param {BootLine[]} lines @param {number} el */
function drawHi(lines, el) {
  const W = G.W, H = G.H;
  G.fill(0, 0, W, H, 'black');
  const c = 7, lw = BS.logoWidth(c), lx = Math.round((W - lw) / 2), ly = 34;
  const L = BS.logo(lx, ly, c), wx = L.word, ww = lx + L.w - wx;
  rule(wx, ly + L.h + 10, ww, 3);
  spaced(wx, ly + L.h + 30, ww, 'COMPUTER MUSIC SYSTEM', 'g11', 'title');
  K.label('boot.small', 32, ly + L.h + 46, W - 64, BS.smallPrint(), 'wellDim', 'small', 'center');
  const top = 152, bot = H - 96;
  // the memory test (FULL)
  const mx = 32, mw = 300;
  if (S.mode === 'full') {
    G.text(mx, top + 4, 'MEMORY TEST', 'wellDim', 'small'); G.fill(mx, top + 11, mw, 1, 'wellLine');
    const regs = BS.regions(), done = counted(regs, el);
    let y = top + 22;
    regs.forEach((r, i) => {
      const n = done[i], ok = n >= r.size, banks = Math.max(1, Math.min(16, Math.ceil(r.size / (1 << 20)))), bw = Math.floor((mw - 4) / 16) - 2;
      G.text(mx, y, r.name, 'wellText', 'ui');
      if (r.at != null) G.text(mx + 92, y, hex6(r.at), 'wellDim', 'ui');
      K.label('boot.mem' + i, mx + 160, y, mw - 160 - 30, kText(n), 'wellText', 'ui', 'right');
      G.text(mx + mw - 20, y, ok ? 'OK' : n > 0 ? '..' : '', ok ? 'ok' : 'amber', 'ui');
      for (let b = 0; b < banks; ++b) {
        const bx = mx + b * (bw + 2), f = Math.max(0, Math.min(1, (n - b * r.size / banks) / (r.size / banks)));
        G.fill(bx, y + 9, bw, 6, 'well2'); if (f > 0) G.fill(bx, y + 9, Math.max(1, Math.round(bw * f)), 6, f >= 1 ? 'playDk' : 'amberDk');
      }
      y += 34;
    });
    const all = done.reduce((a, n) => a + n, 0), sum = regs.reduce((a, r) => a + r.size, 0);
    G.fill(mx, y - 6, mw, 1, 'wellLine');
    G.text(mx, y + 6, 'TOTAL', 'wellText', 'ui'); K.label('boot.memAll', mx + 160, y + 6, mw - 160 - 30, kText(all), 'wellText', 'ui', 'right');
    if (all >= sum) G.text(mx + mw - 20, y + 6, 'OK', 'ok', 'ui');
  }
  // the systems, coming online
  const sx = S.mode === 'full' ? mx + mw + 32 : 64, sw = W - sx - 32, sys = lines.filter(l => l.group !== 'ext'), lh = 18;
  G.text(sx, top + 4, 'SYSTEMS', 'wellDim', 'small'); G.fill(sx, top + 11, sw, 1, 'wellLine');
  const room = Math.floor((bot - top - 18) / lh), shown = sys.slice(Math.max(0, sys.length - room));
  shown.forEach((l, i) => {
    const y = top + 22 + i * lh, fail = l.state === 'fail', st = STATUS[String(l.state)];
    G.icon(l.icon || 'bt:chip', sx, y - 8, 'wellText', null, 16);
    K.label('boot.l' + i, sx + 24, y, 150, l.label || '', fail ? 'rec' : 'white', 'ui');
    K.label('boot.d' + i, sx + 180, y, sw - 180 - 112, fail ? l.why || '' : l.detail || (l.state === 'busy' ? 'LOADING' + dots() : ''), fail ? 'rec' : l.warn ? 'amber' : 'wellText', 'ui');
    K.label('boot.t' + i, sx + sw - 104, y, 64, msText(l), 'wellDim', 'ui', 'right');
    G.text(sx + sw - 28, y, st ? st[0] : dots(), st ? (l.warn && l.state === 'ok' ? 'amber' : st[1]) : 'amber', 'ui');
  });
  // the extensions, one by one as each is found
  const ext = lines.filter(l => l.group === 'ext'), ey = H - 82;
  G.text(32, ey - 6, 'EXTENSIONS', 'wellDim', 'small'); G.fill(32, ey + 1, W - 64, 1, 'wellLine');
  const slot = Math.floor((W - 64) / 12);
  ext.forEach((l, i) => { const x = 32 + i * slot; G.icon(l.icon || '', x + Math.round((slot - 32) / 2), ey + 8, 'wellText', null, 32); K.label('boot.x' + i, x, ey + 50, slot, l.label || '', 'wellText', 'small', 'center'); });
  status(H - 12, 32, W - 64, 'ui');
}

// ======================================================================= LO-RES, 320 x 200
/** @param {BootLine[]} lines @param {number} el */
function drawLo(lines, el) {
  const W = G.W, H = G.H;
  G.fill(0, 0, W, H, 'black');
  const c = 3, lw = BS.logoWidth(c), lx = Math.round((W - lw) / 2), ly = 8;
  const L = BS.logo(lx, ly, c), wx = L.word, ww = lx + L.w - wx;
  rule(wx, ly + L.h + 4, ww, 1);
  spaced(wx, ly + L.h + 12, ww, 'COMPUTER MUSIC SYSTEM', 'g11', 'small');
  let y = 56;
  if (S.mode === 'full') { // the memory test on one line: each region's count, then OK
    const regs = BS.regions(), done = counted(regs, el), cur = Math.max(0, done.findIndex((n, i) => n < regs[i].size)), all = done.every((n, i) => n >= regs[i].size);
    const r = all ? null : regs[cur];
    G.text(19, y, 'MEMORY', 'wellDim', 'small');
    K.label('boot.mem', 114, y, W - 114 - 24, all ? kText(done.reduce((a, n) => a + n, 0)) + ' TESTED' : /** @type {BootRegion} */ (r).name + ' ' + kText(done[cur]), 'wellText', 'small');
    G.rtext(W - 4, y, all ? 'OK' : '..', all ? 'ok' : 'amber', 'small');
    y += 10;
  }
  const sys = lines.filter(l => l.group !== 'ext'), lh = 13, room = Math.floor((166 - y) / lh), shown = sys.slice(Math.max(0, sys.length - room));
  shown.forEach((l, i) => {
    const ly2 = y + 2 + i * lh + 6, fail = l.state === 'fail', st = STATUS[String(l.state)];
    // (the words are a font pixel a logical pixel: thirteen letters of name, then what it found, cut where the status begins)
    const sts = st ? st[0] : dots(), dw = W - 114 - Math.max(14, G.tw(sts, 'small')) - 6;
    G.icon(l.icon || 'bt:chip', 4, ly2 - 6, 'wellText', null, 12);
    K.label('boot.l' + i, 19, ly2, 92, G.fit(l.label || '', 92, 'small'), fail ? 'rec' : 'white', 'small');
    K.label('boot.d' + i, 114, ly2, dw, G.fit(fail ? l.why || '' : l.detail || (l.state === 'busy' ? 'LOADING' + dots() : ''), dw, 'small'), fail ? 'rec' : l.warn ? 'amber' : 'wellText', 'small');
    G.rtext(W - 4, ly2, sts, st ? (l.warn && l.state === 'ok' ? 'amber' : st[1]) : 'amber', 'small');
  });
  const ext = lines.filter(l => l.group === 'ext'), slot = 24, ex = Math.round((W - 12 * slot) / 2);
  ext.forEach((l, i) => G.icon(l.icon || '', ex + i * slot + 4, 168, 'wellText', null, 16));
  status(H - 6, 8, W - 16, 'small');
}

// the bottom line: how it is going, and what a press does
/** @param {number} cy @param {number} x @param {number} w @param {FontName} f */
function status(cy, x, w, f) {
  const lo = G.mode === 'lores', all = BS.lines(), left = busy(all).length, failed = B.failed().length;
  const msg = S.crash ? 'DMAOS COULD NOT START' : failed ? (lo ? 'A PART FAILED' : 'A PART DID NOT LOAD') : S.ready && !left ? 'READY IN ' + ((S.readyAt - B.t0) / 1000).toFixed(2) + ' S' : 'STARTING' + dots();
  G.text(x, cy, msg, failed || S.crash ? 'rec' : S.ready && !left ? 'ok' : 'amber', f);
  if (S.crash || failed) return;
  const ready = S.ready && !left, hint = S.mode === 'full' ? (ready ? (lo ? 'TAP TO START' : 'CLICK OR PRESS A KEY TO START') : '') : (lo ? 'TAP TO SKIP' : 'PRESS A KEY OR CLICK TO SKIP');
  G.rtext(x + w, cy, hint, 'wellDim', f);
}

// ======================================================================= what to do when a part fails
const host = () => (M.plugin ? 'plugin' : window.S88Web && window.S88Web.native ? 'native' : 'web');
/** @param {BootLine} l */
function ask(l) {
  S.asked = true;
  const buttons = [];
  if (host() !== 'native' && typeof location !== 'undefined' && typeof location.reload === 'function') buttons.push({ label: 'TRY AGAIN', tip: 'Start again from the top', act: () => { S.choice = 'again'; location.reload(); } });
  buttons.push({ label: 'GO ON', tip: 'Start without it', act: () => { S.choice = 'go'; }, col: 'select' });
  K.ask({ title: 'A PART DID NOT LOAD', icon: 'del', w: 480, text: l.label + ': ' + l.why + (l.fix ? '\n\n' + l.fix : ''), buttons, enter: () => { K.dialog = null; S.choice = 'go'; } });
}
// DMAOS itself could not start: no screen to go on to. In words, on the start-up screen
function crashed() {
  const lo = G.mode === 'lores', f = lo ? 'small' : 'ui', w = G.W - (lo ? 16 : 128), x = lo ? 8 : 64, y0 = lo ? 72 : 260, lh = lo ? 10 : 16;
  G.fill(x - 4, y0 - 12, w + 8, lh * 6 + 16, 'black'); G.frame(x - 4, y0 - 12, w + 8, lh * 6 + 16, 'rec');
  const text = 'DMAOS could not start: ' + S.crash + '\n' + (host() === 'native' ? 'Quit and open the STELLATE 88 again.' : 'Reload the page to try again.') + ' If it happens again, write down the words above.';
  G.wrap(text, w - 8, f).slice(0, 6).forEach((s, i) => G.text(x, y0 + i * lh, s, i === 0 ? 'rec' : 'white', f));
}

// ======================================================================= the frame
// -> true while the start-up screen has the screen (main.js draws nothing else then)
BS.draw = () => {
  if (!S.open) return false;
  const t = now();
  if (S.s0 == null) S.s0 = t;
  BS.extensions(); // (each one as the part it stands on comes in)
  const el = t - S.s0, all = BS.lines();
  // the screen it will hand over to: LO-RES if the screen will open there (lo-frame.js decides, once it has loaded)
  const LO = V() && V().lo, lores = LO ? (V().U.lo.on || (LO.startMode && LO.startMode())) : (typeof location !== 'undefined' && /[?&]lores=1/.test(location.search || ''));
  G.setMode(lores ? 'lores' : 'hires');
  if (S.mode === 'full' && typeof document !== 'undefined') { const sg = document.getElementById('s88-start'); if (sg && sg.style) sg.style.display = 'none'; } // (its START press wakes the sound)
  // a part still loading long after the rest is in: it failed
  if (S.ready) for (const l of busy(all)) if (B.clock() - S.readyAt > BS.STUCK_MS && l.state === 'busy' && B.lines.includes(l)) B.fail(l.id, 'It was still loading ' + Math.round(BS.STUCK_MS / 1000) + ' s after the rest', 'Reload to try again.');
  const failed = B.failed().length;
  // done: everything in, nothing failed, shown long enough (or skipped). OFF: done the moment it is in
  if (S.ready && !S.crash && !busy(all).length && (!failed || S.choice === 'go') && (S.mode === 'full' ? (S.go || S.choice === 'go') : (S.skip || el >= BS.MIN_MS[S.mode] || S.mode === 'off' || S.choice === 'go'))) {
    S.open = false; K.dialog = S.asked ? null : K.dialog; G.resetMeasure(); return false;
  }
  if (S.mode === 'off' && !failed && !S.crash) return false; // (off: nothing drawn while it loads; the frame waits)
  G.begin();
  K.hits = []; K.panels = [];
  const lines = reveal(all, el);
  (G.mode === 'lores' ? drawLo : drawHi)(lines, el);
  if (S.crash) crashed();
  else if (failed && S.ready) {
    if (!S.asked) ask(B.failed()[0]);
    else if (!K.dialog && S.choice !== 'again') S.choice = 'go'; // (Escape: go on)
  }
  K.drawDialog();
  K.hover = K.drag ? K.drag.h : K.find(K.mouse.x, K.mouse.y);
  K.drawCursor();
  return true;
};

// ======================================================================= its own frames, until main.js's begin
let last = 0;
/** @param {number} t */
function loop(t) {
  if (!BS.ownLoop || !S.open) { S.loop = false; return; }
  requestAnimationFrame(loop);
  if (t - last < 15) return; last = t;
  try { G.resize(); BS.draw(); } catch (e) { console.error(e); }
}
function startLoop() {
  if (S.loop || typeof requestAnimationFrame === 'undefined') return;
  if (!G.g) { const cv = typeof document !== 'undefined' && document.getElementById('scr'); if (!cv) return; G.setup(cv); }
  S.loop = true; BS.ownLoop = true; requestAnimationFrame(loop);
}
BS.ownLoop = true;
if (S.open && S.mode !== 'off') {
  startLoop();
  // the pixel fonts: measured again once they are in (until then the browser measures a stand-in)
  try { if (typeof document !== 'undefined' && document.fonts && document.fonts.load) Promise.all(['ui', 'small', 'title'].map(f => document.fonts.load(G.FONTS[f].css))).then(() => G.resetMeasure(), () => {}); } catch (e) { /* the stand-in */ }
}
})();

// STELLATE 88 system software: LO-RES (spec 13.6, 13.7). The VDP-88's second video mode, the TV mode a 1988 home
// machine would have: 200 logical pixels high and 320 wide (16:10), or wider for a wider screen (LO.W: 360, 400, 433 for
// a phone's 19.5:9), drawn at two dots a logical pixel (G.D) so its icons and lines are finer than its grid (its words are a font pixel a
// logical pixel, 13.6.2: large enough to read on a phone at arm's length). On
// an iPhone in landscape a logical pixel is 5 device pixels (433 x 200 is 2165 x 1000, a logical pixel about 1.7 pt,
// so 26 px is a 44 pt finger); on a desktop, a playful TV mode and the layout for a small window. The same command registry and the same toolkit as HI-RES; only the
// arrangement changes: one thing at a time (one track, one strip, one operator), a tab bar of icons at the bottom, the
// transport always at the top, every target at least 26 logical px on its short side, nothing that only a hover tells.
// This file: the frame, its commands, the pages' registry and how they are reached (LO.add: each LO-RES page names the
// HI-RES page it stands for and the commands it reaches, spec 13.7), the tab bar and the transport, the sheets, the
// long press, the lints. The widgets are lo-kit.js; the pages ui/os/lores/lo-*.js; what LO-RES leaves out, lo-parity.js.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, X = window.S88Transport, E = window.S88Edits;
const clamp = Host.clamp;
const LO = /** @type {S88LoRes} */ (V.lo);
const TOP = 29; // the transport 0..28; the page TOP..TABY-1; the tabs the last 28 rows (TABY 172 at 200 high)
let W = 320, H = 200, TABY = 172; // the grid, LO.W x LO.H: every page lays out against its rect (LO.R), never 320 x 200
LO.R = { x: 0, y: TOP, w: W, h: TABY - TOP }; // the page's rect
Object.defineProperty(LO, 'W', { get: () => W, configurable: true });
Object.defineProperty(LO, 'H', { get: () => H, configurable: true });
Object.defineProperty(LO, 'TABY', { get: () => TABY, configurable: true });
// The width: the widest of these that the screen's shape holds, so a phone in landscape gets 433 and a 16:10 window
// 320. A few widths, not any: each one is drawn and linted by the tests (every page, view and sheet), and a
// screenshot or a layout bug names one; a width between two is the narrower one, with a little more margin.
LO.WIDTHS = [320, 360, 400, 433];
LO.fitWidth = aspect => LO.WIDTHS.filter(w => w <= aspect * 200 + 0.5).pop() || LO.WIDTHS[0];
// Held upright (Paul, 2026-12-10: "Tall grid, smaller targets"): 320 wide and as tall as the screen's shape holds, of
// these (each drawn and linted by the tests): the page grows, the transport and the tabs stay where they are. On an
// iPhone upright a logical pixel is about 3.7 device pixels, so a 26 px target is about 32 pt (on its side, 44)
LO.HEIGHTS = [200, 400, 480, 560, 640];
LO.fitHeight = aspect => aspect >= 1 ? 200 : LO.HEIGHTS.filter(h => h <= 320 / aspect + 0.5).pop() || 200;
// LO.grid: {w, d} chosen by the host (the native app's --lores W D) or the page (?lw=433&dots=1); else the width the
// window's shape holds, at two dots a logical pixel
LO.grid = null;
LO.gridQuery = search => { const w = /[?&]lw=(\d+)/.exec(search || ''), h = /[?&]lh=(\d+)/.exec(search || ''), d = /[?&]dots=([12])/.exec(search || ''); return w || h || d ? { w: w ? +w[1] : 0, h: h ? +h[1] : 0, d: d ? +d[1] : 0 } : null; };
const gridNow = () => {
  const q = LO.grid || (typeof location !== 'undefined' ? LO.gridQuery(location.search) : null) || {};
  let w = /** @type {number} */ (q.w) | 0, h = /** @type {number} */ (q.h) | 0;
  if (!w && !h) { // (the page's box: the window less its margins, as index.html's CSS has it; a phone's, its safe area; the plugin's and the native app's are the window)
    const iw = typeof innerWidth === 'number' ? innerWidth : 1024, ih = typeof innerHeight === 'number' ? innerHeight : 640, bare = M.plugin || (typeof window !== 'undefined' && window.S88Blitter);
    const a = bare || LO.phoneBox() ? iw / Math.max(1, ih) : (iw - 60) / Math.max(1, ih - 40);
    if (window.S88Blitter) { w = LO.WIDTHS[0]; h = 200; } else { h = LO.fitHeight(a); w = h > 200 ? 320 : LO.fitWidth(a); }
  }
  if (h > 200) w = 320; // (upright: 320 wide)
  return { w: Math.max(LO.WIDTHS[0], Math.min(LO.WIDTHS[LO.WIDTHS.length - 1], w || 320)), h: LO.HEIGHTS.includes(h) ? h : 200, d: q.d === 1 ? 1 : 2 };
};
LO.TOP = TOP;
// a phone (a touch screen, small): index.html's CSS gives it the whole screen less its safe areas, no margins
LO.phoneBox = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse) and (max-height: 700px)').matches || matchMedia('(pointer: coarse) and (max-width: 700px)').matches || matchMedia('(display-mode: standalone)').matches);
const lo = () => U.lo;

// ======================================================================= the pages, and how each is reached
// LO.add({ key, name, icon, tab ('more' for a card of MORE, else the page is a tab itself), hi (the HI-RES page it
// stands for, or null), views ([{key, name}]: a page of several views, one at a time), covers (the commands it
// reaches: ids, or 'prefix.*'; per view as views[i].covers), draw(r) }). tests/ui/lores.js fails when a command has
// no page here and no reason in lo-parity.js; the touch walk then has to reach it with a finger.
LO.pages = [];
LO.add = p => { if (LO.pages.some(q => q.key === p.key)) throw new Error('two LO-RES pages called ' + p.key); LO.pages.push(p); return p; };
LO.page = key => LO.pages.find(p => p.key === key);
const TABS = [
  { key: 'play', name: 'PLAY', icon: 'pPerform', hi: 'arrange', tip: 'Play a track live' },
  { key: 'notes', name: 'NOTES', icon: 'pPattern', hi: 'notes', tip: "Edit the track's pattern" },
  { key: 'arrange', name: 'ARRANGE', icon: 'pSong', hi: 'arrange', tip: 'Sections and scenes' },
  { key: 'mix', name: 'MIX', icon: 'pMix', hi: 'mix', tip: 'Strips, inserts, effects and the master' },
  { key: 'more', name: 'MORE', icon: 'more16', hi: null, tip: 'The other pages' },
];
LO.TABS = TABS;
// MORE's cards: every page of tab 'more', in the order they were added
LO.cards = () => LO.pages.filter(p => p.tab === 'more');
// the view a page shows now
// (a view may want a kind of track: 'drum', 'mono', 'pitched')
LO.kindOk = kind => !kind || (kind === 'drum' ? V.drum() : kind === 'mono' ? V.mono() : kind === 'pitched' ? !V.drum() : true);
LO.viewsOk = p => (p.views || []).filter(v => LO.kindOk(v.track));
LO.viewOf = key => { const p = LO.page(key); if (!p || !p.views) return null; const v = lo().view[key], ok = LO.viewsOk(p); return ok.find(x => x.key === v) ? v : (ok[0] || p.views[0]).key; };
// a button that shows the view and lists the others (a page of more views than a row holds: NOTES)
LO.viewBtn = (id, x, y, w, key) => { const p = /** @type {LoPage} */ (LO.page(key)), v = /** @type {Partial<LoView>} */ ((p.views || []).find(q => q.key === LO.viewOf(key)) || {});
  LO.btn(id, x, y, w, 26, { cmd: 'lo.sheet', args: { kind: 'views', page: key }, label: v.name || 'VIEW', icon: 'caret', col: 'select', tip: 'Other views of this page' }); };
// the LO-RES page a HI-RES page is shown on: a tab's, else MORE's card (PLAY and ARRANGE are both ARRANGE's)
const pageFor = (/** @type {string} */ hi) => { const l = lo(); if (hi === 'arrange') return l.tab === 'play' || (l.tab !== 'arrange' && U.arrange.view === 1) ? 'play' : 'arrange'; /* (from elsewhere: the view it was left in) */ const p = LO.pages.find(q => q.hi === hi && q.tab !== 'more') || LO.pages.find(q => q.hi === hi); return p ? p.key : null; };
LO.pageFor = pageFor;
// U.page is the truth (a command that goes to a page, such as NEW SONG, shows it here too): when it moves, LO-RES follows
function sync() {
  const l = lo();
  if (U.page === l.last) return;
  l.last = U.page;
  const k = pageFor(U.page), p = LO.page(k); if (!p || !k) return;
  if (p.tab === 'more') { l.tab = 'more'; l.card = k; } else l.tab = k;
  l.sheet = null;
}
LO.go = key => {
  const l = lo(), p = LO.page(key); if (!p) return;
  l.sheet = null;
  if (p.tab === 'more') { l.tab = 'more'; l.card = key; } else { l.tab = key; }
  if (key === 'play') U.arrange.view = 1;
  if (key === 'arrange') U.arrange.view = 0;
  if (p.hi && !V.pageWhy(p.hi)) V.go(p.hi);
  l.last = U.page;
};
// (MORE again: back to its list)
LO.goTab = tab => { if (tab === 'more') { const l = lo(); if (l.tab === 'more' && !l.sheet && !l.card && l.scr && l.scr['lo.more']) l.scr['lo.more'].y = 0; /* (on the list already: to its top) */ if (l.tab === 'more' && !l.sheet) l.card = ''; l.tab = 'more'; l.sheet = null; { const hi = l.card && (LO.page(l.card) || {}).hi; if (hi && !V.pageWhy(hi)) V.go(hi); } l.last = U.page; return; } LO.go(tab); };

// ======================================================================= the commands (scope 'lores': in force in LO-RES)
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const inBrowser = () => typeof location !== 'undefined' && !M.plugin && !(typeof navigator !== 'undefined' && /\(native\)/.test(navigator.userAgent || ''));
const store = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } };
LO.SETS = [['TONE', ['CUTOFF', 'RES', 'DECAY'], 'Cutoff, resonance and decay'], ['DRIVE', ['DRIVE', 'ENV', 'AGE'], 'Drive, filter envelope and age'],
  ['MIX', ['LEVEL', 'PAN', 'SENDA'], 'Level, pan and send A'], ['SENDS', ['SENDA', 'SENDB', 'SENDC'], 'The three sends'], ['EQ', ['EQLO', 'EQMID', 'EQHI'], 'The strip EQ, low, mid and high'],
  ['PADS', [], 'Each drum pad, to mute or solo']]; // (PADS: a drum track's only)
LO.setOk = v => !!LO.SETS[v] && (LO.SETS[v][0] !== 'PADS' || V.drum());
C.def({ id: 'view.lores', args: { on: 'int?' }, scope: 'global', lores: true, label: 'LO-RES', noIcon: 'a video mode: its label', on: () => !!U.lo.on,
  tip: () => U.lo.on ? 'Switch to HI-RES' : 'Switch to LO-RES',
  gen: (c, r) => ({ on: rnd(r, 2) }), run: (c, a) => {
    const on = a.on != null ? (a.on ? 1 : 0) : (U.lo.on ? 0 : 1);
    // Both consoles share the draft. The keyboard belongs to the outgoing field.
    if (on !== U.lo.on && K.edit?.id === (on ? 'console.field' : 'lo.con.field')) K.commitEdit();
    U.lo.on = on; U.lo.last = '';
    if (inBrowser() && store()) try { /** @type {Storage} */ (store()).setItem('s88.lores', String(U.lo.on)); } catch (e) { /* private mode */ } } });
const tabArg = (/** @type {CommandArgs} */ a) => TABS.find(t => t.key === a.tab) || TABS[0];
C.defs('lores', [
  { id: 'lo.tab', args: { tab: 'str' }, label: (c, a) => tabArg(a).name, icon: (c, a) => tabArg(a).icon, on: (c, a) => lo().tab === a.tab && !lo().sheet, when: (c, a) => !!TABS.find(t => t.key === a.tab),
    tip: (c, a) => tabArg(a).tip, gen: (c, r) => ({ tab: TABS[rnd(r, TABS.length)].key }), run: (c, a) => { LO.goTab(a.tab); } },
  { id: 'lo.card', args: { card: 'str' }, label: (c, a) => a.card ? ((LO.page(a.card) || {}).name || a.card) : 'MORE', icon: (c, a) => a.card ? (LO.page(a.card) || {}).icon || 'more16' : 'left',
    on: (c, a) => lo().tab === 'more' && lo().card === (a.card || ''), when: (c, a) => !a.card || !!LO.cards().find(k => k.key === a.card),
    tip: (c, a) => a.card ? ((LO.page(a.card) || {}).tip || 'Open ' + ((LO.page(a.card) || {}).name || a.card)) : 'Back to the list of pages',
    gen: (c, r) => { const k = LO.cards(); return r() < 0.2 ? { card: '' } : { card: k[rnd(r, k.length)].key }; },
    run: (c, a) => { const l = lo(); if (!a.card) { l.tab = 'more'; l.card = ''; l.sheet = null; return; } LO.go(a.card); } },
  { id: 'lo.view', args: { page: 'str', v: 'str' }, label: (c, a) => ((((LO.page(a.page) || {}).views || []).find(v => v.key === a.v)) || {}).name || 'A VIEW', noIcon: 'its label',
    on: (c, a) => LO.viewOf(a.page) === a.v, when: (c, a) => !!(((LO.page(a.page) || {}).views || []).find(v => v.key === a.v)),
    tip: (c, a) => ((((LO.page(a.page) || {}).views || []).find(v => v.key === a.v)) || {}).tip || 'Show this',
    gen: (c, r) => { const ps = LO.pages.filter(p => p.views); const p = ps[rnd(r, ps.length)], vs = /** @type {LoView[]} */ (p.views); return { page: p.key, v: vs[rnd(r, vs.length)].key }; },
    run: (c, a) => { lo().view[a.page] = a.v; lo().sheet = null; } },
  { id: 'lo.track', args: { d: 'int' }, label: (c, a) => a.d < 0 ? 'THE TRACK BEFORE' : 'THE NEXT TRACK', icon: (c, a) => a.d < 0 ? 'left' : 'right', keys: ['left', 'right'], keyArgs: (c, key) => ({ d: key === 'left' ? -1 : 1 }),
    when: (c, a) => (a.d === -1 || a.d === 1) && !lo().sheet,
    tip: (c, a) => lo().tab === 'mix' && LO.viewOf('mix')!=='inserts' ? (a.d < 0 ? 'The strip before' : 'Next strip, then the master') : a.d < 0 ? 'Previous track' : 'Next track',
    gen: (c, r) => ({ d: r() < 0.5 ? -1 : 1 }), run: (c, a) => LO.step(a.d) },
  { id: 'lo.set', args: { v: 'int' }, label: 'WHICH BARS', noIcon: 'its label', short: (c, a) => (LO.SETS[a.v] || LO.SETS[0])[0], on: (c, a) => lo().set === a.v, when: (c, a) => a.v >= 0 && a.v < LO.SETS.length && LO.setOk(a.v),
    tip: (c, a) => 'PLAY shows ' + (LO.SETS[a.v] || LO.SETS[0])[2].toLowerCase() + '. Tap for the next', gen: (c, r) => ({ v: rnd(r, LO.SETS.length - (V.drum() ? 0 : 1)) }), run: (c, a) => { lo().set = a.v; } },
  { id: 'lo.explain', args: {}, label: 'WHAT IS THIS?', noIcon: 'its label, a question mark', on: () => !!lo().explain, tip: () => lo().explain ? 'Turn info off' : 'Tap a control to see what it does',
    gen: () => ({}), run: () => { const l = lo(); l.explain = l.explain ? 0 : 1; l.tip = l.explain ? { text: 'Tap a control to see what it does', id: 'lo.info' } : null; } },
  { id: 'lo.tipClose', args: {}, label: 'CLOSE', icon: 'windowClose', when: () => !!lo().tip, tip: 'Close the card', gen: () => ({}), run: () => { lo().tip = null; } },
  { id: 'lo.sheet', args: { args: 'obj?', cmd: 'str?', i: 'int?', k: 'int?', kind: 'str', mode: 'str?', op: 'int?', p: 'int?', page: 'str?', slot: 'int?', t: 'int?', title: 'str?' }, label: (c, a) => (SHEET_NAMES[a.kind] || [])[0] || 'A LIST', icon: (c, a) => (SHEET_NAMES[a.kind] || [])[1] || 'more16',
    when: (c, a) => !!SHEETS[a.kind] && (a.kind !== 'pick' || !!C.get(a.cmd)) && (a.kind !== 'views' || !!(LO.page(a.page) || {}).views) && (!(/** @type {Record<string, any>} */ (SHEET_WHEN))[a.kind] || (/** @type {Record<string, any>} */ (SHEET_WHEN))[a.kind](a)),
    whyNot: (c, a) => ((/** @type {Record<string, any>} */ (SHEET_WHY))[a.kind] && (/** @type {Record<string, any>} */ (SHEET_WHY))[a.kind](a)) || 'Nothing to list', tip: (c, a) => (SHEET_NAMES[a.kind] || [])[2] || 'A list',
    gen: (c, r) => { const ks = Object.keys(SHEETS).filter(k => k !== 'pick' && k !== 'views'), kind = ks[rnd(r, ks.length)]; return Object.assign({ kind }, /^slot/.test(kind) ? { slot: rnd(r, 3), mode: r() < 0.5 ? 'move' : 'copy' } : {}); },
    run: (c, a) => { lo().sheet = Object.assign({}, a, { sc: { y: 0, v: 0 } }); } },
  { id: 'lo.sheetClose', args: {}, label: 'CLOSE THE LIST', icon: 'windowClose', when: () => !!lo().sheet, tip: 'Close the list', gen: () => ({}), run: () => { lo().sheet = null; } },
]);
// next and previous: a track (PLAY, NOTES), a strip (MIX: past the last track, the master)
LO.step = d => {
  const l = lo(), n = M.song.tracks.length;
  if (l.tab === 'mix') {
    if (LO.viewOf('mix')==='inserts') {
      C.exec('mix.slot',{t:(U.track+d+n)%n,slot:0});
      return;
    }
    if (l.master) { l.master = 0; V.selectTrack(d < 0 ? n - 1 : 0); return; }
    if ((d > 0 && U.track >= n - 1) || (d < 0 && U.track === 0)) { l.master = 1; return; }
  }
  V.selectTrack((U.track + d + n) % n);
};

// ======================================================================= the transport: always at the top
function transport() {
  const sm = G.look === 'smooth';
  G.fill(0, 0, W, TOP - 1, sm ? 'mBar' : 'face'); G.fill(0, 0, W, 1, sm ? 'mBorder' : 'faceHi'); G.fill(0, TOP - 1, W, 1, sm ? 'mBorder' : 'black');
  const y = 1, h = 26, f = K.flow(2, y, 2), T = M.transport || {}, st = V.chart();
  LO.btn('lo.t.play', f.take(30), y, 30, h, { cmd: 'transport.play', solidOn: true, label: '', col: 'play', ink: 'ink' });
  if (!lo().sheet && LO.tutorial(2,TABY,W-64,h)) {
    V.tutorialFocus(TABY-4,W,TOP);
    const lesson=window.S88App.help.step();
    if (lesson?.part?.check && lesson.touch)
      K.elide('lo.t.listen',68,y+h/2,W-136,lesson.touch[1],'ink','small','center');
    if (window.S88App.help.step()) {
      const ready=window.S88App.help.stepReady();
      LO.btn('lo.t.next',W-60,TABY,58,h,{cmd:'tutorial.skip',label:ready?'NEXT':'SKIP',icon:null,primary:ready});
    }
    LO.btn('lo.t.stop', 34, y, 30, h, { cmd: 'transport.stop', label: '' });
    LO.btn('lo.t.undo', W - 64, y, 30, h, { cmd: 'edit.undo', label: '' });
    if (window.S88App.help.arrangeGoal()?.undo) G.frame(W-64,y,30,h,'amber',2);
    LO.btn('lo.t.end', W - 32, y, 30, h, { cmd: 'tutorial.stop', label: '', icon: 'windowClose' });
    return;
  }
  LO.btn('lo.t.loop', f.take(30), y, 30, h, { cmd: 'transport.loop', label: '', col: 'select' });
  LO.btn('lo.t.stop', f.take(30), y, 30, h, { cmd: 'transport.stop', label: '' });
  LO.btn('lo.t.rec', f.take(30), y, 30, h, { cmd: 'transport.rec', solidOn: true, label: '', col: 'rec', acc: 'rec', ink: 'white', inkOff: 'recDk' });
  // where it is, and what plays, on the little LCD
  // (a wider screen: the LCD takes the room, and says the song's name and where it is)
  const lw = 62 + (W - 320), lx = f.take(lw); G.well(lx, y, lw, h, 'lcd');
  const pos = T.playing ? Math.max(0, Math.floor(M.heardSteps())) : 0, bar = Math.floor(pos / 16) + 1, beat = Math.floor(pos % 16 / 4) + 1;
  const ps = bar + '.' + beat; // (past bar 999 there is no room for the beat)
  K.label('lo.t.pos', lx + 3, y + 8, 42, G.tw(ps, 'small') > 42 ? String(bar) : ps, T.playing ? 'lcdText' : 'lcdDim', 'small');
  // the state; looping, the scene that loops (as HI-RES's SCENE button names it)
  const lp = X.looping(st), sn = lp ? G.fit((M.song.scenes[V.playingScene()] || {}).name || X.LABEL[st.state], 40, 'small') : X.LABEL[st.state];
  K.label('lo.t.state', lx + 3, y + 19, 40, sn, st.state === 'RECORDING' ? 'rec' : T.playing ? 'lcdText' : 'lcdDim', 'small');
  K.region(lx, y, 44, h, { id: 'lo.t.posr', tip: 'Bar and beat' });
  if (lw > 100) { const sec = M.song.sections[U.arrange.at | 0], sc = sec && M.song.scenes.find(q => q.id === sec.scene);
    K.elide('lo.t.song', lx + 44, y + 8, lw - 64, M.song.name || '', 'lcdText', 'small'); K.elide('lo.t.where', lx + 44, y + 19, lw - 64, (sc && sc.name) || '', 'lcdDim', 'small'); }
  if (V.budgetGauge) V.budgetGauge('lo.t.budget', lx + lw - 17, y + 2, 15, h - 4, { tell: true }); // the slots, ROM and RAM (section 22)
  LO.num('lo.t.bpm', f.take(58), y, 58, h, Object.assign(/** @type {CommandBinding & { min: number, max: number, disabled?: boolean }} */ (C.bind('song.bpm')), { label: 'BPM' }));
  LO.btn('lo.t.undo', f.take(30), y, 30, h, { cmd: 'edit.undo', label: '' });
  LO.btn('lo.info', W - 32, y, 30, h, { cmd: 'lo.explain', label: '?', font: 'title', col: 'amber', ink: 'ink' });
}

// ======================================================================= the tab bar: icons, at the bottom (where a thumb is)
function tabBar() {
  const sm = G.look === 'smooth';
  G.fill(0, TABY - 1, W, H - TABY + 1, sm ? 'mBar' : 'g3'); G.fill(0, TABY - 1, W, 1, sm ? 'mBorder' : 'black');
  // (a tab: its icon, then its name beside it, at the size of every other word. Each is as wide as its name asks, and
  // what is left over is shared out: five of equal width would not hold ARRANGE at 320)
  const l = lo(), need = TABS.map(T => 16 + 3 + Math.ceil(G.tw(T.name, 'small'))), spare = Math.max(0, W - need.reduce((a, n) => a + n, 0));
  let x = 0;
  TABS.forEach((T, i) => {
    const x1 = i === TABS.length - 1 ? W : Math.round(x + need[i] + spare / TABS.length), w = x1 - x, on = l.tab === T.key && !l.sheet, id = 'lo.tab.' + T.key, ix = x + Math.round((w - need[i]) / 2);
    if (sm) {
      if (on) { G.fill(x, TABY, w, H - TABY, 'mPanelHi'); G.fill(x + 4, TABY, w - 8, 2, 'mAccent'); }
      G.icon(T.icon, ix, TABY + 6, on ? 'mInk' : 'mMuted', on ? 'mAccent' : null, 16);
      K.label(id + '.l', ix + 19, TABY + 14, need[i] - 19, T.name, on ? 'mInk' : 'mMuted', 'small');
    } else {
      if (on) { G.fill(x, TABY - 1, w - 1, H - TABY + 1, 'g13'); G.fill(x, H - 1, w - 1, 1, 'white'); G.fill(x + w - 1, TABY, 1, H - TABY, 'black'); }
      else K.bevel3(x + 2, TABY + 2, w - 4, H - TABY - 3, K.isDrag(id), 'g11');
      G.icon(T.icon, ix, TABY + 6, on ? 'ink' : 'g3', on ? 'amber' : null, 16);
      K.label(id + '.l', ix + 19, TABY + 14, need[i] - 19, T.name, on ? 'ink' : 'g3', 'small');
    }
    K.region(x, TABY, w, H - TABY, { id, cursor: 'finger', cmd: 'lo.tab', args: { tab: T.key }, tip: C.tipOf('lo.tab', { tab: T.key }), click: () => C.exec('lo.tab', { tab: T.key }) });
    x = x1;
  });
}

// ======================================================================= a page's header: back (a card), its views
// A card of MORE: back to the list, its icon and name; a page of several views: one button a view (the one shown lit).
// o.right: px kept on the right for the page's own buttons. Returns the rect under it.
// The one way to show a title and its actions (docs/HIG.md 5): o.actions, the page's few actions, a button each from
// the right end ({ id, w (30: an icon), o: the button's }); o.back, the button at the left when it is not MORE's list
// (a room: LEAVE); o.icon, the title's.
LO.header = (r, p, o0 = {}) => {
  const o = /** @type {any} */ (o0), acts = /** @type {{ id: string, w?: number, o: ButtonOpts }[]} */ ((o.actions || []).filter(Boolean));
  let ax = r.x + r.w - 2; acts.slice().reverse().forEach(a => { const aw = a.w || 30; ax -= aw; LO.btn(a.id, ax, r.y + 1, aw, 26, Object.assign({ label: '' }, a.o)); ax -= 2; });
  const x = r.x + 2, w = r.w - 4 - (acts.length ? r.x + r.w - 2 - ax - 2 : o.right || 0), y = r.y + 1, card = p.tab === 'more';
  let cx = x;
  if (card) { LO.btn('lo.back', cx, y, 28, 26, o.back || { cmd: 'lo.card', args: { card: '' }, label: '', ...(p.key === 'help' ? { icon: 'more16' } : {}) }); cx += 30; }
  if (p.views && p.views.length > 1) {
    // (a linked view: reached from a button of another, not a tab. The tabs are of one width where that holds every
    // name; where it does not, each is as wide as its name asks: MIX's six at 320)
    const vs = p.views.filter(v => !v.linked), cur = LO.viewOf(p.key);
    const vDrop = vs.some(v => !!v.icon) && vs.some(v => !v.icon);
    const need = vs.map(v => Math.ceil(G.tw(v.name, 'small')) + (!vDrop && v.icon ? 17 : 0) + 6), eq = K.cols(cx, x + w - cx, vs.map(v => v.w || '1fr'), 2);
    const cs = eq.every((c, i) => c[1] >= need[i]) ? eq : LO.fitCols(cx, x + w - cx, need, 2);
    vs.forEach((v, i) => LO.btn('lo.v.' + p.key + '.' + v.key, cs[i][0], y, cs[i][1], 26, { cmd: 'lo.view', args: { page: p.key, v: v.key }, label: v.name, icon: vDrop ? null : (v.icon || null), on: cur === v.key || ((/** @type {Partial<LoView>} */ (/** @type {LoView[]} */ (p.views).find(q => q.key === cur) || {})).parent === v.key), col: 'select' }));
  } else if (card) { const ic = o.icon || p.icon, z = G.iconSizes(ic).includes(16) ? 16 : 12; G.icon(ic, cx + 2 + (16 - z) / 2, y + 5 + (16 - z) / 2, 'ink', 'amber', z); LO.title(cx + 22, y + 13, x + w - cx - 24, o.title || p.name); }
  return { x: r.x, y: r.y + 29, w: r.w, h: r.h - 29 };
};

// ======================================================================= the sheets: full-screen lists
// SHEETS[kind](sheet) -> {title, items: [{label, hint, icon, col, on, cmd, args, act}]}: a row runs its command (or
// act) and the sheet closes
/** @type {Record<string, string[]>} */
const SHEET_NAMES = { room: ['THE STUDIO', 'more16', 'Its steps, the lesson, the editor'], djLoad: ['LOAD', 'open', 'Load a song on this deck'], insertOwners: ['INSERTS','mixRoute','Choose a track, group or pad'], groupInputs: ['GROUP INPUTS','mixRoute','Choose tracks for this group'], sceneLinks: ['LINKED CLIPS','link','Find every clip that uses this scene'], chipPictures: ['CHIP PICTURES','pVid','Try a picture on the video chip'], videoScenes: ['SCENES', 'filmMotion', 'Choose a scene for this layer'], clipMangles: ['MANGLE', 'flip', 'Change this clip and leave the other appearances alone'], paintTools: ['PAINT TOOLS', 'pencil', 'Choose a drawing tool'], voices: ['VOICES', 'star', 'Load a voice: the factory\'s or one you saved'], word: ['THE WORD', 'pVoice', 'The word picked: its sounds, how early, how it is said'], tracks: ['TRACKS', 'hand', 'Choose a track, or add one'], patterns: ['PATTERNS', 'pPattern', "Choose a pattern"], presets: ['PRESETS', 'star', 'Load a preset into the track'],
  songs: ['OPEN A SONG', 'open', 'Open a song'], grooves: ['GROOVES', 'star', 'Load a groove into the pattern'], inserts: ['INSERTS', 'link', "The strip's inserts"],
  slot: ['THIS INSERT', 'link', 'Remove, move or copy this insert'], slotTo: ['MOVE OR COPY TO', 'hand', 'Move or copy the insert to'], smooth: ['SMOOTH', 'stairs', 'How long a move takes'],
  pick: ['CHOOSE', 'caret', 'The choices'], views: ['VIEWS', 'more16', "Choose a view"] };
// a sheet that lists nothing until there is a thing to list for (a clip's mangles with no clip): LO.sheetWhen[kind](args)
// says whether it can open, LO.sheetWhy[kind](args) why not. The button that opens it is then a ghost by itself
/** @type {Record<string, (a: any) => boolean>} */ const SHEET_WHEN = {}; /** @type {Record<string, (a: any) => string>} */ const SHEET_WHY = {};
/** @type {any} */ (LO).sheetWhen = SHEET_WHEN; /** @type {any} */ (LO).sheetWhy = SHEET_WHY;
/** @type {S88LoApi['SHEETS']} */
const SHEETS = LO.SHEETS = {
  tracks: () => ({ title: 'TRACKS', items: /** @type {LoItem[]} */ (M.song.tracks.map((t, i) => ({ label: (i + 1) + ' ' + t.name, hint: window.S88App.trackListen(M.song,t).label || D.MODE_NAME(t.mode), cmd: 'track.select', args: { t: i }, on: i === U.track, col: G.TRACK[i % 8], art: t.patch && t.mode !== 3 && t.mode !== 4 ? D.soundArt(t.patch) : undefined })))
    .concat([{ head: 'ADD A TRACK' }, { label: '+ POLY', cmd: 'track.add', args: { mode: 0 } }, { label: '+ MONO', cmd: 'track.add', args: { mode: 1 } }, { label: '+ DRUMS', cmd: 'track.add', args: { mode: 3 } }]) // (greyed when the song is full: a tap says why)
    .concat(C.when('track.add', { mode: 0 }) ? V.addTrackItems().filter(it => it.cmd === 'track.addPreset').map(it => ({ label: '+ ' + /** @type {CommandArgs} */ (it.args).name, hint: it.hint, cmd: it.cmd, args: it.args })) : []) }), // (the presets: only when one can be added)
  patterns: () => { const tr = V.tr(); return { title: tr.name + ': PATTERNS', items: LO.patternActions().concat(tr.patterns.map((p, i) => ({ label: p.name + ' · ' + p.len + ' STEPS', cmd: 'pattern.queue', args: { t: U.track, value: i }, on: i === V.patternIndex(U.track), col: G.TRACK[U.track % 8] })))
    .concat(LO.newNotes(), [{ label: '+ NEW PATTERN', cmd: 'pattern.new' }, { label: 'DUPLICATE ' + V.pattern().name, cmd: 'pattern.dup' }, { label: 'INIT ' + V.pattern().name, cmd: 'pattern.clear' }, { label: 'DELETE ' + V.pattern().name, cmd: 'pattern.delete' }]) }; },
  // the track's inserts (MIX): a slot opens its sheet
  inserts: () => { const tr = V.tr(), l = V.inserts(tr); return { title: tr.name + ': INSERTS', items: l.map((x, i) => ({ label: (i + 1) + ' ' + x.type, hint: x.on === 0 ? 'BYPASSED' : '', cmd: 'lo.sheet', args: { kind: 'slot', slot: i } })) }; },
  // a slot: remove it, or move it or copy it (the next sheet says where)
  slot: s => { const tr = V.tr(), x = V.inserts(tr)[s.slot]; if (!x) return { title: tr.name + ': NO INSERT ' + (s.slot + 1), items: [] };
    const a = { t: U.track, slot: s.slot };
    return { title: tr.name + ' · ' + (s.slot + 1) + ' ' + x.type, items: [{ label: 'REMOVE', cmd: 'insert.remove', args: a }, { label: 'MOVE TO…', cmd: 'lo.sheet', args: { kind: 'slotTo', slot: s.slot, mode: 'move' } }, { label: 'COPY TO…', cmd: 'lo.sheet', args: { kind: 'slotTo', slot: s.slot, mode: 'copy' } }] }; },
  // where it goes: another slot of this strip (move), or the end of another strip's (a full one says so)
  slotTo: s => { const t = U.track, tr = V.tr(), x = V.inserts(tr)[s.slot], copy = s.mode === 'copy'; if (!x) return { title: tr.name + ': NO INSERT ' + (s.slot + 1), items: [] };
    const cmd = copy ? 'insert.copy' : 'insert.move', here = /** @type {LoItem[]} */ (copy ? [] : V.inserts(tr).map((q, j) => j === s.slot ? null : { label: 'SLOT ' + (j + 1) + ' HERE', hint: q.type, cmd, args: { t, slot: s.slot, to: j } }).filter(Boolean));
    return { title: (copy ? 'COPY ' : 'MOVE ') + x.type + ' TO', items: here.concat(/** @type {LoItem[]} */ (M.song.tracks.map((q, i) => (i === t && !copy) ? null : { label: (i + 1) + ' ' + q.name, hint: V.inserts(q).length >= 3 ? 'FULL' : V.inserts(q).length + '/3', col: G.TRACK[i % 8], cmd, args: { t, slot: s.slot, toT: i } }).filter(Boolean))) }; },
  // SMOOTH (PLAY): how long a move takes to arrive
  smooth: () => ({ title: 'SMOOTH', items: D.SMOOTH.map((n, v) => ({ label: n, hint: v === 0 ? 'AT ONCE' : '', cmd: 'perform.smooth', args: { v }, on: LO.smoothNow() === n })) }),
  presets: () => { const pk = V.presetPicker({}); return { title: pk.title, items: pk.items.map(it => ({ label: it.name, hint: it.cat, cmd: 'preset.load', args: { name: it.name } })) }; },
  grooves: () => { const pk = V.presetPicker({ for: 'grooves' }); return { title: 'GROOVES', items: pk.items.map(it => ({ label: it.name, hint: it.cat, cmd: 'preset.load', args: { for: 'grooves', name: it.name } })) }; },
  songs: () => {
    const F = U.files; if (!F.songs && !F.loading) { F.loading = true; window.S88L.api('listSongs').then(l => { F.songs = Array.isArray(l) ? l.map(x => ({ name: x.name, modified: x.modified, png: x.png })) : []; F.loading = false; }, () => { F.songs = []; F.loading = false; }); }
    return { title: 'OPEN A SONG', items: [{ label: 'EMPTY SONG', cmd: 'song.init' }]
      .concat((F.songs || []).map(s => ({ label: s.name, hint: 'SAVED', cmd: 'disk.open', args: { name: s.name, kind: 'saved' } })))
      .concat(window.S88App.filesParts.songsListed().map(t => ({ label: t.name, hint: t.needs ? 'NEEDS ' + t.needs : 'DEMO', cmd: 'disk.open', args: { name: t.name, kind: 'demo', file: t.file } }))) }; // (the demos, then the extras)
  },
  // a choice (LO.pick): every option of a command's value
  pick: s => { const b = C.bind(s.cmd, s.args || {}), opts = LO.optsOf(s.cmd, s.args || {}), cur = LO.getOf(s.cmd, s.args || {});
    const items = opts.map((op, i) => { const it = typeof op === 'string' ? { label: op } : op; return { label: it.label, hint: it.hint, icon: it.icon, art: /** @type {any} */ (it).art, col: it.col, leads: it.leads, disabled: it.disabled, tip: it.tip, on: cur === i, cmd: s.cmd, args: Object.assign({}, s.args, { value: it.value ?? i }), act: () => b.set(i) }; });
    // options in groups (the filter's types, section 50): listed group by group under a heading each, as HI-RES's menu
    const g = K.groupRows(opts);
    return { title: s.title || C.labelOf(s.cmd, s.args || {}), items: g ? g.rows.map((r, j) => g.map[j] < 0 ? { head: r.label } : items[g.map[j]]) : items }; },
};
SHEETS.views = s => { const p = /** @type {LoPage} */ (LO.page(s.page) || LO.page('notes')); return { title: p.name, items: LO.viewsOk(p).map(v => ({ label: v.name, cmd: 'lo.view', args: { page: p.key, v: v.key }, on: LO.viewOf(p.key) === v.key })) }; };
LO.sheetDef = s => { const def = SHEETS[s.kind] && SHEETS[s.kind](s); return def; };
// NEW NOTES (ARRANGE's cell menu, here in a track's PATTERNS): a new empty pattern for the scene you are on (its first
// section; else the section chosen), as long as it, played there; NOTES opens on it
LO.newNotes = () => {
  const s = M.song, sc = s.scenes[/** @type {number} */ (s.curScene)], k0 = sc ? s.sections.findIndex(q => q.scene === sc.id) : -1, k = k0 >= 0 ? k0 : (U.arrange.at | 0), a = { k, t: U.track };
  return C.when('cell.newNotes', a) ? [{ label: '+ NEW NOTES · ' + ((E.sceneOf(s, k) || {}).name || 'HERE'), cmd: 'cell.newNotes', args: a }] : [];
};
function sheet() {
  const s = /** @type {LoSheet} */ (lo().sheet), def = LO.sheetDef(s); if (!def) { lo().sheet = null; return; }
  const y0 = TOP, h = H - TOP;
  G.fill(0, y0, W, h, 'g2');
  // (it may hold a name: cut, not a lint. One too long to show large is at the size of the other words, whole)
  const watch=window.S88App.help.step();
  const target=watch?.args ? def.items.findIndex(it=>{
    if (it.cmd!==watch.cmd || !it.args) return false;
    if (watch.cmd==='track.select') return it.args.t===watch.args?.t;
    if (watch.cmd==='preset.load') return it.args.name===watch.args?.name && it.args.for===watch.args?.for;
    if (watch.cmd==='song.key') return it.args.value===watch.args?.value;
    if (watch.cmd==='song.scale') return it.label===watch.args?.value;
    return false;
  }) : -1;
  const title=target>=0?'CHOOSE '+def.items[target].label:def.title;
  K.elide('lo.sh.title', 6, y0 + 15, W - 44, title, 'white', G.tw(title, 'title') <= W - 44 ? 'title' : 'small');
  LO.btn('lo.sh.x', W - 32, y0 + 1, 30, 26, { cmd: 'lo.sheetClose', label: '' });
  LO.list('lo.sh', { x: 0, y: y0 + 29, w: W, h: h - 29 }, def.items, { reveal:target, headInk: 'g12', per: def.per ?? (s.cmd==='motion.scene' || s.kind==='places' ? 1 : undefined), state: s.sc = s.sc || { y: 0, v: 0 }, after: () => { lo().sheet = null; } });
}

// ======================================================================= what a thing does: a long press, or ? then a tap
// (in the words of a finger: a tap, a double tap). A value's card can also type it (the number pad), reset it, and
// modulate or automate it: what a right-click does on HI-RES.
const touchWords = LO.touchWords = (/** @type {unknown} */ s) => String(s).replace(/[Dd]ouble-click/g, m => m[0] === 'D' ? 'Double-tap' : 'double-tap').replace(/[Rr]ight-click/g, m => m[0] === 'R' ? 'Press and hold' : 'press and hold').replace(/\b([Cc])lick(s?)\b/g, (m, c, p) => (c === 'C' ? 'Tap' : 'tap') + p);
LO.tipOf = h => touchWords((h && (h.tip || (h.cmd && C.tipOf(h.cmd)))) || '');
// A new touch dismisses the previous message. Keep any feedback the tap itself produces.
let dismissedToast=K.toast;
K.tapHook = (h, x, y, e) => {
  LO.pointer = (e && e.pointerType) || 'mouse';
  if (!U.lo.on) return false;
  dismissedToast=K.toast;
  const l = lo();
  if (l.tip && !(h && /^lo\.(tip|info)/.test(h.id))) l.tip = null; // any tap closes the card
  if (l.explain && h && h.id !== 'lo.info' && !/^lo\.tab\./.test(h.id) && !h.layer) { const t = LO.tipOf(h); if (t) l.tip = { text: t, id: h.id }; return true; }
  return false;
};
// the actions a long press offers on a value: TYPE, RESET; on a destination, MODULATE and AUTOMATE
const cardActs = (/** @type {Region | null | undefined} */ h) => {
  if (!h) return [];
  const out = /** @type {CardAct[]} */ ([]);
  if (h.set && h.min != null && h.max != null && h.get) out.push({ id: 'type', label: 'TYPE', cmd: 'dialog.answer', tip: 'Type a value with the number pad', act: () => LO.numpad(String(h.tip || 'A VALUE').split(/[.:]/)[0].slice(0, 30), /** @type {LoValueHooks} */ (h)) });
  if (h.set && h.def != null) out.push({ id: 'reset', label: 'RESET', cmd: 'dialog.answer', tip: 'Reset', act: () => /** @type {LoValueHooks} */ (h).set(/** @type {number} */ (h.def)) });
  else if (h.dbl) out.push({ id: 'reset', label: 'RESET', cmd: 'dialog.answer', tip: 'Reset', act: () => /** @type {() => void} */ (h.dbl)() });
  (h.extra || []).forEach(x => { if (C.when(x.cmd, x.args || {})) out.push(x); });
  // (the manual at this control's command, if it has one there)
  const H = window.S88App.help; if (h.cmd && H && H.find(h.cmd)) out.push({ id: 'help', label: 'HELP', cmd: 'help.open', args: { cmd: h.cmd }, tip: 'What this is for, in the manual' });
  if (h.dest && C.get('mod.modulate')) { const a = { dst: h.dest.id, t: h.dest.t }; if (C.when('mod.modulate', a)) out.push({ id: 'mod', label: 'MODULATE', cmd: 'mod.modulate', args: a }); if (C.when('lane.automate', a)) out.push({ id: 'auto', label: 'AUTOMATE', cmd: 'lane.automate', args: a }); }
  return out;
};
function tipCard() {
  const l = lo(), fresh = K.toast!==dismissedToast && K.now() - K.toast.t < 3000;
  // a hover still for a while with a mouse (never on a touch screen): the same card
  const hover = !l.tip && LO.pointer !== 'touch' && K.hover && !K.drag && K.mouse.inside && K.now() - K.mouse.still > 900 && !K.tipHide ? LO.tipOf(K.hover) : '';
  const text = l.tip ? l.tip.text : hover || (fresh ? K.toast.text : '');
  if (!text) return;
  const acts = l.tip && l.tip.h ? cardActs(l.tip.h) : [];
  const LH = 12, w = W - 12, lines = G.wrap(text, w - 16, 'small').slice(0, 5), th = Math.max(LO.MIN, lines.length * LH + 8), h = th + (acts.length ? 30 : 0), x = 6, y = TABY - 4 - h, ty = y + (th - lines.length * LH) / 2 + LH / 2;
  K.overlayBegin(1);
  const sm = G.look === 'smooth';
  if (!sm) G.fill(x + 3, y + 3, w, h, 'black');
  G.rfill(x, y, w, h, sm ? 5 : 0, sm ? 'mCard' : (l.tip || hover ? 'tip' : 'paper')); G.rframe(x, y, w, h, sm ? 5 : 0, sm ? 'mBorderHi' : 'ink');
  // (a card floats over the page: it is meant to cover what is under it, until a tap closes it)
  if (l.tip) K.region(x, y, w, h, { id: 'lo.tip', cursor: 'finger', float: true, cmd: 'lo.tipClose', tip: 'Tap to close', click: () => C.exec('lo.tipClose') });
  lines.forEach((s, i) => K.elide('lo.tip.' + i, x + 7, ty + i * LH, w - 14, s, fresh && !l.tip && !hover ? (sm ? 'rec' : 'recDk') : (sm ? 'mInk' : 'ink'), 'small'));
  // (each as wide as its word asks: five of one width would not hold MODULATE at 320)
  if (acts.length) { const cs = LO.fitCols(x + 4, w - 8, acts.map(a => Math.ceil(G.tw(a.label, 'small')) + 6), 2); acts.forEach((a, i) => LO.btn('lo.tip.' + a.id, cs[i][0], y + th, cs[i][1], 26, { cmd: a.cmd, args: a.args, label: a.label, icon: null, tip: a.tip, click: () => { l.tip = null; if (a.act) a.act(); else C.exec(a.cmd, a.args); } })); }
  K.overlayBegin(0);
}
// a press held still for half a second: the card says what it does (and the release does not click it)
function longPress() {
  const d = K.drag; if (!d || d.long || d.moved || K.now() - d.t0 < 550) return;
  if (d.h.kind === 'text') { d.long = true; if (d.h.hitAt && K.edit) { const e = K.edit; e.caret = e.anchor = d.h.hitAt(K.mouse.x, K.mouse.y); e.from = [e.caret, e.caret]; e.gran = 1; e.t = K.now(); } return; } // a long press in a field: the caret there (no card)
  if (d.h.layer) return;
  const t = LO.tipOf(d.h); if (!t) return;
  d.long = true; lo().tip = { text: t, id: d.h.id, h: d.h };
}

// ======================================================================= the lints, LO-RES's: every target finger-sized, nothing off its page
LO.targetLint = (from = 0) => {
  for (let i = from; i < K.hits.length; ++i) {
    const h = K.hits[i]; if (h.small || !(h.down || h.click || h.move || h.dbl || h.wheel || h.hwheel)) continue;
    const s = Math.min(h.w, h.h); if (s < LO.MIN - 0.01) K.lint.set('target:' + h.id, { id: h.id, text: '(a target ' + Math.round(h.w) + 'x' + Math.round(h.h) + ': smaller than ' + LO.MIN + ' px)', need: LO.MIN, have: Math.floor(s) });
  }
};
const boundsLint = (/** @type {number} */ from, /** @type {Rect} */ R) => {
  for (let i = from; i < K.hits.length; ++i) { const h = K.hits[i]; if (h.layer) continue; if (h.x < R.x - 0.5 || h.y < R.y - 0.5 || h.x + h.w > R.x + R.w + 0.5 || h.y + h.h > R.y + R.h + 0.5) K.lint.set('bounds:' + h.id, { id: h.id, text: '(outside the page: ' + Math.round(h.x) + ',' + Math.round(h.y) + ' ' + Math.round(h.w) + 'x' + Math.round(h.h) + ')', need: Math.round(h.x + h.w), have: R.x + R.w }); }
};

// ======================================================================= which mode a screen opens in (spec 13.7)
// ?lores=1 or ?lores=0 first; then, in a browser, the mode chosen last (localStorage); then a phone-sized touch screen
// (a coarse pointer, and a viewport smaller than HI-RES's 1024 x 640) opens in LO-RES. The plugin's window and the
// native app are never switched by themselves (their windows are sized for HI-RES; the app takes --lores), but for
// the plugin on an iPhone or an iPad (the iOS app, the AUv3 in GarageBand or AUM): there its view is the screen's
// size, and a phone's opens in LO-RES by the same rule (not remembered: the plugin keeps nothing in the page)
LO.query = search => { const m = /[?&]lores=([01])(&|$)/.exec(search || ''); return m ? m[1] === '1' : null; };
LO.phone = (w, h, coarse) => !!coarse && (w < 1024 || h < 640);
// iOS or iPadOS (an iPad's web view says Macintosh, but has a touch screen)
LO.ios = nav => !!nav && (/iPhone|iPad|iPod/.test(nav.userAgent || '') || (/Macintosh/.test(nav.userAgent || '') && /** @type {number} */ (nav.maxTouchPoints) > 1));
LO.startMode = () => {
  const q = typeof location !== 'undefined' ? LO.query(location.search) : null; if (q != null) return q;
  if (M.plugin && LO.ios(typeof navigator !== 'undefined' ? navigator : null)) return LO.phone(typeof innerWidth === 'number' ? innerWidth : 1024, typeof innerHeight === 'number' ? innerHeight : 640, true);
  if (!inBrowser()) return false;
  const st = store(); let v = null; try { v = st && st.getItem('s88.lores'); } catch (e) { /* none */ }
  if (v === '1' || v === '0') return v === '1';
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return LO.phone(typeof innerWidth === 'number' ? innerWidth : 1024, typeof innerHeight === 'number' ? innerHeight : 640, coarse);
};

// ======================================================================= the frame
let booted = false;
LO.frame = () => {
  if (!booted) { booted = true; if (LO.startMode()) U.lo.on = 1; }
  const on = !!U.lo.on;
  if (on) { const gr = gridNow(), md = G.MODES.lores; if (md[0] !== gr.w || md[1] !== gr.h || md[2] !== gr.d) G.setLores(gr.w, gr.d, gr.h); W = G.MODES.lores[0]; H = G.MODES.lores[1]; TABY = H - 28; LO.R.w = W; LO.R.h = TABY - TOP; }
  G.setMode(on ? 'lores' : 'hires');
  if (!on) return false;
  G.begin();
  const sm = G.look === 'smooth';
  if (sm) G.fill(0, 0, W, H, 'mDesk'); else G.dither(0, 0, W, H, 'desk', 'desk2');
  if (!M.song) { G.text(8, 20, 'STARTING…', 'white', 'title'); return true; }
  V.followEngine();
  if (U.track >= M.song.tracks.length) U.track = M.song.tracks.length - 1;
  sync();
  const l = lo(), R = LO.R;
  if (l.sheet && !SHEETS[l.sheet.kind]) l.sheet = null;
  try {
    if (l.sheet) { const h0 = K.hits.length; sheet(); boundsLint(h0, { x: 0, y: TOP, w: W, h: H - TOP }); }
    else {
      const page = /** @type {LoPage} */ (l.tab === 'more' ? (LO.page(l.card) && l.card ? LO.page(l.card) : LO.page('more')) : LO.page(l.tab) || LO.pages[0]);
      G.fill(R.x, R.y, R.w, R.h, sm ? 'mPanel' : 'face');
      G.clip(R.x, R.y, R.w, R.h);
      const h0 = K.hits.length;
      try { page.draw(R, page); } finally { G.unclip(); }
      boundsLint(h0, R);
      if (!window.S88App.help.tut()?.steps.every(s=>s.touch)) tabBar();
      else G.fill(0,TABY,W,H-TABY,'g2');
    }
  } catch (err) { G.text(8, 60, 'ERROR: ' + /** @type {Error} */ (err).message, 'rec', 'small'); V.errors.push(String(err && /** @type {Error} */ (err).stack || err)); if (typeof console !== 'undefined') console.error(err); }
  try { transport(); } catch (err) { V.errors.push(String(err && /** @type {Error} */ (err).stack || err)); }
  // a cube laid over the whole screen, EXPAND (K.cube.overlay): the transport and the tabs under it, its band's BACK the way back
  if (!l.sheet && M.song) try { const h1 = K.hits.length, S = { x: 0, y: 0, w: W, h: H }; if (K.cube.overlay(S, { touch: LO.MIN, row: LO.ROW, num: LO.num, btn: LO.btn })) boundsLint(h1, S); }
  catch (err) { V.errors.push(String(err && /** @type {Error} */ (err).stack || err)); }
  longPress();
  if (window.S88App.room && window.S88App.room() && !(l.tab === 'more' && l.card === 'studios')) window.S88App.roomTick(); // (a room's step is checked wherever its work is done: its line is written on NOTES)
  V.studyStrip();
  if (V.courseCard) V.courseCard(); // a course's card, over any page (os/hires/course-card.js)
  // The open course fills the screen. Its own words already report the phase and Check.
  if ((!U.course.open && !window.S88App.studyVisible()) || lo().tip) tipCard();
  LO.drawMenu();
  if (K.dialog && (!K.dialog.input || !K.edit)) K.drawDialog();
  LO.drawKeyboard();
  LO.drawNumpad();
  LO.targetLint();
  if (LO.pointer === 'touch' && !K.drag) K.mouse.inside = false; // a finger lifted: nothing is under it, no pointer drawn
  K.hover = K.drag ? K.drag.h : K.mouse.inside ? K.find(K.mouse.x, K.mouse.y) : null;
  K.drawCursor();
  return true;
};
})();

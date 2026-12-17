// STELLATE 88 system software: the frame. Row one is the machine's front panel: the logo and the transport. Row two
// is the song (its name, save, the song menu) and the page tabs, the selected one joined to its page. The tracks down
// the left, the keyboard and the status line; the frame loop, the mouse and keys, and starting up. Every action here
// is a command (registered below; the pages register their own). Loaded last.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, L = window.S88L, V = window.S88V, P = window.S88PNG, C = window.S88C, Doc = window.S88Doc, O = window.S88Ops, E = window.S88Edits, X = window.S88Transport;
const { ROW1, ROW2, chart, sceneName, QW, Z, zTwo, zBusy, second, Bt, GUARD_MS } = window.S88App.shellParts; // (os/app/shell.js)
const U = V.U;
const W = G.W, H = G.H, CR = V.CR;
const BS = V.boot = window.S88BootScreen; // the start-up screen (ui/os/hires/boot.js)
// the browser's engine made again after a failure (web-backend.js revive): said, so a gap in the sound has a reason
M.onRevive = () => Host.say('The sound engine stopped and was restarted. The song is back in it');
const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('scr')); // (the page's screen: index.html has it)
G.setup(cv);
 // the two bars' bottoms (the page starts at 62, as it always has)

 
 // silent live: muted, or left out by a solo
// the pads of a track as a menu: mute (a column) and solo (the next); it stays open to set several
V.padMenu = (id, x, y, t) => {
  const items = () => { const tr = M.song.tracks[t]; if (!tr || tr.mode !== 3) return []; const pads = [0, 1, 2, 3, 4, 5, 6, 7];
    return pads.map(k => Object.assign(C.itemOpts('pad.mute', { t, pad: k }), { cmd: 'pad.mute', args: { t, pad: k }, label: V.padName(tr, k), icon: V.padBit(tr, 'padMute', k) ? 'mixMute' : V.drumFace(tr,k).icon || 'mDRUMS', col: V.padOff(tr, k) ? 'g7' : undefined }))
      .concat(pads.map(k => Object.assign(C.itemOpts('pad.solo', { t, pad: k }), { cmd: 'pad.solo', args: { t, pad: k }, label: 'SOLO', icon: 'mixSolo', col: V.padBit(tr, 'padSolo', k) ? 'ink' : 'g7', hint: V.padBit(tr, 'padSolo', k) ? 'ON' : '' }))); };
  const open = () => { const list = items(); K.openMenu(id, x, y, 150, list, -1, i => { const it = list[i]; if (!it) return; C.exec(it.cmd, it.args); open(); }, 2, 'menu.pads'); };
  C.exec('menu.pads', { t, open });
};
// 5-Lens workspace mode ('classic' | 'lenses'): persisted in localStorage, works in both PIXEL and MODERN skins
let workspaceMode = 'classic';
try { const saved = typeof localStorage !== 'undefined' && localStorage.getItem('s88.workspace'); if (saved === 'lenses' || saved === 'classic') workspaceMode = saved; } catch (e) { /* noop */ }
const wsMode = () => workspaceMode;
/** @param {string} m */
const setWsMode = m => { workspaceMode = m === 'lenses' ? 'lenses' : 'classic'; try { if (typeof localStorage !== 'undefined') localStorage.setItem('s88.workspace', workspaceMode); } catch (e) { /* noop */ } };
C.defs('global', [
  // the transport (ui/os/core/transport.js is the statechart)
  
  
  // SCENE: loops the scene you are on, and never stops (STOP does). While it loops, the button names the scene, and a
  // scene launched anywhere (ARRANGE's SCENES, a section, PERFORM, LO-RES's SCENES) loops from the next bar
  
  
  
  
  
  // files
  
  { id: 'file.save', args: {}, label: 'SAVE', icon: 'save', tip: 'Save the song to the disk box', gen: () => ({}), run: () => window.S88App.help.watchWrite('file.save',V.saveSong()) },
  { id: 'file.saveAs', args: { checkName: 'bool?' }, label: 'SAVE AS…', icon: 'save', tip: 'Save the song under a new name', prompt: { title: 'SAVE AS', text: 'A name for the song:', value: c => c.s.name || '', max: 20 }, gen: (c, r) => ({ value: 'COPY ' + Math.floor(r() * 9) }),
    run: async (c, a) => {
      const name = String(a.value).trim();
      if (!name) return;
      if (a.checkName) {
        const song = M.song;
        try {
          const previous = await L.api('loadSong', name);
          if (M.song !== song) return;
          if (previous) {
            Host.confirm({ title: 'REPLACE SONG', text: 'Replace the saved copy of ' + name + '?', ok: 'REPLACE' },
              () => { if (M.song === song) V.saveSong(name); });
            return;
          }
        } catch {
          Host.say('Could not check the disk. Your song is still open.');
          return;
        }
      }
      return V.saveSong(name);
    } },
  
  
  { id: 'file.import', args: {}, label: 'IMPORT…', icon: 'import', tip: 'Open a floppy PNG or a song file', gen: () => ({}), run: () => V.importSong() },
  { id: 'app.about', args: {}, label: 'ABOUT', icon: 'star', tip: 'Keys and credits', gen: () => ({}), run: () => { V.about(); } },
  // the start-up screen (ui/os/hires/boot.js): FULL, SHORT (no memory test) or OFF, from the next start; each press the next
  { id: 'setup.boot', args: { value: 'str?' }, label: () => 'START-UP SCREEN: ' + BS.NAMES[BS.mode()], short: () => 'START-UP: ' + BS.NAMES[BS.mode()], icon: 'bt:boot',
    tip: () => 'Start-up screen: ' + { full: 'memory test and every part', short: 'every part, no memory test', off: 'off' }[BS.mode()] + '. Click for the next',
    gen: (c, r) => (r() < 0.5 ? {} : { value: BS.MODES[Math.floor(r() * 3)] }),
    run: (c, a) => { const m = BS.MODES.includes(a.value) ? /** @type {BootMode} */ (a.value) : BS.MODES[(BS.MODES.indexOf(BS.mode()) + 1) % 3]; BS.setMode(m); Host.say('Start-up screen: ' + BS.NAMES[m] + ', from the next start'); } },
  // the look (ui/os/toolkit/gfx.js G.look): PIXEL, the pixel fonts and lines on the dot grid, or SMOOTH, the system's
  // sans and lines drawn smooth; at once, and kept. Each press the other
  { id: 'setup.look', args: { value: 'str?' }, label: () => 'LOOK: ' + G.look.toUpperCase(), short: () => 'LOOK: ' + G.look.toUpperCase(), noIcon: 'a setting: its label',
    tip: () => G.look === 'smooth' ? 'Smooth type and lines. Click for the pixel look' : 'Pixel type and lines. Click for the smooth look',
    gen: (c, r) => (r() < 0.5 ? {} : { value: G.LOOKS[Math.floor(r() * 2)] }),
    run: (c, a) => { G.setLook(G.LOOKS.includes(/** @type {Look} */ (a.value)) ? String(a.value) : G.look === 'smooth' ? 'pixel' : 'smooth'); } },
  // 5-Lens modern workspace (PLAY · COMPOSE · SOUND · MIX · VIDEO) vs classic 12-tab rack; works in both PIXEL and MODERN skins
  { id: 'setup.workspace', args: { value: 'str?' }, label: () => 'WORKSPACE: ' + (wsMode() === 'lenses' ? '5-LENS' : 'CLASSIC'), short: () => wsMode() === 'lenses' ? '5-LENS' : 'CLASSIC', noIcon: 'a setting: its label',
    tip: () => wsMode() === 'lenses' ? '5-Lens workspace (PLAY, COMPOSE, SOUND, MIX, VIDEO). Click for all 12 classic tabs' : 'Classic 12-tab workspace. Click for the focused 5-Lens DAW',
    gen: (c, r) => ({ value: r() < 0.5 ? 'lenses' : 'classic' }),
    run: (c, a) => {
      const next = a.value === 'lenses' || a.value === 'classic' ? String(a.value) : wsMode() === 'lenses' ? 'classic' : 'lenses';
      setWsMode(next);
      Host.say(next === 'lenses' ? 'Workspace: 5-Lens Modern DAW (PLAY · COMPOSE · SOUND · MIX · VIDEO)' : 'Workspace: Classic 12-tab Stellate 88');
    } },
  // tracks
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  // the keys
  
]);
// a command a page: the tabs
const pageCmds = () => window.S88App.pageCmds(); // (the core's: os/app/common.js)

// ======================================================================= row one: the logo and the front panel
function frontPanel() {
  const sm = G.look === 'smooth';
  G.fill(0, 0, W, ROW1, sm ? 'mBar' : 'face'); G.fill(0, 0, W, 1, sm ? 'mBorder' : 'faceHi'); G.fill(0, ROW1 - 1, W, 1, sm ? 'mBorder' : 'black');
  // the logo: a badge on the panel
  G.rfill(4, 3, 126, 24, sm ? 4 : 0, sm ? 'mPanelHi' : 'g2'); G.rframe(3, 2, 128, 26, sm ? 4 : 0, sm ? 'mBorder' : 'black');
  for (let i = 0; i < 8; ++i) G.fill(8 + i * 2, 7, 1, 16, G.TRACK[i]);
  K.label('logo', 26, 15, 102, 'STELLATE 88', 'white', 'logo');
  K.region(3, 2, 128, 26, { id: 'logo.about', cursor: 'finger', tip: C.tipOf('app.about'), cmd: 'app.about', click: () => C.exec('app.about') });
  const T = /** @type {Partial<Transport>} */ (M.transport || {}), y = 3, h = 24, f = K.flow(140, y, 4);
  K.button('t.play', f.take(58), y, 58, h, { cmd: 'transport.play', solidOn: true, short: 'PLAY', label: 'PLAY', col: 'play', ink: 'ink' });
  // SCENE, or (looping) the scene that loops; a scene launched, waiting for the bar, blinks
  const lp = X.looping(chart()), wait = lp && M.scenePending >= 0 && (K.now() / 250 | 0) % 2;
  K.button('t.loop', f.take(66), y, 66, h, { cmd: 'transport.loop', label: lp ? G.fit(sceneName(V.playingScene()), 66 - 12 - 14, 'small') : 'SCENE', font: lp ? 'small' : undefined, col: wait ? 'g8' : 'amber', ink: 'ink' });
  K.button('t.stop', f.take(30), y, 30, h, { cmd: 'transport.stop', label: '' });
  K.button('t.rec', f.take(30), y, 30, h, { cmd: 'transport.rec', solidOn: true, label: '', col: 'rec', acc: 'rec', ink: 'white', inkOff: 'recDk' });
  // the position and the state, on a little LCD
  const lx = f.take(84); G.well(lx, y, 84, h, 'lcd');
  const pos = T.playing ? Math.max(0, Math.floor(M.heardSteps())) : 0, bar = Math.floor(pos / 16) + 1, beat = Math.floor(pos % 16 / 4) + 1, six = pos % 4 + 1;
  K.elide('t.pos', lx + 3, y + h / 2, 54, `${String(bar).padStart(3, ' ')}.${beat}.${six}`, T.playing ? 'lcdText' : 'lcdDim', 'ui');
  const st = chart(); K.label('t.state', lx + 56, y + h / 2, 26, X.LABEL[st.state], st.state === 'RECORDING' ? 'rec' : T.playing ? 'lcdText' : 'lcdDim', 'small', 'right');
  K.region(lx, y, 84, h, { id: 't.posr', tip: 'Bar, beat, sixteenth. ' + st.state + (M.pluginSettings && M.pluginSettings.syncToHost && M.plugin ? ', synced to the host' : '') });
  f.take(2);
  K.field('t.bpm', f.take(72), y, 72, h, C.bind('song.bpm', {}, { label: 'BPM' }));
  { const sw = Math.max(78, Math.ceil(G.tw('SWING', 'ui')) + 6 + Math.ceil(G.tw('00%', 'ui')) + 16); K.field('t.swing', f.take(sw), y, sw, h, C.bind('song.swing', {}, { label: 'SWING' })); } // (its words and its value: the look's font may be wider)
  K.pick('t.key', f.take(62), y, 62, h, Object.assign(C.bind('song.key', {}, { label: 'KEY' }), { cols: 2 }));
  K.pick('t.scale', f.take(104), y, 104, h, /** @type {PickOpts} */ (Object.assign(C.bind('song.scale'), { menuW: 140 }))); // (no short: its label is none)
  f.take(2);
  K.button('t.metro', f.take(23), y, 23, h, { cmd: 'transport.metro', label: '' });
  K.button('t.fill', f.take(23), y, 23, h, { cmd: 'transport.fill', label: '', col: 'amber', ink: 'ink', hold: on => C.exec('transport.fill', { on }) });
  f.take(2);
  K.button('t.undo', f.take(23), y, 23, h, { cmd: 'edit.undo', label: '' });
  K.button('t.redo', f.take(23), y, 23, h, { cmd: 'edit.redo', label: '' });
  f.take(2); K.button('t.console', f.take(23), y, 23, h, { cmd: 'console.open', label: '' }); // (THE CONSOLE in sight, not only on the backtick: Paul, 2026-12-12, "The REPL never showed up")
  // the budget: the slots in use, the ROM and the RAM (section 22); then the master volume, always in reach
  if (V.budgetGauge) V.budgetGauge('t.budget', f.take(18), y, 18, h);
  f.take(4); const mw = W - 6 - f.x; // (the output's meter is the status line's: one, docs/HIG.md 7)
  if (V.masterBar && mw >= 50) V.masterBar(f.x, y + 3, mw, 18);
}

// ======================================================================= row two: the song, and the page tabs
function tabRow() {
  const y0 = ROW1, h = ROW2 - ROW1, sm = G.look === 'smooth';
  G.fill(0, y0, W, h, sm ? 'mPanel' : 'g3'); G.fill(0, ROW2 - 1, W, 1, sm ? 'mBorder' : 'black');
  // the song: its name, save, the song menu (over the tracks)
  const y = y0 + 5, bh = 18;
  K.textField('t.name', 4, y, 106, bh, Object.assign(C.bind('song.name'), { max: 20, font: 'ui', elide: true }));
  K.button('t.save', 114, y, 24, bh, { cmd: 'file.save', label: '' });
  K.menuButton('t.files', 142, y, 24, bh, { cmd: 'menu.song', label: '', menuW: 190, items: () => V.songMenu() });
  // the tabs: the selected one is the page's own colour and runs down into it
  let x = CR.x - 4;
  // (a page without a tab, TABLE, is reached from what opens it; its parent's tab is lit while it shows)
  const tabs = V.pages.filter(p => !p.parent), here = V.tabOn = (V.page(U.page) || {}).parent || U.page;
  // the manual, at the end of the tabs (HELP opens at the page you are on)
  const hx = CR.x + CR.w + 4 - 24; K.button('t.help', hx, y, 24, bh, { cmd: 'help.open', args: { cmd: '' }, label: '', on: U.page === 'help' });
  if (wsMode() === 'lenses') {
    const LENSES = [
      { key: 'studios', name: 'PLAY', icon: 'studioEast', owns: ['studios', 'dj'],
        subs: [{ key: 'studios', label: 'STUDIOS' }, { key: 'dj', label: 'DJ' }] },
      { key: 'notes', name: 'COMPOSE', icon: 'pPattern', owns: ['notes', 'arrange', 'chords', 'band', 'files'],
        subs: [{ key: 'notes', label: 'NOTES' }, { key: 'arrange', label: 'ARRANGE' }, { key: 'chords', label: 'CHORDS' }, { key: 'band', label: 'BAND' }] },
      { key: 'sound', name: 'SOUND', icon: 'pSound', owns: ['sound', 'mod', 'sample', 'audio', 'design', 'table', 'driver', 'chip'],
        subs: [{ key: 'sound', label: 'SYNTH' }, { key: 'mod', label: 'MOD' }, { key: 'sample', label: 'SAMPLE' }, { key: 'design', label: 'DESIGN' }] },
      { key: 'mix', name: 'MIX', icon: 'pMix', owns: ['mix', 'place', 'looper', 'zones'],
        subs: [{ key: 'mix', label: 'MIXER' }, { key: 'place', label: 'STAGE' }, { key: 'looper', label: 'LOOPER' }, { key: 'zones', label: 'MIDI' }] },
      { key: 'vid', name: 'VIDEO', icon: 'pVid', owns: ['vid'], subs: [] },
    ];
    const allW = 62, ax = hx - 4 - allW;
    K.menuButton('t.allPages', ax, y, allW, bh, { cmd: 'menu.more', label: 'PAGES', icon: 'more16', menuW: 190,
      tip: 'Jump directly to any classic Stellate 88 page',
      items: () => tabs.map(p => ({ cmd: 'go.' + p.key, label: p.name, icon: p.icon })) });
    const activeLens = LENSES.find(l => l.owns.includes(here)) || LENSES[0];
    const subs = activeLens.subs || [];
    const subWs = subs.map(s => Math.max(44, Math.ceil(G.tw(s.label, 'small')) + 12));
    const subTotal = subs.length ? subWs.reduce((a, b) => a + b, 0) + (subs.length - 1) * 2 + 12 : 0;
    const room = ax - 4 - x - subTotal;
    const need = LENSES.map(p => Math.ceil(G.tw(p.name, 'ui')) + 28);
    const pad = Math.max(0, Math.min(28, Math.floor((room - need.reduce((a, b) => a + b, 0)) / LENSES.length)));
    K.tabs('page', x, y0 + 3, 0, h, LENSES.map((p, i) => ({
      id: 'page.' + p.key, cmd: 'go.' + p.key, label: p.name, icon: p.icon, w: need[i] + pad,
      on: p === activeLens, tip: C.tipOf('go.' + p.key),
    })), { style: 'page', onCol: sm ? 'mPanelHi' : (V.headerCol || 'g2'), run: 1 });
    if (subs.length) {
      let sx = ax - 8 - (subTotal - 12);
      subs.forEach((s, i) => {
        const bw = subWs[i], on = U.page === s.key;
        K.button('lens.sub.' + s.key, sx, y, bw, bh, { cmd: 'go.' + s.key, label: s.label, icon: null, font: 'small', on, col: 'amber', ink: 'ink' });
        sx += bw + 2;
      });
    }
    return;
  }
  const room = hx - 4 - x, need = tabs.map(p => Math.ceil(G.tw(p.name, 'ui')) + 26), pad = Math.max(0, Math.floor((room - need.reduce((a, b) => a + b, 0)) / tabs.length));
  // (a tab that cannot open, TABLE without a wavetable operator: a ghost, and it says why: go.table's when)
  K.tabs('page', x, y0 + 3, 0, h, tabs.map((p, i) => ({ id: 'page.' + p.key, cmd: 'go.' + p.key, label: p.name, icon: p.icon, w: need[i] + pad, on: here === p.key, tip: V.pageWhy(p.key) || C.tipOf('go.' + p.key) })), { style: 'page', onCol: sm ? 'mPanelHi' : (V.headerCol || 'g2'), run: 1 });
}

V.about = () => K.ask({ title: 'ABOUT THE STELLATE 88', icon: 'star', w: 560, text: [
  'Choose LEARN to make a piece. Try One Note for rhythm or A Bell from Two Waves for synthesis.',
  '',
  'Space: play or stop. A to K: notes. Z, X: octave. Cmd-Z, Shift-Cmd-Z: undo, redo.',
  'NOTES: D draw, S select, arrows nudge, Delete removes. Cmd-A, C, X, V, D: select all, copy, cut, paste, duplicate.',
  'Hover a control for its tooltip. Double-click a value to reset it. Right-click a value to modulate or automate it.',
  '',
  'Fonts: Departure Mono by Helena Zhang, Silkscreen by Jason Kottke, Pixelify Sans by Stefie Justprince (SIL Open Font License).',
  'Samples: FluidR3 GM by Frank Wen (MIT), FreePats (CC0), Versilian Community Sample Library (CC0). See CREDITS.txt.',
  'COMPOSE: the Stellate composer (aboard-io/stellate), used with permission.',
  'Words: the CMU Pronouncing Dictionary, (C) 1993 to 2015 Carnegie Mellon University (BSD). See CREDITS.txt.',
].join('\n'), buttons: [{ label: 'OK', act: () => {}, primary: true }], enter: () => { K.dialog = null; } });

// IMPORT…: a floppy PNG (or a song's .json) from a file, opened as a dropped one is (ui/os/shell/drop.js)
V.importSong = async () => {
  const f = await L.api('importFile', ['png', 'json']); if (!f || !f.base64) return;
  return V.openFiles([{ name: f.name || 'song.png', bytes: P.fromB64(f.base64) }]);
};

// ======================================================================= the tracks
function sidebar() {
  const x = 0, y0 = 60, w = 168, s = M.song, n = s.tracks.length, maxT = M.MAX_TRACKS || 16;
  G.fill(0, 58, 170, H - 58 - 62, 'g3'); G.fill(169, 58, 1, H - 120, 'black');
  const room = 574 - y0 - 26, ch = Math.min(63, Math.floor(room / n) - 1), compact = ch < 50;
  s.tracks.forEach((t, i) => {
    const y = y0 + i * (ch + 1), sel = U.track === i, hv = K.isHover('trk.' + i), c = V.stealFlash && V.stealFlash(i) ? 'rec' : G.TRACK[i % 8]; // (red a moment: the budget took a note)
    G.bevel(x + 2, y, w - 4, ch, !sel, sel ? 'g13' : hv ? 'g11' : 'face');
    G.fill(x + 2, y, K.STRIPE, ch, c); G.fill(x + 2 + K.STRIPE, y, 1, ch, 'ink');
    if (sel) K.selFrame(x + 2, y, w - 4, ch);
    const {silent,reason}=window.S88App.trackListen(s,t);
    K.region(x + 2, y, w - 4, ch, { id: 'trk.' + i, cursor: 'hand', cmds: ['track.select', 'track.move', 'track.rename'], tip: reason ? t.name+' · '+reason : `${t.name}, ${D.MODE_NAME(t.mode)} track on MIDI channel ${t.midiCh || i + 1}`,
      down: () => { C.exec('track.select', { t: i }); }, dbl: () => C.exec('track.rename', { t: i }), move: (mx, my) => { const to = Host.clamp(Math.floor((my - y0) / (ch + 1)), 0, n - 1); /** @type {KitDrag} */ (K.drag).to = to; },
      up: (mx, my, d) => { const to = d && d.to; if (to != null && to !== i && d && d.moved) C.exec('track.move', { from: i, to }); } });
    const act = M.activity && M.activity[i], lvl = M.meters && M.meters[i];
    const mh = compact ? Math.min(18, ch - 4) : 18, my = compact ? y + (ch - mh) / 2 : y + 4;
    if (t.mode !== 3) K.menuButton('trk.f' + i, x + 100, my, 19, mh, { cmd: 'menu.follow', label: '', icon: 'follow', on: (t.follow || 'DEGREE') !== 'OFF', col: 'amber', ink: 'ink', tip: 'Follow the chords: ' + (t.follow || 'DEGREE'), menuW: 170, items: () => V.followItems(i) });
    K.muteSolo(['trk.m' + i, 'trk.s' + i], i, x + 122, my, K.MS_ROW, mh, { gap: 22 - K.MS_ROW });
    if (compact) {
      G.icon(D.MODE_ICON[t.mode] || 'mPOLY', x + 12, y + (ch - 12) / 2, silent ? 'g7' : 'ink');
      K.elide('trk.n' + i, x + 28, y + ch / 2 - (ch >= 26 ? 3 : 0), 68, t.name, silent ? 'g6' : 'ink', 'ui');
      if (ch >= 26) K.meter(x + 28, y + ch - 6, 88, 3, lvl, { bg: 'g8', pad: 0, dim: silent });
      return;
    }
    G.icon(D.MODE_ICON[t.mode] || 'mPOLY', x + 14, y + 6, silent ? 'g7' : 'ink');
    K.elide('trk.n' + i, x + 30, y + 12, 66, t.name, silent ? 'g6' : 'ink', 'ui');
    const p = t.cur != null ? t.patterns[t.cur] : undefined;
    K.elide('trk.p' + i, x + 14, y + 28, 102, (p ? p.name : '—') + ' · ' + D.MODE_NAME(t.mode), 'g4', 'small');
    // how the track's sound looks, in small (docs/HIG.md 9): its wave inside its envelope; a drum track's first pad
    { const pad = /** @type {any} */ ((t.kit || [])[0]), snd = t.mode === 3 ? (pad && (pad.ops ? pad : pad.patch)) : t.mode === 4 ? null : t.patch; if (snd && ch >= 44) { G.well(x + 122, y + 25, 41, 12); G.waveArt(D.soundArt(snd, 4), x + 124, y + 27, 37, 8, silent ? 'wellDim' : 'wellText'); } }
    for (let v = 0; v < 8; ++v) { const a = act ? act[v] : 0; G.fill(x + 14 + v * 9, y + 40, 7, 6, a > 0.4 ? c : a > 0.05 ? c + 'd' : 'g8'); }
    K.meter(x + 14, y + ch - 10, 148, 5, lvl, { bg: 'g8', pad: 0, dim: silent });
    const mg = ((p && p.mangles) || []).filter(q => q.on).length; // (the pattern's chain: a track has none since version 2)
    if (mg) { G.icon('pMangle', x + 120, y + 37, 'ink', 'amber'); K.label('trk.mg' + i, x + 134, y + 43, 28, String(mg), 'ink', 'small'); }
  });
  if (K.drag && /^trk\.\d+$/.test(K.drag.h.id) && K.drag.to != null && K.drag.moved) G.fill(2, y0 + K.drag.to * (ch + 1) - 1, w - 4, 3, 'amber');
  V.trackTools(4, 574 - 24, 20);
}
// + TRACK (a menu), duplicate, delete and the count: under the track list, or in ARRANGE's header (it has no list)
V.trackTools = (x, y, h, ink = 'g11') => {
  const n = M.song.tracks.length, maxT = M.MAX_TRACKS || 16;
  K.menuButton('trk.add', x, y, 64, h, { cmd: 'menu.addTrack', primary: true, disabled: !C.when('menu.addTrack'), items: () => V.addTrackItems() });
  K.button('trk.dup', x + 68, y, 26, h, { cmd: 'track.dup', label: '' });
  K.button('trk.del', x + 98, y, 26, h, { cmd: 'track.remove', label: '' });
  K.label('trk.count', x + 128, y + h / 2, 34, n + '/' + maxT, ink, 'small', 'right');
};

// ======================================================================= the keyboard
function keyboard() {
  const y = 580, h = 40, live = M.status?.heldNotes?.[U.track];
  const test=window.S88App.testSound;
  const down = (/** @type {number} */ n) => test.draft || test.voice ? U.keys.held['k'+n]!=null : live ? live.includes(n) : U.keys.held['k' + n] != null;
  // Include the bass octave of the chord audition. Keep exact pitches as the keyboard scrolls.
  const study = U.page === 'chords' || U.page === 'arrange';
  const ch = study && M.song.progs[U.chords.p]?.chords[U.chords.sel];
  const tones = ch ? window.S88Chords.spell(ch, M.song, 60) : [];
  const chordRoot = ch ? M.chordPcs(ch)?.root : null;
  const reading = U.page === "notes" && U.course.target && window.S88App.courseScore();
  const selected = U.page === "notes" && !reading ? window.S88App.selectedKeys() : null;
  const guide = (/** @type {number} */ n, /** @type {number} */ cx, /** @type {boolean} */ black) => {
    const x = Math.round(cx) - 3;
    if (down(n)) G.fill(x, y + (black ? 18 : 22), 6, 2, 'white');
    if (reading ? reading.keys.includes(n) : selected?.has(n)) {
      G.fill(x-1,y+6,8,9,'amber'); G.frame(x-1,y+6,8,9,'ink');
    }
    if (!tones.includes(n)) return;
    const isRoot = n % 12 === chordRoot;
    const ink = black || down(n) ? 'white' : 'ink';
    if (isRoot) G.frame(x, y + 7, 6, 7, ink);
    else G.fill(x + 1, y + 9, 4, 4, ink);
    const width = black ? 10 : 16;
    G.fill(Math.round(cx - width / 2), y + (black ? 20 : 36), width, 4, isRoot ? 'amber' : 'select');
  };
  const sm = G.look === 'smooth';
  G.fill(0, 576, W, 46, sm ? 'mBar' : 'g2'); G.fill(0, 576, W, 1, sm ? 'mBorder' : 'black');
  K.button('kb.dn', 6, y - 1, 22, 14, { cmd: 'keys.octDown', label: '' });
  K.button('kb.up', 30, y - 1, 22, 14, { cmd: 'keys.octUp', label: '' });
  K.label('kb.oct', 6, y + 20, 46, 'OCT ' + K.signed(U.oct), sm ? 'mMuted' : 'g11', 'small');
  // KEY ZONES (section 59): the page, lit when the song has zones
  const zs = window.S88App.zones();
  K.button('kb.zones', 6, y + 26, 22, 14, { cmd: 'go.zones', label: '', icon: 'piano', on: zs.length > 0 || U.page === 'zones', col: 'amber', ink: 'ink' });
  // THE LOOPER (section 60): the page, lit while a loop plays
  K.button('kb.looper', 30, y + 26, 22, 14, { cmd: 'go.looper', label: '', icon: 'loop', on: M.looper.loops.some(l => l.state !== 'EMPTY') || U.page === 'looper', col: 'amber', ink: 'ink' });
  const mx = 58; G.well(mx, y, 14, h, 'well'); const mh = (M.modWheel || 0) * (h - 4); G.fill(mx + 2, y + h - 2 - mh, 10, mh, 't3');
  const wheel = (/** @type {number} */ b) => C.exec('keys.modwheel', { value: Host.clamp((y + h - b) / h, 0, 1) });
  K.region(mx, y, 14, h, { id: 'kb.mod', cursor: 'ns', cmd: 'keys.modwheel', tip: C.tipOf('keys.modwheel'), down: (a, b) => wheel(b), move: (a, b) => wheel(b), dbl: () => C.exec('keys.modwheel', { value: 0 }) });
  // AUDITION (os/app/shell.js): LOOP plays a phrase on the track over and over while you edit; under it, what it plays
  if (test.voice) {
    K.button('kb.loop',78,y,56,18,{cmd:'design.signal',label:test.loop?'STOP':'HOLD',icon:null,on:test.loop,col:'play',tip:'Sustain a note while you adjust the voice.'});
    K.label('kb.voice',78,y+30,56,test.key!=null?M.noteName(test.key):'VOICE','white','small');
  } else if (test.draft) {
    K.button('kb.loop',78,y,56,18,{cmd:'design.signal',label:test.loop?'STOP':'LOOP',icon:null,on:test.loop,col:'play'});
    K.button('kb.sweep',78,y+22,56,18,{cmd:'design.signal',args:{sweep:!test.sweep},label:'SWEEP',icon:null,on:test.sweep,
      tip:'Sweep a sine wave from 40 Hz to 10 kHz and back. A piano key holds a single pitch.'});
  } else {
    K.button('kb.loop', 78, y, 56, 18, { cmd: 'aud.loop', label: 'LOOP', icon: null, col: 'amber', ink: 'ink' });
    K.button('kb.phrase', 78, y + 22, 56, 18, { cmd: 'aud.kind', label: V.AUD_KINDS[V.aud.kind], icon: null, font: 'small' });
  }
  const x0 = 140, base = (study ? 36 : 48) + U.oct * 12, nWhite = 42, drum = V.drum();
  // a SAMPLE operator's ROOT (section 31): an amber mark on its key; a chop BY KEY marks the keys its slices are on
  const sop = drum ? null : sampleOpShown(), root = sop && V.sampleRoot ? V.sampleRoot(sop) : -1;
  const nsl = sop && sop.slice === -2 ? (sop.slices || []).length : 0;
  const mark = (/** @type {number} */ n, /** @type {number} */ x, /** @type {number} */ w) => { if (n === root) { G.fill(x + 1, y, w - 2, 4, 'amber'); } else if (nsl && n > root && n < root + nsl) G.fill(x + 1, y, w - 2, 2, 'amber'); };
  // the tuning (2b.4): the track's, the song's; each key's pitch against the nearest equal-tempered one, as a dot
  // above (sharp) or below (flat) the key's middle, 50 cents at most to its edge
  const trk = /** @type {Partial<Track>} */ (M.song.tracks[U.track] || {}), tun = drum ? null : window.S88App.tuningTable(trk.tuning || M.song.tuning, M.song.key ?? 0);
  const dev = (/** @type {number} */ n) => { if (!tun) return 0; const p = tun[n]; return (p - Math.round(p)) * 100; };
  const dot = (/** @type {number} */ n, /** @type {number} */ x, /** @type {number} */ w, /** @type {number} */ top, /** @type {Colour} */ ink) => { if (!tun) return; const c = dev(n); if (Math.abs(c) < 1) return; G.fill(Math.round(x + w / 2 - 2), Math.round(top - Host.clamp(c, -50, 50) / 50 * 6), 4, 2, c > 0 ? 'amber' : ink); };
  K.keyboard(x0,y,W-x0-6,h,{base,nWhite,track:U.track,down,guide,keyHit,
    zones:n=>zs.length ? window.S88App.zonesOf(n) : [],
    offScale:n=>!drum && !M.inScale(n, /** @type {{ key: number, scale: string }} */ (M.song)),
    mark:root>=0 ? mark : undefined,dot});
}
// the selected sound's SAMPLE operator: the one selected, else the first
function sampleOpShown() {
  const ops = (V.patch() || {}).ops || [], o = ops[U.op];
  return o && o.type === 'SAMPLE' ? o : ops.find(q => q && q.type === 'SAMPLE') || null;
}
const keyTip = (/** @type {number} */ n) => { const o = sampleOpShown(), tr = /** @type {Partial<Track>} */ (M.song.tracks[U.track] || {}), tun = V.drum() ? null : window.S88App.tuningTable(tr.tuning || M.song.tuning, M.song.key ?? 0);
  if (tun) { const p = tun[n], near = Math.round(p), c = Math.round((p - near) * 1000) / 10; /* (cents, to a tenth) */ return M.noteName(n) + ' sounds ' + (near === n && Math.abs(c) < 0.05 ? 'as written' : M.noteName(near) + (Math.abs(c) >= 0.05 ? ' ' + (c > 0 ? '+' : '') + c + ' cents' : '')); }
  if (!o || !V.sampleRoot) return M.noteName(n); const r = V.sampleRoot(o), ns = o.slice === -2 ? (o.slices || []).length : 0;
  return M.noteName(n) + (n === r ? ', the sample\'s root' : '') + (ns && n >= r && n < r + ns ? ', slice ' + (n - r + 1) : ''); };
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {number} n @param {number} [vy] @param {number} [vh] @param {string} [key] */
function keyHit(id, x, y, w, h, n, vy = y, vh = h, key = id) {
  const {draft,voice}=window.S88App.testSound;
  const name=voice?.program.name || draft?.read.name;
  if (name) {
    K.region(x,y,w,h,{id,cursor:'finger',cmd:'design.signal',tip:'Test '+name+' at '+M.noteName(n),
      down:()=>{U.keys.held[key]=n; C.exec('design.signal',{n});},up:()=>{delete U.keys.held[key];}});
    return;
  }
  const zz = window.S88App.zones().length ? window.S88App.zonesOf(n) : []; // (in KEY ZONES: the tracks it plays)
  K.region(x, y, w, h, { id, cursor: 'finger', cmd: 'keys.play', tip: zz.length ? M.noteName(n) + ' plays ' + [...new Set(zz.map(z => (M.song.tracks[z.t] || {}).name))].join(' and ') : V.drum() ? 'Plays pad ' + ((((n - 36) % 8) + 8) % 8 + 1) : keyTip(n),
    down: (mx, my) => { const vel = Host.clamp(Math.round(40 + (my - vy) / vh * 87), 1, 127); U.keys.held[key] = n; C.exec('keys.play', { n, vel, on: true }); },
    up: () => { if (U.keys.held[key] != null) { C.exec('keys.play', { n, on: false }); delete U.keys.held[key]; } } });
}

// ======================================================================= the status line
function statusBar() {
  if (V.tutorialStrip && V.tutorialStrip(622, W)) return; // (a tutorial under way: its step in the status bar's place)
  const sm = G.look === 'smooth';
  G.fill(0, 622, W, 18, sm ? 'mBar' : 'g13'); G.fill(0, 622, W, 1, sm ? 'mBorder' : 'black');
  const fresh = K.now() - K.toast.t < 3500;
  const s = fresh ? K.toast.text : (K.hover && K.hover.tip) || (M.libraryLoaded === false ? 'Loading the library…' : 'STELLATE 88');
  const active = window.S88App.lesson();
  K.button('status.learn', 3, 624, 88, 14, active
    ? { cmd: 'console.line', args: { value: 'lesson resume' }, label: 'RESUME', icon: 'studyNotes', tip: 'Return to ' + active.title + ' in Notes' }
    : { cmd: 'help.open', args: { ch: 'tutorials', cmd: '' }, label: 'LEARN', icon: 'studyNotes', tip: 'Make a piece, explore a sound or practise a musical skill' });
  const macro=window.S88App.macroRecording(), width=macro ? G.tw(macro,'small')+26 : 0;
  if (macro) K.button('status.macro',96,624,width,14,{cmd:'console.open',label:macro,icon:'rec',font:'small',
    tip:'Open the console. Type macro stop to keep these edits or macro cancel to discard the recording.'});
  const jamSt = /** @type {any} */ (window.S88App).jam && /** @type {any} */ (window.S88App).jam.state;
  const jamLive = !!(jamSt && jamSt.connected);
  const rightUsed = jamLive ? 364 : 302;
  K.elide('status', 98 + width, 631, Math.max(80, W - rightUsed - 98 - width), s, fresh ? (sm ? 'amber' : 'recDk') : 'ink', 'ui');
  if (jamLive) {
    const cnt = /** @type {any} */ (window.S88App).jam.peersList().length + 1;
    K.button('status.jam', W - 358, 624, 58, 14, { cmd: 'studio.open', args: { name: 'jam' }, label: 'JAM · ' + cnt, icon: null, font: 'small', on: true, col: 'plus', ink: 'black',
      tip: 'Multiuser Jam Room live (' + cnt + ' player' + (cnt === 1 ? '' : 's') + '). Click to open JAM ROOM' });
  }
  K.button('status.ws', W - 296, 624, 58, 14, { cmd: 'setup.workspace', label: wsMode() === 'lenses' ? '5-LENS' : 'ALL TABS', icon: null, font: 'small', on: wsMode() === 'lenses', col: 'amber', ink: 'ink',
    tip: wsMode() === 'lenses' ? 'Focused 5-Lens DAW workspace. Click for all 12 classic tabs' : 'Classic 12-tab rack. Click for focused 5-Lens DAW workspace' });
  K.button('status.look', W - 234, 624, 58, 14, { cmd: 'setup.look', label: sm ? 'MODERN' : 'PIXEL', icon: null, font: 'small', on: sm, col: 'mAccent', ink: 'white',
    tip: sm ? 'Modern adaptive dark-slate look. Click to switch to Retro Pixel' : 'Retro Pixel look. Click to switch to Modern adaptive DAW' });
  K.label('status.out', W - 168, 631, 30, 'OUT', 'g4', 'small');
  K.meterLR(W - 137, 625, 134, 12, M.masterLR, { segs: 24, bg: sm ? 'mWell' : 'g13', unlit: sm ? 'mPanelHi' : 'g11' });
  K.region(W - 137, 625, 134, 12, { id: 't.meter', tip: 'Output level, left and right' });
}

// ======================================================================= THE CONSOLE (54): a strip over the keyboard
// What was typed and what it said, the line being typed at its prompt, and as it is typed the command's signature
// and tip, or where it fails to parse. Return runs it (console.line), up and down walk the lines typed, Tab completes,
// Escape (or `) closes. Over the screen, as a menu is (its layer). The console itself: os/app/console.js.
const CON_H = 166, conInk = /** @type {Record<string, Colour>} */ ({ in: 'g9', out: 'g13', err: 'rec', say: 'amber' });
const conOpts = /** @type {Bound<TextOpts, 'get' | 'set'>} */ ({ get: () => U.console.draft || '', set: (/** @type {string} */ v) => { U.console.draft = v; }, upper: false, allowEmpty: true, max: 500, font: 'small', cmd: 'console.line', // (max: a line of SPL, not a name's 24)
  ink: 'ink',
  tip: 'A command, SPL or help. Return runs it, Tab completes, up and down recall lines', placeholder: 'Enter SPL or a command',
  onKey: (/** @type {KeyboardEvent} */ e, /** @type {KitEdit} */ ed) => {
    const co = U.console, A = window.S88App, set = (/** @type {string} */ v) => { ed.value = v; ed.caret = ed.anchor = v.length; };
    if (e.key === 'Enter' && !(e.metaKey || e.ctrlKey)) { const v = ed.value; set(''); co.draft = ''; co.hi = -1; C.exec('console.line', { value: v }); return true; }
    if (e.key === 'Escape') { K.cancelEdit(); co.open = 0; co.tab = null; return true; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { co.tab = null; const h = co.hist; if (!h.length) return true;
      co.hi = e.key === 'ArrowUp' ? (co.hi < 0 ? h.length - 1 : Math.max(0, co.hi - 1)) : co.hi < 0 ? -1 : co.hi + 1;
      if (co.hi >= h.length) co.hi = -1; set(co.hi < 0 ? '' : h[co.hi].split('\n')[0]); return true; }
    if (e.key === 'Tab') { set(A.consoleTab(ed.value)); return true; } // (completes, and filters what the word could be until the line is left)
    return false;
  } });
/** where the console's strip starts while it is open (the screen's foot while it is not): what is over the page above it
 * (a course's card) leaves the log undimmed */
K.docOf = id => window.S88App.cmdDoc(id); // (a control's tooltip: its command's docs under its tip)
V.consoleTop = () => U.console.open ? 622 - CON_H - 1 : G.H;
/** THE CONSOLE's filter (Tab) is on while its line is typed: off the moment the line is left (the field, or LO-RES's card) */
function consoleTabOff() {
  const co = U.console; if (co.tab && (U.lo && U.lo.on ? U.lo.card !== 'console' : !(co.open && K.edit && K.edit.id === 'console.field'))) co.tab = null;
}
function consoleStrip() {
  const co = U.console; if (!co.open) return;
  const A = window.S88App, y0 = 622 - CON_H, lh = A.lesson() ? 16 : 13, fy = 622 - 26;
  K.overlayBegin(1); try { conDraw(co, A, y0, lh, fy); } finally { K.overlayBegin(0); }
}
/** @param {any} co @param {any} A @param {number} y0 @param {number} lh @param {number} fy */
function conDraw(co, A, y0, lh, fy) {
  G.fill(0, y0 - 1, W, 1, 'black'); G.fill(0, y0, W, CON_H, 'g1');
  K.region(0, y0, W, CON_H, { id: 'console.strip', cmd: 'console.line', tip: 'Type commands to the machine. Escape or ` closes', down: () => { K.startEdit('console.field', conOpts); } });
  // the hint: what the line being typed will run, or why it will not parse
  if (co.prefill) { const v = co.prefill; co.prefill = ''; co.draft = v; if (K.edit && K.edit.id === 'console.field') { K.edit.value = v; K.edit.caret = K.edit.anchor = v.length; } } // (show: the notes to edit)
  const typing = K.edit && K.edit.id === 'console.field' ? K.edit.value : co.draft || '';
  const hint = A.consoleHint(typing);
  const study = A.lesson();
  /** @type {{label:string, line:string}[]} */
  const choices = co.links || [];
  const comparing = choices.some(link => link.line.startsWith('stage '));
  const browsing = choices.some(link => link.line.startsWith('lesson /') || link.line === 'lesson restore' || link.line === 'lesson return');
  const finished = choices.some(link => link.line === 'lesson save');
  const showChoices = comparing || browsing || finished;
  const strip = study || showChoices ? 30 : 0, reading = 'ui';
  const hy = fy - 9 - strip, rows = Math.floor((hy - 6 - y0 - 4) / lh);
  // the little roll, at the right: the notes about the cursor, and the line being typed over them
  const pv = A.consolePreview(typing), RW = pv && (pv.notes.length || pv.ghost.length || pv.sel || pv.error) ? 220 : 0;
  if (pv && RW) V.consoleRoll?.(W - RW - 8, y0 + 6, RW, hy - y0 - 18, pv);
  // what the word could be, from the first Tab until the line is left: filtered as it is typed, the one Tab is on lit
  const flt = A.consoleFilter(typing), LW = flt && flt.list.length ? 200 : 0, lx = W - RW - (RW ? 14 : 8) - LW;
  G.clip(0, y0, W - RW - (RW ? 14 : 0) - (LW ? LW + 10 : 0), CON_H);
  // the log's lines wrapped to the room there is (help's long lines ran under the roll), the newest at the foot
  // Show the current listening prompt until a new command arrives. Scrolling always reveals the full log.
  const prompt = study && study.words && study.words.length && !co.scroll && !typing && !LW;
  const log = prompt ? study.words.map((/** @type {string} */ s) => ({ s, k: 'out' })) : co.log, cw = W - RW - (RW ? 14 : 0) - (LW ? LW + 10 : 0) - 16, need = rows + (co.scroll | 0);
  const firstLine = log.length === 1 && log[0].k === 'in' && />\s*let\s+bars\s*=\s*4\s*$/.test(log[0].s);
  if ((!log.length || firstLine) && !study && !LW && !co.more.length) {
    K.label('con.h0', 10, y0+26, cw, 'SPL CONSOLE', 'amber', 'ui');
    K.elide('con.h1', 10, y0+45, cw, firstLine ? 'Now type the second line. The console remembers bars.' : 'Try two lines. Press Enter after each one.', 'g13', 'ui');
    if (!firstLine) K.label('con.h2', 10, y0+62, cw, 'let bars = 4', 'white', 'ui');
    K.label('con.h3', 10, y0+79, cw, 'say bars * 2', 'white', 'ui');
    K.elide('con.h4', 10, y0+103, cw, 'Tab completes a name. Up recalls a line. Type help to explore.', 'g9', 'ui');
  }
  /** @type {{ s: string, k: string, head: boolean }[]} */
  const vis = [];
  for (let i=log.length-1; i>=0 && vis.length<need; --i) {
    const line=log[i].s, pad=/^ */.exec(line)?.[0].slice(0,24) || '';
    const parts=G.wrap(line.trimStart(),cw-G.tw(pad+'  ',reading),reading);
    for (let j=parts.length-1; j>=0; --j)
      vis.unshift({s:pad+(j?'  ':'')+parts[j],k:log[i].k,head:j===0});
  }
  const endR = Math.max(0, vis.length - Math.min(co.scroll | 0, Math.max(0, vis.length - rows))), shown = vis.slice(Math.max(0, endR - rows), endR);
  shown.forEach((v, r) => K.elide('con.ln.' + r, 8, y0 + 4 + r * lh + lh / 2, cw, v.s, conInk[v.k] || 'g13', reading));
  if (hint.error || (pv && pv.error && /^\s*(=|write)\s/.test(typing))) K.elide('con.err', 8, hy, cw, '× ' + (hint.error || pv.error), 'rec', 'small');
  else if (hint.sig) K.elide('con.sig', 8, hy, cw, hint.sig + (hint.tip ? '   ' + hint.tip : ''), 'amber', 'small');
  G.unclip();
  const pr = A.consolePrompt(), pw = Math.min(W / 3, G.tw(pr, 'small') + 6);
  K.elide('con.pr', 8, fy + 9, pw, pr, 'g13', 'small');
  K.textField('console.field', 8 + pw, fy, W - 44 - pw, 18, conOpts);
  K.button('console.close', W - 32, fy, 24, 18, { cmd: 'console.open', label: '', icon: 'windowClose', on: false, tip: 'Close the console' });
  if (co.focus) { co.focus = 0; if (!K.edit) K.startEdit('console.field', conOpts); }
  const wheel = (/** @type {number} */ d) => { co.scroll = Math.max(0, Math.min(Math.max(0, co.log.length - rows), (co.scroll | 0) - Math.sign(d) * 3)); };
  K.region(0, y0, W, fy - y0 - 2 - strip, { id: 'console.log', cmd: 'console.line', tip: 'What was typed and what it said: the wheel scrolls it', wheel });
  if (showChoices) {
    const y = fy - strip, left = comparing ? 190 : 8;
    const cell = Math.floor((W - left - 4) / choices.length);
    G.fill(0, y, W, strip - 2, 'g2');
    if (comparing) K.label('con.hear', 8, y + 15, 176, 'Hear the pattern', 'amber', 'ui');
    choices.forEach(({label, line}, i) => {
      const title = line === 'lesson next' ? 'CONTINUE' : comparing && label === 'NEXT' ? 'NEXT STAGE' : label;
      K.button('console.choice.' + i, left + i * cell, y + 5, cell - 4, 18, {
        cmd: 'console.line', args: { value: line }, font: 'small', label: G.fit(title, cell - 14, 'small'),
        tip: line === 'lesson save' ? 'Name and save this piece in Files' :
          line === 'play' ? 'Return to the full mix' : line.startsWith('stage ') ? 'Play ' + line + ' once' : line,
        on: finished ? line === 'lesson save' : line === 'play', col: 'amber'
      });
    });
  } else if (study) {
    const y = fy - strip;
    G.fill(0, y, W, strip - 2, 'g2');
    G.fill(0, y, Math.floor(W * (study.at + 1) / study.steps), 2, 'amber');
    const title = (study.at + 1) + '/' + study.steps + '   ' + study.title + '   ' + study.step;
    const last = study.at === study.steps - 1;
    const actions = [
      ['focus', 'GUIDE', 'studyNotes', 'Return to the listening guide'],
      ['leave', 'LEAVE', 'studyLeave', 'Choose which song to keep open'],
      ['back', 'BACK', 'studyBack', 'Undo this step and your edits since it began'],
      ['again', 'AGAIN', 'studyAgain', 'Hear this step again'],
      ['source', 'SOURCE', 'studyCode', 'Read the SPL behind this step'],
      ['show', 'SHOW', 'studyNotes', 'Edit the notes in the console'],
      ['next', last ? 'FINISH' : 'NEXT', 'studyNext', last ? 'Keep your piece and finish' : 'Play the next step'],
    ];
    if (study.chip) actions.unshift(['chip', 'CHIP', 'pDesign', 'Edit ' + study.chip + ' in Design. Choose RESUME to return.']);
    if (study.hasContext) actions.unshift(study.inContext
      ? ['prompt', 'STEP', 'studyNotes', 'Return to the listening question']
      : ['context', 'CONTEXT', 'mHELP', 'Read a listening note while the music plays']);
    const left = W - 8 - actions.length * 86;
    K.elide('study.title', 8, y + 15, Math.max(20, left - 16), title, 'g13', 'ui');
    actions.forEach(([id, label, icon, tip], i) => {
      K.button('study.' + id, left + i * 86, y + 5, 82, 18, { cmd: 'console.line',
        args: { value: 'lesson ' + id }, label, icon, tip, font: 'ui', on: id === 'next', col: 'amber' });
    });
  }
  // a command the log names at a line's start (help's list): its docs under the pointer
  for (let r = 0; r < shown.length; ++r) { const m = shown[r].head ? /^([a-z]\w*(?:\.\w+)+)/.exec(shown[r].s) : null, id = m && m[1];
    if (id && C.get(id)) K.region(8, y0 + 4 + r * lh, G.tw(id, reading), lh, { id: 'console.cmd.' + r, cmd: 'console.line', tip: A.cmdDoc(id), tipInEdit: true, keepEdit: true, wheel }); }
  if (LW && flt) conMatches(co, A, flt, lx, y0 + 6, LW, hy - y0 - 18, lh); // (over the log's region: its rows take the pointer)
}
/** the list of what the word could be (Tab's filter): a row each, its docs under the pointer, a click fills it in; on the
 * page, the controls that run one of them framed
 * @param {any} co @param {any} A @param {{ word: string, head: string, list: string[], cur: number }} flt @param {number} x @param {number} y @param {number} w @param {number} h @param {number} lh */
function conMatches(co, A, flt, x, y, w, h, lh) {
  const L = flt.list, rows = Math.max(1, Math.floor((h - 4) / lh)), more = L.length > rows, show = more ? rows - 1 : rows;
  const top = flt.cur >= show ? flt.cur - show + 1 : 0, nm = A.consoleNames();
  G.fill(x, y, w, h, 'black'); G.frame(x - 1, y - 1, w + 2, h + 2, 'g4');
  G.clip(x, y, w, h);
  for (let r = 0; r < show && top + r < L.length; ++r) {
    const k = top + r, it = L[k], ry = y + 2 + r * lh, on = k === flt.cur;
    if (on) G.fill(x, ry, w, lh, 'g4');
    K.elide('con.m.' + r, x + 4, ry + lh / 2, w - 8, it, on ? 'amber' : 'g13', 'small');
    const tip = C.get(it) ? A.cmdDoc(it) : nm.aliases[it] ? it + ' = ' + nm.aliases[it] : it.endsWith('=') ? 'Give ' + it.slice(0, -1) : 'Fill in ' + it;
    K.region(x, ry, w, lh, { id: 'console.match.' + k, cursor: 'finger', cmd: 'console.line', tip, tipInEdit: true, keepEdit: true,
      click: () => { const v = flt.head + it + (/[=.]$/.test(it) ? '' : ' '); co.draft = v; if (K.edit && K.edit.id === 'console.field') { K.edit.value = v; K.edit.caret = K.edit.anchor = v.length; } } });
  }
  if (more) K.elide('con.more', x + 4, y + 2 + show * lh + lh / 2, w - 8, '+' + (L.length - show) + ' MORE', 'g9', 'small');
  G.unclip();
  // (the page's own controls that run one of them: framed, the one Tab is on brighter)
  if (flt.word.length < 2) return;
  const want = new Set(L), cur = L[flt.cur], top0 = 622 - CON_H;
  for (const r of K.hits) if (!r.layer && r.cmd && want.has(r.cmd) && r.y + r.h <= top0 && r.w > 2) G.frame(r.x - 1, r.y - 1, r.w + 2, r.h + 2, r.cmd === cur ? 'white' : 'amber');
}

// THE CONSOLE's little roll (54): the notes around the cursor, the selection shaded, the cursor a line, the line being
// typed as ghost notes over them (green), or why it will not read; HI-RES's strip and LO-RES's card draw it. No
// controls: the console is typed (V.consoleRoll draws, it takes no clicks)
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {ReturnType<S88AppApi['consolePreview']>} pv */
V.consoleRoll = (x, y, w, h, pv) => {
  G.fill(x, y, w, h, 'black'); G.frame(x - 1, y - 1, w + 2, h + 2, 'g4');
  if (!pv) { K.label('con.nopat', x + 4, y + h / 2, w - 8, 'NO PATTERN', 'g5', 'small'); return; }
  const steps = Math.max(1, pv.to - pv.from), cw = w / steps, all = pv.notes.concat(pv.ghost);
  const anchor = pv.drum ? 0 : all[0]?.n ?? 60;
  let lo = Math.min(...all.map(n => n.n), anchor), hi = Math.max(...all.map(n => n.n), pv.drum ? 7 : anchor);
  if (hi - lo < 11) { const m = Math.floor((hi + lo) / 2); lo = m - 6; hi = m + 5; }
  const rows = hi - lo + 1, rh = Math.max(1, Math.min(4, Math.floor((h - 2) / rows))), y0 = y + Math.floor((h - rows * rh) / 2);
  const X = (/** @type {number} */ s) => x + Math.round((s - pv.from) * cw), Y = (/** @type {number} */ n) => y0 + (hi - n) * rh;
  if (pv.sel) G.fill(X(Math.max(pv.from, pv.sel[0])), y, Math.max(1, X(Math.min(pv.to, pv.sel[1])) - X(Math.max(pv.from, pv.sel[0]))), h, 'g2');
  for (let s = pv.from; s < pv.to; s += 4) G.fill(X(s), y, 1, h, (s % 16) ? 'g1' : 'g4');
  pv.notes.forEach((n,i) => {
    if (n.n >= lo && n.n <= hi) G.fill(X(n.s), Y(n.n), Math.max(1, Math.round(n.l * cw) - 1), rh,
      pv.removed?.has(i) ? 'rec' : pv.ghost.length || pv.removed ? 'g6' : 'amber');
  });
  for (const n of pv.ghost) if (n.n >= lo && n.n <= hi) G.fill(X(n.s), Y(n.n), Math.max(1, Math.round(n.l * cw) - 1), rh, 'play');
  if (pv.cursor >= pv.from && pv.cursor < pv.to) G.fill(X(pv.cursor), y, 1, h, 'white');
};

// ======================================================================= files the transport reaches
V.saveSong = async (name) => {
  name = name || M.song.name || 'UNTITLED';
  const song = M.song, original = song.name;
  try {
    const png = await L.songPNG(name);
    if (await L.api('saveSong', name, P.toB64(png)) !== true) throw new Error('Disk refused the save');
    if (M.song === song && song.name === original && name !== original) Doc.dispatch([O.set(['name'], name)], { label: 'RENAME' });
    window.S88App.filesDirty = true;
    Host.say('Saved ' + name);
    return png;
  } catch (e) {
    const error = /** @type {Error | null} */ (e);
    Host.say(error?.name === 'LoopStorageError' ? error.message : error?.name === 'QuotaExceededError'
      ? 'Storage full. Export your song as a PNG.' : 'Save unconfirmed. Check Files before trying again.');
    return null;
  }
};

// ======================================================================= the frame
let lastFrame = 0;
function draw() {
  window.S88App.testSound.draft=null;
  window.S88App.testSound.voice=null;
  K.hits = []; K.panels = []; K.bars = []; K.transient = null; K.own = null;
  consoleTabOff();
  if (BS && BS.draw()) return; // the start-up screen, while the machine starts (ui/os/hires/boot.js)
  if (V.channel && V.channel.on()) V.channel.step(K.now()); // CHANNEL: the next slot when this one has run (43.12)
  if (V.vid && M.song) { const v0 = performance.now(); V.vid.background(K.now()); V.perf.vid += performance.now() - v0; } // the VSE-88 runs while a song that uses it plays, whatever the page (43.8)
  if (V.vid && V.vid.drawFull && M.song && V.vid.drawFull()) { K.drawCursor(); return; } // VID's FULL SCREEN: the picture alone (43.15)
  if (M.song && V.auditionWatch) V.auditionWatch(); // (leaving the page stops what it auditions)
  if (V.lo && V.lo.frame()) { if (V.drawDrop) V.drawDrop(); return; } // LO-RES (320 x 200, ui/os/lores/): its own frame, the same commands
  G.begin();
  const sm = G.look === 'smooth';
  if (sm) G.fill(0, 0, W, H, 'mDesk'); else G.dither(0, 0, W, H, 'desk', 'desk2');
  if (!M.song) { K.label('boot.start', 40, 60, 200, 'STARTING…', 'white', 'title'); return; }
  pageCmds();
  V.followEngine();
  if (U.track >= M.song.tracks.length) U.track = M.song.tracks.length - 1;
  if (V.pageWhy(U.page)) V.go('sound'); // (on TABLE, and the track picked has no wavetable: its sound instead)
  if (U.page==='design') designLink();
  const page = V.page(U.page) || V.pages[0];
  V.headerCol = null;
  // ARRANGE, MIX, CHORDS and COMPOSE have no track list beside it (V.WIDE): the page takes that width too
  const PR = V.pageRect();
  V.spot = null; // (a page that wants one thing seen sets the rect to keep lit: everything else is dimmed, over the chrome too)
  try {
    if (PR === CR) sidebar(); else G.fill(0, 58, PR.x, H - 120, sm ? 'mPanel' : 'g3');
    G.fill(PR.x - 4, PR.y - 4, PR.w + 8, PR.h + 8, sm ? 'mDesk' : 'g2');
    G.fill(PR.x, PR.y, PR.w, PR.h, sm ? 'mPanel' : 'face');
    G.clip(PR.x, PR.y, PR.w, PR.h);
    const h0 = K.hits.length;
    try { page.draw(PR); K.cube.overlay(PR); } finally { K.panels.push({ stop: true, at: K.hits.length }); } // (the page's panels end here; a cube laid over it, EXPAND, last)
    for (let i = h0; i < K.hits.length; ++i) { const h = K.hits[i]; if (h.layer || h.id === 'menu.bg') continue; if (h.x < PR.x - 1 || h.y < PR.y - 1 || h.x + h.w > PR.x + PR.w + 1 || h.y + h.h > PR.y + PR.h + 1) K.lint.set('bounds:' + h.id, { id: h.id, text: '(outside the page: ' + Math.round(h.x) + ',' + Math.round(h.y) + ' ' + Math.round(h.w) + 'x' + Math.round(h.h) + ')', need: Math.round(h.x + h.w), have: PR.x + PR.w }); }
    G.unclip();
  } catch (err) { typeof G.unclip === 'function' && G.g && G.g.restore && G.g.restore(); K.elide('page.err', CR.x + 10, CR.y + 40, CR.w - 20, 'ERROR: ' + /** @type {Error} */ (err).message, 'rec'); V.errors.push(String(err && /** @type {Error} */ (err).stack || err)); if (typeof console !== 'undefined') console.error(err); }
  try { if (!U.help.tut && !window.S88App.studyVisible()) keyboard(); frontPanel(); tabRow(); statusBar(); consoleStrip(); } catch (err) { V.errors.push(String(err && /** @type {Error} */ (err).stack || err)); if (typeof console !== 'undefined') console.error(err); }
  V.studyStrip();
  const spotRect = /** @type {Rect | null} */ (V.spot);
  if (spotRect) { const r = spotRect; G.alpha(0.78); G.fill(0, 0, G.W, r.y, 'black'); G.fill(0, r.y + r.h, G.W, G.H - r.y - r.h, 'black'); G.fill(0, r.y, r.x, r.h, 'black'); G.fill(r.x + r.w, r.y, G.W - r.x - r.w, r.h, 'black'); G.alpha(1); }
  if (V.courseCard) V.courseCard(); // a course's card, over any page (os/hires/course-card.js)
  K.drawMenu();
  K.drawDialog();
  K.hover = K.drag ? K.drag.h : K.find(K.mouse.x, K.mouse.y);
  K.drawTip();
  if (V.drawDrop) V.drawDrop(); // files held over the window: DROP TO LOAD (ui/os/shell/drop.js)
  K.drawCursor();
}
V.draw = () => { const ap = /** @type {any} */ (window.S88App); if (ap && ap.auto) ap.auto.tick(); if (ap && ap.sdk && ap.sdk.tickReactions) ap.sdk.tickReactions(); draw(); textFocus(); };
/** @param {number} t */
function frame(t) {
  requestAnimationFrame(frame);
  if (BS) BS.ownLoop = false; // (the start-up screen drew its own frames until now)
  if (document.body?.classList?.contains?.('studio')) return;
  if (t - lastFrame < 15) return; lastFrame = t;
  const P = V.perf, d0 = performance.now();
  G.resize();
  draw();
  textFocus();
  const ms = performance.now() - d0;
  P.frames++; P.draw += ms; if (ms > P.peak) P.peak = ms;
  if (!P.t0) P.t0 = d0;
  else if (d0 - P.t0 >= 1000) { const s = (d0 - P.t0) / 1000; P.last = { fps: P.frames / s, draw: P.draw / P.frames, vid: P.vid / P.frames, peak: P.peak, busy: P.draw / (d0 - P.t0) }; Object.assign(P, { t0: d0, frames: 0, draw: 0, vid: 0, peak: 0 }); }
}

// ======================================================================= typing: the platform's text and clipboard
// While a field is open (K.edit), a hidden textarea in a browser has the keyboard: the browser's input methods (an
// accent from option-E then E, a dead key, kana) type into it, and what they make goes into the field (K.typeText).
// The canvas draws the field; the textarea is never seen (it sits at the field, so an input method's window opens
// there). The keys that edit (the arrows, delete, cmd-A, cmd-Z) go to the field (K.key). Cmd-V lets the browser paste
// (its paste event: no permission asked); cmd-C and cmd-X write the system's clipboard (navigator.clipboard, within
// the key's gesture). The plugin uses JUCE's clipboard (M.clipboard), and its editor takes the keyboard's focus from
// the host while a field is open (M.keyFocus); the native machine: SDL's clipboard and text input (src/machine/js/host.js).
const TI = (() => {
  try {
    if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return null;
    const t = document.createElement('textarea');
    if (!t || typeof t.focus !== 'function' || !t.style || typeof t.addEventListener !== 'function' || typeof document.body.appendChild !== 'function') return null;
    for (const [k, v] of [['autocomplete', 'off'], ['autocorrect', 'off'], ['autocapitalize', 'off'], ['spellcheck', 'false'], ['aria-hidden', 'true'], ['tabindex', '-1']]) t.setAttribute(k, v);
    Object.assign(t.style, { position: 'fixed', left: '0px', top: '0px', width: '2px', height: '16px', padding: '0', border: '0', margin: '0', opacity: '0', resize: 'none', overflow: 'hidden', pointerEvents: 'none', zIndex: '-1', fontSize: '16px', background: 'transparent', color: 'transparent', caretColor: 'transparent' });
    document.body.appendChild(t);
    let composing = false;
    t.addEventListener('compositionstart', () => { composing = true; });
    t.addEventListener('compositionend', e => { composing = false; const s = e.data || t.value; t.value = ''; if (s) K.typeText(s); });
    t.addEventListener('input', e => { if (composing || /** @type {InputEvent} */ (e).isComposing) return; const s = t.value; t.value = ''; if (s) K.typeText(s); });
    t.addEventListener('paste', e => { e.preventDefault(); const s = e.clipboardData ? e.clipboardData.getData('text/plain') : ''; if (s) { K.clip.text = s; K.pasteText(s); } });
    t.addEventListener('copy', e => { const s = K.selectedText(); if (!s || !e.clipboardData) return; e.preventDefault(); e.clipboardData.setData('text/plain', s); K.clip.text = s; });
    t.addEventListener('cut', e => { const s = K.selectedText(); if (!s || !e.clipboardData) return; e.preventDefault(); e.clipboardData.setData('text/plain', s); K.editCmd('cut'); });
    return { t, active: () => document.activeElement === t };
  } catch (e) { return null; }
})();
// the system's clipboard: the plugin's (JUCE), the native machine's (SDL), a browser's (a secure page's
// navigator.clipboard; else a copy written through the textarea)
K.clip.sys = M.clipboard || (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText ? { write: s => navigator.clipboard.writeText(s), read: /** @type {() => Promise<string>} */ (() => navigator.clipboard.readText ? navigator.clipboard.readText() : null) } // (null, an old browser's: the kit reads its own)
  : TI ? { write: s => { try { const a = /** @type {HTMLElement | null} */ (document.activeElement); TI.t.value = s; TI.t.select(); document.execCommand('copy'); TI.t.value = ''; if (a && a.focus) a.focus(); } catch (e) { /* the machine's copy */ } } } : null);
// the textarea has the keyboard while a field is open (and sits on the field), the canvas when not; the plugin's
// editor and the native window are told (M.keyFocus)
let typing = false;
function textFocus() {
  const on = !!K.edit;
  if (TI) {
    if (on) {
      const h = K.byId(/** @type {KitEdit} */ (K.edit).id), r = cv.getBoundingClientRect ? cv.getBoundingClientRect() : null;
      if (h && r) { TI.t.style.left = Math.round(r.left + (h.x + 4) * r.width / G.W) + 'px'; TI.t.style.top = Math.round(r.top + (h.y + h.h) * r.height / G.H) + 'px'; }
      if (!TI.active()) { try { TI.t.focus({ preventScroll: true }); } catch (e) { TI.t.focus(); } }
    } else if (TI.active()) { TI.t.value = ''; TI.t.blur(); if (cv.focus) cv.focus(); }
  }
  conSpeak(on);
  if (on !== typing) { typing = on; if (M.keyFocus) try { const p = M.keyFocus(on); if (p && p.catch) p.catch(() => {}); } catch (e) { /* the host keeps its keys */ } }
}
V.textFocus = textFocus;
// THE CONSOLE, for a screen reader: the line being typed is a labelled text box (the prompt its name), and what the
// console says is read out as it comes (a polite live region: a log). Only the console's; the accessible surface is
// its own (docs/ACCESSIBLE.md).
let conSaid = 0, conLive = /** @type {any} */ (null);
/** @param {boolean} on */
function conSpeak(on) {
  if (!TI || typeof document === 'undefined') return;
  const co = U.console, mine = on && !!K.edit && /^(console|lo\.con)\.field$/.test(/** @type {KitEdit} */ (K.edit).id);
  if (mine) { TI.t.removeAttribute('aria-hidden'); TI.t.setAttribute('aria-label', 'CONSOLE ' + window.S88App.consolePrompt()); }
  else if (TI.t.getAttribute('aria-hidden') !== 'true') { TI.t.setAttribute('aria-hidden', 'true'); TI.t.removeAttribute('aria-label'); }
  if (co.n === conSaid) return;
  const fresh = co.log.slice(-Math.min(co.log.length, co.n - conSaid)).filter(e => e.k !== 'in'); conSaid = co.n;
  if (!fresh.length) return;
  if (!conLive) { try { conLive = document.createElement('div'); conLive.setAttribute('role', 'log'); conLive.setAttribute('aria-live', 'polite');
    Object.assign(conLive.style, { position: 'fixed', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }); document.body.appendChild(conLive); } catch (e) { conLive = null; return; } }
  conLive.textContent = fresh.map(e => (e.k === 'err' ? 'ERROR: ' : '') + e.s).join('. ');
}

// ======================================================================= the mouse and the keys
const pos = (/** @type {MouseEvent} */ e) => { const r = cv.getBoundingClientRect(), w = G.W, h = G.H; return { x: (e.clientX - r.left) * w / (r.width || w), y: (e.clientY - r.top) * h / (r.height || h) }; }; // (in the mode's logical pixels)
const zApply = () => {
  if (Z.s <= 1.0001) { Z.s = 1; Z.x = 0; Z.y = 0; }
  cv.style.transformOrigin = '0 0';
  cv.style.transform = Z.s === 1 ? '' : 'translate(' + Z.x + 'px, ' + Z.y + 'px) scale(' + Z.s + ')';
};
Z.reset = () => { Z.s = 1; Z.g = null; zApply(); G.resize(); };
cv.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  const Doc = window.S88Doc;
  if (!Z.t.size && Doc) Z.h0 = Doc.history.length; // (what the song's history was before the first finger)
  Z.t.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } // (its lift seen off the screen too)
  if (Z.t.size !== 2 || G.mode === 'lores') return;
  // the first finger's press was not a press: let go of it, and take back what it did to the song (a note drawn)
  K.pointerCancel();
  if (Doc && Z.h0 != null) { let n = 0; while (Doc.history.length > Z.h0 && Doc.undo() != null) ++n; if (n) Doc.future.splice(-n, n); }
  const r = cv.getBoundingClientRect(), p = zTwo(), L0 = r.left - Z.x, T0 = r.top - Z.y;
  Z.g = { s0: Z.s, d0: p.d, L0, T0, w: r.width / Z.s, h: r.height / Z.s, ux: (p.mx - r.left) / Z.s, uy: (p.my - r.top) / Z.s };
  Z.lock = true;
});
cv.addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch' || !Z.t.has(e.pointerId)) return;
  Z.t.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const g = Z.g;
  if (!g || Z.t.size < 2) return;
  const p = zTwo();
  Z.s = Math.min(4, Math.max(1, g.s0 * p.d / g.d0));
  // the point first under the fingers stays under them; the screen still covers where it sits when it fits
  Z.x = Math.min(0, Math.max(g.w - Z.s * g.w, p.mx - g.L0 - Z.s * g.ux));
  Z.y = Math.min(0, Math.max(g.h - Z.s * g.h, p.my - g.T0 - Z.s * g.uy));
  zApply();
});
const zUp = (/** @type {PointerEvent} */ e) => {
  if (e.pointerType !== 'touch') return;
  Z.t.delete(e.pointerId);
  if (Z.g && Z.t.size < 2) { Z.g = null; if (Z.s < 1.08) Z.s = 1; zApply(); G.resize(); }
  if (!Z.t.size) Z.lock = false;
};
cv.addEventListener('pointerup', zUp);
cv.addEventListener('pointercancel', zUp);
// (Safari's own pinch, wherever it starts: off)
if (typeof document !== 'undefined' && document.addEventListener) for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, e => e.preventDefault(), { passive: false });
{ const set0 = G.setMode; G.setMode = m => { if (m === 'lores' && Z.s !== 1) { Z.s = 1; zApply(); } return set0(m); }; }
cv.addEventListener('pointerdown', e => {
  if (second(e) || zBusy(e)) { if (e.preventDefault) e.preventDefault(); return; }
  if (M.started && !M.started() && M.start) M.start();
  if (BS && BS.input(e)) { if (e.preventDefault) e.preventDefault(); return; } // (a press on the start-up screen skips it)
  const p = pos(e); try { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
  cv.focus && cv.focus();
  K.pointerDown(p.x, p.y, e); if (e.preventDefault) e.preventDefault();
  textFocus(); // (a press that opened a field: the keyboard to it within the press, as a phone's keyboard needs)
});
cv.addEventListener('pointermove', e => { if (second(e) || zBusy(e)) return; const p = pos(e); K.pointerMove(p.x, p.y, e); });
const up = (/** @type {PointerEvent} */ e) => { if (second(e) || zBusy(e)) return; const p = pos(e); K.pointerUp(p.x, p.y); };
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
cv.addEventListener('pointerleave', () => { K.mouse.inside = false; });
// a wheel or a trackpad: up and down, and left and right (deltaX; or shift with a plain wheel), in logical pixels
// Up and down is counted in steps: one for each WHEEL_STEP pixels the wheel has turned (a mouse wheel's notch; a trackpad
// or a smooth wheel sends many small events a gesture, and a step an event ran away). What is left over is kept for the
// next event, and dropped when the wheel turns back or rests.
const WHEEL_STEP = 100; let wheelAcc = 0, wheelAt = 0;
cv.addEventListener('wheel', e => { const p = pos(e), k = e.deltaMode === 1 ? WHEEL_STEP / 3 : e.deltaMode === 2 ? 400 : 1, dx = (e.deltaX || 0) * k, dy = (e.deltaY || 0) * k, now = performance.now();
  if (now - wheelAt > 300 || (dy && wheelAcc && (dy < 0) !== (wheelAcc < 0))) wheelAcc = 0;
  // (shift with a plain wheel over something that scrolls sideways: its pixels go sideways as they come, not in steps)
  const hv = !dx && dy && e.shiftKey ? K.find(p.x, p.y) : null, side = !!hv && !!(hv.hwheel || (!hv.wheel && hv.pass && hv.pass.hwheel));
  if (side) { wheelAcc = 0; if (K.wheel(p.x, p.y, dy, 0, e)) e.preventDefault(); return; }
  wheelAt = now; wheelAcc += dy;
  const n = Math.max(-4, Math.min(4, Math.trunc(wheelAcc / WHEEL_STEP))); wheelAcc -= n * WHEEL_STEP; if (Math.abs(wheelAcc) > WHEEL_STEP) wheelAcc = 0;
  let took = K.wheel(p.x, p.y, dx, 0, e); // (sideways: the bars count its pixels themselves; and whether anything here takes a wheel)
  for (let i = 0; i < Math.abs(n); ++i) took = K.wheel(p.x, p.y, 0, Math.sign(n) * WHEEL_STEP, e) || took;
  if (took) e.preventDefault(); }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());
// (files dropped on the screen: ui/os/shell/drop.js, on the window)
window.addEventListener('keydown', e => {
  if (BS && BS.input(e)) { if (e.preventDefault) e.preventDefault(); return; } // (a key on the start-up screen skips it)
  // a field open, with the browser's textarea: what types a character, and an input method's keys, are the textarea's
  // (its input event types them: accents, dead keys, kana); cmd-V is the browser's paste (outside the plugin)
  if (K.edit && TI && TI.active()) {
    if (e.isComposing || e.keyCode === 229 || e.key === 'Dead' || e.key === 'Process') return;
    if (K.printable(e.key) && !(e.metaKey || e.ctrlKey)) return;
    if (!M.plugin && (e.metaKey || e.ctrlKey) && !e.altKey && String(e.key).toLowerCase() === 'v') return;
  }
  if (K.key(e)) { e.preventDefault(); textFocus(); return; }
  if (e.repeat) { if (C.keyOf(e) !== 'left' && C.keyOf(e) !== 'right' && !/^(shift\+)?(up|down|left|right)$/.test(C.keyOf(e))) return; }
  const k = String(e.key || '').toLowerCase();
  if (QW.includes(k) && U.keys.typed[k] != null && !(e.metaKey || e.ctrlKey)) return; // held already
  if ((window.S88App.testSound.draft || window.S88App.testSound.voice) && QW.includes(k) && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
    if (!e.repeat) C.exec('design.signal',{n:60+U.oct*12+QW.indexOf(k)});
    e.preventDefault(); return;
  }
  const sdk = /** @type {any} */ (window.S88App).sdk;
  if (!e.metaKey && !e.ctrlKey && !e.altKey && sdk && sdk.handleKey && sdk.handleKey(k === ' ' ? 'space' : k)) {
    e.preventDefault(); return;
  }
  if (C.key(e)) e.preventDefault();
});
// text pasted into the field being typed in (a lyric pasted into LYRIC; the typing textarea's own paste comes first)
window.addEventListener('paste', e => { if (e.defaultPrevented) return; const t = e.clipboardData && e.clipboardData.getData('text'); if (t && K.paste(t)) e.preventDefault(); });
window.addEventListener('keyup', e => { const k = String(e.key || '').toLowerCase(); if (U.keys.typed[k] != null) { M.liveNoteOff(U.track, U.keys.typed[k]); delete U.keys.typed[k]; } K.onEdit(); });
window.addEventListener('pagehide', () => window.S88App.keepCourseDraft());
window.addEventListener('visibilitychange', () => {
  if (document.hidden) window.S88App.keepCourseDraft();
});
window.addEventListener('resize', () => G.resize());

// ======================================================================= starting up
// Public factory identities only. Never put custom titles, patches or drafts in a link.
const factorySlug = (/** @type {string} */ name) => name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
let pendingScript='';
const fromHash = () => {
  const hash=location.hash;
  pendingScript='';
  const script=/^#design\/script\/([a-z0-9_-]+\/[a-z0-9_-]+)$/.exec(hash);
  if (script) {
    V.go('design');
    pendingScript=hash;
    const tool=U.design.tool, prog=U.design.prog;
    const wanted=()=>pendingScript===hash && U.page==='design' && U.design.tool===tool && U.design.prog===prog && !K.edit;
    void window.S88App.openScriptAddress(script[1],wanted).finally(()=>{if (pendingScript===hash) pendingScript='';});
    return;
  }
  const link=/^#design\/(effects|voices)\/([a-z0-9-]+)$/.exec(hash);
  if (link) {
    const voice=link[1]==='voices';
    const bank=voice ? Object.keys(window.S88Micro.VOICES) : window.S88App.DESIGN_MACHINE.map(m=>m.ported?m.name:'');
    const i=bank.findIndex(name=>name && factorySlug(name)===link[2]);
    if (i<0 || !M.song) return;
    V.go('design');
    const existing=M.song.micro?.findIndex(p=>p.ported===bank[i] && (p.tool==='VOICE')===voice) ?? -1;
    if (existing>=0) C.exec('design.prog',{value:existing});
    else C.exec('design.open',{tool:voice?5:2,value:i});
    return;
  }
  const codeLink=/^#studios\/code\/([A-Za-z0-9_-]+)$/.exec(hash);
  if (codeLink) {
    V.go('studios');
    const ap=/** @type {any} */ (window.S88App);
    const src=ap && ap.sdk && ap.sdk.decodeStudioUrl ? ap.sdk.decodeStudioUrl(codeLink[1]) : '';
    if (src && ap && ap.roomRun) void ap.roomRun(src);
    return;
  }
  const studioLink=/^#studios\/([a-z0-9_-]+)$/i.exec(hash);
  if (studioLink) {
    V.go('studios');
    const id=studioLink[1].toLowerCase();
    if (id==='builder' && C.can('sdk.builder',{})) C.exec('sdk.builder',{});
    else if (C.can('studio.open',{name:id})) C.exec('studio.open',{name:id});
    else if (C.can('room.open',{name:id})) void C.exec('room.open',{name:id});
    return;
  }
  const m=/^#([a-z]+)(\d+)?$/i.exec(hash);
  if (!m) return;
  const key=m[1].toLowerCase();
  if (V.page(key)) V.go(key);
  if (m[2] && M.song) U.track=Host.clamp(+m[2]-1,0,M.song.tracks.length-1);
};
function designLink() {
  if (typeof location==='undefined' || typeof history==='undefined') return;
  if (pendingScript) return;
  const script=window.S88App.DESIGN_TOOLS[U.design.tool]?.name==='SCRIPT' && window.S88App.scriptAddress();
  const p=window.S88App.designProg(M.song), name=p?.ported;
  const voice=name && p?.tool==='VOICE' && Object.hasOwn(window.S88Micro.VOICES,name);
  const factory=name && window.S88App.DESIGN_MACHINE.some(m=>m.ported && m.name===name);
  const hash=script?'#design/script/'+script:voice?'#design/voices/'+factorySlug(name):factory?'#design/effects/'+factorySlug(name):'#design';
  if (location.hash!==hash) try {history.replaceState(history.state,'',hash);} catch { /* embedded host */ }
}
 // the engine and the library: if they take longer, the screen starts without them and says so
V.ready = (async () => {
  // the engine and the library: if they fail, or time out, the screen still starts and says why
  const why = (/** @type {unknown} */ e) => {
    const m = String((e && (/** @type {Error} */ (e).message || e)) || 'unknown'); V.bootError = m; console.error('STELLATE 88: the engine did not start:', e);
    if (Bt.failed().length) return; // (the backend said which part, and why)
    const l = Bt.lines.find((/** @type {BootLine} */ x) => x.state === 'busy');
    Bt.fail(l ? l.id : 'engine', m, 'Reload to try again. If it keeps happening, quit other programs using sound.');
  };
  // the song library (the demos, and the songs saved here), read while the engine starts
  Bt.begin('songs', 'SONG LIBRARY', { icon: 'pFiles' });
  const songs = Promise.all([L.songIndexReady(), M.files ? Promise.resolve(M.files.listSongs()).catch(() => []) : []])
    .then(([demos, mine]) => Bt.done('songs', (demos || []).length + ' DEMOS, ' + (Array.isArray(mine) ? mine.length : 0) + ' SAVED'));
  try { await Promise.race([(M.ready || (M.loadLibrary && M.loadLibrary())), new Promise((_, no) => setTimeout(() => no(new Error('The engine took more than '+GUARD_MS/1000+' s to start')), GUARD_MS))]); } catch (e) { why(e); }
  await songs;
  if (!M.song) M.newSong();
  U.transport = X.initial({ armed: !!(M.transport && M.transport.rec), sync: !!(M.pluginSettings && M.pluginSettings.syncToHost && M.plugin) });
  // then the song, opened
  Bt.begin('song', 'SONG', { icon: 'bt:song' });
  Doc.load(M.song);
  Bt.done('song', M.song.name + ', ' + M.song.tracks.length + ' TRACKS, ' + ((M.song.bpm || 0) | 0) + ' BPM');
  // the presets, counted as they come: the machine's and the ones saved here
  const count = (/** @type {string} */ id, /** @type {string} */ label, /** @type {string} */ icon, /** @type {string[]} */ kinds, /** @type {string[]} */ words) => { Bt.begin(id, label, { icon });
    return Promise.all(kinds.map(k => L.presetsReady(k))).then(() => Bt.done(id, kinds.map((k, i) => (L.presets[k] || []).length + (L.user[k] || []).length + ' ' + words[i]).join(', '))); };
  await Promise.all([count('sounds', 'SOUNDS', 'bt:sounds', ['patches', 'kits', 'ops'], ['SOUNDS', 'KITS', 'OPERATOR']), count('effects', 'EFFECTS', 'bt:effects', ['inserts', 'fx'], ['INSERTS', 'EFFECTS']),
    count('grooves', 'GROOVES', 'bt:grooves', ['grooves', 'mangles'], ['GROOVES', 'MANGLE SETS'])]);
  // the Stellate band's genres (stellate.js fetches them as it loads)
  if (M.band) { Bt.begin('band', 'STELLATE BAND', { icon: 'pBand' }); try { if (M.band.ready) await M.band.ready; } catch (e) { /* counted below */ } const n = M.band.genres ? M.band.genres().length : 0; if (n) Bt.done('band', n + ' GENRES'); else Bt.done('band', 'NO GENRES', { warn: true }); }
  try { if (document.fonts && document.fonts.load) await Promise.all(['ui', 'small', 'title', 'logo'].map(f => document.fonts.load(G.FONTS[f].css))); } catch (e) { /* fallback fonts */ }
  G.resetMeasure();
  pageCmds();
  BS.extensions(true); // what this machine has (any not yet found as its part came in): each extension a line, found by a check (ui/os/hires/boot.js)
  if (typeof location !== 'undefined') {
    if (location.hash) fromHash();
    else if (typeof window.S88BootMode === 'undefined' && !M.plugin) {
      V.go('studios');
      if (V.lo && (U.lo.on || (V.lo.startMode && V.lo.startMode()))) V.lo.go('studios');
    }
    window.addEventListener('hashchange', fromHash);
  }
  return true;
})();
V.ready.then(() => BS.settled(), e => { // the screen could not start: the start-up screen says so, in words
  console.error('STELLATE 88: the screen could not start:', e);
  BS.settled(e);
});
V.ready.then(() => {
  // ?tracks=N: try the screen with N tracks (for looking at the layouts)
  const want = typeof location !== 'undefined' && /[?&]tracks=(\d+)/.exec(location.search || '');
  if (want) { const n = Host.clamp(+want[1], 1, 16); while (M.song.tracks.length < n) V.addTrack({ name: 'TRACK ' + (M.song.tracks.length + 1), mode: M.song.tracks.length % 3 === 2 ? 3 : M.song.tracks.length % 3 }); while (M.song.tracks.length > n) V.removeTrack(M.song.tracks.length - 1); V.selectTrack(0); V.resetHistory(); }
  requestAnimationFrame(frame);
});
window.STELLATE88_UI = { U, V, K, G, D, L, P, C, Doc, draw };
})();

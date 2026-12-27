// The labs (#/open/lab/<id>): the Visual Lab, the play studios and the racks. The Drone Lab's page is ui/drone-lab.js and
// LifeLab's ui/life-lab.js; what
// they are all built of is ui/kit/labs.js. Each makes its controls once and tells them what changed; nothing sounds or
// starts to sound before PLAY, and what stands still is drawn as it will move.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];

const APPS = [
  { id: 'drone', get title() { return msg('studio-labs-drone-lab'); }, cat: 'LABS', col: 'amber', get about() { return msg('studio-labs-four-held-voices-twelve-lfos-a'); } },
  { id: 'fourth-hand', cat: 'LABS', col: 'blue',
    get title() { return msg('fourth-title'); },
    get about() { return msg('fourth-about'); } },
  { id: 'radiophonic', get title() { return msg('studio-labs-radiophonic-workshop'); }, cat: 'LABS', col: 'red', get about() { return msg('studio-labs-cut-and-splice-sounds-on-three'); } },
  { id: 'chord-harp', get title() { return msg('studio-labs-chord-harp'); }, cat: 'Play', col: 'amber', get about() { return msg('studio-labs-hold-a-chord-and-sweep-across'); } },
  { id: 'videotape', get title() { return msg('studio-labs-videotape-lab'); }, cat: 'LABS', col: 'violet', get about() { return msg('studio-labs-play-a-scene-through-two-heads'); } },
  { id: 'table', cat: 'LABS', col: 'red', get title() { return msg('tabletop-title'); }, get about() { return msg('tabletop-about'); } },
  { id: 'tape-table', get title() { return msg('studio-labs-tape-table'); }, cat: 'LABS', col: 'red', get about() { return msg('studio-labs-a-loop-of-tape-strung-over'); } },
  { id: 'controls', cat: 'Play', col: 'blue',
    get title() { return msg('controls-title'); },
    get about() { return msg('controls-about'); } },
  { id: 'stoats', cat: 'LABS', col: 'green',
    get title() { return msg('stoats-title'); },
    get about() { return msg('stoats-about'); } },
  { id: 'frogs', cat: 'LABS', col: 'green', get title() { return msg('frogs-title'); }, get about() { return msg('frogs-about'); } },
  { id: 'tide', cat: 'LABS', col: 'blue', get title() { return msg('tide-title'); }, get about() { return msg('tide-about'); } },
  { id: 'purl', cat: 'LABS', col: 'amber', get title() { return msg('purl-title'); }, get about() { return msg('purl-about'); } },
  { id: 'proof', cat: 'LABS', col: 'violet', get title() { return msg('proof-title'); }, get about() { return msg('proof-about'); } },
  { id: 'handwriting', cat: 'LABS', col: 'green',
    get title() { return msg('hand-title'); },
    get about() { return msg('hand-about'); } },
  { id: 'third-copy', cat: 'LABS', col: 'green',
    get title() { return msg('copier-title'); },
    get about() { return msg('copier-about'); } },
  { id: 'advance-notice', cat: 'LABS', col: 'violet',
    get title() { return msg('notice-title'); },
    get about() { return msg('notice-about'); } },
  { id: 'weather', cat: 'LABS', col: 'blue',
    get title() { return msg('weather-title'); },
    get about() { return msg('weather-about'); } },
  { id: 'stellate-85', get title() { return msg('studio-labs-stellate-85'); }, cat: '8-BIT', col: 'violet', get about() { return msg('studio-labs-an-8-bit-studio-of-its'); } },
  { id: 'synthbook', get title() { return msg('studio-labs-synthbook'); }, cat: 'LABS', col: 'amber', get about() { return msg('studio-labs-22-hand-drawn-synthesizers-in-an'); } },
  { id: 'visuals', get title() { return msg('studio-labs-visual-lab'); }, cat: 'VISUAL', col: 'cyan', get about() { return msg('studio-labs-a-picture-and-what-is-done-to-it'); } },
  { id: 'motion', cat: 'LABS', col: 'green', get title() { return msg('yard-title'); }, get about() { return msg('yard-about'); } },
  { id: 'life', get title() { return msg('studio-labs-lifelab'); }, cat: 'Play', col: 'green', get about() { return msg('studio-labs-cells-that-live-by-a-rule'); } },
  { id: 'subway', get title() { return msg('studio-labs-harmonic-subway'); }, cat: 'Play', col: 'amber', get about() { return msg('studio-labs-chords-as-stations-ride-a-line'); } },
  { id: 'bandstand', get title() { return msg('studio-labs-the-bandstand'); }, cat: 'Play', col: 'blue', get about() { return msg('studio-labs-your-tracks-on-a-stage-left'); } },
  { id: 'racks', get title() { return msg('studio-labs-tape-racks'); }, cat: 'RACKS', col: 'red', get about() { return msg('studio-labs-make-a-track-sound-old-or'); } },
];

const SUBWAY_STATIONS = [
  { id: 0, x: 0.16, y: 0.50, name: 'Central', roman: 'I', deg: 0, q: 'MAJ7' },
  { id: 1, x: 0.36, y: 0.24, name: 'Velvet', roman: 'vi', deg: 5, q: 'M7' },
  { id: 2, x: 0.58, y: 0.24, name: 'Meadow', roman: 'IV', deg: 3, q: 'MAJ7' },
  { id: 3, x: 0.82, y: 0.50, name: 'Grand', roman: 'V', deg: 4, q: '7' },
  { id: 4, x: 0.36, y: 0.76, name: 'Blue note', roman: 'ii', deg: 1, q: 'M7' },
  { id: 5, x: 0.58, y: 0.76, name: 'Lantern', roman: 'iii', deg: 2, q: 'M7' },
  { id: 6, x: 0.16, y: 0.20, name: 'Starlight', roman: 'bVI', deg: 8, q: 'MAJ7', semi: 8 },
  { id: 7, x: 0.82, y: 0.20, name: 'Horizon', roman: 'bVII', deg: 10, q: '9', semi: 10 },
  { id: 8, x: 0.16, y: 0.80, name: 'Midnight', roman: 'iv', deg: 3, q: 'M7' },
  { id: 9, x: 0.82, y: 0.80, name: 'Skyline', roman: 'Iadd9', deg: 0, q: 'ADD9' },
];

const SUBWAY_LINES = [
  { id: 'GOLD', get label() { return msg('studio-labs-gold-pop'); }, col: '#FFB800', stops: [0, 3, 1, 2] },
  { id: 'BLUE', get label() { return msg('studio-labs-blue-jazz'); }, col: '#1D5BFF', stops: [4, 3, 0, 1] },
  { id: 'CORAL', get label() { return msg('studio-labs-coral-film'); }, col: '#FF4B4B', stops: [0, 6, 7, 9] },
  { id: 'GREEN', get label() { return msg('studio-labs-green-lift'); }, col: '#00A859', stops: [1, 2, 0, 5] },
];

const RACKS_CATALOG = [
  { id: 'cabinet-55-drone', get title() { return msg('studio-labs-cabinet-55-drone'); }, path: 'spl/racks/cabinet-55-drone.spl', get about() { return msg('studio-labs-three-oscillators-and-pink-noise-through'); }, cut: 48, res: 54 },
  { id: 'east-coast', get title() { return msg('studio-labs-east-coast'); }, path: 'spl/racks/east-coast.spl', get about() { return msg('studio-labs-a-ladder-filter-and-quick-envelopes'); }, cut: 62, res: 32 },
  { id: 'west-200', get title() { return msg('studio-labs-west-200'); }, path: 'spl/racks/west-200.spl', get about() { return msg('studio-labs-a-folded-wave-through-a-low'); }, cut: 78, res: 40 },
  { id: 'acid-box', get title() { return msg('studio-labs-acid-box'); }, path: 'spl/racks/acid-box.spl', get about() { return msg('studio-labs-one-saw-a-filter-near-singing'); }, cut: 42, res: 82 },
  { id: 'dnb-rig', get title() { return msg('studio-labs-dnb-rig'); }, path: 'spl/racks/dnb-rig.spl', get about() { return msg('studio-labs-a-stack-of-detuned-saws-under'); }, cut: 55, res: 48 },
  { id: 'west-vocoder', get title() { return msg('studio-labs-west-vocoder'); }, room: 'west-cabinet-vocoder', path: 'spl/racks/west-cabinet-vocoder.spl', get about() { return msg('studio-labs-two-banks-of-filters-a-drone'); }, cut: 68, res: 62 },
];

// each adds its effects to the track (ui/browse.js); wear(y, x) is its picture: what it does to a sine
const LOSS_PRESETS = [
  { id: 'tape', get label() { return msg('studio-labs-tape'); }, fx: ['DRIVE', 'FILTER'], get about() { return msg('studio-labs-rounded-and-duller'); }, wear: y => Math.tanh(y * 2.4) * 0.8 },
  { id: 'disc', get label() { return msg('studio-labs-disc'); }, fx: ['CRUSHER', 'DRIVE'], get about() { return msg('studio-labs-crackle-and-a-hard-edge'); }, wear: (y, x) => Math.tanh(y * 1.6) * 0.8 + (Math.sin(x * 9.7) > 0.985 ? 0.5 : 0) },
  { id: 'digital', get label() { return msg('studio-labs-digital'); }, fx: ['CRUSHER'], get about() { return msg('studio-labs-few-bits-the-wave-in-steps'); }, wear: (y, x) => Math.round(Math.sin(Math.floor(x * 5) / 5) * 3) / 3 * 0.85 },
  { id: 'room', get label() { return msg('studio-labs-room'); }, fx: ['COMPRESSOR', 'FILTER'], get about() { return msg('studio-labs-pressed-level-as-from-across-a'); }, wear: y => Math.sign(y) * Math.pow(Math.abs(y), 0.55) * 0.6 },
];

// ============================================================================
// PURE TESTABLE HELPERS
// ============================================================================
// a lab's settings (ui/hw-controls.js): [key, label, lowest, highest, where a double-click puts it]
function knobs(o, list, unit, after) {
  const box = LK().h('div.rg-lines'), HW = root.S88HwControls;
  box.innerHTML = list.map(([k, label, min, max, def]) => HW.settingHtml({ label, min, max, value: o[k], def, unit, attrs: { 'data-lab': k } })).join('');
  HW.bindControls(box, (el, v) => { o[el.getAttribute('data-lab')] = v; if (after) after(); });
  return box;
}
const LK = () => root.S88LabKit;
const calm = () => !!(root.S88Kit && root.S88Kit.reduced());
/** a lab's page: emptied, and what is in it now */
function page(container, ...kids) { container.replaceChildren(LK().h('div.lab', null, ...kids)); return container.firstChild; }
/** draws a lab's picture for as long as it is on the page: step(seconds) while on(), paint() when that moved it, when the
 * canvas is marked dirty, or when its size changed */
function run(app, cvs, on, step, paint) {
  let was = 0, size = '';
  const tick = t => {
    if (!cvs.isConnected || runtime.activeApp !== app) return;
    runtime.raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (t - (was || t)) / 1000), now = cvs.clientWidth + 'x' + cvs.clientHeight, go = on(); was = t;
    if (go) step(dt);
    if (go || cvs.dirty || now !== size) { cvs.dirty = false; size = now; paint(t / 1000); }
  };
  clearRafAndTimers(); runtime.raf = requestAnimationFrame(tick);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// ============================================================================
// RUNTIME STATE & AUDIO/ANIMATION LIFECYCLE
// ============================================================================
const runtime = {
  raf: 0,
  timers: [],
  activeApp: '',
  subway: {
    route: [0, 3, 1, 2],
    line: 'GOLD',
  },
  loss: { preset: 'tape', rack: 'cabinet-55-drone' },
};

function clearRafAndTimers() {
  if (runtime.raf) { cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  for (const id of runtime.timers) clearTimeout(id);
  runtime.timers = [];
}

// Switching labs and leaving the frame must release the same subscriptions.
function stopLabs(keep = '') {
  clearRafAndTimers();
  const labs = {
    workshop: root.S88Workshop,
    'drone': root.S88DroneLab,
    'tape-table': root.S88TapeTable,
    unruly: ['frogs', 'tide', 'purl', 'proof'].includes(keep) ? null : root.S88Unruly, // (one page for the four)
    'stoats': root.S88Stoats,
    'motion': root.S88YardRoom,
    'handwriting': root.S88Handwriting,
    'table': root.S88Table,
    'fourth-hand': root.S88FourthHand,
    'third-copy': root.S88ThirdCopy,
    'advance-notice': root.S88AdvanceNotice,
    'weather': root.S88Weather,
    'controls': root.S88ControlsPanel,
    'life': root.S88LifeLab,
    'stellate-85': root.S88Stellate85,
    'synthbook': root.S88Synthbook,
    room: root.S88StudioRunner,
  };
  for (const [id, lab] of Object.entries(labs)) {
    if (!lab || id === keep) continue;
    try {
      if (id === 'room') lab.stopAll();
      else lab.stop();
    } catch (e) { root.S88Faults.error('', e); }
  }
}


const melodic = host => (host && host.melodicTrack ? host.melodicTrack() : 0);

// ============================================================================
// 8. HARMONIC SUBWAY: chords as stations, a route of up to eight
// ============================================================================
const chordOf = st => { const minor = /M7|m|iv/i.test(st.q) && !/MAJ7/.test(st.q), base = 60 + (st.semi != null ? st.semi : MAJOR_SCALE[st.deg % 7]); return { notes: [0, minor ? 3 : 4, 7].map(i => base + i), name: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][base % 12] + (minor ? 'm' : '') }; };
function mountSubway(container, host) {
  const K = LK(), sw = runtime.subway, NS = 'http://www.w3.org/2000/svg', MOST = 8, station = id => SUBWAY_STATIONS[id], label = id => chordOf(station(id)).name;
  const make = (tag, attrs, ...kids) => { const el = document.createElementNS(NS, tag); for (const [k, x] of Object.entries(attrs)) el.setAttribute(k, x); el.append(...kids); return el; };
  const sound = id => { if (host && host.playNote) chordOf(station(id)).notes.forEach(n => host.playNote(melodic(host), n, 520, 88)); };
  let narrow = null, map = null, riding = -1;
  const path = K.h('ol.lab-route', { 'aria-label': msg('studio-labs-route') }), play = K.button('', ride, { main: true });
  const lit = () => play.set(riding < 0 ? 'Play route' : 'Stop route', riding < 0 ? 'play' : 'stop', riding >= 0);
  const draw = () => {
    lit(); play.disabled = back.disabled = clear.disabled = keep.disabled = !sw.route.length;
    path.replaceChildren(...sw.route.map((id, i) => K.h('li' + (i === riding ? '.now' : ''), null, label(id))));
    if (!sw.route.length) path.append(K.h('span.lab-say', null, msg('studio-labs-press-a-station-to-begin-a')));
    const col = (SUBWAY_LINES.find(l => l.id === sw.line) || { col: '#FFB800' }).col; map.style.setProperty('--sel', col); map.style.setProperty('--sel-ink', col === '#1D5BFF' ? '#fff' : '#111');
    map.querySelectorAll('.lab-sub-node').forEach(n => { const id = Number(n.dataset.subId); n.classList.toggle('on', sw.route.includes(id)); n.classList.toggle('now', riding >= 0 && sw.route[riding] === id); });
    map.querySelectorAll('polyline').forEach(p => { const on = p.dataset.line === sw.line; p.setAttribute('stroke-width', on ? 9 : 4); p.setAttribute('opacity', on ? 1 : 0.45); });
  };
  function halt() { for (const t of runtime.timers) clearTimeout(t); runtime.timers = []; riding = -1; }
  function ride() { if (riding >= 0) { halt(); draw(); return; } const go = i => { if (!path.isConnected) return; if (i >= sw.route.length) { halt(); draw(); return; } riding = i; sound(sw.route[i]); draw(); runtime.timers = [setTimeout(() => go(i + 1), 560)]; }; go(0); }
  const visit = id => { halt(); sw.route.push(id); if (sw.route.length > MOST) sw.route.shift(); sw.line = ''; lines.set(''); sound(id); draw(); root.S88Kit.announce('Route ' + sw.route.map(label).join(', ')); };
  const back = K.button(msg('studio-labs-back-one'), () => { halt(); sw.route.pop(); draw(); }, { icon: 'left' }), clear = K.button(msg('studio-labs-clear'), () => { halt(); sw.route = []; sw.line = ''; lines.set(''); draw(); }, { icon: 'trash' });
  const keep = K.button(msg('studio-labs-keep-in-song'), () => { const n = sw.route.length, l = Math.min(16, Math.floor(64 / n / 4) * 4); if (n && host && host.commitNotes) host.commitNotes('ROUTE', sw.route.flatMap((id, i) => chordOf(station(id)).notes.map(p => ({ s: i * l, n: p, l, v: 92 }))), n * l); }, { icon: 'down', title: msg('studio-labs-adds-the-route-to-the-song') });
  const lines = K.picker('Line', SUBWAY_LINES.map(l => ({ id: l.id, name: l.label, tip: l.stops.map(label).join(', '), paint: (g, w, h) => { const c = K.ink(); g.fillStyle = l.col; g.fillRect(8, h / 2 - 3, w - 16, 6); g.font = '700 10px ' + LK().face(); g.textAlign = 'center'; l.stops.forEach((id, i) => { const x = 20 + i * (w - 40) / 3; g.fillStyle = c.surf; g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(x, h / 2, 5, 0, 7); g.fill(); g.stroke(); g.fillStyle = c.ink; g.fillText(label(id), x, h / 2 - 11); }); } })), sw.line, id => { halt(); sw.line = id; sw.route = SUBWAY_LINES.find(l => l.id === id).stops.slice(); draw(); });
  const build = () => { // (a phone's map stands on end, its names big enough to read)
    const W = narrow ? 400 : 860, H = narrow ? 560 : 380, xy = s => (narrow ? [(s.y - 0.2) / 0.6 * 0.72 * W + 0.14 * W, (s.x - 0.16) / 0.66 * 0.8 * H + 0.09 * H] : [s.x * W, s.y * H - 6]);
    const next = make('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lab-sub-map', role: 'group', 'aria-label': msg('studio-labs-stations') });
    for (const l of SUBWAY_LINES) next.append(make('polyline', { points: l.stops.map(id => xy(station(id)).join()).join(' '), fill: 'none', stroke: l.col, 'stroke-linejoin': 'round', 'data-line': l.id }));
    for (const s of SUBWAY_STATIONS) {
      const [x, y] = xy(s), t = (dy, size, cls, text) => { const e = make('text', { x, y: y + dy, 'font-size': size, class: cls }); e.textContent = text; return e; }, name = s.name[0] + s.name.slice(1).toLowerCase();
      const n = make('g', { class: 'lab-sub-node', 'data-sub-id': s.id, tabindex: 0, role: 'button', 'aria-label': label(s.id) + ', ' + name }, make('circle', { class: 'halo', cx: x, cy: y, r: 27 }), make('circle', { class: 'stop', cx: x, cy: y, r: 21 }), t(5, 14, 'deg', label(s.id)), t(39, 12, '', name));
      n.addEventListener('click', () => visit(s.id)); n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); visit(s.id); } }); next.append(n);
    }
    if (map) map.replaceWith(next); map = next; draw();
  };
  const stop = K.group(msg('studio-labs-line'), lines); stop.classList.add('full');
  const size = () => { const n = container.clientWidth < 560; if (n !== narrow) { narrow = n; build(); } }; size();
  page(container, K.bar(play, keep, back, clear), stop, path, map);
  const watch = new root.ResizeObserver(() => { if (!path.isConnected) watch.disconnect(); else size(); }); watch.observe(container);
}

// ============================================================================
// 9. THE BANDSTAND: left and right is a track's pan, front and back its level
// ============================================================================
const PLAYER_COLS = ['#ff6633', '#ffbb22', '#99dd44', '#33ccbb', '#55aaff', '#8877ff', '#cc66ee', '#ff77bb']; // (the tracks' own)
const panName = p => (p ? (p < 0 ? 'L' : 'R') + Math.abs(p) : 'C');
function mountBandstand(container, host) {
  const K = LK(), song = () => (host && host.getSong ? host.getSong() : null), tracks = () => { const s = song(); return s && Array.isArray(s.tracks) ? s.tracks : []; };
  if (!tracks().length) { page(container, K.h('div.k-empty', null, K.icon('speaker', 32), K.h('p.k-empty-txt', null, msg('studio-labs-each-track-stands-here-once-the')))); return; }
  const floor = K.h('canvas.lab-band-floor', { 'aria-hidden': 'true' }), room = K.h('div.lab-band', { id: 'st-bs-stage', role: 'group', 'aria-label': msg('studio-labs-stage-the-arrow-keys-move-a') }, floor); let told = 0; const players = [];
  const seal = () => { if (root.S88Doc && root.S88Doc.seal) root.S88Doc.seal(); };
  tracks().forEach((tr, i) => {
    const name = root.S88MusicLabels.sentence(String(tr.name || 'T' + (i + 1))), read = K.h('small'), el = K.h('div.lab-band-p' + (tr.mute ? '.is-muted' : ''), { tabindex: 0, role: 'button', 'aria-roledescription': 'player', 'data-bs-t': i, style: { '--c': PLAYER_COLS[i % 8] }, title: msg('studio-labs-across-pan-front-louder') }, name.slice(0, 12), read);
    let pan = Number(tr.pan) || 0, level = Number(tr.level != null ? tr.level : 80), off = null;
    const show = () => { el.style.left = 50 + pan * 0.42 + '%'; el.style.top = 12 + Math.sqrt(level / 100) * 76 + '%'; read.textContent = panName(pan) + ' ' + Math.round(level) + '%'; el.setAttribute('aria-label', msg('studio-labs-player', { name, pan: panName(pan), level: root.S88Units.number(level) })); };
    const set = (p, l) => { p = p === pan ? pan : clamp(Math.round(p), -100, 100); l = l === level ? level : clamp(Math.round(l), 0, 100); if (p === pan && l === level) return; pan = p; level = l; show(); floor.dirty = true; if (host && host.setTrackMix) host.setTrackMix(i, pan, level); };
    el.addEventListener('pointerdown', e => { if (e.button) return; const r = el.getBoundingClientRect(); off = [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (!off) return; const r = room.getBoundingClientRect(); let p = ((e.clientX - off[0] - players[i].shift - r.left) / r.width - 0.5) / 0.0042; if (Math.abs(p) < 4) p = 0; set(p, 100 * (clamp((e.clientY - off[1] - r.top) / r.height - 0.12, 0, 0.76) / 0.76) ** 2); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { if (off) { seal(); apart(); } off = null; });
    el.addEventListener('keydown', e => { const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'), y = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp'), k = e.shiftKey ? 1 : 5; if (!x && !y) return; e.preventDefault(); e.stopPropagation(); set(pan + x * k, level + y * k); clearTimeout(told); told = setTimeout(() => { seal(); apart(); root.S88Kit.announce('Pan ' + panName(pan) + ', level ' + Math.round(level)); }, 500); });
    show(); room.append(el); players.push({ el, col: PLAYER_COLS[i % 8], y: () => 0.12 + Math.sqrt(level / 100) * 0.76, x: () => 0.5 + pan * 0.0042, shift: 0,
      follow: t => { const p = Number(t.pan) || 0, l = Number(t.level ?? 80); if (off || (p === pan && l === level && !!t.mute === el.classList.contains('is-muted'))) return false; pan = p; level = l; el.classList.toggle('is-muted', !!t.mute); show(); return true; } });
  });
  // two at one place stand side by side, each with a line to where it is
  function apart() {
    const W = room.clientWidth, H = room.clientHeight, put = []; floor.dirty = true;
    for (const p of [...players].sort((a, b) => b.y() - a.y())) {
      const w = p.el.offsetWidth + 6, h = p.el.offsetHeight + 4, y = p.y() * H, x = p.x() * W, side = p.x() < 0.5 ? -1 : 1; p.shift = 0;
      for (const d of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5, 3, -3]) { const at = x + d * side * w; if (at < w / 2 || at > W - w / 2 || put.some(q => Math.abs(q.x - at) < (q.w + w) / 2 && Math.abs(q.y - y) < (q.h + h) / 2)) continue; p.shift = d * side * w; break; }
      put.push({ x: x + p.shift, y, w, h }); p.el.style.marginLeft = p.shift + 'px';
    }
  }
  page(container, room); apart(); let wide = room.clientWidth;
  run('bandstand', floor, () => { // (an undo, or the mixer, moved one: the stage follows)
    const now = tracks(); if (now.length !== players.length) { runtime.timers.push(setTimeout(() => mountBandstand(container, host), 0)); return false; }
    if (players.filter((p, i) => p.follow(now[i])).length) apart(); return false;
  }, () => {}, () => { // the stage: its rows, the middle, and which side is which
    const f = K.fit(floor); if (!f) return; const { g, w, h } = f, c = K.ink(); g.fillStyle = c.bg; g.fillRect(0, 0, w, h); g.font = '600 11px ' + LK().face(); g.textBaseline = 'middle';
    for (const l of [0, 10, 25, 50, 75, 100]) { const y = h * (0.12 + Math.sqrt(l / 100) * 0.76); g.strokeStyle = c.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(w * 0.5 - w * (0.32 + l * 0.0016), y - h * 0.03); g.quadraticCurveTo(w / 2, y + h * 0.03, w * 0.5 + w * (0.32 + l * 0.0016), y - h * 0.03); g.stroke(); g.fillStyle = c.mut; g.textAlign = 'left'; g.fillText(l + '%', 6, y); }
    g.strokeStyle = c.line; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); g.setLineDash([]);
    if (w !== wide) { wide = w; apart(); }
    for (const p of players) { const x = p.x() * w, y = p.y() * h; g.strokeStyle = c.ink; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + p.shift, y); g.stroke(); g.fillStyle = p.col; g.fillRect(x - 5, y - 5, 10, 10); g.strokeRect(x - 5, y - 5, 10, 10); }
    g.fillStyle = c.mut; for (const [t, x, a] of [['Left', w * 0.08, 'center'], ['Centre', w / 2 + 6, 'left'], ['Right', w * 0.92, 'center']]) { g.textAlign = a; g.fillText(t, x, h - 12); }
  });
}

// ============================================================================
// 10. TAPE & RACKS: effects that make a track sound old, and the modular racks
// ============================================================================
function mountRacks(container, host) {
  const K = LK(), ls = runtime.loss, sine = x => Math.sin(x);
  const wear = p => (g, w, h) => { const c = K.ink(), curve = (fn, col, width) => { g.strokeStyle = col; g.lineWidth = width; g.beginPath(); for (let i = 0; i <= w; ++i) { const x = i / w * 4 * Math.PI, y = h / 2 - clamp(fn(sine(x), x), -1, 1) * h * 0.42; g[i ? 'lineTo' : 'moveTo'](i, y); } g.stroke(); }; curve(y => y * 0.85, c.line, 1.5); curve(p.wear, c.ink, 2); };
  const response = r => (g, w, h) => { const c = K.ink(), fc = 40 * Math.pow(400, r.cut / 127), q = 0.6 + r.res / 127 * 7; g.beginPath(); for (let i = 0; i <= w; ++i) { const f = 30 * Math.pow(600, i / w) / fc, m = 1 / Math.sqrt((1 - f * f) ** 2 + (f / q) ** 2), y = h * 0.42 - 20 * Math.log10(m) * h / 60; g[i ? 'lineTo' : 'moveTo'](i, clamp(y, 2, h)); } g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fillStyle = '#1D5BFF33'; g.fill(); g.strokeStyle = c.ink; g.lineWidth = 2; g.stroke(); };
  const age = K.h('p.lab-say'), chain = K.h('span.lab-fx'), about = K.h('p.lab-say'), open = K.h('a.p-btn', { style: { 'text-decoration': 'none' } }, K.icon('mixRoute'), K.h('span', null, msg('studio-labs-open-rack')));
  const loss = () => LOSS_PRESETS.find(p => p.id === ls.preset) || LOSS_PRESETS[0], rack = () => RACKS_CATALOG.find(r => r.id === ls.rack) || RACKS_CATALOG[0];
  const show = () => { age.textContent = loss().about; chain.replaceChildren(...loss().fx.map(n => { const el = K.h('span'); root.S88Kit.mount(el, { name: 'effect', effect: n }); return el; })); about.textContent = rack().about; open.href = '#/open/room/' + (rack().room || rack().id); };
  const ages = K.picker('Age', LOSS_PRESETS.map(p => ({ id: p.id, name: p.label, paint: wear(p) })), loss().id, id => { ls.preset = id; show(); });
  const racks = K.picker('Rack', RACKS_CATALOG.map(r => ({ id: r.id, name: r.title, paint: response(r) })), rack().id, id => { ls.rack = id; show(); });
  show();
  page(container, K.h('h3.lab-h', null, msg('studio-labs-make-a-track-sound-old')), ages, K.bar(K.button(msg('studio-labs-add-to-track'), () => { if (!host || !host.applyLossPreset) return; host.applyLossPreset(ls.preset); if (host.toast) host.toast(msg('studio-labs-loss-is-on', { name: loss().label })); }, { main: true, icon: 'plus', title: msg('studio-labs-adds-these-effects-to-the-chosen') }), chain, age),
    K.h('h3.lab-h', null, msg('studio-labs-racks')), racks, K.bar(open, K.button(msg('studio-labs-use-its-filter'), () => host && host.setTrackFilter && host.setTrackFilter(rack().cut, rack().res, 0, rack().title), { icon: 'lowcut', title: msg('studio-labs-gives-the-chosen-track-this-cutoff') }), K.button(msg('studio-labs-script'), () => host && host.openInIde && host.openInIde(rack().path, rack().title, 'racks'), { icon: 'newdoc', title: msg('studio-labs-opens-the-rack-as-a-script') }), about));
}

function stopAll() { stopLabs(); }

function mountStudioStage(container, appId, host) {
  if (!container) return;
  const id = appId || 'drone';
  if (runtime.activeApp !== id) {
    stopLabs(id);
  } else {
    clearRafAndTimers();
  }
  runtime.activeApp = id;
  if (root.S88Workshop.mount(id, container, host)) return;
  if (id === 'room' && root.S88StudioRunner && root.S88StudioRunner.mountRoom) {
    root.S88StudioRunner.mountRoom(container, (host && host.getActiveRoom) ? host.getActiveRoom() : {}, host);
  }
  else if (id === 'drone') root.S88DroneLab.mount(container, host); // (ui/drone-lab.js)
  else if (id === 'tape-table' || id === 'videotape') root.S88TapeTable.mount(container, Object.assign({}, host, { video: id === 'videotape', file: song => root.S88Takes.file(song) })); // (ui/tape-table.js)
  else if (['frogs', 'tide', 'purl', 'proof'].includes(id)) root.S88Unruly.mount(container, id, host); // (ui/unruly.js)
  else if (id === 'stoats') root.S88Stoats.mount(container, host);
  else if (id === 'handwriting') root.S88Handwriting.mount(container, host);
  else if (id === 'table') root.S88Table.mount(container, host);
  else if (id === 'fourth-hand') root.S88FourthHand.mount(container, host);
  else if (id === 'third-copy') root.S88ThirdCopy.mount(container, host);
  else if (id === 'advance-notice') root.S88AdvanceNotice.mount(container, host);
  else if (id === 'weather') root.S88Weather.mount(container, host);
  else if (id === 'controls') root.S88ControlsPanel.mount(container);
  else if (id === 'stellate-85') root.S88Stellate85.mount(container, host); // (ui/stellate-85.js)
  else if (id === 'synthbook') root.S88Synthbook.mount(container, host); // (ui/synthbook.js)
  else if (id === 'motion') root.S88YardRoom.mount(container, host); // (ui/yard.js)
  else if (id === 'life') root.S88LifeLab.mount(container, host); // (ui/life-lab.js)
  else if (id === 'subway') mountSubway(container, host);
  else if (id === 'bandstand') mountBandstand(container, host);
  else if (id === 'racks') mountRacks(container, host);
}

root.S88StudioLabs = {
  APPS,
  SUBWAY_STATIONS,
  RACKS_CATALOG,
  LOSS_PRESETS,
  stopAll,
  mountStudioStage,
  runtime,
};
})(typeof window !== 'undefined' ? window : globalThis);

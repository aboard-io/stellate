// The small pictures of the video: a scene, one thing of a scene, the change into a scene, and everything a picker offers.
// Each is drawn by the video engine itself (ui/video-engine.js: still, change), once, while the machine has nothing else
// to do, and kept by what it shows: the same scene is never drawn twice, a changed one is drawn again, and the old
// picture stays until the new one is there. While a song plays at most one is drawn a quarter of a second.
//   S88VideoPictures.img(spec, cls)     an <img> that is, or will be, that picture
//   S88VideoPictures.live(spec, cls)    the same as a moving <canvas>'s HTML (still where motion is unwanted)
//   spec: {k:'scene', i} {k:'thing', i, id} {k:'change', i} {k:'mode', id, i} {k:'new', id}
(function (root) {
'use strict';
const K = root.S88Kit, doc = root.document, h = K.h, W = 160, H = 90, KEEP = 400;
const VE = () => root.S88VideoEngine;
let scenes = () => [], playing = () => false;
const stats = { drawn: 0, ms: 0, worst: 0 };

const canvas = (w, hh) => { const c = doc.createElement('canvas'); c.width = w; c.height = hh; return c; };
const cap = s => { s = String(s || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
function hash(s) { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }

// ---- what can be put in a scene: [kind, what of it], its name, its shelf, its icon
const GENS = { GLOBE: ['Globe', 'vidGlobe'], PLASMA: ['Plasma', 'vidWaves'], TUNNEL: ['Tunnel', 'vidSpiral'], STARS: ['Stars', 'vidSnow'], GRID: ['Road grid', 'vidRoad'], CYCLE: ['Colour cycle', 'vidLava'], CUBE: ['Cubes', 'cube16'],
  SWOOP: ['Swoop', 'video:swoop'], FLARE: ['Flare', 'vidFlower'], LASER: ['Lasers', 'vidStadium'], BARS: ['Test bars', 'vidTest'], NOISE: ['Noise', 'video:noise'] };
const KINDS = { VSE: ['Moving pattern', 'vidWaves'], CLIP: ['Clip', 'video:clip'], PHOTO: ['Photo', 'vidCapture'], MOVING: ['Moving picture', 'vidWaves'], SCENE: ['A scene', 'pVid'], SOLID3D: ['Solid', 'filmSolid'], TEXT: ['Words', 'shText'], LYRICS: ['Lyrics', 'singer'],
  BOX: ['Box', 'shSolidBox'], CIRCLE: ['Circle', 'shSolidOval'], RING: ['Ring', 'shOval'], STAR: ['Star', 'star'], POLY: ['Hexagon', 'video:poly'], LINE: ['Beam', 'shLine'], CUBE3D: ['Cube', 'cube16'], TORUS3D: ['Doughnut', 'video:torus'],
  SPHERE3D: ['Sphere', 'video:sphere'], PYRAMID3D: ['Pyramid', 'video:pyramid'], WAVE: ['The sound as a line', 'shCurve'], BARSEQ: ['The sound as bars', 'eqBands'] };
const LOOKS = { CHROME: 'Chrome', NEON: 'Neon', SOLID: 'Plain', SHADOW: 'Shadow', OUTLINE: 'Outline' };
const iconOf = o => (o.kind === 'VSE' && GENS[o.gen] ? GENS[o.gen][1] : (KINDS[o.kind] || KINDS.BOX)[1]);
const kindOf = o => (KINDS[o.kind] || KINDS.BOX)[0];
/** the catalogue's id of a thing that is in a scene */
const idOf = o => o.kind + ':' + ({ VSE: o.gen, CLIP: o.clip, PHOTO: o.photo, SOLID3D: o.solid, TEXT: o.look, MOVING: o.pic, SCENE: o.scene }[o.kind] || '');
const MOVING = () => root.S88MovingPictures?.PICTURES || [];
/** a new thing of the catalogue's id; over: more of its fields */
function make(id, over) {
  const at = id.indexOf(':'), kind = id.slice(0, at), of = id.slice(at + 1);
  const o = { VSE: { gen: of, name: (GENS[of] || [cap(of)])[0] }, CLIP: { clip: of, ...(/^camera:/.test(of) ? { name: root.S88RoomFilm.film(of).card.name } : {}) }, PHOTO: { photo: of, name: cap(of.replace(/\.[^.]+$/, '').replace(/-/g, ' ')) }, SOLID3D: { solid: of, name: cap(of.split('/').pop()) }, TEXT: { look: of, name: 'Words' }, MOVING: { pic: of, name: (MOVING().find(p => p.id === of) || { name: cap(of) }).name } }[kind] || { name: (KINDS[kind] || KINDS.BOX)[0] };
  const made = VE().makeObject(kind, null, { ...o, ...over });
  if (kind === 'CLIP') made.name = cap(made.name);
  return made;
}
/** what somebody would call a picture (ui/os/app/film-stock.js) */
const told = key => root.S88App.filmStock.of(key)?.words || [];
let photos = null, catalogue = null;
/** the cameras on this song's Table come and go with it, so they are asked for each time */
const cameras = () => (root.S88RoomFilm?.list() || []).map(c => { const o = make('CLIP:' + c.ref); return { id: 'CLIP:' + c.ref, label: c.name, group: 'Clips', art: iconOf(o), sub: '', words: ['camera', 'film', 'table'], first: null, line: WHAT.CLIP }; });
async function things() {
  const current = list => {
    const table = root.S88?.song?.tracks.find(t => t.host?.id === 'tabletop');
    const synths = table?.host.state.things.filter(q => q.kind === 'videosynth' || q.kind === 'scope') || [];
    return synths.map(({slot,kind}) => kind === 'scope' ? {
      id: 'CLIP:scope:' + slot, label: 'scope:' + slot, group: 'Clips', art: KINDS.CLIP[1],
      words: ['oscilloscope','scope'], sub: '', line: WHAT.CLIP
    } : ({
      id: 'CLIP:synth:' + slot, label: 'synth:' + slot, group: 'Clips', art: KINDS.CLIP[1],
      words: ['video','synth'], sub: '', line: WHAT.CLIP
    })).concat(list, cameras());
  };
  if (catalogue) return current(catalogue);
  photos = photos || fetch('photos/index.json').then(r => (r.ok ? r.json() : [])).catch(() => []);
  const list = [], add = (id, label, group, words, first) => { const o = make(id); list.push({ id, label, group, art: iconOf(o), sub: '', words, first, line: WHAT[o.kind] || '' }); };
  let n = 0;
  for (const [g, [name]] of Object.entries(GENS)) add('VSE:' + g, name, 'Moving patterns', ['background', ...told('g.' + g)], g === 'GLOBE' || g === 'TUNNEL' ? n++ : null);
  for (const p of MOVING()) add('MOVING:' + p.id, p.name, 'Moving pictures', ['background', 'moving']);
  for (const c of VE().BUILTIN_CLIPS) add('CLIP:' + c.id, cap(c.name), 'Clips', ['film', 'video', ...told('c.' + c.id)], c.id === 'cat' ? n++ : null);
  for (const p of await photos) add('PHOTO:' + p.file, cap(p.name), 'Photos', [p.cat, p.title, ...told('p.' + p.id)], p.id === 'city-at-night' ? n++ : null);
  for (const [l, name] of Object.entries(LOOKS)) add('TEXT:' + l, name, 'Words', ['title', 'text'], l === 'NEON' ? n++ : null);
  add('LYRICS:', 'Lyrics', 'Words', ['sing', 'karaoke'], n++);
  for (const k of ['BOX', 'CIRCLE', 'RING', 'STAR', 'POLY', 'LINE', 'CUBE3D', 'TORUS3D', 'SPHERE3D', 'PYRAMID3D']) add(k + ':', KINDS[k][0], 'Shapes', [k], k === 'RING' ? n++ : null);
  for (const k of ['WAVE', 'BARSEQ']) add(k + ':', KINDS[k][0], 'The sound', ['scope', 'spectrum', 'music'], n++);
  const L = root.S88SolidLib;
  for (const s of (L ? L.items() : [])) add('SOLID3D:' + s.id, cap(s.name), 'Solids: ' + s.folder.toLowerCase(), [s.tags || '', '3d'], s.id === 'CREATURES/DUCK' ? n++ : null);
  return current(catalogue = list);
}
const WHAT = { VSE: 'Fills the picture and moves by itself.', MOVING: 'Fills the picture and moves by itself.', CLIP: 'A short film, round and round.', PHOTO: 'Fills the picture.', SOLID3D: 'A solid thing that turns.', TEXT: 'Your own words.', LYRICS: 'The words the song sings, as it sings them.',
  WAVE: 'Draws the sound as it plays.', BARSEQ: 'Low notes at the left, high at the right.' };

// ---- the changes between scenes
const CHANGES = { JPEG: ['Bit rot', 'File damage'], 'JPEG TABLES': ['Burnt edges', 'File damage'],
  'JPEG FLOOD': ['Colour run', 'File damage'], 'JPEG TEAR': ['Scan tear', 'File damage'], MOSH: ['Datamosh', 'File damage'],
  'ROW TEAR':['Row tear','Glitch'], 'BLOCK HOLD':['Block hold','Glitch'], 'SIGNAL SMEAR':['Signal smear','Glitch'], CUT: ['Cut', 'At once'], CROSSFADE: ['Crossfade', 'Fades'], 'DIP BLACK': ['Through black', 'Fades'], 'DIP WHITE': ['Through white', 'Fades'], 'WIPE L': ['Wipe left', 'Wipes'], 'WIPE R': ['Wipe right', 'Wipes'], 'WIPE U': ['Wipe up', 'Wipes'],
  'WIPE D': ['Wipe down', 'Wipes'], 'WIPE DIAG': ['Wipe on a slant', 'Wipes'], 'BARN DOOR': ['Barn doors', 'Wipes'], 'IRIS IN': ['Iris opens', 'Shapes'], 'IRIS OUT': ['Iris closes', 'Shapes'], DIAMOND: ['Diamond', 'Shapes'], CLOCK: ['Clock hand', 'Shapes'], STAR: ['Star', 'Shapes'],
  SPIRAL: ['Spiral', 'Shapes'], 'BLINDS H': ['Blinds across', 'Patterns'], 'BLINDS V': ['Blinds down', 'Patterns'], CHECKER: ['Checkers', 'Patterns'], 'SLIDE L': ['Slide', 'Movement'], ZOOM: ['Zoom', 'Movement'] };
/** a change of the glitch library, which has a card of its own */
const specOf = mode => (VE().TRANS_MODES.find(m => m.id === mode) || {}).spec;
const changeName = mode => (CHANGES[mode] || [(specOf(mode) || {}).name || cap(mode)])[0];
const changes = () => VE().TRANS_MODES.map(m => ({ id: m.id, label: changeName(m.id), group: (CHANGES[m.id] || [0, m.spec ? 'Glitch: ' + m.spec.category : 'Others'])[1], art: 'wipe:' + m.id }));

// ---- a spec is a key (what is in the picture) and a way to draw it
const seen = o => { const { id, name, ...rest } = o; return rest; };
// A desk reads the immutable score too (notes, automation, media and patch).
let lastSong, songKey = 0;
function deskKey(sc) {
  if (!sc.objects?.some(o => o.kind === 'SCENE' || /^(?:scope|synth):/.test(o.clip) || o.fx?.some(f => /^(?:scope|synth):/.test(f.with?.clip)))) return 0;
  if (root.S88.song !== lastSong) { lastSong = root.S88.song; songKey++; }
  return songKey;
}
const sceneKey = sc => JSON.stringify([deskKey(sc), VE().W, sc.bg, (sc.layers || []).map(l => [l.mute, l.solo, l.blend, l.opacity]), (sc.objects || []).map(seen)]);
const alone = (o, bg) => ({ bg: bg || '#16181d', bars: 4, layers: null, objects: [{ ...o, visible: true, at: 0, len: 0, layer: 0, blend: 'NORMAL', fadeIn: 0, fadeOut: 0, wipeIn: 'NONE' }] });
// words, bars and stars are small in a scene: in a picture of their own they are large and in the middle of it
function shown(o, fresh) {
  const at = (over) => ({ start: { ...o.start, ...over }, end: { ...o.end, ...over } });
  if (o.kind === 'LYRICS') return { ...o, kind: 'TEXT', text: 'La la la', ...at({ y: 50, scale: 200, opacity: 100 }) };
  if (o.kind === 'TEXT') { const text = fresh ? 'Words' : o.text; return { ...o, text, ...at({ x: 50, y: 50, rot: 0, opacity: 100, scale: Math.max(60, Math.min(260, 1900 / Math.max(5, String(text).length))) }) }; }
  if (o.kind === 'BARSEQ') return { ...o, ...at({ y: 50, scale: 150, opacity: 100 }) };
  if (fresh) return o.kind === 'VSE' && o.gen === 'STARS' ? { ...o, ...at({ scale: 300, opacity: 100 }) } : o;
  // (one that is in a scene is shown as itself: a film whole, however small it is there or dim it begins)
  if (/^(VSE|CLIP|PHOTO|MOVING|SCENE)$/.test(o.kind)) return { ...o, keys: null, ...at({ x: 50, y: 50, w: 100, h: 100, rot: 0, opacity: 100, scale: o.gen === 'STARS' ? 300 : 100 }) };
  if (o.kind === 'WAVE') return { ...o, ...at({ x: 50, y: 50, w: 100, h: 70, scale: 100, opacity: 100 }) };
  if (o.kind === 'BOX') return { ...o, keys: null, ...at({ x: 50, y: 50, w: 64, h: 64, rot: 0, scale: 100, opacity: 100 }) };
  if (o.kind === 'RING' || o.kind === 'CIRCLE') return { ...o, keys: null, ...at({ x: 50, y: 50, w: 84, h: 84, scale: 100, opacity: 100 }) };
  return o;
}
const DEFAULT = { beats: 2, soft: 24, border: 2, bcol: '#ffffff', angle: 35, rev: false };
/** @returns {{ key: string, draw: (c: HTMLCanvasElement, t?: number, sec?: number) => boolean } | null} */
function resolve(spec) {
  const list = scenes(), sc = list[spec.i || 0];
  if (spec.k === 'scene') return sc ? { key: 's' + hash(sceneKey(sc)), draw: (c, t = .45, sec = 2.2) => VE().still(c, sc, t, sec) } : null;
  if (spec.k === 'thing' || spec.k === 'new') {
    const o = spec.k === 'new' ? make(spec.id) : sc && sc.objects.find(x => x.id === spec.id); if (!o) return null;
    const one = alone(o, spec.k === 'thing' && (o.kind === 'BOX' ? '#8b9499' : sc.bg));
    one.objects[0] = shown(one.objects[0], spec.k === 'new');
    return { key: 't' + hash(sceneKey(one)), draw: (c, t = .4, sec = 2.2) => VE().still(c, one, t, sec) };
  }
  if (spec.k === 'change' || spec.k === 'mode') {
    if (!sc) return null;
    const was = list[(spec.i || 0) - 1] || list[list.length - 1], trans = spec.k === 'mode' ? { ...DEFAULT, ...(sc.trans || {}), rev: false, mode: spec.id } : sc.trans || { ...DEFAULT, mode: 'CUT' };
    return { key: 'c' + hash(sceneKey(was) + sceneKey(sc) + JSON.stringify({ ...trans, beats: 0 })), draw: (c, t = .5) => {
      const a = frame(was, .92), b = frame(sc, .12); if (!a || !b) return false;
      VE().change(c, a, b, trans, t !== .5 ? t : trans.mode === 'CUT' ? 1 : /^DIP/.test(trans.mode) ? .32 : t); return true; } };
  }
  return null;
}
/** a scene at one moment, whole: the two ends of a change are used for all 21 of them */
const frames = new Map();
function frame(sc, at) {
  const key = at + hash(sceneKey(sc)); let c = frames.get(key);
  if (c) return c;
  VE().setShape(root.S88Video.project().shape); c = canvas(VE().W, VE().H); if (!VE().still(c, sc, at, 2.2)) return null;
  frames.set(key, c); if (frames.size > 6) frames.delete(frames.keys().next().value);
  return c;
}

// ---- drawing them, one at a time
/** @type {Map<string, string>} */ const kept = new Map();
/** @type {Map<string, any>} */ const queue = new Map(), waiting = new Map();
let big = null, small = null, busy = false;
const idle = root.requestIdleCallback ? f => root.requestIdleCallback(f, { timeout: 1500 }) : f => setTimeout(f, 30);
function next() { if (!busy && queue.size) { busy = true; if (playing()) setTimeout(() => idle(work), 250); else idle(work); } }
function work(deadline) {
  busy = false;
  const t0 = performance.now(), room = playing() ? 1 : 12;
  do {
    const one = queue.entries().next().value; if (!one) break;
    const [key, spec] = one; queue.delete(key);
    const img = wanted(key); if (!img.length) continue; // (it is not on the page any more)
    const from = performance.now(), url = make1(spec, key), ms = performance.now() - from;
    if (url == null) { waiting.set(key, spec); continue; }
    stats.drawn++; stats.ms += ms; stats.worst = Math.max(stats.worst, ms);
    for (const e of img) e.src = url;
  } while (performance.now() - t0 < room && !(playing() && deadline && deadline.timeRemaining && deadline.timeRemaining() < 6));
  next();
}
/** a picture inside another, whole: an upright one has black at its sides */
function fit(g, img, w, hh) { const k = Math.min(w / img.width, hh / img.height), a = img.width * k, b = img.height * k; g.fillStyle = '#000'; g.fillRect(0, 0, w, hh); g.drawImage(img, (w - a) / 2, (hh - b) / 2, a, b); }
const wanted = key => [...doc.querySelectorAll('img[data-vt="' + key + '"]')];
function make1(spec, key) {
  const r = resolve(spec); if (!r) return null;
  if (!big || big.width !== VE().W) big = canvas(VE().W, VE().H); small = small || canvas(W, H);
  let ok = false; try { ok = r.draw(big); } catch (e) { root.S88Faults.error('the picture of ' + key, e); return null; }
  if (!ok) return null;
  const g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; fit(g, big, W, H);
  const url = small.toDataURL('image/webp', .82);
  kept.set(key, url); if (kept.size > KEEP) kept.delete(kept.keys().next().value);
  return url;
}
root.addEventListener('video-picture', () => { for (const [k, s] of waiting) queue.set(k, s); waiting.clear(); next(); });
setInterval(() => { if (waiting.size && doc.querySelector('img[data-vt]')) { for (const [k, s] of waiting) queue.set(k, s); waiting.clear(); next(); } }, 1200); // (the pattern generator, as it starts)

function set(el, spec) {
  const r = resolve(spec); if (!r) { el.removeAttribute('src'); el.dataset.vt = ''; return; }
  if (el.dataset.vt === r.key && el.hasAttribute('src')) return;
  el.dataset.vt = r.key;
  const have = kept.get(r.key);
  if (have) { kept.delete(r.key); kept.set(r.key, have); el.src = have; return; }
  waiting.delete(r.key); queue.set(r.key, spec); next();
}
const tag = spec => JSON.stringify(spec);
function img(spec, cls) { const el = h('img.vt' + (cls ? '.' + cls : ''), { alt: '', width: W, height: H, draggable: 'false', 'data-vt-of': tag(spec) }); set(el, spec); return el; }
/** every picture on the page looked at again: those whose scene has changed are drawn anew */
function refresh(within) { for (const el of (within || doc).querySelectorAll('img[data-vt-of]')) set(el, JSON.parse(el.dataset.vtOf)); }

const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
/** a picker's cell: HTML text, so its key is set once it is on the page */
let soon = false;
function html(spec) {
  const r = resolve(spec), have = r && kept.get(r.key);
  if (!have && !soon) { soon = true; setTimeout(() => { soon = false; refresh(); }, 0); }
  return '<img class="vt" alt="" width="' + W + '" height="' + H + '" data-vt-of="' + esc(tag(spec)) + '"' + (have ? ' data-vt="' + r.key + '" src="' + have + '"' : '') + '>';
}

// ---- moving: the one in hand
let raf = 0, last = 0;
function live(spec) { if (!raf) raf = requestAnimationFrame(run); return '<canvas class="vt vt-live" width="' + VE().W + '" height="' + VE().H + '" data-vt-live="' + esc(tag(spec)) + '"></canvas>'; }
function run(now) {
  const all = [...doc.querySelectorAll('canvas[data-vt-live]')].filter(c => c.offsetParent); raf = 0;
  if (!all.length) return;
  const still = K.reduced() || playing(); // (a song that plays has the machine to itself)
  if (now - last > 42) { last = now;
    for (const c of all) { const spec = JSON.parse(c.dataset.vtLive), r = resolve(spec); if (!r || (still && c.dataset.done === r.key)) continue;
      const change = spec.k === 'mode' || spec.k === 'change', p = (now / (change ? 2200 : 4000)) % 1; // (a change: hold, go, hold)
      const ok = still ? r.draw(c) : change ? r.draw(c, Math.max(0, Math.min(1, (p - .2) / .55))) : r.draw(c, .3 + .5 * (1 - Math.abs(2 * p - 1)), now / 1000);
      if (ok && still) c.dataset.done = r.key; } }
  raf = requestAnimationFrame(run);
}

if (K.picker) {
  K.picker.source('video-things', { items: things, firstName: 'One of each', picture: i => html({ k: 'new', id: i.id }), big: i => live({ k: 'new', id: i.id }) });
  K.picker.source('video-changes', { items: changes, picture: i => html({ k: 'mode', id: i.id, i: at() }), big: i => live({ k: 'mode', id: i.id, i: at() }) });
}
let at = () => 0; // (the scene a change is chosen for)

root.S88VideoPictures = { img, html, live, refresh, things, changes, changeName, make, idOf, iconOf, kindOf, KINDS, GENS, LOOKS, stats, host: o => { scenes = o.scenes; playing = o.playing; at = o.at; }, kept };
})(typeof window !== 'undefined' ? window : globalThis);

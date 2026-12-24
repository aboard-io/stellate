// THE DRAWER, MORE OF IT: the video (docs/DAW.md). ui/daw-rows.js has the picture, the scene and what is in it; this adds the film's
// order and how each scene comes in, where a thing is at the start and at the end of its scene (moved by hand on the picture), what
// is in front of what, and pictures to choose from by looking (the library's loops among them). The film as a file is made in the
// Export room, which Order's button opens.
// Every change is a film.* or section.* command. Plugged in with S88Daw.plug('video', ...). Defines window.S88DawVideo:
//   photo(g, dataUrl, name, turn)   a picture made elsewhere, put in the scene that is chosen
//   run(id, args), ref(i, id), now()   a command on the film, a thing as the command finds it, and what is chosen (ui/room-video.js)
//   loop(g, item)                   a picture script of the library, drawn once round and put in as a clip
(function () {
'use strict';
const { h, icon, choice } = window.S88Plain, Plain = window.S88Plain, M = window.S88, C = window.S88C, Doc = window.S88Doc, A = window.S88App;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), copy = v => JSON.parse(JSON.stringify(v)), S = () => M.song, VE = () => window.S88VideoEngine, VP = () => window.S88VideoPictures, VA = o => window.S88Video.act(o);
const K = { end: 'start', find: '', shelf: 'Loops', swap: false }; // what is chosen here: which end of the scene, the shelf of pictures
/** the film as it is shown, or null while the video is loading */
const project = () => { try { return window.S88Video && VP() ? window.S88Video.project() : null; } catch { return null; } };
/** what is chosen: { p, i, sc, o } */
const now = () => { const p = project(); if (!p) return null; const at = window.S88Video.at(), i = clamp(at[1] - 1, 0, p.scenes.length - 1), sc = p.scenes[i]; return { p, i, sc, o: at[2] === 'thing' ? sc.objects[at[3] - 1] || null : null }; };
const linked = () => !!(S().film && S().film.linked && S().sections.length), barsOf = sc => Math.max(1, sc.bars || 4);

// ======================================================================= a change, said as a command
let before = null;
/** a film.* command on the scene chosen. One that is shown and not the song's yet is what the command begins from */
function run(id, args, merge, label) {
  const a = { ...args }, s = S(), sec = linked() && s.sections[a.i];
  if (!s.film) before = JSON.stringify(project()); if (!s.film || (sec && !sec.picture && !(s.scenes.find(x => x.id === sec.scene) || {}).picture)) a.from = copy(project());
  // Older film.change commands accept the wipe but reject its own controls.
  // Save the same entrance through the general edit command on those hosts.
  if (id === 'film.change' && a.set.set && !C.when(id, a)) {
    const trans = { ...project().scenes[a.i].trans, ...a.set };
    let path, value;
    if (sec) {
      path = ['sections', a.i, 'entrance'];
      value = trans;
    } else {
      path = ['film'];
      value = copy(s.film || a.from);
      value.scenes[a.i].trans = trans;
    }
    const ops = [window.S88Ops.set(path, value)];
    const ok = C.exec('song.edit', { ops, label: 'WIPE' }, { merge }) !== false;
    if (ok) VP().refresh();
    return ok;
  }
  const ok = C.exec(id, a, { ...(merge ? { merge } : {}), ...(label ? { label } : {}) }) !== false; if (ok) VP().refresh(); return ok;
}
// (the first change undone leaves the song with no film again: what was shown before it is put back)
Doc.listeners.push(why => { if (why === 'undo' && !S().film && before) { const p = project(); if (p) { Object.assign(p, JSON.parse(before)); VP().refresh(); } } if (why === 'load') before = null; });
/** a thing as the command finds it: its name in the song, or its place when the song has not named it */
const ref = (i, id) => { const shot = S().film && A.film.shotAt(S(), i); return shot && !(shot.objects || []).some(x => x.id === id) ? project().scenes[i].objects.findIndex(x => x.id === id) : id; };
const setThing = (set, merge, label) => { const n = now(); return n.o && run('film.thingSet', { i: n.i, id: ref(n.i, n.o.id), set }, merge, label); };

// ======================================================================= small controls
const knob = (g, id, label, v, o, set) => window.S88Controls.control({ id: 'vid.' + id, label, value: v, done: g.paint, ...o, set });
const list = (g, label, items, v, pick) => h('label', null, label, h('select', { class: 'pl-pick', 'data-k': 'vid.' + label, onchange: e => { pick(items[e.target.selectedIndex][0]); g.paint(); } }, items.map(([k, t]) => h('option', { selected: k === v }, t))));
const lamp = (label, on, press, o = {}) => h('button', { type: 'button', class: 'lamp big', 'data-k': 'vid.' + (o.k || label), 'aria-pressed': String(!!on), 'aria-label': o.say && label + '. ' + o.say, style: { '--l': o.l || '#ffd023', ...o.style }, onclick: press }, label);
const button = (label, press, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'vid.' + (o.k || label), 'aria-label': o.say && (o.bare ? o.say : label + '. ' + o.say), title: o.say, disabled: o.off, style: o.style, onclick: press }, o.icon && icon(o.icon, 15), o.bare ? null : label);
const text = (g, label, v, done) => h('label', { class: 'fld' }, h('b', null, label), h('input', { class: 'pl-in', value: v, maxlength: 60, 'data-k': 'vid.' + label, onchange: e => { done(e.target.value); g.paint(); } }));
/** colours to pick, and any other */
const colours = (g, label, all, v, pick) => () => h('div', { role: 'group', 'aria-label': label, style: { display: 'grid', 'grid-template-columns': 'repeat(auto-fill, 34px)', gap: '8px', 'align-content': 'center', 'justify-content': 'center', height: '100%' } },
  all.map(c => h('button', { type: 'button', 'aria-label': 'Colour ' + c, 'aria-pressed': String(c === v), 'data-k': 'vid.' + label + c, style: { width: '34px', height: '34px', 'border-radius': '9px', background: c, 'box-shadow': c === v ? '0 0 0 3px #fff, 0 0 0 5px #1c1e21' : '0 1px 3px rgba(24,30,34,.4)' }, onclick: () => { pick(c); g.paint(); } })),
  h('input', { type: 'color', 'aria-label': 'Another colour', title: 'Another colour', value: /^#[0-9a-f]{6}$/i.test(v || '') ? v : '#ffffff', style: { width: '34px', height: '34px', padding: 0, border: 0, 'border-radius': '9px', background: 'none' }, onchange: e => { pick(e.target.value); g.paint(); } }));

// ======================================================================= the scenes, in their order
const SHAPED = m => !['CUT', 'CROSSFADE', 'DIP BLACK', 'DIP WHITE', 'SLIDE L', 'ZOOM'].includes(m), CHOSEN = '0 0 0 3px #1c1e21';
let shown = -1; // (the scene the list was last moved to show)
function scenes(g) {
  const { p, i, sc } = now(), t = { beats: 2, soft: 24, border: 2, bcol: '#ffffff', angle: 35, rev: false, ...(sc.trans || {}) }, change = (f, label) => (v, id) => run('film.change', { i, set: { [f]: v } }, id && 'vid' + f + id, label), last = p.scenes.length - 1;
  const strip = () => { const box = h('div', { 'data-scroll': 'vid.strip', role: 'group', 'aria-label': 'Scenes, first to last', style: { display: 'grid', 'grid-template-columns': 'repeat(auto-fill, minmax(100px, 1fr))', 'grid-auto-rows': '88px', gap: '10px', overflow: 'auto', height: '100%', 'align-content': 'start', padding: '5px', 'box-sizing': 'border-box' } }, p.scenes.map((x, k) => h('button', { type: 'button', 'data-k': 'vid.sc' + k, 'aria-pressed': String(k === i), 'aria-label': 'Scene ' + (k + 1) + ', ' + g.nice(x.name) + ', ' + barsOf(x) + ' bars', style: { 'min-width': 0, padding: 0, 'border-radius': '9px', overflow: 'hidden', background: '#eef0f0', 'box-shadow': k === i ? CHOSEN : '0 1px 3px rgba(24,30,34,.3)', 'text-align': 'left' }, onclick: () => VA({ do: 'video_pick', scene: k }) }, Object.assign(VP().img({ k: 'scene', i: k }), { style: 'display:block;width:100%;height:62px;object-fit:cover' }), h('span', { style: { display: 'block', padding: '4px 8px 5px', 'font-size': '12px', 'font-weight': 600, 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis' } }, k + 1 + ' ' + g.nice(x.name)))));
    requestAnimationFrame(() => { if (shown === i || !box.children[i]) return; shown = i; const e = box.children[i].getBoundingClientRect(), b = box.getBoundingClientRect(); if (e.top < b.top || e.bottom > b.bottom) box.scrollTop += e.top - b.top - 8; }); return box; };
  return { id: 'vid.scenes', name: 'Order', actsW: 290, acts: [button('Edit', () => g.enter('room:video'), { say: 'Cut it, in a window of its own' }), button('Export', () => g.enter('room:export'), { say: 'Make a video file of it' }), button('Earlier', () => VA({ do: 'video_scene_move', scene: i, dir: -1 }), { bare: true, icon: 'back1', say: 'Move this scene earlier', off: i === 0 }), button('Later', () => VA({ do: 'video_scene_move', scene: i, dir: 1 }), { bare: true, icon: 'fwd', say: 'Move this scene later', off: i === last })], sections: [{ w: [3, 4, 6], body: strip }],
    more: () => [{ name: 'Behind it', w: [2, 2, 2], body: colours(g, 'Behind it', VE().BG_COLORS, sc.bg, c => run('film.set', { i, set: { bg: c } }, '', 'BACKGROUND')) }, { name: 'This scene', list: [text(g, 'Name', sc.name, v => v.trim() && run('film.set', { i, set: { name: v.trim() } }, '', 'RENAME SCENE'))] },
      t.mode === 'CUT' || !t.mode ? { name: 'How it comes in', w: [2, 2, 2], body: h('p', { class: 'none' }, 'A cut happens at once. Choose another way in by the picture.') }
        : { name: 'How it comes in', list: [knob(g, 'beats', 'Beats', t.beats, { min: 1, max: 8, def: 2, step: 1 }, change('beats', 'BEATS')), button('Show it', () => { window.S88Video.play(i); }), SHAPED(t.mode) && knob(g, 'soft', 'Soft edge', t.soft, { def: 24 }, change('soft', 'SOFT EDGE')), SHAPED(t.mode) && knob(g, 'border', 'Line', t.border, { max: 24, def: 2 }, change('border', 'LINE')), t.mode === 'WIPE DIAG' && knob(g, 'angle', 'Slant', t.angle, { max: 360, def: 35, format: v => Math.round(v) + '°' }, change('angle', 'SLANT')), SHAPED(t.mode) && lamp('Other way', t.rev, () => { change('rev', 'WAY')(!t.rev); g.paint(); })].map(e => (e && e.matches('.pl-b, .lamp') ? h('div', { class: 'wrap' }, e) : e)) },
      SHAPED(t.mode) && t.border > 0 && { name: 'Its line', w: [2, 2, 2], body: colours(g, 'Line', VE().SWATCH_COLORS, t.bcol, c => { change('bcol', 'LINE COLOUR')(c); }) }].filter(Boolean) };
}

// ======================================================================= where a thing is, by hand on the picture
const W0 = 384, H0 = 216, fills = o => o.kind === 'VSE';
/** what is in hand on the picture: move it, its corner sizes it, the dot over it turns it. The other end is drawn faint, a line between */
function stage(g, w, ht) {
  const s = Math.min(w / W0, (ht - 2) / H0), cw = Math.round(W0 * s), ch = Math.round(H0 * s), cv = h('canvas', { tabindex: 0, 'data-k': 'vid.pad', role: 'application', 'aria-label': 'Where it is in the picture, ' + (K.end === 'start' ? 'at the start' : 'at the end') + '. Arrows move it, plus and minus size it, square brackets turn it', style: { 'border-radius': '10px', 'touch-action': 'none', cursor: 'move', display: 'block', margin: 'auto', background: '#111' } });
  const big = h('canvas', { width: W0, height: H0 }), box = e => { const o = now().o, a = o && o[e]; return a && { x: a.x / 100 * W0, y: a.y / 100 * H0, w: Math.max(16, a.w / 100 * W0 * a.scale / 100), h: Math.max(14, a.h / 100 * H0 * a.scale / 100), r: a.rot * Math.PI / 180, a }; };
  const local = (b, x, y) => { const dx = x - b.x, dy = y - b.y; return [dx * Math.cos(-b.r) - dy * Math.sin(-b.r), dx * Math.sin(-b.r) + dy * Math.cos(-b.r)]; };
  function draw() {
    const n = now(); if (!n) return; const c = g.sized(cv, cw, ch), ok = VE().still(big, n.sc, K.end === 'start' ? 0 : 0.999, 2.2); c.imageSmoothingQuality = 'high'; c.drawImage(big, 0, 0, cw, ch); if (!ok) setTimeout(() => { if (cv.isConnected) draw(); }, 400); // (a picture it needs is on its way)
    if (!n.o || fills(n.o)) return; const one = (b, on) => { c.save(); c.scale(s, s); c.translate(b.x, b.y); c.rotate(b.r); for (const [col, wd] of [['rgba(0,0,0,.6)', 3.4], [on ? '#fff' : 'rgba(255,255,255,.6)', 1.6]]) { c.strokeStyle = col; c.lineWidth = wd / s; if (!on) c.setLineDash([5 / s, 4 / s]); c.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h); } c.restore(); };
    const a = box('start'), z = box('end'), cur = K.end === 'start' ? a : z, other = cur === a ? z : a, apart = Math.hypot(a.x - z.x, a.y - z.y) > 3; if (apart || Math.abs(a.w - z.w) > 3) one(other, false);
    if (apart) { c.save(); c.scale(s, s); const t = Math.atan2(z.y - a.y, z.x - a.x); for (const [col, wd] of [['rgba(0,0,0,.6)', 4], ['#ffd023', 2]]) { c.strokeStyle = col; c.lineWidth = wd / s; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(z.x, z.y); c.moveTo(z.x - 9 * Math.cos(t - 0.5), z.y - 9 * Math.sin(t - 0.5)); c.lineTo(z.x, z.y); c.lineTo(z.x - 9 * Math.cos(t + 0.5), z.y - 9 * Math.sin(t + 0.5)); c.stroke(); } c.restore(); }
    one(cur, true); for (const [x, y] of marks(cur)) { c.beginPath(); c.arc(x * s, y * s, 6, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#1c1e21'; c.lineWidth = 2; c.stroke(); }
  }
  /** the dots of a box, kept where a hand can reach them: its corner, and over it */
  const out = (b, x, y) => [clamp(b.x + x * Math.cos(b.r) - y * Math.sin(b.r), 7 / s, W0 - 7 / s), clamp(b.y + x * Math.sin(b.r) + y * Math.cos(b.r), 7 / s, H0 - 7 / s)], marks = b => [out(b, b.w / 2, b.h / 2), out(b, 0, -b.h / 2)];
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W0, (e.clientY - r.top) / r.height * H0]; }, put = (v, id) => { if (setThing({ [K.end]: v }, id, 'WHERE IT IS')) draw(); };
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; e.preventDefault(); e.stopPropagation(); cv.focus({ preventScroll: true }); const [x, y] = at(e), n = now(), near = (e.pointerType === 'touch' ? 22 : 12) / s, b = n.o && !fills(n.o) && box(K.end); let kind = '';
    if (b) { const [c, t] = marks(b), [lx, ly] = local(b, x, y); kind = Math.hypot(c[0] - x, c[1] - y) < near ? 'size' : Math.hypot(t[0] - x, t[1] - y) < near ? 'turn' : Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2 ? 'move' : ''; }
    if (!kind) { const hit = VE().hitTestObject(n.p, n.i, K.end === 'start' ? 0 : 0.999, x, y); if (hit) VA({ do: 'video_pick', scene: n.i, id: hit.obj.id }); return; }
    const a = b.a, id = 'vid.pad' + Date.now(), d0 = Math.max(6, Math.hypot(x - b.x, y - b.y)), t0 = Math.atan2(y - b.y, x - b.x); Plain.dragging = true; cv.setPointerCapture(e.pointerId);
    const go = q => { const [u, v] = at(q); if (kind === 'move') put({ x: Math.round(clamp(a.x + (u - x) / W0 * 100, 0, 100) * 10) / 10, y: Math.round(clamp(a.y + (v - y) / H0 * 100, 0, 100) * 10) / 10 }, id); else if (kind === 'size') put({ scale: Math.round(clamp(a.scale * Math.hypot(u - b.x, v - b.y) / d0, 10, 300)) }, id); else { let r = a.rot + (Math.atan2(v - b.y, u - b.x) - t0) * 180 / Math.PI; r = ((r + 540) % 360) - 180; if (Math.abs(r) < 3) r = 0; put({ rot: Math.round(r) }, id); } };
    const up = () => { cv.removeEventListener('pointermove', go); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); Plain.dragging = false; g.paint(); }; cv.addEventListener('pointermove', go); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  });
  cv.addEventListener('keydown', e => { const n = now(), a = n.o && !fills(n.o) && n.o[K.end], d = e.shiftKey ? 10 : 1; if (!a || e.metaKey || e.ctrlKey || e.altKey) return; const v = { ArrowLeft: { x: a.x - d }, ArrowRight: { x: a.x + d }, ArrowUp: { y: a.y - d }, ArrowDown: { y: a.y + d }, '+': { scale: a.scale + 5 }, '=': { scale: a.scale + 5 }, '-': { scale: a.scale - 5 }, '[': { rot: a.rot - 5 }, ']': { rot: a.rot + 5 } }[e.key]; if (!v) return; e.preventDefault(); e.stopPropagation(); for (const k in v) v[k] = k === 'scale' ? clamp(v[k], 10, 300) : k === 'rot' ? clamp(v[k], -180, 180) : clamp(v[k], 0, 100); put(v, 'key:vid.pad'); });
  draw(); requestAnimationFrame(draw); return cv;
}
const NAMES = {
  style: { FILL: 'Filled', WIRE: 'Wire', NEON: 'Neon', OUTLINE: 'Outline', HIDDEN: 'Hidden lines', POSTER: 'Four tones', CHROME: 'Chrome' }, blend: { NORMAL: 'Covers it', ADD: 'Adds light', SCREEN: 'Adds light softly', MULTIPLY: 'Darkens', DIFFERENCE: 'Turns it over' },
  wipeIn: { NONE: 'At once', LEFT: 'From the left', RIGHT: 'From the right', UP: 'From below', DOWN: 'From above', IRIS: 'As an iris', BLINDS: 'As blinds' }, ease: { LINEAR: 'Steadily', 'EASE IN': 'Slow, then fast', 'EASE OUT': 'Fast, then slow', SMOOTH: 'Smoothly', BOUNCE: 'Bounces', STEP: 'Jumps halfway' },
  clipLook: { RAW: 'As filmed', TINT: 'Tinted', VHS: 'Tape', KALEID: 'Kaleidoscope', DUOTONE: 'Two colours' }, lyricStyle: { KARAOKE: 'Karaoke', MTV: 'Title card', SUBTITLE: 'Subtitles', BIG: 'Big', CRAWL: 'Crawl' }, look: { SOLID: 'Plain' },
};
/** which end of the scene is in hand, as low as the heading it stands in */
function ends(g) { const e = choice('Which end of the scene', [['start', 'At the start'], ['end', 'At the end']], K.end, v => { K.end = v; g.paint(); }); e.style.padding = '2px'; for (const b of e.children) b.style.cssText = 'min-height:28px;padding:0 10px'; return e; }
function place(g) {
  const { sc, o } = now(); if (!o) return { id: 'vid.place', name: 'Where it is', sections: [{ w: [2, 3, 3], body: () => h('p', { class: 'none' }, sc.objects.length ? 'Choose something in this scene to move it, colour it and say how it comes in.' : 'There is nothing in this scene yet. Add a picture.') }] };
  const E = VE(), a = o[K.end], k = o.kind, words = k === 'TEXT' || k === 'LYRICS', solid = /3D$/.test(k), drawnAs = solid || ['BOX', 'CIRCLE', 'STAR', 'POLY'].includes(k), pose = (f, label) => (v, id) => setThing({ [K.end]: { [f]: v } }, 'vid' + f + id, label), own = (f, label) => (v, id) => setThing({ [f]: v }, 'vid' + f + id, label), beats = v => Math.round(v) + (Math.round(v) === 1 ? ' beat' : ' beats');
  const pick = (label, f, all) => list(g, label, all.map(v => [v, (NAMES[f] || {})[v] || g.nice(v)]), o[f], v => setThing({ [f]: v }, '', label.toUpperCase())), moves = ['x', 'y', 'scale', 'rot', 'opacity'].some(f => o.start[f] !== o.end[f]), coloured = !(k === 'VSE' || k === 'PHOTO' || (k === 'CLIP' && o.clipLook !== 'TINT' && o.clipLook !== 'DUOTONE')) || k === 'VSE';
  return { id: 'vid.place', name: 'Where it is', actsW: 210, acts: [ends(g)],
    sections: [{ w: [3, 4, 5], body: (w, ht) => stage(g, w, ht), list: [!fills(o) && knob(g, 'scale', 'Size', a.scale, { min: 10, max: 300, def: 100, format: v => Math.round(v) + '%' }, pose('scale', 'SIZE')), !fills(o) && knob(g, 'rot', 'Turn', a.rot, { min: -180, max: 180, def: 0, mid: true, format: v => Math.round(v) + '°' }, pose('rot', 'TURN')), knob(g, 'opacity', 'Strength', a.opacity, { def: 100, format: v => Math.round(v) + '%' }, pose('opacity', 'STRENGTH')), h('div', { class: 'wrap' }, button('Hold still', () => { setThing({ end: copy(o.start) }, '', 'HOLD STILL'); g.paint(); }, { off: !moves, say: 'The same at the end as at the start' }))] }],
    more: () => [{ name: 'Comes and goes', list: [pick('Comes in', 'wipeIn', E.WIPE_IN_MODES), pick('Moves', 'ease', E.EASE_MODES), knob(g, 'fadeIn', 'Fade in', o.fadeIn, { max: 16, def: 0, step: 1, format: beats }, own('fadeIn', 'FADE IN')), knob(g, 'fadeOut', 'Fade out', o.fadeOut, { max: 16, def: 0, step: 1, format: beats }, own('fadeOut', 'FADE OUT'))] },
      words && { name: 'Words', list: [text(g, k === 'TEXT' ? 'It says' : 'If nothing is sung', o.text || '', v => setThing({ text: v }, '', 'WORDS')), pick('Letters', 'font', E.FONT_MODES), pick('Look', 'look', E.LOOK_MODES), k === 'LYRICS' && pick('Set as', 'lyricStyle', E.LYRIC_STYLES)] },
      { name: 'Look', w: coloured ? [3, 3, 3] : null, body: coloured ? colours(g, 'Colour', E.SWATCH_COLORS, o.color, c => setThing({ color: c }, '', 'COLOUR')) : null, list: [drawnAs && pick('Drawn', 'style', solid ? E.STYLE_MODES : E.STYLE_MODES.slice(0, 4)), pick('Over the rest', 'blend', E.BLEND_MODES), k === 'CLIP' && pick('Look', 'clipLook', E.CLIP_LOOKS)] }].filter(Boolean) };
}

// ======================================================================= what is in front of what
const LAYER = ['Front', 'Second', 'Third', 'Back'];
function layers(g) {
  const { i, sc, o } = now(), at = o ? sc.objects.indexOf(o) : -1;
  return { id: 'vid.layers', name: 'Front to back', actsW: 190, acts: [button('Forward', () => { VA({ do: 'video_thing_order', id: o.id, dir: 1 }); }, { bare: true, icon: 'up', say: 'Bring it forward', off: !o }), button('Back', () => { VA({ do: 'video_thing_order', id: o.id, dir: -1 }); }, { bare: true, icon: 'down', say: 'Send it back', off: !o }), button('Copy', () => VA({ do: 'video_thing_copy', id: o.id }), { say: 'Another like it', off: !o })],
    sections: [{ w: [3, 4, 5], body: () => h('div', { style: { display: 'grid', 'grid-template-rows': 'repeat(4, 1fr)', gap: '6px', height: '100%' } }, LAYER.map((name, l) => { const mute = !!((sc.layers || [])[l] || {}).mute, mine = sc.objects.filter(x => x.layer === l).reverse();
      return h('div', { style: { display: 'flex', gap: '8px', 'align-items': 'center', background: '#eef0f0', 'border-radius': '9px', padding: '0 6px', 'min-width': 0 } }, lamp(name, !mute, () => VA({ do: 'video_layer', layer: l }), { k: 'layer' + l, say: 'Show this layer', style: { width: '74px', flex: 'none', 'min-height': '28px', padding: 0 } }),
        h('div', { 'data-scroll': 'vid.l' + l, style: { display: 'flex', gap: '6px', overflow: 'auto', flex: 1, 'min-width': 0, padding: '3px', opacity: mute ? 0.4 : 1 } }, mine.map(x => h('button', { type: 'button', 'data-k': 'vid.on' + x.id, 'aria-pressed': String(x === o), 'aria-label': g.nice(x.name), title: g.nice(x.name), style: { flex: 'none', width: '50px', height: '28px', padding: 0, 'border-radius': '5px', overflow: 'hidden', opacity: x.visible === false ? 0.35 : 1, 'box-shadow': x === o ? CHOSEN : 'none' }, onclick: () => VA({ do: 'video_pick', scene: i, id: x.id }) }, Object.assign(VP().img({ k: 'thing', i, id: x.id }), { style: 'width:50px;height:28px;object-fit:cover' }))))); })) }] };
}

// ======================================================================= pictures to choose from
let shelf = null;
/** everything that can go in a scene, by shelf. The library's picture scripts are Loops */
async function catalogue(g) {
  const all = (await VP().things()).map(t => ({ ...t, group: t.group.startsWith('Solids') ? 'Solids' : t.group })), lib = g.browse && g.browse.shelves.find(s => s.id === 'pictures');
  return (lib ? lib.families.flatMap(f => f.items.map(e => ({ id: e.id, label: e.name, group: 'Loops', words: [e.about || '', f.name], item: e }))) : []).concat(all);
}
function pictures(g) {
  const { o } = now(); if (!shelf) { shelf = []; catalogue(g).then(l => { shelf = l; g.paint(); }, () => { shelf = null; }); } if (!shelf.some(t => t.group === K.shelf) && shelf.length) K.shelf = shelf[0].group;
  const groups = [...new Set(shelf.map(t => t.group))], grid = h('div', { 'data-scroll': 'vid.pics', style: { flex: '1 1 0', 'min-height': 0, overflow: 'auto', display: 'grid', 'grid-template-columns': 'repeat(auto-fill, minmax(92px, 1fr))', gap: '8px', padding: '4px', 'grid-auto-rows': '78px', 'align-content': 'start' } });
  const use = async t => { if (t.item) return loop(g, t.item, K.swap && o); if (K.swap && o) { VA({ do: 'video_swap', id: t.id }); g.say(t.label + ' is there now'); } else { VA({ do: 'video_add', id: t.id }); g.say('Added ' + t.label.toLowerCase()); } g.paint(); };
  const fill = () => { const q = K.find.trim().toLowerCase(), l = shelf.filter(t => (q ? [t.label, t.group, ...(t.words || [])].join(' ').toLowerCase().includes(q) : t.group === K.shelf)).slice(0, 200); grid.replaceChildren(...(l.length ? l.map(t => h('button', { type: 'button', 'data-k': 'vid.pic' + t.id, 'aria-label': (K.swap && o ? 'Put in its place: ' : 'Add ') + t.label, title: t.label, style: { padding: 0, 'border-radius': '8px', overflow: 'hidden', background: '#eef0f0', 'box-shadow': '0 1px 3px rgba(24,30,34,.3)', 'min-width': 0 }, onclick: () => use(t) },
    t.item ? seen(t.item) : Object.assign(VP().img({ k: 'new', id: t.id }), { style: 'display:block;width:100%;height:52px;object-fit:cover' }), h('span', { style: { display: 'block', padding: '3px 6px 4px', 'font-size': '12px', 'font-weight': 600, 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis' } }, t.label))) : [h('p', { class: 'none' }, shelf.length ? 'Nothing is called that' : 'Loading')])); };
  fill(); const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { try { await photo(g, await shrink(f), f.name.replace(/\.[^.]*$/, ''), 0); } catch { g.say('That is not a picture this browser can read'); } } } });
  return { id: 'vid.pics', name: 'Pictures', actsW: 250, acts: [button('Your own', () => file.click(), { icon: 'plus' }), file, o && lamp('In its place', K.swap, () => { K.swap = !K.swap; g.paint(); }, { say: 'Put what you choose in place of ' + g.nice(o.name) })], sections: [{ w: [4, 5, 99], body: () => h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '8px', height: '100%' } },
    h('div', { style: { display: 'flex', gap: '8px' } }, h('select', { class: 'pl-pick', 'aria-label': 'Kind of picture', 'data-k': 'vid.shelf', onchange: e => { K.shelf = e.target.value; K.find = ''; g.paint(); } }, groups.map(n => h('option', { selected: n === K.shelf }, n))), h('input', { class: 'pl-in', type: 'search', placeholder: 'Find a picture', 'aria-label': 'Find a picture', 'data-k': 'vid.find', value: K.find, style: { height: '34px' }, oninput: e => { K.find = e.target.value; fill(); } })), grid) }] };
}
/** what a picture script shows, drawn once it is looked at: one moment of it, kept while the page is open */
const drawn = new Map(), waiting = []; let going = false, drawing = false; // (one drawing at a time: a loop being made comes first)
const watch = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { watch.unobserve(e.target); waiting.push(e.target); next(); } });
function seen(item) { const img = h('img', { alt: '', style: { display: 'block', width: '100%', height: '52px', 'object-fit': 'cover', background: '#24272b' } }); img.item = item; if (drawn.has(item.id)) { img.src = drawn.get(item.id) || BLANK; return img; } img.src = BLANK; watch.observe(img); return img; }
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
async function next() {
  if (going || drawing) return; going = true;
  try { for (let img; !drawing && (img = waiting.shift());) { if (!img.isConnected || drawn.has(img.item.id)) { if (drawn.get(img.item.id)) img.src = drawn.get(img.item.id); continue; } let url = ''; try { const c = await frame(await script(img.item), 20); url = c.toDataURL('image/jpeg', 0.8); } catch { /* (left dark) */ } drawn.set(img.item.id, url); if (url) img.src = url; } } finally { going = false; }
}
/** a picture script run, as the song that draws it, and one step of it on a canvas */
async function script(item) {
  await window.S88Rooms.need('kernel.js', 'song-runner.js'); if (!window.S88PicturePage) await window.S88Rooms.need('picture-page.js');
  const src = item.src || item, r = await fetch(src.path || 'spl/pictures/' + src.id + '.spl'); if (!r.ok) throw new Error('its script is not here'); const made = await window.S88Songs.cell(await r.text()); if (!made.ok) throw new Error(made.error); return window.S88PicturePage.dress(made.song, 'CUBE').song;
}
async function frame(song, k) { const f = await window.S88Songs.picture(song, k); if (!f) throw new Error('nothing was drawn'); const one = h('canvas', { width: f.w, height: f.h }); one.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.px), f.w, f.h), 0, 0); return one; }
/** a picture from a file, no larger than the film needs: it is kept in the song */
async function shrink(file) { const b = await createImageBitmap(file), z = Math.min(1, 1280 / Math.max(b.width, b.height)), c = h('canvas', { width: Math.max(1, Math.round(b.width * z)), height: Math.max(1, Math.round(b.height * z)) }); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c.toDataURL(/png|webp|gif|svg/.test(file.type) && c.width * c.height < 400000 ? 'image/png' : 'image/jpeg', 0.85); }

// ======================================================================= from elsewhere
/** the video there to be changed: asked for, and waited for */
async function there(g) { for (let n = 0; n < 200; n++) { if (project()) return true; if (n === 0) g.X.videoMods(); await new Promise(ok => setTimeout(ok, 100)); } return false; }
const count = () => { const n = now(); return n ? n.sc.objects.length : 0; };
async function photo(g, url, name, turn) {
  if (!url || !await there(g)) { g.say('The video did not load'); return false; } const n = count(); window.S88Video.addPhoto(url, name || 'Picture', turn || 0); const ok = count() > n;
  g.say(ok ? 'Added to the video, in scene ' + (now().i + 1) : 'The scene is full. Take something out first'); g.paint(); return ok;
}
/** a picture script drawn once round, four bars, and put in as a clip that goes round in time: a picture each sixteenth */
async function loop(g, item, over) {
  if (drawing) return false; if (!await there(g)) { g.say('The video did not load'); return false; } drawing = true;
  try {
    g.say('Drawing ' + item.name); const song = await script(item), sheet = h('canvas', { width: 1536, height: 864 }), c = sheet.getContext('2d'); c.imageSmoothingQuality = 'high';
    for (let k = 0; k < 64; k++) { const f = await frame(song, k), cut = Math.min(f.height, f.width * 9 / 16); c.drawImage(f, 0, (f.height - cut) / 2, f.width, cut, (k % 8) * 192, (k >> 3) * 108, 192, 108); if (k % 8 === 7) g.say('Drawing ' + item.name + ', ' + Math.round((k + 1) / 0.64) + '%'); }
    const clip = VE().makeObject('CLIP', 3, { name: String(item.name).slice(0, 28), tapePrint: sheet.toDataURL('image/jpeg', 0.82), clipLook: 'RAW', fit: 16 }), n = now(), ok = over ? run('film.thingSwap', { i: n.i, id: ref(n.i, over.id), thing: clip }) : run('film.put', { i: n.i, thing: clip });
    if (ok && !over) { const l = now().sc.objects; VA({ do: 'video_pick', scene: n.i, id: l[l.length - 1].id }); } g.say(ok ? item.name + ' is in scene ' + (n.i + 1) : 'The scene is full. Take something out first'); g.paint(); return ok;
  } catch (e) { g.say('That could not be drawn: ' + (e && e.message || e)); return false; } finally { drawing = false; next(); }
}

window.S88Daw.plug('video', g => (now() ? [scenes(g), place(g), layers(g), pictures(g)] : []));
window.S88DawVideo = { photo, loop, run, ref, now };
})();

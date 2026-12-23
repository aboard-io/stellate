// The video: its scenes on the timeline, and its own page (#/video, #/video/2, #/video/2/change, #/video/2/thing/3).
//   video-row    the scenes as blocks as long as their bars, each its picture, name and length; at the seam between two, a
//                picture of the change from one to the other
//   video-desk   the page: the scenes as a strip, the picture large, what is in the scene from front to back, and the
//                settings of what is chosen
// What can be done to a scene is here too (act), each one step of the song's own undo. The engine draws (video-engine.js),
// the small pictures are ui/kit/video-pictures.js, and spl-ui.js lends the song, the settings and the clock (host).
(function (root) {
'use strict';
const K = root.S88Kit, P = root.S88VideoPictures, doc = root.document, h = K.h, VE = () => root.S88VideoEngine;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), copy = v => JSON.parse(JSON.stringify(v));
/** @type {any} */ let H = null; // {ui, runtime, project, save, render, paint, playing, song, Doc, O, load}
let rev = 1, last = null;

const scenes = () => (H ? H.project().scenes : []);
const sel = () => clamp(Math.floor(H.ui.vid_sel_scene || 0), 0, Math.max(0, scenes().length - 1));
const scene = () => scenes()[sel()];
const thing = id => scene().objects.find(o => o.id === (id || H.ui.vid_sel_obj));
const barsOf = sc => Math.max(1, sc.bars || 4);

// Standalone films keep a free strip. Linked films use the ordinary music
// edits, including the distinction between repeating and copying a section.
const linked = () => !!H.song()?.film?.linked && !!H.song().sections.length;
let held = null, previous = null;
function changed() { rev++; H.render(); H.paint(); setTimeout(() => P.refresh(), 0); }
function write(label, ops, at) {
  if (!ops.length) return;
  if (!H.song().film) previous = held || JSON.stringify(H.project());
  if (at != null) { H.ui.vid_sel_scene = at; H.ui.vid_sel_obj = ''; H.ui.vid_part = ''; }
  H.Doc.dispatch(ops, { label });
  H.project(); H.save(); changed();
}
function link(p) {
  const s = H.song(), seen = new Set(), ops = [H.O.set(['film'], { linked: true, master: copy(p.master) })];
  s.sections.forEach((sec, i) => {
    const k = s.scenes.findIndex(x => x.id === sec.scene), shot = p.scenes[i % p.scenes.length];
    if (k < 0) return;
    if (!seen.has(k)) ops.push(H.O.set(['scenes', k, 'picture'], copy(shot)));
    seen.add(k);
    ops.push(H.O.set(['sections', i, 'entrance'], copy(shot.trans)));
    if (sec.picture) ops.push(H.O.set(['sections', i, 'picture'], null));
  });
  write('FOLLOW MUSIC SCENES', ops, 0);
}
function commit(label, before) {
  const p = H.project();
  held = null;
  if (JSON.stringify(p) === before) return;
  if (!linked()) {
    if (!H.song().film) H.runtime.proj = JSON.parse(before);
    write(label, [H.O.set(['film'], copy(p))]);
    return;
  }
  const old = JSON.parse(before), s = H.song(), ops = [];
  p.scenes.forEach((shot, i) => {
    const sec = s.sections[i], k = s.scenes.findIndex(x => x.id === sec.scene);
    if (JSON.stringify(shot) === JSON.stringify(old.scenes[i])) return;
    const { trans, ...body } = shot, { trans: was, ...prior } = old.scenes[i];
    if (JSON.stringify(trans) !== JSON.stringify(was)) ops.push(H.O.set(['sections', i, 'entrance'], copy(trans)));
    if (JSON.stringify(body) !== JSON.stringify(prior)) ops.push(H.O.set(sec.picture ? ['sections', i, 'picture'] : ['scenes', k, 'picture'], copy(body)));
  });
  write(label, ops);
}
function edit(label, fn) { const before = held || JSON.stringify(H.project()); fn(H.project()); commit(label, before); }
function nudge(fn) { held = held || JSON.stringify(H.project()); fn(H.project()); H.paint(); }
function onDoc(why, ops) {
  if (why === 'engine' || (ops.length && ops.every(o => o.path?.length && !['film', 'scenes', 'sections'].includes(o.path[0])))) return;
  const s = H.song();
  if (!s) return;
  if (why === 'load' || ops.some(o => !o.path?.length)) {
    held = previous = null;
    H.runtime.proj = VE().filmProject(s) || VE().createDefaultProject();
    H.ui.vid_sel_scene = 0; H.ui.vid_sel_obj = ''; rev++;
    return;
  }
  if (s.film) H.runtime.proj = VE().filmProject(s);
  else if (why === 'undo' && previous) H.runtime.proj = VE().normalizeProject(JSON.parse(previous));
  else return;
  if (why === 'undo' || why === 'redo') {
    held = null; H.ui.vid_sel_scene = sel(); if (!thing()) H.ui.vid_sel_obj = '';
    H.save(); changed();
  }
}
function arrange(action, a = {}) {
  const E = root.S88Edits, s = H.song(), i = a.scene ?? sel(), sec = s.sections[i];
  if (!sec) return;
  const k = s.scenes.findIndex(x => x.id === sec.scene);
  switch (action) {
    case 'repeat': if (s.sections.length < 512) write('REPEAT SECTION', E.ghostSection(s, i), i + 1); break;
    case 'copy': write('COPY SECTION', E.copySection(s, i), i + 1); break;
    case 'add': {
      const ops = E.copySection(s, i);
      if (ops.length) write('ADD SECTION', [...ops, H.O.set(['scenes', s.scenes.length, 'picture'], VE().makeScene(i + 1)), H.O.set(['sections', i + 1, 'picture'], null)], i + 1);
      break;
    }
    case 'remove': if (s.sections.length > 1) write('REMOVE SECTION', E.removeSection(s, i), Math.min(i, s.sections.length - 2)); break;
    case 'move': write('MOVE SECTION', E.moveSection(s, i, i + a.dir), i + a.dir); break;
    case 'bars': write('SECTION LENGTH', E.sectionBars(s, i, clamp(Math.round(a.bars != null ? a.bars / (sec.repeat || 1) : sec.bars + a.delta), 1, 256))); break;
    case 'name': write('NAME SCENE', [H.O.set(['scenes', k, 'name'], a.value.slice(0, 16))]); break;
    case 'private': write('PICTURE FOR THIS SECTION', [H.O.set(['sections', i, 'picture'], sec.picture ? null : copy(scene()))]); break;
  }
}

// ---- what is chosen
function pick(i, id, part) {
  H.ui.vid_sel_scene = clamp(i, 0, scenes().length - 1); H.ui.vid_sel_obj = id || ''; H.ui.vid_part = part || '';
  H.runtime.previewTrans = null; rev++; H.render(); H.paint();
}
function play(i) { // show the change into scene i
  const sc = scenes()[i], bpm = (H.song() && H.song().bpm) || 120;
  H.runtime.previewTrans = { active: true, scene: i, startMs: performance.now(), durMs: clamp((sc.trans.beats || 2) * 60000 / Math.max(40, bpm), 650, 3200), progress: 0, hold: false };
}

/** the order things are drawn in: forward is dir 1. Past the last of its layer it goes on to the next layer */
function order(sc, id, dir) {
  const from = sc.objects.findIndex(o => o.id === id), o = sc.objects[from]; if (!o) return false;
  let to = from + dir; while (sc.objects[to] && sc.objects[to].layer !== o.layer) to += dir;
  if (sc.objects[to]) { sc.objects[from] = sc.objects[to]; sc.objects[to] = o; return true; }
  const layer = o.layer - dir; if (layer < 0 || layer > 3) return false;
  sc.objects.splice(from, 1); o.layer = layer; if (dir > 0) sc.objects.unshift(o); else sc.objects.push(o);
  return true;
}

const DO = {
  video_school() {
    edit('NEW SCHOOL', () => {
      const o = VE().makeObject('TORUS3D', 0, { name:'New School', color:'#ffd16b', react:'OFF', style:'NEON',
        patch:[{track:0, signal:'FALL', port:'SCALE', amount:55}, {track:0, signal:'LFO', port:'TURN', amount:25}] });
      scene().objects.push(o); H.ui.vid_sel_obj = o.id; H.ui.vid_part = '';
    });
    show();
  },
  video_link() { if (H.song().sections.length) link(H.project()); },
  video_repeat() { if (linked()) arrange('repeat'); },
  video_private() { if (linked()) arrange('private'); },
  video_open(a) { H.ui.zoom_row = 'video'; H.ui.raw_drawer = ''; H.load(); pick(a.scene ?? sel(), '', a.part); },
  video_pick(a) { pick(a.scene, a.id, a.part); },
  video_scene_add() { if (linked()) return arrange('add'); edit('ADD SCENE', p => { const at = p.scenes.length ? sel() + 1 : 0, sc = VE().makeScene(p.scenes.length); p.scenes.splice(at, 0, sc); H.ui.vid_sel_scene = at; H.ui.vid_sel_obj = ''; H.ui.vid_part = ''; }); K.announce('Scene added'); },
  video_scene_copy(a) { if (linked()) return arrange('copy', a); edit('COPY SCENE', p => { const i = a.scene ?? sel(), c = VE().cloneScene(p.scenes[i]); p.scenes.splice(i + 1, 0, c); H.ui.vid_sel_scene = i + 1; H.ui.vid_sel_obj = ''; }); },
  video_scene_remove(a) { if (linked()) return arrange('remove', a); if (scenes().length < 2) return; edit('REMOVE SCENE', p => { p.scenes.splice(a.scene ?? sel(), 1); H.ui.vid_sel_scene = sel(); H.ui.vid_sel_obj = ''; H.ui.vid_part = ''; }); K.announce('Scene removed'); },
  video_scene_bars(a) { if (linked()) return arrange('bars', a); edit('SCENE LENGTH', p => { const sc = p.scenes[a.scene ?? sel()]; sc.bars = clamp(a.bars != null ? a.bars : barsOf(sc) + a.delta, 1, 32); }); },
  video_scene_move(a) { if (linked()) return arrange('move', a); const i = a.scene ?? sel(), to = i + a.dir; if (!scenes()[to]) return; edit('MOVE SCENE', p => { const [sc] = p.scenes.splice(i, 1); p.scenes.splice(to, 0, sc); H.ui.vid_sel_scene = to; }); },
  video_scene_set(a) { if (linked() && a.field === 'name') return arrange('name', a); edit(a.label || 'SCENE', p => { p.scenes[a.scene ?? sel()][a.field] = a.value; }); },
  video_layer(a) { edit('LAYER', () => { const l = scene().layers[a.layer]; l.mute = !l.mute; }); },
  video_add(a) { // (from the picker)
    H.load(); let name = '';
    edit('ADD ' + String(a.id).split(':')[0], () => { const o = P.make(a.id); name = o.name; scene().objects.push(o); H.ui.vid_sel_obj = o.id; H.ui.vid_part = ''; });
    DO.video_dialog({}); focusSoon('thing:' + H.ui.vid_sel_obj); K.announce(name + ' added');
  },
  video_swap(a) { // another thing in its place: where it stands and its colour stay
    const o = thing(); if (!o) return DO.video_dialog({});
    edit('CHANGE THING', () => { const n = P.make(a.id), fills = k => k === 'VSE' || k === 'CLIP' || k === 'PHOTO', same = n.kind === o.kind || fills(n.kind) === fills(o.kind);
      const keep = same ? { start: o.start, end: o.end, layer: o.layer, blend: o.blend } : { layer: o.layer };
      Object.assign(n, keep, { id: o.id, visible: o.visible, color: o.color, patch: o.patch || [], react: o.react, fadeIn: o.fadeIn, fadeOut: o.fadeOut, wipeIn: o.wipeIn, ease: o.ease });
      if (n.kind === o.kind) Object.assign(n, { speed: o.speed, spin: o.spin, style: o.style, text: o.text, font: o.font, clipLook: o.clipLook, clipFps: o.clipFps });
      scene().objects.splice(scene().objects.indexOf(o), 1, n); });
    DO.video_dialog({}); focusSoon('swap');
  },
  video_change(a) { // (from the picker) how the chosen scene comes in
    const i = sel(); DO.video_dialog({}); focusSoon(H.ui.vid_part === 'change' && H.ui.zoom_row === 'video' ? 'swap' : H.ui.zoom_row === 'video' ? 'change:' + i : 'c' + i);
    edit('CHANGE TO ' + P.changeName(a.mode).toUpperCase(), p => { p.scenes[i].trans.mode = a.mode; });
    if (!K.reduced() && H.ui.zoom_row === 'video') play(i);
  },
  video_dialog(a) { if (a.scene != null) H.ui.vid_sel_scene = clamp(a.scene, 0, scenes().length - 1); H.ui.vid_dialog = a.open || ''; if (a.open) H.load(); H.render(); },
  video_thing_show(a) { edit('SHOW OR HIDE', () => { const o = thing(a.id); o.visible = !o.visible; }); },
  video_thing_copy(a) { edit('COPY THING', () => { const l = scene().objects, i = l.indexOf(thing(a.id)), c = VE().cloneObject(l[i]); for (const q of [c.start, c.end]) if (q.w < 90) { q.x = clamp(q.x + 6, 0, 100); q.y = clamp(q.y + 6, 0, 100); } l.splice(i + 1, 0, c); H.ui.vid_sel_obj = c.id; }); },
  video_thing_remove(a) { edit('REMOVE THING', () => { const l = scene().objects, i = l.indexOf(thing(a.id)); l.splice(i, 1); H.ui.vid_sel_obj = l.length ? l[Math.min(i, l.length - 1)].id : ''; }); H.focus = 'thing:' + H.ui.vid_sel_obj; K.announce('Removed'); },
  video_thing_order(a) { edit(a.dir > 0 ? 'FORWARD' : 'BACK', () => { order(scene(), a.id || H.ui.vid_sel_obj, a.dir); }); },
  video_thing_set(a) { edit(a.label || 'THING', () => { const o = thing(a.id); if (o) o[a.field] = a.value; }); },
  video_follow() { H.ui.vid_sync_playhead = H.ui.vid_sync_playhead === false; rev++; H.render(); H.paint(); },
};
function act(a) { const f = DO[a.do]; if (f) f(a); return !!f; }

/** a picture from another page (the Visual Lab), into the scene chosen */
function addPhoto(url, name, turn) {
  edit('ADD PICTURE', () => { const o = VE().makeObject('PHOTO', 2, { photo: url, name: String(name || 'Picture').slice(0, 28) }); o.start.scale = 85; o.end.scale = 92; o.start.rot = o.end.rot = turn || 0; scene().objects.push(o); H.ui.vid_sel_obj = o.id; });
  H.ui.zoom_row = 'video'; H.render();
}

// ================================================================ THE ROW ON THE TIMELINE
const lengthOf = sc => barsOf(sc) + (barsOf(sc) === 1 ? ' bar' : ' bars');
function changeButton(i, cls, key) {
  const name = P.changeName((scenes()[i].trans || {}).mode || 'CUT');
  return h('button.' + cls + (name === 'Cut' ? '.is-cut' : ''), { 'data-key': key, title: name + ': change how this scene comes in', 'aria-label': 'Into scene ' + (i + 1) + ': ' + name + '. Change it', 'aria-haspopup': 'dialog', onclick: ev => { ev.stopPropagation(); DO.video_dialog({ open: 'change', scene: i }); } },
    name === 'Cut' ? h('span.k-ico', { html: root.S88Icons.svg('wipe:CUT', 18) }) : P.img({ k: 'change', i }));
}
function drawRow(el, s) {
  if (!H) return;
  const was = focusKey(el), w = s.bar_w;
  el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', 'Video scenes'); el.classList.add('k-rove');
  el.replaceChildren(...scenes().map((sc, i) => h('div.vr-scene' + (i === sel() ? '.active' : ''), { 'data-scene': i, style: { width: barsOf(sc) * w + 'px' } },
    i ? changeButton(i, 'vr-change', 'c' + i) : null,
    h('button.vr-open', { 'data-key': 's' + i, title: 'Open the scene', 'aria-label': 'Scene ' + (i + 1) + ', ' + sc.name + ', ' + lengthOf(sc), onclick: () => DO.video_open({ scene: i }) },
      P.img({ k: 'scene', i }), h('span.vr-say', null, h('b', null, (i + 1) + ' ' + sc.name), h('small', null, lengthOf(sc)))),
    h('i.vr-grip', { 'aria-hidden': 'true', title: 'Drag: its length', onpointerdown: ev => stretch(ev, i, w) }))));
  K.rove(el, el.querySelector('[data-key="' + (was || 's' + sel()) + '"]')); refocus(el, was);
}
function stretch(ev, i, w) {
  if (ev.button) return; ev.preventDefault(); ev.stopPropagation();
  const g = ev.currentTarget, x = ev.clientX, from = barsOf(scenes()[i]), box = g.parentElement, say = box.querySelector('small'); let bars = from;
  g.setPointerCapture(ev.pointerId);
  g.onpointermove = e => { bars = clamp(from + Math.round((e.clientX - x) / w), 1, 32); box.style.width = bars * w + 'px'; say.textContent = bars + (bars === 1 ? ' bar' : ' bars'); };
  g.onpointerup = g.onpointercancel = () => { g.onpointermove = g.onpointerup = g.onpointercancel = null; if (bars !== from) DO.video_scene_bars({ scene: i, bars }); };
}
function rowKeys(ev) {
  const b = ev.target.closest && ev.target.closest('[data-scene]'); if (!b || ev.metaKey || ev.ctrlKey) return;
  const i = Number(b.dataset.scene), d = ev.key === '+' || ev.key === '=' ? 1 : ev.key === '-' ? -1 : 0;
  if (d) { DO.video_scene_bars({ scene: i, delta: d }); K.announce(lengthOf(scenes()[i])); }
  else if (ev.altKey && /^Arrow(Left|Right)$/.test(ev.key)) { DO.video_scene_move({ scene: i, dir: ev.key === 'ArrowLeft' ? -1 : 1 }); H.focus = 's' + sel(); }
  else if (ev.key === 'Delete' || ev.key === 'Backspace') DO.video_scene_remove({ scene: i });
  else return;
  ev.preventDefault(); ev.stopPropagation();
}
K.define('video-row', { mount(el, s) { el.addEventListener('keydown', rowKeys); drawRow(el, s); }, update: drawRow });

/** once a dialog has gone, and what is under it is drawn: to the control of this key */
function focusSoon(key, tries) {
  setTimeout(() => {
    const b = !doc.querySelector('.vid-dialog') && doc.querySelector('.vd [data-key="' + CSS.escape(key) + '"],.vr-scene [data-key="' + CSS.escape(key) + '"]');
    if (b) b.focus({ preventScroll: true }); else if ((tries || 0) < 20) focusSoon(key, (tries || 0) + 1);
  }, 40);
}
const focusKey = el => (el.contains(doc.activeElement) ? doc.activeElement.dataset.key || '' : '');
function refocus(el, was) {
  const key = (H.focus && el.querySelector('[data-key="' + CSS.escape(H.focus) + '"]')) ? H.focus : was; if (key === H.focus) H.focus = '';
  const b = key && el.querySelector('[data-key="' + CSS.escape(key) + '"]'); if (b && b !== doc.activeElement) b.focus({ preventScroll: true });
}

// ================================================================ THE PAGE
const ico = (name, size) => h('span.k-ico', { html: root.S88Icons.svg(name, size || 16) });
const sq = (icon, name, a, more) => h('button.p-btn.ico-only', { title: name, 'aria-label': name, 'data-key': name, onclick: () => act(a), ...more }, ico(icon));
const EYE = '<svg class="k-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12Q12 2 22 12Q12 22 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>', SHUT = EYE.replace('<circle cx="12" cy="12" r="3"/>', '<path d="M4 20L20 4"/>');
const eye = (on, name, a, key) => h('button.vd-eye', { 'aria-pressed': on ? 'true' : 'false', title: (on ? 'Hide ' : 'Show ') + name, 'aria-label': 'Show ' + name, 'data-key': key, onclick: () => act(a), html: on ? EYE : SHUT });
const group = (name, ...kids) => h('div.vd-set', { role: 'group', 'aria-label': name }, h('span.vd-lbl', null, name), ...kids);
/** one of a few words; act({value}) */
function choose(name, list, value, set, words) {
  return h('label.vd-pick', null, h('span.vd-lbl', null, name), h('select.p-field', { 'data-key': name, onchange: ev => set(ev.target.value) }, ...list.map(v => h('option', { value: v, selected: v === value }, (words && words[v]) || v.charAt(0) + v.slice(1).toLowerCase()))));
}
function seg(name, list, value, set) {
  return h('div.k-seg.k-rove', { role: 'radiogroup', 'aria-label': name }, ...list.map(([v, l]) => h('button.k-seg-btn' + (v === value ? '.active' : ''), { role: 'radio', 'aria-checked': v === value ? 'true' : 'false', 'data-key': name + v, onclick: () => set(v) }, l)));
}
function slide(to, name, v, lo, hi, def, apply, label, fmt) {
  const el = root.S88Studio.infoSlider(to, name, Math.round(v), lo, hi, (n, quiet) => (quiet ? nudge(() => apply(n)) : edit(label || name, () => apply(n))), fmt || String, def);
  if (el && el.dataset) el.dataset.key = 'sl' + name; return el;
}
const COLOUR = { '#ffffff': 'White', '#55ddff': 'Pale blue', '#ffbb22': 'Amber', '#ff44aa': 'Pink', '#99ff66': 'Lime', '#a78bfa': 'Violet', '#ff6644': 'Orange', '#38bdf8': 'Sky blue', '#f43f5e': 'Red', '#0a0f1f': 'Night', '#050914': 'Night', '#090318': 'Plum', '#02151a': 'Sea', '#1a0612': 'Wine', '#0b101e': 'Slate', '#141006': 'Umber', '#040f0a': 'Forest', '#000000': 'Black', '#12051f': 'Violet' };
function swatches(name, list, value, set) {
  const all = list.includes(value) ? list : [value, ...list];
  return group(name, h('div.vd-sw.k-rove', { role: 'radiogroup', 'aria-label': name }, ...all.map(c => h('button', { role: 'radio', 'aria-checked': c === value ? 'true' : 'false', title: COLOUR[c] || c, 'aria-label': COLOUR[c] || c, 'data-key': name + c, style: { '--c': c }, onclick: () => set(c) }))));
}
function words(name, value, set, live) {
  const el = h('input.p-field', { type: 'text', value, maxlength: 60, 'data-key': name, autocomplete: 'off', onchange: ev => set(ev.target.value), oninput: live ? ev => nudge(() => live(ev.target.value)) : null, onkeydown: ev => { ev.stopPropagation(); if (ev.key === 'Enter' || ev.key === 'Escape') ev.target.blur(); } });
  return h('label.vd-pick', null, h('span.vd-lbl', null, name), el);
}

function strip() {
  return scenes().flatMap((sc, i) => [i ? changeButton(i, 'vd-change' + (i === sel() && H.ui.vid_part === 'change' ? '.active' : ''), 'change:' + i) : null,
    h('button.vd-scene' + (i === sel() ? '.active' : ''), { 'data-key': 's' + i, 'data-scene': i, 'aria-pressed': i === sel() ? 'true' : 'false', 'aria-label': 'Scene ' + (i + 1) + ', ' + sc.name + ', ' + lengthOf(sc), onclick: () => pick(i) }, P.img({ k: 'scene', i }), h('b', null, (i + 1) + ' ' + sc.name), h('small', null, lengthOf(sc)))])
    .concat(h('button.vd-new', { 'data-key': 'new', onclick: () => act({ do: 'video_scene_add' }) }, h('span.vd-plus', { 'aria-hidden': 'true' }, '+'), 'SCENE'));
}
function list() {
  const sc = scene(), out = [h('div.vd-head', null, h('h2', null, 'In the scene'), h('button.p-btn.t-amber.active', { 'data-key': 'add', 'aria-haspopup': 'dialog', onclick: () => DO.video_dialog({ open: 'add' }) }, 'ADD'))];
  if (!sc.objects.length) out.push(h('p.vd-none', null, 'Nothing yet. ADD puts a pattern, a clip, a photo, words or a solid thing here.'));
  else for (let li = 0; li < 4; li++) {
    const l = sc.layers[li], mine = sc.objects.filter(o => o.layer === li).reverse(); if (!mine.length) continue; // (front first)
    out.push(h('div.vd-layer' + (l.mute ? '.off' : ''), { role: 'group', 'aria-label': 'Layer ' + (li + 1) }, h('div.vd-layer-head', null, h('span', null, 'Layer ' + (li + 1) + (li === 0 ? ', front' : li === 3 ? ', back' : '')), eye(!l.mute, 'layer ' + (li + 1), { do: 'video_layer', layer: li }, 'l' + li)),
      ...mine.map(o => { const on = H.ui.vid_sel_obj === o.id && !H.ui.vid_part;
        return h('div.vd-thing' + (on ? '.active' : '') + (o.visible ? '' : '.off'), null,
          h('button.vd-open', { 'data-key': 'thing:' + o.id, 'data-id': o.id, 'aria-pressed': on ? 'true' : 'false', onclick: () => { pick(sel(), o.id); show(); }, onkeydown: ev => thingKeys(ev, o) }, P.img({ k: 'thing', i: sel(), id: o.id }), ico(P.iconOf(o), 18), h('span', null, h('b', null, o.name), h('small', null, P.kindOf(o)))),
          eye(o.visible, o.name, { do: 'video_thing_show', id: o.id }, 'v' + o.id)); })));
  }
  return out;
}
/** on a phone the settings are under the list: a thing that is touched brings its own up, below the picture */
function show() { if (root.innerWidth <= 640) setTimeout(() => { const s = doc.querySelector('.vd-settings'); if (s) s.scrollIntoView({ block: 'start', behavior: K.reduced() ? 'auto' : 'smooth' }); }, 80); }
function thingKeys(ev, o) {
  if (ev.altKey && /^Arrow(Up|Down)$/.test(ev.key)) act({ do: 'video_thing_order', id: o.id, dir: ev.key === 'ArrowUp' ? 1 : -1 });
  else if (ev.key === 'Delete' || ev.key === 'Backspace') act({ do: 'video_thing_remove', id: o.id });
  else if (/^Arrow(Up|Down)$/.test(ev.key)) { const all = [...ev.target.closest('.vd-list').querySelectorAll('.vd-open')], to = all[all.indexOf(ev.target) + (ev.key === 'ArrowUp' ? -1 : 1)]; if (to) to.focus(); }
  else return;
  ev.preventDefault(); ev.stopPropagation();
}

const pose = () => (H.ui.vid_pose_mode === 'end' ? 'end' : 'start');
function modular(o) {
  const N = root.S88NewSchool, routes = Array.isArray(o.patch) ? o.patch : [], tracks = H.song().tracks;
  const names = Object.fromEntries(tracks.map((t, i) => [String(i), (i + 1) + ' · ' + t.name]));
  const save = list => act({ do: 'video_thing_set', id: o.id, field: 'patch', value: list, label: 'NEW SCHOOL' });
  // Cable positions use the same fixed spacing as the two socket banks.
  const outputs = Object.keys(N.signals), inputs = Object.keys(N.ports).filter(x => x !== 'RATE' || o.kind === 'CLIP');
  const rack = h('div.ns-rack'), cords = h('canvas', { width: 240, height: 360, 'aria-hidden': 'true' });
  const ctx = cords.getContext('2d'), colors = ['#ffbc52','#72e7d1','#ff7877','#b49aff','#aade71','#79b9ff'];
  routes.forEach((r, i) => {
    const y = outputs.indexOf(r.signal) * 60 + 30, z = inputs.indexOf(r.port) * 60 + 30;
    if (y < 0 || z < 0) return;
    ctx.beginPath(); ctx.moveTo(0,y); ctx.bezierCurveTo(50,y + 50 + i * 5,190,z + 50 + i * 5,240,z);
    ctx.lineWidth = 10; ctx.strokeStyle = '#111b'; ctx.stroke();
    ctx.lineWidth = 6; ctx.strokeStyle = colors[i]; ctx.stroke();
  });
  let source = '';
  const bank = (items, left) => h('div.ns-bank', null, ...items.map(key => {
    const label = (left ? N.signals : N.ports)[key];
    const jack = h('button', { type:'button', 'aria-label': label + (left ? ' output' : ' input'), disabled: routes.length >= 6,
      onclick: () => {
        if (left) {
          source = key;
          for (const b of jack.parentNode.children) b.setAttribute('aria-pressed', String(b === jack));
          rack.classList.add('plugging');
        } else if (source) save([...routes, { track:routes.at(-1)?.track || 0, signal:source, port:key, amount:key === 'GATE' ? 100 : 65 }]);
        else K.announce('Choose an output on the left first');
      } }, label);
    return jack;
  }));
  rack.append(bank(outputs,true),cords,bank(inputs,false));
  const rows = routes.map((r, i) => {
    const set = (key, num = false) => val => save(routes.map((a, j) => i === j ? { ...a, [key]: num ? Number(val) : val } : a));
    const jack = (name, map, value, update) => choose(name + ' ' + (i + 1), Object.keys(map), String(value), update, map);
    return h('div.ns-row', { style: { borderLeft: '3px solid ' + colors[i], paddingLeft: '6px' } },
      jack('Track', names, r.track, set('track', true)), jack('Output', N.signals, r.signal, set('signal')),
      jack('Input', Object.fromEntries(inputs.map(k => [k, N.ports[k]])), r.port, set('port')),
      h('label.vd-pick', null, h('span.vd-lbl', null, 'Depth'), h('input', { type: 'range', min: -100, max: 100, value: r.amount, onchange: e => set('amount', true)(e.target.value) })),
      h('button', { title: 'Unplug', 'aria-label': 'Unplug ' + (i + 1), onclick: () => save(routes.filter((_, j) => j !== i)) }, '×'));
  });
  return h('section.ns', { 'aria-label': 'New School' },
    h('div.ns-title', null, 'NEW SCHOOL', h('button', { disabled: routes.length >= 6, onclick: () => save([...routes, { track: 0, signal: 'FALL', port: routes.length ? 'SCAN' : 'SCALE', amount: 65 }]) }, '+ Patch')),
    rack, h('small', null, 'Choose an output, then an input.'), ...rows);
}
function settings() {
  if (H.ui.vid_part === 'change' && sel() > 0) return changeSettings();
  const o = thing(); if (!o) return sceneSettings();
  const set = (field, label) => value => act({ do: 'video_thing_set', id: o.id, field, value, label }), at = o[pose()], more = h('div.vd-more');
  const k = o.kind, fills = k === 'VSE' || k === 'PHOTO' || (k === 'CLIP' && o.clipLook !== 'TINT' && o.clipLook !== 'DUOTONE');
  const place = h('div.vd-sliders'), tune = h('div.vd-sliders');
  for (const [name, f, lo, hi, def] of [['ACROSS', 'x', 0, 100, 50], ['DOWN', 'y', 0, 100, 50], ['SIZE', 'scale', 10, 300, 100], ['TURN', 'rot', -180, 180, 0], ['STRENGTH', 'opacity', 0, 100, 100]]) slide(place, name, at[f], lo, hi, def, n => { thing()[pose()][f] = n; });
  if (k === 'VSE') slide(tune, 'SPEED', o.speed, 0, 255, 64, n => { thing().speed = n; });
  if (k === 'SOLID3D') slide(tune, 'SPIN', o.spin, -240, 240, 45, n => { thing().spin = n; });
  if (k === 'CLIP' && !o.clipBeat && !o.tapePrint) slide(tune, 'SPEED', o.clipFps, 2, 30, 12, n => { thing().clipFps = n; }, 'SPEED', v => v + ' a second');
  slide(tune, 'FADE IN', o.fadeIn, 0, 16, 0, n => { thing().fadeIn = n; }, 'FADE IN', v => v + ' beats');
  slide(tune, 'FADE OUT', o.fadeOut, 0, 16, 0, n => { thing().fadeOut = n; }, 'FADE OUT', v => v + ' beats');
  const E = VE(), solid = /3D$/.test(k) || ['BOX', 'CIRCLE', 'STAR', 'POLY'].includes(k);
  more.append(tune, h('div.vd-picks', null,
    solid ? choose('Drawn', /3D$/.test(k) ? E.STYLE_MODES : E.STYLE_MODES.slice(0,4), o.style, set('style', 'DRAWN'), { FILL: 'Filled', WIRE: 'X-ray wire', NEON: 'Neon', OUTLINE: 'Outline', HIDDEN:'Hidden lines', POSTER:'Four tones', CHROME:'Chrome bands' }) : null,
    choose('With the sound', E.REACT_MODES, o.react, set('react', 'WITH THE SOUND'), { OFF: 'Nothing', SCALE: 'Grows', GLOW: 'Glows', SPIN: 'Turns', OPAC: 'Brightens' }),
    choose('Over what is behind', E.BLEND_MODES, o.blend, set('blend', 'BLEND'), { NORMAL: 'Covers it', ADD: 'Adds light', SCREEN: 'Adds light softly', MULTIPLY: 'Darkens', DIFFERENCE: 'Turns it over' }),
    choose('Comes in', E.WIPE_IN_MODES, o.wipeIn, set('wipeIn', 'COMES IN'), { NONE: 'At once', LEFT: 'From the left', RIGHT: 'From the right', UP: 'From below', DOWN: 'From above', IRIS: 'As an iris', BLINDS: 'As blinds' }),
    choose('Moves', E.EASE_MODES, o.ease, set('ease', 'MOVES'), { LINEAR: 'Steadily', 'EASE IN': 'Slow, then fast', 'EASE OUT': 'Fast, then slow', SMOOTH: 'Smoothly', BOUNCE: 'Bounces', STEP: 'Jumps halfway' })));
  return [
    h('div.vd-head', null, h('h2', null, o.name), h('div.vd-tools.k-rove', { role: 'toolbar', 'aria-label': 'This thing' }, sq('up', 'Forward, over the others', { do: 'video_thing_order', dir: 1 }), sq('down', 'Back, behind the others', { do: 'video_thing_order', dir: -1 }), sq('dup', 'Another like it', { do: 'video_thing_copy' }), sq('trash', 'Take it out', { do: 'video_thing_remove' }))),
    h('button.vd-swap', { 'data-key': 'swap', 'aria-haspopup': 'dialog', onclick: () => DO.video_dialog({ open: 'swap' }) }, P.img({ k: 'thing', i: sel(), id: o.id }), h('span', null, h('small', null, ico(P.iconOf(o), 18), P.kindOf(o)), 'CHANGE')),
    modular(o),
    h('a.p-btn', { href: '#/open/lab/videotape' }, 'Open Videotape Lab'),
    k === 'TEXT' || k === 'LYRICS' ? h('div.vd-picks', null, words(k === 'TEXT' ? 'Words' : 'If nothing is sung', o.text, set('text', 'WORDS'), v => { thing().text = v; }), choose('Face', E.FONT_MODES, o.font, set('font', 'FACE')), choose('Look', E.LOOK_MODES, o.look, set('look', 'LOOK'), P.LOOKS), k === 'LYRICS' ? choose('Set as', E.LYRIC_STYLES, o.lyricStyle, set('lyricStyle', 'LYRICS')) : null) : null,
    k === 'CLIP' ? h('div.vd-picks', null, choose('Look', E.CLIP_LOOKS, o.clipLook, set('clipLook', 'LOOK'), { RAW: 'As filmed', TINT: 'Tinted', VHS: 'Tape', KALEID: 'Kaleidoscope', DUOTONE: 'Two colours' }), choose('Plays', ['fwd', 'rev', 'ping'], o.clipPing ? 'ping' : o.clipRev ? 'rev' : 'fwd', v => edit('PLAYS', () => { const t = thing(); t.clipPing = v === 'ping'; t.clipRev = v === 'rev'; }), { fwd: 'Forward', rev: 'Backward', ping: 'There and back' })) : null,
    fills && k !== 'VSE' ? null : swatches('Colour', E.SWATCH_COLORS, o.color, set('color', 'COLOUR')),
    group('Where it is', seg('Where it is', [['start', 'AT THE START'], ['end', 'AT THE END']], pose(), v => { H.ui.vid_pose_mode = v; H.ui.vid_scrub = v === 'end' ? 1 : 0; rev++; H.render(); H.paint(); }), place),
    h('details.k-more', { open: H.more || null, ontoggle: ev => { H.more = ev.target.open; } }, h('summary.k-more-sum', { 'data-key': 'more' }, 'MOVES AND BLENDS'), more),
  ];
}
function changeSettings() {
  const i = sel(), t = scene().trans, set = (f, label) => v => edit(label, () => { scene().trans[f] = v; }), shaped = !['CUT', 'CROSSFADE', 'DIP BLACK', 'DIP WHITE', 'SLIDE L', 'ZOOM'].includes(t.mode), sl = h('div.vd-sliders');
  if (shaped) { slide(sl, 'SOFT EDGE', t.soft, 0, 100, 24, n => { scene().trans.soft = n; }); slide(sl, 'LINE', t.border, 0, 24, 2, n => { scene().trans.border = n; }); }
  if (t.mode === 'WIPE DIAG') slide(sl, 'SLANT', t.angle, 0, 360, 35, n => { scene().trans.angle = n; });
  return [
    h('div.vd-head', null, h('h2', null, 'Into scene ' + (i + 1)), t.mode === 'CUT' ? null : h('button.p-btn', { 'data-key': 'show', onclick: () => { play(i); H.paint(); } }, 'SHOW IT')),
    h('button.vd-swap', { 'data-key': 'swap', 'aria-haspopup': 'dialog', onclick: () => DO.video_dialog({ open: 'change', scene: i }) }, P.img({ k: 'change', i }), h('span', null, h('small', null, ico('wipe:' + t.mode, 18), P.changeName(t.mode)), 'CHANGE')),
    t.mode === 'CUT' ? null : group('Beats it takes', seg('Beats it takes', [1, 2, 3, 4, 8].map(n => [n, String(n)]), t.beats, set('beats', 'BEATS'))),
    shaped ? sl : null,
    shaped ? group('Which way', seg('Which way', [[false, 'FORWARD'], [true, 'BACKWARD']], !!t.rev, set('rev', 'WAY'))) : null,
    shaped && t.border ? swatches('Line', VE().SWATCH_COLORS, t.bcol, set('bcol', 'LINE COLOUR')) : null,
  ];
}
function sceneSettings() {
  const sc = scene(), i = sel(), n = scenes().length;
  return [
    h('div.vd-head', null, h('h2', null, 'Scene ' + (i + 1)), h('div.vd-tools.k-rove', { role: 'toolbar', 'aria-label': 'This scene' }, sq('left', 'Earlier', { do: 'video_scene_move', dir: -1 }, { disabled: i === 0 }), sq('right', 'Later', { do: 'video_scene_move', dir: 1 }, { disabled: i === n - 1 }), sq('dup', 'Another like it', { do: 'video_scene_copy' }), sq('trash', 'Take it out', { do: 'video_scene_remove' }, { disabled: n < 2 }))),
    linked() ? group('Linked to music · edits affect both', h('button.p-btn', { onclick: DO.video_repeat }, 'Repeat section'), h('button.p-btn', { onclick: DO.video_private }, H.song().sections[i].picture ? 'Use shared picture' : 'This time only')) :
      h('button.p-btn', { disabled: !H.song().sections.length, onclick: DO.video_link, title: 'Fit pictures to the music. Repeated scenes share the first picture.' }, 'Follow music scenes'),
    h('button.p-btn', { onclick: DO.video_school, title:'Add a patched 3D ring to this scene' }, '+ New School'),
    h('a.p-btn', { href: '#/open/lab/videotape' }, 'Videotape Lab'),
    h('div.vd-picks', null, h('a.p-btn', { href:'#/open/lab/film' }, 'Film Lab'), h('a.p-btn', { href:'#/open/lab/glitch' }, 'Glitch Lab')),
    words('Name', sc.name, v => act({ do: 'video_scene_set', field: 'name', value: v.trim().slice(0, 28) || 'Scene ' + (i + 1), label: 'SCENE NAME' })),
    group('Length', h('div.vd-step', null, h('button', { 'data-key': 'less', 'aria-label': 'A bar shorter', disabled: barsOf(sc) < 2, onclick: () => act({ do: 'video_scene_bars', delta: -1 }) }, '−'), h('output', { 'aria-live': 'polite' }, lengthOf(sc)), h('button', { 'data-key': 'longer', 'aria-label': 'A bar longer', disabled: linked() ? H.song().sections[i].bars >= 256 : barsOf(sc) > 31, onclick: () => act({ do: 'video_scene_bars', delta: 1 }) }, '+'))),
    swatches('Background', VE().BG_COLORS, sc.bg, v => act({ do: 'video_scene_set', field: 'bg', value: v, label: 'BACKGROUND' })),
  ];
}

function mountDesk(el) {
  if (!H) return;
  el.classList.add('vd'); H.load();
  const st = el._vd = { sig: {} };
  st.strip = h('div.vd-strip.k-rove', { role: 'toolbar', 'aria-label': 'Scenes', onkeydown: rowKeys });
  st.follow = h('button.p-btn', { 'data-key': 'follow', title: 'While the song plays, the picture is the one at the playhead', onclick: () => act({ do: 'video_follow' }) }, 'FOLLOW THE SONG');
  st.canvas = h('canvas.vd-canvas', { id: 'vid-stage-cvs', width: 960, height: 540, role: 'img', 'aria-label': 'The picture' });
  st.under = h('div.vd-under'); st.list = h('section.vd-list', { 'aria-label': 'In the scene' }); st.set = h('section.vd-settings', { 'aria-label': 'Settings' });
  el.append(h('header.vd-bar', null, h('button.p-btn', { 'data-key': 'back', onclick: () => K.act({ do: 'exit_row_zoom' }) }, ico('left'), 'TIMELINE'), h('h1', null, 'Video'), st.follow, h('button.p-btn', { 'data-key': 'full', onclick: () => K.act({ do: 'video_full' }) }, ico('full'), 'FULL SCREEN')),
    st.strip, h('div.vd-stage', null, st.canvas, st.under), st.list, st.set);
  const place = root.S88Studio.infoSlider(st.under, 'PLACE IN THE SCENE', Math.round((H.ui.vid_scrub || 0) * 100), 0, 100, v => { H.ui.vid_scrub = v / 100; H.runtime.previewTrans = null; H.paint(); }, v => v + '%', 0);
  if (place) { st.place = place; for (const [k, v] of [['mod-drop', 'VID SCRUB'], ['mod-track', '-4'], ['mod-pad', '0']]) place.setAttribute('data-' + k, v); place.append(h('div.isl-mod-range'), h('div.isl-mod-needle')); }
  st.canvas.addEventListener('pointerdown', grab);
  el.addEventListener('pointerdown', () => { st.down = true; }, true); // (a field left by pressing a button: the button is still there when it is let go)
  st.up = () => setTimeout(() => { st.down = false; if (st.late) { st.late = false; drawDesk(el); } }, 0);
  root.addEventListener('pointerup', st.up); root.addEventListener('pointercancel', st.up);
  drawDesk(el); requestAnimationFrame(() => H.paint());
}
function drawDesk(el) {
  const st = el._vd; if (!st || !H) return;
  if (st.down) { st.late = true; return; }
  const was = focusKey(el), ui = H.ui, sc = scene();
  const part = (name, node, sig, make) => { sig = JSON.stringify(sig); if (st.sig[name] === sig) return; st.sig[name] = sig; const top = node.scrollTop, left = node.scrollLeft; node.replaceChildren(...make().filter(Boolean)); node.scrollTop = top; node.scrollLeft = left; };
  part('strip', st.strip, [sel(), ui.vid_part, scenes().map(s => [s.id, s.name, s.bars, s.trans.mode])], strip);
  part('list', st.list, [sel(), ui.vid_sel_obj, ui.vid_part, sc.layers.map(l => l.mute), sc.objects.map(o => [o.id, o.name, o.layer, o.visible, P.idOf(o)])], list);
  part('set', st.set, [sel(), linked(), !!H.song().sections[sel()]?.picture, H.song().tracks.map(t => t.name), scenes().length, ui.vid_sel_obj, ui.vid_part, pose(), thing() || [sc.name, sc.bars, sc.bg], ui.vid_part && sc.trans], settings);
  const on = ui.vid_sync_playhead !== false; st.follow.setAttribute('aria-pressed', on ? 'true' : 'false'); st.follow.className = 'p-btn t-green' + (on ? ' active' : '');
  if (st.place && st.place.setInfoValue && !st.place.classList.contains('dragging')) st.place.setInfoValue(Math.round((ui.vid_scrub || 0) * 100));
  P.refresh(el); refocus(el, was);
  if (st.shown !== sel()) { const b = st.strip.querySelector('.vd-scene.active'); if (b) st.strip.scrollLeft += b.getBoundingClientRect().left - st.strip.getBoundingClientRect().left - (st.strip.clientWidth - b.offsetWidth) / 2; st.shown = sel(); }
}
K.define('video-desk', { mount: mountDesk, update: drawDesk, drop(el) { const st = el._vd; if (st) { root.removeEventListener('pointerup', st.up); root.removeEventListener('pointercancel', st.up); } } });

/** a thing taken hold of in the picture: dragged to its place, or by its corner to its size */
function grab(ev) {
  if (ev.button) return;
  const cvs = ev.currentTarget, at = e => { const r = cvs.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * VE().W, (e.clientY - r.top) / r.height * VE().H]; }, [x, y] = at(ev);
  const hit = VE().hitTestObject(H.project(), sel(), clamp(H.ui.vid_scrub || 0, 0, 1), x, y); if (!hit) return;
  ev.preventDefault(); cvs.setPointerCapture(ev.pointerId);
  const p = hit.obj[pose()], from = { ...p }; let moved = false; H.ui.vid_sel_obj = hit.obj.id; H.ui.vid_part = ''; rev++; H.paint();
  cvs.onpointermove = e => { const [mx, my] = at(e), dx = mx - x, dy = my - y; moved = true;
    nudge(() => { if (hit.handle === 'scale') p.scale = clamp(Math.round(from.scale + (dx + dy) * .8), 10, 300); else { p.x = clamp(Math.round(from.x + dx / VE().W * 100), 0, 100); p.y = clamp(Math.round(from.y + dy / VE().H * 100), 0, 100); } }); };
  cvs.onpointerup = cvs.onpointercancel = () => { cvs.onpointermove = cvs.onpointerup = cvs.onpointercancel = null; if (moved) edit(hit.handle === 'scale' ? 'SIZE' : 'PLACE', () => {}); else H.render(); };
}

let air = -1;
/** after each frame: which scene is on (info: what renderFrame says) */
function onFrame(info) {
  const now = H.playing() && H.ui.vid_sync_playhead !== false ? info.sceneIdx : -1; if (now === air) return; air = now;
  for (const e of doc.querySelectorAll('.vd-scene[data-scene],.vr-scene[data-scene]')) e.classList.toggle('on-air', Number(e.dataset.scene) === now);
}

/** the words sung at a bar: the line, the next, and which word */
function lyrics(s, barFloat) {
  const empty = { hasLyrics: false, curLine: '', nextLine: '', activeWordIdx: 0, curWord: '' };
  if (!s || !Array.isArray(s.tracks) || !Array.isArray(s.sections) || !s.sections.length) return empty;
  const sceneMap = new Map();
  for (const sc of (s.scenes || [])) sceneMap.set(sc.id, sc);

  // Collect chronological lyric events: { bar, word }
  const events = [];
  let cursorBar = 0;
  for (const sec of s.sections) {
    const sc = sceneMap.get(sec.scene);
    const rep = Math.max(1, sec.repeat || 1);
    const bars = Math.max(1, sec.bars || 4);
    for (let r = 0; r < rep; r++) {
      if (sc && Array.isArray(sc.pats)) {
        for (let ti = 0; ti < s.tracks.length; ti++) {
          const tr = s.tracks[ti];
          if (!tr || !Array.isArray(tr.patterns)) continue;
          const pi = sc.pats[ti];
          const pat = (pi != null && pi >= 0) ? tr.patterns[pi] : null;
          if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) continue;
          const patLen = Math.max(1, pat.len || 16);
          const hasWords = pat.notes.some(n => n && typeof n.w === 'string' && n.w.trim());
          if (!hasWords) continue;
          for (let b = 0; b < bars; b++) {
            const pBarOff = (b * 16) % patLen;
            for (const n of pat.notes) {
              if (!n || typeof n.w !== 'string' || !n.w.trim()) continue;
              const ns = (n.s | 0);
              if (ns >= pBarOff && ns < pBarOff + 16) {
                events.push({ bar: cursorBar + b + ((ns - pBarOff) / 16), word: n.w.trim() });
              }
            }
          }
        }
      }
      cursorBar += bars;
    }
  }
  if (!events.length) return empty;
  events.sort((a, b) => a.bar - b.bar);

  // Group into readable display lines (up to 6 words or gap > 1.5 bars)
  const lines = [];
  for (const ev of events) {
    const last = lines[lines.length - 1];
    if (!last || last.words.length >= 6 || (ev.bar - last.endBar) > 1.5) {
      lines.push({ startBar: ev.bar, endBar: ev.bar, words: [ev] });
    } else {
      last.words.push(ev);
      last.endBar = ev.bar;
    }
  }
  const totalBars = Math.max(1, cursorBar);
  const bf = ((Number(barFloat) || 0) % totalBars + totalBars) % totalBars;
  let lineIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    if (bf >= lines[i].startBar - 0.1) lineIdx = i;
  }
  const cur = lines[lineIdx];
  const nxt = lines[(lineIdx + 1) % lines.length];
  let activeWordIdx = 0;
  for (let wi = 0; wi < cur.words.length; wi++) {
    if (bf >= cur.words[wi].bar - 0.08) activeWordIdx = wi;
  }
  return {
    hasLyrics: true,
    curLine: cur.words.map(w => w.word).join(' '),
    nextLine: (nxt && nxt !== cur) ? nxt.words.map(w => w.word).join(' ') : '',
    activeWordIdx,
    curWord: (cur.words[activeWordIdx] && cur.words[activeWordIdx].word) || '',
  };
}

root.S88Video = {
  lyrics,
  /** another video in this one's place, as one step of undo */
  replace(label, next) { if (linked()) return link(next); H.ui.vid_sel_scene = 0; H.ui.vid_sel_obj = ''; edit(label, p => { for (const k of Object.keys(p)) delete p[k]; Object.assign(p, copy(next)); }); },
  host(o) { H = o; if (H.song()?.film) H.runtime.proj = VE().filmProject(H.song()); P.host({ scenes, playing: () => H.playing(), at: sel }); H.Doc.listeners.push(onDoc); },
  wipe(i, mode, beats, amount = 1) {
    if (i < 1 || !scenes()[i]) return;
    edit('GLITCH WIPE', p => Object.assign(p.scenes[i].trans, { mode, beats, amount, rev:false }));
  },
  keepClip(i, clip) {
    H.ui.vid_sel_scene = i;
    edit('KEEP VIDEO CLIP', () => { scene().objects.push(clip); H.ui.vid_sel_obj = clip.id; });
  },
  project: () => H.project(), act, addPhoto, onFrame, order, play,
  /** what the SPL screens are told: rev changes with anything that is drawn from it */
  context() { const p = H.project(); if (p !== last) { last = p; rev++; setTimeout(() => P.refresh(), 0); } return { rev, scenes: p.scenes.map(s => ({ name: s.name, bars: barsOf(s) })), thing: thing() ? P.idOf(thing()) : '', mode: scenes().length ? scene().trans.mode : 'CUT' }; },
  /** the address of what is on the page, and back */
  at() { const o = thing(), i = scene().objects.indexOf(o), base = ['video', sel() + 1]; return H.ui.vid_part === 'change' ? [...base, 'change'] : o ? [...base, 'thing', i + 1] : base; },
  go(a, b, c) { const i = clamp((Number(a) || 1) - 1, 0, scenes().length - 1), o = b === 'thing' && scenes()[i].objects[Number(c) - 1]; H.ui.vid_sel_scene = i; H.ui.vid_sel_obj = o ? o.id : ''; H.ui.vid_part = b === 'change' && i > 0 ? 'change' : ''; rev++; H.load(); },
};
})(typeof window !== 'undefined' ? window : globalThis);

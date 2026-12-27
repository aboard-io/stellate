// THE SEXTANT's panel (ui/kit/classic-panel.js): its page (ui/sextant.js), whole. All its settings are that page again, as wide as the
// screen, over every number it has and the voice files it reads and writes.
(function (root) {
'use strict';
const W = 1180, H = 636, THIN = [380, 1224, 238], ID = 'sextant', msg = (id, o) => root.S88L10n.t(id, o);
const L = () => root.S88RackLabs, F = () => root.S88SextantFace, LF = () => root.S88RackLabFace, X = () => root.S88Sextant;
/** the parts of it that a phone brings near: x, y, w, h */
const NEAR = [[0, 0, 590, 380], [590, 0, 590, 380], [0, 260, 590, 376], [590, 260, 590, 376]];
/** how it looks at rest, for the module list and the library */
const drawn = new Map();
function still(face, w, h, top) {
  if (!F() || !L() || !root.document) return ''; const s = L()[ID].state(face), key = w + JSON.stringify(s); let url = drawn.get(key);
  if (!url) { const c = root.document.createElement('canvas'); if (!c.getContext('2d')) return ''; F().picture(c, s, w, h); url = c.toDataURL('image/webp', .92); if (drawn.size > 11) drawn.delete(drawn.keys().next().value); drawn.set(key, url); }
  return `<img class="sx-still" alt="" src="${url}" style="top:${top}px;width:${w}px">`;
}
/** the pages there are, by track and name: one drawn again goes on as it was */
const made = new Map(), page = id => { if (!made.has(id)) made.set(id, F().make()); return made.get(id); };
/** how loud its high keys are: a number of its module's own, and no part of the voice */
const keysOf = (track, face, box) => { const key = root.S88Wholes.headOf(face.node) + '.i_keys.v', p = () => root.S88Hosts.params(root.S88.song, track).find(q => q.key === key); if (!p()) return null;
  return { get: () => (p() || { value: 0 }).value, set: (v, n) => { root.S88Keep?.stale(box); root.S88C.exec('track.knobs', { t: track, set: { [key]: v } }, { label: face.name + ' ' + msg('sextant-keys'), merge: 'sextant keys ' + track + ' ' + n }); const at = root.S88Hosts.at(root.S88.song, track); if (at) root.S88RackStudio.state.seen = root.S88.song.micro[at.design]; } }; };
const live = small => (box, track, face, hand) => {
  if (!hand || !F()) return () => {};
  const id = track + ' ' + face.name, M = page(id); let held = false; const rack = LF().hold(track, face, hand, { id: ID, busy: () => held }), push = rack.push, done = rack.done; rack.push = (s, on) => { held = on; push(s, on); }; rack.done = () => { held = false; done(); };
  M.mount(box.querySelector('.sx-in'), { rack, hand, small, sounds: () => !!root.S88True.sounds(track), keys: keysOf(track, face, box), move: !!M.page }); const pic = box.querySelector('.sx-still'); if (pic) pic.remove();
  const pace = root.S88True.pace(box), see = () => {
    if (!root.S88True.seen(box)) { M.pause(); return; }
    const t = root.performance.now();
    if (pace.due(t, held)) M.see(t);
  };
  see.pause = () => {
    rack.stop();
    if (box.isConnected) M.pause();
    else if (made.get(id) === M) {
      M.stop();
      made.delete(id);
    }
  };
  return see;
};
const GROUPS = () => [...[1, 2, 3, 4, 5, 6].map(n => ({ id: 'op' + n, title: msg('sextant-group-op', { op: n }), keys: X().OP.map(q => 'op' + n + '.' + q[0]) })),
  { id: 'voice', title: msg('sextant-group-voice'), keys: ['algorithm', 'feedback', 'sync', 'transpose', 'smooth'] }, { id: 'lfo', title: msg('sextant-group-lfo'), keys: X().ALLV.filter(q => q[0].startsWith('lfo.')).map(q => q[0]) }, { id: 'pitch', title: msg('sextant-group-pitch'), keys: X().ALLV.filter(q => q[0].startsWith('pitch.')).map(q => q[0]) }];
/** a voice file read, and one written */
function files(face, rack) {
  const { h } = root.S88Plain, Fm = root.S88Fm, line = h('p', { class: 'rk-set-say', role: 'status' }, msg('sextant-file-about')), list = h('div', { class: 'sx-voices' }), input = h('input', { type: 'file', accept: '.syx,application/octet-stream', hidden: true });
  const take = v => rack.run('voice', { value: v.fm }, msg('sextant-do-voice'));
  input.addEventListener('change', async () => { const f = input.files && input.files[0]; input.value = ''; if (!f) return; const got = Fm.parse(new Uint8Array(await f.arrayBuffer())).voices.filter(v => v.kind === 'FM6'); list.replaceChildren(); if (!got.length) { line.textContent = msg('sextant-file-none'); return; } line.textContent = msg('sextant-file-choose'); list.append(...got.map(v => h('button', { type: 'button', class: 'pl-b', onclick: () => take(v) }, v.name || msg('sextant-title')))); if (got.length === 1) take(got[0]); });
  const save = () => { const s = rack.st(); root.S88Host.download((X().nameOf(s) || 'sextant').replace(/[^\w-]+/g, '-').toLowerCase() + '.syx', Fm.single6(s.fm), 'application/octet-stream'); line.textContent = s.alg ? msg('sextant-file-own', { n: s.fm[134] + 1 }) : msg('sextant-file-about'); };
  return h('section', { class: 'sx-files' }, h('h3', null, msg('sextant-file')), h('div', { class: 'rk-set-row' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'read', onclick: () => input.click() }, msg('sextant-file-read')), h('button', { type: 'button', class: 'pl-b', 'data-k': 'write', onclick: save }, msg('sextant-file-write')), input), line, list);
}
function more(el, track, face, hand) {
  const M = F().make(), { h } = root.S88Plain, own = h('div', { class: 'sx-in' }), numbers = h('div'); el.append(own); let held = false; const rack = LF().hold(track, face, hand, { id: ID, busy: () => held }), push = rack.push, done = rack.done; rack.push = (s, on) => { held = on; push(s, on); }; rack.done = () => { held = false; done(); };
  M.mount(own, { rack, hand, keys: keysOf(track, face, el), plain: true }); el.append(numbers, files(face, rack)); const list = LF().list(numbers, track, face, hand, { id: ID, groups: GROUPS });
  return { see: t => { M.see(t || root.performance.now()); list.see(t); }, stop: () => { rack.done(); rack.stop(); list.stop(); M.stop(); } };
}
const inside = '<div class="sx-in"></div>';
root.S88Classics.define('sextant', { made: true, face: 'geo', w: W, h: H, ink: '#1d2126', controls: [], tick: live(false), more,
  body: (P, face) => P.plate(0, 0, W, H, '#c9bfae', 'paint', 6, 'cl-body') + still(face, W, H - 60, 56) + inside + NEAR.map(([x, y, w, h]) => `<i class="dm-region" data-near aria-hidden="true" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`).join(''),
  small: { made: true, face: 'geo', w: THIN[0], h: THIN[1], ink: '#1d2126', controls: [], tick: live(true), more, lay: { phone: true }, body: (P, face) => P.plate(0, 0, THIN[0], THIN[1], '#c9bfae', 'paint', 6, 'cl-body') + still(face, THIN[0], THIN[2], 56) + inside } });
})(typeof window !== 'undefined' ? window : globalThis);

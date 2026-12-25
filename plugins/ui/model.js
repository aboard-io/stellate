// A modelled instrument's face: the instrument itself, where it is played and where its microphones are (ui/kit/model-pictures.js),
// from above and from the side, and its settings under it. The pictures are the controls: a hand on the hammer turns HAMMER.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const pg = root.S88Page, { h } = root.S88Plain, face = root.S88Face, X = root.S88ModelPictures, M = root.S88, of = pg.about.params, POLAR = [msg('plugin-hears-round'), msg('plugin-hears-heart'), msg('plugin-hears-eight')]; let low = null, mics = null, kind = '';
const patch = () => pg.song.tracks[0].patch, op = () => patch().ops[0], put = (path, v) => { let o = pg.song; for (const k of path.slice(0, -1)) o = o[k]; o[path[path.length - 1]] = v; };
/** the song's own number for parameter I at X */
const num = (s, x) => { const p = Math.max(0, Math.min(1, x)) * (s.t.length - 1), i = Math.min(s.t.length - 2, Math.floor(p)); return s.t[i] + (s.t[i + 1] - s.t[i]) * (p - i); };
const NS = 'http://www.w3.org/2000/svg', svg = side => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', 'mp'); e.setAttribute('data-mp', '0'); if (side) e.setAttribute('data-mp-side', ''); e.setAttribute('role', 'group'); return e; };
function change(fields) { // (the pictures' own command: some of the fields are parameters, and the shell finds them)
  const path = f => ['tracks', 0, 'patch', ...(Array.isArray(f) ? f : [f])]; for (const [f, v] of fields) put(path(f), v); pg.edit(fields.map(([f, v]) => [path(f), v]));
  of.forEach((q, i) => { const s = q.sets[0], hit = fields.find(([f]) => path(f).join() === s.path.join()); if (hit) { pg.p[i] = (hit[1] - s.t[0]) / (s.t[s.t.length - 1] - s.t[0]); show(i); } }); if (fields.some(([f]) => f === 'micPair' || f === 'micPattern')) pickMics(); }
let shown = []; const show = i => { for (const e of shown) if (e.param === i) e.sees(pg.p[i] * 1000); };
function pickMics() { const on = !!patch().micPair, C = root.S88Plain.choice; mics.replaceChildren(h('h4', null, msg('plugin-microphones')), C(msg('plugin-microphones'), [[0, msg('plugin-off')], [1, msg('plugin-on')]], on ? 1 : 0, () => X.mics(0)), C(msg('plugin-microphones-hear'), POLAR.map((n, i) => [i, n]), on ? patch().micPattern : -1, i => change([['micPair', 1], ['micPattern', i]]))); }
function settings() {
  const o = op(), words = M.kindFields(o), own = [], out = []; kind = o.type + ':' + o.wave;
  of.forEach((q, i) => { if (q.names) return; const f = q.field && words.find(w => w[0] === q.field); if (q.field && !f) return; const label = f ? f[1][0] + f[1].slice(1).toLowerCase() : q.name; (q.field ? own : out).push(pg.control(i, { k: q.field ? '' : q.name.toLowerCase(), label, about: f ? f[2] : q.name, with: { size: 'M', shape: 'cap' } })); });
  const play = of.findIndex(q => q.name === 'Play'), mod = (t, l) => h('section', { class: 'pc-mod' }, h('h4', null, t), h('div', { class: 'kn' }, l)); shown = [...own, ...out]; low.replaceChildren(mod(msg('plugin-the-instrument'), own), mod(msg('plugin-its-sound'), out)); if (play >= 0) low.lastChild.querySelector('h4').append(pg.choice(play));
}
Object.assign(face, {
  mount(el) { low = h('div', { class: 'sets' }); mics = h('div', { class: 'md-mics' }); el.append(h('div', { class: 'md pl' }, h('div', { class: 'md-pics' }, svg(), h('div', { class: 'md-side' }, svg(true), mics)), low)); X.host({ song: () => pg.song, command: (id, a) => { if (id === 'patch.set') change(a.fields); }, render() {} }); pickMics(); settings(); },
  opened() { if (!low) return; pickMics(); if (kind !== op().type + ':' + op().wave) settings(); },
  moved(i) { for (const s of of[i].sets) put(s.path, num(s, pg.p[i])); },
  tick() { X.tick(); },
});
})(window);

// A modelled instrument's face: the instrument itself, where it is played and where its microphones are (ui/kit/model-pictures.js),
// from above and from the side, and its settings under it. The pictures are the controls: a hand on the hammer turns HAMMER.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88ModelPictures' in w; }
if (!ready(win)) throw Error('Missing S88ModelPictures');
const root = win;
const msg = root.S88L10n.t;
const pg = root.S88Page, { h } = root.S88Plain, face = root.S88Face, X = root.S88ModelPictures, M = root.S88, of = pg.about.params, POLAR = [msg('plugin-hears-round'), msg('plugin-hears-heart'), msg('plugin-hears-eight')];
/** @type {HTMLElement} */
let low;
/** @type {HTMLElement} */
let mics;
let kind = '';
const patch = () => pg.song.tracks[0].patch, op = () => patch().ops[0], put = (/** @type {PlugPath} */ path, /** @type {unknown} */ v) => { let o = pg.song; for (const k of path.slice(0, -1)) o = Reflect.get(o, String(k)); Reflect.set(o,String(path.at(-1)),v); };
const NS = 'http://www.w3.org/2000/svg', svg = (/** @type {boolean} */ side) => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', 'mp'); e.setAttribute('data-mp', '0'); if (side) e.setAttribute('data-mp-side', ''); e.setAttribute('role', 'group'); return e; };
/** @param {[string|(string|number)[],number][]} fields */
function change(fields) { // (the pictures' own command: some of the fields are parameters, and the shell finds them)
  /** @type {PlugEdit[]} */
  const edits = fields.map(([f, v]) => [['tracks', 0, 'patch', ...(Array.isArray(f) ? f : [f])], v]); for (const [path, v] of edits) put(path, v); pg.edit(edits, null, pg.turned(pg.song));
  if (fields.some(([f]) => f === 'micPair' || f === 'micPattern')) pickMics(); }
function pickMics() { const on = !!patch().micPair, C = root.S88Plain.choice;
  mics.classList.toggle('off', !on); mics.replaceChildren(h('h4', null, msg('plugin-microphones')), C(msg('plugin-microphones'), [[0, msg('plugin-off')], [1, msg('plugin-on')]], on ? 1 : 0, () => X.mics(0)), C(msg('plugin-microphones-hear'), POLAR.map((n, i) => [i, n]), on ? patch().micPattern : -1, i => change([['micPair', 1], ['micPattern', i]]))); }
/** one module of its settings at a time: the first is the instrument's own and what matters most, and the rest are chosen by the heading */
let part = 0; const groups = [...new Set(of.map(q => q.group || ""))];
function settings() {
  const o = op(), words = M.kindFields(o);
  /** @type {HTMLElement[]} */
  const own = [];
  /** @type {HTMLElement[]} */
  const out = []; kind = o.type + ':' + o.wave;
  const few = (/** @type {PlugParam} */ q) => q.names && q.names.length <= 3 && !q.between, mine = [...of.entries()].map(/** @returns {[PlugParam,number]} */ ([i,q]) => [q,i]).filter(([q]) => q.group === groups[part]), small = mine.length > 9 ? 'S' : 'M', inner = (/** @type {PlugParam} */ q) => { const p = q.sets[0]?.path; return p && p[3] === 'ops' && p[4] === 0 && p.length === 6; };
  for (const [q, i] of mine) { if (few(q)) continue; const f = inner(q) && !part && words.find(w => w[0] === q.sets[0]?.path[5]); if (inner(q) && !part && !f) continue; const label = f ? f[1].charAt(0) + f[1].slice(1).toLowerCase() : q.name; (f ? own : out).push(pg.control(i, { k: f ? '' : q.name.toLowerCase(), label, about: f ? f[2] : q.name, with: { size: small, shape: 'cap', ...(f ? {icon:'dial'} : {}) } })); }
  const which = h('button', { type: 'button', class: 'pl-b part', 'aria-haspopup': 'menu', onclick: () => root.S88Plain.menu(which, groups.map((g, k) => ({ label: k ? g : msg('plugin-its-sound'), on: k === part, go: () => { part = k; settings(); } })), { label: msg('plugin-its-sound') }) }, part ? groups[part] : msg('plugin-its-sound'));
  const mod = (/** @type {string|HTMLElement} */ t, /** @type {HTMLElement[]} */ l) => h('section', { class: 'pc-mod' }, h('h4', null, t), h('div', { class: 'kn' }, l)), picks = mine.filter(([q]) => few(q)).map(([q, i]) => (part ? h('div', { class: 'few' }, h('b', null, q.name), pg.choice(i)) : pg.choice(i)));
  low.replaceChildren(...(part ? [] : [mod(msg('plugin-the-instrument'), own)]), mod(which, part ? [...out, ...picks] : out)); if (!part) low.lastElementChild?.querySelector('h4')?.append(...picks);
}
/** @type {PlugFace} */
const handlers = {
  mount(el) { low = h('div', { class: 'sets' }); mics = h('div', { class: 'md-mics' }); el.append(h('div', { class: 'md pl' }, h('div', { class: 'md-pics' }, svg(false), h('div', { class: 'md-side' }, svg(true), mics)), low)); X.host({ song: () => pg.song, command: (id, a) => { if (id === 'patch.set') change(a.fields); }, render() {} }); pickMics(); settings(); },
  opened() { if (!low) return; pickMics(); if (kind !== op().type + ':' + op().wave) settings(); },
  moved(i) { for (const s of pg.param(i).sets) put(s.path, root.S88PluginMoves.value(pg.param(i), s, Number(pg.p[i]))); if (['micPair', 'micPattern'].includes(String(pg.param(i).sets[0]?.path[3]))) pickMics(); },
  tick() { X.tick(); },
};
Object.assign(face, handlers);
})(window);

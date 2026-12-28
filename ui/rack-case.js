// STELLATE 88: A EURORACK CASE ON THE RACK PAGE (docs/EURORACK.md). What ui/rack-studio.js shows for a rack that has a
// case: its rows to scale at so many HP, what each holds of its width, depth and current, a drawer of modules with their
// panels drawn, a module dragged into its place, the case's size, a module of your own written in SPL, and the rack saved
// or passed on as SPL. What a case is, and what may stand in it, is ui/os/core/rack-case.js. Defines window.S88CasePage.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const K = () => root.S88RackCase, R = () => root.S88Racks, H = () => root.S88Hosts, MC = () => root.S88Micro;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** the page's hooks, from ui/rack-studio.js: { state, rackNow, edit, addModule, panelHtml, say, lib, draw, song, mountRack, scale } */
let P = null;
const C = { open: '', q: '', group: '', shown: new Map(), watch: null, src: '', wrote: null, name: '', spl: '', scope: 0, kind: '', maker: '' };
const FX = () => root.S88RackFx, WF = () => root.S88WholeFace, WH = () => root.S88Wholes;

const GROUPS = ['WHOLE', 'VOICE', 'SOURCE', 'FILTER', 'SHAPE', 'EFFECT', 'CONTROL', 'SEQUENCE', 'RANDOM', 'MODEL', 'UTILITY', 'YOURS', 'CABINET', 'HUNDRED', 'MATRIX', 'WEST', 'SMALL'];
const NAMES = { get WHOLE() { return msg('rack-whole-instruments'); }, VOICE: 'Voices', SOURCE: 'Oscillators', FILTER: 'Filters', SHAPE: 'Shapers', get EFFECT() { return msg('rack-fx-effects'); }, CONTROL: 'Control', SEQUENCE: 'Sequence', RANDOM: 'Random', MODEL: 'Models', UTILITY: 'Utility', YOURS: 'Yours', CABINET: 'Cabinet', HUNDRED: 'Hundred', MATRIX: 'Matrix', WEST: 'West', SMALL: S88L10n.t('ui-rack-case-small-rack-notice') };
const PLATES = { VOICE: '#25211d', SOURCE: '#d9dce2', FILTER: '#22304a', SHAPE: '#b8432f', EFFECT: '#27406b', CONTROL: '#e8e2d2', SEQUENCE: '#1d2126', RANDOM: '#5a4a78', MODEL: '#8a5a33', UTILITY: '#9aa0a8', YOURS: '#1f5c4a' };
/** the maker's shelf of a module that says no other: [what its library's name begins with, the shelf] */
const FAMILIES = [['own', 'YOURS'], ['cabinet', 'CABINET'], ['hundred', 'HUNDRED'], ['matrix', 'MATRIX'], ['west', 'WEST'], ['east', 'SMALL']];
const familyOf = name => (FAMILIES.find(([k]) => String(name).startsWith(k)) || ['', ''])[1];
const groupOf = d => (d.group && GROUPS.includes(d.group) ? d.group : familyOf(d.lib) || 'UTILITY');
const titleOf = d => d.title.replace(/^(EURO|CABINET|MATRIX|WEST(?= \d{3} )) /, '');
/** the whole instruments there are, for a rack that takes one: a case, or a rack that is one (a cabinet has its own modules) */
const wholes = g => (!g || !g.case && !WH().list(g).length ? [] : WH().ALL.map(w => ({ lib: 'whole', fn: w.id, whole: w.id, title: w.title, group: 'WHOLE', about: w.machine ? msg('rack-tracks-about-' + w.id) : (P.state.data.racks.find(r => r.id === w.rack) || {}).about || '' })));
/** in a case, or about to be: what is put beside a whole instrument stands in one with it */
const encased = g => !!(g && (g.case || WH().list(g).length && !g.matrix));
/** every module there is: the catalogue's and, for a case, its own and every effect (os/core/rack-fx.js) */
const defs = g => (!encased(g) ? P.state.data.modules || [] : wholes(g).concat(P.state.data.modules || []).filter(d => d.lib !== 'east').concat([...new Set(Object.values((g && g.case && g.case.own) || {}))].flatMap(src => K().own(src).defs)).concat(P.song ? FX().defs(P.song()) : FX().defs()));
/** the shelves of the effects, in their order, as words */
const SHELF = {
  space: () => msg('rack-fx-kind-space'), echo: () => msg('rack-fx-kind-echo'), modulation: () => msg('rack-fx-kind-modulation'),
  drive: () => msg('rack-fx-kind-drive'), dynamics: () => msg('rack-fx-kind-dynamics'), filter: () => msg('rack-fx-kind-filter'),
  pitch: () => msg('rack-fx-kind-pitch'), rhythm: () => msg('rack-fx-kind-rhythm'), wear: () => msg('rack-fx-kind-wear'),
  spectral: () => msg('rack-fx-kind-spectral'), string: () => msg('rack-fx-kind-string'), yours: () => msg('rack-fx-kind-yours'),
};
const shelf = k => (SHELF[k] ? SHELF[k]() : k);
const shelfAt = d => (d.kind ? FX().KINDS.findIndex(k => k[0] === d.kind) + 1 || 99 : 0);
const keyOf = d => d.lib + '/' + d.fn + '/' + d.title + (d.src ? '/' + d.src.length + d.src.slice(-60) : '');

/** the look of a module in a case: the case's own metal or, where each is painted as its maker had it, its own plate. TRIM is
 * the colour of the line under its name: its own, or its group's where that would not be seen */
const channels = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const luma = c => { const [r, g, b] = channels(c).map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const TRIMS = { VOICE: '#c8452f', SOURCE: '#1f62c4', FILTER: '#2f6fc0', SHAPE: '#b8432f', EFFECT: '#4a78c4', CONTROL: '#1f8a5c', SEQUENCE: '#ee6a1f', RANDOM: '#8f78d8', MODEL: '#a8642e', UTILITY: '#7d858e', YOURS: '#e3b21c' };
function look(base, place) {
  const paint = (place && place.plate) || PLATES[place && place.group] || '', c = paint ? channels(paint) : [], grey = paint && Math.max(...c) - Math.min(...c) < 26, trim = grey || !paint ? TRIMS[place && place.group] || TRIMS.UTILITY : paint;
  if (base.paint !== 'own' || !paint || grey && luma(paint) > 0.2) return { ...base, trim };
  const light = luma(paint) > 0.2; return { ...base, metal: 'satin', plate: paint, ink: light ? '#15181c' : '#f4f1ea', trim: '' };
}

// ======================================================================= the case
const METERS = [['hp', 'HP', ''], ['depth', 'Depth', ' mm'], ['plus', '+12 V', ' mA'], ['minus', '−12 V', ' mA'], ['five', '+5 V', ' mA']];
function meters(u, c, r) {
  if (r >= c.rows) return `<div class="rc-use is-over"><b>No room in the case</b></div>`;
  return `<div class="rc-use" data-rc-use="${r}">${c.rows > 1 ? `<span>${msg('rack-case-row', { row: r + 1 })}</span>` : ''}${METERS.filter(([k]) => k !== 'five' || u.five).map(([k, name, unit]) => `<span class="${u.over.includes(k) ? 'is-over' : ''}">${name} <b>${u[k]}</b> of ${c[k]}${unit}<i><u style="width:${clamp(100 * u[k] / c[k], 0, 100).toFixed(0)}%"></u></i></span>`).join('')}</div>`;
}
/** the rows, each module at its HP; GROUP(items) takes what can change by itself (ui/kit/keep.js) @param {any} g @param {any} rack @param {any} group */
function rails(g, rack, group) {
  const at = K().places(g), use = K().usage(g), c = g.case, HP = K().HP, w = Math.round(c.hp * HP), base = R().lookOf(g, 'east');
  const wh = new Map(P.state.wholes.map(q => [q.name, q]));
  const one = (p, r) => {
    const m = rack.modules.find(q => q.name === p.name), whole = wh.get(p.name), left = `style="left:${(p.x * HP).toFixed(2)}px"`;
    if (whole) return `<div class="rc-at is-whole" ${left}>${WF().html(whole, P.faceOf(whole))}</div>`;
    return m ? `<div class="rc-at" ${left}>${P.panelHtml(m, look(base, p), { at: p.x + r * 7, stripe: look(base, p).trim })}</div>` : '';
  };
  const row = (list, r) => `<div class="rk-rail rc-rail${r >= c.rows ? ' is-out' : ''}" data-rk-row="${r}" style="width:${w}px">${
    group(list.map(p => [p.name, one(p, r), wh.has(p.name) ? WF().from(wh.get(p.name)) : '']).filter(q => q[1]))}</div>`;
  return at.rows.map(row).join('') + `<div class="rc-feet" style="width:${w}px">${group(at.rows.map((_, r) => ['row ' + r, meters(use[r], c, r)]))}</div>`;
}

// ======================================================================= the drawer
function drawer(g) {
  // (a rack that is no case has the list of modules only, and it opens at those of the rack's own maker)
  if (!g.case && C.open !== 'modules') return '';
  const maker = encased(g) ? '' : familyOf(P.state.rack);
  if (C.maker !== maker) { C.maker = maker; C.group = maker; C.kind = ''; }
  if (C.open === 'case') return caseHtml(g); if (C.open === 'write') return writeHtml(); if (C.open === 'spl') return P.state.only ? '' : splHtml(); if (C.open !== 'modules') return '';
  const have = new Set(defs(g).map(groupOf));
  return `<aside class="rc-drawer" aria-label="${esc(msg('rack-case-modules'))}"><div class="rc-find"><input type="search" data-rc-q placeholder="Find a module" aria-label="Find a module" value="${esc(C.q)}">${g.case ? '<button type="button" data-rc-act="write">New</button>' : ''}</div>
    <div class="rc-groups">${['', ...GROUPS.filter(k => have.has(k))].map(k => `<button type="button" data-rc-group="${k}" aria-pressed="${C.group === k}">${k ? NAMES[k] : 'All'}</button>`).join('')}</div><div class="rc-list">${cards(g)}</div></aside>`;
}
/** the effects' shelves to choose from, over their cards, and the name of each shelf before its first */
const shelves = have => `<div class="rc-kinds rc-groups">${['', ...FX().KINDS.map(k => k[0]), 'yours'].filter(k => !k || have.has(k)).map(k =>
  `<button type="button" data-rc-kind="${k}" aria-pressed="${C.kind === k}">${esc(k ? shelf(k) : msg('rack-fx-every-kind'))}</button>`).join('')}</div>`;
function cards(g) {
  const effects = C.group === 'EFFECT', every = defs(g); let last = '';
  const named = d => (words.length && words.every(w => titleOf(d).toLowerCase().includes(w)) ? 0 : 1); // (a module of that name before one that only mentions it)
  const words = C.q.toLowerCase().split(/\s+/).filter(Boolean), list = every.map((d, i) => ({ d, i })).filter(({ d }) => (!C.group || groupOf(d) === C.group) && (!effects || !C.kind || words.length || d.kind === C.kind) && words.every(w => (titleOf(d) + ' ' + d.about + ' ' + (NAMES[groupOf(d)] || '') + (d.kind ? ' ' + shelf(d.kind) : '')).toLowerCase().includes(w)))
    .sort((a, b) => named(a.d) - named(b.d) || GROUPS.indexOf(groupOf(a.d)) - GROUPS.indexOf(groupOf(b.d)) || shelfAt(a.d) - shelfAt(b.d));
  const head = d => { if (!d.kind || d.kind === last || words.length) return ''; last = d.kind; return `<h3 class="rc-kind">${esc(shelf(d.kind))}</h3>`; };
  return (effects && !words.length ? shelves(new Set(every.map(d => d.kind))) : '') + list.map(({ d, i }) => `${head(d)}<button type="button" class="rc-card" data-rc-def="${i}" title="${esc(d.about)}"><b>${esc(titleOf(d))}</b><span class="rc-facts"></span><span class="rc-pic"></span><small>${esc(d.about.split('. ')[0].replace(/\.$/, ''))}</small></button>`).join('') || '<p class="rc-none">No module has that in its name</p>';
}
/** a module's panel and what it takes, made once by its own function in a case of its own */
function shown(d) {
  const key = keyOf(d); if (!C.shown.has(key)) C.shown.set(key, (async () => {
    if (d.whole) { const w = WH().get(d.whole), x = await WF().build(w, { read: P.fetchText, lib: P.lib }), s = WH().size(w); return { ...x, name: x.face.name, whole: w, hp: s.hp, tall: s.h }; }
    const g0 = { nodes: [{ id: 'in', type: 'IN', x: 0, y: 0, p: {} }, { id: 'out', type: 'OUT', x: 0, y: 0, p: {} }], wires: [], looks: [] }; K().start(g0, { rows: 1, hp: 208 });
    const r = await R().addModule(g0, d, 0, P.lib); if (!r.ok) return { error: r.error };
    const p = K().places(r.graph).list.find(q => q.name === r.name); return { graph: r.graph, name: r.name, place: p, hp: p.hp };
  })().catch(e => ({ error: String(e && e.message || e) }))); return C.shown.get(key);
}
/** what the case in hand wears, for the modules in the drawer */
const LOOK = () => { const now = P.rackNow(); return R().lookOf(now && now.graph, 'east'); };
const inert = html => html.replace(/<button /g, '<span ').replace(/<\/button>/g, '</span>').replace(/ (tabindex|data-rk-[a-z]+|data-wh-[a-z]+|role|aria-[a-z]+|id)="[^"]*"/g, '');
function picture(x) {
  if (x.whole) return inert(WF().html(x.face, P.faceOf(x.face)));
  const was = P.state.types, sel = P.state.sel; P.state.types = new Map(x.graph.nodes.map(n => [n.id, n.type])); P.state.sel = '';
  const m = K().faces(x.graph).modules.find(q => q.name === x.name), now = P.rackNow();
  // (in a case it wears the case's look; elsewhere its maker's, as it will in the rack)
  const w = now && !encased(now.graph) ? R().lookOf(now.graph, root.S88RackFaces.styleOf(m)) : look(LOOK(), x.place);
  try { return inert(P.panelHtml(m, w, { at: x.name.length, stripe: w.trim })); } finally { P.state.types = was; P.state.sel = sel; }
}
const facts = p => `${p.hp} HP · ${p.depth} mm · ${p.plus} mA`;
/** the cards on the screen get their panels as they come into it */
function look1() {
  if (C.watch) C.watch.disconnect(); C.watch = null; const el = P.state.el, list = el && el.querySelector('.rc-list'); if (!list) return; const now = P.rackNow(), all = defs(now && now.graph);
  const fill = async b => { const d = all[Number(b.dataset.rcDef)], x = d && await shown(d); if (!x || !b.isConnected) return; const pic = b.querySelector('.rc-pic'); if (x.error) { pic.textContent = x.error; return; } if (encased(now.graph)) b.querySelector('.rc-facts').textContent = (x.whole ? msg('rack-whole-size', { hp: x.hp, rows: x.whole.rows }) : facts(x.place)) + (d.heavy ? ' · ' + msg('rack-fx-heavy') : ''); const w = x.hp * K().HP, s = Math.min(0.46, (b.clientWidth - 12) / w); pic.style.height = Math.round((x.tall || K().H) * s) + 'px'; pic.innerHTML = `<span class="rc-mini is-small" aria-hidden="true" style="width:${w}px;transform:scale(${s.toFixed(3)})">${picture(x)}</span>`; };
  root.S88Parts.show(list); C.watch = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { C.watch.unobserve(e.target); fill(e.target); } }), { root: list, rootMargin: '200px' });
  list.querySelectorAll('.rc-card').forEach(b => C.watch.observe(b));
}

// ---- the case's size
const FIELDS = [['rows', 'Rows', ''], ['hp', 'Width', 'HP'], ['depth', 'Depth', 'mm'], ['plus', '+12 V', 'mA'], ['minus', '−12 V', 'mA'], ['five', '+5 V', 'mA']];
function caseHtml(g) {
  const c = g.case, is = q => FIELDS.every(([k]) => q[k] === c[k]);
  return `<aside class="rc-drawer" aria-label="Case"><div class="rc-cases">${K().CASES.map((q, i) => `<button type="button" data-rc-case="${i}" aria-pressed="${is(q)}"><i style="width:${Math.round(q.hp / 1.6)}px;height:${q.rows * 13}px;--n:${q.rows}">${'<u></u>'.repeat(q.rows)}</i><b>${q.name}</b><small>${q.rows} × ${q.hp} HP, ${q.depth} mm</small></button>`).join('')}</div>
    <div class="rc-fields">${FIELDS.map(([k, name, unit]) => { const [lo, hi] = K().SIZES[k]; return `<label>${name}<input type="number" min="${lo}" max="${hi}" value="${c[k]}" data-rc-size="${k}"><span>${unit}</span></label>`; }).join('')}</div></aside>`;
}

// ---- a module of your own
const FIRST = `use "euro"

# @module TWO TONE
# A sine and a square an octave under it, balanced by BLEND.
def twotone(r, name)
  let m = unit(r, name, "SOURCE", 25, 40, 30, "#1f5c4a")
  let hz = pitched(m, 1, 5)
  let low = two(m, "low", "Cx", hz, pot(m, "sub", "UNDER", 0.5, "x", 0.125, 1))
  let a = node(m, "a", "VCO", {}, {}, {})
  let b = node(m, "b", "VCO", {}, {}, {})
  wire(hz, a, 0)
  wire(low, b, 0)
  let x = node(m, "mix", "MIX", {}, {}, {x: "BLEND"})
  dialed(x, "x", 0.4, "%", 0, 100)
  design.wire from=a out=2 to=x in=0
  design.wire from=b out=1 to=x in=1
  let o = level(m, "out", x, "OUT", 0.8)
  return {out: jack(o, 0)}
end
`;
function writeHtml() {
  return `<aside class="rc-drawer is-wide" aria-label="A module of your own"><div class="rc-find"><b>A module in SPL</b><button type="button" data-rc-act="modules">Back</button></div><textarea data-rc-src spellcheck="false" aria-label="The module's SPL">${esc(C.src || FIRST)}</textarea><div class="rc-made"><span class="rc-pic"></span><span class="rc-facts"></span></div><div class="rc-find"><button type="button" data-rc-act="put" ${C.wrote ? '' : 'disabled'}>Add to the case</button></div></aside>`;
}
/** the source as it stands: its first module's panel, drawn from what it declares */
async function wrote() {
  const el = P.state.el, t = el && el.querySelector('[data-rc-src]'); if (!t) return; C.src = t.value; C.wrote = null; const src = C.src, o = K().own(src), x = o.error ? { error: o.error } : await shown(o.defs[0]); if (C.src !== src) return;
  const box = P.state.el.querySelector('.rc-made'); if (!box) return; const pic = box.querySelector('.rc-pic'), f = box.querySelector('.rc-facts'), put = P.state.el.querySelector('[data-rc-act="put"]');
  if (x.error) { f.textContent = x.error; f.classList.add('is-bad'); put.disabled = true; return; }
  f.classList.remove('is-bad'); f.textContent = facts(x.place); const w = x.hp * K().HP; pic.style.width = Math.round(w * 0.6) + 'px'; pic.style.height = Math.round(K().H * 0.6) + 'px'; pic.innerHTML = `<span class="rc-mini is-small" aria-hidden="true" style="width:${w}px;transform:scale(0.6)">${picture(x)}</span>`; C.wrote = o.defs; put.disabled = false;
}

// ---- the whole rack as SPL, and by name
function splHtml() {
  const mine = H().saved().filter(p => p.id === 'rack');
  return `<aside class="rc-drawer is-wide" aria-label="Save and share"><div class="rc-find"><input data-rc-name aria-label="Name" value="${esc(C.name || P.rackNow().entry.name)}"><button type="button" data-rc-act="save">Save</button></div>${mine.length ? `<div class="rc-saved">${mine.map((p, i) => `<button type="button" data-rc-load="${i}">${esc(p.name)}</button>`).join('')}</div>` : ''}<textarea data-rc-spl spellcheck="false" aria-label="This rack as SPL">${esc(C.spl)}</textarea><div class="rc-find"><button type="button" data-rc-act="copy">Copy</button><button type="button" data-rc-act="use">Use this SPL</button></div></aside>`;
}

// ======================================================================= where to begin: the patches and the empty cases
function start(patches) {
  return `<div class="rc-start"><h2>Patches</h2><div class="rc-begin">${patches.map(p => `<button type="button" data-rc-patch="${esc(p.id)}"><b>${esc(p.title)}</b><small>${esc(p.about)}</small></button>`).join('')}</div>
    <h2>Empty cases</h2><div class="rc-begin">${K().CASES.map((q, i) => `<button type="button" data-rc-empty="${i}"><b>${q.name}</b><small>${q.rows} × ${q.hp} HP</small></button>`).join('')}</div></div>`;
}

// ======================================================================= scopes
/** what goes into each SCOPE, drawn: the patch run by the core's own machine for as long as its TIME says, on the note held or the A below the middle */
function scopes() {
  const now = P.rackNow(), el = P.state.el; if (!now || !now.graph.case || !el) return;
  for (const n of now.graph.nodes.filter(q => q.id.endsWith('.tap') && q.type === 'GAIN')) {
    const mod = el.querySelector(`.rc-at [data-rk-module="${CSS.escape(n.mod)}"] .rk-body`); if (!mod) continue; let cv = mod.querySelector('canvas'); if (!cv) { cv = document.createElement('canvas'); cv.className = 'rc-scope'; mod.appendChild(cv); }
    const w = cv.width = 100, h = cv.height = 180, x = cv.getContext('2d'); x.fillStyle = '#07130d'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1d4a35'; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
    if (!now.graph.wires.some(q => q.to === n.id)) continue;
    try {
      const g = JSON.parse(JSON.stringify(now.graph)), out = g.nodes.find(q => q.type === 'OUT').id; g.wires = g.wires.filter(q => q.to !== out); R().wire(g, MC().NODES, { from: n.id, out: 0, to: out, in: 0 });
      const e = R().entry(g, 'SCOPE'); if (!e.wave) continue; const tm = now.graph.nodes.find(q => q.id === n.id.replace(/tap$/, 'time')), ms = clamp(Number(tm && tm.p.v) || 20, 2, 1000), key = P.state.key || 57, hz = 440 * Math.pow(2, (key - 69) / 12), rate = 48000, bpm = P.song().bpm || 120, lead = Math.round(rate * 0.06), N = lead + Math.round(rate * ms / 1000), ph = new Float32Array(N); for (let i = 0; i < N; ++i) ph[i] = (i * hz / rate) % 1;
      const m = MC().machine(e.wave, rate / hz, { note: key, running: true }), y = m.run(ph, ph, [0, 50, 50, 50], bpm, 0, bpm / 15 / rate).L; let from = lead; for (let i = 1; i < lead; ++i) if (y[i - 1] <= 0 && y[i] > 0) from = i;
      const n2 = N - lead; x.strokeStyle = '#62f2a2'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < n2; ++i) { const v = clamp(y[from + i] || 0, -1.2, 1.2); x[i ? 'lineTo' : 'moveTo'](i / n2 * w, h / 2 - v * h * 0.4); } x.stroke();
    } catch (_) { /* a patch the core's machine does not run: the line stays flat */ }
  }
}

// ======================================================================= the hands
const spotAt = (e, hp, off = 0) => { const far = r => { const b = r.getBoundingClientRect(); return Math.max(b.top - e.clientY, e.clientY - b.bottom, (b.left - e.clientX) / 3, (e.clientX - b.right) / 3, 0); }, rail = [...P.state.el.querySelectorAll('.rc-rail')].filter(r => far(r) <= 20).sort((a, c) => far(a) - far(c))[0]; if (!rail) return null; const b = rail.getBoundingClientRect(), s = b.width / rail.offsetWidth, g = P.rackNow().graph; return { rail, row: Number(rail.dataset.rkRow), x: clamp(Math.round(((e.clientX - b.left) / s - off) / K().HP), 0, Math.max(0, g.case.hp - hp)), s }; };
function mark(spot, hp) {
  const box = P.state.el.querySelector('.rk-case'); if (!box) return; let m = box.querySelector('.rc-mark'); if (!spot) { if (m) m.remove(); return; }
  if (!m || m.parentElement !== spot.rail) { if (m) m.remove(); m = document.createElement('div'); m.className = 'rc-mark'; spot.rail.appendChild(m); } m.style.left = spot.x * K().HP + 'px'; m.style.width = hp * K().HP + 'px'; m.dataset.x = spot.x;
}
/** a press that becomes a drag: MOVE at each step, DROP at its end, TAP when it never moved */
function drag(ev, { move, drop, tap }) {
  const at = { x: ev.clientX, y: ev.clientY }, id = ev.pointerId; let on = false;
  const go = e => { if (e.pointerId !== id) return; if (!on && Math.hypot(e.clientX - at.x, e.clientY - at.y) < 6) return; on = true; e.preventDefault(); move(e); };
  const end = e => { if (e.pointerId !== id) return; for (const [k, f] of [['pointermove', go], ['pointerup', end], ['pointercancel', stop]]) document.removeEventListener(k, f); mark(null); if (on) drop(e); else tap(); };
  const stop = e => { if (e.pointerId !== id) return; on = false; for (const [k, f] of [['pointermove', go], ['pointerup', end], ['pointercancel', stop]]) document.removeEventListener(k, f); mark(null); P.draw(); };
  document.addEventListener('pointermove', go, { passive: false }); document.addEventListener('pointerup', end); document.addEventListener('pointercancel', stop);
}
/** a module by its title: picked by a tap, carried to another HP by a drag */
function dragModule(ev, b) {
  const name = b.dataset.rkTitle, g = P.rackNow().graph, m = K().places(g).list.find(q => q.name === name), card = b.closest('.rc-at'), r = card.getBoundingClientRect(), s = r.width / card.offsetWidth, off = (ev.clientX - r.left) / s; if (!m) return; let spot = null;
  drag(ev, { move: e => { card.style.transform = `translate(${(e.clientX - ev.clientX) / s}px,${(e.clientY - ev.clientY) / s}px)`; card.classList.add('is-held'); P.stale(card); spot = spotAt(e, m.hp, off); mark(spot && spot.row < g.case.rows ? spot : null, m.hp); },
    drop: () => { if (!spot || spot.row >= g.case.rows) { P.draw(); return; } put(name, spot.row, spot.x); }, tap: () => { P.state.sel = P.state.sel === name ? '' : name; P.draw(); P.spent({ x: ev.clientX, y: ev.clientY }); } });
}
const put = (name, row, x) => { if (!P.edit('MOVE ' + name, 'rack.move', { name, row, x }, `${name} at row ${row + 1}, HP ${x + 1}`)) { P.say(msg('rack-case-row-full',{row:row+1,name}), true); P.draw(); } };
/** a module from the drawer: tapped, it goes where there is room; dragged, where it is let go */
function dragCard(ev, b) {
  const d = defs(P.rackNow().graph)[Number(b.dataset.rcDef)]; let ghost = null, spot = null, hp = 8; shown(d).then(x => { if (x.hp) hp = x.hp; }); const touch = ev.pointerType === 'touch';
  if (touch) return; // (a finger scrolls the list; a tap on it adds: the click)
  ev.preventDefault();
  drag(ev, { move: e => { if (!ghost) { ghost = document.createElement('div'); ghost.className = 'rc-ghost'; ghost.textContent = titleOf(d); document.body.appendChild(ghost); } ghost.style.transform = `translate(${e.clientX + 8}px,${e.clientY + 8}px)`; spot = spotAt(e, hp, hp * K().HP / 2); mark(spot && spot.row < P.rackNow().graph.case.rows ? spot : null, hp); },
    drop: () => { if (ghost) ghost.remove(); if (spot) P.addModule(d, spot); }, tap: () => P.addModule(d) });
}
/** the module picked, by the bar's arrows or the keyboard's */
function shift(way) {
  const n = P.state.sel, m = K().places(P.rackNow().graph).list.find(q => q.name === n); if (!m) return;
  put(n, m.row + (way === 'up' ? -1 : way === 'down' ? 1 : 0), m.x + (way === 'left' ? -1 : way === 'right' ? 1 : 0));
}

const toggle = k => { C.open = C.open === k ? '' : k; if (C.open === 'spl') C.spl = root.S88Hosts.write(P.song(), P.state.track); P.draw(); };
const ACTS = {
  modules: () => { C.open = C.open === 'write' ? 'modules' : C.open === 'modules' ? '' : 'modules'; P.draw(); }, case: () => toggle('case'), spl: () => toggle('spl'), write: () => { C.open = 'write'; P.draw(); },
  put: async () => { if (C.wrote) { C.open = 'modules'; for (const d of C.wrote) await P.addModule(d); } },
  save: () => { const i = P.state.el.querySelector('[data-rc-name]'), name = i.value.trim().slice(0, 24); if (!name) { i.focus(); return; } C.name = name; const no = H().save(P.song(), P.state.track, name); P.say(no || msg('rack-case-saved',{name}), !!no); P.draw(); },
  copy: async () => { try { await navigator.clipboard.writeText(P.state.el.querySelector('[data-rc-spl]').value); P.say(msg('rack-case-copied')); } catch (_) { P.say(msg('rack-case-this-browser-does-not-let-a'), true); } },
  use: async () => { const src = P.state.el.querySelector('[data-rc-spl]').value; use(src); },
};
async function use(src) {
  const d = await root.S88Hosts.read(src); if (d.error) { P.say(d.error, true); return; } if (d.data.id !== 'rack') { P.say(msg('rack-case-that-is-a-studio-not-a'), true); return; }
  const no = root.S88Hosts.presetOps(P.song(), P.state.track, d.data).error; if (no) { P.say(no, true); return; }
  root.S88C.exec('instrument.put', { t: P.state.track, data: d.data }, { label: S88L10n.t('ui-rack-case-rack-value-label', { value: String((d.data.name || '')) }) }); C.name = d.data.name || ''; P.state.sel = ''; P.say(''); if (C.open === 'spl') C.spl = root.S88Hosts.write(P.song(), P.state.track); P.draw();
}
async function begin(i) { const q = K().CASES[i]; if (await P.mountRack('eurorack-empty', { fresh: true })) { P.edit('CASE', 'rack.case', { size: q }); C.open = 'modules'; P.draw(); } }

function bind(el, page) {
  P = page; if (el._rcBound) return; el._rcBound = true; let typing = 0;
  el.addEventListener('pointerdown', ev => { if (ev.button > 0) return; const b = ev.target.closest('.rc-card'); if (b && P.rackNow().graph.case) dragCard(ev, b); });
  el.addEventListener('click', ev => {
    const q = s => ev.target.closest(s), act = q('[data-rc-act]'), grp = q('[data-rc-group]'), kind = q('[data-rc-kind]'), card = q('.rc-card'), cs = q('[data-rc-case]'), ld = q('[data-rc-load]'), pt = q('[data-rc-patch]'), em = q('[data-rc-empty]');
    if (act) {
      const k = act.dataset.rcAct, over = P.state.side, wasMore = P.state.more;
      P.state.side = '';
      if (['modules', 'case', 'spl'].includes(k)) P.state.more = false;
      if (over && C.open === k) P.draw(); else ACTS[k]();
      if (wasMore && !P.state.more) P.backMore?.();
    }
    else if (grp) { C.group = grp.dataset.rcGroup; C.kind = ''; P.draw(); }
    else if (kind) { C.kind = kind.dataset.rcKind; P.draw(); }
    else if (card && (ev.detail === 0 || ev.pointerType === 'touch' || !P.rackNow().graph.case)) P.addModule(defs(P.rackNow().graph)[Number(card.dataset.rcDef)]);
    else if (cs) P.edit('CASE', 'rack.case', { size: K().CASES[Number(cs.dataset.rcCase)] }, K().CASES[Number(cs.dataset.rcCase)].name);
    else if (ld) use(H().saved().filter(p => p.id === 'rack')[Number(ld.dataset.rcLoad)].src);
    else if (pt) P.mountRack(pt.dataset.rcPatch, { fresh: true });
    else if (em) begin(Number(em.dataset.rcEmpty));
  });
  el.addEventListener('input', ev => {
    if (ev.target.matches('[data-rc-q]')) {
      // (words are looked for on every shelf; a shelf pressed after that narrows what they found)
      C.q = ev.target.value; C.group = ''; C.kind = '';
      el.querySelectorAll('[data-rc-group]').forEach(b => b.setAttribute('aria-pressed', String(!b.dataset.rcGroup)));
      const l = el.querySelector('.rc-list'); l.innerHTML = cards(P.rackNow().graph); look1();
    }
    else if (ev.target.matches('[data-rc-src]')) { clearTimeout(typing); typing = setTimeout(wrote, 250); }
    else if (ev.target.matches('[data-rc-name]')) C.name = ev.target.value;
  });
  el.addEventListener('change', ev => { const s = ev.target.closest('[data-rc-size]'); if (s) P.edit('CASE', 'rack.case', { size: { [s.dataset.rcSize]: Number(s.value) } }); });
  el.addEventListener('keydown', ev => {
    // (Enter in the words to find puts in the first that has them)
    if (ev.key === 'Enter' && ev.target.matches('[data-rc-q]')) { ev.preventDefault(); if (C.q.trim()) el.querySelector('.rc-list .rc-card')?.click(); return; }
    if (!P.state.sel || !P.rackNow() || !P.rackNow().graph.case || !/^Arrow/.test(ev.key) || !ev.target.closest('.rk-title')) return;
    ev.preventDefault(); ev.stopPropagation(); shift(ev.key.slice(5).toLowerCase());
  });
}
/** after each drawing of the page; KEPT, the list of modules is still the one that was there */
function drawn(kept = false) { if (!kept) look1(); if (C.open === 'write') wrote(); clearTimeout(C.scope); C.scope = setTimeout(scopes, 60); }
/** the bar's own buttons; ONLY limits to a subset of keys */
const buttons = (only = null) => [['modules', msg('rack-case-modules')], ['case', msg('rack-case-case')], ['spl', msg('rack-case-save')]]
  .filter(([k]) => (k !== 'spl' || !P.state.only) && (!only || only.includes(k)))
  .map(([k, name]) => [k, name, !P.state.side && (C.open === k || k === 'modules' && C.open === 'write')])
  .map(([k, name, on]) => `<button type="button" class="pl-b" data-rc-act="${k}" aria-pressed="${on}">${name}</button>`)
  .join('');
/** how much of a voice the patch takes */
const engine = e => { const n = e.wave.code.length; return `<span class="rc-voice" title="What a voice of the engine can hold">Voice <b>${n}</b> of 512<i><u style="width:${clamp(n / 5.12, 0, 100).toFixed(0)}%"></u></i></span>`; };
root.S88CasePage = { look, rails, drawer, start, bind, drawn, buttons, engine, dragModule, shift, scopes, state: C, shown };
})(typeof window !== 'undefined' ? window : globalThis);

// What both racks are worked with (SYS > RACK: ui/eurorack-studio.js, ui/rack-studio.js): the pictures of a module and of a
// patch, the window they are picked in, and the keyboard's way round the jacks.
//
//   S88RackKit.pick({title, source, value, pick(item)})   the picker (ui/kit/picker.js) in a window; Escape closes it
//   S88RackKit.jacks(host, {module, jack})                one Tab stop a module; the arrows go to the nearest jack that way,
//                                                         across the whole rack. Call .rove() after the page is drawn again.
//   S88RackKit.keep(host, attrs)                          remembers the control the keyboard is on; call what it returns
//                                                         after a redraw and the focus is back
// The sources: "rack-modules", "rack-patches" (the Eurorack), "cabinet-modules", "cabinet-patches".
(function (root) {
'use strict';
const K = root.S88Kit, doc = root.document;
if (!K || !doc) return;
const { h } = K;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SIG = { audio: '#E52521', cv: '#FFB800', trig: '#00C2FF', pulse: '#3F8CFF' };
const n1 = v => Number(v.toFixed(1));

// ======================================================================= pictures
const svg = (w, H, body, big) => '<svg viewBox="0 0 ' + w + ' ' + H + '"' + (big ? ' width="100%"' : ' width="' + w + '" height="' + H + '"') + ' preserveAspectRatio="xMidYMid meet">' + body + '</svg>';
const box = (x, y, w, H, fill, more = '') => '<rect x="' + n1(x) + '" y="' + n1(y) + '" width="' + n1(w) + '" height="' + n1(H) + '" fill="' + fill + '"' + more + '/>';
const cable = (a, b, col, wide, sag) => { const d = 'M' + n1(a.x) + ',' + n1(a.y) + 'Q' + n1((a.x + b.x) / 2) + ',' + n1(Math.max(a.y, b.y) + sag) + ' ' + n1(b.x) + ',' + n1(b.y);
  return '<path d="' + d + '" fill="none" stroke="#000" stroke-width="' + n1(wide * 1.9) + '"/><path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + wide + '"/>'; };

/** one panel: a head, its knobs, its row of steps or faders, its jacks. p: {bg, head, ink, knobs, steps, ins, outs} */
function panel(x, y, w, H, p, k = 1) {
  const pad = 3 * k, r = 2.6 * k, out = [box(x, y, w, H, p.bg, ' stroke="#000" stroke-width="1"'), box(x, y, w, 3.5 * k, p.head)];
  const inner = w - pad * 2, row = (n, top, draw, least) => { const cols = Math.max(1, Math.min(n, Math.floor(inner / least))), step = inner / cols; for (let i = 0; i < n; i++) draw(x + pad + step * (i % cols + 0.5), top + Math.floor(i / cols) * least, step); return Math.ceil(n / cols) * least; };
  const jacks = p.ins + p.outs, cols = Math.max(1, Math.floor(inner / (6 * k))), jackH = Math.ceil(jacks / cols) * 6 * k;
  let top = y + 3.5 * k + 2.5 * k + r; const foot = y + H - jackH - 1 * k;
  const knobs = Math.min(p.knobs, Math.max(0, Math.floor((foot - top + r) / (7.4 * k))) * Math.max(1, Math.floor(inner / (7.4 * k))));
  if (knobs) top += row(knobs, top, (cx, cy) => { out.push('<circle cx="' + n1(cx) + '" cy="' + n1(cy) + '" r="' + n1(r) + '" fill="none" stroke="' + p.ink + '" stroke-width="' + k + '"/><path d="M' + n1(cx) + ',' + n1(cy) + 'l' + n1(r * 0.6) + ',' + n1(-r * 0.7) + '" stroke="' + p.ink + '" stroke-width="' + k + '"/>'); }, 7.4 * k);
  if (p.steps && foot - top > 4 * k) { const s = inner / p.steps, sh = Math.min(8 * k, foot - top - 1 * k); for (let i = 0; i < p.steps; i++) { const up = [0.9, 0.4, 0.65, 0.3, 0.8, 0.5, 1, 0.45][i % 8] * sh; out.push(box(x + pad + s * i + s * 0.15, foot - 1 * k - up, s * 0.7, up, p.head)); } }
  for (let i = 0; i < jacks; i++) { const cx = x + pad + (inner / Math.min(cols, jacks)) * (i % cols + 0.5), cy = foot + (Math.floor(i / cols) + 0.5) * 6 * k; out.push('<circle cx="' + n1(cx) + '" cy="' + n1(cy) + '" r="' + n1(1.9 * k) + '" fill="#000" stroke="' + (i < p.ins ? p.ink : p.head) + '" stroke-width="' + n1(1.1 * k) + '"/>'); }
  return out.join('');
}

// ---- the Eurorack's
const DSP = () => root.S88EurorackDsp;
const euroPanel = spec => ({ bg: spec.colorway.bg, head: spec.colorway.accent, ink: spec.colorway.ink, knobs: spec.params.length, steps: { dfam: 8, subh: 4, m32: 16, acid303: 16, tr808: 16 }[spec.type] || 0,
  ins: spec.jacks.filter(j => j.dir === 'in').length, outs: spec.jacks.filter(j => j.dir === 'out').length });
const specOf = type => Object.assign({ type }, DSP().MODULE_SPECS[type]);
function euroModule(type, big) { const p = euroPanel(specOf(type)); return big ? svg(264, 132, panel(12, 6, 240, 120, p, 2), true) : svg(120, 44, panel(1, 1, 118, 42, p, 1)); }
/** the modules of a rig side by side and its cables between them */
function euroPatch(rig, big) {
  const W = big ? 264 : 104, H = big ? 132 : 44, k = big ? 2 : 1, list = rig.modules, w = Math.min((W - 2) / list.length, big ? 72 : 32), x0 = (W - w * list.length) / 2, body = list.map((m, i) => panel(x0 + w * i + 0.5, 1, w - 1, H * 0.72, Object.assign(euroPanel(specOf(m.type)), { steps: 0, knobs: big ? 12 : 3, ins: 0, outs: 0 }), k));
  const at = (id, jack) => { const i = list.findIndex(m => m.id === id); if (i < 0) return null; const js = specOf(list[i].type).jacks, j = Math.max(0, js.findIndex(q => q.id === jack)); return { x: x0 + w * i + w * (0.14 + 0.72 * (j / Math.max(1, js.length - 1))), y: H * 0.62 }; };
  const wires = rig.cables.map(c => { const a = at(c.fromMod, c.fromJack), b = at(c.toMod, c.toJack); return a && b ? cable(a, b, SIG[c.sig] || c.color || SIG.cv, k * 1.3, H * (0.18 + 0.36 * Math.min(1, Math.abs(a.x - b.x) / (W * 0.6)))) : ''; });
  return svg(W, H, body.join('') + wires.join(''), big);
}
K.picker.source('rack-modules', {
  items: () => ['dfam', 'tr808', 'acid303', 'subh', 'm32'].map(type => { const s = specOf(type); return { id: type, label: s.title, group: /^(dfam|tr808)$/.test(type) ? 'Drums' : type === 'acid303' ? 'Bass' : 'Voices', line: sentence(s.subtitle) }; }),
  picture: it => euroModule(it.id), big: it => euroModule(it.id, true),
  facts: it => { const s = specOf(it.id); return [['Knobs', s.params.length], ['Inputs', s.jacks.filter(j => j.dir === 'in').length], ['Outputs', s.jacks.filter(j => j.dir === 'out').length]]; },
  pick: it => picked(it),
});
const rigs = new Map(), rigOf = id => { if (!rigs.has(id)) rigs.set(id, DSP().createRigFromPreset(id)); return rigs.get(id); };
K.picker.source('rack-patches', {
  items: () => DSP().PRESET_RIGS.map(p => ({ id: p.id, label: p.name, sub: p.modules.length + ' modules, ' + (p.cables || []).length + ' cables', line: p.about })),
  picture: it => euroPatch(rigOf(it.id)), big: it => euroPatch(rigOf(it.id), true),
  facts: it => [['Modules', rigOf(it.id).modules.map(m => specOf(m.type).title).join(', ')], ['Cables', rigOf(it.id).cables.length], ['Tempo', rigOf(it.id).bpm + ' BPM']],
  pick: it => picked(it),
});
const sentence = t => { const s = String(t || ''); return /[a-z]/.test(s) || !s ? s : s.charAt(0) + s.slice(1).toLowerCase(); };

// ---- the cabinets'
const RS = () => root.S88RackStudio;
/** "Jacks in: IN 1 to IN 4, CV (deep). Out: OUT. Knobs: LEVEL 1 to LEVEL 4" -> how many of each */
function parts(about) {
  const t = String(about || '').replace(/\([^)]*\)/g, ''), many = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean).reduce((n, x) => { const m = /(\d+) to \D*(\d+)$/.exec(x), a = /\b([A-H]) to \D*([A-H])$/.exec(x), g = /\b([A-H])1 to ([A-H])(\d+)/.exec(x);
    return n + (g ? (g[2].charCodeAt(0) - g[1].charCodeAt(0) + 1) * Number(g[3]) : m ? Math.min(16, Number(m[2]) - Number(m[1]) + 1) : a ? a[2].charCodeAt(0) - a[1].charCodeAt(0) + 1 : 1); }, 0);
  const get = re => (re.exec(t) || [])[1] || '', both = get(/Jacks: ([^.]*)/).split(';');
  return { ins: Math.max(0, many(get(/Jacks in: ([^.]*)/)) || (both.length > 1 ? many(both[0]) : 0)), outs: Math.max(1, many(get(/Out: ([^.]*)/)) || many(both[both.length - 1])), knobs: many(get(/Knobs: ([^.]*)/)) };
}
const KINDS = [['Sequencers and triggers', /\bSEQ|SWITCH|TRIGGERS|PULSER|CURVES|INTERFACE/], ['Keys and touch', /KEY|RIBBON|VELOCITY/], ['Random', /RANDOM|UNCERTAINTY|SAMPLE HOLD/], ['Gates and levels', /VCA|GATE/], ['Mixers and multiples', /MIX|MULTIPLE|ATTENUATOR|OUTPUTS/],
  ['Listening to a sound', /DETECT|FOLLOWER/], ['Envelopes and slow waves', /ENV|FUNC|LFO|LAG|911A|PROCESS/], ['Filters', /FILTER|PASS|COMB|BANDS|PAIR/], ['Effects', /REVERB|DELAY|SHIFTER|RING|BALANCED|FOLDER/], ['Sources', /./]];
const short = t => t.replace(/^(CABINET|WEST(?= \d{3} )) /, '');
const familyOf = lib => (/^cabinet/.test(lib) ? 'Cabinet' : /^west/.test(lib) ? 'West' : 'Small rack');
const LOOKS = { Cabinet: { bg: '#17181C', head: '#A6A9AF', ink: '#F4F1EA' }, West: { bg: '#E5DCC3', head: '#2F6F9F', ink: '#1B1B1B' }, 'Small rack': { bg: '#1E2025', head: '#FFB800', ink: '#F4F1EA' } };
const modulePanel = it => { const p = parts(it.about), seq = /\bSEQ|CURVES/.test(it.label); return Object.assign({}, LOOKS[it.family], p, seq ? { knobs: 2, steps: Math.min(16, Math.max(5, p.knobs / 3 | 0)) } : {}); };
const kinds = () => { const m = RS().state.data.modules.map((x, i) => ({ id: String(i), label: short(x.title), group: KINDS.find(q => q[1].test(x.title))[0], family: familyOf(x.lib), sub: familyOf(x.lib), about: x.about, words: x.title + ' ' + x.about,
  line: x.about.split(/ (?=Jacks|Knobs:)/)[0], facts: [['Jacks', (/Jacks(?: in)?: (.*?)(?= Knobs:|$)/.exec(x.about) || [])[1] || ''], ['Knobs', (/Knobs: (.*)$/.exec(x.about) || [])[1] || '']].filter(f => f[1]) }));
  return KINDS.map(k => k[0]).flatMap(g => m.filter(x => x.group === g)); };
K.picker.source('cabinet-modules', { items: kinds, picture: it => svg(104, 44, panel(1, 1, 102, 42, modulePanel(it), 1)), big: it => svg(264, 150, panel(32, 5, 200, 140, modulePanel(it), 2), true), pick: it => picked(it) });

/** a cabinet's patch, small: its panels in their rows, and its cables */
function casePicture(rack, looks, types, big) {
  const { layout, H } = RS(), rows = [], where = new Map(), R = root.S88Racks, gap = 26;
  for (const m of rack.modules) { if (!m.jacks.length && !m.knobs.length) continue; const r = m.name === 'OUT' && !m.face ? Math.max(0, rows.length - 1) : m.row || 0; (rows[r] = rows[r] || []).push(m); }
  let y = 0, wide = 0; const body = [];
  for (const row of rows) { if (!row) continue; let x = 0;
    for (const m of row) {
      const L = layout(m, k => R.dial(k, types.get(k.node) || '', m.name)), look = looks(m);
      body.push(box(x, y, L.w, H, look.plate, ' stroke="#000" stroke-width="6"'), box(x, y, L.w, 30, look.head));
      const put = (p, px, py) => { if (!p) return; if (p.jack) where.set(p.jack.dir + p.jack.node + '|' + p.jack.port, { x: px, y: py }); if (big || !p.jack) body.push('<circle cx="' + n1(px) + '" cy="' + n1(py) + '" r="' + (p.jack ? 8 : 13) + '" fill="' + (p.jack ? '#000' : 'none') + '" stroke="' + look.ink + '" stroke-width="5"/>'); };
      for (const c of L.cells) put(c.part, x + c.x + c.w / 2, y + 37 + c.y + 14);
      for (const t of L.tables) for (const q of t.rows) q.cells.forEach((p, i) => put(p, x + t.x + t.gutter + t.cw * (i + 0.5), y + 37 + q.y + q.h / 2));
      x += L.w;
    }
    wide = Math.max(wide, x); y += H + gap; }
  const wires = rack.cables.map(c => { const a = where.get('out' + c.from.node + '|' + c.from.port), b = where.get('in' + c.to.node + '|' + c.to.port); return a && b ? cable(a, b, SIG[RS().carries(c)], big ? 7 : 22, 90) : ''; });
  return '<svg viewBox="-4 -4 ' + n1(wide + 8) + ' ' + n1(Math.max(1, y - gap) + 8) + '"' + (big ? ' width="100%" style="max-height:230px"' : ' width="104" height="44"') + '>' + body.join('') + wires.join('') + '</svg>';
}
// A patch is a script: each is run once, when its picture is first seen, one after another, and drawn where it is waited for.
const drawn = new Map(), waiting = []; let running = false;
function patchPicture(id, big) {
  const have = drawn.get(id); if (have) return have[big ? 1 : 0];
  if (!drawn.has(id)) { drawn.set(id, null); waiting.push(id); next(); }
  return '<span class="rkk-wait" data-rkk="' + esc(id) + '"' + (big ? ' data-big="1"' : '') + '></span>';
}
async function next() {
  if (running) return; running = true;
  while (waiting.length) { const id = waiting.pop(); // (the last asked for is the one looked at)
    try { drawn.set(id, await RS().pictureOf(id, casePicture)); } catch (e) { console.error('rack picture', id, e); drawn.set(id, ['', '']); }
    for (const el of doc.querySelectorAll('[data-rkk="' + CSS.escape(id) + '"]')) el.outerHTML = drawn.get(id)[el.dataset.big ? 1 : 0];
    await new Promise(r => root.setTimeout(r, 0));
  }
  running = false;
}
K.picker.source('cabinet-patches', {
  items: () => { const d = RS().state.data; return RS().cabinetsOf().flatMap(c => c.patches.map(r => ({ id: r.id, label: r.title, group: c.title, line: r.about, words: r.design || '' }))).filter(x => d.racks.some(r => r.id === x.id)); },
  picture: it => patchPicture(it.id), big: it => patchPicture(it.id, true), pick: it => picked(it),
});

// ======================================================================= the window a picker stands in
let open = null;
const picked = it => { const o = open; if (!o) return; close(); o.pick(it); };
function close() { if (!open) return; const o = open; open = null; doc.removeEventListener('keydown', o.key, true); if (o.holder._kit && o.holder._kit.drop) o.holder._kit.drop(o.holder); o.el.remove(); o.back.remove(); const f = o.from && o.from.isConnected ? o.from : o.again && o.again(); if (f) f.focus({ preventScroll: true }); }
/** o: {title, source, value, pick(item), again(): the opener, if the page was drawn again meanwhile} */
function pick(o) {
  close();
  const holder = h('div.rkk-pick'), el = h('div.raw-modal.rkk-modal' + (o.few ? '.is-few' : ''), { role: 'dialog', 'aria-label': o.title }, h('header.rkk-head', null, h('h2', null, o.title), h('button.p-btn.ico-only', { 'aria-label': 'Close', onclick: close }, '×')), holder);
  const back = h('div.popover-backdrop', { onclick: close });
  const key = ev => { if (ev.key !== 'Escape' || !el.isConnected) return; const s = ev.target.closest && ev.target.closest('.k-pick-search'); if (s && s.value) return; ev.preventDefault(); ev.stopPropagation(); close(); };
  open = { ...o, el, back, holder, key, from: doc.activeElement };
  doc.body.append(back, el); doc.addEventListener('keydown', key, true);
  K.mount(holder, { name: 'picker', label: o.title, source: o.source, value: o.value == null ? '' : o.value });
  const s = holder.querySelector('.k-pick-search'); if (s && !root.matchMedia('(pointer: coarse)').matches) s.focus();
}

// ======================================================================= the jacks, by the keyboard
const last = new WeakMap(); // host -> module -> the jack Tab lands on
function jacks(host, { module, jack, id }) {
  const all = () => [...host.querySelectorAll(jack)];
  const rove = () => { const m = last.get(host) || new Map(); last.set(host, m);
    for (const box of host.querySelectorAll(module)) { const list = [...box.querySelectorAll(jack)]; if (!list.length) continue; const at = list.find(j => j === doc.activeElement) || list.find(j => id(j) === m.get(id(box))) || list[0]; for (const j of list) j.tabIndex = j === at ? 0 : -1; } };
  const stop = j => { const box = j.closest(module); if (!box) return; const m = last.get(host) || new Map(); last.set(host, m); m.set(id(box), id(j)); for (const x of box.querySelectorAll(jack)) x.tabIndex = x === j ? 0 : -1; };
  host.addEventListener('focusin', ev => { const j = ev.target.closest(jack); if (j) stop(j); });
  host.addEventListener('keydown', ev => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key], j = way && ev.target.closest && ev.target.closest(jack);
    if (!j || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    ev.preventDefault(); ev.stopPropagation();
    const mid = e => { const r = e.getBoundingClientRect(); return [r.left + Math.min(r.width, 40) / 2, r.top + r.height / 2]; }, [x, y] = mid(j); let best = null, least = Infinity;
    for (const o of all()) { if (o === j) continue; const [a, b] = mid(o), along = (a - x) * way[0] + (b - y) * way[1], off = Math.abs((a - x) * way[1]) + Math.abs((b - y) * way[0]); if (along < 3) continue; const cost = along + off * 2.5; if (cost < least) { least = cost; best = o; } }
    if (best) { stop(best); best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  });
  return { rove };
}

/** the control the keyboard is on, to be found again after a redraw by the attributes that name it */
function keep(host, re) {
  const at = doc.activeElement; if (!at || at === host || !host.contains(at)) return () => {};
  const sel = [...at.attributes].filter(a => re.test(a.name)).map(a => '[' + a.name + '="' + CSS.escape(a.value) + '"]').join('');
  const was = at.selectionStart; let from = null; try { from = at.matches('input') ? was : null; } catch (_) { /* not a field */ }
  const back = () => { const el = sel && host.querySelector(sel); if (!el || doc.activeElement === el) return !!el; el.focus({ preventScroll: true }); if (from != null) el.setSelectionRange(from, from); const g = el.closest('.k-rove'); if (g) K.rove(g, el); return true; };
  back.sel = sel; return back;
}

root.S88RackKit = { pick, close, jacks, keep, euroModule, euroPatch, patchPicture, parts, sentence };
})(typeof window !== 'undefined' ? window : globalThis);

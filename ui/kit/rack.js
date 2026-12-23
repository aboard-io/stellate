// What the racks are worked with (SYS > RACK: ui/rack-studio.js): the pictures of a module and of a
// patch, the window they are picked in, and the keyboard's way round the jacks.
//
//   S88RackKit.pick({title, source, value, pick(item)})   the picker (ui/kit/picker.js) in a window; Escape closes it
//   S88RackKit.jacks(host, {module, jack})                one Tab stop a module; the arrows go to the nearest jack that way,
//                                                         across the whole rack. Call .rove() after the page is drawn again.
//   S88RackKit.keep(host, attrs)                          remembers the control the keyboard is on; call what it returns
//                                                         after a redraw and the focus is back
// The sources: "cabinet-modules", "cabinet-patches".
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

// ---- the cabinets' and the case's
const RS = () => root.S88RackStudio;
const KINDS = [['Sequencers and triggers', /\bSEQ|SWITCH|TRIGGERS|PULSER|CURVES|INTERFACE/], ['Keys and touch', /KEY|RIBBON|VELOCITY/], ['Random', /RANDOM|UNCERTAINTY|SAMPLE HOLD/], ['Gates and levels', /VCA|GATE/], ['Mixers and multiples', /MIX|MULTIPLE|ATTENUATOR|OUTPUTS/],
  ['Listening to a sound', /DETECT|FOLLOWER/], ['Envelopes and slow waves', /ENV|FUNC|LFO|LAG|911A|PROCESS/], ['Filters', /FILTER|PASS|COMB|BANDS|PAIR/], ['Effects', /REVERB|DELAY|SHIFTER|RING|BALANCED|FOLDER/], ['Sources', /./]];
const short = t => t.replace(/^(CABINET|HUNDRED|WEST(?= \d{3} )) /, '');
const familyOf = lib => (/^cabinet/.test(lib) ? 'Cabinet' : /^hundred/.test(lib) ? 'Hundred' : /^west/.test(lib) ? 'West' : 'Small rack');
const kinds = () => { const m = RS().state.data.modules.map((x, i) => ({ id: String(i), label: short(x.title), group: KINDS.find(q => q[1].test(x.title))[0], family: familyOf(x.lib), sub: familyOf(x.lib), about: x.about, words: x.title + ' ' + x.about,
  line: x.about.split(/ (?=Jacks|Knobs:)/)[0], facts: [['Jacks', (/Jacks(?: in)?: (.*?)(?= Knobs:|$)/.exec(x.about) || [])[1] || ''], ['Knobs', (/Knobs: (.*)$/.exec(x.about) || [])[1] || '']].filter(f => f[1]) }));
  return KINDS.map(k => k[0]).flatMap(g => m.filter(x => x.group === g)); };
K.picker.source('cabinet-modules', { items: kinds, picture: it => patchPicture('module:' + it.id), big: it => patchPicture('module:' + it.id, true), pick: it => picked(it) });

/** a cabinet's patch, small: its panels in their rows, and its cables */
function casePicture(rack, looks, types, big) {
  const F = root.S88RackFaces, D = root.S88RackDress, { layout, dialFor, H } = RS(), rows = [], where = new Map(), gap = 26;
  for (const m of rack.modules) { if (!m.jacks.length && !m.knobs.length) continue; const r = m.name === 'OUT' && !m.face ? Math.max(0, rows.length - 1) : m.row || 0; (rows[r] = rows[r] || []).push(m); }
  let y = 0, wide = 0; const body = [];
  for (const row of rows) { if (!row) continue; let x = 0;
    for (const m of row) {
      const L = layout(m, k => dialFor(m, k, types)), look = looks(m);
      body.push(box(x, y, L.w, H, look.plate, ' stroke="#000" stroke-width="6"'), box(x, y + 29, L.w, 2, look.trim || look.ink));
      // (each part as it is on the panel: a knob's cap and its top, a slider's coloured cap, a jack's ring, a lamp)
      const dot = (px, py, r, fill, line, wide) => body.push('<circle cx="' + n1(px) + '" cy="' + n1(py) + '" r="' + r + '" fill="' + fill + '" stroke="' + line + '" stroke-width="' + wide + '"/>');
      const lamps = F.lamps(m);
      const put = (p, px, py, h) => { if (!p) return;
        if (p.jack) { where.set(p.jack.dir + p.jack.node + '|' + p.jack.port, { x: px, y: py }); if (big || rack.modules.length === 1) dot(px, py, 8, '#000', F.jack(m, p.jack), 5); }
        else if (p.kind === 'knob') { const [model, colour] = D.knobOf(m, p.name, look), r = { lg: 28, md: 21 }[p.size] || 16, spun = model === 'tall' || model === 'dial' ? '#d3d6da' : ''; dot(px, py, r, model === 'knurl' ? '#17181b' : colour, '#000', 2); if (spun || model === 'knurl' || model === 'ring') dot(px, py, n1(r * (spun ? 0.5 : 0.72)), model === 'knurl' ? colour : '#d3d6da', 'none', 0); }
        else if (p.kind === 'switch') body.push(box(px - 6, py - 10, 12, 20, D.capOf(m, p.name, look)));
        else { const l = Math.max(18, (h || 60) - 26); body.push(box(px - 3, py - l / 2, 6, l, '#2b2e33'), box(px - 9, py - l * 0.2, 18, 11, D.capOf(m, p.name, look), ' stroke="#000" stroke-width="2"')); }
        if (big && lamps.some(q => q.of === p.name)) dot(px - 17, py - 4, 4, lamps.find(q => q.of === p.name).col, '#000', 2); };
      for (const c of L.cells) put(c.part, x + c.x + c.w / 2, y + 37 + c.y + (c.part.jack ? 14 : c.h / 2), c.h);
      for (const t of L.tables) for (const q of t.rows) q.cells.forEach((p, i) => put(p, x + t.x + t.gutter + t.cw * (i + 0.5), y + 37 + q.y + q.h / 2, q.h));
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

root.S88RackKit = { pick, close, jacks, keep, patchPicture };
})(typeof window !== 'undefined' ? window : globalThis);

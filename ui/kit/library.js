// The component library (components.html). The Studio runs on this page, on a song of its own that is never kept: every
// example is drawn by it, so an example cannot differ from the app. The words are in library-parts.js, the examples made of
// primitives in ui/spl/libraries/ui-library.spl. ?c=<part> is a part's address.
(function (root) {
'use strict';
const doc = document, h = root.S88Kit.h, FAM = root.S88LibraryParts, ALL = FAM.flatMap(([f, list]) => list.map(p => Object.assign(p, { fam: f })));
const embed = new URLSearchParams(location.search).get('embed') === '1', state = {};
let now = null, home = null, stage, app, pins, turn = 0;
const say = t => root.S88Kit.announce(t);
/** the drawn library's picture for a part: a small sketch, one a part */
const SK = {
  'part-knob': 'M12 3a9 9 0 1 0 .1 0M12 8a4 4 0 1 0 .1 0M12 3v5', 'part-slider': 'M12 2v20M7 9h10v5H7zM3 4h3M3 12h2M3 20h3', 'part-switch': 'M8 3h8v18H8zM10 5h4v6h-4z', 'part-slot': 'M6 2v20M12 2v20M18 2v20M4 5h4v4H4zM10 11h4v4h-4zM16 5h4v4h-4zM2 7h20', 'part-keys': 'M4 3h16v18H4zM4 9h16M4 15h16M4 7h9v4H4zM4 13h9v4H4z', 'part-plate': 'M3 4h18v16H3zM6 7.5h.1M18 16.5h.1M8 14l4-7 4 7M9.5 11.5h5',
  step: 'M3 5h4v4H3zM10 5h4v4h-4zM17 5h4v4h-4zM3 14h4v4H3zM10 14h4v4h-4zM17 14h4v4h-4z', circle: 'M12 3a9 9 0 1 0 .1 0M12 8a4 4 0 1 0 .1 0M12 3v5M20 9l-4 2M17 19l-3-3M7 19l3-3M4 9l4 2', envelope: 'M3 19L8 5l4 6h5l4 8', pad: 'M4 4h16v16H4zM8 8h8v8H8z', jack: 'M7 4a3 3 0 1 0 .1 0M17 14a3 3 0 1 0 .1 0M7 7c0 9 10 2 10 10', visual: 'M3 5h18v14H3zM6 16c3-9 5 2 7-4s3-3 5-4', picker: 'M10 4a6 6 0 1 0 .1 0M15 15l6 6',
  note: 'M3 6h7v4H3zM12 11h9v4h-9z', clip: 'M2 4h20v16H2zM2 8h20M5 12h4M11 15h4M16 11h4', 'track-head': 'M2 4h9v16H2zM4 8h5M4 12h5M4 16h3M13 4h9v16h-9', track: 'M2 5h20v6H2zM2 13h20v6H2zM7 5v14', section: 'M2 7h9v10H2zM11 7h11v10H11z', chord: 'M8 14a4 4 0 1 0 .1 0M16 14a4 4 0 1 0 .1 0M12 5a4 4 0 1 0 .1 0', ruler: 'M2 8h20M2 8v8M7 8v4M12 8v8M17 8v4M22 8v8', transition: 'M2 18L12 6v12zM12 6l10 12H12', curves: 'M2 16c5 0 5-9 10-9s5 6 10 6M2 10c6 0 8 6 20 5', lane: 'M2 18h5v-5h5V8h5v6h5', overview: 'M2 5h12M6 9h16M2 13h8M12 13h8M4 17h14',
  cube: 'M12 3l8 4v10l-8 4-8-4V7zM12 11l8-4M12 11L4 7M12 11v10', lfo: 'M2 12c3-9 7-9 10 0s7 9 10 0', insert: 'M3 4h18v16H3zM5 12c3-6 5-6 7 0s4 5 7-2', effect: 'M5 4h14v16H5zM9 9h6M9 13h6', send: 'M3 12h12M11 7l5 5-5 5M20 5v14', strip: 'M7 3h10v18H7zM12 7v10M10 12h4', eq: 'M2 14c4 0 4-7 8-7s4 9 7 9 2-4 5-4', meter: 'M6 20V9M12 20V4M18 20v-8', scope: 'M3 5h18v14H3zM5 12h3l2-4 3 8 2-4h4',
  patch: 'M3 5h6v6H3zM15 13h6v6h-6zM9 8c5 0 2 8 6 8', net: 'M3 4h7v6H3zM14 14h7v6h-7zM5 10v7h9M8 10v4h6', window: 'M3 5h18v14H3zM3 9h18M3 13h18M16 7h2', icon: 'M12 3l2.7 5.8 6.3.7-4.700 4.300 1.300 6.200L12 17l-5.600 3 1.300-6.200L3 9.500l6.300-.7z', button: 'M3 8h18v8H3zM8 12h8', square: 'M5 5h14v14H5zM9 12h6M12 9v6', choice: 'M2 8h20v8H2zM9 8v8M15 8v8M3 9h5v6H3z', group: 'M3 9h6v6H3zM10 9h6v6h-6zM18 12h1M21 12h1M3 5h9', menu: 'M4 4h16v5H4zM4 11h16M4 15h16M4 19h16', slider: 'M2 9h20v6H2zM2 9h11v6H2z', knob: 'M12 4a8 8 0 1 0 .1 0M12 12l4-6', fader: 'M6 3v18M4 8h4M12 3v18M10 14h4M18 3v18M16 6h4', switch: 'M4 8h16v8H4zM12 8h8v8h-8z', field: 'M2 7h20v10H2zM5 10v4',
  scene: 'M3 5h18v14H3zM3 9h18M7 5v4M12 5v4M17 5v4', stage: 'M2 5h20v12H2zM8 20h8M10 8l5 3-5 3z', transport: 'M6 5l9 7-9 7zM18 5v14', console: 'M3 5h18v14H3zM6 9l3 3-3 3M11 15h5', browser: 'M3 5h6v14H3zM11 7h10M11 12h10M11 17h10', dialog: 'M4 4h16v16H4zM4 8h16M17 5l2 2M19 5l-2 2', steps: 'M5 12h14M5 10a2 2 0 1 0 .1 0M12 10a2 2 0 1 0 .1 0M19 10a2 2 0 1 0 .1 0', empty: 'M4 5h16v14H4zM12 9v6M9 12h6', error: 'M12 3l10 17H2zM12 9v5M12 17v1' };
const sketch = p => h('span.lib-ico', { html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="' + (SK[p.id] || 'M4 4h16v16H4z') + '"/></svg>' });

function shell() {
  const find = h('input.p-field.lib-find', { type: 'search', placeholder: 'Find a part', 'aria-label': 'Find a part', oninput: () => { const q = find.value.trim().toLowerCase(); for (const a of doc.querySelectorAll('.lib-nav a')) a.hidden = !!q && !a.dataset.words.includes(q); for (const g of doc.querySelectorAll('.lib-fam')) g.hidden = ![...g.querySelectorAll('a')].some(a => !a.hidden); } });
  const nav = h('nav.lib-nav', { 'aria-label': 'Parts' }, find, FAM.map(([f, list]) => h('section.lib-fam', {}, h('h2', {}, f), list.map(p => h('a', { href: '?c=' + p.id + (embed ? '&embed=1' : ''), 'data-id': p.id, 'data-words': (p.name + ' ' + p.what + ' ' + p.code).toLowerCase(), onclick: ev => { if (ev.metaKey || ev.ctrlKey) return; ev.preventDefault(); show(p.id, true); } }, sketch(p), p.name)))));
  const pick = h('select.lib-pick', { 'aria-label': 'Part', onchange: () => show(pick.value, true) }, FAM.map(([f, list]) => { const g = h('optgroup', { label: f }); g.append(...list.map(p => h('option', { value: p.id }, p.name))); return g; }));
  stage = h('div.lib-stage'); pins = h('div.lib-pins', { 'aria-hidden': 'true' });
  app = doc.getElementById('app'); const box = h('div.lib-app', {}, app, pins);
  doc.body.append(h('div.lib', {}, h('header.lib-top', {}, h('strong', {}, 'COMPONENTS'), pick, embed ? null : h('a.p-btn', { href: 'index.html' }, 'STUDIO')), nav, h('main.lib-main', {}, h('div.lib-head'), stage, box, h('div.lib-facts'))));
}
async function show(id, step) {
  const p = ALL.find(x => x.id === id) || ALL[0], mine = ++turn; now = p;
  if (step) try { history.pushState(null, '', '?c=' + p.id + (embed ? '&embed=1' : '')); } catch (e) { /* the address is only a help */ }
  for (const a of doc.querySelectorAll('.lib-nav a')) if (a.dataset.id === p.id) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ block: 'nearest' }); } else a.removeAttribute('aria-current');
  doc.querySelector('.lib-pick').value = p.id; doc.title = p.name + ' · Components';
  const main = doc.querySelector('.lib-main'); main.dataset.part = p.id; main.scrollTop = 0;
  doc.querySelector('.lib-head').replaceChildren(h('h1', {}, sketch(p), p.name), h('p', {}, p.what));
  const fact = (k, v) => v && (v.nodeType || v.length) ? [h('dt', {}, k), h('dd', {}, v)] : null;
  doc.querySelector('.lib-facts').replaceChildren(h('dl', {}, fact('Parts', p.parts.length ? h('ol.lib-parts', {}, p.parts.map(x => h('li', {}, x[0]))) : ''), fact('Sizes', p.sizes), fact('States', p.states), fact('Keyboard', p.keys), fact('Drawn by', h('code', {}, p.code))),
    p.at ? h('a.p-btn', { href: 'index.html' + p.at, target: embed ? '_top' : null }, 'OPEN IN THE STUDIO') : '');
  root.S88Window.close('lib'); stage.classList.toggle('is-live', !!p.live);
  stage.hidden = !p.spl && !p.live; doc.querySelector('.lib-app').classList.toggle('is-off', !!(p.spl || p.live));
  if (p.live) { stage.replaceChildren(); LIVE[p.live](stage); await frame(); if (mine === turn) pinned(Object.assign({ spl: 1 }, p), p.live === 'window' ? doc.querySelector('.kw') : stage); }
  else if (p.spl) { stage.replaceChildren(); await draw(p); pinned(p, stage); }
  else { if (location.hash !== p.at) location.hash = p.at; await reach(p, mine); }
  if (step) say(p.name);
}
/** every icon, by what it is for */
const ICON_FAMS = [['Effects', /^fx:/], ['Sound sources', /^(T_|o[A-Z]{2})/], ['Lanes and clips', /^(lane|clip)[A-Z]/], ['Remixes and mangles', /^(rx|mg):/], ['Notes', /^(note[A-Z]|sub$)/], ['Drums', /^drum[A-Z]/], ['Mixing', /^mix[A-Z]/], ['Picture and film', /^(vid|film|sh)[A-Z]|^(pVid|full)$/], ['Score and study', /^(score|study)[A-Z]/], ['Studios', /^studio[A-Z]/], ['Pages', /^[pm][A-Z]/], ['Start-up and lessons', /^(bt|ex):/]];
function families() {
  const left = new Set(root.S88Icons.names()), out = ICON_FAMS.map(([f, re]) => [f, [...left].filter(n => re.test(n) && left.delete(n)).sort()]);
  return [...out, ['Everything else', [...left].sort()]].filter(f => f[1].length);
}
/** the examples made of primitives, drawn again when one of them sets something */
async function draw(p) {
  const s = state[p.id] || (state[p.id] = p.id === 'icon' ? { fams: families() } : p.id === 'effect' ? { names: root.S88Icons.names().filter(n => n.startsWith('fx:') && n !== 'fx:OFF').map(n => n.slice(3)) } : {});
  const rows = await root.S88SplBridge.call('lib_example', p.id, s); if (now !== p) return;
  if (stage.children.length === rows.length) rows.forEach((r, i) => home.paint(stage.children[i].lastElementChild, r[1]));
  else stage.replaceChildren(...rows.map(r => { const bank = h('div.lib-bank' + (p.family ? '.cl-hw-family' : '')); home.paint(bank, r[1]); return h('section.lib-row', {}, h('h3', {}, r[0]), bank); }));
}
/** a patch to try: a reed plays a string, whose bridge shakes a body every note shares */
function patchOf() {
  return { parts: [
    { id: 'breath', name: 'PLAYER', model: 'breath and hand', icon: 'T_WIND', life: 'player', ins: [], outs: [{ id: 'press', name: 'Breath' }, { id: 'speed', name: 'Speed' }] },
    { id: 'reed', name: 'REED', model: 'single reed', icon: 'T_BRASS', life: 'note', ins: [{ id: 'press', name: 'Pressure' }, { id: 'lip', name: 'Lip' }], outs: [{ id: 'out', name: 'Sound' }], ports: [{ id: 'mouth', name: 'Mouth' }] },
    { id: 'string', name: 'STRING', model: 'cello string', icon: 'T_PLUCK', life: 'note', ins: [{ id: 'pitch', name: 'Pitch' }, { id: 'damp', name: 'Damping' }], outs: [{ id: 'out', name: 'Bridge' }], ports: [{ id: 'near', name: 'End' }, { id: 'far', name: 'Bridge' }] },
    { id: 'body', name: 'BODY', model: 'cello body', icon: 'T_STRUCK', life: 'instrument', ins: [{ id: 'size', name: 'Size' }], outs: [{ id: 'left', name: 'Left' }, { id: 'right', name: 'Right' }], ports: [{ id: 'bridge', name: 'Bridge' }] }],
  cables: [{ id: 'c1', from: 'breath.press', to: 'reed.press', amount: 90 }, { id: 'c2', from: 'breath.speed', to: 'body.size', amount: 25 }, { id: 'c3', from: 'reed.out', to: 'string.damp', amount: 40 }],
  joints: [{ id: 'j1', a: 'reed.mouth', b: 'string.near', amount: 100 }, { id: 'j2', a: 'string.far', b: 'body.bridge', amount: 70 }] };
}
/** a patch that keeps what is done to it, on this page only */
/** the example patch: its edits stay on this page */
function liveNet(el) {
  const spec = { name: 'net', units: window.S88NetSample, net: { v: 2, name: 'REED ON A CELLO', slots: [{ unit: 'reed' }, { unit: 'cello' }, { name: 'wobble', unit: 'lfo', set: { rate: 5 } }], cables: [['note.press', 'reed.breath', .3], ['wobble', 'cello.tune', .004]], joints: [['reed.mouth', 'cello.contact', 'turn']] }, on(net) { spec.net = net; S88Kit.update(el, spec); } };
  S88Kit.mount(el, spec);
}
function livePatch(el) {
  const s = Object.assign(patchOf(), { name: 'patch', chosen: 'j2' }); let n = 0;
  s.on = c => { const find = [...s.cables, ...s.joints].find(x => x.id === c.id);
    if (c.what === 'amount' && find) find.amount = c.value; else if (c.what === 'choose') s.chosen = c.id;
    else if (c.what === 'move') Object.assign(s.parts.find(p => p.id === c.id), { x: c.x, y: c.y });
    else if (c.what === 'remove') { s.cables = s.cables.filter(x => x.id !== c.id); s.joints = s.joints.filter(x => x.id !== c.id); s.chosen = ''; }
    else if (c.what === 'cable') { s.chosen = 'n' + ++n; s.cables.push({ id: s.chosen, from: c.from, to: c.to, amount: 100 }); } else if (c.what === 'joint') { s.chosen = 'n' + ++n; s.joints.push({ id: s.chosen, a: c.a, b: c.b, amount: 100 }); } else return;
    if (c.what !== 'choose') root.S88Kit.update(el, Object.assign({}, s)); };
  root.S88Kit.mount(el, s);
}
/** the panel parts, on the plate they are made for: rows of [title, html], live to turn */
const CAPS = { white: '#eceae4', blue: '#1f62c4', sky: '#3a94d8', green: '#1f8f4e', yellow: '#e3b01c', orange: '#ea6a1c', red: '#d3281f', violet: '#8a63d2', black: '#30343b' };
function panel(box, rows, bind) {
  const PT = root.S88Parts, el = h('div.lib-panel.pt-plate'); el.style.cssText = PT.plate('#dfe3e6');
  el.innerHTML = rows.map(([t, html]) => `<section class="lib-row"><h3>${t}</h3><div class="lib-bank">${html}</div></section>`).join('');
  box.append(el); PT.show(el); PT.near(el, 2 * root.devicePixelRatio > PT.LO); root.S88HwControls.bindControls(el);
  el.addEventListener('click', ev => { const b = ev.target.closest('.pt-sw'); if (b) b.setAttribute('aria-pressed', String(b.classList.toggle('is-on'))); }); if (bind) bind(el, PT);
}
const three = (draw, o) => [['AT ZERO', 0], ['MIDDLE', 50], ['FULL', 100]].map(([label, value]) => draw(Object.assign({ part: true, min: 0, max: 100, value, label }, o))).join('');
const eachCap = fn => Object.entries(CAPS).map(([n, c], i) => fn(n.toUpperCase(), c, i)).join('');
const statesOf = (draw, o) => [{ label: 'AT REST' }, { label: 'IN HAND', cls: 'is-dragging' }, { label: 'MOVED', mod: { lo: 0.35, hi: 0.85, now: 0.7 } }, { label: 'OFF', disabled: true }].map(q => draw(Object.assign({ part: true, min: 0, max: 100, value: 60, unit: '%' }, o, q))).join('');
const LIVE = {
  pknob(box) { const K = root.S88HwControls.renderKnobHtml; panel(box, [['Sizes', ['sm', 'md', 'lg'].map((size, i) => K({ part: true, size, cap: CAPS.blue, label: ['SMALL', 'MIDDLE', 'LARGE'][i], value: 60, min: 0, max: 100, ends: ['0', '100'], w: 74 })).join('')], ['Cap colours', eachCap((label, cap, i) => K({ part: true, cap, label, value: 20 + i * 8, min: 0, max: 100 }))], ['From one end to the other', three(K, { cap: CAPS.orange })], ['Both ways, and in steps', K({ part: true, cap: CAPS.white, label: 'FINE', min: -50, max: 50, value: 20, bipolar: true }) + K({ part: true, cap: CAPS.violet, label: 'STEPS', min: 1, max: 5, step: 1, value: 3, stepped: true })], ['States', statesOf(K, { cap: CAPS.green })], ['Other knobs, for other racks', [['tall', 'black'], ['selector', 'black'], ['dial', 'blue'], ['ring', 'blue'], ['knurl', 'red'], ['ribs', 'white'], ['lobes', 'white']].map(([model, cap], i) => K({ part: true, model, cap: CAPS[cap], label: model.toUpperCase(), value: 15 + i * 11, min: 0, max: 100, size: 'md', w: 74 })).join('')]]); },
  pslider(box) { const S = root.S88HwControls.renderSliderHtml; panel(box, [['Sizes', ['sm', 'md', 'lg'].map((size, i) => S({ part: true, size, cap: CAPS.blue, label: ['SMALL', 'MIDDLE', 'LARGE'][i], value: 60, min: 0, max: 100 })).join('')], ['Cap colours', eachCap((label, cap, i) => S({ part: true, cap, label, value: 20 + i * 8, min: 0, max: 100 }))], ['From one end to the other', three(S, { cap: CAPS.red })], ['Both ways', S({ part: true, cap: CAPS.sky, label: 'PITCH', min: -24, max: 24, value: -7, bipolar: true })], ['States', statesOf(S, { cap: CAPS.green })]]); },
  pswitch(box) { const T = root.S88HwControls.renderToggleHtml; panel(box, [['Cap colours', eachCap((label, cap, i) => T({ part: true, cap, label, on: i % 2 === 0 }))], ['States', [['ON', true], ['OFF', false], ['NOT HERE', false, true]].map(([label, on, disabled]) => T({ part: true, cap: CAPS.orange, label, on, disabled })).join('')], ['A bat lever', eachCap((label, cap, i) => T({ part: true, model: 'bat', cap, label, on: i % 2 === 0 }))]]); },
  pjack(box) {
    const PT = root.S88Parts, one = (name, x, cord, plug) => `<span class="lib-jack"><i class="${x.cls}" style="${x.style}"${cord ? ` data-cord="${cord}" data-plug="${plug}"` : ''}></i><svg class="pt-ink" aria-hidden="true">${PT.print(name, { x: 30, y: 52, size: PT.LABEL, anchor: 'middle' })}</svg></span>`;
    panel(box, [['Jacks', one('QUARTER', PT.jack('quarter')) + one('SMALL', PT.jack('small')) + ['red', 'orange', 'blue', 'violet', 'black'].map(c => one(c.toUpperCase(), PT.jack('banana', CAPS[c]))).join('') + one('JOINT', PT.jack('joint'))],
      ['With a plug in', one('SOUND', PT.jack('quarter'), CAPS.red, 'round') + one('CONTROL', PT.jack('quarter'), CAPS.yellow, 'round') + one('TRIGGER', PT.jack('banana', CAPS.orange), CAPS.blue, 'stack')],
      ['Lamps', ['red', 'yellow', 'green'].map(c => [0, 1].map(on => one(on ? 'LIT' : 'DARK', { cls: 'pt-lamp' + (on ? ' is-lit' : ''), style: `${PT.lamp(CAPS[c])};--v:${on}` })).join('')).join('')]],
      el => { for (const i of el.querySelectorAll('[data-cord]')) PT.plug(i, i.dataset.plug, i.dataset.cord); });
  },
  pslot(box) {
    const all = (side, dir) => Array.from({ length: 11 }, (_, line) => root.S88Parts.slot({ side, dir, line, w: 24, name: `${dir === 'out' ? 'Output' : 'Input'} ${line || 'off'}` })).join('');
    panel(box, [['Outputs, above a panel: off, and at each line', all('a', 'out')], ['Inputs, above', all('a', 'in')], ['Below a panel', all('b', 'out')]], (el, PT) => {
      const side = s => (s.classList.contains('is-a') ? 'a' : 'b'), at = (s, ev) => { const r = s.getBoundingClientRect(); PT.stand(s, PT.lineAt(side(s), (ev.clientY - r.top) * PT.STRIP / r.height)); };
      el.addEventListener('pointerdown', ev => { const s = ev.target.closest('.pt-mx'); if (!s) return; s.setPointerCapture(ev.pointerId); at(s, ev); const move = e => at(s, e), end = () => { s.removeEventListener('pointermove', move); }; s.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel']) s.addEventListener(k, end, { once: true }); });
      el.addEventListener('keydown', ev => { const s = ev.target.closest('.pt-mx'), d = { ArrowUp: -1, ArrowDown: 1 }[ev.key]; if (!s || !d) return; ev.preventDefault(); const n = Number(s.getAttribute('aria-valuenow')), below = side(s) === 'b', up = [...Array(11).keys()].sort((a, b) => PT.lineY(below ? 'b' : 'a', a) - PT.lineY(below ? 'b' : 'a', b)), i = up.indexOf(n) + d; if (i >= 0 && i < 11) PT.stand(s, up[i]); });
    });
  },
  pkeys(box) { panel(box, [['Three octaves', root.S88Parts.keys({ low: 48, octaves: 3, w: 74, h: 280, attr: 'data-lib-key', name: 'Keys' })]], el => { const lit = ev => { const k = ev.target.closest('.pt-key'); if (k) { k.classList.add('is-down'); setTimeout(() => k.classList.remove('is-down'), 300); } }; el.addEventListener('click', lit); }); },
  pplate(box) {
    const PT = root.S88Parts, word = (t, size, y) => PT.print(t, { x: 12, y, size }), plate = (name, colour, i) => `<div class="pt-plate" style="position:relative;width:120px;height:90px;${PT.plate(colour, i)}"><svg class="pt-ink" aria-hidden="true">${word(name, PT.LABEL, 22)}${word('0123456789', PT.SMALL, 34)}</svg>${PT.screw(12, 78, i)}${PT.screw(108, 78, i + 1)}</div>`;
    panel(box, [['Plate colours', [['ALUMINIUM', '#dfe3e6'], ['CHAMPAGNE', '#e9dcbd'], ['ICE', '#cfe1ee'], ['MINT', '#cfe6d8'], ['ROSE', '#eed6d3'], ['ANY OTHER', '#9fb3a0']].map(([n, c], i) => plate(n, c, i)).join('')],
      ['Finishes', [['BRUSHED', '#dfe3e6', 'brushed'], ['SATIN', '#1b1c20', 'satin'], ['WRINKLE', '#23262a', 'wrinkle'], ['CLOTH', '#4a3626', 'cloth'], ['WOOD', '#6b4326', 'wood']].map(([n, c, f], i) => `<div class="${PT.metal(f)}" style="position:relative;width:120px;height:90px;--pt-ink:${PT.light(c) > 0.3 ? '#22252a' : '#f2f1ea'};${PT.plate(c, i, f)}"><svg class="pt-ink" aria-hidden="true">${word(n, PT.LABEL, 22)}</svg></div>`).join('')],
      ['Lettering', `<svg class="pt-ink" style="position:relative;width:240px;height:44px" role="img" aria-label="The whole alphabet">${['ABCDEFGHIJKLMNOPQRSTUVWXYZ', '0123456789 + - . , : / ( ) % &'].map((t, i) => PT.print(t, { x: 2, y: 12 + 16 * i, size: 7 })).join('')}</svg>`]]);
  },
  patch(box) { const el = h('div.lib-patch'); box.append(el); livePatch(el); },
  net(box) { const el = h('div.lib-patch'); box.append(el); const go = () => liveNet(el); if (window.S88NetSample) go(); else { const s = document.createElement('script'); s.src = 'kit/net-sample.js'; s.onload = go; document.body.append(s); } },
  window(box) { const go = () => root.S88Window.open({ id: 'lib', title: 'REED ON A STRING', icon: 'T_WIND', track: 2, colour: '#D4A000', focus: false, mount: livePatch }); box.append(h('div.lib-row', {}, h('button.p-btn', { onclick: go }, 'OPEN THE WINDOW'))); go(); },
};
const frame = () => new Promise(r => setTimeout(r, 60));
/** the Studio at the part's address, the part in the middle of the picture */
async function reach(p, mine) {
  let el = null; pins.replaceChildren();
  for (let i = 0; i < 80 && mine === turn; ++i) { el = [...app.querySelectorAll(p.see), ...doc.querySelectorAll('body > .raw-modal')].find(e => e.matches(p.see) && e.getClientRects().length); if (el && i > 4) break; await frame(); }
  if (mine !== turn) return;
  doc.querySelector('.lib-main').classList.toggle('is-lost', !el); if (!el) return;
  const wrap = app.querySelector('.arrange-wrap'), head = wrap && wrap.querySelector('.lane-head'); if (wrap) wrap.scrollLeft = 0;
  el.scrollIntoView({ block: el.offsetHeight > doc.querySelector('.lib-app').clientHeight ? 'start' : 'center', inline: 'nearest' }); // (and out from under the heads, which stay at the left)
  if (wrap && head && wrap.contains(el) && !head.contains(el) && wrap.scrollLeft && el.offsetWidth < wrap.clientWidth) wrap.scrollLeft = Math.max(0, wrap.scrollLeft + el.getBoundingClientRect().left - wrap.getBoundingClientRect().left - head.offsetWidth - 24);
  doc.querySelector('.lib-app').scrollTop = 0; doc.querySelector('.lib-app').scrollLeft = 0; await frame(); if (mine === turn) pinned(p, el);
}
/** numbers on the example, one for each of its parts */
function pinned(p, el) {
  pins.replaceChildren(); const box = p.live === 'window' ? doc.body : p.spl ? stage : doc.querySelector('.lib-app'); box.append(pins);
  const o = box.getBoundingClientRect();
  p.parts.forEach(([, sel], i) => { const e = (el.matches(sel) && el) || [...el.querySelectorAll(sel)].find(x => x.getClientRects().length); const li = doc.querySelectorAll('.lib-parts li')[i]; if (li) li.classList.toggle('is-away', !e); if (!e) return; const r = e.getBoundingClientRect();
    const x = Math.max(9, Math.min(o.width - 9, r.left - o.left + (p.spl ? r.width / 2 : 0))), y = Math.max(9, Math.min(o.height - 9, r.top - o.top - (p.spl ? 11 : 0))); pins.append(h('i', { style: { left: x + 'px', top: y + 'px' } }, String(i + 1))); });
  if (!p.spl) { const r = el.getBoundingClientRect(); pins.append(h('b', { style: { left: r.left - o.left + 'px', top: r.top - o.top + 'px', width: r.width + 'px', height: r.height + 'px' } })); }
}
root.S88Components = { parts: FAM, show, /** an example set something: lib_set {id, key, value | val} */ set(act) { if (act.do === 'lib_none' || !now) return; const s = state[act.id] || (state[act.id] = {}); s[act.key] = act.value !== undefined ? act.value : act.val; if (now.id === act.id && act.value !== undefined) draw(now); } };
async function start() {
  shell(); // (the Studio starts in its box)
  for (let i = 0; i < 600 && !(root.S88SplHome && root.S88SplHome.ui.ready); ++i) await frame();
  home = root.S88SplHome; if (!home) { stage.append(h('p', { role: 'alert' }, 'The Studio did not start.')); return; }
  await root.S88SplBridge.useLibrary('ui-library');
  await show(new URLSearchParams(location.search).get('c'));
  root.addEventListener('popstate', () => { const c = new URLSearchParams(location.search).get('c') || ALL[0].id; if (!now || c !== now.id) show(c); });
  let t = 0; root.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (now) show(now.id); }, 250); });
}
start();
})(window);

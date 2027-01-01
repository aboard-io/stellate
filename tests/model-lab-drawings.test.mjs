// Exercise the same SVG tree that the dock mounts. No layout engine required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { A, M, Doc, O, init } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };

const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
function node(tag, attrs = {}, ...children) {
  const events = {};
  return {
    tag, attrs, children: children.flat(), dataset: {}, classList: { toggle() {} },
    append(...kids) { this.children.push(...kids); },
    replaceChildren(...kids) { this.children = kids; },
    querySelector() {}, focus() {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(k, f) { events[k] = f; },
    fire(k, e) { return events[k]({ preventDefault() {}, stopPropagation() {}, ...e }); },
    getBoundingClientRect() { return { top: 0, width: 420, height: 182 }; },
    toString() {
      const a = Object.entries(this.attrs).map(([k,v]) => ' ' + k + '="' + escape(v) + '"').join('');
      const body = this.children.map(c => typeof c === 'string' ? escape(c) : String(c)).join('');
      return '<' + tag + a + '>' + body + escape(this.textContent || '') + '</' + tag + '>';
    },
  };
}
global.document = { createElementNS: (_, tag) => node(tag) };
await import('../ui/kit/instrument-specs.js');
await import('../ui/kit/model-lab.js');
const specs = Object.values(window.S88InstrumentSpecs);
const find = (el, cls) => el?.attrs?.class === cls ? [el] :
  (el?.children || []).flat(Infinity).flatMap(child => find(child, cls));
/** @type {{move(e:{clientX:number,clientY:number}):void,cancel():void,end():void}} */
let drag;
window.S88Hold = { start(e, options) { return drag = options; } };
window.S88Plain = { h: node, choice: (label, items, value, choose) =>
  node('nav', { label, choose }, items.map(([key]) => node('button', { key }))), icon() {} };
window.S88MusicLabels = { noteName: String };
const bars = [];
window.S88Controls = { HUES: {}, ICONS: {}, control(o) {
  let v = o.value;
  bars.push(o);
  return Object.assign(node('slider', { class: 'rg' }), { sees(n) { v = n; }, stands: () => v });
} };
const hammer = 'data:image/svg+xml;base64,' + readFileSync('ui/art/instruments/hammer.svg', 'base64');
function panel(spec, section, mode = 'edit') {
  bars.length = 0;
  const values = window.S88InstrumentKit.createInstrument(spec).controls;
  const view = window.S88ModelLab.face({
    spec, state: { section, mode }, values, path: 'tracks.0.patch.instrument.controls',
    art: { hammer }, t: (k, a) => a ? a.value + '% of string' : k,
    change(k, v) { values[k] = v; },
  });
  const [svg] = find(view, 'ml-section');
  return { view, values, svg, grips: find(svg, 'ml-grip') };
}

/** @typedef {{ attrs: { class?: string, choose?(mode: string): void }, children: (DrawnNode | string | null)[] }} DrawnNode */
/** @param {DrawnNode} head @returns {{ attrs: { choose(mode: string): void } } | null} */
const picks = head => {
  for (const e of head.children) {
    if (!e || typeof e === 'string') continue;
    const { choose } = e.attrs ?? {}, at = choose ? { attrs: { choose } } : e.children && picks(e);
    if (at) return at;
  }
  return null;
};
/** what picks the view, wherever it stands in the head */
const modes = (/** @type {DrawnNode} */ head) => {
  const at = picks(head);
  if (!at) throw Error('nothing picks the view');
  return at;
};
test('whole-instrument image is always first in .ml-view across all modes', () => {
  for (const spec of specs) {
    for (const mode of ['edit', 'play', 'spl']) {
      const { view } = panel(spec, 0, mode);
      const [mlView] = find(view, 'ml-view');
      assert.equal(mlView.children[0]?.attrs?.class, 'ml-picture', spec.id + ' ' + mode);
    }
    const { view } = panel(spec, 0, 'play');
    const [mlView] = find(view, 'ml-view');
    const [head] = find(view, 'ff-head');
    const modeSelector = modes(head);
    for (const mode of ['edit', 'spl', 'play', 'edit']) {
      modeSelector.attrs.choose(mode);
      assert.equal(mlView.children[0]?.attrs?.class, 'ml-picture', spec.id + ' switch->' + mode);
    }
  }
});

test('every section has two named, movable handles synchronized with its own sliders', () => {
  assert.equal(specs.length, 170);
  for (const spec of specs) for (let section = 0; section < 4; section++) {
    const { view, svg, grips } = panel(spec, section);
    assert.equal(grips.length, 2, spec.id);
    assert.doesNotMatch(String(svg), /NaN|undefined|Infinity/);
    bars.forEach(({ k, min, max, format }, i) => {
      const g = grips[i].attrs;
      assert.equal(g.role, 'slider');
      assert.equal(+g.tabindex, 0);
      view.sync({ [k]: min });
      const before = g.transform;
      const shapes = () => String(svg.children.slice(0, 2));
      const initial = shapes();
      view.sync({ [k]: max });
      assert.notEqual(shapes(), initial, spec.id + ' ' + k + ' must change the mechanism');
      assert.notEqual(g.transform, before, spec.id + ' ' + k);
      assert.equal(+g['aria-valuenow'], max);
      assert.equal(g['aria-valuetext'], format(max));
    });
  }
});

if (process.env.PANELS) {
  mkdirSync('build/panels', { recursive: true });
  const wrap = (w, h, content) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${content}</svg>`;
  const sheets = ['', '', '', ''];
  for (const [i, spec] of specs.entries()) {
    const parts = sheets.map((_, section) => {
      const { svg } = panel(spec, section);
      const x = i % 7 * 210, y = Math.floor(i / 7) * 115;
      const content = String(svg).replace(' href=', ' xlink:href=')
        .replace('<svg ', '<svg xmlns:xlink="http://www.w3.org/1999/xlink" width="420" height="182" ');
      sheets[section] += `<g transform="translate(${x} ${y})"><text x="7" y="14">${spec.id}</text>
        <g transform="translate(0 18) scale(.5)">${content}</g></g>`;
      return `<g transform="translate(0 ${section * 182})">${content}</g>`;
    });
    writeFileSync('build/panels/' + spec.id + '.svg', wrap(420, 728, parts.join('')));
  }
  sheets.forEach((s,i) => writeFileSync('build/panels/sheet-' + i + '.svg',
    wrap(1470, 1265, '<rect width="100%" height="100%" fill="#f5f8ff"/>' + s)));
}

test('touch, cancel, both axes and keyboard use the same public controls', () => {
  for (const spec of specs) for (let section = 0; section < 4; section++) {
    const { view, grips, values } = panel(spec, section);
    bars.forEach(({ k, min, max }, i) => {
      const grip = grips[i];
      const where = () => grip.attrs.transform.match(/[\d.]+/g).map(Number);
      view.sync({ [k]: max });
      const end = where();
      view.sync({ [k]: min });
      const start = where();
      const horizontal = grip.attrs['aria-orientation'] === 'horizontal';
      assert.ok(horizontal ? end[0] > start[0] : end[1] < start[1], spec.id + ' ' + k);
      grip.fire('keydown', { key: 'ArrowUp' });
      assert.equal(values[k], min + 1);
      grip.fire('keydown', { key: 'ArrowRight', shiftKey: true });
      assert.equal(values[k], min + 11);
      grip.fire('keydown', { key: 'Home' });
      const initial = { ...values };
      const point = { isPrimary: true, pointerType: 'touch', button: 0, clientX: 0, clientY: 0 };
      grip.fire('pointerdown', point);
      drag.move({ clientX: end[0] - start[0], clientY: end[1] - start[1] });
      assert.ok(values[k] > min, spec.id + ' ' + k);
      drag.cancel();
      assert.deepEqual(values, initial);
    });
  }
  for (const id of ['violin', 'steel-guitar', 'marimba', 'concert-grand', 'tine-piano']) {
    const { grips, values } = panel(window.S88InstrumentSpecs[id], 0);
    const initial = { ...values };
    grips[0].fire('pointerdown', { isPrimary: true, button: 0, clientX: 0, clientY: 0 });
    drag.move({ clientX: 24, clientY: 20 });
    drag.end();
    for (const { k } of bars) assert.notEqual(values[k], initial[k], id + ' ' + k);
  }
});

test('the visible hit squares stay inside the diagram and never intersect', () => {
  const bad = new Set();
  for (const spec of specs) for (let section = 0; section < 4; section++) {
    const { view, grips } = panel(spec, section);
    for (const a of ['min','max','value']) for (const b of ['min','max','value']) {
      view.sync({ [bars[0].k]: bars[0][a], [bars[1].k]: bars[1][b] });
      const [[x,y],[u,v]] = grips.map(g => g.attrs.transform.match(/[\d.]+/g).map(Number));
      for (const n of [x,u]) assert.ok(n >= 33 && n <= 387);
      for (const n of [y,v]) assert.ok(n >= 33 && n <= 149);
      if (Math.max(Math.abs(x-u), Math.abs(y-v)) < 66) bad.add(spec.id + '/' + section);
    }
  }
  assert.deepEqual([...bad], []);
});

test('both views use engine units and center the same controls', () => {
  for (const mode of ['play','edit']) {
    let signed = 0;
    for (const spec of specs) for (let section = 0; section < (mode === 'edit' ? 4 : 1); section++) {
      panel(spec, section, mode);
      for (const bar of bars) {
        const { k, min, format, parse, mid } = bar;
        if (min < 0) { assert.equal(mid, 0); signed++; }
        if (k === 'speed') assert.equal(mid, 64);
        if (k === 'tuning' || k === 'tune') assert.equal(format(-7), '-7 cents');
        if (k === 'slide') {
          assert.equal(format(127), '300.0 ms');
          assert.equal(parse('25 ms'), 0);
        }
        if (k === 'motor') assert.equal(format(100), '8.00 Hz');
        if (k === 'level') {
          assert.equal(format(50), '-6.0 dB');
          assert.equal(parse('−6 dB'), 50);
        }
        if (k === 'rotor' && bar.max === 127) assert.equal(format(127), '6.72 Hz');
        if (k === 'coil' && spec.id === 'electric-guitar') assert.equal(format(50), '4.16 cm');
        if (spec.id === 'gm-kit' && k.endsWith('pitch')) assert.equal(format(60), '80 cents');
        assert.equal(parse('77'), 77);
        assert.ok(Number.isNaN(parse('invalid')));
      }
    }
    assert.equal(signed, specs.reduce((n,s) => n + s.controls.filter((/** @type {{min:number}} */ c) => c.min < 0).length, 0));
  }
});

const path = ['tracks', 0, 'patch'];
function load(id) {
  const { patch } = bank.find(p => p.patch.instrument?.id === id);
  assert.ok(Doc.dispatch([O.set(['tracks', 0, 'mode'], 0), O.replaceSound(path, M.patch(patch))], { label: id }));
  assert.equal(M.song.tracks[0].patch.instrument.id,id);
}
test('live bands follow the actual operator, patch, second voice or rack', async () => {
  await init(1);
  for (const [id, k, want] of [
    ['concert-grand','hardness','OP A TABLE X'], ['violin','speed','OP A TABLE Z'],
    ['accordion','level','PATCH LEVEL'], ['bagpipe','drone','OP B LEVEL'],
    ['gm-kit','smallpitch','RACK 8'], ['violin','handling',null], ['flute','missing',null],
  ]) {
    load(id);
    const dest = A.destAt('tracks.0.patch.instrument.controls.' + k);
    assert.equal(dest?.id ?? null, want, id + ' ' + k);
    if (!dest) continue;
    const p = M.song.tracks[0].patch;
    const r = A.reachOf({ ...p, mod: [{ src: 2, dst: dest.id, amt: 10 }] }, dest.id);
    assert.ok(r.lo < 0 && r.hi > 0);
  }
});

test('a stopped bow has no wave and zero roll shows one stroke', () => {
  for (const id of ['violin', 'cello']) {
    const { view, svg } = panel(window.S88InstrumentSpecs[id], 0);
    view.sync({ speed: 64 });
    const wave = () => svg.children[1].children.at(-1).attrs.d;
    assert.match(wave(), /q[\d.]+ 0 /);
    view.sync({ speed: 96 });
    assert.doesNotMatch(wave(), /q[\d.]+ 0 /);
  }
  for (const id of ['taiko', 'agogo', 'woodblock', 'melodic-tom']) {
    const { view, svg } = panel(window.S88InstrumentSpecs[id], 1);
    const strokes = () => svg.children[1].children.filter(n => n.attrs.d?.includes('q')).length;
    view.sync({ roll: 0 });
    assert.equal(strokes(), 1, id);
    view.sync({ roll: 50 });
    assert.ok(strokes() > 1, id);
  }
});

test('rack modulation stays centered on the edited drum, independent of its factory slot', async t => {
  await init(1);
  load('gm-kit');
  const { view } = panel(window.S88InstrumentSpecs['gm-kit'], 0);
  const frames = window.S88Frames;
  t.after(() => { window.S88Frames = frames; });
  window.S88Frames = { ...frames, modLive: { still: true, moved: () => ({ far: () => [45, 55] }) } };
  const [bar] = find(view, 'rg');
  const now = { style: {} };
  bar.querySelector = cls => cls === '.mv-now' ? now : { style: { setProperty() {} } };
  bar.shareOf = n => bars[0].ofSong(n) / 100;
  view.sync({ skinslevel: 62 });
  assert.equal(bars[0].ofSong(50), 62);
  assert.equal(bars[0].ofSong(55), 67);
  assert.equal(now.style.transform, 'translateX(67.0%)');
});

test('SPL Apply validates in isolation and undo restores all eight values', async () => {
  await init(1);
  load('violin');
  const spec = window.S88InstrumentSpecs.violin;
  const read = () => M.song.tracks[0].patch.instrument;
  const start = structuredClone(read());
  const view = window.S88ModelLab.face({
    spec, values: start.controls, state: { mode: 'spl' }, t: k => k, art: {},
    path: 'tracks.0.patch.instrument.controls',
    source: controls => window.S88InstrumentKit.instrumentToSpl({ ...start, controls }, spec),
  });
  view.isConnected = true;
  const [editor] = find(view, 'ml-source');
  editor.setSelectionRange = (a, b) => { editor.selection = editor.value.slice(a,b); };
  const apply = find(view, 'pl-b ml-apply')[0].attrs.onclick;
  const source = editor.value;
  assert.equal(editor.attrs['aria-errormessage'], find(view, 'ml-error')[0].attrs.id);
  assert.match(editor.attrs['aria-keyshortcuts'], /Meta\+Enter/);
  editor.value = source + 'instrument_state.controls.pressure = 41';
  await apply();
  assert.match(editor.selection, /pressure = 41/);
  assert.deepEqual(read(), start);
  for (const draft of ['let x = 1\nlet x = @', source.replace('"def":40', '"def":400')]) {
    editor.value = draft;
    await apply();
    assert.match(find(view, 'ml-error')[0].textContent, /line \d+/);
    assert.equal(editor.value, draft);
    assert.deepEqual(read(), start);
  }
  editor.value = source.replace('"def":40', '"def":44').replace('"def":94', '"def":97');
  const pending = apply();
  editor.attrs.oninput();
  await pending;
  assert.deepEqual(read(), start, 'a newer input wins over a pending parse');
  await apply();
  assert.equal(find(view, 'ml-error')[0].textContent, '');
  assert.deepEqual(read().controls, { ...start.controls, pressure: 44, speed: 97 });
  Doc.undo();
  assert.deepEqual(read(), start);
});

test('typed display values retain direction, units and Fluent isolates', () => {
  const bar = (id, key) => {
    panel(window.S88InstrumentSpecs[id], 0, 'play');
    return bars.find(b => b.k === key);
  };
  const { parse } = bar('melodic-tom', 'pan');
  assert.equal(parse('20.5 R'), 20.5);
  assert.equal(parse('+20 R'), 20);
  assert.equal(parse('0 L'), 0);
  assert.ok(Number.isNaN(parse('20 Right')));
  const strike = bar('concert-grand', 'strike');
  assert.equal(strike.parse('\u206810\u2069% of string'), strike.parse('10%'));
  assert.ok(Number.isFinite(strike.parse('10%')));
  const level = bar('celesta', 'level');
  assert.equal(level.parse('-6 db'), 50);
  assert.equal(level.parse('-inf dB'), 0);
  const rotor = bar('rock-organ', 'rotor');
  assert.equal(rotor.format(100), '6.72 Hz');
  assert.ok(Number.isFinite(rotor.parse('2 hz')));
  assert.ok(Number.isFinite(bar('trombone', 'slide').parse('50 MS')));
  for (const id of ['distortion-guitar', 'overdriven-guitar'])
    assert.equal(bar(id, 'coil').format(50), '4.16 cm');
  assert.equal(bar('finger-bass', 'coil').format(7), '6.24 cm');
});

test('grips describe the section and leave clamped edits alone', () => {
  const spec = window.S88InstrumentSpecs.violin;
  const { svg, grips, values } = panel(spec, 0);
  assert.equal(svg.attrs['aria-label'], spec.groups[0].label);
  const g = grips[0];
  assert.equal(g.attrs['data-song'], bars[0].song);
  assert.ok(g.attrs['aria-description']);
  g.fire('keydown', { key: 'End' });
  assert.equal(values.pressure, bars[0].max);
  delete values.pressure;
  g.fire('keydown', { key: 'ArrowUp' });
  assert.equal(values.pressure, undefined);
  g.fire('keydown', { key: 'PageDown' });
  assert.equal(values.pressure, bars[0].max - 10);
});

// Mount the DAW adapter with its normal document and a minimal dock.
function dock(U) {
  const src = readFileSync('ui/daw-devices.js', 'utf8');
  const { h, icon } = window.S88Plain;
  /** @param {string} k @param {string} name @param {() => void} go @param {Record<string, string>} [more] */
  const button = (k, name, go, more) => h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': k, onclick: go, ...more }, name);
  return Function('W', 'M', 'S', 'U', 'TR', 'msg', 'paint', 'g', 'h', 'icon', 'button', 'Z',
    src.slice(src.indexOf('const labViews'), src.indexOf('/** ID: a bus')) + 'return modelLab;')
    (window, M, () => M.song, U, { midiInto: () => -1 }, k => k, () => {}, { edit: A.editBy }, h, icon, button, { mountPictures() {} });
}

test('two identical instruments retain their own section, labels and new song paths after removal', async () => {
  const { C } = await import('./hosts-kit.mjs');
  await init(1);
  load('gm-kit');
  await C.exec('track.duplicate', { t: 0 });
  const U = { t: 0, wide: true }, box = node('dock');
  const draw = dock(U);
  const labels = t => {
    U.t = t;
    bars.length = 0;
    draw(box);
    return bars.map(b => [b.label, b.song, b.id]);
  };
  const first = labels(0);
  find(box,'lab-btn')[2].attrs.onclick();
  const next = labels(1);
  assert.notEqual(first[0][2], next[0][2]);
  bars.length = 0;
  find(box,'lab-btn')[1].attrs.onclick();
  const moved = bars.map(b => [b.label, b.song.replace('tracks.1.', 'tracks.0.'), b.id.replace('tracks.1.', 'tracks.0.')]);
  assert.equal(moved.length, 2);
  await C.exec('track.remove', { t: 0 }, { confirmed: true });
  assert.deepEqual(labels(0), moved);
  const key = window.S88InstrumentSpecs['gm-kit'].controls[0].label;
  assert.equal(A.knobAt(first[0][1]).name, window.S88L10n.t(key));
  assert.equal(A.destLabel('RACK 1', 0), window.S88L10n.t(key));
});

test('live values stay out of SPL and a standalone host receives only the changed key', async () => {
  const spec = window.S88InstrumentSpecs.violin;
  const saved = window.S88InstrumentKit.createInstrument(spec);
  const edits = [];
  const view = window.S88ModelLab.face({
    spec, values: saved.controls, t: k => k, art: {},
    source: controls => window.S88InstrumentKit.instrumentToSpl({ ...saved, controls }),
    change: (k, v) => edits.push([k, v]),
  });
  view.isConnected = true;
  find(view, 'rg')[0].sees(90);
  const header = find(view, 'ff-head')[0];
  modes(header).attrs.choose('spl');
  const [code] = find(view, 'ml-source');
  assert.equal(code.value, window.S88InstrumentKit.instrumentToSpl(saved));
  code.value = code.value.replace('pressure: 40', 'pressure: 41');
  view.sync(saved.controls);
  assert.match(code.value, /pressure: 41/, 'ending a preview keeps the draft');
  await find(view, 'pl-b ml-apply')[0].attrs.onclick();
  assert.deepEqual(edits, [['pressure', 41]]);
});

test('key repeats merge until release and a paired drag undoes both axes together', async () => {
  await init(1);
  load('violin');
  const box = node('dock');
  dock({ t: 0, wide: true })(box);
  const [grip] = find(find(box, 'ml-section')[0], 'ml-grip');
  const read = () => M.song.tracks[0].patch.instrument.controls;
  for (let i = 0; i < 2; i++) {
    grip.fire('keydown', { key: 'ArrowUp' });
    grip.fire('keydown', { key: 'ArrowUp' });
    grip.fire('keyup', { key: 'ArrowUp' });
  }
  assert.equal(read().pressure, 44);
  Doc.undo();
  assert.equal(read().pressure, 42);
  find(box, 'ml-face')[0].children[0].sync(read());
  const prior = { ...read() };
  grip.fire('pointerdown', { isPrimary: true, button: 0, timeStamp: 100, clientX: 0, clientY: 0 });
  drag.move({ clientX: 18, clientY: -16 });
  drag.end();
  assert.notEqual(read().speed, prior.speed);
  assert.notEqual(read().pressure, prior.pressure);
  Doc.undo();
  assert.deepEqual(read(), prior);
});

test('the pad picker leaves model instruments on playable tracks', async () => {
  await init(1);
  const picks = kind => A.presetPicker({ t: 0, for: kind }).items;
  const pads = picks('pad');
  assert.ok(pads.length);
  assert.ok(pads.every(p => !p.rec.patch.instrument));
  assert.ok(picks('patch').some(p => p.rec.patch.instrument?.id === 'gm-kit'));
});

test('the portrait uses projected coordinates and edits the same controls as the cutaway', () => {
  const photos = Object.getOwnPropertyDescriptor(window, 'S88InstrumentPhotos');
  const points = Object.getOwnPropertyDescriptor(window, 'S88InstrumentPoints');
  try {
    Object.assign(window, { S88InstrumentPhotos: ['trumpet'],
      S88InstrumentPoints: { trumpet: [[202,151],[110,100],[150,120],[400,320]] } });
    const { view, grips, values } = panel(specs.find(s => s.id === 'trumpet'), 0);
    const [overlay] = find(view, 'ml-pointer');
    assert.match(String(overlay), /M202 151L/);
    const [handle] = find(overlay, 'ml-grip');
    const before = values.breath;
    handle.fire('pointerdown', { isPrimary: true, button: 0, clientX: 0, clientY: 0 });
    drag.move({ clientX: 12, clientY: 0 });
    assert.ok(values.breath > before);
    assert.equal(Number(grips[0].attrs['aria-valuenow']), values.breath);
    drag.cancel();
    assert.equal(values.breath, before);
    const [figure] = find(view, 'ml-figure');
    const image = figure.children.find(child => child?.tag === 'img');
    image.attrs.onerror();
    assert.match(String(figure), /trumpet/i);
    const selector = modes(find(view, 'ff-head')[0]);
    for (const mode of ['play', 'edit']) {
      selector.attrs.choose(mode);
      assert.equal(find(view, 'ml-pointer').length, 0);
      assert.match(String(figure), /trumpet/i);
    }
  } finally {
    if (photos) Object.defineProperty(window, 'S88InstrumentPhotos', photos);
    else Reflect.deleteProperty(window, 'S88InstrumentPhotos');
    if (points) Object.defineProperty(window, 'S88InstrumentPoints', points);
    else Reflect.deleteProperty(window, 'S88InstrumentPoints');
  }
});

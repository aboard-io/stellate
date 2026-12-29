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
let drag;
window.S88Hold = { start(e, options) { return drag = options; } };
window.S88Plain = { h: node, choice: () => node('nav'), icon() {} };
window.S88MusicLabels = { noteName: String };
const bars = [];
window.S88Controls = { HUES: {}, ICONS: {}, control(o) {
  let v = o.value;
  bars.push(o);
  return Object.assign(node('slider'), { sees(n) { v = n; }, stands: () => v });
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

test('every section has two named, movable handles synchronized with its own sliders', () => {
  assert.equal(specs.length, 77);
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
      view.sync({ [k]: max });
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
    assert.equal(signed, 74);
  }
});

const path = ['tracks', 0, 'patch'];
function load(id) {
  const { patch } = bank.find(p => p.patch.instrument?.id === id);
  Doc.dispatch([O.set(['tracks', 0, 'mode'], 0), O.set(path, M.patch(patch))], { label: id });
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

test('rack modulation stays centered on the edited drum, independent of its factory slot', async () => {
  await init(1);
  load('gm-kit');
  const { view } = panel(window.S88InstrumentSpecs['gm-kit'], 0);
  view.sync({ skinslevel: 62 });
  assert.equal(bars[0].ofSong(50), 62);
  assert.equal(bars[0].ofSong(55), 67);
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

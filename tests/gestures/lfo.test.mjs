// LFO names, the active routes of a sound, and the marks that should be running.
import assert from 'node:assert/strict';
import { begin } from '../../tools/compose/session.cjs';
import { glass } from './glass.mjs';

const { M, C } = await begin(), { S88App: A, S88Doc: D, S88L10n: L, S88Schema } = window;
const t = 2, noop = () => {};
let cards, calls = 0;
const g = glass(['ui/kit/frames.js', 'ui/kit/plain.js', 'ui/kit/hold.js', 'ui/mod-table.js', 'ui/mod-live.js',
  'ui/mod-drag.js', 'ui/mod-bar.js', 'ui/kit/lfo-shape.js', 'ui/daw-lfo.js', 'ui/daw-moving.js', 'ui/daw-moves.js', 'ui/daw-grid.js'], {
  S88: M, S88App: A, S88Doc: D, S88L10n: L, S88C: C, S88Faults: { run: (f, ...a) => f(...a) }, S88Schema, S88Ops: window.S88Ops,
  S88Units: { number: String, percent: String, degrees: String, ms: String, seconds: String }, S88D: window.S88D, S88Daw: { plug: (_, f) => { cards = f; } }, S88EnvelopeBox: { places: () => [] },
  innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, setInterval: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop }),
  getComputedStyle: () => ({ paddingLeft: '0', paddingRight: '0', paddingTop: '0', paddingBottom: '0', getPropertyValue: (/** @type {string} */ key) => key === '--mod' ? '7.5px' : '' }),
  MutationObserver: class { observe() {} disconnect() {} },
  IntersectionObserver: class { constructor(f) { this.f = f; } observe(target) { this.f([{ target, isIntersecting: true }]); } unobserve() {} }
});
const { win, root, doc } = g, { h, lfos } = win.S88Plain, live = win.S88ModLive;
const test = (name, check) => {
  try { check(); console.log('ok  ', name); }
  catch (e) { console.log('FAIL', name, e); process.exitCode = 1; }
};
test('localized digits and isolated numbers keep one sign and the spoken name', () => {
  try {
    for (const code of ['en', 'ar', 'bn', 'ur', 'ar-XB']) {
      L.setLang(code, false);
      const name = L.t('moving-wave', { index: 2 }), src = L.t('moving-src-wave-1');
      const label = h('span', null, lfos(name + ', ' + src));
      assert.equal(label.querySelectorAll('svg').length, 2, code);
      assert.equal(label.textContent, name + ', ' + src);
      for (const i of label.querySelectorAll('i')) assert.doesNotMatch(i.textContent, /[\u2068\u2069]/);
    }
  } finally { L.setLang('en', false); }
});
test('a catalog arriving after the first paint changes the sign', () => {
  lfos('LFO 3');
  win.S88L10n = { ...L, t: (id, args) => id === 'moving-wave' ? 'Wave ' + args.index : L.t(id, args) };
  try { assert.equal(h('b', null, lfos('Wave 3')).querySelectorAll('svg').length, 1); }
  finally { win.S88L10n = L; }
});
const helpers = { TR: { midiInto: () => -1 }, say: noop, U: { t, open: new Set() }, nice: s => s[0] + s.slice(1).toLowerCase(), color: () => 'red',
  X: { own: () => [] }, K: () => h('div'), headWide: () => 240, bars: () => 4, secBars: s => s.bars, patAt: () => -1 };
win.S88Controls = {
  gather: list => list, control: o => h('div', { class: 'rg', 'data-k': o.id }),
  waved: parts => Object.assign(h('div', { class: 'rg-strip' }, h('button', { class: 'rg-name' }), h('div', { class: 'rg-shape' })), { parts, ghost: noop })
};
const s = A.INIT.song(), patch = s.tracks[t].patch;
patch.lfo = Array.from({ length: 4 }, () => M.lfo({ div: 1 }));
patch.mod = [{ src: 2, dst: 'OFF', amt: 20 }, { src: 3, dst: 'LFO 1 RATE', amt: 0 }, { src: 1, dst: 'CUTOFF', amt: 50, via: 12 }];
D.load(s);
const bar = win.S88ModBar(helpers), chips = bar.bar(); root.append(chips);
const grid = win.S88DawGrid(helpers), body = Object.assign(h('div'), { clientWidth: 1024, clientHeight: 351 });
root.append(body);
const mods = cards(helpers), waves = mods.find(m => m.id === 'lfos2'), routes = mods.find(m => m.id === 'routes2');
grid.lay(body, [waves]);
test('the card is one LFO, large, and all of its settings stand beside it', () => {
  assert.equal(body.querySelectorAll('.lf-pic').length, 1);
  assert.equal(body.querySelector('.g-more'), null);
  for (const k of ['phase', 'wait', 'delay', 'depth', 'skew', 'glide']) assert.ok(body.querySelector(`[data-k="tracks.2.patch.lfo.2.${k}"]`), k);
  assert.ok(parseFloat(body.style.gridTemplateColumns) >= 3 * 307.5);
});
test('via is active, while OFF and zero are idle and zero remains editable', () => {
  for (const [i, src] of win.S88Movers.LFOS.entries()) {
    assert.equal(chips.querySelector('[data-k="mover.' + src + '"]').classList.contains('idle'), i !== 2);
  }
  assert.equal(win.S88Moving.show(t, -1, 3), 'lfos2');
  body.replaceChildren(); grid.lay(body, [cards(helpers).find(m => m.id === 'lfos2')]);
  assert.ok(body.querySelector('[data-k="tracks.2.patch.mod.1.amt"]'));
});
test('destinations and the selected source keep the spoken name', () => {
  const list = routes.sections[0].body();
  assert.ok(list.querySelector('[data-k=rdst1]').querySelector('.lfo-n'));
  assert.match(list.querySelector('[data-k=rsrc1]').getAttribute('aria-label'), /LFO 2/);
  assert.match(routes.more()[0].body().querySelector('[data-k=rvia2]').getAttribute('aria-label'), /LFO 3/);
});
test('a keyboard pickup has a sign in its announcement', () => {
  const chip = chips.querySelector('[data-k="mover.3"]');
  chip.querySelector('svg').cloneNode = () => h('svg');
  chip.focus(); g.key('Enter');
  const tag = root.querySelector('.mvtag'); g.key('Escape');
  assert.ok(tag.querySelector('b').querySelector('.lfo-n'));
});
test('only the live LFO steps, and the last route going away stops the loop', () => {
  const model = Reflect.get(M, '_internal');
  const value = model.lfoValue;
  model.lfoValue = (/** @type {unknown[]} */ ...args) => { ++calls; return value(...args); };
  try {
    live.start(helpers); g.wait(50);
    calls = 0; g.wait(32); assert.equal(calls, 1);
    C.exec('mod.remove', { k: 2 }, { at: { track: t } }); bar.paint(); g.wait(100);
    const frames = live.spent.n; g.wait(200); assert.equal(live.spent.n, frames);
  } finally { model.lfoValue = value; }
});
test('Movement names and removes the same wave as Arrange', () => {
  const moves = win.S88DawMoves(helpers);
  win.HTMLElement.prototype.getContext = () => new Proxy({}, { get: () => noop });
  const grown = moves.grown(root);
  grown.show({ id: 'moves', t, of: 'Track' }, 1, { U: 30, top: 0, x: 0, y: 0, h: 320, ny: 0, nh: 0, regions: noop });
  const head = grown.el.querySelector('.rh');
  assert.ok(head.querySelector('.lfo-n'));
  head.querySelector('.lane-x').dispatchEvent(new win.Event('click'));
  assert.equal(M.song.tracks[t].patch.mod[1].src, 0);
});

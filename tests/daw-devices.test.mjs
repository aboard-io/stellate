// The Arrange dock and the playing cards share the same track selection.
import { existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { glass } from './gestures/glass.mjs';

/**
 * @typedef {{ id: string }} Card
 * @typedef {{
 *   S88Plain: { h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: object): HTMLElementTagNameMap[K] },
 *   S88ModelLab: { face(): HTMLElement },
 *   S88DawDevices(g: object): { draw(box: HTMLElement): void },
 *   S88DawRecord: { cards(g: object): Card[] }
 * }} DockWindow
 */
/** @param {unknown} win @returns {asserts win is DockWindow} */
function assertDock(win) {
  assert.ok(win && typeof win === 'object' && 'S88Plain' in win && 'S88DawRecord' in win && 'S88DawDevices' in win);
}

/** @param {unknown} win @returns {asserts win is { S88DawFiles: {items(g: object, box: object): {label:string}[]} }} */
function assertFiles(win) {
  assert.ok(win && typeof win === 'object' && 'S88DawFiles' in win);
}

const locale = { t: String, number: String };

/** @param {number} innerWidth */
function arrange(innerWidth) {
  const tracks = [
    { mode: 3, name: 'Drums' },
    { mode: 0, name: 'Keys', patch: { instrument: { id: 'piano', controls: {} } } },
    { mode: 0, name: 'Synth', patch: {} },
    { mode: 4, name: 'Audio', clips: [{media:'sample'}] },
    { mode: 4, name: 'Empty' },
    { mode: 0, name: 'Singer', patch: {} },
  ];
  const U = { t: 0, open: new Set() };
  let into = -1, synced = 0;
  const page = glass(['ui/kit/plain.js', 'ui/daw-devices.js', 'ui/daw-playing.js'], {
    innerWidth, S88: { song: { tracks }, whos: () => tracks.map((_, id) => ({ id })), octave: () => null,
      get looper() { throw new Error('The instrument read the looper'); } },
    S88App: {}, S88C: {}, S88L10n: locale, S88MusicLabels: { noteName: String },
    S88DawTracks: {}, S88DawMixing: () => ({}), S88DawVoice: { singing: () => U.t === 5 },
    S88DawSinger: { panel: () => [{ id: 'singer' }] },
    S88DawRacks: () => ({ card: () => null }), S88SynthIcons: { of: () => ({}) },
    S88Doc: {}, S88Controls: {}, S88InstrumentSpecs: { piano: {} },
  });
  const { win, root } = page;
  assertDock(win);
  const { h } = win.S88Plain;
  win.S88ModelLab = { face: () => Object.assign(h('article'), { sync() { synced++; } }) };
  const g = {
    U, TR: { midiInto: () => into, midiTo: () => h('select') },
    Z: { instrument: () => [], lamp() {}, LIGHT: {} }, nice: String, tint() {}, color: () => 'red',
    homeNote: () => 60, paint() {}, soundCards: () => U.t === 0 ? [{id:'pads'}, {id:'pad0'}] : [{id:'audio'}],
    D: {
      /** @param {HTMLElement} body @param {Card[]} list */
      lay(body, list) {
        for (const q of list) body.append(h('div', { 'data-card': q.id }));
      } },
  };
  const dock = win.S88DawDevices(g);
  return { root, U, tracks, create: h, route() { into = 1; }, synced: () => synced,
    draw: () => dock.draw(root), playing: () => win.S88DawRecord.cards(g).map(q => q.id) };
}

for (const width of [390, 1360]) {
  test('no instrument, kit, audio track or singer opens a looper at ' + width, () => {
    const { root, U, tracks, draw, playing } = arrange(width);
    const expected = ['[data-card=pads]', 'article', '[data-card=device2]', '[data-card=audio]', '[data-card=audio]', '[data-card=singer]'];
    for (const [i, selector] of expected.entries()) {
      U.t = i;
      draw();
      assert.ok(root.querySelector(selector), tracks[i]?.name);
      assert.equal(root.querySelector('[data-card=keys], [data-card=loops], .py-ring, .ml-next, [data-k=looplab]'), null);
      assert.deepEqual(Array.from(playing()), tracks[i]?.mode === 4 ? [] : ['keys', 'record']);
    }
  });

  test('one mounted instrument keeps its draft and MIDI route at ' + width, () => {
    const { root, U, create, route, synced, draw } = arrange(width);
    U.t = 1;
    for (const routed of [false, true]) {
      if (routed) { U.t = 0; route(); }
      draw();
      const strip = root.querySelector('.ml-strip'), panel = root.querySelector('article');
      assert.ok(strip && panel && strip.matches('[data-scroll]'));
      assert.equal(strip.children.length, routed ? 2 : 1);
      assert.equal(strip.lastChild, panel.parentElement);
      const select = strip.querySelector('select');
      if (routed) {
        assert.ok(select);
        assert.equal(select.parentElement, strip.firstChild);
        assert.notEqual(select.parentElement, panel.parentElement);
      } else assert.equal(select, null);
      const draft = create('textarea');
      draft.value = 'unfinished SPL';
      panel.append(draft);
      const before = synced();
      draw();
      assert.equal(synced(), before + 1);
      assert.equal(root.querySelector('article'), panel);
      assert.equal(root.querySelector('textarea')?.value, 'unfinished SPL');
      assert.equal(root.querySelector('select'), select);
    }
  });
}

for (const width of [820,821,960,961,1090,1091]) test('song menu fills gaps in the bar at '+width, () => {
  const page = glass(['ui/daw-files.js'], {
    innerWidth:width, S88:{}, S88L10n:locale, S88App:{capture:{fresh:()=>false}},
    S88Doc:{canUndo:()=>false,canRedo:()=>false},
  });
  const { win } = page;
  assertFiles(win);
  const rows = win.S88DawFiles.items({}, page.root).map(item=>item.label);
  assert.equal(rows.includes('app-key-and-scale…'), width <= 1090);
  assert.equal(rows.includes('app-back-to-start'), width <= 960);
  assert.equal(rows.includes('app-tempo…'), width <= 820);
});

test('Model Lab fills the dock at touch and desktop sizes', async t => {
  const { chromium } = await import('playwright-core');
  const executablePath = process.env.CHROME_PATH || chromium.executablePath();
  if (!existsSync(executablePath)) return t.skip('Set CHROME_PATH to a Chromium executable.');
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const page = await browser.newPage({ hasTouch: true });
  await page.setContent('<main id="daw" class="pl"><div id="dock" style="position:fixed;inset:0"></div></main>');
  const file = (/** @type {string} */ name) => new URL('../ui/'+name,import.meta.url).pathname;
  for (const name of ['kit/plain','daw','daw-mixer','kit/fx-face','kit/model-lab']) await page.addStyleTag({path:file(name+'.css')});
  await page.evaluate(() => {
    const tracks = [{name:'Midi'}, {name:'Electric concert piano', mode:0, patch:{instrument:{id:'piano',controls:{}}}}];
    Object.assign(window, {
      S88: {song:{tracks},whos:()=>[{id:1},{id:2}]},
      S88Doc:{}, S88App:{}, S88C:{when:()=>true}, S88Frames:{on(){}}, S88Icons:{svg:()=>''},
      S88L10n:{t:(/** @type {string} */ id)=>id.replace(/^playing-/,'').replaceAll('-',' '),number:String},
      S88DawTracks:{}, S88DawMixing:()=>({}), S88Controls:{gather:(/** @type {unknown} */ v)=>v}, S88InstrumentSpecs:{piano:{}},
      S88ModelLab:{face(){
        const el=document.createElement('article');
        el.className='ff inside ff-lab model-lab';
        el.innerHTML='<div class="ml-frame"><header>Model</header><div class="ff-body"><div style="height:940px">Settings</div></div></div>';
        return Object.assign(el,{sync(){}});
      }},
    });
  });
  for (const name of ['kit/plain','daw-grid','daw-devices']) await page.addScriptTag({path:file(name+'.js')});
  await page.evaluate(() => {
    /** @param {Window} w @returns {asserts w is Window & {S88DawGrid(g: object): object, S88DawDevices(g: object): {draw(box: Element): void}}} */
    function loaded(w) {
      if (!('S88DawGrid' in w && 'S88DawDevices' in w)) throw new Error('missing dock scripts');
    }
    loaded(window);
    const g = {U:{t:0,open:new Set()},TR:{midiInto:()=>1,midiTo:()=>document.createElement('select')},
      Z:{},color:()=>'red',tint:()=>'',nice:String,paint:()=>draw(),playing:()=>true};
    const devices = window.S88DawDevices({...g,D:window.S88DawGrid(g)});
    const dock = document.querySelector('#dock');
    if (!dock) throw new Error('missing dock');
    const draw = () => devices.draw(dock);
    Object.assign(window, {draw});
  });
  for (const width of [320,390,720,820,1280]) {
    await page.setViewportSize({width,height:640});
    const issues = await page.evaluate(() => {
      if (!('draw' in window) || typeof window.draw !== 'function') throw new Error('missing draw');
      window.draw();
      const strip = document.querySelector('.ml-strip'), panel = strip?.querySelector('article');
      const route = strip?.querySelector('select')?.getBoundingClientRect();
      if (!strip || !panel || !route) return ['missing instrument or route'];
      const face = panel.getBoundingClientRect(), errors = [];
      if (route.bottom > face.top || route.top < 0 || route.height < 1) errors.push('covered route');
      if (face.left !== 0 || face.right !== innerWidth || strip.scrollWidth > strip.clientWidth) errors.push('width');
      if (getComputedStyle(strip).scrollSnapType !== 'none') errors.push('scroll snap');
      if (innerWidth <= 820) {
        if (strip.scrollHeight <= strip.clientHeight) errors.push('outer scroll');
        for (const e of Array.from(strip.querySelectorAll('.ff-body,.grid-lay')))
          if (e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY !== 'visible') errors.push(e.className);
      } else if (face.bottom !== innerHeight || strip.scrollHeight > strip.clientHeight) errors.push('height');
      return errors;
    });
    assert.deepEqual(issues,[],width+' '+JSON.stringify(issues));
  }
});

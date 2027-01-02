// The Arrange dock and the playing cards share the same track selection.
import { existsSync, readFileSync } from 'node:fs';
import { parse, list } from 'postcss';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as instruments from '../kits/instrument-kit/spec.mjs';
import { glass } from './gestures/glass.mjs';

/**
 * @typedef {{ id: string, acts?: (HTMLElement | false | null | undefined)[], actsW?: number }} Card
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

test('plane mixing records notes without addressing the removed Loops card', () => {
  const plane = readFileSync('tests/browser/plane-mixing.mjs', 'utf8');
  assert.match(plane, /assert\.equal\(await notes\(\), 2\)/);
  assert.doesNotMatch(plane, /data-k=["']?loop[0-3]|card\(['"]loops['"]\)|S88\.looper/);
});

test('the guides point to Looplab and the Room instead of the removed card', () => {
  const daw = readFileSync('docs/DAW.md', 'utf8');
  const recording = readFileSync('docs/machine/recording.md', 'utf8');
  assert.doesNotMatch(daw, /looper with the track controls/i);
  assert.match(daw, /Looplab.*FX|FX.*Looplab/);
  assert.doesNotMatch(recording, /Devices\*\* has a looper/);
  assert.match(recording, /Room.*Looper/);
  assert.equal(existsSync('ui/docs/img/live-looper.png'), false);
});

const locale = { t: String, number: String, fromKey:String };

/** @param {number} innerWidth @param {boolean} [primary] @param {{ drumPlug?: boolean }} [opts] */
function arrange(innerWidth, primary=false, opts={}) {
  const tracks = [
    { mode: 3, name: 'Drums', kit:[{ops:[{type:'DRUM'}]}] },
    { mode: 0, name: 'Keys', patch: { instrument: { id: 'piano', controls: {} } } },
    { mode: 0, name: 'Synth', patch: { ops: [{ type: 'OSC' }] } },
    { mode: 4, name: 'Audio', clips: [{media:'sample'}] },
    { mode: 4, name: 'Empty' },
    { mode: 0, name: 'Singer', patch: {ops:[{type:'VOICE',engine:6}]} },
  ];
  /** @type {{ t: number, pad: number, open: Set<string>, wide?: boolean }} */
  const U = { t: 0, pad:0, open: new Set() };
  /** @type {Card[]} */
  let laid = [];
  let into = -1, synced = 0;
  const page = glass(['ui/kit/plain.js', 'ui/daw-devices.js', 'ui/daw-playing.js'], {
    innerWidth, S88InstrumentKit:primary ? instruments : undefined, S88: { song: { tracks }, whos: () => tracks.map((_, id) => ({ id })), octave: () => null,
      get looper() { throw new Error('The instrument read the looper'); } },
    S88App: { notesTake: { on: () => false, counting: () => null, told() {} } }, S88C: {}, S88L10n: locale, S88MusicLabels: { noteName: String },
    S88DawTracks: {}, S88DawMixing: () => ({}), S88DawVoice: { singing: () => U.t === 5, items: () => [] },
    S88DawSinger: { panel: () => [{ id: 'singer' }] },
    S88DawRacks: () => ({
      card: (/** @type {number} */ t, /** @type {{ acts?: (HTMLElement | false | null | undefined)[] }} */ o) =>
        opts.drumPlug && t === 0 ? { id: 'plug0', acts: o?.acts || [] } : null,
    }), S88SynthIcons: { of: () => ({}) },
    S88Doc: {}, S88Controls: {}, S88InstrumentSpecs: { piano: {} },
  });
  const { win, root } = page;
  assertDock(win);
  const { h } = win.S88Plain;
  win.S88ModelLab = { face: () => Object.assign(h('article', { class: 'ff inside ff-lab model-lab' }), { sync() { synced++; } }) };
  const g = {
    U, TR: { midiInto: () => into, midiTo: () => h('button', { class: 'midito' }) },
    Z: { mountPictures() {}, instrument: () => [], lamp() {}, LIGHT: {} }, nice: String, tint() {}, color: () => 'red',
    K:()=>h('div'), homeNote: () => 60, paint() { dock.draw(root); }, soundCards: () => U.t === 0 ? [{id:'pads'}, {id:'pad0'}] : U.t === 2 ? [{id:'deep-op'}, {id:'deep-filter'}] : [{id:'audio'}],
    D: {
      /** @param {HTMLElement} body @param {Card[]} list */
      lay(body, list) {
        laid = list.slice();
        for (const q of list) body.append(h('div', { 'data-card': q.id }));
      } },
  };
  const dock = win.S88DawDevices(g);
  return { root, U, tracks, create: h, route() { into = 1; }, synced: () => synced, cards: () => laid,
    draw: () => dock.draw(root), playing: () => win.S88DawRecord.cards(g).map(q => q.id) };
}

for (const width of [390, 1360]) {
  test('the primary panel keeps the pads and singer beside it, omits deep cards, and guards phone actions at '+width,()=>{
    const {root,U,draw,cards}=arrange(width,true);
    draw();
    assert.ok(root.querySelector('[data-card=primary0]'));
    assert.ok(root.querySelector('[data-card=pads]'));
    const p0 = cards().find(c => c.id === 'primary0');
    assert.ok(p0);
    const keys0 = (p0.acts || []).flatMap(el => (el && typeof el === 'object' && 'dataset' in el ? [el.dataset.k] : []));
    assert.equal(keys0.includes('instrument.menu'), true);
    assert.equal(keys0.includes('all'), true);
    assert.equal(keys0.includes('sound'), width > 820);
    assert.equal(p0.actsW, width <= 820 ? 130 : 190);
    U.t=2;
    draw();
    assert.deepEqual(Array.from(cards().map(c => c.id)), ['primary2']);
    U.t=5;
    draw();
    assert.ok(root.querySelector('[data-card=primary5]'));
    assert.ok(root.querySelector('[data-card=singer]'));
  });

  test('drum machine wide view keeps the All button to return to compact view at ' + width, () => {
    const { U, draw, cards } = arrange(width, true, { drumPlug: true });
    U.t = 0;
    U.wide = true;
    draw();
    const plug = cards().find(c => c.id === 'plug0');
    assert.ok(plug);
    const allBtn = (plug.acts || []).find(el => el && el.dataset.k === 'all');
    assert.ok(allBtn, 'drum machine wide view must include an All button back');
    allBtn.click();
    assert.equal(U.wide, false);
    assert.ok(cards().some(c => c.id === 'primary0'));
  });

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
      const routeButton = strip.querySelector('button.midito');
      if (routed) {
        assert.ok(routeButton);
        assert.equal(routeButton.parentElement, strip.firstChild);
        assert.notEqual(routeButton.parentElement, panel.parentElement);
      } else assert.equal(routeButton, null);
      const draft = create('textarea');
      draft.value = 'unfinished SPL';
      panel.append(draft);
      const before = synced();
      draw();
      assert.equal(synced(), before + 1);
      assert.equal(root.querySelector('article'), panel);
      assert.equal(root.querySelector('textarea')?.value, 'unfinished SPL');
      assert.equal(root.querySelector('button.midito'), routeButton);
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

// Use the page's sheet order and the same selectors as the mounted dock.
const sheets = ['kit/plain','kit/fx-face','kit/model-lab','daw','daw-tracks','daw-mixer'];
const css = parse(sheets.map(name => readFileSync('ui/'+name+'.css','utf8')).join('\n'));

/** Specificity of the dock selectors, including the strongest :is or :not arm.
 * @param {string} selector @returns {number} */
function specificity(selector) {
  let score = 0;
  const simple = selector.replace(/:(is|not)\(([^()]+)\)/g, (_, _kind, arms) => {
    score += Math.max(...list.comma(arms).map(specificity));
    return '';
  });
  return score + 10000 * (simple.match(/#/g)?.length ?? 0)
    + 100 * (simple.match(/[.[:]/g)?.length ?? 0)
    + (simple.match(/(?:^|[ >+])\w+/g)?.length ?? 0);
}

/** @param {Element} el @param {number} width @param {string} pointer */
function winning(el, width, pointer) {
  const values = new Map(), scores = new Map();
  css.walkRules(rule => {
    const parent = rule.parent;
    if (parent?.type === 'atrule') {
      if (parent.name !== 'media') return;
      const applies = list.comma(parent.params).some(query => query.split(/\s+and\s+/).every(term => {
        const limit = /\((max|min)-(width|height):\s*(\d+)px\)/.exec(term);
        if (!limit) return term.replaceAll(' ', '') === '(pointer:'+pointer+')';
        const size = limit[2] === 'width' ? width : 640;
        return limit[1] === 'max' ? size <= Number(limit[3]) : size >= Number(limit[3]);
      }));
      if (!applies) return;
    }
    for (const selector of rule.selectors) {
      if (selector !== ':root' && !el.matches(selector)) continue;
      const weight = specificity(selector);
      rule.walkDecls(decl => {
        if (selector === ':root' && !decl.prop.startsWith('--')) return;
        const rank = (decl.important ? 1000000 : 0) + weight;
        if (rank < scores.get(decl.prop)) return;
        scores.set(decl.prop, rank);
        values.set(decl.prop, decl.value);
      });
    }
  });
  /** @param {string} prop @returns {string} */
  function value(prop) {
    return (values.get(prop) ?? '').replace(/var\((--[\w-]+)\)/g, (/** @type {string} */ _match, /** @type {string} */ name) => value(name));
  }
  return value;
}

for (const width of [320,390,720,820]) for (const pointer of ['fine','coarse']) {
  test('docked face and MIDI button at '+width+' with '+pointer+' pointer', () => {
    const { root, route, draw } = arrange(width);
    root.classList.add('pl');
    route();
    draw();
    const panel = root.querySelector('.ml-strip .ml-face article');
    const button = root.querySelector('.ml-strip .dvmidi button.midito');
    assert.ok(panel && button);
    const face = winning(panel, width, pointer), midi = winning(button, width, pointer);
    assert.deepEqual(['width','max-height','border-radius','position','overflow'].map(face),
      ['auto','none','0','relative','visible']);
    const height = Math.max(...['height','min-height'].map(key => parseFloat(midi(key) || '0')));
    assert.ok(height >= 44, 'MIDI button is '+height+'px');
  });
}

test('Model Lab fills the dock at touch and desktop sizes', async t => {
  const { chromium } = await import('playwright-core');
  const executablePath = process.env.CHROME_PATH || chromium.executablePath();
  if (!existsSync(executablePath)) return t.skip('Set CHROME_PATH to a Chromium executable.');
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const page = await browser.newPage({ hasTouch: true });
  await page.setContent('<main id="daw" class="pl"><div id="dock" style="position:fixed;inset:0"></div></main>');
  const file = (/** @type {string} */ name) => new URL('../ui/'+name,import.meta.url).pathname;
  for (const name of sheets) await page.addStyleTag({path:file(name+'.css')});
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
    const g = {U:{t:0,open:new Set()},TR:{midiInto:()=>1,midiTo:()=>Object.assign(document.createElement('button'),{className:'midito',textContent:'Electric concert piano'})},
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
      const route = strip?.querySelector('button.midito')?.getBoundingClientRect();
      if (!strip || !panel || !route) return ['missing instrument or route'];
      const face = panel.getBoundingClientRect(), errors = [];
      if (route.bottom > face.top || route.top < 0 || route.height < 44) errors.push('covered route');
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

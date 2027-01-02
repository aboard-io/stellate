import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'postcss';
import { glass } from './gestures/glass.mjs';

/** @typedef {{id:string, sound:number, mode:number, patterns:{notes:{n:number}[],len:number}[]}} Voice */
/** @typedef {{tracks: Voice[]}} Song */
/** @typedef {{id:string, t:number, sound?:number}} Choice */
/** @typedef {{on:string, end():void, stop():void, hear(e:object):Promise<void>, watch(f:(id:string)=>void):()=>void}} Ear */
/** @typedef {{S88InstrumentName:{connect(g:object):void, route(hash:string):boolean, button(t:number,name:string):HTMLElement|null},
 * S88BrowseHear(g:object,how:object):Ear, Event:typeof Event, HTMLElement:typeof HTMLElement, document:Document}} PickerWindow */
/** @param {unknown} win @returns {asserts win is PickerWindow} */
function check(win) {
  assert.ok(win && typeof win === 'object' && 'S88InstrumentName' in win && 'S88BrowseHear' in win);
}

function catalog() {
  const families = ['Keyboards', 'Guitars and plucked strings', 'Basses', 'Bowed strings', 'Woodwinds', 'Brass',
    'Free reeds and organs', 'Mallets and bells', 'Drums and percussion', 'Voices', 'Synthesizers', 'Textures and sound effects', 'Samples']
    .map((name, f) => {
      const family = 'group' + f, picture = f === 3 ? 'kit/shelf/preset-bow-cello.webp' : null;
      const kinds = Array.from({ length: f === 3 ? 2 : 1 }, (_, k) => {
        const kind = family + '-' + k;
        const entries = Array.from({ length: f === 3 ? (k ? 3 : 4) : f < 3 ? 2 : 3 }, (_, i) => {
          const label = f === 3 ? (k ? ['Viola', 'Violin', 'Fiddle'] : ['Cello', 'Bass viol', 'Tenor viol', 'Double bass'])[i] : null;
          const title = label || name + ' ' + (i + 1);
          return { id: kind + '-' + i, family, kind, name: title, about: name, words: [title], picture: i || k ? null : picture,
            sounds: (i ? ['Soft'] : ['Soft', 'Bright']).map(sound => ({ name: sound, for: title, about: name })) };
        });
        return { id: kind, name: k ? 'High' : 'Low', entries };
      });
      return { id: family, name, color: 'teal', picture, kinds };
    });
  const entries = families.flatMap(f => f.kinds.flatMap(k => k.entries));
  /** @param {string} id */
  const get = id => entries.find(e => e.id === id) || null;
  return { ready: async () => {}, families: () => families, all: () => entries, get,
    /** @param {Voice} track */
    of(track) { const entry = get(track.id); return entry && { entry, sound: track.sound }; },
    /** @param {string} text */
    find(text) {
      if (text === 'Bríght celo') return entries.filter(e => e.name === 'Cello').map(entry => ({ entry, sound: 1 }));
      return entries.filter(e => e.name.includes(text)).map(entry => ({ entry }));
    }
  };
}
const settle = () => new Promise(resolve => setImmediate(resolve));
const css = parse(readFileSync('ui/instrument-picker.css', 'utf8'));
/** @param {number} width */
function columns(width) {
  let count = 0;
  css.walkDecls('--columns', rule => {
    const parent = rule.parent?.parent;
    if (parent && 'params' in parent) {
      const m = /(min|max)-width: (\d+)px/.exec(String(parent.params));
      if (!m || (m[1] === 'min' ? width < Number(m[2]) : width > Number(m[2]))) return;
    }
    count = Number(rule.value);
  });
  return count;
}

/** @param {number} innerWidth @param {boolean} [loaded] */
function setup(innerWidth, loaded = true) {
  const source = catalog();
  assert.equal(source.all().length, 40);
  const track = { id: 'group3-0-0', sound: 0, mode: 0, patterns: [{ notes: [{ n: 65 }], len: 16 }] };
  const song = { tracks: [track] };
  /** @type {Choice[]} */ const edits = [];
  /** @type {Song[]} */ const heard = [];
  /** @type {string[]} */ const files = [];
  /** @type {Set<()=>void>} */ const statusTo = new Set();
  const viewport = Object.assign(new EventTarget(), { height: 510, offsetTop: 0 });
  let hash = '#song', under = hash, backs = 0, quiet = 0, playing = false;
  const history = { state: {},
    /** @param {object} state @param {string} _ @param {string} url */
    replaceState(state, _, url) { this.state = state; hash = url; },
    /** @param {object} state @param {string} _ @param {string} url */
    pushState(state, _, url) { under = hash; this.replaceState(state, _, url); },
    back() { backs++; hash = under; this.state = {}; }
  };
  const { win, key, wait } = glass(['ui/kit/plain.js', 'ui/kit/synth-icons.js', 'ui/browse-hear.js',
    'ui/instrument-name.js', ...(loaded ? ['ui/instrument-picker.js'] : [])], {
    innerWidth, URLSearchParams, history, visualViewport: viewport, location: { get hash() { return hash; } }, S88: { song, statusTo, heardSteps: () => 0 },
    S88Instruments: loaded ? source : undefined,
    S88Rooms: { need: async (/** @type {string[]} */ ...names) => { files.push(...names); } },
    S88L10n: { t: (/** @type {string} */ id, /** @type {{n?:number}} */ o) => o?.n ? o.n + ' results' : id },
    S88C: { when: (/** @type {string} */ _, /** @type {Choice} */ a) => a.id !== 'group3-0-3', whyNot: () => 'Unavailable',
      exec(/** @type {string} */ id, /** @type {Choice & { song?: Song, back?: boolean }} */ a, /** @type {{instrumentNotice?(text:string):void}} */ options) {
        if (id === 'song.load') { // (the picker's way back)
          const initial = a.song?.tracks[0]; assert.ok(initial && a.back);
          edits.push({ t: 0, id: initial.id, sound: initial.sound }); Object.assign(track, initial); return true;
        }
        if (id === 'library.hush') { ear.stop(); return true; }
        // (what library.hear makes of it is tests/commands/shelves.js's. Here it is the track's own part, or a phrase where there is none)
        if (id === 'library.hear') {
          const entry = a.id.replace('instrument:', ''), [pattern] = track.patterns, notes = pattern?.notes.length ? pattern.notes : [{ n: 60 }, { n: 64 }];
          assert.equal(Reflect.get(a, 'phrase'), 'line');
          return ear.hear({ id: 'instrument:' + a.t + ':' + entry + ':' + (a.sound ?? 0), name: entry,
            make: async () => ({ song: { tracks: [{ ...track, id: entry, sound: a.sound ?? 0, patterns: [{ len: 32, notes }] }] } }) });
        }
        options?.instrumentNotice?.('2 automation lanes and 1 MIDI knob had no match');
        assert.equal(id, 'track.instrument'); edits.push(a); Object.assign(track, { id: a.id, sound: a.sound }); return true;
      } },
    S88Ops: { clone: structuredClone,
      equal: (/** @type {Song} */ a, /** @type {Song} */ b) => JSON.stringify(a)===JSON.stringify(b),
      applyAll(/** @type {Song} */ s, /** @type {Choice[]} */ ops) {
      return { tracks: [{ ...s.tracks[0], ...ops[0] }] };
    } },
    S88App: { audition: {} },
    S88Audition: { library: {
      play(/** @type {string} */ _, /** @type {Song} */ s) { heard.push(s); return true; },
      stop() { quiet++; }, end() {}
    } }
  });
  check(win);
  const api = win.S88InstrumentName, doc = win.document;
  const page = { pickerBase: () => '#room/in@cello', U: { t: 0, k: 0 }, patAt: () => 0, playing: () => playing, paint() {}, heardNow() {}, say: assert.fail };
  const ear = win.S88BrowseHear(page, {});
  api.connect({ ...page, pickerSong: { ops: Reflect.get(win,'S88Ops') }, browse: { get on() { return ear.on; }, stop: ear.stop, end: ear.end, watchHearing: ear.watch } });
  const button = api.button(0, 'Cello');
  if (button) doc.body.append(button);
  /** @param {string} selector */
  const get = selector => { const el = doc.querySelector(selector); assert.ok(el instanceof win.HTMLElement, selector); return el; };
  return { doc, api, button, source, viewport, history, edits, files, ear, track, heard, get, wait, quiet: () => quiet, hash: () => hash, backs: () => backs,
    press: (/** @type {string} */ k) => key(k, {}),
    start() { playing = true; for (const f of statusTo) f(); },
    find(/** @type {string} */ q) {
      const field = doc.querySelector('input');
      assert.ok(field); field.focus(); field.value = q; field.dispatchEvent(new win.Event('input'));
    } };
}

test('without the catalog the panel keeps its plain title', () => {
  const p = setup(320, false);
  assert.equal(p.button, null);
  assert.equal(p.api.route('instruments@family=group3'), false);
  assert.deepEqual(p.files, []);
});

test('an empty track borrows a library phrase and a sound match chooses that sound', async () => {
  const p = setup(320);
  p.track.patterns[0]?.notes.splice(0);
  assert.ok(p.button);
  p.button.click();
  await settle();
  p.find('Bríght celo');
  p.get('.ip-play').click();
  await settle();
  assert.equal(p.heard[0]?.tracks[0]?.sound, 1);
  assert.deepEqual(p.heard[0]?.tracks[0]?.patterns[0]?.notes.map(note => note.n), [60, 64]);
  assert.equal(p.track.patterns[0]?.notes.length, 0);
  assert.equal(p.track.sound, 0);
  p.get('input').focus();
  p.press('Enter');
  await settle();
  assert.equal(p.track.sound, 1);
  assert.equal(p.edits.length, 1);
  assert.equal(p.ear.on, '');
  const next = p.api.button(0, 'Cello');
  assert.ok(next);
  p.button.replaceWith(next);
  p.get('.ip-top button').click();
  assert.ok(p.doc.activeElement === next);
  assert.equal(p.backs(), 1);
});

test('the Room name on a linked Adjust plate is also a keyboard button', () => {
  const { win } = glass(['ui/room/hud/panel.js', 'ui/room/hud/focus.js'], {
    S88L10n: { t: String }, S88Instruments: catalog()
  });
  assert.ok('S88HudPanel' in win && 'S88HudFocus' in win);
  const panel = win.S88HudPanel, focus = win.S88HudFocus;
  assert.ok(panel && typeof panel === 'object' && 'specFor' in panel && typeof panel.specFor === 'function'
    && 'layout' in panel && typeof panel.layout === 'function');
  assert.ok(focus && typeof focus === 'object' && 'order' in focus && typeof focus.order === 'function');
  for (const linked of [true, false]) {
    const spec = panel.specFor({ id: 'cello', title: 'Cello', dials: [] }, { slot: 4 }, null,
      { A: { standBy: () => linked ? [0] : [] } });
    /** @type {{dragRect:{x:number,w:number},headButtons:{id:string,x:number,w:number,h:number}[]}} */
    const layout = panel.layout(spec, { w: 320, h: 640 });
    assert.ok('hit' in panel && typeof panel.hit === 'function');
    const drag = layout.dragRect;
    assert.equal(panel.hit(layout, drag.x + 12, 20).kind, 'drag');
    const pick = layout.headButtons.find((/** @type {{id:string}} */ b) => b.id === 'instrument');
    assert.equal(!!pick, linked);
    if (pick) {
      assert.equal(pick.h, 44);
      assert.ok(pick.w >= 44 && drag.w >= 44 && pick.x >= drag.x + drag.w);
      assert.equal(panel.hit(layout, pick.x + 10, 20).id, 'instrument');
    }
    /** @type {{id:string, label:string, role:string, rect:{w:number,h:number}}[]} */
    const items = focus.order({ plates: [{ slot: 4, spec, layout, frame: { x: 0, y: 0 } }] });
    const name = items.find(item => item.id === 'plate:4:head:instrument');
    assert.equal(Boolean(name), linked);
    if (linked) {
      assert.ok(name);
      assert.equal(name.label, 'instruments-button');
      assert.equal(name.role, 'button');
      assert.ok(name.rect.w >= 44 && name.rect.h >= 44);
    }
  }
});

test('the name stays outside the hidden heading of a phone model panel, including MIDI routing', () => {
  const tracks = [{ name: 'Notes' }, { name: 'Cello', mode: 0, patch: { instrument: { id: 'cello', controls: {} } } }];
  const { win, root, el } = glass(['ui/kit/plain.js', 'ui/kit/instrument-specs.js', 'ui/kit/model-lab.js',
    'ui/daw-devices.js', 'ui/instrument-name.js'], {
    innerWidth: 320, S88: { song: { tracks }, whos: () => [{ id: 0 }, { id: 1 }] }, S88Instruments: catalog(),
    S88Doc: {}, S88App: {}, S88DawTracks: {}, S88DawMixing: () => ({}), S88MusicLabels: { noteName: String },
    S88L10n: { t: String, number: String, fromKey: String },
    S88Controls: { ICONS: {}, HUES: {}, control: () => el('div') }
  });
  assert.ok('S88DawDevices' in win && typeof win.S88DawDevices === 'function');
  const devices = win.S88DawDevices({ U: { t: 0 }, Z: { mountPictures() {} }, TR: { midiInto: () => 1, midiTo: () => el('button') } });
  devices.draw(root);
  const button = root.querySelector('.ml-identity > button.instrument-name');
  assert.ok(button);
  assert.equal(button.dataset.k, 'instrument.pick.1');
  assert.equal(button.getAttribute('aria-haspopup'), 'dialog');
  assert.ok(button.textContent);
});

for (const width of [320, 390, 820, 1360]) test('choosing and hearing at ' + width, async () => {
  const p = setup(width), { button, doc, press, get } = p;
  assert.ok(button);
  assert.deepEqual(p.files, []);
  button.click();
  await settle();
  assert.deepEqual(p.files, ['instrument-picker.css', 'instrument-picker.js']);
  assert.ok(doc.activeElement === get(width <= 820 ? 'h2' : 'input'));
  assert.equal(get('[data-entry=group3-0-0]').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.querySelectorAll('.ip-grid').length, 2);
  assert.equal(get('.ip-art img').getAttribute('src'), null);
  assert.ok(get('.ip-art img').hasAttribute('data-src'));
  assert.equal(doc.querySelectorAll('.ip-art > span').length, 7);
  const n = columns(width);
  assert.equal(n, width <= 820 ? 2 : 6);
  const w = (width - (width <= 820 ? 24 : 96) - (n - 1) * (width <= 820 ? 12 : 18)) / n;
  assert.ok(w > 96);
  for (const [i, el] of Array.from(doc.querySelectorAll('.ip-tile')).entries()) {
    Object.assign(el, { box: { top: (i < 4 ? Math.floor(i / n) : 3) * 180, left: (i < 4 ? i : i - 4) % n * w, width: w, height: 160 } });
  }
  get('button[data-entry]').focus();
  press('ArrowDown');
  assert.equal(doc.activeElement?.getAttribute('data-entry'), n === 2 ? 'group3-0-2' : 'group3-1-0');
  press('ArrowUp'); press('ArrowRight'); press(' ');
  await settle();
  assert.equal(p.heard[0]?.tracks[0]?.id, 'group3-0-1');
  assert.equal(p.heard[0]?.tracks[0]?.patterns[0]?.notes[0]?.n, 65);
  assert.equal(p.edits.length, 0);
  const stopped = p.quiet();
  p.press('ArrowLeft'); p.press(' ');
  await settle();
  assert.ok(p.quiet() > stopped);
  p.start();
  assert.equal(p.ear.on, '');
  press('ArrowRight'); press('Enter'); await settle();
  assert.equal(p.edits.length, 1);
  assert.equal(p.hash().includes('id=group3-0-1'), true);
  assert.equal(get('dialog').isConnected, true);
  get('button.ip-back').click(); await settle();
  assert.equal(p.track.id, 'group3-0-0');
  get('button[data-sound="1"]').click(); await settle();
  assert.equal(p.track.sound, 1);
  assert.equal(p.edits.length, 3);
  const clips = [{media:1,at:0,frames:48000}];
  Object.assign(p.track,{clips});
  get('button.ip-back').click(); await settle();
  assert.equal(get('.ip-status').textContent,'instruments-changed');
  assert.equal(p.edits.length,3);
  assert.equal(Reflect.get(p.track,'clips'),clips);
  get('button[data-entry=group3-0-3]').click();
  assert.equal(get('.ip-status').textContent, 'Unavailable');
  get('button.ip-up').click();
  assert.equal(doc.querySelectorAll('[data-family]').length, 13);
  get('button[data-family=group3]').click();
  assert.equal(doc.querySelectorAll('[data-entry]').length, 7);
  p.find('Bríght celo');
  assert.equal(doc.querySelectorAll('[data-entry]').length, 1);
  p.find('Celloo');
  assert.equal(doc.querySelectorAll('[data-entry]').length, 3);
  assert.equal(get('[data-entry]').textContent, 'Cello');
  press('Escape');
  assert.ok(doc.activeElement === button);
  assert.equal(p.backs(), 1);
  assert.ok(!doc.querySelector('dialog'));
  p.api.route('instruments@family=group3&id=group3-1-1');
  await settle();
  assert.equal(get('.in-hand').getAttribute('data-entry'), 'group3-1-1');
  assert.equal(p.edits.length, 3);
  get('button.ip-play').click();
  assert.ok(p.ear.on);
  assert.ok(p.api.route('song'));
  await settle();
  assert.equal(p.ear.on, '');
  assert.ok(!doc.querySelector('dialog'));
  assert.equal(p.heard.length, 2, 'closing cancels work still in flight');
});

test('real catalog through Devices, audition, live MIDI scheduling and Undo in all 13 families', async () => {
  const { live } = await import('./instrument-picker-live.mjs');
  await live();
});

test('phone keyboard, local folding sounds, counts and the return to a Room', async () => {
  const p = setup(320);
  const entry = p.source.get('group3-0-0');
  assert.ok(entry);
  for (let n = 2; n < 48; n++) entry.sounds.push({name: 'Sound ' + n, for: 'Cello', about: 'Cello'});
  p.history.replaceState({}, '', '#instruments@id=group3-0-0');
  p.api.route('instruments@id=group3-0-0');
  await settle();
  const box = p.get('dialog');
  assert.equal(p.get('h2').getAttribute('tabindex'), '-1');
  p.viewport.height = 260; p.viewport.offsetTop = 113;
  for (const event of ['resize', 'scroll']) p.viewport.dispatchEvent(new Event(event));
  assert.equal(box.style.height, '260px');
  assert.equal(box.style.top, '113px');
  const drawer = p.get('.ip-sounds');
  assert.ok(p.get('.in-hand').parentElement?.nextElementSibling === drawer);
  const toggle = p.get('.ip-sounds [aria-expanded]');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  toggle.click();
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  p.get('[data-sound="47"]').click(); await settle();
  assert.equal(p.track.sound, 47);
  assert.equal(p.get('.ip-sounds [aria-expanded]').getAttribute('aria-expanded'), 'true');
  assert.equal(p.get('.ip-status').textContent, '2 automation lanes and 1 MIDI knob had no match');
  assert.ok(!p.get('.ip-status').classList.contains('ip-spoken'));
  p.find('Guitars');
  assert.equal(p.get('.ip-status').textContent, '2 results');
  p.get('.ip-top button').click();
  assert.equal(p.hash(), '#room/in@cello');
  assert.equal(p.api.route('room/in@cello'), true);
  assert.equal(p.api.route('room/in@cello'), false);
  p.viewport.height = 500; p.viewport.dispatchEvent(new Event('resize'));
  assert.equal(box.style.height, '260px');
});

test('high contrast preserves the frame, hand and check, and lists wrap', () => {
  const forced = css.nodes.find(n => n.type === 'atrule' && n.params === '(forced-colors: active)');
  assert.ok(forced);
  for (const re of [/dialog.ip-picker[^}]*CanvasText/, /in-hand[^}]*CanvasText/, /aria-pressed=true[^}]*HighlightText/, /::before[^}]*Highlight/])
    assert.match(forced.toString(), re);
  assert.doesNotMatch(css.toString(), /overflow-x:\s*(auto|scroll)/);
  assert.match(css.toString(), /ip-variants[^}]*flex-wrap:\s*wrap/);
});

test('sequencer cards never steal the name and drum machines get exactly one', () => {
  for (const kind of ['pads', 'instrument0', 'roombody0', 'machine']) {
    const drum = kind === 'pads' || kind === 'machine';
    const track = { mode: drum ? 3 : 0, name: 'Kit', patch: {name: 'Tone'} };
    const { win, root, el } = glass(['ui/kit/plain.js','ui/daw-devices.js'], {
      S88: { song: { tracks:[track] } }, S88L10n: {t:String}, S88DawVoice: {singing: () => false},
      S88SynthIcons: {of: () => ({id:'keys'})}, S88DawTracks:{}, S88DawMixing: () => ({}),
      S88InstrumentName: { button: () => el('button') },
      S88DawRacks: () => ({card: () => kind === 'machine' && {id:'plug',title: el('button')}}),
      innerWidth: 320,
    });
    assert.ok('S88DawDevices' in win && typeof win.S88DawDevices === 'function');
    const devices = win.S88DawDevices({U:{t:0,wide:true}, TR:{midiInto:()=>-1}, Z:{instrument:()=>[]},
      nice:String,color:String,tint:String, soundCards: () => [{id:'roomseq.1'}, {id:drum?'pads':kind,most:8,title:el('button')},{id:'pad0'}],
      D:{lay(/** @type {HTMLElement} */ body, /** @type {{title?:HTMLElement}[]} */ cards) {
        return cards.map(c => { const e = c.title || el('div'); body.append(e); return e; });
      }}});
    devices.draw(root);
    assert.equal(root.querySelectorAll('button').length, 1, kind);
    assert.equal(root.querySelector('button')?.dataset.card, kind === 'machine' ? 'plug' : kind);
    assert.ok(root.querySelector('[data-card="roomseq.1"]'));
    if (drum) assert.ok(root.querySelector('[data-card=pads]'));
  }
});

test('hosted instrument names open the picker, insert effects remain labels', () => {
  const {win} = glass(['ui/kit/plain.js','ui/instrument-name.js','ui/daw-plugins.js'], {
    S88: { hosting:true, song:{tracks:[{mode:0}]},
      pluginAddress: (/** @type {number} */ t, /** @type {{isInstrument:boolean,slot:number}} */ p) =>
        't'+t+(p.isInstrument ? '.inst' : '.p'+p.slot) }, S88Instruments:catalog(), S88L10n: {t:String},
  });
  assert.ok('S88Plugins' in win);
  const plugins = win.S88Plugins;
  assert.ok(plugins && typeof plugins === 'object' && 'renderCard' in plugins && typeof plugins.renderCard === 'function');
  for (const isInstrument of [true,false]) {
    /** @type {HTMLElement} */ const card = plugins.renderCard({},0,{name:'Hosted',slot:0,isInstrument});
    assert.equal(card.getAttribute('data-plugin-slot'), isInstrument ? 't0.inst' : 't0.p0');
    assert.equal(!!card.querySelector('.instrument-name'), isInstrument);
  }
});

test('studio and lab bars address the selected track', async () => {
  for (const id of ['studio:acid','lab:drone','lab:machine-builder','lab:stellate-85','track:0']) {
    const {win, root, el, doc} = glass(['ui/room-host.js'], {
      S88Icons:{}, S88L10n:{t:String}, S88StudioLabs:{mountStudioStage(){}}, S88TrackStudio:{mount(){}},
      S88StudioRunner:{mountRoom(){}},
    });
    const page = el('div');
    root.append(page);
    Object.assign(doc, {hasFocus: () => true});
    assert.ok('S88RoomHost' in win);
    const host = win.S88RoomHost;
    assert.ok(host && typeof host === 'object' && 'open' in host && typeof host.open === 'function');
    await host.open(id,page,{S88:{song:{tracks:[{name:'A'},{name:'B'}]}},
      S88Surface:{page:{g:{U:{t:1},browse:{get:()=>null}}}},
      S88InstrumentName:{button(/** @type {number} */ t){ const b = el('button'); b.dataset.t = String(t); return b; }}});
    assert.equal(root.querySelector('button')?.dataset.t, id === 'track:0' ? '0' : '1', id);
  }
});

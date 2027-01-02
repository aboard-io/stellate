// The workstation document and command dispatcher drive Devices in glass. The
// shipped sequencer reports note events through MIDI out, including releases.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { A, C, Doc, M, O, Hosts, init } from './hosts-kit.mjs';
import { engine } from './room/sound.mjs';
import { glass } from './gestures/glass.mjs';

const settle = () => new Promise(resolve => setImmediate(resolve));
/** @param {string} id */
const globalOf = id => Reflect.get(globalThis, 'S88' + id);
/** @type {TestS88InstrumentsApi} */
const catalog = globalOf('Instruments');

async function schedule() {
  const { call, wasm, status } = await engine();
  const send = (fresh = 0) => assert.equal(call('setSong', JSON.stringify(Hosts.expand(M.song, false)), fresh), true);
  send(1);
  call('transport', { mode: 'PATTERN' });
  call('play');
  const down = new Set();
  let ons = 0, latest = -1;
  /** @param {number} blocks */
  function run(blocks) {
    for (let i = 0; i < blocks; ++i) {
      wasm._s88_process(128);
      const n = wasm._s88_midi_out(), base = wasm._s88_midi_out_data() >> 2;
      for (let j = 0; j < n; ++j) {
        const b = wasm.HEAP32[base + j * 3 + 2], type = b >> 20 & 15, note = b >> 8 & 127;
        if (type === 9 && (b & 127)) {
          assert.ok(!down.has(note), 'retrigger before release ' + note);
          latest = note;
          down.add(note);
          ons++;
        } else if (type === 8 || type === 9) down.delete(note);
      }
      if (i % 32 === 0) status();
    }
  }
  run(25);
  assert.equal(down.size, 1, 'switch during held note');
  return () => {
    send();
    for (let bar = 0; bar < 2; bar++) {
      const before = ons;
      run(750); // 120 BPM, 48 kHz, four beats
      assert.equal(ons - before, 4, 'missing scheduler events in bar ' + bar);
      assert.deepEqual([...down], [latest], 'only the next downbeat can still be held');
      assert.ok(status().transport.playing);
    }
    const downbeat = latest;
    run(130); // a singer can already be starting its next consonant
    assert.ok(!down.has(downbeat), 'downbeat released during playback');
    call('stop');
    run(40);
    assert.equal(down.size, 0, 'stuck note');
  };
}

export async function live() {
  await init(2);
  const song = O.clone(M.song), tr = song.tracks[0];
  song.bpm = 120;
  Object.assign(tr, M.gridOf(tr, [M.insert({ type: 'DELAYLAB', mix: 30 })]), {
    mode: 0, patch: M.patch({ name: 'Original' }), level: 67, pan: -23, width: 112,
    sends: [42, 21], sendPre: [1, 0], midiPort: 1, midiOutCh: 1, div: 1
  });
  Object.assign(tr.patterns[0], { len: 16, notes: [0, 4, 8, 12].map(s => M.note({ s, n: 60 + s / 4, l: 3, v: 95 })) });
  song.automation = ['level', 'send0'].map(param => ({ id: param, name: param, target: { track: 0, param },
    on: 1, mode: 'override', points: [{ bar: 0, val: .4 }, { bar: 4, val: .6 }] }));
  Doc.load(song);
  const original = JSON.stringify(M.song);
  const kept = () => {
    const { patterns, inserts, joins, level, pan, width, mute, solo, out, sends, sendPre } = M.song.tracks[0];
    return JSON.stringify({ patterns, inserts, joins, level, pan, width, mute, solo, out, sends, sendPre, automation: M.song.automation });
  };
  const before = kept();
  /** @type {Set<Element>} */ const waiting = new Set();
  /** @type {(rows: {target: Element, isIntersecting: boolean}[]) => void} */ let see = () => assert.fail("no observer");
  class Eye {
    /** @param {typeof see} callback */
    constructor(callback) { see = callback; }
    /** @param {Element} el */ observe(el) { waiting.add(el); }
    /** @param {Element} el */ unobserve(el) { waiting.delete(el); }
    disconnect() { waiting.clear(); }
  }
  const { win: surface, el, root, wait } = glass(['ui/music-labels.js', 'ui/kit/plain.js', 'ui/sound-kinds.js', 'ui/kit/synth-icons.js',
    'ui/kit/model-lab.js', 'ui/daw-voice.js', 'ui/daw-singer.js', 'ui/daw-racks.js', 'ui/daw-devices.js',
    'ui/audition.js', 'ui/browse-hear.js', 'ui/instrument-name.js', 'ui/instrument-picker.js'], {
    ...Object.fromEntries(['L10n','Instruments','InstrumentSpecs','InstrumentKit','Settings','Units','Racks',
      'RackPresets','DrumMachines','Schema','Spl'].map(k => ['S88' + k, globalOf(k)])),
    S88: M, S88App: A, S88Doc: Doc, S88C: C, S88Ops: O, S88Hosts: Hosts,
    innerWidth: 1200, URLSearchParams, history: { pushState() {}, replaceState() {} }, IntersectionObserver: Eye,
    S88Rooms: { need: async () => {} }, S88Daw: { plug() {} }, S88DawTracks: {}, S88DawMixing: () => ({}),
    S88DawLyrics: () => [], S88RackPanels: { mains: () => [] }, S88MusicLabels: { noteName: String },
    S88Controls: { ICONS: {}, HUES: {}, control: () => el('div') },
  });
  /** @typedef {{S88DawDevices(g:object):{draw(el:HTMLElement):void},
   * S88BrowseHear(g:object, how:object):{on:string, end():void, stop():void, hear(e:object):Promise<void>, watch(f:()=>void):()=>void},
   * S88Audition:{sample:Function, library:object}, S88InstrumentName:{connect(page:object):void, route(hash:string):boolean}, Event:typeof Event}} Workstation */
  /** @param {unknown} w @returns {w is Workstation} */
  const loaded = w => !!w && typeof w === 'object' && 'S88DawDevices' in w && 'S88InstrumentName' in w;
  assert.ok(loaded(surface));
  const win = surface;
  const panel = el('div');
  root.append(panel);
  /** @param {string} selector @returns {HTMLElement} */
  function get(selector) {
    const node = root.querySelector(selector);
    assert.ok(node, selector);
    return node;
  }
  let playing = false, plays = 0, stops = 0, ends = 0;
  let replacement = -1;
  const page = {
    U: { t: 0, k: 0, pad: 0, wide: false, toSounds(/** @type {number} */ t) { replacement = t; } }, TR: { midiInto: () => -1 }, nice: String, color: String, tint: String,
    K: () => el('div'), soundCards: () => [{ id: 'base', sections: [{ list: [] }] }], Z: { instrument: () => [], mountPictures() {} },
    D: { lay(/** @type {HTMLElement} */ body, /** @type {{title?:HTMLElement}[]} */ cards) {
      for (const card of cards) body.append(card.title || el('div'));
    } },
    patAt: () => 0, paint: () => devices.draw(panel), playing: () => playing, heardNow() {}, say: assert.fail
  };
  const devices = win.S88DawDevices(page);
  const ear = win.S88BrowseHear(page, {});
  win.S88Audition = { sample: win.S88Audition.sample, library: { play(/** @type {string} */ _, /** @type {TestSong} */ preview) {
    assert.notEqual(preview, M.song);
    assert.deepEqual(preview.tracks[0]?.patterns[0]?.notes, M.song.tracks[0].patterns[0].notes);
    plays++;
    return true;
  }, stop() { stops++; }, end() { ends++; } } };
  Object.assign(A, { shelves: { ready: async () => {}, get: () => null, search: () => [], get on() { return ear.on; }, stop: ear.stop, hear: ear.hear, sample: assert.fail } });
  win.S88InstrumentName.connect({ ...page, pickerSong: { ops: O, doc: Doc }, browse: { get on() { return ear.on; },
    stop: ear.stop, end: ear.end, watchHearing: ear.watch } });
  page.paint();
  const name = get('.instrument-name');
  const started = performance.now();
  name.click();
  await settle();
  const opened = performance.now() - started;
  assert.ok(opened < 100, 'first open ' + opened);
  const field = get('input');
  /** @param {string} text */
  function search(text) {
    const start = performance.now();
    Object.assign(field, { value: text });
    field.dispatchEvent(new win.Event('input'));
    return performance.now() - start;
  }
  const allMs = search('*');
  assert.ok(allMs < 100, 'all tiles ' + allMs);
  const tiles = Array.from(root.querySelectorAll('[data-entry]'), (/** @type {HTMLElement} */ b) => b.dataset.entry);
  assert.deepEqual(tiles.sort(), catalog.all().map(e => e.id).sort());
  assert.equal(tiles.length, 282);
  const plain = Reflect.get(surface,'S88Plain');
  assert.equal(catalog.all().filter(e=>!e.picture).length,0);
  const harp=get('[data-entry="sample-harps"] .ip-art span').innerHTML;
  // The drawing still has to work until the photo arrives or if it fails.
  for (const entry of catalog.all()) {
    const art = get('[data-entry="'+entry.id+'"] .ip-art span').innerHTML;
    assert.match(art,/<svg/);
    assert.notEqual(art,plain.icon('keys',72).innerHTML,entry.id);
  }
  const images = [...waiting];
  assert.equal(images.length,282);
  assert.ok(images.length > 0 && images.every(img => !img.hasAttribute('src')));
  see(images.map((target, i) => ({ target, isIntersecting: i < 3 })));
  assert.deepEqual(images.filter(img => img.hasAttribute('src')), images.slice(0, 3));
  assert.ok(images[0] && waiting.has(images[0]));
  see(images.map((target, i) => ({ target, isIntersecting: i === 1 })));
  assert.ok(!images[0]?.hasAttribute('src'));
  const elapsed = search('céllo');
  assert.ok(images.every(img => !img.hasAttribute('src')));
  assert.ok(elapsed < 5, 'search ' + elapsed);
  console.log(tiles.length + ' real tiles, first open ' + opened.toFixed(2) + ' ms, all tiles ' + allMs.toFixed(2) + ' ms, search ' + elapsed.toFixed(2) + ' ms');
  assert.equal(plays, 0);
  get('.ip-play').click(); await settle();
  assert.equal(plays, 1);
  const stopped = stops;
  search('flute'); get('.ip-play').click(); await settle();
  assert.equal(plays, 2);
  assert.ok(stops > stopped);
  playing = true;
  for (const notify of M.statusTo) notify();
  assert.equal(ear.on, '');
  playing = false;
  get('.ip-play').click(); await settle();
  assert.equal(plays, 3);
  get('.ip-top button').click();
  assert.equal(ear.on, '');
  assert.equal(JSON.stringify(M.song), original);
  playing = true;

  const targets = ['grand-piano','nylon-guitar','fretless-bass','cello','flute','trumpet','pipe-organ',
    'marimba','boom-machine','solo-singer','wave-cube-analog','synth-drones','sample-pianos'];
  for (const family of catalog.families()) {
    const entry = family.kinds.flatMap(k => k.entries).find(e => targets.includes(e.id));
    assert.ok(entry, family.id);
    const finish = await schedule();
    get('.instrument-name').click(); await settle();
    get('.ip-up').click();
    get('[data-family=' + family.id + ']').click();
    const tile = get('[data-entry=' + entry.id + ']');
    tile.click(); await settle();
    assert.equal(catalog.of(M.song.tracks[0])?.entry.id, entry.id);
    assert.equal(kept(), before, family.id);
    assert.equal(panel.querySelectorAll('.instrument-name').length, 1);
    assert.equal(get('.instrument-label').textContent, entry.name);
    assert.equal(tile.getAttribute('aria-pressed'), 'true');
    finish();
    get('.ip-top button').click();
    get('.instrument-name').click(); await settle();
    const active = get('[data-entry=' + entry.id + ']');
    assert.equal(active.getAttribute('aria-pressed'), 'true');
    const unchanged = M.song;
    active.click(); await settle();
    assert.equal(M.song, unchanged);
    get('.ip-top button').click();
    await C.exec('edit.undo', {});
    assert.equal(JSON.stringify(M.song), original, family.id + ' one undo');
    page.paint();
  }
  const selected = [];
  for (const entry of catalog.all()) {
    const i = entry.sounds.findIndex(s => s.for.startsWith('family:'));
    if (i < 0) continue;
    const sound = entry.sounds[i];
    assert.ok(sound);
    selected.push(sound.for);
    assert.ok(win.S88InstrumentName.route('instruments@id=' + entry.id));
    await settle();
    assert.equal(entry.sounds.length, 1);
    get('[data-entry="' + entry.id + '"]').click();
    await settle();
    assert.equal(catalog.of(M.song.tracks[0])?.entry.sounds[i]?.for, sound.for);
    assert.equal(catalog.of(M.song.tracks[0])?.sound, i);
    assert.equal(kept(), before, sound.for);
    assert.equal(panel.querySelectorAll('.instrument-name').length, 1);
    assert.equal(get('.instrument-label').textContent, sound.name);
    get('.ip-top button').click();
    await C.exec('edit.undo', {});
    assert.equal(JSON.stringify(M.song), original, sound.for + ' one undo');
    page.paint();
  }
  assert.deepEqual(selected.sort(), ['family:analog','family:cubic','family:drums','family:fm','family:rack','family:sampler','family:voice']);
  assert.equal(plays, 3);
  await C.exec('track.instrument',{t:0,id:'cello'});
  // The lesson points at Replace. Keep the instrument picker and compact view reachable too.
  page.U.wide = true;
  page.paint();
  get('.model-lab [data-k="sound"]').click();
  assert.equal(replacement, 0);
  assert.ok(page.U.wide);
  get('.model-lab .instrument-name').click(); await settle();
  get('.ip-top button').click();
  get('.model-lab .ml-back').click();
  assert.equal(page.U.wide, false);
  assert.equal(kept(), before);
  const opening = O.clone(M.song);
  opening.tracks[0].patch.instrument.controls.pressure=41;
  opening.tracks[0].midiKnobs={1:'patch.instrument.controls.pressure'};
  Doc.load(opening);
  page.paint();
  get('.instrument-name').click(); await settle();
  const input=get('input');
  Object.assign(input,{value:'East'});
  input.dispatchEvent(new win.Event('input'));
  get('[data-entry="rack-east-bass"]').click(); await settle();
  assert.equal(catalog.of(M.song.tracks[0])?.entry.id,'rack-east-bass');
  const east=O.clone(M.song);
  get('button.ip-back').click(); await settle();
  assert.equal(M.song.tracks[0].patch.instrument?.controls.pressure,41,get('.ip-status').textContent+' '+Doc.errors.at(-1));
  assert.deepEqual(M.song,opening);
  Doc.undo();
  assert.deepEqual(M.song,east);
  get('.ip-top button').click();
  assert.equal(harp,plain.icon('synth:PLUCK',72).innerHTML);
  wait(130);
  assert.ok(ends > 0);
}

// Focused regression tests for the four "After that" UI/UX fixes:
// A. Voice panel on recording-only tracks (ui/daw-voice.js, ui/daw.js, ui/daw-mixer.css)
// B. Canvas passive Room drum-grid badges & Gong line (ui/os/app/room-seq.js, ui/handwriting-sheet.js)
// C. Labs presets up to 100 and Room console preset pagination/menu (ui/os/core/spl-effect.js, ui/kit/fx-face.js, ui/room/machine.js, ui/room/desk.js)
// D. Phone MIDI setup touch targets >= 44px and CSS cascade specificity (ui/midi-setup.css, ui/kit/plain.css)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const need = createRequire(import.meta.url);

/** @typedef {string | number | boolean | null | undefined | (() => void) | ((v: number, id: string) => void)} AttrVal */
/** @typedef {Record<string, AttrVal>} AttrMap */
/** @typedef {{ tag: string, attrs: Record<string, string>, props: AttrMap, children: (StubNode | string)[], textContent: string, click: () => void, find: (fn: (n: StubNode) => boolean) => StubNode | undefined, all: (fn: (n: StubNode) => boolean) => StubNode[] }} StubNode */
/** @typedef {{ head?: string, label?: string, on?: boolean, go?: () => void }} MenuItem */
/** @typedef {{ name?: string, rev?: number, mute?: number }} ClipStub */
/** @typedef {{ mode?: number, arm?: number, clips?: ClipStub[], name?: string, inserts?: object[] }} TrackStub */
/** @typedef {{ tracks: TrackStub[] }} SongStub */
/** @typedef {{ name: string, presets: object[], mixes?: number[], knobs?: object }} LabStub */
/** @typedef {{ params: Array<{ id: string, k: number, def?: number, label?: string, tip?: string, out?: boolean, group?: string, scale?: string, marks?: Record<string, string> }>, presets: Array<{ name: string, values: Record<number, number> }> }} EffectSheetStub */
/** @typedef {{ slot: number, kind: string, title: string, summary: string, ownTrack?: number, hits: Array<{ at: number, n: number }> }} RoomSeqStub */
/** @typedef {{ slot: number, kind: string, seq?: { follow?: boolean, track?: number } }} TableThingStub */
/** @typedef {{ key: string, label: string, kind: string, command?: string, args?: object, hit: [number, number], perform?: (run?: (cmd: string, args: object) => void, id?: string, ev?: object | null) => void }} DeskControlStub */
/** @typedef {{ page: number, pages: string[], presetPage: number, presetBanks: number, controls: DeskControlStub[] }} DeskWingStub */
/** @typedef {{ id: string, name: string, cls: string, acts: StubNode[], sections: Array<{ body: () => StubNode, list: StubNode[] }> }} VoiceCardStub */
/** @typedef {{
 *   song: SongStub,
 *   LABS: Record<string, LabStub>,
 *   insert: (o: { type: string }) => object,
 *   padOf: (tr: object, n: number) => number,
 * }} S88ModelStub */
/** @typedef {{
 *   U: { track: number, audio?: { clip?: number } },
 *   roomSequencers: (song: object) => RoomSeqStub[],
 *   tabletop: () => { things: TableThingStub[] },
 * }} S88AppStub */
/** @typedef {{
 *   exec: (id: string, args: object, opts?: object) => void,
 *   when: (id: string, args: object) => boolean,
 * }} S88CmdStub */
/** @typedef {{ load: (song: object) => void, undo: () => void, seal: () => void }} S88DocStub */
/** @typedef {{
 *   from: (src: string, opts?: object) => { prog: { spl?: string } },
 *   sheet: (prog: { spl?: string } | null | undefined) => { native?: string, presets: Array<{ name: string, values: Record<number, number> }> } | null,
 * }} S88EffectStub */
/** @typedef {{ effectSheet: (x: object, s: object) => EffectSheetStub | null }} S88DStub */
/** @typedef {{ recordings: (g: object, t: number) => VoiceCardStub[] }} S88DawVoiceStub */
/** @typedef {{ panel: (s: object, bank?: number, page?: number, presetPage?: number) => { wing: DeskWingStub | null } }} S88DeskStub */
/** @typedef {{ sheetOf: (x: object, s: object) => { presets: Array<{ name: string, values: Record<number, number> }> } }} S88FxFaceStub */
/** @typedef {{
 *   document?: { createElement: (tag: string) => StubNode & { style: Record<string, string> } },
 *   S88: S88ModelStub,
 *   S88App: S88AppStub,
 *   S88C: S88CmdStub,
 *   S88Doc: S88DocStub,
 *   S88Effect: S88EffectStub,
 *   S88D: S88DStub,
 *   S88Plain?: {
 *     h: typeof makeNode,
 *     icon: (name: string) => StubNode,
 *     menu: (_at: object | null, list: MenuItem[]) => {
 *       style: Record<string, string>,
 *       getBoundingClientRect: () => { left: number, top: number, width: number, height: number, right: number, bottom: number },
 *       querySelectorAll: () => Array<{ style: Record<string, string> }>,
 *     },
 *   },
 *   S88SynthLook?: { paint: (c: object) => object },
 *   S88Controls?: { control: (cfg: { id: string, k: string, label: string, value: number, set: (v: number, id: string) => void, done?: () => void }) => StubNode },
 *   S88Daw?: { plug: () => void },
 *   S88DawVoice?: S88DawVoiceStub,
 *   S88RoomDesk?: S88DeskStub,
 *   S88FxFace?: S88FxFaceStub,
 * }} TestWindow */

/** @param {unknown} v @returns {v is { boot: () => { ready: Promise<void> } }} */
function isHeadless(v) {
  return typeof v === 'object' && v !== null && 'boot' in v && typeof v.boot === 'function';
}

/** @param {unknown} v @returns {v is TestWindow} */
function isTestWindow(v) {
  return typeof v === 'object' && v !== null && 'S88' in v && 'S88App' in v && 'S88C' in v && 'S88Doc' in v && 'S88Effect' in v && 'S88D' in v;
}

/** @returns {Record<string, string>} */
const emptyStyle = () => ({});

/** @param {unknown} v @returns {v is StubNode} */
function isStubNode(v) {
  return typeof v === 'object' && v !== null && 'tag' in v && 'attrs' in v && 'props' in v && 'children' in v && 'all' in v && 'find' in v && 'click' in v;
}

/** @param {string} tag @param {AttrMap | null | undefined} attrs @param {...unknown} kids @returns {StubNode} */
function makeNode(tag, attrs, ...kids) {
  /** @type {Record<string, string>} */
  const cleanAttrs = {};
  /** @type {AttrMap} */
  const props = {};
  if (attrs && typeof attrs === 'object') {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (typeof v === 'function') props[k] = v;
      else cleanAttrs[k] = String(v);
    }
  }
  /** @type {(StubNode | string)[]} */
  const children = [];
  /** @param {unknown} item */
  const push = item => {
    if (item == null || item === false || item === true) return;
    if (Array.isArray(item)) { item.forEach(push); return; }
    if (isStubNode(item)) children.push(item);
    else children.push(String(item));
  };
  kids.forEach(push);
  /** @type {StubNode} */
  const node = {
    tag,
    attrs: cleanAttrs,
    props,
    children,
    get textContent() {
      return children.map(c => typeof c === 'string' ? c : c.textContent).join('');
    },
    click() {
      const fn = props.onclick;
      if (typeof fn === 'function' && fn.length === 0) {
        Reflect.apply(fn, undefined, []);
      }
    },
    all(fn) {
      /** @type {StubNode[]} */
      const out = [];
      if (fn(node)) out.push(node);
      for (const c of children) if (typeof c !== 'string') out.push(...c.all(fn));
      return out;
    },
    find(fn) { return node.all(fn)[0]; }
  };
  return node;
}

const rawHeadless = need('./headless.js');
if (!isHeadless(rawHeadless)) throw new Error('headless.js missing boot()');
const H = rawHeadless.boot();
await H.ready;

/** @type {unknown} */
const rawWin = globalThis.window;
if (!isTestWindow(rawWin)) throw new Error('headless window globals missing');
const win = rawWin;
const M = win.S88;
const A = win.S88App;
const C = win.S88C;
const Doc = win.S88Doc;
const Effect = win.S88Effect;
const D = win.S88D;
/** @type {MenuItem[]} */
let lastMenu = [];

// Minimal stubs to load daw-voice.js + Room desk/machine without a browser.
if (!win.document) {
  win.document = {
    createElement: (tag) => ({ ...makeNode(tag, null), style: emptyStyle() })
  };
}
if (!win.S88Plain) {
  win.S88Plain = {
    h: makeNode,
    icon: (name) => makeNode('svg', { 'data-icon': name }),
    menu: (_at, list) => {
      lastMenu = list;
      const btns = list.filter(it => it && !it.head).map(() => ({ style: emptyStyle() }));
      return {
        style: emptyStyle(),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 180, height: 240, right: 180, bottom: 240 }),
        querySelectorAll: () => btns
      };
    }
  };
}
if (!win.S88SynthLook) {
  win.S88SynthLook = { paint: (c) => c };
}
if (!win.S88Controls) {
  win.S88Controls = {
    control: (cfg) =>
      makeNode('div', { class: 'ctl', 'data-k': cfg.k, 'data-id': cfg.id, 'data-val': String(cfg.value) }, cfg.label)
  };
}
if (!win.S88Daw) {
  win.S88Daw = { plug() {} };
}
for (const script of ['music-labels', 'daw-tracks', 'mod-bar', 'kit/fx-shapes', 'kit/fx-face', 'kit/fx-labs',
  'room/desk', 'room/machine', 'daw-voice']) {
  need('../ui/' + script + '.js');
}

const DawVoice = win.S88DawVoice;
const Desk = win.S88RoomDesk;
const FxFace = win.S88FxFace;
if (!DawVoice || !Desk || !FxFace) throw new Error('UI scripts failed to register globals');

/** @param {string} rel */
function loadSong(rel) {
  Doc.load(JSON.parse(fs.readFileSync(rel, 'utf8')));
  Doc.seal();
}

// ========================================================================= A. Voice panel on recording-only tracks
test('A. Voice panel renders rich recording card, clip list, and controls on recording-only tracks', () => {
  loadSong('ui/songs/river.json');
  const t = 8; // River Track 8: VOICE (mode === 4, 15 audio clips)
  const tr = M.song.tracks[t];
  assert.ok(tr && tr.mode === 4, 'River Track 8 is a recording-only track (mode === 4)');
  const clips = tr.clips || [];
  assert.equal(clips.length, 15, 'River Track 8 holds 15 clips');

  /** @type {string[]} */
  const entered = [];
  /** @type {number[]} */
  const toSoundsCalls = [];
  let paints = 0;
  const g = {
    U: { t, tab: 'sound', shut: true, toSounds: (/** @type {number} */ idx) => toSoundsCalls.push(idx) },
    G: {
      pick: (/** @type {string} */ label, /** @type {string[]} */ choices, /** @type {number} */ val, /** @type {(v: number) => void} */ on) =>
        makeNode('div', { class: 'pick', 'data-k': 'rec.monitor', 'data-val': String(val) },
          label, ...choices.map((c, idx) => makeNode('button', { 'data-k': 'rec.mon.' + idx, onclick: () => on(idx) }, c)))
    },
    nice: (/** @type {string} */ s) => s,
    color: () => '#e07a5f',
    act: (/** @type {string} */ id, /** @type {object} */ args) => C.exec(id, args),
    paint: () => { paints++; },
    enter: (/** @type {string} */ where) => entered.push(where)
  };

  A.U.audio = { clip: 0 };
  const cards = DawVoice.recordings(g, t);
  assert.equal(cards.length, 1, 'returns a Recordings card');
  const card = cards[0];
  assert.ok(card);
  assert.equal(card.id, 'recordings8');
  assert.equal(card.name, 'VOICE');
  assert.match(card.cls, /\brec-card\b/);

  // Header actions: Record & edit + Replace instrument
  const recsAct = card.acts.find(a => a.attrs['data-k'] === 'recs');
  const soundAct = card.acts.find(a => a.attrs['data-k'] === 'sound');
  assert.ok(recsAct && soundAct, 'header has Record & edit and Replace actions');
  recsAct.click();
  soundAct.click();
  assert.deepEqual(entered, ['room:recording']);
  assert.deepEqual(toSoundsCalls, [8]);

  // Body lists all 15 clips and opens Clip editor on click
  const sec = card.sections[0];
  assert.ok(sec);
  const body = sec.body();
  const rows = body.all(n => typeof n.attrs['data-k'] === 'string' && n.attrs['data-k'].startsWith('rec.clip.'));
  assert.equal(rows.length, 15, 'renders all 15 clips');
  const row2 = rows[2];
  assert.ok(row2);
  row2.click();
  assert.equal(A.U.audio?.clip, 2, 'selects clicked clip');
  assert.equal(g.U.tab, 'notes', 'switches drawer to Clip/Notes editor');
  assert.equal(g.U.shut, false, 'opens drawer');
  assert.ok(paints > 0);

  // Controls include Level, Pitch, Backwards, Silent, Record arm, Monitor
  const controlKeys = sec.list.flatMap(n => n.all(x => typeof x.attrs['data-k'] === 'string').map(x => x.attrs['data-k']));
  for (const key of ['rec.gain', 'rec.pitch', 'rec.rev', 'rec.mute', 'rec.arm', 'rec.monitor']) {
    assert.ok(controlKeys.includes(key), `recording card includes control ${key}`);
  }

  // Exercise Backwards, Silent & Record arm commands with 1-step undo
  Doc.seal();
  const clip0 = () => M.song.tracks[t]?.clips?.[0];
  const revBtn = sec.list.map(n => n.find(x => x.attrs['data-k'] === 'rec.rev')).find(Boolean);
  assert.ok(revBtn);
  const wasRev = Boolean(clip0()?.rev);
  revBtn.click();
  assert.equal(Boolean(clip0()?.rev), !wasRev, 'Backwards switch toggles clip.rev');
  Doc.undo();
  assert.equal(Boolean(clip0()?.rev), wasRev, '1 undo restores clip.rev');

  const muteBtn = sec.list.map(n => n.find(x => x.attrs['data-k'] === 'rec.mute')).find(Boolean);
  assert.ok(muteBtn);
  const wasMute = Boolean(clip0()?.mute);
  muteBtn.click();
  assert.equal(Boolean(clip0()?.mute), !wasMute, 'Silent switch toggles clip.mute');
  Doc.undo();
  assert.equal(Boolean(clip0()?.mute), wasMute, '1 undo restores clip.mute');

  const armBtn = sec.list.map(n => n.find(x => x.attrs['data-k'] === 'rec.arm')).find(Boolean);
  assert.ok(armBtn);
  const wasArm = Boolean(M.song.tracks[t]?.arm);
  armBtn.click();
  assert.equal(Boolean(M.song.tracks[t]?.arm), !wasArm, 'Record switch toggles track arm');

  // Empty recording track renders structured empty card (never bare uncarded text)
  C.exec('track.add', { mode: 4 });
  const emptyIdx = M.song.tracks.length - 1;
  const emptyCards = DawVoice.recordings(g, emptyIdx);
  assert.equal(emptyCards.length, 1);
  const emptyBody = emptyCards[0]?.sections[0]?.body();
  assert.ok(emptyBody?.find(n => n.attrs['data-k'] === 'rec.room'), 'empty card has Record & edit button');
  assert.ok(emptyBody?.find(n => n.attrs['data-k'] === 'rec.replace'), 'empty card has Change sound button');

  // Verify ui/daw.js delegates mode === 4 to S88DawVoice.recordings
  const dawSrc = fs.readFileSync('ui/daw.js', 'utf8');
  assert.match(dawSrc, /tr\.mode === 4[\s\S]{0,160}S88DawVoice\?\.recordings/);
});

// ========================================================================= B. Canvas extra Drum grid badges & Gong line
test('B. Visiting the Room does not pollute Canvas with passive Drum grid badges or a Gong line', () => {
  for (const songFile of ['ui/songs/river.json', 'ui/songs/euclid.json', 'ui/songs/six-in-a-room.json']) {
    loadSong(songFile);
    C.exec('stand.all', {});
    const seatedFollow = A.tabletop().things.filter(th =>
      (th.kind === 'drumgrid' || th.kind === 'stepseq') && th.seq?.follow === true);
    assert.ok(seatedFollow.length > 0, `${songFile}: stand.all auto-seats passive room sequencers`);

    const projected = A.roomSequencers(M.song);
    const passiveProjected = projected.filter(sq => {
      const th = A.tabletop().things.find(x => x.slot === sq.slot);
      return (sq.kind === 'drumgrid' || sq.kind === 'stepseq') && th?.seq?.follow === true;
    });
    assert.equal(passiveProjected.length, 0,
      `${songFile}: unedited auto-seated drumgrid/stepseq panels must not project onto Canvas`);
  }

  // Editing an auto-seated drumgrid on River DOES project it, and 1 undo hides it again
  loadSong('ui/songs/river.json');
  C.exec('stand.all', {});
  assert.equal(A.roomSequencers(M.song).length, 0, 'River starts clean on Canvas after stand.all');
  const drumPanel = A.tabletop().things.find(th => th.kind === 'drumgrid');
  assert.ok(drumPanel, 'River Room has seated drumgrid');

  Doc.seal();
  C.exec('seq.set', { slot: drumPanel.slot, key: 'dir', value: 1 });
  const afterEdit = A.roomSequencers(M.song);
  assert.equal(afterEdit.length, 1, 'edited drumgrid projects onto Canvas');
  assert.equal(afterEdit[0]?.kind, 'drumgrid');
  assert.match(afterEdit[0]?.summary || '', /Rev/);

  Doc.undo();
  assert.equal(A.roomSequencers(M.song).length, 0, '1 undo returns Canvas projection to clean state');

  // Verify Canvas maps active own-track drumgrid hits onto their drum pad rows instead of flattening onto Gong
  const sheetSrc = fs.readFileSync('ui/handwriting-sheet.js', 'utf8');
  assert.match(sheetSrc, /sq\.kind === 'drumgrid' && drums\(\) && sq\.ownTrack === T\(\)/);
  assert.match(sheetSrc, /M\.padOf\(track\(\),\s*h\.n\)/);
});

// ========================================================================= C. Labs presets up to 100 & Room console pagination
test('C. Labs support up to 100 presets in SPL and Room console exposes all presets beyond 4', () => {
  /** @param {number} n @param {boolean} isLab */
  const makeEffectSpl = (n, isLab) => {
    const lines = [
      'effect TESTLAB',
      '  knob A = 50',
      ...(isLab ? ['  native "FUZZLAB"'] : []),
      ...Array.from({ length: n }, (_, i) => `  preset "P${i + 1}" {A: ${i % 101}}`),
      ...(isLab ? [] : ['  left = left']),
      'end'
    ];
    return lines.join('\n');
  };

  const compiled100 = Effect.from(makeEffectSpl(100, true));
  const sheet100 = Effect.sheet(compiled100.prog);
  assert.ok(sheet100, 'native Lab SPL produces a sheet');
  assert.equal(sheet100.presets.length, 100, 'native Lab SPL accepts 100 presets');
  assert.throws(() => Effect.from(makeEffectSpl(101, true)), /100 presets at most/, 'native Lab SPL rejects 101 presets');
  assert.throws(() => Effect.from(makeEffectSpl(25, false)), /24 presets at most/, 'non-Lab SPL keeps 24 preset cap');

  // Test Room console wing on every real shipped Lab + a mocked 100-preset Lab
  loadSong('ui/songs/river.json');
  A.U.track = 0;
  const labKey = Object.keys(M.LABS)[0];
  assert.ok(labKey);
  const origLab = M.LABS[labKey];
  assert.ok(origLab);

  // Verify every shipped Lab exposes ALL its presets on the console wing (not sliced to 4)
  for (const type of Object.keys(M.LABS)) {
    const def = M.LABS[type];
    assert.ok(def);
    const total = Math.min(100, def.presets.length);
    const fakeSong = { ...M.song, tracks: [{ name: type, inserts: [M.insert({ type })] }], buses: [] };
    const main = Desk.panel(fakeSong, 0, 0).wing;
    assert.ok(main, `${type} builds a console wing`);
    const presetsPage = main.pages.length - 1;
    const seen = new Set();
    let banks = 1;
    for (let bank = 0; bank < banks; bank++) {
      const w = Desk.panel(fakeSong, 0, presetsPage, bank).wing;
      assert.ok(w);
      banks = w.presetBanks;
      for (const ctl of w.controls) {
        assert.ok(ctl.hit[0] >= 2.6 && ctl.hit[1] >= 2.6, `${type} ${ctl.key} keeps >=44px hit pad`);
        if (ctl.command === 'insert.lab') seen.add(ctl.label);
      }
    }
    assert.equal(seen.size, total, `${type} exposes all ${total} presets across console banks`);
  }

  // Now test a 100-preset native Lab end-to-end through Effect.from -> FxFace.sheetOf -> Desk.panel -> console wing + All presets menu
  const origEffectSheet = D.effectSheet;
  try {
    D.effectSheet = (x, s) => {
      const base = origEffectSheet(x, s);
      if (!base) return base;
      return { ...base, presets: sheet100.presets };
    };

    const fx = M.insert({ type: labKey });
    const fakeSong = { ...M.song, tracks: [{ name: labKey, inserts: [fx] }], buses: [] };
    const face = FxFace.sheetOf(fx, fakeSong);
    assert.equal(face.presets.length, 100, 'FxFace.sheetOf handles 100 presets cleanly including fallback metadata');

    const main = Desk.panel(fakeSong, 0, 0).wing;
    assert.ok(main);
    const presetsPage = main.pages.length - 1;
    const firstWing = Desk.panel(fakeSong, 0, presetsPage, 0).wing;
    assert.ok(firstWing);
    assert.equal(firstWing.presetBanks, Math.ceil(100 / 6), '100 presets paginate into 17 banks of 6');
    const seenLabels = new Set();
    for (let bank = 0; bank < firstWing.presetBanks; bank++) {
      const w = Desk.panel(fakeSong, 0, presetsPage, bank).wing;
      assert.ok(w);
      for (const ctl of w.controls) {
        if (ctl.command === 'insert.lab') seenLabels.add(ctl.label);
      }
    }
    assert.equal(seenLabels.size, 100, 'all 100 presets are reachable across console banks');

    const allBtn = firstWing.controls.find(c => c.label === 'All presets');
    assert.ok(allBtn && typeof allBtn.perform === 'function', 'console wing has All presets menu button');
    lastMenu = [];
    /** @type {Array<{ cmd: string, args: object }>} */
    const ran = [];
    allBtn.perform((cmd, args) => ran.push({ cmd, args }), 'presets.all', null);
    const items = lastMenu.filter(it => !it.head);
    assert.equal(items.length, 100, 'All presets menu lists all 100 presets');
    assert.equal(items[99]?.label, 'P100', '100th preset is listed in All presets menu');
    items[99]?.go?.();
    assert.equal(ran.length, 1, 'choosing 100th preset invokes insert.lab');
    assert.equal(ran[0]?.cmd, 'insert.lab');
  } finally {
    D.effectSheet = origEffectSheet;
  }
});

// ========================================================================= D. Phone MIDI setup targets >= 44px
test('D. MIDI setup CSS outranks kit/plain.css cascade and keeps >=44px phone touch targets', () => {
  const indexHtml = fs.readFileSync('ui/index.html', 'utf8');
  const plainCss = fs.readFileSync('ui/kit/plain.css', 'utf8');
  const midiCss = fs.readFileSync('ui/midi-setup.css', 'utf8');
  const midiJs = fs.readFileSync('ui/midi-setup.js', 'utf8');

  // Confirm the DOM dialog uses dialog.pl.midi-setup and plain.css is loaded in <body>
  assert.match(indexHtml, /<body\b[^>]*>[\s\S]*kit\/plain\.css/, 'index.html loads kit/plain.css inside <body>');
  assert.match(midiJs, /h\('dialog',\s*\{\s*class:\s*'pl midi-setup'/, 'midi-setup.js renders <dialog class="pl midi-setup">');
  assert.match(plainCss, /\.pl \.pl-seg button\s*\{/, 'plain.css defines .pl .pl-seg button');

  /** Compute CSS selector specificity [ids, classes/attrs/pseudos, elements].
   * @param {string} sel @returns {[number, number, number]} */
  const specificity = sel => {
    const cleaned = sel.replace(/:is\(([^)]+)\)/g, (_, inner) => {
      const parts = String(inner).split(',').map(s => s.trim());
      parts.sort((a, b) => {
        const sa = specificity(a), sb = specificity(b);
        return (sb[0] - sa[0]) || (sb[1] - sa[1]) || (sb[2] - sa[2]);
      });
      return parts[0] || '';
    });
    const ids = (cleaned.match(/#[a-zA-Z_-][\w-]*/g) || []).length;
    const attrs = (cleaned.match(/\[[^\]]+\]/g) || []).length;
    const classes = (cleaned.match(/\.[a-zA-Z_-][\w-]*/g) || []).length;
    const stripped = cleaned.replace(/\[[^\]]+\]/g, ' ').replace(/[#.][a-zA-Z_-][\w-]*/g, ' ').replace(/:[a-zA-Z-]+/g, ' ');
    const tags = (stripped.match(/\b[a-zA-Z][a-zA-Z0-9-]*\b/g) || []).length;
    return [ids, classes + attrs, tags];
  };
  /** @param {[number, number, number]} a @param {[number, number, number]} b */
  const beats = (a, b) => a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] > b[2];

  const plainSegBtn = specificity('.pl .pl-seg button'); // [0, 2, 1]
  const midiSegBtn = specificity('dialog.pl.midi-setup .pl-seg button'); // [0, 3, 2]
  assert.ok(beats(midiSegBtn, plainSegBtn), 'dialog.pl.midi-setup .pl-seg button strictly beats .pl .pl-seg button');

  const plainPressed = specificity('.pl .pl-b[aria-pressed=true]'); // [0, 3, 0]
  const midiPressed = specificity('dialog.pl.midi-setup .pl-b[aria-pressed=true]'); // [0, 4, 1]
  assert.ok(beats(midiPressed, plainPressed), 'dialog.pl.midi-setup .pl-b[aria-pressed=true] strictly beats plain.css');

  // Verify required >= 44px dimensions and wrapping rules exist in midi-setup.css
  const segBtnBlock = /dialog\.pl\.midi-setup\s+\.pl-seg\s+button\s*\{([^}]+)\}/.exec(midiCss)?.[1] || '';
  const minW = /min-width:\s*(\d+)px/.exec(segBtnBlock);
  const minH = /min-height:\s*(\d+)px/.exec(segBtnBlock);
  assert.ok(minW && Number(minW[1]) >= 44, 'MIDI setup segmented buttons have min-width >= 44px');
  assert.ok(minH && Number(minH[1]) >= 44, 'MIDI setup segmented buttons have min-height >= 44px');
  assert.match(segBtnBlock, /white-space:\s*normal/, 'MIDI setup segmented buttons wrap long device names');
  assert.match(segBtnBlock, /overflow-wrap:\s*anywhere/, 'MIDI setup segmented buttons break unspaced names cleanly');

  const ctlBlock = /dialog\.pl\.midi-setup\s+:is\(\.pl-b,\s*select,\s*\.rg\)\s*\{([^}]+)\}/.exec(midiCss)?.[1] || '';
  const ctlW = /min-width:\s*(\d+)px/.exec(ctlBlock);
  const ctlH = /min-height:\s*(\d+)px/.exec(ctlBlock);
  assert.ok(ctlW && Number(ctlW[1]) >= 44, 'MIDI setup buttons/selects/sliders have min-width >= 44px');
  assert.ok(ctlH && Number(ctlH[1]) >= 44, 'MIDI setup buttons/selects/sliders have min-height >= 44px');

  assert.match(midiCss, /@media\s*\(max-width:\s*640px\)\s*\{[\s\S]*dialog\.pl\.midi-setup\s+\.ms-row\s*>\s*:is\(\.pl-seg,\s*select\)/,
    'phone breakpoint gives segmented controls and selects full row width');
});

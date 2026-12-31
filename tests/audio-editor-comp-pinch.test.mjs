// Inline comp lanes in Arrange/Voice/Clips, pinch-to-zoom wiring on .wave-editor and .rec-lanes,
// Safari mic OverconstrainedError + audioSession fallback, and chunked audioImport / heard().
// node tests/audio-editor-comp-pinch.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { glass } from './gestures/glass.mjs';
import * as S88DawPicture from '../ui/daw-picture.js';
import headless from './headless.js';

/** @typedef {{ id: string; name: string; lanes: { from: number }[]; parts: { lane: number; q: number }[] }} CompRec */
/** @typedef {{ name?: string; at: number; from?: number; fadeIn?:number; fadeOut?:number; comp?: string }} ClipRec */
/** @typedef {{ id: string; pats: number[] }} SceneRec */
/** @typedef {{ mode: number; name: string; clips?: ClipRec[]; comps?: CompRec[] }} TrackRec */
/** @typedef {{ bpm: number; scenes: SceneRec[]; sections: { scene: string; bars: number; repeat: number }[]; tracks: TrackRec[] }} SongRec */
/** @typedef {{ ready: Promise<void>; write(fn: (s: SongRec) => void): void }} HarnessHandle */
/** @typedef {{ song: SongRec; previewPattern(s:SongRec):SongRec; takes: { id: number }[]; call(cmd: string, ...args: unknown[]): Promise<number>; refreshTakes(): Promise<void>; newTrack(i: number, opts: object): TrackRec }} ModelRec */
/** @typedef {{ U: { audio?: { view?:{span:number;start:number}; clip: number; sel: null; fx: number; gain: number; in: number; out: number; count: number } } }} AppRec */
/** @typedef {{ undo():boolean; redo():boolean; history:unknown[]; dispatch(ops: unknown[], opts: { label: string }): unknown }} DocRec */
/** @typedef {{ front(p: object): object; exec(id: string, args: object, opts?: object): unknown }} CmdRec */

/** @type {HarnessHandle} */
const H = Object(headless).boot();
await H.ready;
/** @param {string} k */
const winGet = k => Reflect.get(globalThis.window, k);
/** @type {ModelRec} */ const M = Object(winGet('S88'));
/** @type {AppRec} */ const A = Object(winGet('S88App'));
/** @type {DocRec} */ const D = Object(winGet('S88Doc'));
/** @type {CmdRec} */ const C = Object(winGet('S88C'));
/** @type {unknown} */ const K = winGet('S88Clips');
/** @type {unknown} */ const O = winGet('S88Ops');
/** @type {unknown} */ const L10n = winGet('S88L10n');

// ----------------------------------------------------------------------- helper: canvas stub
/** @param {unknown[][]} [log] */
function makeCtx(log = []) {
  const base = {
    /** @param {...unknown} a */
    fillRect: (...a) => log.push(['fillRect', ...a]),
    /** @param {...unknown} a */
    fillText: (...a) => log.push(['fillText', ...a]),
    clearRect: () => {},
    /** @param {unknown} s */
    measureText: s => ({ width: String(s).length * 7 }),
  };
  return new Proxy(base, {
    get: (o, k) => (k in o ? Reflect.get(o, k) : () => {}),
  });
}

// ----------------------------------------------------------------------- 1. Inline comp lanes + pinch-to-zoom
const audioLen = 96000;
const pcm = new Float32Array(audioLen).fill(0.2);
const media = await M.call('audioPut', 0, { rate: 48000, name: 'CompTake' }, Buffer.from(pcm.buffer).toString('base64'));
assert.ok(media > 0);
await M.refreshTakes();

/** @typedef {{ can(z: number): boolean; by(z: number, x0: number, y0: number, x1: number, y1: number): void }} PinchOpts */
/** @type {{ el: unknown; opts: PinchOpts; stopped: boolean }[]} */
const pinchHooks = [];
const pinchStub = {
  /** @param {unknown} el @param {PinchOpts} opts */
  on(el, opts) {
    const rec = { el, opts, stopped: false };
    pinchHooks.push(rec);
    return () => { rec.stopped = true; };
  },
  keys: () => () => {},
  through: () => {},
  turned: () => 1,
  leaves: () => {},
  over: false,
};

const hour=48000*3600, longId=97001;
const fit=new Int8Array(4*Math.ceil(hour/4096)).fill(12);
/** @type {number[]} */
const sought=[];
let storing=false, scans=0, partReads=0, bins=0, emptySeeds=0;
const counted=new Proxy(fit,{get(data,k){
  if (typeof k==='string' && /^\d+$/.test(k)) bins++;
  const value=Reflect.get(data,k); return typeof value==="function"?value.bind(data):value;
}});
const TK = {
  /** @param {number} id */
  info: id => M.takes.find(t => t.id === id),
  PEAK: 64,
  picture: (/** @type {number} */ id) => id===longId?(storing?null:counted):new Float32Array(Math.ceil((audioLen / 2) / 64) * 2).fill(0.2),
  coarse:()=>new Proxy(new Int8Array(fit.length),{get(data,key) {
    if(key==='subarray') emptySeeds++;
    const value=Reflect.get(data,key);
    return typeof value==='function'?value.bind(data):value;
  }}),
  read: async () => {scans++;throw Error('still storing');},
  outlined: () => {},
  heard: async () => ({ hits: [1200, 12000], tempo: null }),
  /** @param {unknown} _ @param {number[]} hits */
  inside: (_, hits) => hits,
  part: async (/** @type {number} */ id, /** @type {number} */ k) => {
    partReads++;
    if (storing) return null;
    if (id!==longId) return pcm;
    sought.push(k);
    return new Float32Array(2*Math.min(65536,hour-k*65536));
  },
  ready: async () => {},
  sync() {},
  lost: () => [],
};

/** @type {unknown} */ const unitsMaybe = winGet('S88Units');
/** @type {unknown} */ const pieceMaybe = winGet('S88Piece');
const dawPage = glass([
  'ui/kit/plain.js',
  'ui/kit/hold.js',
  'ui/kit/wave-view.js',
  'ui/surface-bars.js',
  'ui/daw-clips.js',
  'ui/daw-marks.js',
  'ui/daw-tracks.js',
  'ui/daw-voice.js',
  'ui/room-recording.js',
], {
  S88DawPicture, S88: M, S88App: A, S88Doc: D, S88C: C, S88Clips: K, S88Ops: O, S88Edits: winGet('S88Edits'),
  S88Cells: winGet('S88Cells'), S88L10n: L10n, S88Takes: TK, S88Pinch: pinchStub,
  S88Units: unitsMaybe || {
    /** @param {number} v */ db: v => `${v} dB`,
    /** @param {number} v */ semitones: v => `${v} st`,
    /** @param {number} v */ ms: v => `${v} ms`,
    /** @param {number} v */ seconds: v => `${v} s`,
    /** @param {number} v */ percent: v => `${v}%`,
    /** @param {number} v */ number: v => String(v),
  },
  S88SynthIcons: { of: () => ({ id: 'audio', name: 'Audio' }) },
  S88DrumIcons: { of: () => 'drum' },
  S88Frames: { alone: (/** @type {unknown} */ x) => x, sees: () => true },
  S88Piece: pieceMaybe || { metre: () => ({ bar: 16, beat: 4 }) },
  S88Controls: { control: (/** @type {{ k: string }} */ o) => { const el = dawPage.el('div'); el.setAttribute('data-k', o.k); return el; } },
  S88DawHands: () => ({
    unit: () => 1, snapName: () => 'Bar', snaps: () => [], clips: () => [], withIt: () => '',
    among: () => false, hears: (/** @type {unknown} */ _c, /** @type {unknown} */ onclick) => ({ onclick }), pressPart: () => {}, wasDragged: () => false,
    follows: () => {}, kept: null, paste: () => {}, choose: () => {},
  }),
  S88Daw: { plug: () => {} },
  S88Rooms: { made: {}, need: async () => {} },
  devicePixelRatio: 1,
  matchMedia: () => ({ matches: false }),
});

/** @type {unknown[][]} */
const drawLog = [];
const proto = Object.getPrototypeOf(dawPage.root);
Object.assign(proto, {
  clientWidth: 960,
  clientHeight: 400,
  getContext: (/** @type {string} */ kind) => kind === '2d' ? makeCtx(drawLog) : null,
});
// The Atlas module shares the same canvases as the page scripts in glass.
Object.assign(globalThis, {
  document: dawPage.doc, getComputedStyle: () => ({ getPropertyValue: String }),
});

H.write(s => {
  s.bpm = 120;
  const sc0 = s.scenes[0];
  if (sc0) s.sections = [{ scene: sc0.id, bars: 4, repeat: 1 }];
  s.tracks = [M.newTrack(0, { mode: 4, name: 'Vox', clips: [{ media, at: 0, lock: 0, passes: [24000] }] })];
  s.scenes.forEach(x => { x.pats = [0]; });
});
C.front({ track: 0, clip: 0 });
assert.ok(C.exec('comp.make', { t: 0, k: 0, len: 4 }));
const comp = M.song.tracks[0]?.comps?.[0];
assert.ok(comp && comp.lanes.length >= 2);
C.front({ track: 0, clip: 0 });

/** @type {unknown[]} */
const said = [];
/** @typedef {{ id: string; textContent:string; style:{getPropertyValue(k:string):string}; classList?: { contains?(c: string): boolean }; getAttribute(n: string): string | null; click(): void; querySelector(s: string): FakeEl | null; querySelectorAll(s: string): FakeEl[]; getBoundingClientRect?(): { left: number; top: number; width: number; height: number; right: number; bottom: number }; hidden?: boolean }} FakeEl */
/** @typedef {{ clips(t: number, w: number, h: number): FakeEl[] }} DawMarksApi */
/** @typedef {{ openComps: Set<number>; arrange(box: unknown): FakeEl[] }} DawTracksApi */
/** @typedef {{ recordings(g: object, t: number): { sections: { body(): FakeEl; list:unknown[] }[] }[] }} DawVoiceApi */
/** @typedef {{ editor(body: unknown, g: object, t: number, compact: boolean): Promise<void>;
 * draw(ctx: object, t: number, i: number, w: number, h: number, ink: string): boolean;
 * picture: { watch(f:()=>void):()=>void }; compAudition?: { lane(id: string): number } }} DawClipsApi */
/** @typedef {{ made: { recording(body: unknown, g: object): Promise<{ close(): void }> } }} RoomsApi */
/** @type {DawMarksApi | null} */
let marksApi = null;
/** @type {DawTracksApi | null} */
let trApi = null;
const g = {
  U: { t: 0, k: 0, tab: 'notes', zoom: 1, from: 0, ppb: 120, lanes: new Set(), kits: new Set(), everyDrum: new Set(), comps: new Set(), mark: null, bus: null, shut: false },
  X: { top: () => [], under: () => [], own: () => [], laneKey: (/** @type {number} */ t, /** @type {number} */ p) => p < 0 ? t : `${t}.${p}`, menu: () => {}, laneMenu: () => {}, stretch: () => {}, played: () => new Map() },
  moves: { lanes: () => [] },
  /** @param {string} x */ nice: x => x,
  color: () => '#3566bf',
  tint: () => '#e8eef9',
  bars: () => 4,
  barWide: () => 120,
  wideOf: (/** @type {string} */ s)=>s.length*7,
  zoomFor: () => 1,
  starts: () => [0],
  perBar: () => 16,
  secStart: () => 0,
  /** @param {{ bars?: number }} s */ secBars: s => s.bars || 4,
  secName: () => 'Part 1',
  patAt: () => -1,
  trackSaid: () => 'Vox',
  /** @param {unknown} s */ fitted: s => s,
  where: () => 0,
  playing: () => false,
  goBar: () => {},
  holdName: () => {},
  sized: () => makeCtx(drawLog),
  seat: () => {},
  /** @param {number} v */ panText: v => String(v),
  set: () => () => {},
  /** @param {string} id @param {object} args @param {string} [merge] */
  act: (id, args, merge) => C.exec(id, args, merge ? { merge } : {}),
  /** @param {unknown[]} ops @param {string} label */
  edit: (ops, label) => D.dispatch(ops, { label }),
  /** @param {number} t */
  clipSpans: t => (M.song.tracks[t]?.clips || []).map((c, i) => ({ i, name: c.name || 'Clip ' + (i + 1), from: c.at / 16, to: (c.at + 16) / 16 })),
  /** @param {unknown} x */ say: x => said.push(x),
  paint: () => {},
  get marks() { return marksApi; },
  get TR() { return trApi; },
};
/** @type {(g: object) => DawMarksApi} */
const makeMarks = Object(Reflect.get(dawPage.win, 'S88DawMarks'));
/** @type {(g: object) => DawTracksApi} */
const makeTracks = Object(Reflect.get(dawPage.win, 'S88DawTracks'));
/** @type {DawVoiceApi} */
const dawVoice = Object(Reflect.get(dawPage.win, 'S88DawVoice'));
/** @type {DawClipsApi} */
const dawClips = Object(Reflect.get(dawPage.win, 'S88DawClips'));
/** @type {RoomsApi} */
const dawRooms = Object(Reflect.get(dawPage.win, 'S88Rooms'));
marksApi = makeMarks(g);
trApi = makeTracks(g);

// Comp clip badge in Arrange (daw-marks.js)
const narrow=marksApi.clips(0,120,60).find(n=>n.classList?.contains?.('comp-toggle'));
const clipNodes = marksApi.clips(0, 480, 60);
const compClipBtn = clipNodes.find(n => n.classList?.contains?.('comp-clip'));
const compToggleBtn = clipNodes.find(n => n.classList?.contains?.('comp-toggle'));
assert.ok(compClipBtn, 'comp clip carries .comp-clip class');
assert.ok(compToggleBtn, 'comp clip renders .comp-toggle header/toggle button');
assert.equal(compToggleBtn.getAttribute('aria-expanded'), 'false');
assert.equal(narrow?.style.getPropertyValue('width'),'28px','title ends at the comp boundary');
assert.equal(narrow?.querySelector('.clip-title')?.textContent,comp.name);
assert.equal(compToggleBtn.querySelector('.clip-title')?.textContent,comp.name+' · 2');
compToggleBtn.click();
assert.ok(trApi.openComps.has(0), 'clicking .comp-toggle expands inline comp lanes');

// Inline comp lanes rendered beneath audio track in Arrange (daw-tracks.js)
const box = dawPage.el('div');
dawPage.root.append(box);
const arranged = trApi.arrange(box);
assert.ok(arranged.length === 1);
const surf = arranged[0];
assert.ok(surf);
box.append(surf);
assert.equal(surf.querySelectorAll('.song-picture').length, 2);
assert.ok(surf.querySelector(`[data-k="comp.${comp.id}.flatten"]`), 'inline comp header has Flatten');
assert.ok(surf.querySelector(`[data-k="comp.${comp.id}.remove"]`), 'inline comp header has Delete takes');
const laneSegs = surf.querySelectorAll('.comp-seg');
assert.equal(laneSegs.length, comp.lanes.length, 'each take lane renders inline');

// Per-lane audition lamp toggles comp.audition on AND back off on second click
const audBtn = surf.querySelector(`[data-k="comp.${comp.id}.lane.0.audition"]`);
assert.ok(audBtn);
audBtn.click();
assert.equal(M.song.tracks[0]?.clips?.length, 1, 'auditioning lane 0 solos it');
assert.equal(M.previewPattern(M.song).tracks[0]?.clips?.[0]?.from, comp.lanes[0]?.from);
assert.equal(audBtn.getAttribute('aria-pressed'), 'true', 'audition lamp marks pressed while soloed');
audBtn.click();
assert.equal(audBtn.getAttribute('aria-pressed'), 'false', 'second click toggles audition back off');

// Swipe range selection on inline lane 0 calls comp.choose(from, to)
const seg0 = surf.querySelector(`[data-k="comp.${comp.id}.lane.0"]`);
assert.ok(seg0);
seg0.getBoundingClientRect = () => ({ left: 0, top: 0, width: 120, height: 42, right: 120, bottom: 42 });
for (const escape of [true,false]) {
  const swipe=dawPage.hand('touch').down(seg0,20,20).move(60,20);
  if (escape) dawPage.key('Escape');
  else dawPage.hand('touch').down(seg0,100,20).up();
  assert.equal(seg0.querySelector('.comp-swipe')?.hidden,true,'cancel clears the swipe immediately');
  swipe.up();
  dawPage.wait(32);
  assert.equal(M.song.tracks[0]?.comps?.[0]?.parts.length,1);
}
dawPage.hand('mouse').down(seg0, 30, 20).move(60, 20).move(90, 20).up();
const partsAfter = M.song.tracks[0]?.comps?.[0]?.parts || [];
assert.ok(partsAfter.some(p => p.lane === 0 && p.q > 0 && p.q < 4), 'swiping lane selects subrange via comp.choose: ' + JSON.stringify(partsAfter));

// Comp inspector in daw-voice.js recordings card
assert.ok(C.exec('audio.clip',{k:1},{at:{track:0}}));
const card = dawVoice.recordings(g, 0)[0];
assert.ok(card);
const cardSec = card.sections[0];
assert.ok(cardSec);
const cardBody = cardSec.body();
assert.equal(cardBody.querySelector('.rec-row b')?.textContent,comp.name);
assert.equal(cardBody.querySelector('.rec-row')?.getAttribute('aria-current'),'true');
const freeze=()=>D.dispatch([Object(winGet('S88Ops')).set(['tracks',0,'freeze'],{media})],{label:'Freeze'});
freeze();
assert.equal(dawVoice.recordings(g,0)[0]?.sections[0]?.body().querySelector('[data-k="rec.comp.flatten"]'),null);
assert.ok(D.undo());
assert.ok(C.exec('audio.clip',{k:0},{at:{track:0}}));
assert.ok(cardBody.querySelector('.rec-comp'), 'recordings card shows inline comp summary');
assert.ok(cardBody.querySelector('[data-k="rec.comp.flatten"]'), 'recordings card exposes Flatten');
assert.ok(cardBody.querySelector('[data-k="rec.comp.remove"]'), 'recordings card exposes Delete takes');

// Comp inspector in daw-clips.js editor for the Clip drawer (room=false): audition toggles off & flatten exits audition first
const detail = dawPage.el('div');
dawPage.root.append(detail);
await dawClips.editor(detail, g, 0, false);
assert.ok(detail.querySelector('.comp-editor'), 'daw-clips editor renders inline comp summary in Clip drawer');
assert.ok(detail.querySelector(`[data-k="comp.${comp.id}.flatten"]`), 'comp editor exposes Flatten');
assert.ok(detail.querySelector('.comp-main'));
const take1=detail.querySelectorAll('.rec-lanes canvas')[1];
assert.ok(take1);
take1.getBoundingClientRect=()=>({left:0,top:0,width:360,height:54,right:360,bottom:54});
const beforeSwipe=JSON.stringify(M.song), steps=D.history.length;
const cancelled=dawPage.hand('touch').down(take1,100,20).move(160,20);
dawPage.hand('touch').down(take1,240,20).up();
cancelled.up();
assert.equal(JSON.stringify(M.song),beforeSwipe);
dawPage.wait(32);
dawPage.hand('mouse').down(take1,180,20).move(135,20).up();
assert.equal(D.history.length,steps+1);
const pieces=M.song.tracks[0]?.comps?.[0]?.parts;
assert.deepEqual(pieces?.map(p=>[p.lane,p.q]),[[1,0],[0,1],[1,1.5],[0,2],[1,3]]);
assert.equal(M.song.tracks[0]?.clips?.[1]?.fadeIn,480);
assert.equal(M.song.tracks[0]?.clips?.[1]?.fadeOut,480);
assert.ok(D.undo());
assert.equal(JSON.stringify(M.song),beforeSwipe);
assert.ok(D.redo());
assert.deepEqual(M.song.tracks[0]?.comps?.[0]?.parts,pieces);
const edAud0 = detail.querySelector(`[data-k="comp.${comp.id}.audition.0"]`);
assert.ok(edAud0);
edAud0.click();
assert.equal(edAud0.getAttribute('aria-pressed'), 'true', 'clip drawer audition solos lane 0');
assert.equal(M.previewPattern(M.song).tracks[0]?.clips?.length, 1);
edAud0.click();
assert.equal(edAud0.getAttribute('aria-pressed'), 'false', 'clip drawer audition second click exits audition');
assert.ok((M.song.tracks[0]?.clips?.length || 0) > 1, 'exiting audition restores multi-part comp clips');
// Audition lane 0 then click Make one clip: flatten must exit audition BEFORE comp.flatten so it flattens comp parts, not the soloed lane
edAud0.click();
assert.equal(M.previewPattern(M.song).tracks[0]?.clips?.length, 1);
/** @type {[string, { lane?: number }, number | undefined][]} */
const execOrder = [];
const origExec = C.exec;
C.exec = (id, args, opts) => {
  execOrder.push([id, args, M.song.tracks[0]?.clips?.length]);
  if (id === 'comp.flatten') return true;
  return origExec.call(C, id, args, opts);
};
const edFlat = detail.querySelector(`[data-k="comp.${comp.id}.flatten"]`);
assert.ok(edFlat);
edFlat.click();
await new Promise(setImmediate);
C.exec = origExec;
assert.equal(execOrder[0]?.[0], 'comp.audition', 'flatten clears audition first');
assert.equal(execOrder[0]?.[1]?.lane, undefined, 'comp.audition is called without lane to exit solo');
assert.equal(execOrder[1]?.[0], 'comp.flatten', 'comp.flatten runs after exiting audition');
assert.ok((execOrder[1]?.[2] || 0) > 1, 'comp clips are restored before comp.flatten executes');
assert.equal(dawClips.compAudition?.lane(comp.id), -1, 'flatten clears audition state');

edAud0.click();
freeze();
assert.ok(D.undo());
assert.equal(dawClips.compAudition?.lane(comp.id),-1,'undo retires the audition lamp');
// Delete takes inline in Arrange removes the comp
const rmBtn = surf.querySelector(`[data-k="comp.${comp.id}.remove"]`);
assert.ok(rmBtn);
rmBtn.click();
assert.equal(M.song.tracks[0]?.comps?.length, 0, 'inline Delete takes removes comp');

// openComps reindexes on track.remove and clears on song load
H.write(s => {
  s.tracks = [
    M.newTrack(0, { mode: 0, name: 'Lead' }),
    M.newTrack(1, { mode: 4, name: 'Vox', clips: [{ media, at: 0, lock: 0, passes: [24000] }] }),
  ];
  s.scenes.forEach(x => { x.pats = [0, 0]; });
});
assert.ok(C.exec('comp.make', { t: 1, k: 0, len: 4 }));
trApi.openComps.clear();
trApi.openComps.add(1);
assert.ok(C.exec('track.remove', { t: 0 }));
assert.equal(trApi.openComps.has(0), true, 'openComps shifts track index on track.remove');
assert.equal(trApi.openComps.has(1), false, 'openComps drops stale pre-remove track index');
/** @type {{ listeners: Array<(why: string, ops: unknown[], rec: unknown[], more: object) => void> }} */
const docObj = Object(winGet('S88Doc'));
for (const fn of docObj.listeners) fn('load', [], [], {});
assert.equal(trApi.openComps.size, 0, 'openComps clears on song load');

// Pinch-to-zoom on .wave-editor canvas (daw-clips.js)
H.write(s => {
  s.tracks = [M.newTrack(0, { mode: 4, name: 'Vox', clips: [{ media, at: 0, lock: 0 }] })];
  s.scenes.forEach(x => { x.pats = [0]; });
});
A.U.audio = { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 };
freeze();
const frozen=dawVoice.recordings(g,0)[0]?.sections[0];
assert.equal(frozen?.body().querySelector('[data-k="rec.tune"]'),null);
assert.equal(frozen?.list.length,0);
assert.ok(D.undo());
assert.equal(marksApi.clips(0,120,60)[0]?.querySelector('.clip-title')?.textContent,'Clip 1');
pinchHooks.length = 0;
const edBody = dawPage.el('div');
dawPage.root.append(edBody);
await dawClips.editor(edBody, g, 0, false);
await new Promise(setImmediate);
const waveCv = edBody.querySelector('.wave-editor canvas[role="application"]');
assert.ok(waveCv);
const wavePinch = pinchHooks.find(h => h.el === waveCv);
assert.ok(wavePinch, 'S88Pinch.on wired to .wave-editor canvas');
assert.equal(wavePinch.opts.can(2), true, 'can zoom in when span > 16');
assert.equal(wavePinch.opts.can(0.5), false, 'cannot zoom out past full clip');
waveCv.getBoundingClientRect = () => ({ left: 0, top: 0, width: 360, height: 160, right: 360, bottom: 160 });
wavePinch.opts.by(4, 180, 80, 180, 80);
assert.equal(wavePinch.opts.can(0.5), true, 'can zoom back out after zooming in');

const zoomSteps=D.history.length;
assert.equal(A.U.audio.view?.start,.375);
assert.equal(A.U.audio.view?.span,.25);
wavePinch.opts.by(1,90,80,180,80);
assert.equal(A.U.audio.view?.start,.4375);
wavePinch.opts.by(2,135,80,90,80);
assert.equal(A.U.audio.view?.start,.453125);
assert.equal(A.U.audio.view?.span,.125);
assert.ok(C.exec('pointer.pinch',{on:'clip.wave',by:.125}));
assert.equal(wavePinch.opts.can(.5),false,'a replayed zoom reaches the mounted wave');
assert.equal(D.history.length,zoomSteps,'viewport leaves song history alone');

// Open an hour from the graph. Fit already has its picture and a seek
// should read only the part beneath the fingers.
M.takes.push(Object.assign({id:longId},{frames:hour,rate:48000,away:1}));
assert.ok(C.exec('clip.add',{clip:{media:longId,at:8,lock:0}},{at:{track:0}}));
assert.ok(C.exec('audio.clip',{k:1},{at:{track:0}}));
// An hour at fit must not visit all 42,188 bins in a narrow strip.
bins=0;
marksApi.clips(0,8,60);
assert.ok(bins<5000,'bounded samples per pixel: '+bins);
await dawClips.editor(edBody,g,0,false);
await new Promise(setImmediate);
assert.equal(wavePinch.stopped,true,'replacing a clip disposes the previous editor');
assert.deepEqual(sought,[]);
const longWave=edBody.querySelector('.wave-editor canvas[role="application"]');
assert.ok(longWave);
longWave.getBoundingClientRect=()=>({left:0,top:0,width:360,height:160,right:360,bottom:160});
const seek=pinchHooks.find(h=>h.el===longWave);
assert.ok(seek);
seek.opts.by(65536,360,80,360,80);
await new Promise(setImmediate);
assert.deepEqual(sought,[Math.ceil(hour/65536)-1]);
assert.ok(D.undo());
assert.equal(M.song.tracks[0]?.clips?.length,1);

// Making takes from the second clip must not send the drawer to the first.
H.write(s=>{
  s.tracks=[M.newTrack(0,{mode:4,clips:[{media,at:0,lock:0},{media,at:8,lock:0,passes:[24000]}]})];
  s.scenes.forEach(x=>{x.pats=[0];});
});
assert.ok(C.exec('audio.clip',{k:1},{at:{track:0}}));
await dawClips.editor(edBody,g,0,false);
const make=edBody.querySelector('[aria-label="Takes"]');
assert.ok(make);
make.click();
await new Promise(setImmediate);
const second=M.song.tracks[0]?.comps?.[0];
assert.equal(second?.lanes.length,2);
assert.equal(A.U.audio.clip,1);
assert.ok(C.exec('comp.choose',{id:second.id,lane:0,from:1,to:3},{at:{track:0}}));
assert.equal(A.U.audio.clip,1);
assert.equal(M.song.tracks[0]?.clips?.[1]?.comp,second.id);
assert.ok(D.undo());
assert.ok(D.undo());
assert.equal(A.U.audio.clip,1);

// Pinch-to-zoom on .rec-lanes (room-recording.js) and detail stays visible on comp clip
H.write(s => {
  s.tracks = [M.newTrack(0, { mode: 4, name: 'Vox', clips: [{ media, at: 0, lock: 0, passes: [24000] }] })];
  s.scenes.forEach(x => { x.pats = [0]; });
});
assert.ok(C.exec('comp.make', { t: 0, k: 0, len: 4 }));
pinchHooks.length = 0;
const roomBody = dawPage.el('div');
dawPage.root.append(roomBody);
const recRoom = await dawRooms.made.recording(roomBody, g);
await new Promise(setImmediate);
const recLanes = roomBody.querySelector('.rec-lanes');
const recDetail = roomBody.querySelector('.rec-editor');
assert.ok(recLanes && recDetail);
assert.equal(recDetail.hidden, true, 'recording room hides detail panel for comp clips so two comp editors do not stack');
assert.equal(recDetail.querySelector('.comp-editor'), null, 'recording room does not stack a second comp editor inside detail');
const lanesPinch = pinchHooks.find(h => h.el === recLanes);
assert.ok(lanesPinch, 'S88Pinch.on wired to .rec-lanes');
assert.equal(lanesPinch.opts.can(2), true);
assert.equal(lanesPinch.opts.can(0.5), false);
recLanes.getBoundingClientRect = () => ({ left: 0, top: 0, width: 360, height: 100, right: 360, bottom: 100 });
lanesPinch.opts.by(2, 180, 50, 180, 50);
assert.equal(lanesPinch.opts.can(0.5), true, 'horizontal pinch zoom narrows take lane span');
recRoom.close();
assert.equal(lanesPinch.stopped, true, 'room.close() unsubscribes S88Pinch on .rec-lanes');

// A missing tile and a rejected scan must be retried on the next take notification.
H.write(s=>{s.tracks=[M.newTrack(0,{mode:4,clips:[{media:longId,at:0,lock:0}]})];});
storing=true;
const retryBody=dawPage.el('div');
dawPage.root.append(retryBody);
const fitReads=partReads;
const retryRoom=await dawRooms.made.recording(retryBody,g);
await new Promise(setImmediate);
const retryPinch=pinchHooks.find(h=>h.el===retryBody.querySelector('.wave-editor canvas[role="application"]'));
assert.ok(retryPinch);
assert.ok(scans>0);
assert.equal(emptySeeds,0,'incomplete peaks never seed a flat tile');
assert.equal(partReads,fitReads,'Fit waits for progressive peaks without a second PCM scan');
Object(retryPinch.el).getBoundingClientRect=()=>({left:0,top:0,width:360,height:100});
const reads=partReads;
retryPinch.opts.by(65536,0,0,0,0);
await new Promise(setImmediate);
assert.ok(partReads>reads);
const missing=partReads;
storing=false;
Object(M).onTakesDrawn();
dawPage.wait(32);
await new Promise(setImmediate);
assert.ok(partReads>missing,'editor rereads unavailable PCM');
retryRoom.close();
assert.equal(retryPinch.stopped,true,'closing Recording releases its wave editor');

await dawClips.editor(edBody,g,0,false);
const forgotten=pinchHooks.at(-1);
assert.equal(forgotten?.stopped,false);
Object(TK).onForget(longId);
assert.equal(forgotten?.stopped,true,'forget releases an open take');

const preview=dawPage.el('canvas');
dawPage.root.append(preview);
const short={media,at:0,lock:0};
storing=true;
await Object(dawClips).preview(preview,short,'red');
await new Promise(setImmediate);
const failed=partReads;
storing=false;
Object(M).onTakesDrawn();
dawPage.wait(32);
await new Promise(setImmediate);
assert.ok(partReads>failed,'Voice rereads unavailable PCM');
const loaded=partReads;
for(const fn of docObj.listeners) fn('load',[],[],{});
await Object(dawClips).preview(preview,short,'red');
assert.ok(partReads>loaded,'new song cannot reuse the old preview');

// Storage publishes its picture before the outstanding scan reports missing PCM.
{
  const read=TK.read;
  /** @type {()=>void} */
  let finish=()=>{throw Error('scan never started');};
  storing=true;
  Object(M).onTakesDrawn();
  dawPage.wait(32);
  TK.read=()=>new Promise((_,reject)=>{finish=()=>reject(Error('still storing'));});
  /** @type {unknown[][]} */
  const bars=[];
  const paint=()=>dawClips.draw(makeCtx(bars),0,0,80,64,'red');
  const stop=dawClips.picture.watch(paint);
  assert.ok(paint());
  assert.ok(bars.length && bars.every(row=>row[4]===1));
  storing=false;
  Object(M).onTakesDrawn();
  finish();
  await new Promise(setImmediate);
  dawPage.wait(32);
  stop();
  TK.read=read;
  assert.ok(bars.some(row=>Number(row[4])>1),'saved peaks repaint without another notification');
}

// ----------------------------------------------------------------------- 2. Safari mic hardening + chunked audioImport (ui/web-backend.js)
/** @type {{ audio?: object | boolean }[]} */
const micCalls = [];
/** @type {boolean[]} */
const stoppedTracks = [];
const audioSession = { type: 'playback' };
let micMode = 'overconstrained';
const fakeStream = {
  getTracks: () => [{ stop: () => stoppedTracks.push(true) }],
  getAudioTracks: () => [{ getSettings: () => ({ latency: 0 }) }],
};
/** @type {{ id: number; meta: object; frames: number; total: number; chunks: number[] }[]} */
const putCalls = [];
const fakeTakes = {
  /** @param {number} id @param {object} meta @param {number} frames @param {(k: number) => Promise<Float32Array>} readPart */
  put: async (id, meta, frames, readPart) => {
    /** @type {number[]} */
    const chunks = [];
    for (let k = 0; k * 65536 < frames; ++k) {
      const ch = await readPart(k);
      assert.ok(ch.length <= 65536 * 2, 'chunk never exceeds 65,536 stereo frames');
      chunks.push(ch.length / 2);
    }
    putCalls.push({ id, meta, frames, total: chunks.reduce((a, b) => a + b, 0), chunks });
    return 77;
  },
};
/** @type {string[]} */
const postCmds = [];
const fakePort = {
  /** @type {((ev: { data: object }) => void) | null} */
  onmessage: null,
  /** @param {{ cmd?: string; type: string; id?: number }} msg */
  postMessage(msg) {
    postCmds.push(msg.cmd || msg.type);
    if (msg.type === 'call' && msg.cmd === 'audioImport') {
      queueMicrotask(() => fakePort.onmessage?.({ data: { type: 'result', id: msg.id, json: '-1' } }));
    } else if (msg.id != null) {
      queueMicrotask(() => fakePort.onmessage?.({ data: { type: 'result', id: msg.id, json: 'true' } }));
    }
  },
  close() {},
};
class FakeAudioContext {
  constructor() {
    this.sampleRate = 48000;
    this.state = 'running';
    this.destination = {};
    this.audioWorklet = { addModule: async () => {} };
  }
  addEventListener() {}
  createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
  async decodeAudioData() {
    const rate = 1000, length = 650 * rate; // 650 s (> 600 s old cap, > 4 * 65536 frames)
    const ch0 = new Float32Array(length);
    ch0[length - 1] = 0.75;
    return { sampleRate: rate, length, numberOfChannels: 1, getChannelData: () => ch0 };
  }
  resume() { return Promise.resolve(); }
  suspend() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}
class FakeWorkletNode {
  constructor() { this.port = fakePort; }
  connect() {}
  disconnect() {}
}
const wbCtx = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  performance: { now: () => Date.now() },
  Promise, Uint8Array, Float32Array, Int16Array, DataView, ArrayBuffer, Map, Set, WeakMap, WeakSet,
  Math, JSON, Object, Array, Number, String, Boolean, Error,
  CustomEvent: class { constructor(/** @type {string} */ t) { this.type = t; } },
  atob: (/** @type {string} */ s) => Buffer.from(s, 'base64').toString('binary'),
  btoa: (/** @type {string} */ s) => Buffer.from(s, 'binary').toString('base64'),
  TextDecoder, URL, Blob, Response, TransformStream: undefined,
  fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0), body: null }),
  WebAssembly: { compile: async () => ({}), compileStreaming: undefined },
  AudioContext: FakeAudioContext,
  AudioWorkletNode: FakeWorkletNode,
  navigator: {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1',
    audioSession,
    mediaDevices: {
      /** @param {{ audio?: object | boolean }} c */
      async getUserMedia(c) {
        micCalls.push(c);
        if (micMode === 'overconstrained' && c.audio && typeof c.audio === 'object' && 'channelCount' in c.audio) {
          const e = new Error('Overconstrained');
          e.name = 'OverconstrainedError';
          throw e;
        }
        if (micMode === 'deny') {
          const e = new Error('Denied');
          e.name = 'NotAllowedError';
          throw e;
        }
        return fakeStream;
      },
    },
  },
  document: {
    hidden: false,
    visibilityState: 'visible',
    body: { dataset: { script: '1' } },
    addEventListener() {},
    createElement: () => ({ style: {}, click() {}, remove() {} }),
  },
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() {},
  matchMedia: () => ({ matches: true }),
  S88: {
    takes: [],
    cardBytes: {},
    /** @param {number} n */ bytesText: n => n + ' B',
    bank: async () => ({ json: '{}', bytes: 0 }),
    sampleRate: () => 48000,
    onTakes() {},
  },
  S88SoundCarry: { changes: () => false, journal: () => ({ note() {}, again: () => [] }), atWork: () => false, fill: async () => {} },
  S88Boot: { begin() {}, set() {}, done() {}, fail() {}, line: () => null },
  S88Status: { bytes: 64, reader: () => ({}), ring: () => ({ beats: () => 0, playing() {}, read: () => false, T: [0, 0, 0, 0] }) },

  S88Clips: { wavSource: () => null },
};
/** @type {object} */
const wbGlobal = wbCtx;
Reflect.set(wbGlobal, 'window', wbCtx);
Reflect.set(wbGlobal, 'globalThis', wbCtx);
vm.runInNewContext(readFileSync(new URL('../ui/web-backend.js', import.meta.url), 'utf8'), wbCtx, { filename: 'web-backend.js' });
// Simulate worklet ready as soon as plug() attaches onmessage.
const readyTick = setInterval(() => {
  if (fakePort.onmessage) { clearInterval(readyTick); fakePort.onmessage({ data: { type: 'ready' } }); }
}, 2);
/** @type {{ recordings: typeof fakeTakes; ready(): Promise<void>; call(cmd: string, ...args: unknown[]): Promise<unknown> }} */
const S88WebApi = Object(Reflect.get(wbGlobal, 'S88Web'));
S88WebApi.recordings = fakeTakes;
await S88WebApi.ready();

// Safari OverconstrainedError fallback + audioSession play-and-record / playback
assert.equal(await S88WebApi.call('audioInput', true), true);
assert.equal(audioSession.type, 'play-and-record');
assert.equal(micCalls.length, 2, 'retried after OverconstrainedError');
assert.equal(typeof micCalls[0]?.audio === 'object' && 'channelCount' in micCalls[0].audio, true);
assert.equal(typeof micCalls[1]?.audio === 'object' && 'channelCount' in micCalls[1].audio, false);

assert.equal(await S88WebApi.call('audioInput', false), false);
assert.equal(audioSession.type, 'playback');
assert.equal(stoppedTracks.length, 1);

micMode = 'deny';
assert.equal(await S88WebApi.call('audioInput', true), false);
assert.equal(audioSession.type, 'playback', 'restores playback when getUserMedia fails');

// Chunked non-WAV audioImport without 600 s truncation or audioImportPcm
const importedId = await S88WebApi.call('audioImport', Buffer.from('NOT_A_WAV').toString('base64'), 'LongPodcast');
assert.equal(importedId, 77);
assert.equal(putCalls.length, 1);
assert.equal(putCalls[0]?.frames, 650000, 'full 650 s preserved without 600 s truncation');
assert.equal(putCalls[0]?.total, 650000, 'all chunks streamed through S88Takes.put');
assert.ok(!postCmds.includes('audioImportPcm'), 'never falls back to monolithic base64 audioImportPcm');

// ----------------------------------------------------------------------- 3. Incremental chunked heard() (ui/takes.js)
const PART = 65536, testRate = 4000, testFrames = 5 * PART; // 327,680 frames (> LONG = 4 * PART) = 81.92 s
/** @type {Map<number, Float32Array>} */
const partsMap = new Map();
for (let k = 0; k * PART < testFrames; ++k) {
  const n = Math.min(PART, testFrames - k * PART), arr = new Float32Array(n * 2);
  // Crisp periodic kick/click every 0.5 s (120 BPM)
  for (let i = 0; i < n; ++i) {
    const f = k * PART + i;
    const posInBeat = f % (testRate / 2);
    const v = posInBeat < 40 ? 0.8 * Math.exp(-posInBeat / 12) * Math.sin(posInBeat * 0.4) : 0;
    arr[i * 2] = arr[i * 2 + 1] = v;
  }
  partsMap.set(k, arr);
}
/** @type {((id: number, meta: object, x: Float32Array) => Promise<number>)} */
let takePutImpl = async id => id;
const tkCtx = {
  console, setTimeout, clearTimeout, Promise, Map, Set, Array, Object, Math, Number, String, Error,
  Float32Array, Float64Array, Int16Array, Int32Array, Uint8Array,
  IDBKeyRange: { bound: (/** @type {unknown} */ a, /** @type {unknown} */ b) => [a, b] },
  Worker: class { constructor() { throw new Error('chunked heard() must not spawn Worker for long takes'); } },
  indexedDB: {
    open() {
      /** @type {{ onsuccess?: (() => void) | null; result: object }} */
      const req = {
        result: {
          transaction() {
            /** @type {{ oncomplete?: (() => void) | null; objectStore(name: string): object }} */
            const tx = {
              objectStore: name => name === 'takes'
                ? { getAll: () => ({ result: [] }), add() {}, put() {}, delete() {} }
                : { get: (/** @type {[unknown, number]} */ [, k]) => ({ result: partsMap.get(k) }), put() {}, delete() {} },
            };
            queueMicrotask(() => tx.oncomplete?.());
            return tx;
          },
        },
      };
      queueMicrotask(() => req.onsuccess?.());
      return req;
    },
  },
  S88L10n: { t: (/** @type {string} */ k) => k },
  S88: {
    takes: [{ id: 501, name: 'LongBeat', rate: testRate, frames: testFrames, away: 1 }],
    call: async () => 502,
    refreshTakes: async () => {},
  },
  S88Web: {
    takePart: async (/** @type {number} */ _id, /** @type {number} */ k) => partsMap.get(k),
    takePut: (/** @type {number} */ id, /** @type {object} */ meta, /** @type {Float32Array} */ x) => takePutImpl(id, meta, x),
  },
};
/** @type {object} */
const tkGlobal = tkCtx;
Reflect.set(tkGlobal, 'window', tkCtx);
Reflect.set(tkGlobal, 'globalThis', tkCtx);
vm.runInNewContext(readFileSync(new URL('../ui/takes.js', import.meta.url), 'utf8'), tkCtx, { filename: 'takes.js' });
/** @type {{ ready(): Promise<void>; heard(id: number, sens: number): Promise<{ hits: number[]; tempo?: { bpm: number } | null }>; putDecoded(meta: object, buf: object): Promise<number> }} */
const tkTakes = Object(Reflect.get(tkGlobal, 'S88Takes'));
await tkTakes.ready();
// Only the source snapshot references 21 and 22. Remap both on reopen.
const snapshot={media:20,clips:[{media:21}],comps:[{lanes:[{media:22}]}]};
const saved={tracks:[{bounce:snapshot}],media:[]};
assert.deepEqual([...Object(tkTakes).idsOf(saved)],[20,21,22]);
Object(tkCtx.S88).audioIn=async()=>({20:30,21:31,22:32});
await Object(tkTakes).open(saved);
assert.deepEqual(snapshot,{media:30,clips:[{media:31}],comps:[{lanes:[{media:32}]}]});

const analysis = await tkTakes.heard(501, 50);
assert.ok(analysis.hits.length >= 20, 'detected attacks across long take: ' + analysis.hits.length);
assert.ok(analysis.tempo && Math.abs(analysis.tempo.bpm - 120) < 2, 'detected ~120 BPM: ' + JSON.stringify(analysis.tempo));

// Also verify putDecoded releases channel data after last chunk
let calls = 0;
const decBuf = {
  length: 1000,
  sampleRate: 48000,
  numberOfChannels: 1,
  getChannelData: () => { ++calls; return new Float32Array(1000).fill(0.1); },
};
let gotLen = 0;
takePutImpl = async (_id, _meta, x) => { gotLen = x.length; return 600; };
assert.equal(await tkTakes.putDecoded({ name: 'ShortDecoded' }, decBuf), 600);
assert.equal(calls, 1);
assert.equal(gotLen, 2000);

console.log('ok   audio-editor-comp-pinch');

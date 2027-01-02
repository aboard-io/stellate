// STELLATE 88 core: the MXA-88 desk (docs/STELLATE88.md 35) (spec 48). The desk's model and commands: KEYs, sends before the fader, the polarity, the buses, a DRUMS track's pad strips, the master EQ, MONO, the A/B.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, D = window.S88D, L = window.S88L, A = window.S88App, C = window.S88C, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, U = window.S88State.U;
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
/** @type {<T>(o: T) => T} */
const clone = o => JSON.parse(JSON.stringify(o));
// ======================================================================= the model
const buses = (/** @type {Song | null | undefined} */ s) => (s && s.buses) || [];
A.buses = () => buses(M.song);
/** @type {() => FullEq} */
const EQ_DEF = () => (M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 });
/** @param {Track | null | undefined} tr @returns {tr is Track} */
const isDrum = tr => !!tr && tr.mode === 3 && Array.isArray(tr.kit) && tr.kit.length > 0;
// a pad's strip, every value filled in (as it came: pass-through)
A.padStrip = (tr, p) => Object.assign(M.PAD_STRIP_DEFAULTS(), ((tr && tr.kit && tr.kit[p]) || {}).strip || {});
const padOps = (/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ p, /** @type {(st: FullPadStrip) => void} */ fn) => { const st = clone(A.padStrip(s.tracks[t], p)); fn(st); return O.equal(st, ((s.tracks[t].kit || [])[p] || {}).strip) ? [] : [O.set(['tracks', t, 'kit', p, 'strip'], st)]; };
const busAt = (/** @type {Song} */ s, /** @type {number} */ g) => buses(s)[g];
const busOps = (/** @type {Song} */ s, /** @type {number} */ g, /** @type {(x: Bus) => void} */ fn) => { const x = clone(busAt(s, g)); fn(x); return [O.set(['buses', g], x)]; };
const okPad = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => isDrum(c.s.tracks[a.t]) && a.pad >= 0 && a.pad < M.padsOf(c.s.tracks[a.t]) && !!(c.s.tracks[a.t].kit || [])[a.pad];
const okBus = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.g >= 0 && !!busAt(c.s, a.g);
C.need('desk.pad', okPad, 'a pad of a DRUMS track that has a sound, from 0 (t, pad)');
C.need('desk.bus', okBus, 'a bus that exists (g, from 0)');
const padGen = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const ts = c.s.tracks.map((t, i) => i).filter(i => isDrum(c.s.tracks[i])); if (!ts.length) return null; const t = ts[rnd(r, ts.length)]; return { t, pad: rnd(r, M.padsOf(c.s.tracks[t])) }; };
const busGen = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => buses(c.s).length ? { g: rnd(r, buses(c.s).length) } : null;
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const busNeeds = c => buses(c.s).length ? null : ['bus.add', {}];
// what an insert command addresses: a track's slots ({t, slot}), a bus's ({g, slot}; g -1: the master's), a pad's ({t, pad, slot})
// or a Loss Studio loop's ({loss, slot}: run over each copy of it)
const lossOk = (/** @type {CommandArgs} */ a) => Number.isInteger(a.loss) && a.loss >= 0 && a.loss < 4;
A.insList = (s, a) => a.loss != null ? (lossOk(a) && s.loss?.[a.loss]?.inserts) || [] : a.g === -1 ? s.mix?.inserts || [] : a.g != null ? ((busAt(s, a.g) || {}).inserts || []) : a.pad != null ? A.padStrip(s.tracks[/** @type {number} */ (a.t)], /** @type {number} */ (a.pad)).inserts : A.inserts(s.tracks[/** @type {number} */ (a.t)] || /** @type {Track} */ ({}));
A.insOwner = (c, a) => a.loss != null ? lossOk(a) : a.g != null ? a.g === -1 || okBus(c, a) : a.pad != null ? okPad(c, a) : !!c.s.tracks[/** @type {number} */ (a.t)];
A.insOps = (s, a, fn) => {
  if (a.loss != null) {
    const list = Array.from({ length: 4 }, (_, i) => s.loss?.[i] || {}), k = /** @type {number} */ (a.loss);
    const next = fn((list[k].inserts || []).map((/** @type {Insert} */ q) => Object.assign({}, q)));
    list[k] = { ...list[k], inserts: next };
    if (!next.length) delete list[k].inserts;
    return [O.set(['loss'], list)];
  }
  const change = (/** @type {{ inserts?: Insert[]; joins?: LabJoin[] }} */ x) => M.gridOf(x, fn((x.inserts || []).map((/** @type {Insert} */ q) => ({...q}))));
  if (a.g === -1) return [O.set(['mix'], { ...s.mix, ...change(s.mix || {}) })];
  if (a.g != null) return busOps(s, a.g, x => { Object.assign(x, change(x)); });
  const t = /** @type {number} */ (a.t); // (a pad's or a track's)
  if (a.pad != null) return padOps(s, t, a.pad, st => { Object.assign(st, change(st)); });
  return A.insertOps(t, fn, s);
};
/** a bus's name as it was made (none given) @param {string} name @param {number} g */
A.plainBus = (name, g) => name === 'Bus ' + (g + 1);
// the strip MIX's insert panel edits: the track selected, or a bus or a pad picked on its strip
A.deskSel = () => { const x = U.mix.sel, s = M.song; if (x && x.g != null && busAt(s, x.g)) return { g: x.g }; if (x && x.pad != null && x.t === U.track && isDrum(s.tracks[x.t])) return { t: x.t, pad: x.pad }; return { t: U.track }; };
// ---- the KEY (section 35): what a COMPRESSOR or NOISE GATE listens to: itself, another track, a kit's pad
// (a VOCODER's key, section 37, is the same field: the track whose voice it speaks with; NONE, no pads; and a USER
// insert's, 49.4: its program's second input)
/** whether an SPL program can listen to one drum of a kit (Engine::keyTap). An older engine hears the whole kit */
A.programHearsPads = true;
A.keyChoices = (s, a) => {
  const it = A.insList(s, a)[/** @type {number} */ (a.slot)], dyn = !it || A.keyed(it);
  const out = [{ key: -1, keyPad: -1, label: dyn ? 'ITSELF' : 'NONE' }];
  (s.tracks || []).forEach((tr, i) => {
    if (a.g == null && a.pad == null && i === a.t) return; // (a track keyed by itself is ITSELF)
    out.push({ key: i, keyPad: -1, label: tr.name });
    if ((dyn || (it?.type === 'USER' && A.programHearsPads)) && isDrum(tr)) for (let p = 0; p < M.padsOf(tr); ++p) out.push({ key: i, keyPad: p, label: tr.name + ': ' + A.padName(tr, p) });
  });
  return out;
};
// Group only the displayed choices. Keep the command index in the
// original order so a saved action always addresses the same pad.
/** what an effect calls its second input: its own word, where its file has one */
const inputWord=(/** @type {Song} */ s,/** @type {Insert | null | undefined} */ it)=>(it ? window.S88D.effectSheet(it,s)?.input?.label : '') || '';
A.keyLabel=(s,it)=>inputWord(s,it).toUpperCase() || (it?.type==='USER'?'INPUT B':it?.type==='PITCHLAB'?'VOICE':'SIDECHAIN');
// A saved route survives effect changes. Trace it only while in use.
const idleB=(/** @type {Song} */ s, /** @type {Insert} */ it)=>
  it.type==='USER' && !window.S88Micro.readsSide(s.micro?.[it.prog ?? -1]);
A.keyCaption=(s,it)=>idleB(s,it)?'B UNUSED':A.keyLabel(s,it);
A.activeKey=(s,it)=>!!it && it.on!==0 && it.key>=0 && A.hasKey(it) && !idleB(s,it);
A.keyOptions=(s,a)=>A.keyChoices(s,a).map(({key,keyPad,label})=>{
  if (key<0) return {label,icon:label==='ITSELF'?'mixThrough':'del'};
  const tr=s.tracks[key];
  return keyPad<0 ? {label,group:'TRACKS',hint:String(key+1),icon:D.MODE_ICON[tr.mode] || 'mPOLY'} :
    {label:tr.name+' / '+A.padName(tr,keyPad),group:(key+1)+' '+tr.name+' PADS',hint:String(keyPad+1),icon:'noteHit'};
});
A.keySource=()=>{
  const list=A.insList(M.song,A.deskSel());
  const it=list[clamp(U.mix.slot,0,list.length-1)];
  return A.activeKey(M.song,it) ? it : undefined;
};
A.keyIndex = (s, a, it) => { const k = it && it.key != null ? it.key : -1, kp = it && it.keyPad != null ? it.keyPad : -1; return Math.max(0, A.keyChoices(s, a).findIndex(q => q.key === k && q.keyPad === (k < 0 ? -1 : kp))); };
A.keyText = (s, it) => { if (!it || !(it.key >= 0)) return 'ITSELF'; const tr = s.tracks[it.key]; if (!tr) return '?'; return it.keyPad >= 0 && isDrum(tr) ? tr.name+' / '+A.padName(tr,it.keyPad) : tr.name; };
A.keyed = it => !!it && !!(D.insertDef(it.type) || {}).keyed;
A.hasKey = it => A.keyed(it) || (!!it && !!(D.insertDef(it.type) || {}).key); // (the dynamics, a VOCODER, a USER program)
const insAt = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => A.insList(c.s, a)[a.slot];
const insArgsGen = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => {
  /** @type {InsWhere[]} */
  const pool = [];
  c.s.tracks.forEach((tr, i) => A.inserts(tr).forEach((x, k) => { if (A.keyed(x)) pool.push({ t: i, slot: k }); }));
  buses(c.s).forEach((g, i) => (g.inserts || []).forEach((/** @type {Insert} */ x, /** @type {number} */ k) => { if (A.keyed(x)) pool.push({ g: i, slot: k }); }));
  return pool.length ? pool[rnd(r, pool.length)] : null;
};
// Inserts live on tracks, drum pads and buses. A deleted design and a
// moved sidechain source must update the same set of owners in one edit.
A.remapInserts = (s, change) => {
  /** @type {Op[]} */
  const ops = [];
  window.S88Schema.forEachInsertChain(s, (path, list) => {
    const next = list.map(change);
    if (next.some((x, i) => x !== list[i])) ops.push(O.set(path, next));
  });
  return ops;
};
A.remapKeys = (s, map) => A.remapInserts(s, x => {
  if (!(x.key >= 0)) return x;
  const k = map(x.key);
  return k === x.key ? x : { ...x, key: k, ...(k < 0 ? { keyPad: -1 } : {}) };
});
// ---- A/B (section 35): two mixes, swapped with one undo step. What a mix is: every strip (level, pan, sends and
// their PRE, the output, the polarity, mute and solo, EQ, inserts; each pad's strip), the buses, the
// master section, the master level. The notes, the sounds and the arrangement are not in it.
/** where a rack's AUX OUTs go, all four (docs/RACKS.md) @type {(tr: Track | undefined) => number[]} */
const auxOf = tr => [0, 1, 2, 3].map(k => ((tr && tr.auxOut) || [])[k] || 0);
/** @type {(tr: Track) => DeskMixTrack} */
const mixTrack = tr => ({ level: tr.level, pan: tr.pan, depth: tr.depth ?? null, sends: clone(tr.sends || []), sendPre: clone(tr.sendPre || []), out: tr.out || 0, auxOut: auxOf(tr), phase: tr.phase || 0, mute: tr.mute || 0, solo: tr.solo || 0,
    eq: tr.eq ? clone(tr.eq) : null, inserts: clone(A.inserts(tr)), ...(tr.joins ? { joins: clone(tr.joins) } : {}), strips: (tr.kit || []).map(p => p && p.strip ? clone(p.strip) : null) });
/** @type {(s: Song) => DeskMix} */
const mixOf = s => ({
  tracks: s.tracks.map(mixTrack),
  buses: clone(buses(s)), mix: clone(s.mix || {}), stage: clone(s.stage || null), master: s.master });
const mixOps = (/** @type {Song} */ s, /** @type {DeskMix} */ m) => {
  /** @type {Op[]} */
  const ops = [];
  const set = (/** @type {Path} */ path, /** @type {unknown} */ v, /** @type {unknown} */ now) => { if (!O.equal(v, now)) ops.push(O.set(path, v)); };
  m.tracks.forEach((q, t) => {
    const tr = s.tracks[t]; if (!tr) return;
    for (const k of /** @type {('level' | 'pan' | 'sends' | 'sendPre' | 'out' | 'phase' | 'mute' | 'solo')[]} */ (['level', 'pan', 'sends', 'sendPre', 'out', 'phase', 'mute', 'solo'])) set(['tracks', t, k], q[k], tr[k] == null ? (k === 'sendPre' ? [] : k === 'out' || k === 'phase' || k === 'mute' || k === 'solo' ? 0 : tr[k]) : tr[k]);
    set(['tracks', t, 'depth'], q.depth ?? null, tr.depth ?? null);
    set(['tracks', t, 'auxOut'], q.auxOut || auxOf(tr), auxOf(tr));
    if (q.eq || tr.eq) set(['tracks', t, 'eq'], q.eq || EQ_DEF(), tr.eq || null);
    if (!O.equal(q.inserts, A.inserts(tr)) || !O.equal(q.joins, tr.joins)) {
      const grid = M.gridOf(q.joins ? { inserts: clone(q.inserts), joins: clone(q.joins) } : { inserts: clone(q.inserts) });
      ops.push(O.set(['tracks', t, 'inserts'], grid.inserts));
      if (q.joins !== undefined || grid.inserts.length || tr.joins !== undefined)
        ops.push(O.set(['tracks', t, 'joins'], q.joins === undefined && !grid.inserts.length ? undefined : grid.joins));
    }
    q.strips.forEach((st, p) => { const pd = (tr.kit || [])[p]; if (pd && !O.equal(st, pd.strip || null)) ops.push(O.set(['tracks', t, 'kit', p, 'strip'], st || M.PAD_STRIP_DEFAULTS())); });
  });
  set(['buses'], m.buses, buses(s));
  set(['mix'], m.mix, s.mix || {});
  set(['stage'], m.stage ?? null, s.stage || null);
  set(['master'], m.master, s.master);
  return ops;
};
// The song holds the audible mix. Keep only the other one off the song,
// and associate each switch with its committed edit, including inside SPL.
/** @typedef {{cur:number, other:DeskMix}} MixComparison */
/** @type {WeakMap<Op, MixComparison>} */
const switches = new WeakMap();
/** buses put in another order, or one taken away: where each went @type {WeakMap<Op, (g: number) => number>} */
const busMoves = new WeakMap();
/** The mix that is not heard, with its buses in the order that the song's have now, so that what is not in a mix (an operator's way
 * out, a line over the song) means the same bus in both. One that was removed is after the rest, and still in it
 * @param {DeskMix} mix @param {(g: number) => number} map @returns {DeskMix} */
const mixFollows = (mix, map) => {
  const size = mix.buses.length, key = (/** @type {number} */ i) => (map(i) < 0 ? 100 + i : map(i));
  const order = mix.buses.map((_, i) => i).sort((a, b) => key(a) - key(b)), to = (/** @type {number} */ g) => (g < size ? order.indexOf(g) : -1);
  if (order.every((g, i) => g === i)) return mix;
  // (as a song's do, with the strips where a kit's are)
  const song = /** @type {any} */ ({ buses: mix.buses, tracks: mix.tracks.map(q => ({ ...q, kit: q.strips.map(strip => ({ strip })) })) });
  const went = O.applyAll(song, window.S88SendsToBuses.follow(song, order.map(g => mix.buses[g]), to));
  return { ...mix, buses: went.buses, tracks: went.tracks.map((/** @type {any} */ { kit, ...q }) => ({ ...q, strips: kit.map((/** @type {any} */ p) => p.strip) })) };
};
/** What the mix is now is A, and what is done from here on is B, unless two are being compared already. The mixer says so as it
 * opens, so that nobody has to think of it before they change something */
A.mixBegins = () => { U.mix.ab ||= { cur: 1, other: mixOf(M.song) }; };
/** @type {WeakMap<Op, {owner:MixComparison, before:MixComparison, after:MixComparison}>} */
const replayMix = new WeakMap();
/** @param {DeskMix} m @param {(x:{type?:string, prog?:number, key?:number, keyPad?:number}) => void} visit */
function visitMixInserts(m, visit) {
  m.tracks.forEach(t => {
    t.inserts.forEach(visit);
    t.strips.forEach(st => { st?.inserts?.forEach(visit); });
  });
  m.buses.forEach(g => g.inserts?.forEach(visit));
  (/** @type {SongMix} */ (m.mix)).inserts?.forEach(visit);
}
/** @param {Op} op */
const changesSlots = op => op.path.length === 1 && (op.path[0] === 'tracks' || op.path[0] === 'micro') && op.op !== 'set';
Doc.listeners.push((why, applied, recorded) => {
  if (why !== 'undo' && why !== 'redo') applied.forEach((op, k) => { const map = busMoves.get(op); if (map && recorded[k]) busMoves.set(recorded[k], map); });
  const ab = U.mix.ab;
  if (!ab) return;
  if (why === 'load' || applied.some(op => !op.path.length)) { U.mix.ab = null; return; }
  if (why === 'undo' || why === 'redo') {
    const undo = why === 'undo';
    for (const op of undo ? recorded.slice().reverse() : recorded) {
      const step = replayMix.get(op);
      if (step?.owner === ab) Object.assign(ab, undo ? step.before : step.after);
      else if (changesSlots(op) || busMoves.has(op)) {
        // The comparison began after this edit. No matching strip history exists.
        U.mix.ab = null;
        return;
      }
    }
    // Undoing a bank append can remove a design used only on the other side.
    if (applied.some(op => op.op === 'set' && op.path.length === 1 && op.path[0] === 'micro')) {
      const size = M.song.micro?.length || 0;
      visitMixInserts(ab.other, x => {
        if (x.type === 'USER' && x.prog != null && x.prog >= size) U.mix.ab = null;
      });
    }
    return;
  }
  applied.forEach((op, k) => {
    let next = switches.get(op);
    const map = busMoves.get(op);
    if (map) next = { cur: ab.cur, other: mixFollows(clone(ab.other), map) };
    if (changesSlots(op) && op.op !== 'set') {
      const other = clone(ab.other);
      if (op.path[0] === 'tracks') {
        const order = other.tracks.map((_, i) => i);
        if (op.op === 'move') order.splice(op.to, 0, ...order.splice(op.at, op.n));
        else order.splice(op.at, op.n, ...op.items.map(() => -1));
        visitMixInserts(other, x => {
          if (x.key == null || x.key < 0) return;
          x.key = order.indexOf(x.key);
          if (x.key < 0) x.keyPad = -1;
        });
        other.tracks = order.map((t, i) => {
          if (t >= 0 || op.op !== 'splice') return other.tracks[t];
          const strip = mixTrack(op.items[i - op.at]);
          if (strip.out > other.buses.length) strip.out = 0;
          strip.auxOut = strip.auxOut.map((/** @type {number} */ g) => g > other.buses.length ? 0 : g);
          return strip;
        });
      } else if (op.op === 'splice') {
        visitMixInserts(other, x => {
          if (x.type !== 'USER' || x.prog == null || x.prog < op.at) return;
          x.prog = x.prog < op.at + op.n ? -1 : x.prog + op.items.length - op.n;
        });
      }
      next = { cur:ab.cur, other };
    }
    if (!next) return;
    const before = { ...ab };
    Object.assign(ab, next);
    if (recorded[k]) { Doc.noted.add(recorded[k]); replayMix.set(recorded[k], {owner:ab, before, after:next}); }
  });
});
// ======================================================================= the commands
const sendsPre = (/** @type {{ sendPre?: number[] } | null | undefined} */ x, /** @type {number} */ k) => !!((x && x.sendPre) || [])[k];
/** @param {(c: CommandCtx, a: CommandArgs) => boolean} on */
const sendSwitch = on => ({
  on,
  icon: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => on(c,a) ? 'mixPre' : 'mixPost',
});
/** @param {boolean} pre */
const sendTip = pre => pre ? ' is PRE, so it stays up when the level falls' : ' is POST, so it fades with the level';
/** @param {Song} s @param {number} k */
const sendOf = (s, k) => busAt(s, k) ? 'What goes to ' + busAt(s, k).name : 'A send';
const flipPre = (/** @type {number[] | undefined} */ arr) => (/** @type {number} */ k) => { const v = (arr || []).slice(); while (v.length <= k) v.push(0); v[k] = v[k] ? 0 : 1; return v; };
const outName = (/** @type {Song} */ s, /** @type {number} */ v) => v > 0 && busAt(s, v - 1) ? busAt(s, v - 1).name : 'MAIN';
/** @type {EqBand[]} */
const EQ_BANDS = [['low', 'LO', 'EQ LOW'], ['mid', 'MID', 'EQ MID'], ['midF', 'MF', 'MID FREQ'], ['high', 'HI', 'EQ HIGH'], ['cut', 'LC', 'LOW CUT']];
A.EQ_BANDS = EQ_BANDS;
/** every band of an EQ, for the master's command: the five above and the rest */
const ALL_BANDS = EQ_BANDS.concat([['lowF', 'LF', 'LOW FREQ'], ['midQ', 'MQ', 'MID WIDTH'], ['highF', 'HF', 'HIGH FREQ'], ['mid2', 'M2', 'EQ MID 2'], ['mid2F', 'M2F', 'MID 2 FREQ'], ['mid2Q', 'M2Q', 'MID 2 WIDTH'], ['top', 'HC', 'HIGH CUT']]);
const eqSet = (/** @type {EqSettings | null | undefined} */ eq, /** @type {string} */ band, /** @type {number | string} */ v) => Object.assign({}, EQ_DEF(), eq || {}, { [band]: clamp(Math.round(+v * 10) / 10, 0, 127) });
// where a strip may go: each bus, and after the last a new one (HIG 11: it is made and the strip sent to it, one undo step)
const busChoices = (/** @type {Bus[]} */ gs) => gs.map(g => /** @type {string} */ (g.name)).concat(gs.length < M.MAX_BUSES ? ['A NEW BUS'] : []);
// (a number past the new one makes each bus up to it)
/** @type {(c: any, a: any) => Op[]} */
const newBus = (c, a) => { const gs = buses(c.s).slice(), to = Math.min(a.value, M.MAX_BUSES); if (!(to > gs.length)) return []; while (gs.length < to) gs.push(M.newBus(gs.length)); return [O.set(['buses'], gs)]; };
/** the buses that a line over the song may send bus G to, whatever its sends are now @param {Song} s @param {number} g @returns {number[]} */
const lineSends = (s, g) => (s.automation || []).flatMap((/** @type {any} */ l) => { const at = l?.target, m = at?.module === 'bus' && (at.k | 0) === g && /^bus_send([A-P])$/.exec(at.param || ''); return m ? [m[1].charCodeAt(0) - 65] : []; });
/** whether what bus `from` plays or sends comes to bus `to` by any way: `to` may not then go to `from` @param {Song} s @param {number} from @param {number} to @returns {boolean} */
A.busReaches = (s, from, to) => { const seen = new Set(), go = /** @returns {boolean} */ (/** @type {number} */ g) => { if (g === to) return true; if (seen.has(g) || !busAt(s, g)) return false; seen.add(g); const x = busAt(s, g); return go((x.out || 0) - 1) || (x.sends || []).some((/** @type {number} */ v, /** @type {number} */ k) => v > 0 && go(k)) || lineSends(s, g).some(go); }; return go(from); };
/** what an effect sends to when it is a bus's or a track's: a bus by its name @param {Song} s @param {number} k */
A.busName = (s, k) => (busAt(s, k) || {}).name || 'Bus ' + (k + 1);
/** the first bus with an effect of a kind on it ('space', 'echo'), or -1 @param {Song | null | undefined} s @param {string} kind */
A.busHolding = (s, kind) => buses(s).findIndex(b => (b.inserts || []).some((/** @type {Insert} */ x) => x && x.on !== 0 && (M.INSERT_TYPES.find(t => t.name === x.type) || {}).kind === kind));
/** a bus holding one effect, from a kind of effect or a saved one (a send's, or an insert's) @param {Song} s @param {{ type?: string, preset?: any, name?: string }} o */
A.busWith = (s, o) => {
  const sent = o.preset && o.preset, x = sent ? M.insert(sent) : o.type ? M.insert({ type: o.type, mix: 100 }) : null;
  const named = o.name || (x ? (window.S88SendsToBuses.NAMES[x.type] || x.type.charAt(0) + x.type.slice(1).toLowerCase()) : ''), taken = new Set(buses(s).map(b => b.name));
  let name = named, i = 1; while (name && taken.has(name)) name = named + ' ' + ++i;
  return M.newBus(buses(s).length, { ...(name ? { name: name.slice(0, 24) } : {}), ...(x ? M.gridOf(null, [x]) : {}) });
};
/** ops that send a track to an effect: to the bus with it first, or on a bus of its own @param {Song} s @param {number} t @param {{ type?: string, preset?: any, name?: string }} o @param {number} level @returns {Op[]} */
A.sentTo = (s, t, o, level) => {
  const type = o.type || (o.preset && o.preset.type), list = buses(s), had = list.findIndex(b => ((b.inserts || [])[0] || {}).type === type), k = had >= 0 ? had : list.length;
  if (k >= M.MAX_BUSES) return [];
  const sends = Array.from({ length: Math.max(k + 1, (s.tracks[t].sends || []).length) }, (_, i) => (s.tracks[t].sends || [])[i] || 0); if (!sends[k]) sends[k] = level;
  const replace = had >= 0 && o.preset ? A.insOps(s, { g: k }, l => {
    const next = A.busWith(s, o).inserts?.[0];
    if (!next) return l;
    if (l[0]?.cell != null) next.cell = l[0].cell;
    l[0] = next;
    return l;
  }) : [];
  return [...(had >= 0 ? replace : [O.set(['buses'], list.concat([A.busWith(s, o)]))]), O.set(['tracks', t, 'sends'], sends)];
};
/** ops for buses in a new order, or fewer: what plays into one, sends to it, moves its settings or a send to it goes with it. map: where
 * each bus is now (-1: gone) @param {Song} s @param {any[]} next @param {(g: number) => number} map @returns {Op[]} */
A.busesWent = (s, next, map) => { const at = (/** @type {number} */ g) => g < buses(s).length ? map(g) : -1;
  const ops = window.S88SendsToBuses.follow(s, next, map).concat(knobsWent(['midiKnobs'], /** @type {any} */ (s).midiKnobs, at), s.tracks.flatMap((tr, t) => knobsWent(['tracks', t, 'midiKnobs'], /** @type {any} */ (tr).midiKnobs, at)));
  busMoves.set(ops[0], at);
  return ops; };
/** the settings that follow a MIDI controller name a bus by its place, in the bus's own settings and in every send to it (a pad's too)
 * @param {Path} path @param {Record<string, string> | undefined} knobs @param {(g: number) => number} at @returns {Op[]} */
const knobsWent = (path, knobs, at) => {
  /** @type {Record<string, string>} */ const next = {}; let ch = false;
  for (const [cc, place] of Object.entries(knobs || {})) {
    let gone = false;
    const to = String(place).replace(/^(buses)\.(\d+)|\b(sends|sendPre)\.(\d+)/g, (_, b, g, send, k) => { const n = at(+(b ? g : k)); if (n < 0) gone = true; return (b || send) + '.' + n; });
    if (to !== place) ch = true; if (!gone) next[cc] = to;
  }
  return ch ? [O.set(path, next)] : [];
};
// ---- buses made whole
/** a bus with one Lab on it, set as the Lab comes @param {string} name @param {number} level @param {string} type @param {number} mix @returns {Bus} */
const busOf = (name, level, type, mix) => M.newBus(0, { name, level, ...M.gridOf(null, [M.insert({ type, mix })]) });
/** the drum tracks that go to no bus @param {Song} s */
const looseDrums = s => s.tracks.map((tr, t) => tr.mode === 3 && !busAt(s, (tr.out || 0) - 1) ? t : -1).filter(t => t >= 0);
/** the bus the drums have, by its name (-1: none) @param {Song} s */
const drumBus = s => buses(s).findIndex(g => /drum/i.test(g.name || ''));
/** every operator that plays into a bus of its own: its path and the bus @param {Song} s @returns {[Path, number][]} */
const opOuts = s => s.tracks.flatMap((tr, t) => /** @type {[any, Path][]} */ (tr.mode === 3 ? (tr.kit || []).map((k, i) => [k, ['tracks', t, 'kit', i]]) : [[tr.patch, ['tracks', t, 'patch']]])
  .flatMap(([p, at]) => ((p && p.ops) || []).flatMap((/** @type {any} */ op, /** @type {number} */ k) => op && op.out ? [/** @type {[Path, number]} */ ([at.concat('ops', k, 'out'), op.out])] : [])));
// ---- a whole EQ: a track's (t), a pad's (t, pad), a bus's (g); with none of them the master's
const eqWhere = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.g != null ? okBus(c, a) : a.pad != null ? okPad(c, a) : a.t == null || !!c.s.tracks[a.t];
/** @param {CommandCtx} c @param {CommandArgs} a @param {any} eq @returns {Op[]} */
const eqOps = (c, a, eq) => a.pad != null ? padOps(c.s, a.t, a.pad, st => { st.eq = eq; }) : a.g != null ? [O.set(['buses', a.g, 'eq'], eq)] : a.t != null ? [O.set(['tracks', a.t, 'eq'], eq)] : A.mixOps(c.s, { eq });
const eqName = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.g != null ? (busAt(c.s, a.g) || {}).name || 'the bus' : a.pad != null ? A.padName(c.s.tracks[a.t], a.pad) : a.t != null ? (c.s.tracks[a.t] || c.tr).name : 'the master';
/** ops that set some of the master's settings: a song with no master settings gets them all @param {Song} s @param {any} some @returns {Op[]} */
A.mixOps = (s, some) => s.mix ? Object.keys(some).map(k => O.set(['mix', k], some[k])) : [O.set(['mix'], Object.assign(M.MIX_DEFAULTS(), some))];
/** why an effect cannot be listened to, or '' @param {CommandCtx} c @param {CommandArgs} a */
const listenNo = (c, a) => a.on === false ? '' : !A.insOwner(c, { ...a, t: a.t ?? c.t }) ? 'Choose a track, bus, master (-1), or drum pad' : !A.insList(c.s, { ...a, t: a.t ?? c.t })[a.slot] ? 'No insert in that slot' : a.band != null && !(a.band >= 0 && a.band < 16) ? 'A band is counted from 0' : '';
C.defs('mix', [
  // ---- a track's strip
  { id: 'track.out', args: { t: 'int' }, label: 'OUTPUT', short: 'OUT', icon: 'mixRoute', requires: ['track.at'], tip: (c, a) => (c.s.tracks[a.t] || c.tr).name + ' goes to ' + outName(c.s, ((c.s.tracks[a.t] || {}).out || 0) | 0),
    value: { path: (c, a) => ['tracks', a.t, 'out'], choices: c => { const gs = buses((c || C.ctx()).s); return ['MAIN'].concat(busChoices(gs)); }, prep: newBus }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, buses(c.s).length + 1) }) },
  { id: 'track.auxOut', args: { k: 'int', t: 'int' }, label: 'AUX OUTPUT', short: 'AUX', icon: 'mixRoute', when: (c, a) => !!c.s.tracks[a.t] && a.k >= 0 && a.k < 4, whyNot: (c, a) => c.s.tracks[a.t] ? 'A rack has four aux outputs, k 0 to 3' : 'No such track',
    tip: (c, a) => 'Aux output ' + ((a.k | 0) + 1) + ' of the rack on ' + (c.s.tracks[a.t] || c.tr).name + ' goes to ' + (auxOf(c.s.tracks[a.t])[a.k] ? outName(c.s, auxOf(c.s.tracks[a.t])[a.k]) : 'its main output'),
    value: { path: (c, a) => ['tracks', a.t, 'auxOut', a.k], choices: c => ['MAIN'].concat(busChoices(buses((c || C.ctx()).s))),
      prep: (c, a) => (c.s.tracks[a.t].auxOut ? [] : [O.set(['tracks', a.t, 'auxOut'], [0, 0, 0, 0])]).concat(newBus(c, a)) }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), k: rnd(r, 4), value: rnd(r, buses(c.s).length + 1) }) },
  { id: 'track.phase', place: 'tracks.$t.phase', toggles: true, args: { t: 'int' }, label: 'POLARITY', short: 'INVERT', icon: 'mixPolarity', on: (c, a) => !!(c.s.tracks[a.t] || {}).phase, requires: ['track.at'], tip: (c, a) => ((c.s.tracks[a.t] || {}).phase ? 'Put back the polarity of ' : 'Invert the polarity of ') + (c.s.tracks[a.t] || c.tr).name,
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'phase'], c.s.tracks[a.t].phase ? 0 : 1)] },
  { id: 'track.sendPre', args: { k: 'int', t: 'int' }, label: 'PRE-FADER SEND', ...sendSwitch((c, a) => sendsPre(c.s.tracks[a.t], a.k)), when: (c, a) => !!c.s.tracks[a.t] && !!busAt(c.s, a.k), whyNot: (c, a) => c.s.tracks[a.t] ? 'No such bus' : 'No such track',
    tip: (c, a) => sendOf(c.s, a.k) + ' of ' + (c.s.tracks[a.t] || c.tr).name + sendTip(sendsPre(c.s.tracks[a.t], a.k)),
    needs: busNeeds, gen: (c, r) => buses(c.s).length ? { t: rnd(r, c.s.tracks.length), k: rnd(r, buses(c.s).length) } : null, run: (c, a) => [O.set(['tracks', a.t, 'sendPre'], flipPre(c.s.tracks[a.t].sendPre)(a.k))] },
  // ---- the buses (docs/machine/mix.md): what tracks play into and send to
  { id: 'bus.add', args: { type: 'str?', name: 'str?', preset: 'obj?' }, writes: ['buses'], label: 'ADD A BUS', short: 'BUS', icon: 'plus', when: (c, a) => buses(c.s).length < M.MAX_BUSES && (a?.type == null || M.INSERT_TYPES.some(t => t.name === a.type)), whyNot: (c, a) => buses(c.s).length < M.MAX_BUSES ? 'No effect called ' + a.type : 'A song has ' + M.MAX_BUSES + ' buses at most',
    tip: 'Add a bus. Tracks can play into it or send to it, and it has its own effects', gen: (c, r) => (r() < 0.5 ? {} : { type: ['VERBLAB', 'DELAYLAB', 'LIMITLAB'][rnd(r, 3)] }),
    run: (c, a) => [O.set(['buses'], buses(c.s).concat([A.busWith(c.s, a || {})]))] },
  { id: 'bus.remove', args: { g: 'int' }, writes: ['tracks', 'scenes', 'perform', 'buses', 'automation', 'tapeTable', 'midiKnobs', 'stage'], label: 'REMOVE THE BUS', icon: 'trash', requires: ['desk.bus'], tip: (c, a) => 'Remove ' + ((busAt(c.s, a.g) || {}).name || 'the bus') + '. What played into it goes to the master', gen: busGen, needs: busNeeds,
    run: (c, a) => { if (U.mix.sel && U.mix.sel.g != null) U.mix.sel = null; return A.busesWent(c.s, buses(c.s).filter((_, i) => i !== a.g), i => (i === a.g ? -1 : i > a.g ? i - 1 : i)); } },
  { id: 'bus.move', args: { from: 'int', to: 'int' }, writes: ['tracks', 'scenes', 'perform', 'buses', 'automation', 'tapeTable', 'midiKnobs', 'stage'], label: 'MOVE THE BUS', icon: 'hand', when: (c, a) => !!busAt(c.s, a.from) && !!busAt(c.s, a.to) && a.from !== a.to, whyNot: (c, a) => busAt(c.s, a.from) ? 'There is no such place among the buses' : 'No such bus', tip: 'Move the bus along the mixer. What goes to it still does',
    gen: (c, r) => { const n = buses(c.s).length, from = rnd(r, n); return n > 1 ? { from, to: (from + 1 + rnd(r, n - 1)) % n } : null; },
    run: (c, a) => { const next = buses(c.s).slice(), [x] = next.splice(a.from, 1); next.splice(a.to, 0, x); return A.busesWent(c.s, next, i => next.indexOf(buses(c.s)[i])); } },
  { id: 'bus.color', args: { g: 'int', value: 'str' }, writes: ['buses.*.color'], label: 'BUS COLOUR', noIcon: 'a choice', when: (c, a) => okBus(c, a) && (a.value == null || M.COLORS.includes(a.value)), whyNot: (c, a) => okBus(c, a) ? 'A bus is one of ' + M.COLORS.join(', ') : 'No such bus', tip: 'The colour of the bus',
    gen: (c, r) => { const x = busGen(c, r); return x ? Object.assign(x, { value: M.COLORS[rnd(r, M.COLORS.length)] }) : null; }, needs: busNeeds, run: (c, a) => [O.set(['buses', a.g, 'color'], a.value)] },
  // a bus into another: any but one that comes back to it
  { id: 'bus.out', place: 'buses.$g.out', args: { g: 'int', value: 'int' }, writes: ['buses.*.out'], label: 'BUS OUTPUT', short: 'OUT', icon: 'mixRoute', when: (c, a) => okBus(c, a) && (!a.value || (!!busAt(c.s, a.value - 1) && !A.busReaches(c.s, a.value - 1, a.g))),
    whyNot: (c, a) => !okBus(c, a) || !busAt(c.s, a.value - 1) ? 'No such bus' : a.value - 1 === a.g ? 'A bus does not play into itself' : busAt(c.s, a.value - 1).name + ' already goes to ' + busAt(c.s, a.g).name,
    tip: (c, a) => ((busAt(c.s, a.g) || {}).name || 'The bus') + ' goes to ' + outName(c.s, (busAt(c.s, a.g) || {}).out || 0), get: (c, a) => (busAt(c.s, a.g) || {}).out || 0,
    opts: (c, a) => ['MAIN'].concat(buses(c.s).map(g => g.name || 'BUS')).map((label, value) => ({ value, label, disabled: value > 0 && A.busReaches(c.s, value - 1, a.g) })),
    gen: (c, r) => { const x = busGen(c, r); if (!x) return null; const free = buses(c.s).map((_, i) => i + 1).filter(v => !A.busReaches(c.s, v - 1, x.g)); return Object.assign(x, { value: free.length && r() < 0.5 ? free[rnd(r, free.length)] : 0 }); }, needs: busNeeds,
    run: (c, a) => (busAt(c.s, a.g).out || 0) === a.value ? [] : [O.set(['buses', a.g, 'out'], a.value)] },
  // the buses of a studio's desk, and the drums' own
  { id: 'bus.studio', args: {}, writes: ['buses', 'tracks.*.out'], label: 'STUDIO BUSES', short: 'BUSES', icon: 'mixRoute', tip: 'Three buses, Drums, Bass and Music, and every track sent to its own', gen: () => ({}),
    when: c => buses(c.s).length + 3 <= M.MAX_BUSES, whyNot: () => 'A song has ' + M.MAX_BUSES + ' buses at most',
    run: c => { const n = buses(c.s).length;
      return [O.set(['buses'], buses(c.s).concat([busOf('Drums', 85, 'LIMITLAB', 38), busOf('Bass', 85, 'FUZZLAB', 22), busOf('Music', 85, 'MODLAB', 18)]))]
        .concat(c.s.tracks.map((tr, t) => O.set(['tracks', t, 'out'], n + (tr.mode === 3 ? 1 : t === 1 && /BASS|SUB|UPRIGHT|ACID/i.test(tr.name || '') ? 2 : 3)))); } },
  { id: 'bus.drums', args: { t: 'int?' }, writes: ['buses', 'tracks.*.out'], label: 'A BUS FOR THE DRUMS', short: 'DRUM BUS', icon: 'mixRoute',
    when: (c, a) => (a.t == null ? looseDrums(c.s).length > 0 : looseDrums(c.s).includes(a.t)) && (drumBus(c.s) >= 0 || buses(c.s).length < M.MAX_BUSES), whyNot: (c, a) => looseDrums(c.s).length && drumBus(c.s) < 0 ? M.MAX_BUSES + ' buses at most' : a.t != null && isDrum(c.s.tracks[a.t]) ? 'These drums have a bus' : 'No drums without a bus',
    tip: 'Send the drums that have no bus to one of their own, with a compressor on it', gen: () => ({}), needs: c => looseDrums(c.s).length || c.s.tracks.some(tr => tr.mode === 3) ? null : ['track.add', { mode: 3 }],
    run: (c, a) => { const at = drumBus(c.s), n = buses(c.s).length; // (a bus the drums have already: only the track asked for goes to it)
      return at >= 0 ? (a.t != null ? [a.t] : looseDrums(c.s)).map(t => O.set(['tracks', t, 'out'], at + 1))
        : [O.set(['buses'], buses(c.s).concat([busOf('Drums', 88, 'LIMITLAB', 35)]))].concat(looseDrums(c.s).map(t => O.set(['tracks', t, 'out'], n + 1))); } },
  { id: 'bus.rename', place: 'buses.$g.name', args: { g: 'int' }, writes: ['buses.*.name'], label: 'RENAME THE BUS', icon: 'rename', requires: ['desk.bus'], tip: 'Give the group another name', gen: (c, r) => { const x = busGen(c, r); return x ? Object.assign(x, { value: 'BUS ' + rnd(r, 9) }) : null; }, needs: busNeeds,
    prompt: { title: 'RENAME THE BUS', text: "The bus's name:", value: (c, a) => (busAt(c.s, a.g) || {}).name || 'Bus ' + (a.g + 1), max: 24 }, run: (c, a) => [O.set(['buses', a.g, 'name'], String(a.value).trim().slice(0, 24) || 'Bus ' + (a.g + 1))] },
  { id: 'bus.select', args: { g: 'int' }, label: 'EDIT THE BUS', icon: 'hand', requires: ['desk.bus'], on: (c, a) => !!U.mix.sel && U.mix.sel.g === a.g, tip: (c, a) => 'Edit the inserts of ' + ((busAt(c.s, a.g) || {}).name || 'the bus'), gen: busGen, needs: busNeeds,
    run: (c, a) => { U.mix.sel = { g: a.g }; U.mix.slot = 0; } },
  { id: 'bus.level', args: { g: 'int' }, label: 'BUS LEVEL', short: 'LEV', noIcon: 'a bar', requires: ['desk.bus'], tip: (c, a) => ((busAt(c.s, a.g) || {}).name || 'The bus') + ' level (host parameter b' + (a.g + 1) + '_level)', value: { path: (c, a) => ['buses', a.g, 'level'] }, gen: (c, r) => { const x = busGen(c, r); return x ? Object.assign(x, { value: rnd(r, 101) }) : null; }, needs: busNeeds },
  { id: 'bus.pan', args: { g: 'int' }, label: 'BUS PAN', short: 'PAN', noIcon: 'a bar', requires: ['desk.bus'], tip: (c, a) => ((busAt(c.s, a.g) || {}).name || 'The bus') + ' pan', value: { path: (c, a) => ['buses', a.g, 'pan'], fmt: C.fmt.pan }, gen: (c, r) => { const x = busGen(c, r); return x ? Object.assign(x, { value: rnd(r, 201) - 100 }) : null; }, needs: busNeeds },
  { id: 'bus.vca', args: { g: 'int' }, label: 'BUS VCA', short: 'VCA', noIcon: 'a bar', requires: ['desk.bus'], tip: (c, a) => 'One fader for the levels of the tracks that follow ' + ((busAt(c.s, a.g) || {}).name || 'the bus') + ', wherever they go. 100 leaves them as they are', value: { path: (c, a) => ['buses', a.g, 'vca'], def: 100, fmt: C.fmt.pct }, gen: (c, r) => { const x = busGen(c, r); return x ? Object.assign(x, { value: rnd(r, 201) }) : null; }, needs: busNeeds },
  { id: 'track.vca', args: { t: 'int', value: 'int' }, label: 'FOLLOWS THE VCA OF', short: 'VCA', noIcon: 'a choice', tip: 'The bus whose VCA fader turns this track up and down. 0 is none', when: (c, a) => !!c.s.tracks[a.t] && a.value >= 0 && a.value <= buses(c.s).length, whyNot: 'There is no such track or bus',
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, buses(c.s).length + 1) }), run: (c, a) => [O.set(['tracks', a.t, 'vca'], a.value | 0)] },
  { id: 'bus.send', args: { g: 'int', k: 'int' }, label: 'BUS SEND', noIcon: 'a bar', when: (c, a) => okBus(c, a) && !!busAt(c.s, a.k) && !A.busReaches(c.s, a.k, a.g), tip: (c, a) => ((busAt(c.s, a.g) || {}).name || 'The bus') + ' to ' + A.busName(c.s, a.k),
    whyNot: (c, a) => !okBus(c, a) || !busAt(c.s, a.k) ? 'No such bus' : a.k === a.g ? 'A bus does not send to itself' : busAt(c.s, a.k).name + ' already goes to ' + busAt(c.s, a.g).name,
    value: { path: (c, a) => ['buses', a.g, 'sends', a.k], prep: (c, a) => (busAt(c.s, a.g).sends ? [] : [O.set(['buses', a.g, 'sends'], [])]) }, gen: (c, r) => { const x = busGen(c, r); if (!x) return null; const free = buses(c.s).map((_, k) => k).filter(k => !A.busReaches(c.s, k, x.g)); return free.length ? Object.assign(x, { k: free[rnd(r, free.length)], value: rnd(r, 101) }) : null; }, needs: c => buses(c.s).length > 1 ? null : ['bus.add', {}] },
  { id: 'bus.sendPre', args: { g: 'int', k: 'int' }, writes: ['buses.*.sendPre'], label: 'BUS PRE-FADER SEND', ...sendSwitch((c, a) => sendsPre(busAt(c.s, a.g), a.k)), when: (c, a) => okBus(c, a) && !!busAt(c.s, a.k), whyNot: 'No such bus',
    tip: (c, a) => sendOf(c.s, a.k) + ' of ' + ((busAt(c.s, a.g) || {}).name || 'the bus') + sendTip(sendsPre(busAt(c.s, a.g), a.k)), gen: (c, r) => { const x = busGen(c, r); return x ? Object.assign(x, { k: rnd(r, buses(c.s).length) }) : null; }, needs: busNeeds,
    run: (c, a) => [O.set(['buses', a.g, 'sendPre'], flipPre(busAt(c.s, a.g).sendPre)(a.k))] },
  { id: 'bus.mute', place: 'buses.$g.mute', toggles: true, args: { g: 'int' }, writes: ['buses.*.mute'], label: 'MUTE THE BUS', icon: 'mixMute', on: (c, a) => !!(busAt(c.s, a.g) || {}).mute, requires: ['desk.bus'], tip: (c, a) => (busAt(c.s,a.g)?.mute?'Unmute ':'Mute ') + (busAt(c.s,a.g)?.name || 'the bus') + '. The tracks in it keep their own sends.', gen: busGen, needs: busNeeds,
    run: (c, a) => [O.set(['buses', a.g, 'mute'], busAt(c.s, a.g).mute ? 0 : 1)] },
  { id: 'bus.solo', place: 'buses.$g.solo', toggles: true, args: { g: 'int' }, writes: ['buses.*.solo'], label: 'SOLO THE BUS', icon: 'mixSolo', on: (c, a) => !!(busAt(c.s, a.g) || {}).solo, requires: ['desk.bus'], tip: (c, a) => (busAt(c.s,a.g)?.solo?'Stop soloing ':'Solo ') + (busAt(c.s,a.g)?.name || 'the bus') + '. Other solos stay on.', gen: busGen, needs: busNeeds,
    run: (c, a) => [O.set(['buses', a.g, 'solo'], busAt(c.s, a.g).solo ? 0 : 1)] },
  { id: 'bus.eqOn', place: 'buses.$g.eq.on', toggles: true, args: { g: 'int' }, writes: ['buses.*.eq'], label: 'BUS EQ ON', short: 'EQ', icon: 'power', on: (c, a) => okBus(c, a) && !!busAt(c.s, a.g).eq && busAt(c.s, a.g).eq.on !== 0, requires: ['desk.bus'], tip: 'The bus\'s EQ on or off', gen: busGen, needs: busNeeds,
    run: (c, a) => [O.set(['buses', a.g, 'eq'], Object.assign({}, EQ_DEF(), busAt(c.s, a.g).eq || {}, { on: busAt(c.s, a.g).eq && busAt(c.s, a.g).eq.on !== 0 ? 0 : 1 }))] },
  { id: 'bus.eq', whyNot: (c, a) => okBus(c, a) ? 'The bands are ' + EQ_BANDS.map(b => b[0]).join(', ') : 'The song has no such group', place: 'buses.$g.eq.$band', args: { band: 'str', g: 'int', value: 'int' }, writes: ['buses.*.eq'], label: 'BUS EQ', noIcon: 'a bar', when: (c, a) => okBus(c, a) && ALL_BANDS.some(b => b[0] === a.band), tip: (c, a) => ((busAt(c.s, a.g) || {}).name || 'The bus') + ' ' + ((ALL_BANDS.find(b => b[0] === a.band) || [])[2] || 'EQ'),
    get: (c, a) => Object.assign(/** @type {Record<string, number>} */ (M.EQ_MORE()), EQ_DEF(), (busAt(c.s, a.g) || {}).eq || {})[a.band], gen: (c, r) => { const x = busGen(c, r); return x ? Object.assign(x, { band: EQ_BANDS[rnd(r, 5)][0], value: rnd(r, 128) }) : null; }, needs: busNeeds,
    run: (c, a) => { const e = eqSet(busAt(c.s, a.g).eq, a.band, a.value); return O.equal(e, busAt(c.s, a.g).eq) ? [] : [O.set(['buses', a.g, 'eq'], e)]; } },
  // ---- a pad's strip (kept in the kit: kit[pad].strip)
  { id: 'pad.level', place: 'tracks.$t.kit.$pad.strip.level', args: { pad: 'int', t: 'int', value: 'int' }, writes: ['tracks.*.kit.*.strip'], label: 'PAD LEVEL', short: 'LEV', noIcon: 'a bar', requires: ['desk.pad'], tip: (c, a) => A.padName(c.s.tracks[a.t], a.pad) + ' level (100: as it plays)', get: (c, a) => A.padStrip(c.s.tracks[a.t], a.pad).level,
    gen: (c, r) => { const x = padGen(c, r); return x ? Object.assign(x, { value: rnd(r, 128) }) : null; }, run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.level = clamp(Math.round(+a.value || 0), 0, 127); }) },
  { id: 'pad.pan', place: 'tracks.$t.kit.$pad.strip.pan', args: { pad: 'int', t: 'int', value: 'int' }, writes: ['tracks.*.kit.*.strip'], label: 'PAD PAN', short: 'PAN', noIcon: 'a bar', requires: ['desk.pad'], tip: (c, a) => A.padName(c.s.tracks[a.t], a.pad) + ' pan', get: (c, a) => A.padStrip(c.s.tracks[a.t], a.pad).pan,
    gen: (c, r) => { const x = padGen(c, r); return x ? Object.assign(x, { value: rnd(r, 201) - 100 }) : null; }, run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.pan = clamp(Math.round(+a.value || 0), -100, 100); }) },
  { id: 'pad.send', place: 'tracks.$t.kit.$pad.strip.sends.$k', args: { k: 'int', pad: 'int', t: 'int', value: 'int' }, writes: ['tracks.*.kit.*.strip'], label: 'PAD SEND', noIcon: 'a bar', when: (c, a) => okPad(c, a) && !!busAt(c.s, a.k), whyNot: (c, a) => okPad(c, a) ? 'No such bus' : 'No such pad', tip: (c, a) => A.padName(c.s.tracks[a.t], a.pad) + ' to ' + A.busName(c.s, a.k), get: (c, a) => A.padStrip(c.s.tracks[a.t], a.pad).sends[a.k] || 0,
    gen: (c, r) => { const x = padGen(c, r); return x ? buses(c.s).length ? Object.assign(x, { k: rnd(r, buses(c.s).length), value: rnd(r, 101) }) : null : null; }, needs: c => isDrum(c.tr) ? busNeeds(c) : null, run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.sends = (st.sends || []).slice(); while (st.sends.length < a.k) st.sends.push(0); st.sends[a.k] = clamp(Math.round(+a.value || 0), 0, 100); }) },
  { id: 'pad.sendPre', args: { k: 'int', pad: 'int', t: 'int' }, writes: ['tracks.*.kit.*.strip'], label: 'PAD PRE-FADER SEND', ...sendSwitch((c, a) => okPad(c, a) && sendsPre(A.padStrip(c.s.tracks[a.t], a.pad), a.k)), when: (c, a) => okPad(c, a) && !!busAt(c.s, a.k), whyNot: (c, a) => okPad(c, a) ? 'No such bus' : 'No such pad',
    tip: (c, a) => sendOf(c.s, a.k) + ' of ' + A.padName(c.s.tracks[a.t], a.pad) + sendTip(sendsPre(A.padStrip(c.s.tracks[a.t], a.pad), a.k)),
    gen: (c, r) => { const x = padGen(c, r); return x && buses(c.s).length ? Object.assign(x, { k: rnd(r, buses(c.s).length) }) : null; }, needs: c => isDrum(c.tr) ? busNeeds(c) : null, run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.sendPre = flipPre(st.sendPre)(a.k); }) },
  { id: 'pad.eqOn', place: 'tracks.$t.kit.$pad.strip.eq.on', toggles: true, args: { pad: 'int', t: 'int' }, writes: ['tracks.*.kit.*.strip'], label: 'PAD EQ ON', short: 'EQ', icon: 'power', on: (c, a) => okPad(c, a) && (A.padStrip(c.s.tracks[a.t], a.pad).eq || EQ_DEF()).on !== 0, requires: ['desk.pad'], tip: 'The pad\'s EQ on or off', gen: padGen,
    run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.eq = Object.assign({}, EQ_DEF(), st.eq || {}, { on: (st.eq || EQ_DEF()).on === 0 ? 1 : 0 }); }) },
  { id: 'pad.eq', whyNot: (c, a) => okPad(c, a) ? 'The bands are ' + EQ_BANDS.map(b => b[0]).join(', ') : 'Choose a pad of a drum track', place: 'tracks.$t.kit.$pad.strip.eq.$band', args: { band: 'str', pad: 'int', t: 'int', value: 'int' }, writes: ['tracks.*.kit.*.strip'], label: 'PAD EQ', noIcon: 'a bar', when: (c, a) => okPad(c, a) && EQ_BANDS.some(b => b[0] === a.band), tip: (c, a) => A.padName(c.s.tracks[a.t], a.pad) + ' ' + ((EQ_BANDS.find(b => b[0] === a.band) || [])[2] || 'EQ'),
    get: (c, a) => Object.assign(/** @type {Record<string, number>} */ ({ cut: 0 }), EQ_DEF(), A.padStrip(c.s.tracks[a.t], a.pad).eq || {})[a.band], gen: (c, r) => { const x = padGen(c, r); return x ? Object.assign(x, { band: EQ_BANDS[rnd(r, 5)][0], value: rnd(r, 128) }) : null; },
    run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.eq = eqSet(st.eq, a.band, a.value); }) },
  { id: 'pad.select', args: { pad: 'int', t: 'int' }, label: 'EDIT THE PAD', icon: 'hand', requires: ['desk.pad'], on: (c, a) => !!U.mix.sel && U.mix.sel.t === a.t && U.mix.sel.pad === a.pad, tip: (c, a) => 'Edit the inserts of ' + A.padName(c.s.tracks[a.t], a.pad), gen: padGen,
    run: (c, a) => { A.selectTrack(a.t); A.selectPad(a.pad,true); } },
  { id: 'pad.reset', whyNot: (c, a) => okPad(c, a) ? 'This pad is as it was made' : 'Choose a pad of a drum track', args: { pad: 'int', t: 'int' }, writes: ['tracks.*.kit.*.strip'], label: 'RESET THE PAD STRIP', icon: 'init', when: (c, a) => okPad(c, a) && !!((c.s.tracks[a.t].kit || [])[a.pad] || {}).strip, tip: (c, a) => (a.pad == null ? "Put the pad's strip back" : 'Put ' + A.padName(c.s.tracks[a.t], a.pad) + "'s strip back") + " as it came (it plays into the kit as ever)",
    gen: (c, r) => { const x = padGen(c, r); return x && (c.s.tracks[x.t].kit || [])[x.pad].strip ? x : null; }, run: (c, a) => [O.set(['tracks', a.t, 'kit', a.pad, 'strip'], undefined)] },
  { id: 'insert.listen', outside: 'it is heard', writes: [], args: { slot: 'int', t: 'int?', pad: 'int?', g: 'int?', on: 'bool?', band: 'int?' }, label: 'HEAR THE DIFFERENCE', short: 'LISTEN', icon: 'speaker', words: ['solo a band', 'delta', 'what it does'],
    when: (c, a) => !listenNo(c, a), whyNot: listenNo, tip: (_c, a) => a.on === false ? 'Hear the sound as it is again' : a.band != null ? 'Hear one band of this effect alone' : 'Hear only what this effect changes. The song is not changed',
    gen: (c, r) => { const x = insArgsGen(c, r); return x && Object.assign(x, { on: r() < 0.5 }); }, examples: [{ say: 'what the first effect of the first track does', args: { t: 0, slot: 0 } }, { say: 'and the sound as it is again', args: { t: 0, slot: 0, on: false } }],
    run: async (_c, a) => {
      const how = a.on === false ? 0 : 1 + (a.band == null ? 0 : 1 + a.band), { slot, t = U.track, g, pad } = a;
      if (await M.call('insertListen', ...(g === -1 ? [0, slot, 3, how] : g != null ? [g, slot, 1, how] : pad != null ? [t, pad, 2, how, slot] : [t, slot, 0, how])) === true) return true;
      if (how) Host.say(window.S88L10n.t('fxface-listen-unavailable'));
      return false;
    } },
  // ---- the KEY of a COMPRESSOR or NOISE GATE (section 35), and a VOCODER's (section 37: the track it speaks with)
  { id: 'insert.key', args: { slot: 'int?', t: 'int?', value: 'int', pad: 'int?', g: 'int?' }, label:(c,a)=>A.keyLabel(c.s,insAt(c,a)), icon:'mixSidechain', when: (c, a) => A.insOwner(c, a) && A.hasKey(insAt(c, a)),
    words: ['sidechain', 'hears', 'duck', 'trigger', 'key'],
    whyNot: (c, a) => !A.insOwner(c, a) ? 'Choose a track, bus, master (-1), or drum pad' : !insAt(c, a) ? 'No insert in that slot' : window.S88L10n.t('insert-no-key'),
    tip: (c, a) => { const x = insAt(c, a) || {}; if (idleB(c.s,x)) return 'This effect ignores Input B. '+(x.key>=0 ? A.keyText(c.s,x)+' stays connected for other effects.' : 'You can choose a source for another effect.');
      return x.type === 'USER' ? ((q) => q + ': ' + (x.key >= 0 ? A.keyText(c.s, x) : 'choose a track to feed it'))(inputWord(c.s, x) || 'Second input') // (49.4: BSIDE)
      : !A.keyed(x) ? (x.key >= 0 ? 'Speaks with the voice of ' + A.keyText(c.s, x) : 'No key yet: pick the track that speaks through it')
      : (x.type || 'It') + ' listens to ' + (x.key >= 0 ? A.keyText(c.s, x) + ', ducking or opening with it' : 'its own track'); },
    opts: (c, a) => A.keyChoices(c.s, a).map(q => q.label), get: (c, a) => A.keyIndex(c.s, a, insAt(c, a)), gen: (c, r) => { const x = insArgsGen(c, r); return x ? Object.assign(x, { value: rnd(r, A.keyChoices(c.s, x).length) }) : null; },
    run: (c, a) => { const ch = A.keyChoices(c.s, a)[clamp(a.value | 0, 0, A.keyChoices(c.s, a).length - 1)];
      return A.insOps(c.s, a, l => { l[a.slot] = Object.assign({}, l[a.slot], { key: ch.key, keyPad: ch.keyPad }); return l; }); } },
  { id: 'insert.keyHp', place: ['tracks.$t.inserts.$slot.keyHp', 'buses.$g.inserts.$slot.keyHp', 'tracks.$t.kit.$pad.strip.inserts.$slot.keyHp'], args: { slot: 'int?', t: 'int?', value: 'int', pad: 'int?', g: 'int?' }, label: () => window.S88L10n.t('insert-key-hp'), short: () => window.S88L10n.t('insert-key-hp-short'), noIcon: 'a bar', when: (c, a) => A.insOwner(c, a) && A.keyed(insAt(c, a)),
    words: ['sidechain', 'highpass', 'low cut', 'hears'],
    whyNot: (c, a) => !A.insOwner(c, a) ? 'Choose a track, bus, master (-1), or drum pad' : !insAt(c, a) ? 'No insert in that slot' : window.S88L10n.t('insert-key-hp-none'),
    tip: () => window.S88L10n.t('insert-key-hp-tip'), get: (c, a) => (insAt(c, a) || {}).keyHp || 0,
    gen: (c, r) => { const x = insArgsGen(c, r); return x ? Object.assign(x, { value: rnd(r, 128) }) : null; },
    run: (c, a) => A.insOps(c.s, a, l => { l[a.slot] = Object.assign({}, l[a.slot], { keyHp: clamp(Math.round(+a.value || 0), 0, 127) }); return l; }) },
  // ---- an EQ whole: its curve drawn by hand, or flat again
  { id: 'eq.set', place: ['tracks.$t.eq', 'tracks.$t.kit.$pad.strip.eq', 'buses.$g.eq', 'mix.eq'], placeArg: 'eq', args: { eq: 'obj', t: 'int?', pad: 'int?', g: 'int?' }, writes: ['tracks', 'buses', 'mix'], label: 'THE WHOLE EQ', short: 'EQ', icon: 'eqBands', when: eqWhere, whyNot: 'A track (t), its pad (pad) or a bus (g); none for the master', tip: (c, a) => 'Set every band of the EQ of ' + eqName(c, a),
    gen: (c, r) => ({ eq: { mid: rnd(r, 128), midF: rnd(r, 128) }, ...(r() < 0.7 ? { t: rnd(r, c.s.tracks.length) } : {}) }), run: (c, a) => eqOps(c, a, Object.assign(EQ_DEF(), { cut: 0 }, a.eq)) },
  { id: 'eq.flat', args: { t: 'int?', pad: 'int?', g: 'int?' }, writes: ['tracks', 'buses', 'mix'], label: 'FLAT EQ', short: 'FLAT', icon: 'init', when: eqWhere, whyNot: 'A track (t), its pad (pad) or a bus (g); none for the master', tip: (c, a) => 'Every band of the EQ of ' + eqName(c, a) + ' flat again, and the EQ on',
    gen: (c, r) => (r() < 0.7 ? { t: rnd(r, c.s.tracks.length) } : {}), run: (c, a) => eqOps(c, a, Object.assign(EQ_DEF(), { cut: 0 })) },
  // ---- the master
  { id: 'mix.reset', args: {}, writes: ['mix', 'master'], label: 'RESET THE MAIN', short: 'RESET', icon: 'init', tip: 'Every setting of the main bus as it came: its EQ flat, its level 85', gen: () => ({}), run: () => [O.set(['mix'], M.MIX_DEFAULTS()), O.set(['master'], 85)] },
  { id: 'mix.summing', place: 'mix.consoleOn', toggles: true, args: {}, label: 'CONSOLE SUMMING', short: 'CONSOLE', icon: 'mixGainMatch', on: c => (c.s.mix || {}).consoleOn !== 0, tip: 'Add the tracks together as an old desk does, with a little colour', gen: () => ({}), run: c => A.mixOps(c.s, { consoleOn: (c.s.mix || {}).consoleOn === 0 ? 1 : 0 }) },
  { id: 'mix.summingDrive', args: {}, label: 'CONSOLE DRIVE', short: 'DRIVE', noIcon: 'a slider', tip: 'How hard the tracks drive the desk they are added together in', value: { path: () => ['mix', 'consoleDrive'], fmt: C.fmt.pct, prep: c => c.s.mix ? [] : [O.set(['mix'], M.MIX_DEFAULTS())] }, gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'mix.eqOn', place: 'mix.eq.on', toggles: true, args: {}, label: 'MAIN EQ ON', short: 'EQ', icon: 'power', on: c => ((c.s.mix || {}).eq || {}).on !== 0, tip: 'The main EQ on or off', gen: () => ({}),
    run: c => { const e = (c.s.mix || {}).eq || {}; return A.mixOps(c.s, { eq: Object.assign({}, EQ_DEF(), e, { on: e.on !== 0 ? 0 : 1 }) }); } },
  { id: 'mix.eq', whyNot: () => 'The bands are ' + ALL_BANDS.map(b => b[0]).join(', '), place: 'mix.eq.$band', args: { band: 'str', value: 'num' }, label: 'MAIN EQ', noIcon: 'a bar', when: (c, a) => ALL_BANDS.some(b => b[0] === a.band), tip: (c, a) => 'Main ' + ((ALL_BANDS.find(b => b[0] === a.band) || [])[2] || 'EQ') + (['low', 'mid', 'midF', 'high'].includes(a.band) ? ' (host parameter)' : ''),
    get: (c, a) => Object.assign(/** @type {Record<string, number>} */ (M.EQ_MORE()), EQ_DEF(), (c.s.mix || {}).eq || {})[a.band], gen: (c, r) => ({ band: ALL_BANDS[rnd(r, ALL_BANDS.length)][0], value: rnd(r, 128) }),
    run: (c, a) => { const e = eqSet((c.s.mix || {}).eq, a.band, a.value); return O.equal(e, (c.s.mix || {}).eq) ? [] : A.mixOps(c.s, { eq: e }); } },
  { id: 'mix.mono', outside: 'it sets the sound output of this machine', args: {}, label: 'MONO', short: 'MONO', icon: 'mixMono', on: () => !!M.monoMonitor, tip: () => M.monoMonitor ? 'Back to stereo' : 'Listen in mono (the song is not changed)', gen: () => ({}),
    run: () => { M.monoMonitor = !M.monoMonitor; Host.say(M.monoMonitor ? 'Listening in mono' : 'Stereo'); } },
  // PDC (section 69): the delay compensation, the engine's (not the song's)
  { id: 'mix.pdc', outside: 'it sets the sound output of this machine', args: {}, label: 'DELAY COMPENSATION', short: 'PDC', icon: 'mixAlign', on: () => M.pdc !== false, tip: () => M.pdc !== false ? 'Delay compensation is on. Faster tracks wait for slower inserts.' : 'Delay compensation is off. Each insert adds its own delay.', gen: () => ({}),
    run: () => { M.pdc = M.pdc === false; Host.say(M.pdc ? 'Delay compensation on' : 'Delay compensation off'); } },
  { id: 'mix.ab', whyNot: 'There are two mixes, A and B', args: { v: 'int' }, label: (c, a) => 'MIX ' + 'AB'[a.v | 0], short: (c, a) => 'AB'[a.v | 0], noIcon: 'its letter', when: (c, a) => a.v === 0 || a.v === 1, on: (c, a) => !!U.mix.ab && U.mix.ab.cur === a.v,
    tip: (c, a) => !U.mix.ab ? 'Keep this mix as A and try another as B' : U.mix.ab.cur === a.v ? 'You are hearing mix ' + 'AB'[a.v] : 'Hear mix ' + 'AB'[a.v] + ' (this one is kept as ' + 'AB'[U.mix.ab.cur] + ')',
    gen: (c, r) => ({ v: rnd(r, 2) }),
    run: (c, a) => {
      const ab = U.mix.ab;
      if (ab?.cur === a.v) return [];
      const next = { cur: a.v, other: mixOf(c.s) };
      if (!ab) {
        U.mix.ab = next;
        Host.say('Both mixes start here. Editing ' + 'AB'[a.v] + '.');
        return [];
      }
      const ops = mixOps(c.s, ab.other);
      if (ops.length) switches.set(ops[0], next);
      else Object.assign(ab, next);
      Host.say('Mix ' + 'AB'[a.v]);
      return ops;
    } },
  { id: 'mix.abBegin', args: {}, label: 'KEEP THIS MIX AS A', icon: 'check', when: () => !U.mix.ab, whyNot: 'Two mixes are being compared already', tip: 'The mix as it is now is A: what you turn from here on can be put beside it', gen: () => ({}), run: () => { A.mixBegins(); return 'The mix is kept as A'; } },
  { id: 'mix.abForget', args: {}, label: 'COMPARE FROM HERE', icon: 'check', when: () => !!U.mix.ab, whyNot: 'No other mix is kept', tip: 'Keep the mix you hear, forget the other', gen: () => ({}), run: () => { U.mix.ab = null; Host.say('This mix is the one to compare with now'); } },
]);
// (a value command's binding for a get/run command, as the bars take it)
/** @type {S88AppApi['bindRun']} */
const bindRun = (id, args, extra) => Object.assign({ cmd: id, args, tip: C.tipOf(id, args), get: () => { const c = /** @type {GettableCommand} */ (C.get(id)); return c.get(C.ctx(), args); }, set: (/** @type {unknown} */ v) => C.exec(id, Object.assign({}, args, { value: v })),
  dest: A.destFor ? A.destFor(id, args) : null }, extra);
A.bindRun = bindRun;

})();

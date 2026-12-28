// STELLATE 88 core: the MXA-88 desk (docs/STELLATE88.md 35) (spec 48). The desk's model and commands: KEYs, sends before the fader, the polarity, the GROUP buses, a DRUMS track's pad strips, the master EQ, MONO, the A/B.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, D = window.S88D, L = window.S88L, A = window.S88App, C = window.S88C, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, U = window.S88State.U;
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
/** @type {<T>(o: T) => T} */
const clone = o => JSON.parse(JSON.stringify(o));
const GROUP_COL = ['t2', 't7'];
A.GROUP_COL = GROUP_COL;
// ======================================================================= the model
const groups = (/** @type {Song | null | undefined} */ s) => (s && s.groups) || [];
A.groups = () => groups(M.song);
/** @type {() => FullEq} */
const EQ_DEF = () => (M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 });
/** @param {Track | null | undefined} tr @returns {tr is Track} */
const isDrum = tr => !!tr && tr.mode === 3 && Array.isArray(tr.kit) && tr.kit.length > 0;
// a pad's strip, every value filled in (as it came: pass-through)
A.padStrip = (tr, p) => Object.assign(M.PAD_STRIP_DEFAULTS(), ((tr && tr.kit && tr.kit[p]) || {}).strip || {});
const padOps = (/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ p, /** @type {(st: FullPadStrip) => void} */ fn) => { const st = clone(A.padStrip(s.tracks[t], p)); fn(st); return O.equal(st, ((s.tracks[t].kit || [])[p] || {}).strip) ? [] : [O.set(['tracks', t, 'kit', p, 'strip'], st)]; };
const groupOf = (/** @type {Song} */ s, /** @type {number} */ g) => groups(s)[g];
const groupOps = (/** @type {Song} */ s, /** @type {number} */ g, /** @type {(x: Group) => void} */ fn) => { const x = clone(groupOf(s, g)); fn(x); return [O.set(['groups', g], x)]; };
const okPad = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => isDrum(c.s.tracks[a.t]) && a.pad >= 0 && a.pad < M.padsOf(c.s.tracks[a.t]) && !!(c.s.tracks[a.t].kit || [])[a.pad];
const okGroup = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.g >= 0 && !!groupOf(c.s, a.g);
C.need('desk.pad', okPad, S88L10n.t('ui-desk-a-pad-of-a-drums-track-reason'));
C.need('desk.group', okGroup, S88L10n.t('ui-desk-a-group-bus-that-exists-g-reason'));
const padGen = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const ts = c.s.tracks.map((t, i) => i).filter(i => isDrum(c.s.tracks[i])); if (!ts.length) return null; const t = ts[rnd(r, ts.length)]; return { t, pad: rnd(r, M.padsOf(c.s.tracks[t])) }; };
const groupGen = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => groups(c.s).length ? { g: rnd(r, groups(c.s).length) } : null;
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const groupNeeds = c => groups(c.s).length ? null : ['group.add', {}];
// what an insert command addresses: a track's slots ({t, slot}), a GROUP's ({g, slot}; g -1: the master's), a pad's ({t, pad, slot})
// or a Loss Studio loop's ({loss, slot}: run over each copy of it)
const lossOk = (/** @type {CommandArgs} */ a) => Number.isInteger(a.loss) && a.loss >= 0 && a.loss < 4;
A.insList = (s, a) => a.loss != null ? (lossOk(a) && s.loss?.[a.loss]?.inserts) || [] : a.g === -1 ? s.mix?.inserts || [] : a.g != null ? ((groupOf(s, a.g) || {}).inserts || []) : a.pad != null ? A.padStrip(s.tracks[/** @type {number} */ (a.t)], /** @type {number} */ (a.pad)).inserts : A.inserts(s.tracks[/** @type {number} */ (a.t)] || /** @type {Track} */ ({}));
A.insOwner = (c, a) => a.loss != null ? lossOk(a) : a.g != null ? a.g === -1 || okGroup(c, a) : a.pad != null ? okPad(c, a) : !!c.s.tracks[/** @type {number} */ (a.t)];
A.insOps = (s, a, fn) => {
  if (a.loss != null) {
    const list = Array.from({ length: 4 }, (_, i) => s.loss?.[i] || {}), k = /** @type {number} */ (a.loss);
    const next = fn((list[k].inserts || []).map((/** @type {Insert} */ q) => Object.assign({}, q)));
    list[k] = { ...list[k], inserts: next };
    if (!next.length) delete list[k].inserts;
    return [O.set(['loss'], list)];
  }
  if (a.g === -1) return [O.set(['mix'], { ...(s.mix || {}), inserts: fn((s.mix?.inserts || []).map((/** @type {Insert} */ q) => Object.assign({}, q))) })];
  if (a.g != null) return groupOps(s, a.g, x => { x.inserts = fn((x.inserts || []).map((/** @type {Insert} */ q) => Object.assign({}, q))); });
  const t = /** @type {number} */ (a.t); // (a pad's or a track's)
  if (a.pad != null) return padOps(s, t, a.pad, st => { st.inserts = fn(A.insList(s, a).map(q => Object.assign({}, q))); });
  return A.insertOps(t, fn, s);
};
/** a group's name as it was made (none given): SUB n, or an older song's GROUP n @param {string} name @param {number} g */
A.plainBus = (name, g) => name === 'SUB ' + (g + 1) || name === 'GROUP ' + (g + 1);
// the strip MIX's insert panel edits: the track selected, or a GROUP or a pad picked on its strip
A.deskSel = () => { const x = U.mix.sel, s = M.song; if (x && x.g != null && groupOf(s, x.g)) return { g: x.g }; if (x && x.pad != null && x.t === U.track && isDrum(s.tracks[x.t])) return { t: x.t, pad: x.pad }; return { t: U.track }; };
// ---- the KEY (section 35): what a COMPRESSOR or NOISE GATE listens to: itself, another track, a kit's pad
// (a VOCODER's key, section 37, is the same field: the track whose voice it speaks with; NONE, no pads; and a USER
// insert's, 49.4: its program's second input)
/** whether an SPL program can listen to one drum of a kit (Engine::keyTap). An older engine hears the whole kit */
A.programHearsPads = true;
A.keyChoices = (s, a) => {
  const it = A.insList(s, a)[/** @type {number} */ (a.slot)], dyn = !it || A.keyed(it);
  const out = /** @type {KeyChoice[]} */ ([{ key: -1, keyPad: -1, itself: dyn, label: dyn ? S88L10n.t('ui-desk-itself-label') : S88L10n.t('ui-desk-none-label') }]);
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
A.keyLabel=(s,it)=>inputWord(s,it).toUpperCase() || (it?.type==='USER'?S88L10n.t('ui-desk-input-b-reason'):it?.type==='VOCODER'?'VOICE':'SIDECHAIN');
// A saved route survives effect changes. Trace it only while in use.
const idleB=(/** @type {Song} */ s, /** @type {Insert} */ it)=>
  it.type==='USER' && !window.S88Micro.readsSide(s.micro?.[it.prog ?? -1]);
A.keyCaption=(s,it)=>idleB(s,it)?'B UNUSED':A.keyLabel(s,it);
A.activeKey=(s,it)=>!!it && it.on!==0 && it.key>=0 && A.hasKey(it) && !idleB(s,it);
A.keyOptions=(s,a)=>A.keyChoices(s,a).map(({key,keyPad,label,itself})=>{
  if (key<0) return {label,icon:itself?'mixThrough':'del'};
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
  groups(c.s).forEach((g, i) => (g.inserts || []).forEach((/** @type {Insert} */ x, /** @type {number} */ k) => { if (A.keyed(x)) pool.push({ g: i, slot: k }); }));
  return pool.length ? pool[rnd(r, pool.length)] : null;
};
// Inserts live on tracks, drum pads and groups. A deleted design and a
// moved sidechain source must update the same set of owners in one edit.
A.remapInserts = (s, change) => {
  /** @type {Op[]} */
  const ops = [];
  const chain = (/** @type {Path} */ path, /** @type {Insert[]} */ list) => {
    const next = list.map(change);
    if (next.some((x, i) => x !== list[i])) ops.push(O.set(path, next));
  };
  const single = (/** @type {Path} */ path, /** @type {Insert | undefined} */ x) => {
    if (!x) return;
    const next = change(x);
    if (next !== x) ops.push(O.set(path, next));
  };
  s.tracks.forEach((tr, t) => {
    chain(['tracks', t, 'inserts'], A.inserts(tr));
    single(['tracks', t, 'insert'], tr.insert);
    (tr.kit || []).forEach((pd, p) => chain(['tracks', t, 'kit', p, 'strip', 'inserts'], pd?.strip?.inserts || []));
  });
  groups(s).forEach((g, i) => chain(['groups', i, 'inserts'], g.inserts || []));
  chain(['mix', 'inserts'], s.mix?.inserts || []);
  (s.loss || []).forEach((r, k) => { if (r?.inserts) chain(['loss', k, 'inserts'], r.inserts); });
  return ops;
};
/** a POST OFFICE's NEXT DOOR is a track: it goes where the track goes, and is OFF when the track is gone (docs/POST-OFFICE.md)
 * @param {any} x @param {(t: number) => number} map @returns {any} */
const nextDoor = (x, map) => {
  const to = x.type === 'POST OFFICE' && x.p ? (x.p[6] || 0) - 1 : -1, k = to < 0 ? to : map(to);
  return k === to ? x : { ...x, p: x.p.map((/** @type {number} */ v, /** @type {number} */ i) => (i === 6 ? k + 1 : v)) };
};
A.remapKeys = (s, map) => A.remapInserts(s, y => {
  const x = nextDoor(y, map);
  if (!(x.key >= 0)) return x;
  const k = map(x.key);
  return k === x.key ? x : { ...x, key: k, ...(k < 0 ? { keyPad: -1 } : {}) };
});
// ---- A/B (section 35): two mixes, swapped with one undo step. What a mix is: every strip (level, pan, sends and
// their PRE, the output, the polarity, mute and solo, EQ, inserts; each pad's strip), the GROUPs, the effects, the
// master section, the master level. The notes, the sounds and the arrangement are not in it.
/** where a rack's AUX OUTs go, all four (docs/RACKS.md) @type {(tr: Track | undefined) => number[]} */
const auxOf = tr => [0, 1, 2, 3].map(k => ((tr && tr.auxOut) || [])[k] || 0);
/** @type {(tr: Track) => DeskMixTrack} */
const mixTrack = tr => ({ level: tr.level, pan: tr.pan, sends: clone(tr.sends || [0, 0, 0]), sendPre: clone(tr.sendPre || [0, 0, 0]), out: tr.out || 0, auxOut: auxOf(tr), phase: tr.phase || 0, mute: tr.mute || 0, solo: tr.solo || 0,
    eq: tr.eq ? clone(tr.eq) : null, inserts: clone(A.inserts(tr)), strips: (tr.kit || []).map(p => p && p.strip ? clone(p.strip) : null) });
/** @type {(s: Song) => DeskMix} */
const mixOf = s => ({
  tracks: s.tracks.map(mixTrack),
  fxOrder: M.fxOrderOf(s), fxPin: s.fxPin || 0,
  groups: clone(groups(s)), fx: clone(s.fx), mix: clone(s.mix || {}), master: s.master });
const mixOps = (/** @type {Song} */ s, /** @type {DeskMix} */ m) => {
  /** @type {Op[]} */
  const ops = [];
  const set = (/** @type {Path} */ path, /** @type {unknown} */ v, /** @type {unknown} */ now) => { if (!O.equal(v, now)) ops.push(O.set(path, v)); };
  m.tracks.forEach((q, t) => {
    const tr = s.tracks[t]; if (!tr) return;
    for (const k of /** @type {('level' | 'pan' | 'sends' | 'sendPre' | 'out' | 'phase' | 'mute' | 'solo')[]} */ (['level', 'pan', 'sends', 'sendPre', 'out', 'phase', 'mute', 'solo'])) set(['tracks', t, k], q[k], tr[k] == null ? (k === 'sendPre' ? [0, 0, 0] : k === 'out' || k === 'phase' || k === 'mute' || k === 'solo' ? 0 : tr[k]) : tr[k]);
    set(['tracks', t, 'auxOut'], q.auxOut || auxOf(tr), auxOf(tr));
    if (q.eq || tr.eq) set(['tracks', t, 'eq'], q.eq || EQ_DEF(), tr.eq || null);
    if (!O.equal(q.inserts, A.inserts(tr))) ops.push(...A.insertOps(t, () => clone(q.inserts)));
    q.strips.forEach((st, p) => { const pd = (tr.kit || [])[p]; if (pd && !O.equal(st, pd.strip || null)) ops.push(O.set(['tracks', t, 'kit', p, 'strip'], st || M.PAD_STRIP_DEFAULTS())); });
  });
  set(['groups'], m.groups, groups(s));
  set(['fx'], m.fx, s.fx);
  set(['fxOrder'], m.fxOrder, M.fxOrderOf(s));
  set(['fxPin'], m.fxPin, s.fxPin || 0);
  set(['mix'], m.mix, s.mix || {});
  set(['master'], m.master, s.master);
  return ops;
};
// The song holds the audible mix. Keep only the other one off the song,
// and associate each switch with its committed edit, including inside SPL.
/** @typedef {{cur:number, other:DeskMix}} MixComparison */
/** @type {WeakMap<Op, MixComparison>} */
const switches = new WeakMap();
/** @type {WeakMap<Op, {owner:MixComparison, before:MixComparison, after:MixComparison}>} */
const replayMix = new WeakMap();
/** @param {DeskMix} m @param {(x:{type?:string, prog?:number, key?:number, keyPad?:number}) => void} visit */
function visitMixInserts(m, visit) {
  m.tracks.forEach(t => {
    t.inserts.forEach(visit);
    t.strips.forEach(st => { st?.inserts?.forEach(visit); });
  });
  m.groups.forEach(g => g.inserts?.forEach(visit));
  (/** @type {SongMix} */ (m.mix)).inserts?.forEach(visit);
}
/** @param {Op} op */
const changesSlots = op => op.path.length === 1 && (op.path[0] === 'tracks' || op.path[0] === 'micro') && op.op !== 'set';
Doc.listeners.push((why, applied, recorded) => {
  const ab = U.mix.ab;
  if (!ab) return;
  if (why === 'load' || applied.some(op => !op.path.length)) { U.mix.ab = null; return; }
  if (why === 'undo' || why === 'redo') {
    const undo = why === 'undo';
    for (const op of undo ? recorded.slice().reverse() : recorded) {
      const step = replayMix.get(op);
      if (step?.owner === ab) Object.assign(ab, undo ? step.before : step.after);
      else if (changesSlots(op)) {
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
    if (changesSlots(op) && op.op !== 'set') {
      const other = clone(ab.other);
      if (op.path[0] === 'tracks') {
        const order = other.tracks.map((_, i) => i);
        if (op.op === 'move') order.splice(op.to, 0, ...order.splice(op.at, op.n));
        else order.splice(op.at, op.n, ...op.items.map(() => -1));
        visitMixInserts(other, x => {
          Object.assign(x, nextDoor(x, t => order.indexOf(t)));
          if (x.key == null || x.key < 0) return;
          x.key = order.indexOf(x.key);
          if (x.key < 0) x.keyPad = -1;
        });
        other.tracks = order.map((t, i) => {
          if (t >= 0 || op.op !== 'splice') return other.tracks[t];
          const strip = mixTrack(op.items[i - op.at]);
          if (strip.out > other.groups.length) strip.out = 0;
          strip.auxOut = strip.auxOut.map((/** @type {number} */ g) => g > other.groups.length ? 0 : g);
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
    if (recorded[k]) replayMix.set(recorded[k], {owner:ab, before, after:next});
  });
});
// ======================================================================= the commands
const SENDK = (/** @type {number} */ k) => 'ABCDEFGH'[k] || 'A to H'; // (asked with no send: any of them)
const sendsPre = (/** @type {{ sendPre?: number[] } | null | undefined} */ x, /** @type {number} */ k) => !!((x && x.sendPre) || [])[k];
/** @param {(c: CommandCtx, a: CommandArgs) => boolean} on */
const sendSwitch = on => ({
  on,
  icon: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => on(c,a) ? 'mixPre' : 'mixPost',
});
const sendOf = (/** @type {number} */ k) => k >= 0 && k < M.MAX_FX ? S88L10n.t('ui-desk-send-number', { number:String(SENDK(k)) }) : S88L10n.t('ui-desk-send');
const flipPre = (/** @type {number[] | undefined} */ arr) => (/** @type {number} */ k) => { const v = (arr || [0, 0, 0]).slice(); while (v.length < Math.max(3, k + 1)) v.push(0); v[k] = v[k] ? 0 : 1; return v; };
const outName = (/** @type {Song} */ s, /** @type {number} */ v) => v > 0 && groupOf(s, v - 1) ? groupOf(s, v - 1).name : 'MASTER';
/** @type {EqBand[]} */
const EQ_BANDS = [['low', S88L10n.t('ui-desk-lo-short'), S88L10n.t('ui-desk-eq-low-label')], ['mid', S88L10n.t('ui-desk-mid-short'), S88L10n.t('ui-desk-eq-mid-label')], ['midF', S88L10n.t('ui-desk-mf-short'), S88L10n.t('ui-desk-mid-freq-label')], ['high', S88L10n.t('ui-desk-hi-short'), S88L10n.t('ui-desk-eq-high-label')], ['cut', S88L10n.t('ui-desk-lc-short'), S88L10n.t('ui-desk-low-cut-label')]];
A.EQ_BANDS = EQ_BANDS;
/** every band of an EQ, for the master's command: the five above and the rest */
const ALL_BANDS = EQ_BANDS.concat([['lowF', S88L10n.t('ui-desk-lf-short'), S88L10n.t('ui-desk-low-freq-label')], ['midQ', S88L10n.t('ui-desk-mq-short'), S88L10n.t('ui-desk-mid-width-label')], ['highF', S88L10n.t('ui-desk-hf-short'), S88L10n.t('ui-desk-high-freq-label')], ['mid2', S88L10n.t('ui-desk-m2-short'), S88L10n.t('ui-desk-eq-mid-2-label')], ['mid2F', S88L10n.t('ui-desk-m2f-short'), S88L10n.t('ui-desk-mid-2-freq-label')], ['mid2Q', S88L10n.t('ui-desk-m2q-short'), S88L10n.t('ui-desk-mid-2-width-label')], ['top', S88L10n.t('ui-desk-hc-short'), S88L10n.t('ui-desk-high-cut-label')]]);
const eqSet = (/** @type {EqSettings | null | undefined} */ eq, /** @type {string} */ band, /** @type {number | string} */ v) => Object.assign({}, EQ_DEF(), eq || {}, { [band]: clamp(Math.round(+v * 10) / 10, 0, 127) });
// where a strip may go: each group, and after the last a new one (HIG 11: it is made and the strip sent to it, one undo step)
const groupChoices = (/** @type {any[]} */ gs) => gs.map(g => /** @type {string} */ (g.name)).concat(gs.length < (M.MAX_GROUPS || 2) ? [S88L10n.t('ui-desk-a-new-group-label')] : []);
// (a number past the new one makes each group up to it)
/** @type {(c: any, a: any) => Op[]} */
const newGroup = (c, a) => { const gs = groups(c.s).slice(), to = Math.min(a.value, M.MAX_GROUPS); if (!(to > gs.length)) return []; while (gs.length < to) gs.push(M.GROUP_DEFAULTS(gs.length)); return [O.set(['groups'], gs)]; };
/** what moves a group's settings goes with the group, or away with it: the song's automation, and the controllers it follows
 * @param {any} s @param {(g: number) => number} map @returns {Op[]} */
const groupsWent = (s, map) => {
  const was = s.automation || [], now = was.flatMap((/** @type {any} */ l) => { if (l.target?.module !== 'bus') return [l]; const k = l.target.k | 0, n = map(k); return n === k ? [l] : n < 0 ? [] : [{ ...l, target: { ...l.target, k: n } }]; });
  return (O.equal(was, now) ? [] : [O.set(['automation'], now)]).concat(E.followKnobs(['midiKnobs'], s.midiKnobs, 'groups', map));
};
// ---- buses made whole
/** @param {string} name @param {number} level @param {string} type @param {number[]} p @param {number} mix @param {number} send to effect A @returns {Group} */
const busOf = (name, level, type, p, mix, send) => Object.assign(M.GROUP_DEFAULTS(0), { name, level, sends: [send, 0, 0], inserts: [M.insert({ type, p, mix })] });
/** the drum tracks that go to no bus @param {Song} s */
const looseDrums = s => s.tracks.map((tr, t) => tr.mode === 3 && !groupOf(s, (tr.out || 0) - 1) ? t : -1).filter(t => t >= 0);
/** the bus the drums have, by its name (-1: none) @param {Song} s */
const drumBus = s => groups(s).findIndex(g => /drum/i.test(g.name || ''));
/** every operator that plays into a bus of its own: its path and the bus @param {Song} s @returns {[Path, number][]} */
const opOuts = s => s.tracks.flatMap((tr, t) => /** @type {[any, Path][]} */ (tr.mode === 3 ? (tr.kit || []).map((k, i) => [k, ['tracks', t, 'kit', i]]) : [[tr.patch, ['tracks', t, 'patch']]])
  .flatMap(([p, at]) => ((p && p.ops) || []).flatMap((/** @type {any} */ op, /** @type {number} */ k) => op && op.out ? [/** @type {[Path, number]} */ ([at.concat('ops', k, 'out'), op.out])] : [])));
// ---- a whole EQ: a track's (t), a pad's (t, pad), a GROUP's (g); with none of them the master's
const eqWhere = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.g != null ? okGroup(c, a) : a.pad != null ? okPad(c, a) : a.t == null || !!c.s.tracks[a.t];
/** @param {CommandCtx} c @param {CommandArgs} a @param {any} eq @returns {Op[]} */
const eqOps = (c, a, eq) => a.pad != null ? padOps(c.s, a.t, a.pad, st => { st.eq = eq; }) : a.g != null ? [O.set(['groups', a.g, 'eq'], eq)] : a.t != null ? [O.set(['tracks', a.t, 'eq'], eq)] : A.mixOps(c.s, { eq });
const eqName = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.g != null ? (groupOf(c.s, a.g) || {}).name || S88L10n.t('ui-desk-the-group-tip') : a.pad != null ? A.padName(c.s.tracks[a.t], a.pad) : a.t != null ? (c.s.tracks[a.t] || c.tr).name : 'the master';
/** ops that set some of the master's settings: a song with no master settings gets them all @param {Song} s @param {any} some @returns {Op[]} */
A.mixOps = (s, some) => s.mix ? Object.keys(some).map(k => O.set(['mix', k], some[k])) : [O.set(['mix'], Object.assign(M.MIX_DEFAULTS(), some))];
C.defs('mix', [
  // ---- a track's strip
  { id: 'track.out', args: { t: 'int' }, copyKeys: 'ls', icon: 'mixRoute', requires: ['track.at'], tip: (c, a) => S88L10n.t('command-track-out-tip', { name: String((c.s.tracks[a.t] || c.tr).name), value: String(outName(c.s, ((c.s.tracks[a.t] || {}).out || 0) | 0)) }),
    value: { path: (c, a) => ['tracks', a.t, 'out'], choices: c => { const gs = groups((c || C.ctx()).s); return ['MASTER'].concat(groupChoices(gs)); }, prep: newGroup }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, groups(c.s).length + 1) }) },
  { id: 'track.auxOut', args: { k: 'int', t: 'int' }, copyKeys: 'ls', icon: 'mixRoute', when: (c, a) => !!c.s.tracks[a.t] && a.k >= 0 && a.k < 4, whyNot: (c, a) => c.s.tracks[a.t] ? S88L10n.t('command-track-aux-out-why-1') : S88L10n.t('command-track-aux-out-why-2'),
    tip: (c, a) => S88L10n.t('command-track-aux-out-tip', { value: String(((a.k | 0) + 1)), name: String((c.s.tracks[a.t] || c.tr).name), value2: String(auxOf(c.s.tracks[a.t])[a.k] ? outName(c.s, auxOf(c.s.tracks[a.t])[a.k]) : S88L10n.t('ui-desk-its-main-output-tip')) }),
    value: { path: (c, a) => ['tracks', a.t, 'auxOut', a.k], choices: c => ['MAIN'].concat(groupChoices(groups((c || C.ctx()).s))),
      prep: (c, a) => (c.s.tracks[a.t].auxOut ? [] : [O.set(['tracks', a.t, 'auxOut'], [0, 0, 0, 0])]).concat(newGroup(c, a)) }, gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), k: rnd(r, 4), value: rnd(r, groups(c.s).length + 1) }) },
  { id: 'track.phase', place: 'tracks.$t.phase', toggles: true, args: { t: 'int' }, copyKeys: 'ls', icon: 'mixPolarity', on: (c, a) => !!(c.s.tracks[a.t] || {}).phase, requires: ['track.at'], tip: (c, a) => S88L10n.t('command-track-phase-tip', { value: ((c.s.tracks[a.t] || {}).phase) ? 'yes' : 'no', name: String((c.s.tracks[a.t] || c.tr).name) }),
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'phase'], c.s.tracks[a.t].phase ? 0 : 1)] },
  { id: 'track.sendPre', args: { k: 'int', t: 'int' }, copyKeys: 'l', ...sendSwitch((c, a) => sendsPre(c.s.tracks[a.t], a.k)), when: (c, a) => !!c.s.tracks[a.t] && !!(c.s.fx || [])[a.k],
    tip: (c, a) => S88L10n.t('command-track-send-pre-tip', { value: String(sendOf(a.k)), name: String((c.s.tracks[a.t] || c.tr).name), state: sendsPre(c.s.tracks[a.t], a.k) ? 'pre' : 'post' }),
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), k: rnd(r, 3) }), run: (c, a) => [O.set(['tracks', a.t, 'sendPre'], flipPre(c.s.tracks[a.t].sendPre)(a.k))] },
  // ---- the GROUPs
  { id: 'group.add', args: {}, writes: ['groups'], copyKeys: 'lst', icon: 'plus', when: c => groups(c.s).length < (M.MAX_GROUPS || 2), whyNot: () => S88L10n.t('command-group-add-why-1', { MAX_GROUPS: String(M.MAX_GROUPS) }),
    gen: () => ({}),
    run: c => { const n = groups(c.s).length; return [O.set(['groups'], groups(c.s).concat([M.GROUP_DEFAULTS(n)]))]; } },
  { id: 'group.remove', args: { g: 'int' }, writes: ['tracks', 'groups', 'automation', 'midiKnobs'], copyKeys: 'l', icon: 'trash', requires: ['desk.group'], tip: (c, a) => S88L10n.t('command-group-remove-tip', { value: String(((groupOf(c.s, a.g) || {}).name || S88L10n.t('ui-desk-the-group-tip'))) }), gen: groupGen, needs: groupNeeds,
    run: (c, a) => { if (U.mix.sel && U.mix.sel.g != null) U.mix.sel = null;
      const left = (/** @type {number} */ o) => o === a.g + 1 ? 0 : o > a.g + 1 ? o - 1 : o; // (what went to it goes nowhere now, and the groups after it move down)
      return c.s.tracks.flatMap((tr, t) => [...(left(tr.out || 0) !== (tr.out || 0) ? [O.set(['tracks', t, 'out'], left(tr.out || 0))] : []), ...(left(tr.vca || 0) !== (tr.vca || 0) ? [O.set(['tracks', t, 'vca'], left(tr.vca || 0))] : []), ...(auxOf(tr).some(o => left(o) !== o) ? [O.set(['tracks', t, 'auxOut'], auxOf(tr).map(left))] : [])])
        .concat(opOuts(c.s).filter(([, o]) => left(o) !== o).map(([path, o]) => O.set(path, left(o))),
          [O.set(['groups'], groups(c.s).filter((_, i) => i !== a.g).map(g => (g.out ? Object.assign({}, g, { out: left(g.out) }) : g)))], groupsWent(c.s, i => (i === a.g ? -1 : i > a.g ? i - 1 : i))); } },
  // a bus into a later one (none goes back: there are no circles), and what its feedback is held to
  { id: 'group.out', place: 'groups.$g.out', args: { g: 'int', value: 'int' }, writes: ['groups.*.out'], copyKeys: 'ls', icon: 'mixRoute', when: (c, a) => okGroup(c, a) && (!a.value || (a.value > a.g + 1 && a.value <= groups(c.s).length)), whyNot: (c, a) => okGroup(c, a) ? S88L10n.t('command-group-out-why-1') : S88L10n.t('command-group-out-why-2'),
    tip: (c, a) => S88L10n.t('command-group-out-tip', { value: String(((groupOf(c.s, a.g) || {}).name || S88L10n.t('ui-desk-the-group-tip-2'))), value2: String(outName(c.s, (groupOf(c.s, a.g) || {}).out || 0)) }), get: (c, a) => (groupOf(c.s, a.g) || {}).out || 0,
    opts: (c, a) => ['MASTER'].concat(groups(c.s).map(g => g.name || 'GROUP')).map((label, value) => ({ value, label, disabled: value > 0 && value <= a.g + 1 })),
    gen: (c, r) => { const x = groupGen(c, r), n = groups(c.s).length; return x ? Object.assign(x, { value: x.g + 1 < n && r() < 0.5 ? x.g + 2 + rnd(r, n - x.g - 1) : 0 }) : null; }, needs: groupNeeds,
    run: (c, a) => (groupOf(c.s, a.g).out || 0) === a.value ? [] : [O.set(['groups', a.g, 'out'], a.value)] },
  { id: 'group.fbLoop', args: { g: 'int' }, copyKeys: 'ls', noIcon: 'a bar', requires: ['desk.group'], tip: (c, a) => S88L10n.t('command-group-fb-loop-tip', { value: String(((groupOf(c.s, a.g) || {}).name || S88L10n.t('ui-desk-the-group-tip'))) }), value: { path: (c, a) => ['groups', a.g, 'fbLoop'], fmt: C.fmt.pct },
    gen: (c, r) => { const x = groupGen(c, r); return x ? Object.assign(x, { value: rnd(r, 101) }) : null; }, needs: groupNeeds },
  // the buses of a studio's desk, and the drums' own
  { id: 'group.studio', args: {}, writes: ['groups', 'tracks.*.out'], copyKeys: 'lst', icon: 'mixRoute', gen: () => ({}),
    run: c => [O.set(['groups'], [busOf('DRUMS', 85, 'COMPRESSOR', [52, 62, 42, 58], 38, 12), busOf('BASS', 85, 'DRIVE', [30, 54, 40, 62], 22, 4), busOf('MUSIC', 85, 'ENSEMBLE', [36, 48, 50, 50], 18, 22)])]
      .concat(c.s.tracks.map((tr, t) => O.set(['tracks', t, 'out'], tr.mode === 3 ? 1 : t === 1 && /BASS|SUB|UPRIGHT|303|ACID/i.test(tr.name || '') ? 2 : 3))) },
  { id: 'group.drums', args: { t: 'int?' }, writes: ['groups', 'tracks.*.out'], copyKeys: 'lst', icon: 'mixRoute',
    when: (c, a) => (a.t == null ? looseDrums(c.s).length > 0 : looseDrums(c.s).includes(a.t)) && (drumBus(c.s) >= 0 || groups(c.s).length < M.MAX_GROUPS), whyNot: (c, a) => looseDrums(c.s).length && drumBus(c.s) < 0 ? S88L10n.t('command-group-drums-why-1', { MAX_GROUPS: String(M.MAX_GROUPS) }) : a.t != null && isDrum(c.s.tracks[a.t]) ? S88L10n.t('command-group-drums-why-2') : S88L10n.t('command-group-drums-why-3'),
    gen: () => ({}), needs: c => looseDrums(c.s).length || c.s.tracks.some(tr => tr.mode === 3) ? null : ['track.add', { mode: 3 }],
    run: (c, a) => { const at = drumBus(c.s), n = groups(c.s).length; // (a bus the drums have already: only the track asked for goes to it)
      return at >= 0 ? (a.t != null ? [a.t] : looseDrums(c.s)).map(t => O.set(['tracks', t, 'out'], at + 1))
        : [O.set(['groups'], groups(c.s).concat([busOf('DRUMS', 88, 'COMPRESSOR', [48, 58, 40, 56], 35, 0)]))].concat(looseDrums(c.s).map(t => O.set(['tracks', t, 'out'], n + 1))); } },
  { id: 'group.rename', place: 'groups.$g.name', args: { g: 'int' }, writes: ['groups.*.name'], copyKeys: 'lt', icon: 'rename', requires: ['desk.group'], gen: (c, r) => { const x = groupGen(c, r); return x ? Object.assign(x, { value: 'BUS ' + rnd(r, 9) }) : null; }, needs: groupNeeds,
    prompt: { title: S88L10n.t('ui-desk-rename-group-title'), text: S88L10n.t('ui-desk-the-group-s-name-text'), value: (c, a) => (groupOf(c.s, a.g) || {}).name || 'GROUP ' + (a.g + 1), max: 16 }, run: (c, a) => [O.set(['groups', a.g, 'name'], String(a.value).toUpperCase().slice(0, 16) || 'GROUP')] },
  { id: 'group.select', args: { g: 'int' }, copyKeys: 'l', icon: 'hand', requires: ['desk.group'], on: (c, a) => !!U.mix.sel && U.mix.sel.g === a.g, tip: (c, a) => S88L10n.t('command-group-select-tip', { value: String(((groupOf(c.s, a.g) || {}).name || S88L10n.t('ui-desk-the-group-tip'))) }), gen: groupGen, needs: groupNeeds,
    run: (c, a) => { U.mix.sel = { g: a.g }; U.mix.slot = 0; } },
  { id: 'group.level', args: { g: 'int' }, copyKeys: 'ls', noIcon: 'a bar', requires: ['desk.group'], tip: (c, a) => S88L10n.t('command-group-level-tip', { value: String(((groupOf(c.s, a.g) || {}).name || 'Group')), value2: String((a.g + 1)) }), value: { path: (c, a) => ['groups', a.g, 'level'] }, gen: (c, r) => { const x = groupGen(c, r); return x ? Object.assign(x, { value: rnd(r, 101) }) : null; }, needs: groupNeeds },
  { id: 'group.pan', args: { g: 'int' }, copyKeys: 'ls', noIcon: 'a bar', requires: ['desk.group'], tip: (c, a) => S88L10n.t('command-group-pan-tip', { value: String(((groupOf(c.s, a.g) || {}).name || 'Group')) }), value: { path: (c, a) => ['groups', a.g, 'pan'], fmt: C.fmt.pan }, gen: (c, r) => { const x = groupGen(c, r); return x ? Object.assign(x, { value: rnd(r, 201) - 100 }) : null; }, needs: groupNeeds },
  { id: 'group.vca', args: { g: 'int' }, copyKeys: 'ls', noIcon: 'a bar', requires: ['desk.group'], tip: (c, a) => S88L10n.t('command-group-vca-tip', { value: String(((groupOf(c.s, a.g) || {}).name || S88L10n.t('ui-desk-the-group-tip'))) }), value: { path: (c, a) => ['groups', a.g, 'vca'], def: 100, fmt: C.fmt.pct }, gen: (c, r) => { const x = groupGen(c, r); return x ? Object.assign(x, { value: rnd(r, 201) }) : null; }, needs: groupNeeds },
  { id: 'track.vca', args: { t: 'int', value: 'int' }, copyKeys: 'lstw', noIcon: 'a choice', when: (c, a) => !!c.s.tracks[a.t] && a.value >= 0 && a.value <= groups(c.s).length,
    gen: (c, r) => ({ t: rnd(r, c.s.tracks.length), value: rnd(r, groups(c.s).length + 1) }), run: (c, a) => [O.set(['tracks', a.t, 'vca'], a.value | 0)] },
  { id: 'group.send', args: { g: 'int', k: 'int' }, copyKeys: 'l', noIcon: 'a bar', when: (c, a) => okGroup(c, a) && !!(c.s.fx || [])[a.k], tip: (c, a) => S88L10n.t('command-group-send-tip', { value: String(((groupOf(c.s, a.g) || {}).name || 'Group')), value2: String(SENDK(a.k)), type: String(((c.s.fx || [])[a.k] || {}).type) }),
    value: { path: (c, a) => ['groups', a.g, 'sends', a.k], prep: (c, a) => (groupOf(c.s, a.g).sends ? [] : [O.set(['groups', a.g, 'sends'], [0, 0, 0])]) }, gen: (c, r) => { const x = groupGen(c, r); return x ? Object.assign(x, { k: rnd(r, 3), value: rnd(r, 101) }) : null; }, needs: groupNeeds },
  { id: 'group.sendPre', args: { g: 'int', k: 'int' }, writes: ['groups.*.sendPre'], copyKeys: 'l', ...sendSwitch((c, a) => sendsPre(groupOf(c.s, a.g), a.k)), when: (c, a) => okGroup(c, a) && !!(c.s.fx || [])[a.k],
    tip: (c, a) => S88L10n.t('command-group-send-pre-tip', { value: String(sendOf(a.k)), value2: String(((groupOf(c.s, a.g) || {}).name || S88L10n.t('ui-desk-the-group-tip'))), state: sendsPre(groupOf(c.s, a.g), a.k) ? 'pre' : 'post' }), gen: (c, r) => { const x = groupGen(c, r); return x ? Object.assign(x, { k: rnd(r, 3) }) : null; }, needs: groupNeeds,
    run: (c, a) => [O.set(['groups', a.g, 'sendPre'], flipPre(groupOf(c.s, a.g).sendPre)(a.k))] },
  { id: 'group.mute', place: 'groups.$g.mute', toggles: true, args: { g: 'int' }, writes: ['groups.*.mute'], copyKeys: 'l', icon: 'mixMute', on: (c, a) => !!(groupOf(c.s, a.g) || {}).mute, requires: ['desk.group'], tip: (c, a) => S88L10n.t('command-group-mute-tip', { action: groupOf(c.s,a.g)?.mute ? 'off' : 'on', name: groupOf(c.s,a.g)?.name || S88L10n.t('ui-desk-the-group-tip') }), gen: groupGen, needs: groupNeeds,
    run: (c, a) => [O.set(['groups', a.g, 'mute'], groupOf(c.s, a.g).mute ? 0 : 1)] },
  { id: 'group.solo', place: 'groups.$g.solo', toggles: true, args: { g: 'int' }, writes: ['groups.*.solo'], copyKeys: 'l', icon: 'mixSolo', on: (c, a) => !!(groupOf(c.s, a.g) || {}).solo, requires: ['desk.group'], tip: (c, a) => S88L10n.t('command-group-solo-tip', { action: groupOf(c.s,a.g)?.solo ? 'off' : 'on', name: groupOf(c.s,a.g)?.name || S88L10n.t('ui-desk-the-group-tip') }), gen: groupGen, needs: groupNeeds,
    run: (c, a) => [O.set(['groups', a.g, 'solo'], groupOf(c.s, a.g).solo ? 0 : 1)] },
  { id: 'group.eqOn', place: 'groups.$g.eq.on', toggles: true, args: { g: 'int' }, writes: ['groups.*.eq'], copyKeys: 'lst', icon: 'power', on: (c, a) => okGroup(c, a) && ((groupOf(c.s, a.g) || {}).eq || {}).on !== 0, requires: ['desk.group'], gen: groupGen, needs: groupNeeds,
    run: (c, a) => [O.set(['groups', a.g, 'eq'], Object.assign({}, EQ_DEF(), groupOf(c.s, a.g).eq || {}, { on: ((groupOf(c.s, a.g).eq || {}).on === 0) ? 1 : 0 }))] },
  { id: 'group.eq', place: 'groups.$g.eq.$band', args: { band: 'str', g: 'int', value: 'int' }, writes: ['groups.*.eq'], copyKeys: 'l', noIcon: 'a bar', when: (c, a) => okGroup(c, a) && EQ_BANDS.some(b => b[0] === a.band), tip: (c, a) => ((groupOf(c.s, a.g) || {}).name || 'Group') + ' ' + ((EQ_BANDS.find(b => b[0] === a.band) || [])[2] || 'EQ'),
    get: (c, a) => Object.assign(/** @type {Record<string, number>} */ ({ cut: 0 }), EQ_DEF(), (groupOf(c.s, a.g) || {}).eq || {})[a.band], gen: (c, r) => { const x = groupGen(c, r); return x ? Object.assign(x, { band: EQ_BANDS[rnd(r, 5)][0], value: rnd(r, 128) }) : null; }, needs: groupNeeds,
    run: (c, a) => { const e = eqSet(groupOf(c.s, a.g).eq, a.band, a.value); return O.equal(e, groupOf(c.s, a.g).eq) ? [] : [O.set(['groups', a.g, 'eq'], e)]; } },
  // ---- a pad's strip (kept in the kit: kit[pad].strip)
  { id: 'pad.level', place: 'tracks.$t.kit.$pad.strip.level', args: { pad: 'int', t: 'int', value: 'int' }, writes: ['tracks.*.kit.*.strip'], copyKeys: 'ls', noIcon: 'a bar', requires: ['desk.pad'], tip: (c, a) => S88L10n.t('command-pad-level-tip', { value: String(A.padName(c.s.tracks[a.t], a.pad)) }), get: (c, a) => A.padStrip(c.s.tracks[a.t], a.pad).level,
    gen: (c, r) => { const x = padGen(c, r); return x ? Object.assign(x, { value: rnd(r, 128) }) : null; }, run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.level = clamp(Math.round(+a.value || 0), 0, 127); }) },
  { id: 'pad.pan', place: 'tracks.$t.kit.$pad.strip.pan', args: { pad: 'int', t: 'int', value: 'int' }, writes: ['tracks.*.kit.*.strip'], copyKeys: 'ls', noIcon: 'a bar', requires: ['desk.pad'], tip: (c, a) => S88L10n.t('command-pad-pan-tip', { value: String(A.padName(c.s.tracks[a.t], a.pad)) }), get: (c, a) => A.padStrip(c.s.tracks[a.t], a.pad).pan,
    gen: (c, r) => { const x = padGen(c, r); return x ? Object.assign(x, { value: rnd(r, 201) - 100 }) : null; }, run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.pan = clamp(Math.round(+a.value || 0), -100, 100); }) },
  { id: 'pad.send', place: 'tracks.$t.kit.$pad.strip.sends.$k', args: { k: 'int', pad: 'int', t: 'int', value: 'int' }, writes: ['tracks.*.kit.*.strip'], copyKeys: 'l', noIcon: 'a bar', when: (c, a) => okPad(c, a) && a.k >= 0 && a.k < 3, tip: (c, a) => S88L10n.t('command-pad-send-tip', { value: String(A.padName(c.s.tracks[a.t], a.pad)), value2: String(SENDK(a.k)), type: String(((c.s.fx || [])[a.k] || {}).type) }), get: (c, a) => A.padStrip(c.s.tracks[a.t], a.pad).sends[a.k] || 0,
    gen: (c, r) => { const x = padGen(c, r); return x ? Object.assign(x, { k: rnd(r, 3), value: rnd(r, 101) }) : null; }, run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.sends = (st.sends || [0, 0, 0]).slice(); st.sends[a.k] = clamp(Math.round(+a.value || 0), 0, 100); }) },
  { id: 'pad.sendPre', args: { k: 'int', pad: 'int', t: 'int' }, writes: ['tracks.*.kit.*.strip'], copyKeys: 'l', ...sendSwitch((c, a) => okPad(c, a) && sendsPre(A.padStrip(c.s.tracks[a.t], a.pad), a.k)), when: (c, a) => okPad(c, a) && a.k >= 0 && a.k < 3,
    tip: (c, a) => S88L10n.t('command-pad-send-pre-tip', { value: String(sendOf(a.k)), value2: String(A.padName(c.s.tracks[a.t], a.pad)), state: sendsPre(A.padStrip(c.s.tracks[a.t], a.pad), a.k) ? 'pre' : 'post' }),
    gen: (c, r) => { const x = padGen(c, r); return x ? Object.assign(x, { k: rnd(r, 3) }) : null; }, run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.sendPre = flipPre(st.sendPre)(a.k); }) },
  { id: 'pad.eqOn', place: 'tracks.$t.kit.$pad.strip.eq.on', toggles: true, args: { pad: 'int', t: 'int' }, writes: ['tracks.*.kit.*.strip'], copyKeys: 'lst', icon: 'power', on: (c, a) => okPad(c, a) && (A.padStrip(c.s.tracks[a.t], a.pad).eq || EQ_DEF()).on !== 0, requires: ['desk.pad'], gen: padGen,
    run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.eq = Object.assign({}, EQ_DEF(), st.eq || {}, { on: (st.eq || EQ_DEF()).on === 0 ? 1 : 0 }); }) },
  { id: 'pad.eq', place: 'tracks.$t.kit.$pad.strip.eq.$band', args: { band: 'str', pad: 'int', t: 'int', value: 'int' }, writes: ['tracks.*.kit.*.strip'], copyKeys: 'l', noIcon: 'a bar', when: (c, a) => okPad(c, a) && EQ_BANDS.some(b => b[0] === a.band), tip: (c, a) => A.padName(c.s.tracks[a.t], a.pad) + ' ' + ((EQ_BANDS.find(b => b[0] === a.band) || [])[2] || 'EQ'),
    get: (c, a) => Object.assign(/** @type {Record<string, number>} */ ({ cut: 0 }), EQ_DEF(), A.padStrip(c.s.tracks[a.t], a.pad).eq || {})[a.band], gen: (c, r) => { const x = padGen(c, r); return x ? Object.assign(x, { band: EQ_BANDS[rnd(r, 5)][0], value: rnd(r, 128) }) : null; },
    run: (c, a) => padOps(c.s, a.t, a.pad, st => { st.eq = eqSet(st.eq, a.band, a.value); }) },
  { id: 'pad.select', args: { pad: 'int', t: 'int' }, copyKeys: 'l', icon: 'hand', requires: ['desk.pad'], on: (c, a) => !!U.mix.sel && U.mix.sel.t === a.t && U.mix.sel.pad === a.pad, tip: (c, a) => S88L10n.t('command-pad-select-tip', { value: String(A.padName(c.s.tracks[a.t], a.pad)) }), gen: padGen,
    run: (c, a) => { A.selectTrack(a.t); A.selectPad(a.pad,true); } },
  { id: 'pad.reset', args: { pad: 'int', t: 'int' }, writes: ['tracks.*.kit.*.strip'], copyKeys: 'l', icon: 'init', when: (c, a) => okPad(c, a) && !!((c.s.tracks[a.t].kit || [])[a.pad] || {}).strip, tip: (c, a) => S88L10n.t('command-pad-reset-tip', { value: String(A.padName(c.s.tracks[a.t], a.pad)) }),
    gen: (c, r) => { const x = padGen(c, r); return x && (c.s.tracks[x.t].kit || [])[x.pad].strip ? x : null; }, run: (c, a) => [O.set(['tracks', a.t, 'kit', a.pad, 'strip'], undefined)] },
  // ---- the KEY of a COMPRESSOR or NOISE GATE (section 35), and a VOCODER's (section 37: the track it speaks with)
  { id: 'insert.key', args: { slot: 'int?', t: 'int?', value: 'int', pad: 'int?', g: 'int?' }, label:(c,a)=>A.keyLabel(c.s,insAt(c,a)), icon:'mixSidechain', when: (c, a) => A.insOwner(c, a) && A.hasKey(insAt(c, a)),
    tip: (c, a) => { const x = insAt(c, a) || {}; if (idleB(c.s,x)) return S88L10n.t('command-insert-key-tip', { value: String(x.key>=0 ? S88L10n.t('ui-desk-value-stays-connected-for-other-effects-tip', { value: String(A.keyText(c.s,x)) }) : S88L10n.t('ui-desk-you-can-choose-a-source-for-tip')) });
      return x.type === 'USER' ? ((q) => q + ': ' + (x.key >= 0 ? A.keyText(c.s, x) : 'choose a track to feed it'))(inputWord(c.s, x) || S88L10n.t('ui-desk-second-input-notice')) // (49.4: BSIDE)
      : !A.keyed(x) ? (x.key >= 0 ? S88L10n.t('command-insert-key-tip-2', { value: String(A.keyText(c.s, x)) }) : S88L10n.t('command-insert-key-tip-3'))
      : S88L10n.t('command-insert-key-tip-4', { value: String((x.type || 'It')), value2: String(x.key >= 0 ? S88L10n.t('ui-desk-value-ducking-or-opening-with-it-tip', { value: String(A.keyText(c.s, x)) }) : S88L10n.t('ui-desk-its-own-track-tip')) }); },
    opts: (c, a) => A.keyChoices(c.s, a).map(q => q.label), get: (c, a) => A.keyIndex(c.s, a, insAt(c, a)), gen: (c, r) => { const x = insArgsGen(c, r); return x ? Object.assign(x, { value: rnd(r, A.keyChoices(c.s, x).length) }) : null; },
    run: (c, a) => { const ch = A.keyChoices(c.s, a)[clamp(a.value | 0, 0, A.keyChoices(c.s, a).length - 1)];
      return A.insOps(c.s, a, l => { l[a.slot] = Object.assign({}, l[a.slot], { key: ch.key, keyPad: ch.keyPad }); return l; }); } },
  { id: 'insert.keyHp', args: { slot: 'int?', t: 'int?', value: 'int', pad: 'int?', g: 'int?' }, copyKeys: 'lst', noIcon: 'a bar', when: (c, a) => A.insOwner(c, a) && A.keyed(insAt(c, a)),
    get: (c, a) => (insAt(c, a) || {}).keyHp || 0,
    gen: (c, r) => { const x = insArgsGen(c, r); return x ? Object.assign(x, { value: rnd(r, 128) }) : null; },
    run: (c, a) => A.insOps(c.s, a, l => { l[a.slot] = Object.assign({}, l[a.slot], { keyHp: clamp(Math.round(+a.value || 0), 0, 127) }); return l; }) },
  // ---- an EQ whole: its curve drawn by hand, or flat again
  { id: 'eq.set', args: { eq: 'obj', t: 'int?', pad: 'int?', g: 'int?' }, writes: ['tracks', 'groups', 'mix'], copyKeys: 'lsw', icon: 'eqBands', when: eqWhere, tip: (c, a) => S88L10n.t('command-eq-set-tip', { value: String(eqName(c, a)) }),
    gen: (c, r) => ({ eq: { mid: rnd(r, 128), midF: rnd(r, 128) }, ...(r() < 0.7 ? { t: rnd(r, c.s.tracks.length) } : {}) }), run: (c, a) => eqOps(c, a, Object.assign(EQ_DEF(), { cut: 0 }, a.eq)) },
  { id: 'eq.flat', args: { t: 'int?', pad: 'int?', g: 'int?' }, writes: ['tracks', 'groups', 'mix'], copyKeys: 'lsw', icon: 'init', when: eqWhere, tip: (c, a) => S88L10n.t('command-eq-flat-tip', { value: String(eqName(c, a)) }),
    gen: (c, r) => (r() < 0.7 ? { t: rnd(r, c.s.tracks.length) } : {}), run: (c, a) => eqOps(c, a, Object.assign(EQ_DEF(), { cut: 0 })) },
  // ---- the master
  { id: 'mix.reset', args: {}, writes: ['mix', 'master'], copyKeys: 'lst', icon: 'init', gen: () => ({}), run: () => [O.set(['mix'], M.MIX_DEFAULTS()), O.set(['master'], 85)] },
  { id: 'mix.summing', place: 'mix.consoleOn', toggles: true, args: {}, copyKeys: 'lst', icon: 'mixGainMatch', on: c => (c.s.mix || {}).consoleOn !== 0, gen: () => ({}), run: c => A.mixOps(c.s, { consoleOn: (c.s.mix || {}).consoleOn === 0 ? 1 : 0 }) },
  { id: 'mix.summingDrive', args: {}, copyKeys: 'lst', noIcon: 'a slider', value: { path: () => ['mix', 'consoleDrive'], fmt: C.fmt.pct, prep: c => c.s.mix ? [] : [O.set(['mix'], M.MIX_DEFAULTS())] }, gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'mix.eqOn', place: 'mix.eq.on', toggles: true, args: {}, copyKeys: 'lst', icon: 'power', on: c => ((c.s.mix || {}).eq || {}).on !== 0, gen: () => ({}),
    run: c => { const e = (c.s.mix || {}).eq || {}; return A.mixOps(c.s, { eq: Object.assign({}, EQ_DEF(), e, { on: e.on !== 0 ? 0 : 1 }) }); } },
  { id: 'mix.eq', place: 'mix.eq.$band', args: { band: 'str', value: 'num' }, copyKeys: 'l', noIcon: 'a bar', when: (c, a) => ALL_BANDS.some(b => b[0] === a.band), tip: (c, a) => S88L10n.t('command-mix-eq-tip', { value: String(((ALL_BANDS.find(b => b[0] === a.band) || [])[2] || 'EQ')), value2: (['low', 'mid', 'midF', 'high'].includes(a.band)) ? 'yes' : 'no' }),
    get: (c, a) => Object.assign(/** @type {Record<string, number>} */ (M.EQ_MORE()), EQ_DEF(), (c.s.mix || {}).eq || {})[a.band], gen: (c, r) => ({ band: ALL_BANDS[rnd(r, ALL_BANDS.length)][0], value: rnd(r, 128) }),
    run: (c, a) => { const e = eqSet((c.s.mix || {}).eq, a.band, a.value); return O.equal(e, (c.s.mix || {}).eq) ? [] : A.mixOps(c.s, { eq: e }); } },
  { id: 'mix.mono', args: {}, copyKeys: 'lL', icon: 'mixMono', on: () => !!M.monoMonitor, tip: () => M.monoMonitor ? S88L10n.t('command-mix-mono-tip') : S88L10n.t('command-mix-mono-tip-2'), gen: () => ({}),
    run: () => { M.monoMonitor = !M.monoMonitor; Host.say(M.monoMonitor ? S88L10n.t('ui-desk-listening-in-mono-notice') : S88L10n.t('ui-desk-stereo-notice')); } },
  // PDC (section 69): the delay compensation, the engine's (not the song's)
  { id: 'mix.pdc', args: {}, copyKeys: 'ls', icon: 'mixAlign', on: () => M.pdc !== false, tip: () => M.pdc !== false ? S88L10n.t('command-mix-pdc-tip') : S88L10n.t('command-mix-pdc-tip-2'), gen: () => ({}),
    run: () => { M.pdc = M.pdc === false; Host.say(M.pdc ? S88L10n.t('ui-desk-delay-compensation-on-notice') : S88L10n.t('ui-desk-delay-compensation-off-notice')); } },
  { id: 'mix.ab', args: { v: 'int' }, label: (c, a) => S88L10n.t('command-mix-ab-label', { value: String('AB'[a.v | 0]) }), short: (c, a) => 'AB'[a.v | 0], noIcon: 'its letter', when: (c, a) => a.v === 0 || a.v === 1, on: (c, a) => !!U.mix.ab && U.mix.ab.cur === a.v,
    tip: (c, a) => !U.mix.ab ? S88L10n.t('command-mix-ab-tip') : U.mix.ab.cur === a.v ? S88L10n.t('command-mix-ab-tip-2', { value: String('AB'[a.v]) }) : S88L10n.t('command-mix-ab-tip-3', { value: String('AB'[a.v]), value2: String('AB'[U.mix.ab.cur]) }),
    gen: (c, r) => ({ v: rnd(r, 2) }),
    run: (c, a) => {
      const ab = U.mix.ab;
      if (ab?.cur === a.v) return [];
      const next = { cur: a.v, other: mixOf(c.s) };
      if (!ab) {
        U.mix.ab = next;
        Host.say(S88L10n.t('ui-desk-both-mixes-start-here-editing-value-notice', { value: String('AB'[a.v]) }));
        return [];
      }
      const ops = mixOps(c.s, ab.other);
      if (ops.length) switches.set(ops[0], next);
      else Object.assign(ab, next);
      Host.say(S88L10n.t('ui-desk-mix-value-notice', { value: String('AB'[a.v]) }));
      return ops;
    } },
  { id: 'mix.abForget', args: {}, copyKeys: 'lt', icon: 'check', when: () => !!U.mix.ab, gen: () => ({}), run: () => { U.mix.ab = null; } },
]);
// (a value command's binding for a get/run command, as the bars take it)
/** @type {S88AppApi['bindRun']} */
const bindRun = (id, args, extra) => Object.assign({ cmd: id, args, tip: C.tipOf(id, args), get: () => { const c = /** @type {GettableCommand} */ (C.get(id)); return c.get(C.ctx(), args); }, set: (/** @type {unknown} */ v) => C.exec(id, Object.assign({}, args, { value: v })),
  dest: A.destFor ? A.destFor(id, args) : null }, extra);
A.bindRun = bindRun;

})();

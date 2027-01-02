// STELLATE 88 system software: the command registry. Every action a person can take is a command:
//   { id, label, short?, icon (or noIcon: the reason), tip (text, or fn(ctx, args)), scope ('global' or a page key, or
//     'ui' for a surface's own gestures), keys?: ['space', 'cmd+z' ...], when?(ctx, args) -> bool, on?(ctx, args),
//     run(ctx, args) -> Op[] (the kernel applies them, one undo step) or a Promise or nothing (an effect),
//     value?: { path(ctx, args), min, max, def, step, fmt, opts } (a control bound to a place in the song: its range
//     and default from the schema there), confirm?: {title, text, ok}, prompt?: {title, text, value(ctx), max},
//     gen?(ctx, rnd) -> args (what the fuzz walk passes it; null when it cannot run now),
//     needs?(ctx) -> [id, args] | null (the step that brings it within reach when it cannot run: the walk takes it),
//     requires?: ['drum', '!mono', 'notes.sel'] (its needs as data: conditions named once, C.need; all must hold, then
//     its when, if it has one as well), writes?: ['tracks.*.patterns'] (its effects: the song paths its ops may change),
//     args: { name: type } (what it may be given: 'int', 'num', 'bool', 'str', 'fn', 'obj', 'list', 'null' or 'any', several
//     joined by '|', '?' at the end when it may be left out; a value command's value, and a prompt's answer, are
//     declared by the value and the prompt, never here). C.exec checks what it is given against it,
//     place?: 'tracks.$t.level' (the one place in the song it sets, its arguments and the front's by name: a write there by
//     path, A.editBy, finds the command by it), toggles?: true (it turns that place over, and takes no value),
//     placeArg?: 'v' (the argument that is the value, when it is not value),
//     screen?: 'why' (it needs a page: what cannot run in tests/headless.js says so) }
// The registry is the map of what STELLATE can do. C.map() and C.info(id, args) read it whole, for an interface to be made
// from; C.about says what arguments are (ui/os/app/args.js); C.front and C.exec's o.at say what a command acts on: docs/GRAPH.md
// THE ENGINE IS COMMAND-GRAPH'S (createLive, ui/lib/command-graph/live.js). C.def gives a command to it, and there is no other list and
// no other way to run one: C.exec, C.can's reasons, C.heard, the keys, the help, the hand and the maps are all its. What is Stellate's own
// is below: what a command sees, how its changes get into the document, what it says and asks, and how its fields read as a control.
//     outside?: 'why' (it reaches what cannot be put back, a sound, a file, a network: the engine does not try it aside)
// Widgets name a command (a button by {cmd, args}, C.bind(cmd, args) for a value); their label, icon and
// tooltip come from here. A key goes to the command of the page first, then the everywhere ones. Commands are pages'
// too: each page's file registers its own with C.defs. Defines window.S88C.
(function () {
'use strict';
const M = window.S88, Host = window.S88Host, O = window.S88Ops, S = window.S88Schema, Doc = window.S88Doc, E = window.S88Edits, G = window.S88CommandGraph, State = window.S88State;
const U = window.S88State.U;
// The registry and the app are populated in place as their files load.
/** @type {{ S88C: Partial<S88CApi>, S88App: Partial<S88AppApi> }} */
const g = window;
g.S88C = {};
const C = window.S88C;
// the machine's logic the pages share, the core's (os/app/*.js): no drawing in it. The screen's V reads through to it
g.S88App = g.S88App || {}; // (its members: ui/os/app, ui/types/app-*.d.ts)
const A = window.S88App;
// ---- what is in front (the screen's state, the song): every surface's, and the commands'
A.clone = (/** @type {unknown} */ o) => JSON.parse(JSON.stringify(o));
/** @param {unknown} v @returns {v is PromiseLike<unknown>} */
C.isThenable = v => !!v && (typeof v === 'object' || typeof v === 'function') && typeof Reflect.get(v, 'then') === 'function';
// Selection is total for a validated song. A damaged song can lack an entry.
// Return the lookup itself, as the caller may not need that track or pattern.
/** @overload @param {Track[]} list @param {number} i @returns {Track} */
/** @overload @param {Pattern[]} list @param {number} i @returns {Pattern} */
/** @param {(Track | Pattern)[]} list @param {number} i @returns {Track | Pattern | undefined} */
function selected(list, i) { return list[i]; }
A.tr = () => selected(M.song.tracks, Math.min(U.track, M.song.tracks.length - 1));
// An existing arrangement pattern can be edited without launching it or changing the song.
A.patternIndex = t => {
  const cell = U.roll.editCell, put = U.roll.pat; // (put: chosen by a surface, C.front, whatever the track plays)
  if (put && put.t === t && M.song.tracks[t]?.patterns[put.p]) return put.p;
  if (cell?.existing && U.page === 'notes' && U.track === t && cell.t === t) return cell.p;
  return M.song.tracks[t]?.cur || 0;
};
Doc.followers.push((why,ops,recorded) => {
  const cell = U.roll.editCell;
  if (!cell) return;
  const copies=cell.copies;
  // (the parts of the song were put in another order: it is where its part is now)
  if (cell.scene && !copies && E.sceneOf(M.song,cell.k)?.id !== cell.scene) {
    const at=M.song.sections.findIndex(q => q.scene === cell.scene);
    if (at >= 0) cell.k=at;
  }
  const {k,t} = cell;
  const valid=(/** @type {number} */ p,section=k)=>M.song.tracks[t]?.patterns[p] && E.sceneOf(M.song,section)?.pats[t]===p;
  // Retain each link of a run of variations while this editor stays open.
  // History clones the forward operations. Bind the copy to the recorded
  // object so reusing a pattern number after undo cannot revive an old link.
  if (copies && cell.pendingCopy) {
    const pending=cell.pendingCopy, copy=copies.get(pending), saved=recorded[ops.indexOf(pending)];
    if (copy && saved) {
      Doc.noted.add(saved);
      copies.set(saved,copy);
      delete cell.pendingCopy;
      return;
    }
  }
  if (copies && (why==='undo' || why==='redo')) {
    const op=recorded.find(o=>copies.has(o)), copy=op && copies.get(op);
    if (copy) {
      const undo=why==='undo', p=undo?copy.source:copy.target, section=undo?copy.from:copy.to;
      if (U.page==='notes' && U.track===t && valid(p,section)) {
        cell.k=U.arrange.at=section;
        cell.p=p;
        cell.existing=undo;
        U.roll.sel=[];
      } else delete U.roll.editCell;
      return;
    }
  }
  // (a chord that is changed may give a part of the song a pattern of its own: whoever edits that part's notes goes on there)
  if (!valid(cell.p) && ops.some(o => o.path[0] === 'progs' || o.path[0] === 'prog' || o.path[0] === 'scenes' && o.path[2] === 'prog') && ops.some(o => o.path[0] === 'scenes' && o.path[2] === 'pats' && +(o.path[3] ?? -1) === t)) {
    const p = E.sceneOf(M.song, k)?.pats[t];
    if (p != null && valid(p)) { cell.p = p; cell.existing = true; }
  }
  if (!cell.existing && !copies) { if (!cell.scene) cell.scene = E.sceneOf(M.song,k)?.id; return; }
  const changedTarget = ops.some(({path}) => {
    if (!path.length) return true;
    if (path[0] !== 'tracks') return false;
    if (path.length === 1) return true;
    if (Number(path[1]) !== t) return false;
    return path.length === 2 || (path[2] === 'cur' && why !== 'engine');
  });
  if (why === 'load' || changedTarget || !valid(cell.p))
    delete U.roll.editCell;
  else if (!cell.scene) cell.scene = E.sceneOf(M.song,k)?.id;
});
/** the sound in front: the track's patch, or on DRUMS the pad's */
A.patch = () => { const t = A.tr(); return t.mode === 3 && t.kit ? t.kit[U.pad] || t.kit[0] : t.patch; };
// Notes and Sound share the current drum. Follow it in the insert panel
// when opening a strip or when the panel already shows a pad of this kit.
A.selectPad = (pad,openStrip=false) => {
  U.pad=pad;
  const sel=U.mix?.sel;
  if (openStrip || (sel?.t===U.track && sel.pad!=null && sel.pad!==pad)) {
    U.mix.sel={t:U.track,pad};
    U.mix.slot=0;
  }
};
A.selectTrack = t => {
  const track=Math.max(0,Math.min(t,M.song.tracks.length-1));
  if (U.track!==track) {
    delete U.roll.editCell;
    U.track=track;
    U.pad=U.mix?.sel?.t===track && M.song.tracks[track]?.mode===3 ? U.mix.sel.pad ?? 0 : 0;
  }
  U.roll.sel=[];
  if (M.select) M.select(U.track);
};
// What is chosen, for a room that takes a track of its own and gives it back (ui/os/doc/store.js). The engine follows
Doc.here = () => {
  const { track, pad } = U, { sel, editCell } = U.roll;
  return () => {
    A.selectTrack(track);
    if (U.track !== track) return;
    U.pad = pad;
    U.roll.sel = sel;
    if (editCell) U.roll.editCell = editCell;
  };
};
A.inserts = (/** @type {Track} */ tr) => tr.inserts || [];
A.padName = (/** @type {Track} */ tr, /** @type {number} */ k) => tr?.kit?.[k]?.name || 'PAD ' + (k + 1);
// Match the sound, not the slot. A ride and a cowbell can occupy the same pad.
/** @type {Record<string,string>} */
const drumIcons={
  KICK:'drumKick', SNARE:'drumSnare', CLAP:'drumClap', HAT:'drumHat', OPEN:'drumOpen',
  TOM:'drumTom', RIM:'drumRim', BELL:'drumBell', COWBELL:'drumBell',
  RIDE:'drumRide', CYMBAL:'drumRide', CRASH:'drumRide'
};
A.drumFace=(tr,k)=>{
  const name=A.padName(tr,k), match=/(?:^| )(OPEN HAT|[^ ]+)$/i.exec(name);
  const role=(match?.[1] || '').toUpperCase(), sound=role==='OPEN HAT'?'OPEN':role;
  const icon=drumIcons[sound] || null;
  return {icon,label:!icon?A.padShort(tr,k):sound==='COWBELL'?'BELL':sound,
    role,kit:name.slice(0,match?.index ?? 0)};
};
/** Drop the numeric prefix on a narrow pad. */
A.padShort = (/** @type {Track} */ tr, /** @type {number} */ k) => A.padName(tr, k).replace(/^(\d{3}|PAD) (?=\S)/, '') || A.padName(tr, k);
// ======================================================================= the engine, and a command as it has it
const TYPE = /** @type {Record<string, string>} */ ({ int: 'integer', num: 'number', bool: 'boolean', str: 'string', list: 'array', obj: 'object' });
const GOES = /^(go|sel|view|nav|edit\.find|roll|pattern\.launch|transport|library\.find|score\.read)(\.|$)|\.select$/;
/** read once, when it is asked for @template T @param {() => T} read */
const once = read => { /** @type {{ value: T } | undefined} */ let saved; return () => (saved ||= { value: read() }).value; };
/** words that are about something in the song are about an example of it, so that they never say "undefined" @param {string} id @param {Lazy<string>} f @returns {string} */
const told = (id, f) => {
  if (typeof f !== 'function') return f;
  const bare = String(f(C.ctx(), {}) ?? '');
  return /undefined|NaN/.test(bare) ? String(f(C.ctx(), C.info(id, undefined, { now: false }).example || {})).replace(/^.*(undefined|NaN).*$/, '') : bare;
};
/** what a command takes, as JSON Schema @param {string} id */
const inputOf = id => {
  /** @type {Record<string, { type?: string | string[], description?: string, minimum?: number, maximum?: number }>} */ const properties = {}, /** @type {string[]} */ required = [];
  for (const a of C.argsOf(id, {}, { now: false })) {
    const kind = a.type.split('|').flatMap(k => TYPE[k] ?? []), one = kind.length > 1 ? kind : kind[0];
    properties[a.name] = { ...(one && { type: one }), ...(a.tip && { description: a.tip }), ...(typeof a.min === 'number' && { minimum: a.min }), ...(typeof a.max === 'number' && { maximum: a.max }) };
    if (!a.optional) required.push(a.name);
  }
  return { type: 'object', properties, ...(required.length ? { required } : {}) };
};
/** a command of Stellate's as the engine has it. Its words are read when they are wanted: many are worked out from the song
 * @param {CommandSpec} c @returns {import('../../lib/command-graph/index.js').LiveCommand} */
const made = c => {
  const doc = once(() => { try { return told(c.id, c.tip); } catch { return c.id; } }), input = once(() => inputOf(c.id));
  const label = once(() => { try { const l = told(c.id, c.label) || c.id; return l.charAt(0) + l.slice(1).toLowerCase(); } catch { return c.id; } });
  return {
    own: c, page: c.scope === 'global' ? '' : c.scope, keys: c.keys || [], ...(c.shadows && { shadows: c.shadows }),
    get doc() { return doc() || c.id; }, get label() { return label(); }, get input() { return input(); },
    get words() { return c.words; }, get examples() { return c.examples; }, get next() { return c.next; }, get spares() { return c.spares; },
    get goes() { return c.goes ?? (GOES.test(c.id) && !c.writes?.length); }, get outside() { return c.outside; },
    ...(c.on && { pressed: (/** @type {CommandCtx} */ ctx, /** @type {CommandArgs} */ args) => c.on?.(ctx, args) }),
    needs: (/** @type {CommandCtx} */ ctx, /** @type {CommandArgs} */ args) => { const n = c.needs?.(ctx, args); return /** @type {[string, CommandArgs][]} */ (!n ? [] : Array.isArray(n[0]) ? n : [n]); },
    can: (/** @type {CommandCtx} */ ctx, /** @type {CommandArgs} */ args) => able(c, ctx, args) || refusedFor(c, ctx, args),
    asks: (/** @type {CommandCtx} */ ctx, /** @type {CommandArgs} */ args, /** @type {ExecOpts} */ how) => question(c, ctx, args, how),
    acts: (/** @type {CommandCtx} */ ctx, /** @type {CommandArgs} */ args, /** @type {ExecOpts} */ how) => c.value ? C.setValue(c, ctx, args) : c.run ? same(c.run(ctx, args, how)) : null,
  };
};
/** @param {CommandSpec} c @param {CommandCtx} ctx @param {CommandArgs} args */
// (one answer for a page that asks and for the engine that does it: C.when is this too)
const able = (c, ctx, args) => { try { return !beyond(c.id, args, ctx) && (!c.when || !!c.when(ctx, args)); } catch { return false; } };
/** what is wrong with what it was given, in words @param {CommandSpec} c @param {CommandArgs} args @param {string[]} bad @returns {string} */
const ill = (c, args, bad) => {
  const takes = C.argsOf(c.id, {}, { now: false }), missing = takes.filter(a => !a.optional && args[a.name] === undefined && !(a.name === 'value' && c.prompt));
  if (missing.length) return `It needs ${missing.map(a => a.word + (a.tip ? ` (${a.tip})` : '')).join(', ')}`;
  const strange = Object.keys(args).filter(k => !takes.some(a => a.name === k));
  return strange.length ? `It does not take ${strange.join(', ')}. It takes ${takes.map(a => a.word).join(', ') || 'nothing'}` : bad[0] || '';
};
/** why not, in words, always @param {CommandSpec} c @param {CommandCtx} ctx @param {CommandArgs} args @returns {string} */
const refusedFor = (c, ctx, args) => {
  let why = ''; try { why = (beyond(c.id, args, ctx, 1) ? '' : String(call(c.whyNot, ctx, args, '') || '')) || gone(c.id, args); } catch (e) { /* what it needs, then */ }
  if (why) return why;
  const needs = C.needsOf(c.id).filter(n => !/a test of its own/.test(n)).join(', ');
  return needs || `${C.labelOf(c.id, args) || c.id} cannot be done with this`;
};
/** what a person is asked first @param {CommandSpec} c @param {CommandCtx} ctx @param {CommandArgs} args @param {ExecOpts} how */
const question = (c, ctx, args, how) => {
  const q = c.confirm, p = c.prompt;
  if (q && !how.confirmed) return { kind: 'confirm', title: call(q.title, ctx, args), text: call(q.text, ctx, args), ok: q.ok || 'OK' };
  return p && args.value === undefined ? { kind: 'prompt', title: call(p.title, ctx, args), text: call(p.text, ctx, args), value: call(p.value, ctx, args, ''), max: p.max || 20, upper: p.upper } : null;
};
/** the engine's calls that only make a sound, move the playhead, follow what is chosen or read a list */
const LIGHT = new Set(['noteOn', 'noteOff', 'liveNoteOn', 'liveNoteOff', 'keyIn', 'allOff', 'say', 'modWheel', 'select', 'loopSelect', 'go', 'setSong', 'replaceSong', 'editSong', 'setValues', 'launchScene', 'locate', 'transport', 'play', 'stop', 'fill', 'listPresets', 'listSongs']);
C.rules = []; C.strict = false;
// Chance is this session's number and how many commands were run: what is tried falls as it will when it is done, and the same session run
// again from the same number falls the same way
C.session = typeof document === 'undefined' ? 1 : 1 + Math.floor(Math.random() * 2147483645);
let acts = 0;
/** @type {number | null} */ let thrown = null;
/** where chance begins for this command: near numbers begin far apart */
const first = () => { let h = Math.imul(C.session ^ Math.imul(acts + 1, 0x9E3779B1), 0x85EBCA6B); h ^= h >>> 15; h = Math.imul(h, 0xC2B2AE35); return ((h ^ h >>> 13) >>> 0) % 2147483646 + 1; };
C.dice = M.dice = () => { thrown = ((thrown ?? first()) * 48271) % 2147483647; return thrown / 2147483647; };
/** what a run gives back where all is so already: nothing is written, and whoever asked is told */
C.SAME = /** @type {Op[]} */ (/** @type {unknown} */ (Object.freeze([])));
const same = (/** @type {any} */ r) => { if (r !== C.SAME) return r; engine.said('It is so already'); return null; };
const engine = C.engine = G.createLive({
  join: '.', undo: 'edit.undo',
  // (a song that is heard is large, and the last of a row of them says enough)
  moves: { 'song.hear': ['song.hear'] },
  holds: {
    song: { get: () => M.song, put: (/** @type {Song} */ s) => { Doc.stand(s); } },
    ui: { get: () => State.plain(), put: (/** @type {UiState} */ u) => { State.put(u); }, mark: () => U, passing: true },
  },
  context: () => C.ctx(),
  aside: f => Doc.apart(() => { const back = State.keep(), dice = thrown; thrown = null; try { return f(); } finally { back(); thrown = dice; } }),
  // (what is tried on the song is taken off for a command that is done meanwhile, and goes on after it)
  around: (f, how) => {
    if (how['trial'] || how['played'] || how.asking || !Doc.trying()) return withFront(/** @type {ExecOpts} */ (how).at, f);
    /** @type {unknown} */ let r;
    Doc.beneath(() => { r = withFront(/** @type {ExecOpts} */ (how).at, f); return Reflect.get(Object(r), 'waits') || r; });
    return r;
  },
  // (a lesson's room may refuse what is done meanwhile. Until it has been used nothing can: ui/later.js)
  refuse: (e, _args, how) => !how['played'] && !how.asking && (!window.S88Later || window.S88Later.ran('os/app/rooms.js')) && A.roomRefuses?.(e.id) ? 'The lesson is showing something. Stop it first' : '',
  refused: (e, args, why, how) => { if (!how['answer'] && e.command.own.whyNot && why) { const w = call(e.command.own.whyNot, C.ctx(), /** @type {CommandArgs} */ (args), ''); if (w) Host.say(w); } },
  read: args => O.ours(/** @type {CommandArgs} */ (args) || {}),
  wrong: (e, args, how) => {
    const bad = C.checkArgs(e.id, /** @type {CommandArgs} */ (args)); if (!bad.length) return '';
    if (!how.asking) { C.argErrors.push(...bad); if (!how['answer'] && typeof console !== 'undefined') (window.S88Faults || console).error('command arguments: ' + bad.join('; ')); }
    return ill(e.command.own, /** @type {CommandArgs} */ (args), bad);
  },
  write: (ops, { entry, args, how, ctx, late }) => wrote(entry.command.own, /** @type {CommandArgs} */ (args), /** @type {Op[]} */ (ops), /** @type {ExecOpts} */ (how), /** @type {CommandCtx} */ (ctx), late),
  ask: (q, go) => {
    const { kind, ...o } = /** @type {any} */ (q);
    if (kind === 'confirm') Host.confirm(o, () => result(go(undefined, { confirmed: true })));
    else Host.prompt(o, (/** @type {string} */ value) => result(go((/** @type {unknown} */ a) => ({ .../** @type {CommandArgs} */ (a), value }))));
  },
  // (the song playing itself is not something done)
  began: (e, args, how) => { ++acts; thrown = null; window.S88Faults?.did(e.id); for (const f of C.watchers) f(e.id, /** @type {CommandArgs} */ (args), /** @type {ExecOpts} */ (how)); },
  fell: (x, e, args, half) => fell(x, e.id, /** @type {CommandArgs} */ (args), half),
  // (what a command threw is told by fell, in its own words)
  fault: f => { if (f.code !== 'command.throws' || !/^acts/.test(f.found)) (window.S88Faults || console).error(f.at + ': ' + f.found, f.cause); },
  // (what is only tried on the song is not what was asked for, and a motion is not: what comes of it is, and that is heard)
  quiet: (e, how) => !!how['trial'] || e.owner === 'pointer',
  // (not hearing a thing, or not seeing a page, is no loss while a command is only tried. A file, a dialog, a setting of the machine is)
  light: what => LIGHT.has(what),
  rank: id => later ? later.rank(id) : 0,
  // A recorder needs the selection before a command changes it, and the names and places before a rename, a move or a removal; and the
  // last operation it made. The operation survives a drag or a group being gathered
  note: (_e, _args, how) => watching ? { before: latest(), front: { ...C.front(), .../** @type {ExecOpts} */ (how).at },
    tracks: Doc.whos().map(({ id }, i) => ({ id, name: M.song.tracks[i]?.name || '', slots: M.song.tracks[i]?.inserts?.length || 0 })) } : {},
  noted: more => { const { before, ...rest } = /** @type {{ before?: Op | undefined }} */ (more), step = latest(); return 'front' in rest ? { ...rest, step: step !== before ? step : undefined } : {}; },
  // what must be so after every command (tests/rules). With strict on, each that is asked for is held against them
  rules: C.rules, get check() { return C.strict; },
  parts: () => [...hints].map(([name, h]) => ({ name, hints: (/** @type {any} */ c) => h(c) })),
  history: { steps: () => Doc.history.length, get canUndo() { return C.when('edit.undo'); }, get canRedo() { return C.when('edit.redo'); }, undo() { C.exec('edit.undo'); }, redo() { C.exec('edit.redo'); } },
});
const latest = () => Doc.history.at(-1)?.ops.at(-1);
/** how many hear what is asked for with what was in front */ let watching = 0;
C.heard = (f, withFront) => {
  if (!withFront) return engine.heard(q => { f(/** @type {CommandAsked} */ (q)); });
  ++watching; const off = engine.heard((q, more) => { f(/** @type {CommandAsked} */ ({ ...q, ...more })); });
  let on = true; return () => { if (on) --watching; on = false; off(); };
};
/** what a family would do as things stand, best first @type {Map<string, (ctx: CommandCtx) => CommandHint[]>} */ const hints = new Map();
C.hints = (family, f) => { hints.set(family, f); };
// ---- the doors to the world: what a command says is its answer, and while it is only tried nothing goes out of them
const say = Host.say;
Host.say = text => { engine.said(String(text)); if (!engine.trying) say(text); };
/** the host's calls that only tell something, and those that give a promise. Each of the others does something in the world */
const TELLS = ['said', 'ear', 'hold', 'file', 'letGo', 'say', 'now', 'frame', 'hidden', 'gesture', 'micRead', 'kept', 'pictures', 'use', 'headless', 'nextFrame', 'clamp'], LATER = ['pickFile', 'copy', 'copied', 'script', 'mic', 'hear', 'sound', 'decode', 'band', 'encoder', 'soundDevices', 'soundOutput', 'midiInputs'];
for (const k of Object.keys(Host)) if (!TELLS.includes(k)) { const door = /** @type {(...a: unknown[]) => unknown} */ (Reflect.get(Host, k)); Reflect.set(Host, k, (/** @type {unknown[]} */ ...a) => !engine.reaches(k) ? door(...a) : LATER.includes(k) ? Promise.resolve(null) : false); }
M.onlyTried = what => engine.reaches(what);
/** give it a command, its file's own in place of the words that stood for it @param {CommandSpec} c @param {boolean} [again] */
const give = (c, again = false) => { const i = c.id.indexOf('.'); engine.add(i < 0 ? '' : c.id.slice(0, i), { [c.id.slice(i + 1)]: made(c) }, { again }); list = null; };
/** @param {string} id @returns {CommandSpec | undefined} */
const spec = id => engine.registry.commands.get(id)?.command.own;
/** @type {CommandSpec[] | null} in the order of the files, whenever each came */ let list = null;
// (a command of a file that waits (ui/later.js) is here with the words it has of its own: what it does runs its file)
const later = window.S88Later && window.S88Later.commands({ put: c => { give(c); }, get: spec });
/** a command as its file made it @param {CommandSpec | undefined} c @returns {CommandSpec | null | undefined} */
const whole = c => (later ? later.whole(c) : c);
// ---- how a value reads, the same on every surface
C.fmt = {
  pct: (/** @type {number} */ v) => v + '%',
  ms: (/** @type {number} */ v) => v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 's' : Math.round(v) + 'ms',
  db: (/** @type {number} */ v) => v <= 0 ? '-INF' : (20 * Math.log10(v / 100)).toFixed(1) + 'dB',
  signed: (/** @type {number} */ v) => (v > 0 ? '+' : '') + v,
  pan: (/** @type {number} */ v) => v === 0 ? 'C' : (v < 0 ? 'L' : 'R') + Math.abs(v),
};
C.reached = engine.times; // id -> times run (the fuzz walk's coverage)
// the last commands run, for a replay
const ranOf = new WeakMap();
Object.defineProperty(C, 'ran', { enumerable: true, get: () => engine.log.map(l => { let r = ranOf.get(l); if (!r) { const { at } = /** @type {ExecOpts} */ (l.how); ranOf.set(l, r = { id: l.command, args: l.args, ...(at && { at }) }); } return r; }) });
C.watchers = []; // fn(id, args) told of each command as it runs (a lesson's steps)
C.all = () => { list ||= engine.ordered().map(e => e.command.own); return list.slice(); };
C.get = spec;
const Waits = (async () => {}).constructor;
C.def = c => {
  if (!c.id) throw new Error('a command without an id');
  c.scope = c.scope || 'global';
  // (one that is written to wait cannot be only tried: what it does comes later)
  if (!c.outside && c.run instanceof Waits) c.outside = 'it waits for something';
  if (c.requires) { const req = c.requires, own = c.when; c.whenOwn = own; c.when = (ctx, args) => req.every(n => C.holds(n, ctx, args)) && (!own || own(ctx, args)); }
  give(c, later?.waits(c.id)); return c;
};
C.defs = (scope, list) => list.forEach(s => C.def(Object.assign({ scope }, s)));
// what a command sees
C.ctx = () => {
  const s = M.song, t = Math.min(U.track, s.tracks.length - 1), tr = selected(s.tracks, t), p = Math.min(A.patternIndex(t), tr.patterns.length - 1);
  return { s, t, tr, p, pat: selected(tr.patterns, p), U, M, Host, O, E, drum: tr.mode === 3, mono: tr.mode === 1 || tr.mode === 2 };
};
// ======================================================================= what is in front (docs/GRAPH.md)
// Many commands act on what is in front: the track, its pattern, the pad, the operator, the section, the notes chosen. A surface
// says what that is on its own screen (C.front({track, pattern, pad, op, section, notes, clip, strip, slot, cell, stop, clips}): only what it gives is changed), or
// for one command alone (C.exec's o.at: put back after). With nothing given it tells what is in front now.
/** @param {FrontPlace} [to] @param {boolean} [select] whether the engine is told of the track @returns {FrontState} */
const front = (to, select = true) => {
  const s = M.song, last = (/** @type {readonly unknown[] | undefined} */ a) => Math.max(0, (a || []).length - 1), fit = (/** @type {number} */ v, /** @type {number} */ hi) => Math.max(0, Math.min(hi, v | 0));
  if (to) {
    if (to.track != null) { const t = fit(to.track, last(s.tracks)); if (t !== U.track) { U.track = t; if (select && M.select) M.select(t); } }
    const t = U.track, tr = s.tracks[t];
    if (to.cell !== undefined) U.page = 'notes'; // (the clip under work is the one that the commands of notes act on)
    if (to.cell === null) delete U.roll.editCell;
    else if (to.cell && s.tracks[to.cell.t]?.patterns[to.cell.p]) { const { k, t: of, p } = to.cell, is = U.roll.editCell; if (!is || is.k !== k || is.t !== of || is.p !== p) U.roll.editCell = { k, t: of, p, existing: true }; }
    if (to.pattern !== undefined) U.roll.pat = to.pattern == null || !tr?.patterns[to.pattern] ? null : { t, p: to.pattern | 0 };
    if (to.pad != null) U.pad = Math.max(0, to.pad | 0);
    if (to.op != null) U.op = fit(to.op, 3);
    if (to.section != null) U.arrange.at = fit(to.section, last(s.sections));
    if (to.notes) { const p = A.patternIndex(t), n = tr?.patterns[p]?.notes.length || 0; U.roll.sel = [...new Set(to.notes)].filter(i => i >= 0 && i < n).sort((a, b) => a - b); U.roll.selKey = t + ':' + p; }
    if (to.clip !== undefined) {
      U.audio ||= { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 };
      U.audio.clip = to.clip == null || !(tr?.clips || []).length ? -1 : fit(to.clip, last(tr?.clips));
    }
    if (to.comp !== undefined && tr?.mode === 4) {
      U.audio ||= { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 };
      const ci = to.comp ? (tr.clips || []).findIndex(x => x.comp === to.comp) : -1;
      if (ci >= 0) U.audio.clip = ci;
    }
    if (to.strip !== undefined) U.mix.sel = to.strip;
    if (to.slot != null) U.mix.slot = Math.max(0, to.slot | 0);
    if (to.stop !== undefined) U.arrange.stopBar = to.stop;
    if (to.clips !== undefined) U.controls.clips = to.clips; // (the clips of a set played by hand are what somebody sees)
  }
  const t = Math.min(U.track, last(s.tracks)), p = A.patternIndex(t), tr = s.tracks[t];
  const clipIdx = tr?.mode === 4 && U.audio && U.audio.clip >= 0 && tr.clips?.[U.audio.clip] ? U.audio.clip | 0 : null;
  const compId = tr?.mode === 4 ? (clipIdx != null && tr.clips?.[clipIdx]?.comp || (tr.comps?.[0] ? tr.comps[0].id : null)) : null;
  return {
    track: t, pattern: p, pad: U.pad, op: U.op, section: U.arrange.at | 0,
    notes: U.roll.selKey === t + ':' + p ? U.roll.sel.filter(i => i < (s.tracks[t]?.patterns[p]?.notes.length || 0)) : [],
    ...(clipIdx != null ? { clip: clipIdx } : {}),
    ...(compId ? { comp: compId } : {}),
  };
};
C.front = front;
/** a thing done with something else in front, and the front put back @template T @param {FrontPlace | undefined | null} place @param {() => T} f @returns {T} */
const withFront = (place, f) => {
  if (!place) return f();
  const was = { track: U.track, pat: U.roll.pat, pad: U.pad, op: U.op, at: U.arrange.at, sel: U.roll.sel, key: U.roll.selKey, clip: U.audio?.clip };
  // Temporary command targets must not redirect the keyboard or MIDI input.
  front(place, false);
  const mix = U.mix?.sel, slot = U.mix?.slot, stop = U.arrange.stopBar, cell = U.roll.editCell;
  try { return f(); } finally {
    if (place.strip !== undefined) U.mix.sel = mix; if (place.slot != null) U.mix.slot = slot; if (place.stop !== undefined) U.arrange.stopBar = stop;
    if (place.cell !== undefined) { if (cell) U.roll.editCell = cell; else delete U.roll.editCell; }
    U.track = was.track; U.roll.pat = was.pat; U.pad = was.pad; U.op = was.op; U.arrange.at = was.at;
    if (place.notes || place.track != null || place.pattern != null) { U.roll.sel = was.sel; U.roll.selKey = was.key; }
    if ((place.clip !== undefined || place.comp !== undefined) && U.audio && was.clip !== undefined) U.audio.clip = was.clip;
  }
};
C.withFront = withFront;
/** @template T, D
 * @overload
 * @param {Lazy<T> | undefined} f @param {CommandCtx} ctx @param {CommandArgs | undefined} args @param {D} d @returns {T | D} */
/** @template T
 * @overload
 * @param {Lazy<T>} f @param {CommandCtx} ctx @param {CommandArgs | undefined} args @returns {T} */
/** @param {unknown} f @param {CommandCtx} ctx @param {CommandArgs | undefined} args @param {unknown} [d] */
const call = (f, ctx, args, d) => typeof f === 'function' ? f(ctx, args || {}) : f === undefined ? d : f;
C.tipOf = (id, args) => { const c = spec(id); if (!c) return ''; try { return call(c.tip, C.ctx(), args, '') + (c.keys && c.keys.length ? ' (' + c.keys.slice(0, 2).map(C.keyName).join(', ') + ')' : ''); } catch (e) { return typeof c.label === 'string' ? c.label : c.id; } };
C.labelOf = (id, args) => { const c = spec(id); return c ? call(c.label, C.ctx(), args, '') : ''; };
C.iconOf = (id, args) => { const c = spec(id); if (!c) return null; try { const ic = call(c.icon, C.ctx(), args, null); return typeof ic === 'string' ? ic : null; } catch (e) { return null; } };
C.when = (id, args, ctx) => { const c = spec(id); return !!c && able(c, ctx || C.ctx(), args || {}); };
// can it run now, for a control drawn this frame: C.when, kept for the frame (a page asks the same few commands for
// many controls; the cache goes with the frame's regions, so a command run between two frames is seen by the next)
/** @type {unknown} */
let canHits = null;
/** @type {Map<string, boolean>} */
const canCache = new Map();
/** @param {CommandArgs | undefined} a */
const argKey = a => {
  if (!a) return '';
  let s = '';
  for (const k in a) {
    const v = a[k];
    if (typeof v === 'function') continue;
    const val = typeof v === 'number' ? String(v) : JSON.stringify(v);
    s += k + '=' + val + ';';
  }
  return s;
};
C.can = (id, args) => {
  const c = spec(id); if (!c) return false; if (!c.when) return true;
  { const f = Host.frame(); if (canHits !== f) { canCache.clear(); canHits = f; } }
  const key = id + '|' + argKey(args); let v = canCache.get(key);
  if (v === undefined) { v = C.when(id, args); canCache.set(key, v); }
  return v;
};
// does a command's when look at the value it is given (a choice from a list: pattern.queue, mod.dst)? A control that
// offers a choice cannot be judged by the one it shows: any of the others may be one it can make (a route's
// destination shows none). Such a control is not a ghost by the map; a value command (value: a place in the song)
// is asked with its value, C.bind
/** @type {Map<string, boolean>} */
const readsV = new Map();
/** @param {CommandSpec} c the source of its when: its needs' tests and its own when */
const whenSource = c => c.requires ? c.requires.map(n => String((needOf(n.replace(/^!/, '')) || {}).test)).join('\n') + '\n' + String(c.whenOwn || '') : String(c.when);
C.readsValue = id => { if (!readsV.has(id)) { const c = whole(spec(id)); readsV.set(id, !!(c && c.when && /\.value\b|\bvalue\b/.test(whenSource(c)))); } return !!readsV.get(id); };
// what a disabled control says: why it cannot run now (its whyNot), else its tooltip
C.ghostTip = (id, args, tip) => C.whyNot(id, args) || tip || C.tipOf(id, args);
C.keyName = k => k.replace('cmd+', '⌘').replace('shift+', '⇧').replace('alt+', '⌥').replace(/^space$/, 'SPACE').toUpperCase();

// ======================================================================= needs and effects, as data (roadmap 6)
// A need is a condition with a name, registered once (C.need: its test and, in plain words, what it asks for); a
// command lists the ones it needs (requires: ['drum', 'notes.sel']; '!' before a name: it must not hold), in order, and
// C.def makes its when from them (and from a when of its own, after them, for what is not yet data). The help, the
// graph and the accessible frontend can read what a command needs without running it (C.needsOf). A need whose test
// reads a command's arguments takes them as the command's when did. The lint wants every name registered.
/** @type {Map<string, NeedSpec>} */
const NEEDS = new Map();
C.need = (name, test, says) => {
  if (!/^[a-z][a-zA-Z0-9.<>]*$/.test(name)) throw new Error('a need is named in lower case, without ! or spaces: ' + name);
  if (NEEDS.has(name)) throw new Error('two needs called ' + name);
  const n = { name, test, says }; NEEDS.set(name, n); return n;
};
/** a need by its name, the file that has it run @param {string} name */
const needOf = name => { if (later && !NEEDS.has(name)) later.need(name); return NEEDS.get(name); };
C.needList = () => { later?.needs(); return [...NEEDS.values()]; };
C.holds = (name, ctx, args) => {
  const not = name[0] === '!', n = needOf(not ? name.slice(1) : name); if (!n) throw new Error('no need called ' + name);
  return not ? !n.test(ctx, args || {}) : !!n.test(ctx, args || {});
};
// what a command needs, in plain words (its own when, not yet data: 'more', said as such)
C.needsOf = id => {
  const c = spec(id); if (!c) return [];
  const out = (c.requires || []).map(r => { const not = r[0] === '!', n = needOf(not ? r.slice(1) : r); return n ? (not ? 'not: ' : '') + n.says : r; });
  if (c.requires ? c.whenOwn : c.when) out.push('more (a test of its own)');
  return out;
};
// the needs every page may name: the track in front, and the history
C.need('track', c => !!c.tr, 'a track in front');
C.need('track.at', (c, a) => !!c.s.tracks[a.t], 'the track it names (t)');
C.need('drum', c => c.drum, 'a DRUMS track in front');
C.need('mono', c => c.mono, 'a MONO track in front');
C.need('notes', c => c.pat.notes.length > 0, 'notes in the pattern in front');
C.need('undo', () => Doc.canUndo(), 'something to undo');
C.need('redo', () => Doc.canRedo(), 'something to redo');
// A command's effects: writes: ['tracks.*.patterns', 'progs'], the places in the song its ops may change ('*' any index
// or key; a place covers everything under it; [] none: what it changes is the screen's, or the engine's). C.exec checks
// the ops it gives against them: an op outside is said on the console, and the tests fail on it (C.writeErrors). A value
// command normally writes just its own path. With prep or also, declare
// the additional effects and keep the primary path visible in C.info.
/** @param {string} w @param {Path} path */
const covers = (w, path) => { const ks = w.split('.'); if (ks.length > path.length) return false; for (let i = 0; i < ks.length; ++i) if (ks[i] !== '*' && ks[i] !== String(path[i])) return false; return true; };
C.writeErrors = [];
/** @param {CommandSpec} c @param {unknown} ops */
const checkWrites = (c, ops, /** @type {CommandCtx} */ ctx, /** @type {CommandArgs} */ args) => {
  if (!c.writes || !Array.isArray(ops)) return;
  const w = c.value ? [c.value.path(ctx, args).join('.'), ...c.writes] : c.writes;
  for (const op of ops) if (op && Array.isArray(op.path) && !w.some(x => covers(x, op.path))) {
    const e = c.id + ': changes ' + op.path.join('.') + ', not in its writes (' + (w.join(', ') || 'none') + ')';
    if (!C.writeErrors.includes(e)) { C.writeErrors.push(e); if (typeof console !== 'undefined') (window.S88Faults || console).error('command effects: ' + e); }
  }
};
// a place a command says it writes is a place the song's schema has
/** @param {string} w */
const placeOk = w => {
  /** @type {SchemaNode | undefined} */
  let n = S.song;
  for (const k of w.split('.')) {
    if (!n) return false;
    if (n.t === 'or') n = n.alts.find((a) => a.t === 'obj' || a.t === 'arr') || n.alts[0];
    if (!n) return false;
    if (n.t === 'obj') { if (!Object.prototype.hasOwnProperty.call(n.fields, k)) return false; n = n.fields[k]; }
    else if (n.t === 'arr') { if (k !== '*' && !/^\d+$/.test(k)) return false; n = n.item; }
    else return n.t === 'any';
  }
  return true;
};

C.placeOk = placeOk;

// ======================================================================= running a command
// o: {confirmed} (the walk and a dialog's OK skip the question), {merge} (a drag: one undo step), {at} (what is in front for
// this one command: C.front), {label} (what undo calls it, where the surface has a better name), {history: false} (no undo step: a
// thing shown, not done), {expect} (the changes it must make, told before they are made: false and nothing is, and it says 'no').
// True when it was done, false when it could not be (C.whyNot says why, and the song's own refusal is in S88Doc.errors)
// why a command cannot run now, in plain words ('' if it can, or nothing is said)
// (one that may run, and whose change the song did not take: why it did not, while the song is the same)
/** @type {{ id: string, args: unknown, song: Song, why: string } | null} */ let refusal = null;
/** what a command changes, written, or why not @param {CommandSpec} c @param {CommandArgs} args @param {Op[]} ops @param {ExecOpts} o @param {CommandCtx} ctx @param {boolean} late @returns {string | false} */
const wrote = (c, args, ops, o, ctx, late) => {
  checkWrites(c, ops, ctx, args);
  if (!ops.length) return '';
  const { id } = c; let label = o.label || id; if (!o.label) try { label = (typeof c.label === 'string' ? c.label : call(c.label, ctx, args, '') || id).replace(/…$/, ''); } catch (e) { /* the id, then */ }
  const g = c.value ? Host.gesture() : null, merge = o.merge || (g ? g + ':' + id : null), n = Doc.errors.length;
  const song = M.song, ok = Doc.dispatch(ops, o.history === false || o.played || o.trial ? { label, history: false, played: !!o.played, trial: !!o.trial, ...(o.trial ? { again: () => C.exec(id, args, { ...o, label }) } : {}) } : late ? { label } : { label, merge });
  const why = ok || Doc.errors.length === n ? '' : String(Doc.errors.at(-1) || '').replace(/^.*? refused: /, 'The song does not take it: ');
  if (!engine.trying) refusal = ok ? null : { id, args, song: M.song, why };
  // (a script or a hand that asked is told so. A person sees that nothing moved)
  if (ok && M.song === song) engine.said('It is so already');
  // (who asked for what comes late has gone on, and the last thing said was that it is being read. A rule of the song says its own no)
  if (why && late && window.S88L10n) Host.say(window.S88L10n.t('daw-that-can-t-be-done-here'));
  return ok ? '' : why || false;
};
/** the one of what it was given that counts something there is not: the ninth scene of three. So no command need look by itself.
 * (one past the last is let through: to some it is the end, and the others say their own no)
 * @param {string} id @param {CommandArgs} [args] @param {CommandCtx} [ctx] @param {number} [least] only where the numbers go so high: 1, where there are two or more (of fewer the command's own words say more) */
const beyond = (id, args, ctx, least = -Infinity) => {
  for (const k in args) {
    const v = args[k]; if (typeof v !== 'number') continue;
    const about = countOf(id, k); if (!about) continue;
    const max = typeof about.max === 'function' ? about.max(ctx ||= C.ctx(), args) : about.max;
    if (typeof max === 'number' && max >= least && v > max + 1) return k;
  }
  return '';
};
/** @type {Map<string, CommandArgAbout | null>} */ const counts = new Map();
/** what an argument counts, if it is a number of something in a list @param {string} id @param {string} k */
const countOf = (id, k) => { const key = id + ' ' + k; let x = counts.get(key); if (x === undefined) { const a = aboutOf(id, k); counts.set(key, x = a && a.of && a.max != null ? a : null); } return x; };
/** what was asked for by its number and is not there, of a command that has no words of its own for it @param {string} id @param {CommandArgs} [args] */
const gone = (id, args) => {
  for (const k in args) {
    const v = args[k], x = typeof v === 'number' && countOf(id, k); if (!x) continue;
    const at = (/** @type {any} */ y, /** @type {number} */ or) => { try { const n = typeof y === 'function' ? y(C.ctx(), args) : y; return typeof n === 'number' ? n : or; } catch { return or; } };
    const max = at(x.max, Infinity), min = at(x.min, 0); if (v <= max && v >= min) continue;
    return max > min ? `There is no number ${v} of the ${x.of}: they go from ${min} to ${max}` : `There is no number ${v} of the ${x.of}`;
  }
  return '';
};
C.whyNot = (id, args) => { const c = spec(id); if (!c) return ''; if (C.when(id, args)) return refusal && refusal.id === id && refusal.song === M.song && O.equal(refusal.args, O.ours(args || {})) ? refusal.why : ''; if (!c.whyNot) return gone(id, args); try { return (beyond(id, args, undefined, 1) ? '' : call(c.whyNot, C.ctx(), args, '')) || gone(id, args); } catch (e) { return gone(id, args); } };
// what a command was given that its declaration does not allow ([] when all is well): a name it does not take, a
// name it needs and lacks, a value of the wrong type. (Not a refusal: C.exec says so on the console, and the tests
// fail on it.)
/** @type {Record<string, (v: unknown) => boolean>} */
const TYPES = { int: Number.isInteger, num: v => typeof v === 'number' && isFinite(v), bool: v => typeof v === 'boolean', str: v => typeof v === 'string',
  fn: v => typeof v === 'function', obj: v => !!v && typeof v === 'object' && !Array.isArray(v), list: Array.isArray, null: v => v === null, any: () => true };
C.TYPES = TYPES;
C.checkArgs = (id, args) => {
  const c = spec(id); if (!c || !c.args) return [];
  /** @type {string[]} */
  const out = [], decl = c.args, a = args || {};
  for (const k in a) {
    if (a[k] === undefined) continue;
    if (k === 'value' && (c.value || c.prompt) && !decl.value) continue;
    const t = Object.hasOwn(decl,k) && decl[k]; if (!t) { out.push(id + ': takes no ' + k); continue; }
    if (!t.replace(/\?$/, '').split('|').some(x => { const f = TYPES[x]; if (!f) throw new Error(id + ': no type ' + x); return f(a[k]); })) out.push(id + ': ' + k + ' is ' + JSON.stringify(a[k]) + ', not ' + t);
  }
  for (const k in decl) if (!decl[k]?.endsWith('?') && a[k] === undefined) out.push(id + ': needs ' + k);
  return out;
};
C.argErrors = []; // (what C.checkArgs found, for the tests)
/** what a command let go of: it has the command's name from here on, and a slip of the program is told, on the console and in a line
 *  @param {unknown} e @param {string} id @param {CommandArgs} args @param {boolean} half did it change the song before it? @returns {string} */
const fell = (e, id, args, half) => {
  const L = window.S88L10n, why = String(e != null && Reflect.get(Object(e), 'message') || e);
  if (e != null && Reflect.get(Object(e), 'part')) return why; // (its file did not come, and that was said: ui/later.js)
  // (one that reaches outside says no by throwing the words: that is an answer, and not a fault)
  if (e instanceof Error && e.constructor === Error && spec(id)?.outside && why.split(' ').length > 2) { Host.say(why); return why; }
  if (window.S88Faults?.command(e, id, args) && L) {
    let name = id; try { name = C.info(id, args).label || id; } catch { /* its id, then */ }
    Host.say(L.t(half ? 'fault-command-half' : 'fault-command', { name }));
  }
  return why;
};
/** how a command ended, as whoever ran it has it: what it gave, or true; false when it could not be done; 'asked' when a person is asked first;
 * 'no' when it would have done something else than o.expect; and what it threw is thrown @param {import('../../lib/command-graph/index.js').LiveRan} r @returns {unknown} */
const result = r => {
  if (r.waits) return r.waits.then(x => x.ok && !x.asked && !Array.isArray(x.gave) ? x.gave : result(x));
  if ('cause' in r) throw r.cause;
  return r.asked ? 'asked' : r.unlike ? 'no' : !r.ok ? false : Array.isArray(r.gave) ? true : r.gave ?? true;
};
C.exec = /** @type {S88CApi['exec']} */ ((id, args = {}, o = {}) => {
  cmd(id); // (a name that there is not is a slip of the program)
  const at = O.ours(o.at);
  return result(engine.run(id, args, { ...o, ...(at && { at }), ...(o.played && { quiet: true }) }));
});
// a value command: the value at its path, kept in its range
/** @param {string} id @returns {CommandSpec} */
const cmd = id => { const c = spec(id); if (!c) throw new Error('no command ' + id); return c; };
/** @param {CommandSpec} c */
const valueOf = c => { if (!c.value) throw new Error(c.id + ' is not a value command'); return c.value; };
/** @param {CommandSpec} c @param {CommandCtx} ctx @param {CommandArgs} args */
const nodeOf = (c, ctx, args) => S.at(valueOf(c).path(ctx, args));
C.range = (id, args) => {
  const c = cmd(id), v = valueOf(c), ctx = C.ctx();
  /** @type {SchemaBase & {min?: number, max?: number, list?: readonly unknown[]}} */ const n = nodeOf(c, ctx, args || {}) || {};
  return { min: call(v.min, ctx, args, n.min), max: call(v.max, ctx, args, n.max), def: call(v.def, ctx, args, n.def), step: v.step || 1, opts: call(v.opts, ctx, args, n.list) };
};
C.getValue = (id, args) => { const c = cmd(id), ctx = C.ctx(); const v = O.get(ctx.s, valueOf(c).path(ctx, args || {})); return v === undefined ? C.range(id, args).def : v; };
C.setValue = (c, ctx, args) => {
  const cv = valueOf(c), path = cv.path(ctx, args);
  /** @type {SchemaBase & {min?: number, max?: number}} */ const r = nodeOf(c, ctx, args) || {};
  let v = args.value;
  // (a switch may turn without one: its map says to what)
  if (v === undefined && !cv.map) { Host.say('Choose a value for ' + String(call(c.label, ctx, args, '') || c.id)); return false; }
  // (a choice may be said by its word, as it is read: "1 bar" for its place in the list)
  if (typeof v === 'string' && cv.choices && typeof O.get(ctx.s, path) === 'number') {
    const said = v.trim().toLowerCase(), all = call(cv.choices, ctx, args, []), names = all.map((/** @type {unknown} */ x) => String((x == null ? undefined : Reflect.get(Object(x), 'label')) ?? x)), at = names.findIndex((/** @type {string} */ x) => x.toLowerCase() === said);
    if (at < 0) { Host.say(`${v} is not one of them: ${names.join(', ')}`); return false; }
    v = cv.unshow ? cv.unshow(at) : at;
  }
  if (cv.map) v = cv.map(v, ctx, args);
  if (typeof v === 'number' && r.min != null) v = Math.max(r.min, Math.min(Number(r.max), v));
  if (O.equal(O.get(ctx.s, path), v)) return [];
  const extra = cv.also ? cv.also(ctx, args, v) : [], pre = cv.prep ? cv.prep(ctx, args) : [];
  if (extra === false) return []; // (it cannot be that, and was said why)
  return (pre || []).concat([O.set(path, v)], extra || []);
};
// ======================================================================= the command that sets a place in the song
// A place is where in the song a command writes: ['tracks', '$t', 'level'], $name an argument of its own, @track, @pattern, @pad,
// @op and @section what is in front. A value command's comes from its path; a command whose run sets one place says so
// (place: 'tracks.$t.kit.$pad.pan', or a list of them where its arguments choose; toggles: true where it takes no value and turns
// the place over; placeArg where the value is not called value). Read one way it tells what
// a command writes (C.placeOf); the other way, which command sets a place (C.settersOf), so a control drawn from the song's
// shape finds the command it stands for.
/** @type {Record<string, 'track' | 'pattern' | 'pad' | 'op' | 'section'>} */
const FRONT = { tracks: 'track', patterns: 'pattern', kit: 'pad', ops: 'op', sections: 'section' };
/** what is in front where a path leads @param {Path} path @returns {FrontPlace} */
const frontOf = path => {
  /** @type {FrontPlace} */ const at = {}; path.forEach((k, i) => { const f = FRONT[String(k)]; if (f && typeof path[i + 1] === 'number' && (i === 0 || path[0] === 'tracks') && at[f] === undefined) Reflect.set(at, f, path[i + 1]); }); return at; };
// arguments that can be told apart wherever they turn up in a path
/** @param {CommandSpec} c */
const marks = c => {
  /** @type {CommandArgs} */ const a = {}, spec = c.args || {}; Object.keys(spec).forEach((k, i) => { if (k !== 'value') a[k] = /^(int|num)/.test(String(spec[k])) ? 900001 + i : '$' + k; }); return a; };
/** a value command's path with its arguments' names in it, as things are now in front; null when it cannot be told @param {CommandSpec} c @param {CommandCtx} ctx @returns {(string | number)[] | null} */
const markedPath = (c, ctx) => {
  const a = marks(c), names = new Map(Object.entries(a).filter(([, v]) => typeof v === 'number').map(([k, v]) => [v, '$' + k]));
  try { const p = valueOf(c).path(ctx, a); return Array.isArray(p) && p.length && p.every(k => k != null) ? p.map(k => names.get(k) || k) : null; } catch (e) { return null; }
};
/** @param {CommandSpec} c @returns {string[]} */
const placesOf = c => Array.isArray(c.place) ? c.place : c.place ? [c.place] : [];
/** the places a command sets, as things are now in front @param {CommandSpec} c @param {CommandCtx} ctx @returns {(string | number)[][]} */
const placesNow = (c, ctx) => { if (!c.place) { const p = c.value ? markedPath(c, ctx) : null; return p ? [p] : []; } return placesOf(c).map(w => w.split('.').map(k => k === '@track' ? ctx.t : k === '@pattern' ? ctx.p : k === '@pad' ? U.pad : k === '@op' ? U.op : k === '@section' ? U.arrange.at | 0 : /^\d+$/.test(k) ? +k : k)); };
C.markedPath = id => markedPath(cmd(id), C.ctx());
/** may C set PATH? A file that waits is run only for a command that may: its places are known from its words, or from what it has set
 * (sets, by tools/later.mjs: # a number, * any one name, ** whatever comes after) @param {CommandSpec} c @param {Path} path */
const may = (c, path) => !later?.waits(c.id) || (c.sets ? c.sets.split(' ') : placesOf(c)).some((/** @type {string} */ w) => {
  const k = w.split('.'), open = k[k.length - 1] === '**'; if (open) k.pop();
  return (open ? path.length >= k.length : path.length === k.length) && k.every((x, i) => x === '*' || x[0] === '$' || (typeof path[i] === 'number' ? x === '#' || x[0] === '@' || x === String(path[i]) : x === path[i]));
});
C.placeOf = id => { const c = cmd(id); if (c.place) return placesOf(c); const p = placesNow(c, C.ctx())[0]; if (!p) return []; const at = C.front(); return [p.map((k, i) => { const f = typeof k === 'number' ? FRONT[String(p[i - 1])] : null; return f && at[f] === k ? '@' + f : k; }).join('.')]; };
/** @type {Map<string, string[]>} the commands worth asking for a shape of place */
const byShape = new Map();
C.settersOf = (path, value) => withFront(frontOf(path), () => {
  const ctx = C.ctx(), shape = path.map(k => typeof k === 'number' ? '#' : k).join('.') + '|' + ctx.tr.mode, at = frontOf(path), fit = (/** @type {CommandSpec} */ c) => {
    next: for (const p of placesNow(c, ctx)) {
      if (p.length !== path.length) continue;
      /** @type {CommandArgs} */ const args = {};
      for (let i = 0; i < p.length; ++i) { const k = p[i], v = path[i]; if (typeof k === 'string' && k[0] === '$') { const n = k.slice(1); if (args[n] !== undefined && args[n] !== v) continue next; args[n] = v; } else if (k !== v) continue next; }
      return args;
    }
    return null;
  };
  let ids = byShape.get(shape);
  if (!ids) { ids = C.all().filter(c => (c.place || c.sets || c.value) && c.scope !== 'ui' && may(c, path) && fit(c)).map(c => c.id); if (ids.length) byShape.set(shape, ids); }
  /** @type {[string, CommandArgs, FrontPlace][]} */ const out = [];
  for (const id of ids) {
    const c = cmd(id), args = fit(c); if (!args) continue;
    if (c.toggles) { if (!c.on || !!c.on(ctx, args) === !!value) continue; } else args[c.placeArg || 'value'] = value;
    if (!C.checkArgs(id, args).length && C.when(id, args, ctx)) out.push([id, args, at]);
  }
  return out;
});

// the options a kit control takes for a command
C.bind = (id, args = {}, extra) => { // (no extra: nothing added)
  const c = cmd(id);
  const cv = c.value, cget = c.get;
  /** @type {Partial<CommandRange>} */
  const r = cv ? C.range(id, args) : {};
  // (a command with a get and opts of its own: the control picks by place in the list, the command takes the item's value)
  const copts = !cv && c.opts ? c.opts(C.ctx(), args) : null, valued = !!copts && copts.some((o) => o && typeof o === 'object' && 'value' in o);
  const get = cv ? () => { const v = C.getValue(id, args); return cv.show ? cv.show(v) : v; } : cget ? (valued ? () => C.describe(id, args).value : () => cget(C.ctx(), args)) : () => 0;
  const A = window.S88App, dest = A && A.destFor ? A.destFor(id, args) : null; // (what a route or a lane can move: right-click it)
  // (a value control: can it run with the value it has now; one that takes a number from a list and has no get of its
  // own: the control asks, with the number it shows)
  /** @type {boolean | undefined} */
  let disabled; if (c.when && (cv || cget)) { let cur; try { cur = cv ? C.getValue(id, args) : cget ? cget(C.ctx(), args) : undefined; } catch (e) { cur = undefined; } disabled = !C.can(id, cur === undefined ? args : Object.assign({}, args, { value: cur })); }
  return Object.assign({ cmd: id, args, dest, disabled, tip: C.tipOf(id, args), label: c.short != null ? call(c.short, C.ctx(), args, undefined) : undefined, get,
    // (a bar dragged: its many sets one undo step, a command that runs as one that sets a value. A value command merges by itself)
    set: (/** @type {unknown} */ v) => { const g = cv ? null : Host.gesture(); return valued ? C.act(id, args, v) : C.exec(id, Object.assign({}, args, { value: cv && cv.unshow ? cv.unshow(v) : v }), g ? { merge: g + ':' + id + ':' + JSON.stringify(args) } : {}); },
    min: r.min != null ? r.min : c.range && c.range.min, max: r.max != null ? r.max : c.range && c.range.max, def: r.def != null ? r.def : c.range && c.range.def, step: r.step != null && cv ? r.step : (c.range && c.range.step) || r.step,
    art: c.art ? c.art(C.ctx(), args) : undefined, // (what it does, as a moving picture: docs/HIG.md 9)
    fmt: cv && (cv.fmtOf ? cv.fmtOf(C.ctx(), args) : cv.fmt), opts: cv && cv.choices ? cv.choices(C.ctx(), args) : copts || undefined }, extra);
};
// ======================================================================= a control, for any surface (spec 48)
// Everything a surface needs to show one command with its arguments, as data: no drawing. The
// page makes a button, a slider or a list of it; a phone's native app
// a UIButton, a UISlider or a picker. kind: 'action' (run it), 'toggle' (on: lit or not), 'number' (min..max by step),
// 'choice' (opts, by index), 'text' (a line typed), 'ask' (it asks for its answer: a prompt). value is the value now and
// shown the way it reads; enabled, and why not in words when not; needs, what it needs, in words.
/** the kind alone, for one who asks it of every command there is: nothing is named, and nobody is asked whether it can run now */
/** @template T, D @param {() => T} f @param {D} d */
const tryValue = (f, d) => { try { return f(); } catch { return d; } };
/** @type {Partial<CommandRange>} */ const emptyRange = {};
C.kindOf = (id, args = {}) => {
  const c = cmd(id), ctx = C.ctx(), cv = c.value, safe = tryValue;
  if (cv) {
    const opts = cv.choices ? safe(() => cv.choices?.(ctx, args), null) : safe(() => C.range(id, args), emptyRange).opts;
    if (opts && opts.length) return 'choice';
    const r = safe(() => C.range(id, args), emptyRange), v = safe(() => C.getValue(id, args), r.def);
    return typeof (cv.show ? cv.show(v) : v) === 'string' ? 'text' : 'number';
  }
  if (c.get && c.args && c.args.value) return c.opts && safe(() => c.opts?.(ctx, args), null)?.length ? 'choice' : /^str/.test(c.args.value) ? 'text' : 'number';
  return c.on ? 'toggle' : c.prompt ? 'ask' : 'action';
};
// All branches set kind and enabled before the descriptor leaves the registry.
/** @param {Omit<ControlDesc, 'kind' | 'enabled'> & Partial<Pick<ControlDesc, 'kind' | 'enabled'>>} d @returns {d is ControlDesc} */
const complete = d => d.kind !== undefined && d.enabled !== undefined;
C.describe = (id, args = {}, at) => {
  if (at) return withFront(at, () => C.describe(id, args)); // (as it stands for another track, pad or layer than the one in front)
  const c = cmd(id), ctx = C.ctx(), cv = c.value;
  const safe = tryValue;
  /** @type {Omit<ControlDesc, 'kind' | 'enabled'> & Partial<Pick<ControlDesc, 'kind' | 'enabled'>>} */
  const d = { id, args, label: safe(() => call(c.label, ctx, args, ''), id), short: c.short != null ? safe(() => call(c.short, ctx, args), undefined) : undefined,
    icon: safe(() => call(c.icon, ctx, args), undefined), tip: safe(() => C.tipOf(id, args), ''), keys: c.keys || [], page: c.scope ?? 'global' };
  /** the value itself, where the surface is told only its place @type {unknown} */
  let choice;
  if (cv) {
    const r = safe(() => C.range(id, args), emptyRange), v = safe(() => C.getValue(id, args), r.def), shown = cv.show ? cv.show(v) : v;
    const opts = cv.choices ? safe(() => cv.choices?.(ctx, args), null) : r.opts;
    const name = (/** @type {unknown} */ o) => o && typeof o === 'object' ? Reflect.get(o, 'label') : String(o), fmt = cv.fmtOf ? safe(() => cv.fmtOf?.(ctx, args), null) : cv.fmt; // (fmtOf: a command of many values, each its own way to read)
    Object.assign(d, { value: shown, def: r.def });
    if (opts && opts.length) Object.assign(d, { kind: 'choice', opts: opts.map(name), text: name(opts[shown | 0]) || String(shown) });
    else if (typeof shown === 'string') Object.assign(d, { kind: 'text', text: shown });
    else Object.assign(d, { kind: 'number', min: r.min, max: r.max, step: r.step, text: fmt ? safe(() => fmt(shown), String(shown)) : String(shown) });
  } else if (c.get && c.args && c.args.value) {
    // a command with a get of its own: its choices (opts; an item {label, value} where the value is not its place) or
    // its range (range: {min, max, step, def}); a choice's value is its place in opts, the way a surface lists them
    const v = safe(() => c.get?.(ctx, args), ''), opts = c.opts ? safe(() => c.opts?.(ctx, args), null) : null;
    if (opts && opts.length) {
      const at = opts.findIndex((o) => o && typeof o === 'object' && 'value' in o ? o.value === v : false), k = at >= 0 ? at : Number(v) | 0;
      if (at >= 0) choice = v; // The surface wants the position, but the command's guard takes the item's underlying value.
      Object.assign(d, { kind: 'choice', value: k, opts: opts.map((o) => o && typeof o === 'object' ? Reflect.get(o, 'label') : String(o)), text: (opts[k] && typeof opts[k] === 'object' ? Reflect.get(opts[k], 'label') : opts[k]) || String(v) });
    } else Object.assign(d, { kind: /^str/.test(c.args.value) ? 'text' : 'number', value: v, text: String(v) }, c.range || {});
  } else if (c.on) Object.assign(d, { kind: 'toggle', on: !!safe(() => c.on?.(ctx, args), false) });
  else Object.assign(d, { kind: c.prompt ? 'ask' : 'action' });
  const cur = d.value === undefined ? args : Object.assign({}, args, { value: choice ?? d.value });
  d.enabled = C.when(id, cur, ctx);
  if (!complete(d)) throw new Error(id);
  if (!d.enabled) d.why = C.whyNot(id, cur) || C.needsOf(id).join(', ');
  return d;
};
// ======================================================================= the whole graph, to be read (docs/GRAPH.md)
// What an argument is, in words and as a range, by its name: 'scene.prog.k' for one command's, 'scene.k' for a family's, 'k' for any.
// { tip, min, max, step, unit, choices, of } each a value or a function of (ctx, args); of: what an index counts, 'tracks'
// (ui/os/app/args.js holds the shared ones; a page's own commands add theirs with C.about)
/** @type {Map<string, CommandArgAbout | undefined>} */ const ABOUT = new Map();
C.about = table => { counts.clear(); for (const k in table) ABOUT.set(k, table[k]); };
const aboutOf = (/** @type {string} */ id, /** @type {string} */ k) => { later?.about(); const w = id.split('.'); for (let i = w.length; i >= 0; i--) { const x = ABOUT.get(w.slice(0, i).concat(k).join('.')); if (x) return x; } return null; };
C.aboutArg = aboutOf;
/** @type {S88CApi['argsOf']} */
C.argsOf = (id, args = {}, o = {}) => {
  const c = cmd(id), ctx = C.ctx(), safe = /** @template T @param {() => T} f */ f => { try { return f(); } catch (e) { return undefined; } };
  /** @type {Record<string, string>} */ const spec = Object.assign({}, c.args);
  if (c.value && !spec.value) spec.value = 'any'; if (c.prompt && !spec.value) spec.value = 'str';
  return Object.entries(spec).map(([name, type]) => {
    /** @type {CommandArg} */ const x = { name, word: C.wordOf ? C.wordOf(id, name) : name, type: type.replace(/\?$/, ''), optional: /\?$/.test(type) || undefined }, about = aboutOf(id, name);
    if (about) for (const [k, v] of Object.entries(about)) { if (o.now === false && k !== 'tip' && k !== 'choices' && typeof v === 'function') continue; const y = safe(() => call(v, ctx, args)); if (y != null) Reflect.set(x, k, y); }
    if (name === 'value' && (c.value || c.get || c.range)) {
      /** @type {Partial<ControlDesc>} */ const d = safe(() => C.describe(id, args)) || {}, cd = c;
      if (cd.value) x.type = typeof safe(() => C.getValue(id, args)) === 'string' ? 'str' : 'num';
      const cv = cd.value, raw = cv && cv.choices ? safe(() => cv.choices?.(ctx, args)) : cv ? safe(() => C.range(id, args).opts) : cd.opts ? safe(() => c.opts?.(ctx, args)) : null;
      // (a choice as the command takes it: a word, or its place in the list)
      if (raw && raw.length) x.choices = raw.map((o, i) => { const l = o && typeof o === 'object' ? Reflect.get(o, 'label') : String(o); return { value: cv ? (cv.unshow ? safe(() => cv.unshow?.(i)) : x.type === 'str' ? l : i) : o && typeof o === 'object' && 'value' in o ? o.value : i, label: l }; });
      else for (const k of /** @type {const} */ (['min', 'max', 'step'])) if (d[k] != null && x[k] == null) x[k] = d[k];
      const now = safe(() => (cv ? C.getValue(id, args) : cd.get ? c.get?.(ctx, args) : undefined)); if (o.now !== false && now !== undefined && (typeof now !== 'object' || now === null)) x.now = now;
      if (d.def != null && typeof d.def !== 'object') x.def = d.def;
      if (!x.unit && d.kind === 'number' && typeof d.text === 'string') { const u = /^[-+]?[\d.,]+\s*(dB|Hz|kHz|ms|s|%|st|ct|BPM|bpm|\u00b0)$/.exec(d.text.trim()); if (u && u[1]) x.unit = u[1]; }
    }
    return x;
  });
};
// (a command that must be told something is shown as an example of it would be: the walk's own arguments, the same each time)
const exampleOf = (/** @type {CommandSpec} */ c) => { if (!c.gen || !Object.entries(c.args || {}).some(([k, t]) => k !== 'value' && !/\?$/.test(t))) return null; let n = 7; try { return c.gen(C.ctx(), () => { n = (n * 16807) % 2147483647; return n / 2147483647; }); } catch (e) { return null; } };
/** one command, whole: what it is, what it takes, what it writes, and (now) its value and whether it can run @type {S88CApi['info']} */
C.info = (id, given, o = {}) => {
  const c = cmd(id), args = given || exampleOf(c) || {}, d = C.describe(id, args), writes = c.value && c.writes
    ? [...new Set([...C.placeOf(id), ...c.writes])]
    : c.writes || (c.value || c.place ? C.placeOf(id) : undefined);
  /** @type {CommandInfo} */ const x = { id, family: id.split('.')[0] ?? '', page: c.scope ?? 'global', kind: d.kind, label: d.label, tip: d.tip, icon: d.icon, keys: d.keys.length ? d.keys : undefined, example: given || !Object.keys(args).length ? undefined : args, args: C.argsOf(id, args, o),
    writes, menu: window.S88Menu ? window.S88Menu.of(id) : undefined, needs: C.needsOf(id).length ? C.needsOf(id) : undefined, asks: c.confirm ? 'confirm' : c.prompt ? 'prompt' : undefined, screen: c.screen };
  if (o.now !== false) Object.assign(x, { value: d.value, text: d.text, on: d.on, enabled: d.enabled, why: d.why });
  for (const k in x) if (Reflect.get(x, k) === undefined) Reflect.deleteProperty(x, k);
  return x;
};
/** the map: every command, or those of a page, a family or whose id, name or words match @type {S88CApi['map']} */
C.map = (o = {}) => {
  if (o.goal) return o.goal.actions.map(a=>C.goals.describe(a));
  const q = String(o.match || '').toLowerCase().trim();
  return C.all().filter(c => (!o.family || c.id.split('.')[0] === o.family) && (!o.page || c.scope === o.page) && (o.screen !== false || !(c).screen))
    .map(c => C.info(c.id, undefined, { now: o.now })).filter(x => !q || (x.id + ' ' + x.label + ' ' + x.tip).toLowerCase().includes(q));
};
// Compatibility for existing SDK clients.
C.graph = C.map;
// and to act on it: run it, with a value for a value control (what a surface's control gives back)
C.act = (id, args = {}, value, o) => {
  const c = cmd(id); if (value === undefined) return C.exec(id, args, o);
  let v = value;
  if (c.value && c.value.unshow) v = c.value.unshow(v);
  else if (!c.value && c.opts) { const o = (c.opts(C.ctx(), args) || [])[v | 0]; if (o && typeof o === 'object' && 'value' in o) v = o.value; } // (a choice: its place, to its value)
  return C.exec(id, Object.assign({}, args, { value: v }), o);
};
C.buttonOpts = (id, args) => {
  const c = cmd(id);
  const ctx = C.ctx();
  return { label: c.short != null ? call(c.short, ctx, args) : undefined, icon: call(c.icon, ctx, args), tip: C.tipOf(id, args), on: c.on ? !!c.on(ctx, args || {}) : undefined,
    disabled: c.when ? !C.can(id, args) : false, click: () => C.exec(id, args) };
};
C.itemOpts = (id, args) => { const c = cmd(id), ctx = C.ctx(), off = !C.can(id, args); return { label: call(c.label, ctx, args), icon: call(c.icon, ctx, args), tip: off ? C.ghostTip(id, args) : C.tipOf(id, args), disabled: off }; };

// ======================================================================= keys
/** @type {S88CApi['keyOf']} */
const keyOf = e => {
  let k = e.key === ' ' ? 'space' : String(e.key || '').toLowerCase();
  if (e.altKey && e.code) {
    const m = /^(?:Digit([0-9])|Key([A-Z]))$/.exec(e.code);
    if (m) k = (m[1] || m[2] || '').toLowerCase();
  }
  if (k === 'arrowleft') k = 'left'; if (k === 'arrowright') k = 'right'; if (k === 'arrowup') k = 'up'; if (k === 'arrowdown') k = 'down';
  if (k === 'escape') k = 'esc';
  return (e.metaKey || e.ctrlKey ? 'cmd+' : '') + (e.altKey ? 'alt+' : '') + (e.shiftKey && k.length > 1 && k !== 'space' ? 'shift+' : e.shiftKey && (e.metaKey || e.ctrlKey) ? 'shift+' : '') + k;
};
C.keyOf = keyOf;
// the command a key runs here: the page's first, then the everywhere ones
C.forKey = (key, page = U.page) => {
  const ctx = C.ctx();
  return engine.forKey(key, page === 'global' ? '' : page, e => { const c = e.command.own; return !c.when || C.when(c.id, c.keyArgs ? c.keyArgs(ctx, key) : {}, ctx); })?.command.own ?? null;
};
C.key = e => {
  if (!M.song || !M.song.tracks) return false; // still starting (or the start failed): no commands yet
  const key = keyOf(e), c = C.forKey(key); if (!c) return false;
  C.exec(c.id, c.keyArgs ? c.keyArgs(C.ctx(), key, e) : {}); return true;
};
// two commands in force at once on one key: a page's and an everywhere one is a shadow (the page's wins) only when the
// page's says so; two of one scope never
C.collisions = () => engine.clashes().map(f => f.at + ': ' + f.found);
// the lint: every command has a label, a tooltip, an icon or the reason it has none
C.lint = () => {
  /** @type {string[]} */
  const out = [];
  for (const c of C.all().map(whole)) {
    if (!c) continue;
    if (!c.label) out.push(c.id + ': no label');
    if (!c.tip) out.push(c.id + ': no tooltip');
    if (!c.icon && !c.noIcon) out.push(c.id + ': no icon (or noIcon: why)');
    if (!c.run && !c.value && c.scope !== 'ui') out.push(c.id + ': does nothing');
    if (!c.gen && c.scope !== 'ui' && !(typeof c.noGen === 'string' && c.noGen.trim())) out.push(c.id + ': no gen (the walk cannot reach it)');
    if (!c.args) out.push(c.id + ': no args (declare what it takes: {} for nothing)');
    else for (const k in c.args) for (const x of (c.args[k] ?? '').replace(/\?$/, '').split('|')) if (!TYPES[x]) out.push(c.id + ': ' + k + ' has no type ' + x);
    for (const r of c.requires || []) if (!needOf(r.replace(/^!/, ''))) out.push(c.id + ': needs ' + r + ', no such need (C.need)');
    if (c.requires && !Array.isArray(c.requires)) out.push(c.id + ': requires is a list of needs');
    if (c.writes && !Array.isArray(c.writes)) out.push(c.id + ': writes is a list of places in the song');
    else for (const w of c.writes || []) if (!placeOk(w)) out.push(c.id + ': writes ' + w + ', not a place in the song');
    if (c.value && !c.value.prep && !c.value.also && c.writes) out.push(c.id + ': a value command writes its value\'s path (no writes)');
  }
  return out;
};

})();

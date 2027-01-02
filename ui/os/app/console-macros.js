// The console and the Scripts shelf record the same SPL. Keep the commands
// until Stop, so an undo can take back even the last part of a turn.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, K = A.consoleParts, P = window.S88Spl;
const M = window.S88, D = window.S88Doc, own = window.S88Scripts, Host = window.S88Host;
const msg = /** @type {any} */ (window).S88L10n.t;
const steps = /** @type {MacroStep[]} */ ([]);
const undone = new WeakSet();
let name = '', running = false, overflow = false, expanding = false;
/** @typedef {FrontState & { id: number }} Start */
/** @type {Start | undefined} */
let start;
/** @type {(() => void) | undefined} */
let off;
const kept = () => steps.filter(s => !s.op || !undone.has(s.op));
A.macroNames = () => own.all();
A.macroSource = key => own.get(key);
A.macroRecording = () => start ? ['REC', name, compact().length].filter(x => x !== '').join(' ') : '';

/** @type {S88DocApi['listeners'][number]} */
const history = (why, ops, recorded) => {
  if (why === 'undo') for (const op of recorded) undone.add(op);
  if (why === 'redo') for (const op of ops) undone.delete(op);
};
function clear() {
  if (off) { off(); D.listeners.splice(D.listeners.indexOf(history), 1); }
  off = start = undefined;
  steps.length = 0;
  overflow = false;
  name = '';
  own.recording = false;
}
K.reset.push(clear);

// No playback, navigation, file operations, pasted text or recorder commands.
// The old video recorder also keeps a setting made at its current value.
const skip = /^(?:macro|edit|console|spl|file|files|disk|transport|go|view|menu|pointer|play|library|init|keys)\./;
const picture = /^(video\.(set|route)|motion\.(pose|key)|loss\.(set|send|dry))$/;
const fields = /^(value|v|amount|bars|hits|every|bpm|by|dn|dl|ds)$/;
const clipCmd = /^(?:clip|audio|comp)\./;
/** @param {CommandAsked} q */
function record(q) {
  const { command: id, front, tracks, step } = q;
  if (!start || !front || !tracks || running || !q.ok || skip.test(id)) return;
  const spec = C.get(id), legacy = picture.test(id);
  if (!spec || spec.goes || (spec.prompt && id !== 'track.rename' && id !== 'song.name') || spec.confirm || /^song\.(load|put|init)$/.test(id)) return;
  if (!legacy && (!q.changed || !step)) return;
  // Resolve song.edit ops through C.settersOf where possible, or emit clean song.edit ops for the rest.
  if (id === 'song.edit' && !expanding && Array.isArray(q.args?.ops) && q.args.ops.length) {
    expanding = true;
    try {
      const unresolved = [];
      for (const op of q.args.ops) {
        if (op && op.op === 'set' && Array.isArray(op.path)) {
          const setter = C.settersOf(op.path, op.value).find(([sid]) => sid !== 'song.edit' && !skip.test(sid) && !C.get(sid)?.goes && !C.get(sid)?.confirm);
          if (setter) {
            const [sid, sargs, sfront] = setter;
            record({ ...q, command: sid, args: sargs, front: { ...front, ...sfront }, step: { ...op } });
            continue;
          }
        }
        if (op && typeof op === 'object') unresolved.push(A.clone(op));
      }
      if (unresolved.length) {
        const cleanArgs = { ops: unresolved, ...(q.args.label ? { label: String(q.args.label) } : {}) };
        if (steps.length < 10000) {
          if (step) D.noted.add(step);
          steps.push({ id: 'song.edit', args: cleanArgs, op: step, front, tracks, target: '', types: C.argsOf('song.edit', cleanArgs), count: 1 });
        } else overflow = true;
      }
    } finally { expanding = false; }
    return;
  }
  const args = { ...q.args };
  if ((id === 'track.duplicate' || id === 'track.remove') && args.t == null) args.t = front.track;
  if (id === 'insert.add' || id === 'insert.program') args.slot = A.U.mix.slot;
  if (id === 'drum.hit' && args.on == null) {
    const p = M.song.tracks[front.track]?.patterns[front.pattern ?? 0];
    args.on = p?.notes.some(n => n.s === args.s && n.n === args.pad);
  }
  for (const k in args) {
    if (args[k] === undefined) delete args[k];
    else if (typeof args[k] === 'function') return;
  }
  if (steps.length >= 10000) { overflow = true; return; }
  const at = /^motion\.(pose|key)$/.test(id) ? A.motion.at(M.song) : undefined;
  const types = C.argsOf(id, args);
  const control = types.find(x => fields.test(x.name) &&
    !x.of && (typeof args[x.name] === 'number' || typeof args[x.name] === 'boolean' || !!(x.choices && x.choices.length)));
  // Sidechain choices include every pad of every kit and change order with
  // the tracks. SPL accepts the same names as the choice on the desk.
  if (id === 'insert.key' && args.value > 0) {
    const choice = A.keyChoices(M.song, args)[args.value];
    if (choice) args.value = choice.label;
  }
  // Only absolute settings replace one another. Two nudges add up.
  const turn = control && typeof args[control.name] === 'number' && !/^(by|dn|ds|dl)$/.test(control.name) &&
    !/^(note\.(chord|arp)|sel\.humanize|section\.add)$/.test(id) ||
    legacy || id === 'note.edit';
  const fixed = Object.entries(args).filter(([k]) => k !== control?.name &&
    !(legacy && /^(value|x|y)$/.test(k)) && !(id === 'note.edit' && k !== 'i'));
  const target = turn ? JSON.stringify([id, front.track, front.pattern, front.pad, front.op,
    id.startsWith('sel.') ? front.notes : null, at, fixed.sort()]) : '';
  // A removed or replaced effect cannot tell us what this knob was at Stop.
  let label;
  if (control && !legacy && (!control.choices || typeof args[control.name] === 'boolean' || typeof args[control.name] === 'number' || typeof args[control.name] === 'string')) {
    const tr = M.song.tracks[front.track], d = C.describe(id, args);
    label = typeof spec.short === 'function' ? d.short || d.label : d.label;
    if (id === 'patch.value' && tr) label = window.S88Settings.patchLabel(args.key,
      tr.mode === 3 ? tr.kit?.[front.pad] : tr.patch);
    if (id.startsWith('insert.')) {
      const x = A.insList(M.song, args)[args.slot];
      const param = x && id === 'insert.param' ? window.S88D.insertParams(x, M.song)[args.k] : undefined;
      label = [...new Set([x?.type, param?.label || label])].filter(Boolean).join(' ');
      if (param) {
        control.min = param.min ?? control.min;
        control.max = param.max ?? control.max;
      }
    }
  }
  const added = M.song.tracks.length > tracks.length ?
    D.whos().find(t => !tracks.some(w => w.id === t.id))?.id : undefined;
  const now = id.startsWith('sel.') ? C.front() : undefined;
  const after = now?.track === front.track && now.pattern === front.pattern ? now.notes : undefined;
  if (step) D.noted.add(step);
  steps.push({ id, args: A.clone(args), op: step, front, tracks, added, after, at, target, types, control, label, count: 1 });
}

function compact() {
  const out = /** @type {MacroStep[]} */ ([]);
  for (const s of kept()) {
    const last = out.at(-1);
    if (s.target && last?.target === s.target) {
      const args = s.id === 'note.edit' ? { ...last.args, ...s.args } : s.args;
      out[out.length - 1] = { ...s, args, count: last.count + 1 };
    } else out.push(s);
  }
  return out;
}

// A question is an ordinary SPL control (slider, choice, or toggle). A hand can
// answer it in Script, or a caller can supply its key in here.values.
A.macroQuestions = src => {
  const script = P.parse(src);
  if (!script.ok || !script.uses?.includes('controls')) return [];
  /** @type {MacroQuestion[]} */
  const out = [];
  /** @param {unknown} x @returns {string | number | boolean | undefined} */
  const lit = x => {
    if (!x || typeof x !== 'object') return undefined;
    const k = Reflect.get(x, 'k');
    if (k === 'neg') {
      const a = Reflect.get(x, 'a');
      if (a && typeof a === 'object' && Reflect.get(a, 'k') === 'lit') {
        const v = Reflect.get(a, 'v');
        return typeof v === 'number' ? -v : undefined;
      }
      return undefined;
    }
    if (k === 'lit') {
      const v = Reflect.get(x, 'v');
      return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : undefined;
    }
    return undefined;
  };
  for (const line of script.prog || []) {
    if (line.k !== 'let' || !line.e || line.e.k !== 'call') continue;
    const fn = line.e.f, args = line.e.args || [];
    if (fn === 'slider') {
      const [key, label, low, high, value] = args.map(lit);
      if (typeof key === 'string' && typeof label === 'string' && typeof low === 'number' && typeof high === 'number' && typeof value === 'number' && Number.isFinite(low) && Number.isFinite(high) && Number.isFinite(value))
        out.push({ kind: 'slider', key, label, low, high, value });
    } else if (fn === 'choice') {
      const key = lit(args[0]), label = lit(args[1]), optNode = args[2], value = lit(args[3]);
      /** @type {(string | number | boolean)[] | null} */
      const options = optNode && typeof optNode === 'object' && Reflect.get(optNode, 'k') === 'list' && Array.isArray(Reflect.get(optNode, 'items'))
        ? Reflect.get(optNode, 'items').map(lit).filter((/** @type {string | number | boolean | undefined} */ v) => v !== undefined)
        : null;
      if (typeof key === 'string' && typeof label === 'string' && options?.length && typeof value === 'number' && Number.isFinite(value))
        out.push({ kind: 'choice', key, label, options, low: 0, high: options.length - 1, value });
    } else if (fn === 'toggle') {
      const key = lit(args[0]), label = lit(args[1]), value = lit(args[2]);
      if (typeof key === 'string' && typeof label === 'string' && (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))))
        out.push({ kind: 'toggle', key, label, value: Boolean(value) });
    }
  }
  return out;
};

/** @param {MacroStep[]} edits */
function questions(edits) {
  const rank = (/** @type {MacroStep} */ s) => {
    const c = s.control;
    if (!c) return 0;
    const v = s.args[c.name];
    if (typeof v === 'number' && !c.choices) return 3;
    if (c.choices?.length && s.id !== 'insert.key') return 2;
    if (typeof v === 'boolean') return 1;
    return 0;
  };
  const best = edits.filter(s => rank(s) > 0 && !picture.test(s.id))
    .sort((a, b) => (b.count - a.count) || (rank(b) - rank(a))).slice(0, 3);
  const lines = best.length ? ['use "controls"'] : [];
  const answers = new Map();
  for (const s of best) {
    const c = /** @type {CommandArg} */ (s.control), v = s.args[c.name];
    const key = s.id.split('.').pop() + (answers.size + 1);
    const label = window.S88Settings.nice(s.label || s.id);
    if (typeof v === 'boolean') {
      lines.push('let ' + key + ' = choice(' + [key, label, ['Off', 'On'], v ? 1 : 0].map(x => JSON.stringify(x)).join(', ') + ')');
      answers.set(s, '(' + key + '.value == 1)');
    } else if (c.choices?.length) {
      /** @param {unknown} o */
      const labelOfChoice = o => String(o && typeof o === 'object' ? (Reflect.get(o, 'label') ?? Reflect.get(o, 'name') ?? Reflect.get(o, 'value')) : o);
      /** @param {unknown} o */
      const valOfChoice = o => (o && typeof o === 'object' && 'value' in o ? Reflect.get(o, 'value') : o);
      const opts = c.choices.map(labelOfChoice);
      const vals = c.choices.map(valOfChoice);
      let idx = typeof v === 'string' ? opts.findIndex(o => o.toLowerCase() === v.toLowerCase()) : vals.indexOf(v);
      if (idx < 0 && typeof v === 'number' && v >= 0 && v < opts.length) idx = Math.round(v);
      if (idx < 0) continue;
      lines.push('let ' + key + ' = choice(' + [key, label, opts, idx].map(x => JSON.stringify(x)).join(', ') + ')');
      const sequential = vals.every((x, i) => x === i);
      answers.set(s, typeof v === 'string' ? key + '.selected' : sequential ? key + '.value' : key + '.selected');
    } else {
      const args = [key, label, Math.min(c.min ?? 0, v), Math.max(c.max ?? 100, v), v];
      lines.push('let ' + key + ' = slider(' + args.map(x => JSON.stringify(x)).join(', ') + ')');
      answers.set(s, key + '.value');
    }
  }
  return { lines, answers };
}

/** A command either names the track or acts on the one in front. A whole
 * list operation (move, remove) has no track subscript. @param {MacroStep} s */
function implicit(s) {
  return !s.types.some(x => x.of === 'tracks' && s.args[x.name] != null) &&
    s.op?.path[0] === 'tracks' && s.op.path[1] === s.front.track;
}

/** Record may be pressed before picking a single existing track. A track
 * created by the script can never be the caller's choice.
 * @param {Start} from @param {MacroStep[]} edits */
function chosenFirst(from, edits) {
  /** @type {Set<number>} */ const on = new Set();
  for (const s of edits) {
    if (s.added != null || /^track\.(move|remove)$/.test(s.id)) return from;
    if (implicit(s)) on.add(s.tracks[s.front.track].id);
    if (s.id === 'song.edit' && Array.isArray(s.args.ops)) {
      for (const op of s.args.ops) {
        if (op && Array.isArray(op.path) && op.path[0] === 'tracks' && typeof op.path[1] === 'number') {
          const tr = s.tracks[op.path[1]];
          if (tr) on.add(tr.id);
        }
      }
    }
    for (const x of s.types) if (x.of === 'tracks' && s.tracks[s.args[x.name]])
      on.add(s.tracks[s.args[x.name]].id);
  }
  return on.size === 1 && !on.has(from.id) ? { ...from, id: [...on][0], notes: [] } : from;
}

/** @param {Start} from */
function source(from) {
  const edits = compact(), { lines, answers } = questions(edits), first = chosenFirst(from, edits);
  const body = /** @type {string[]} */ ([]);
  // Only scripts that reorder tracks need to follow identities at run time.
  // The numbers themselves belong to the open document and never go in SPL.
  const shifts = edits.some(s => /^track\.(move|remove|dup)$/.test(s.id));
  const refs = new Map([[first.id, 'chosen']]);
  /** @type {Map<number, number>} */ const chains = new Map();
  let aim = '', selected = '', needsNotes = false, needsTrack = false, needsClip = false, needsComp = false;
  for (const s of edits) {
    const { id, args, front, types, tracks } = s;
    const track = (/** @type {number} */ i) => {
      const ref = refs.get(tracks[i].id);
      if (!ref) return 'here.tracks[' + JSON.stringify(tracks[i].name) + ']';
      if (ref === 'chosen') needsTrack = true;
      return shifts ? 'index(here.trackIds, ' + ref + ')' : ref;
    };
    const picked = tracks[front.track].id === first.id && front.pattern === first.pattern && first.notes.length;
    const note = (/** @type {number} */ i) => {
      const n = picked ? first.notes.indexOf(i) : -1;
      if (n < 0) return String(i);
      needsNotes = true;
      return 'chosen_notes[' + n + ']';
    };
    const indices = (/** @type {number[]} */ a) => {
      if (picked && a.length === first.notes.length && a.every((v, i) => first.notes[i] === v)) {
        needsNotes = true;
        return 'chosen_notes';
      }
      return '[' + a.map(note).join(', ') + ']';
    };
    const to = implicit(s) ? track(front.track) : '';
    if (to !== aim) {
      aim = to;
      if (to) body.push('track.select track=' + to);
      selected = '';
    }
    if (to && s.op?.path[2] === 'kit' && args.pad == null)
      body.push('pad.select track=' + to + ' pad=' + s.op.path[3]);
    if (id.startsWith('sel.') && id !== 'sel.paste') {
      // Duplication selects the copies. Leave that selection in place when
      // the next command used it, even if the caller has more notes.
      if (JSON.stringify(front.notes) !== selected) body.push('sel.set notes=' + indices(front.notes));
      selected = JSON.stringify(s.after ?? front.notes);
    } else selected = '';
    if (s.at != null) body.push('motion.at value=' + s.at);

    // An appended chain follows existing effects. A hole filled in the
    // middle, or a slot edited before the first append, keeps its address.
    const owner = id.startsWith('insert.') && args.pad == null && args.g == null && args.loss == null ?
      tracks[args.t] : undefined;
    if (owner && (id === 'insert.add' || id === 'insert.program') && args.slot === owner.slots &&
        !chains.has(owner.id)) chains.set(owner.id, owner.slots);
    const base = owner && chains.get(owner.id);
    const words = [id];
    const isClip = clipCmd.test(id);
    let wroteClip = false;
    for (const [k, v] of Object.entries(args)) {
      const of = types.find(x => x.name === k)?.of;
      const slot = k === 'slot' || k === 'to' && id === 'insert.move' &&
        (args.toT == null || args.toT === args.t);
      const isClipRef = isClip && (k === 'k' || of === 'clips') && first.clip != null && v === first.clip;
      const isCompRef = isClip && id.startsWith('comp.') && k === 'id' && !!first.comp && v === first.comp;
      if (isClipRef) { needsClip = true; wroteClip = true; }
      if (isCompRef) needsComp = true;
      const opExpr = (/** @type {unknown} */ op) => {
        if (op && typeof op === 'object' && 'path' in op && Array.isArray(op.path) &&
            op.path[0] === 'tracks' && typeof op.path[1] === 'number' && tracks[op.path[1]]) {
          const rest = op.path.slice(2).map(x => P.literalText(x));
          const pathExpr = '["tracks", ' + track(op.path[1]) + (rest.length ? ', ' + rest.join(', ') : '') + ']';
          return '{' + Object.entries(op).map(([ok, ov]) => ok + ': ' + (ok === 'path' ? pathExpr : P.literalText(ov))).join(', ') + '}';
        }
        return P.literalText(op);
      };
      const expr = isClipRef ? 'chosen_clip' :
        isCompRef ? 'chosen_comp' :
        id === 'song.edit' && k === 'ops' && Array.isArray(v) ? '[' + v.map(opExpr).join(', ') + ']' :
        slot && owner && base != null && v >= base ?
        'len(song.tracks[' + track(args.t) + '].inserts)' + (v < owner.slots ? '-' + (owner.slots - v) : '') :
        of === 'notes' ? note(v) :
        id === 'notes.set' && k === 'to' ? '[' + v.map((/** @type {any[]} */ [i, x]) =>
          '[' + note(i) + ', ' + P.literalText(x) + ']').join(', ') + ']' :
        id.startsWith('notes.') && k === 'idxs' ? indices(v) :
        of === 'tracks' && tracks[v] ? track(v) :
        of === 'sections' && v === first.section ? 'here.section' :
        answers.has(s) && k === s.control?.name ? answers.get(s) : P.literalText(v);
      words.push(C.wordOf(id, k) + '=' + expr);
    }
    if (isClip && !wroteClip && id !== 'clip.add' && !id.startsWith('comp.') && args.k == null &&
        first.clip != null && types.some(x => x.name === 'k')) {
      needsClip = true;
      words.push(C.wordOf(id, 'k') + '=chosen_clip');
    }
    body.push(words.join(' '));
    if (s.added != null) {
      const ref = 'added' + refs.size;
      refs.set(s.added, ref);
      body.push('let ' + ref + ' = ' + (shifts ? 'here.trackIds[here.track]' : 'here.track'));
    }
    if (owner && base != null && id === 'insert.remove' && !args.keep && args.slot < base)
      chains.set(owner.id, base - 1);
  }
  if (needsClip) lines.push('let chosen_clip = here.clip');
  if (needsComp) lines.push('let chosen_comp = here.comp');
  if (needsNotes) lines.push('let chosen_notes = here.notes');
  if (needsTrack) lines.push('let chosen = ' + (shifts ? 'here.trackIds[here.track]' : 'here.track'));
  return lines.concat(body).join('\n') + '\n';
}

/** @param {string} reason */
function fail(reason) { Host.say(reason); return false; }
/** @param {string} key */
function finish(key) {
  if (!start) return false;
  if (overflow || compact().length > 256) return fail(msg('macro-long'));
  const src = source(start);
  if (src.length > 20000) return fail(msg('macro-long'));
  const parsed = P.parse(src);
  if (!parsed.ok) return fail(parsed.error || msg('macro-failed'));
  if (!own.keep(key, src)) return fail(msg('script-this-browser-would-not-keep-it'));
  clear();
  Host.say(msg('macro-kept'));
  return src;
}
/** @param {CommandArgs} a */
function stopReason(a) {
  const n = a.name || name;
  if (!start) return msg('macro-idle');
  if (!kept().length) return msg('macro-empty');
  if (!n.trim() || n !== n.trim()) return msg('macro-name');
  return own.get(n) != null ? msg('macro-taken') : '';
}
/** @param {CommandArgs} a */
function keyReason(a) {
  if (!own.get(a.name)) return msg('macro-missing');
  const key = a.key?.toUpperCase(), taken = own.bound(key);
  return /^[A-Z0-9]?$/.test(key) && (!taken || taken === a.name) ? '' : msg('macro-invalid');
}
// A walk restores the song only. Macro recording listens across commands,
// and the library and key bindings persist independently of song undo.
const noGen = 'Requires an isolated recording and macro library (tested in commands/console.js)';
C.defs('global', [
  { id: 'macro.start', outside: 'it starts the recorder of macros', label: msg('macro-start'), tip: msg('macro-start-tip'),
    icon: 'rec', args: { name: 'str?' }, noGen,
    when: () => !start && !running, whyNot: () => msg(running ? 'macro-running' : 'macro-busy'),
    run(_c, a) {
      if (C.engine.reaches('the recorder of macros')) return null;
      D.seal();
      const front = C.front();
      const who = D.whos()[front.track];
      if (!who) return false;
      start = { ...front, id: who.id };
      name = a.name || '';
      D.listeners.push(history);
      off = C.heard(record, true);
      own.recording = true;
    } },
  { id: 'macro.stop', label: msg('macro-stop'), tip: msg('macro-stop-tip'),
    icon: 'stop', args: { name: 'str?' }, noGen,
    when: (c, a) => !stopReason(a), whyNot: (c, a) => stopReason(a),
    run: (c, a) => finish(a.name || name) },
  { id: 'macro.cancel', label: msg('macro-cancel'), tip: msg('macro-cancel-tip'),
    icon: 'del', args: {}, noGen, when: () => !!start, whyNot: msg('macro-idle'), run: () => { if (!C.engine.reaches('the recorder of macros')) clear(); } },
  { id: 'macro.run', label: msg('macro-run'), tip: msg('macro-run-tip'),
    icon: 'play', args: { name: 'str', values: 'obj?' }, noGen,
    when: (c, a) => !running && !!own.get(a.name),
    whyNot: () => msg(running ? 'macro-running' : 'macro-missing'),
    async run(c, a) {
      running = true;
      const front = C.front(), { roll, mix, audio } = A.U;
      const { pat, editCell } = roll, { sel, slot } = mix, audioClip = audio?.clip;
      const who = D.whos()[front.track].id;
      try {
        const r = await A.runHere(own.get(a.name) || '', a.values || {}, a.name);
        return r.ok ? r : fail(r.error || msg('macro-failed'));
      } finally {
        running = false;
        const track = D.whos().findIndex(t => t.id === who);
        mix.sel = sel;
        mix.slot = slot;
        if (audio && audioClip !== undefined) audio.clip = audioClip;
        roll.pat = pat && pat.t === front.track && track >= 0 ? { ...pat, t: track } : pat;
        if (editCell && track === front.track) roll.editCell = editCell;
        C.front({ ...front, ...(track < 0 ? { notes: [] } : { track }), pattern: undefined });
      }
    } },
  { id: 'macro.edit', label: msg('macro-edit'), tip: msg('macro-edit-tip'),
    icon: 'pencil', args: { name: 'str', text: 'str' }, noGen,
    when: (c, a) => a.name?.trim() && a.text?.trim(),
    whyNot: (c, a) => msg(a.name?.trim() ? 'macro-bad-text' : 'macro-name'),
    run: (c, a) => own.keep(a.name, a.text) || fail(msg('script-this-browser-would-not-keep-it')) },
  { id: 'macro.open', label: msg('script-open-a-file'), tip: 'Read a script from a file you pick, or from its text: its name and its text are given back, and nothing runs',
    icon: 'open', args: { name: 'str?', text: 'str?' }, noGen, outside: 'it asks for a file',
    words: ['script', 'read', 'load'], examples: [{ say: 'open a script from a file', args: {} }],
    async run(c, a) {
      const f = a.text ? null : await Host.pickFile(['spl', 'txt']);
      const text = f ? new TextDecoder().decode(f.bytes) : a.text;
      return text ? { name: (f?.name || a.name || '').replace(/\.\w+$/, ''), text } : null; // (none was picked)
    } },
  { id: 'macro.export', label: msg('script-save-to-a-file'), tip: 'A script as an .spl file: the text given, or one you kept, by its name',
    icon: 'down', args: { name: 'str', text: 'str?' }, noGen, outside: 'it hands over a file',
    words: ['script', 'download', 'share'], examples: [{ say: 'save my script turn as a file', args: { name: 'turn' } }],
    when: (c, a) => !!a.name?.trim() && !!(a.text || own.get(a.name)),
    whyNot: (c, a) => msg(a.name?.trim() ? 'macro-missing' : 'macro-name'),
    run(c, a) {
      const file = a.name.toLowerCase().replace(/[^\w]+/g, '-') + '.spl';
      return Host.download(file, new TextEncoder().encode(String(a.text || own.get(a.name))), 'text/plain') ? file : fail(msg('macro-failed'));
    } },
  { id: 'macro.key', label: msg('macro-key'), tip: msg('macro-key-tip'),
    icon: 'piano', args: { name: 'str', key: 'str' }, noGen,
    when: (c, a) => !keyReason(a), whyNot: (c, a) => keyReason(a),
    run: (c, a) => own.bind(a.name, a.key.toUpperCase()) || fail(msg('script-this-browser-would-not-keep-it')) },
  { id: 'macro.remove', label: msg('macro-delete'), tip: msg('macro-delete-tip'),
    icon: 'trash', args: { name: 'str' }, noGen, when: (c, a) => !!own.get(a.name),
    whyNot: msg('macro-missing'),
    run: (c, a) => own.drop(a.name) || fail(msg('script-this-browser-would-not-keep-it')) },
]);

// Keep the console's short words and callable names. The function reads the
// kept text every time, so a change in Script changes the next call too.
K.COMPLETE.macro = words => !words.length ? ['start','stop','show','save','cancel'] :
  ['show','save'].includes(words[0]) ? own.all() : [];
K.WORDS.macro = async words => {
  const [action, key] = words;
  if (!action) {
    K.out(A.macroRecording() || msg('macro-help'));
    K.out(msg('macro-help-more'));
    if (own.all().length) K.out(own.all().join('   '));
    return;
  }
  if (action === 'start' && key) {
    const names = A.consoleNames();
    if (!/^[a-z][a-z0-9_]{0,23}$/.test(key) || !P.parse('def ' + key + '()\nend').ok)
      return K.err(msg('macro-function'));
    if (names.funcs.includes(key) || names.names.includes(key) || own.get(key) ||
        names.words.includes(key) || Object.hasOwn(names.aliases, key)) return K.err(msg('macro-taken'));
    if (!C.exec('macro.start', { name: key })) return K.err(C.whyNot('macro.start'));
    return K.out(msg('macro-recording'));
  }
  if (action === 'show' && !key && start) return K.out(source(start));
  if (action === 'show' || action === 'save') {
    const src = own.get(key);
    if (!src) return K.err(msg('macro-missing'));
    if (action === 'show') return K.out(src);
    const r = await C.run('macro.export', { name: key });
    return r.ok ? K.out(String(r.gave)) : K.err(r.why);
  }
  if (action === 'cancel') return C.exec('macro.cancel') ?
    K.out(msg('macro-cancelled')) : K.err(msg('macro-idle'));
  if (action !== 'stop') return K.err(msg('macro-help'));
  const fn = name;
  const src = C.exec('macro.stop');
  if (!src) return K.err(C.whyNot('macro.stop') || msg('macro-failed'));
  const r = await K.runSpl('def ' + fn + '()\n  macro.run name=' + JSON.stringify(fn) + '\nend', '');
  if (!r.ok) return K.err(r.error || msg('macro-failed'));
  K.out(String(src));
  K.out(msg('macro-saved', { name: fn }));
};
})();

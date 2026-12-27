// The console and the Scripts shelf record the same SPL. Keep the commands
// until Stop, so an undo can take back even the last part of a turn.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, K = A.consoleParts, P = window.S88Spl;
const M = window.S88, D = window.S88Doc, own = window.S88Scripts, Host = window.S88Host;
const msg = /** @type {any} */ (window).S88L10n.t;
const session = new Set();
const steps = /** @type {MacroStep[]} */ ([]);
const undone = new WeakSet();
let name = '', running = false, overflow = false;
/** @type {Required<FrontPlace> | undefined} */
let start;
/** @type {(() => void) | undefined} */
let off;
const kept = () => steps.filter(s => !s.op || !undone.has(s.op));
A.macroNames = () => own.all().filter(n => session.has(n));
A.macroSource = key => session.has(key) ? own.get(key) : undefined;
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
K.reset.push(() => { clear(); session.clear(); });

// No playback, navigation, file operations, pasted text or recorder commands.
// The old video recorder also keeps a setting made at its current value.
const skip = /^(?:macro|edit|console|spl|file|files|disk|transport|go|view|menu|pointer|play|library|init|keys)\./;
const picture = /^(vid\.(fader|blend|speed|seed|knob|x|y|zoom|rotX|rotY|rotZ|mangle)|motion\.(pose|key)|loss\.(set|send|dry))$/;
const fields = /^(value|v|amount|bars|hits|every|bpm|by|dn|dl|ds)$/;
/** @param {CommandAsked} q */
function record(q) {
  const { command: id, front, step } = q;
  if (!start || !front || running || !q.ok || skip.test(id)) return;
  const spec = C.get(id), legacy = picture.test(id);
  if (!spec || spec.goes || spec.prompt || spec.confirm || /^song\.(name|edit|load|put|init)$/.test(id)) return;
  if (!legacy && (!q.changed || !step)) return;
  const args = { ...q.args };
  if (id === 'vid.mangle') {
    if (args.value === 0) return;
    if (args.value) Object.assign(args, A.vid.clipArgs(M.song, args.k, args.value));
    delete args.value;
    delete args.k;
  }
  if (id === 'insert.add' && args.slot == null) args.slot = A.U.mix.slot;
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
    !x.of && typeof args[x.name] === 'number');
  // Only absolute settings replace one another. Two nudges add up.
  const turn = control && !/^(by|dn|ds|dl)$/.test(control.name) ||
    legacy && id !== 'vid.mangle' || id === 'note.edit';
  const fixed = Object.entries(args).filter(([k]) => k !== control?.name &&
    !(legacy && /^(value|x|y)$/.test(k)) && !(id === 'note.edit' && k !== 'i'));
  const target = turn ? JSON.stringify([id, front.track, front.pattern,
    id.startsWith('sel.') ? front.notes : null, at, fixed.sort()]) : '';
  steps.push({ id, args: A.clone(args), op: step, front, at, target, types, control, count: 1 });
}

function compact() {
  const out = /** @type {MacroStep[]} */ ([]);
  for (const s of kept()) {
    const last = out.at(-1);
    if (s.target && last?.target === s.target) {
      out[out.length - 1] = { ...s, count: last.count + 1 };
    } else out.push(s);
  }
  return out;
}

// A question is an ordinary SPL slider. A hand can answer it in Script,
// or a caller can supply its key in here.values.
A.macroQuestions = src => {
  const script = P.parse(src);
  if (!script.ok || !script.uses?.includes('controls')) return [];
  const out = /** @type {MacroQuestion[]} */ ([]);
  for (const line of script.prog || []) {
    if (line.k !== 'let' || line.e.f !== 'slider') continue;
    const [key, label, low, high, value] = line.e.args.map((/** @type {any} */ x) => x.v);
    if (typeof key === 'string' && typeof label === 'string' && [low, high, value].every(Number.isFinite))
      out.push({ kind: 'slider', key, label, low, high, value });
  }
  return out;
};

/** @param {MacroStep[]} edits */
function questions(edits) {
  const best = edits.filter(s => s.control && !s.control.choices && !picture.test(s.id))
    .sort((a, b) => b.count - a.count).slice(0, 3);
  const lines = best.length ? ['use "controls"'] : [];
  const answers = new Map();
  for (const s of best) {
    const c = /** @type {CommandArg} */ (s.control), v = s.args[c.name];
    const key = s.id.split('.').pop() + (answers.size + 1);
    let low = c.min ?? 0, high = c.max ?? 100;
    // (what the control is called where it was turned)
    const short = C.get(s.id)?.short;
    let label = typeof short === 'function' ? short(C.ctx(), s.args) : C.labelOf(s.id, s.args);
    if (s.id.startsWith('insert.')) {
      const x = A.insList(M.song, s.args)[s.args.slot];
      const param = x && window.S88D.insertParams(x, M.song)[s.args.k];
      label = [...new Set([x?.type, param?.label || label])].filter(Boolean).join(' ');
      low = param?.min ?? low;
      high = param?.max ?? high;
    }
    const args = [key, window.S88Settings.nice(label), Math.min(low, v), Math.max(high, v), v];
    lines.push('let ' + key + ' = slider(' + args.map(x => JSON.stringify(x)).join(', ') + ')');
    answers.set(s, key + '.value');
  }
  return { lines, answers };
}

/** the tracks that a step changed @param {MacroStep} s */
const changed = s => {
  const named = s.types.filter(x => x.of === 'tracks' && s.args[x.name] >= 0).map(x => s.args[x.name]);
  if (named.length) return named;
  return s.op?.path[0] === 'tracks' ? [s.op.path[1]] : [];
};
/** The chosen track is the one chosen at Record. A person may also press Record first and choose then:
 * when all that was done is on one other track, that is the one. @param {Required<FrontPlace>} at @param {MacroStep[]} edits */
function chosenFirst(at, edits) {
  const on = new Set(edits.flatMap(changed));
  return on.size !== 1 || on.has(at.track) ? at : { ...at, track: [...on][0], notes: [] };
}

/** A chain of effects recorded on one track goes after those that another has. The place of the first that was added
 * (null: none was) @param {Required<FrontPlace>} first @param {MacroStep[]} edits */
function chainFrom(first, edits) {
  const add = edits.find(s => s.id === 'insert.add' && onTrack(s) && changed(s)[0] === first.track);
  return add && add.args.slot >= 0 ? add.args.slot : null;
}
/** an effect of a track, not of a drum, a group or the mix @param {MacroStep} s */
const onTrack = s => s.id.startsWith('insert.') && s.args.pad == null && s.args.g == null && s.args.loss == null;

/** @param {Required<FrontPlace>} from */
function source(from) {
  const edits = compact(), { lines, answers } = questions(edits), first = chosenFirst(from, edits);
  const body = /** @type {string[]} */ ([]);
  const track = (/** @type {number} */ i) => i === first.track ? 'chosen' :
    'here.tracks[' + JSON.stringify(M.song.tracks[i]?.name) + ']';
  let aim = '', selected = '';
  const chain = chainFrom(first, edits);
  for (const s of edits) {
    const { id, args, front, types } = s;
    const implicit = !types.some(x => x.of === 'tracks' && args[x.name] != null) &&
      s.op?.path[0] === 'tracks' && s.op.path[1] === front.track;
    if (implicit && aim !== track(front.track)) {
      aim = track(front.track);
      body.push('track.select t=' + aim);
      selected = '';
    }
    if (!implicit) aim = '';
    if (id.startsWith('sel.') && id !== 'sel.paste') {
      const idxs = P.literalText(front.notes);
      const target = front.track === first.track && idxs === P.literalText(first.notes) ? 'chosen_notes' : idxs;
      if (target !== selected) body.push('sel.set idxs=' + target);
      selected = target;
    } else selected = '';
    if (s.at != null) body.push('motion.at value=' + s.at);
    const words = [id];
    for (const [k, v] of Object.entries(args)) {
      const of = types.find(x => x.name === k)?.of;
      const note = of === 'notes' && front.track === first.track ? first.notes.indexOf(v) : -1;
      const later = chain != null && k === 'slot' && onTrack(s) && changed(s)[0] === first.track ? v - chain : -1;
      const expr = later >= 0 ? 'next_effect' + (later ? '+' + later : '') :
        note >= 0 ? 'chosen_notes[' + note + ']' :
        of === 'tracks' && v >= 0 ? track(v) :
        of === 'sections' && v === first.section ? 'here.section' :
        answers.has(s) && k === s.control?.name ? answers.get(s) : P.literalText(v);
      words.push(k + '=' + expr);
    }
    body.push(words.join(' '));
  }
  if (body.some(l => l.includes('=chosen_notes'))) lines.push('let chosen_notes = here.notes');
  if (body.some(l => /=chosen\b/.test(l))) lines.push('let chosen = here.track');
  if (chain != null) lines.push('let next_effect = len(song.tracks[chosen].inserts)');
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
  session.add(key);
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
C.defs('global', [
  { id: 'macro.start', label: msg('macro-start'), tip: msg('macro-start-tip'),
    icon: 'rec', args: { name: 'str?' },
    when: () => !start && !running, whyNot: () => msg(running ? 'macro-running' : 'macro-busy'),
    run(c, a) {
      D.seal();
      start = C.front();
      name = a.name || '';
      D.listeners.push(history);
      off = C.heard(record, true);
      own.recording = true;
    } },
  { id: 'macro.stop', label: msg('macro-stop'), tip: msg('macro-stop-tip'),
    icon: 'stop', args: { name: 'str?' },
    when: (c, a) => !stopReason(a), whyNot: (c, a) => stopReason(a),
    run: (c, a) => finish(a.name || name) },
  { id: 'macro.cancel', label: msg('macro-cancel'), tip: msg('macro-cancel-tip'),
    icon: 'del', args: {}, when: () => !!start, whyNot: msg('macro-idle'), run: clear },
  { id: 'macro.run', label: msg('macro-run'), tip: msg('macro-run-tip'),
    icon: 'play', args: { name: 'str', values: 'obj?' },
    when: (c, a) => !running && !!own.get(a.name),
    whyNot: () => msg(running ? 'macro-running' : 'macro-missing'),
    async run(c, a) {
      running = true;
      const front = C.front(), pat = A.U.roll.pat;
      try {
        const r = await A.runHere(own.get(a.name) || '', a.values || {}, a.name);
        return r.ok ? r : fail(r.error || msg('macro-failed'));
      } finally {
        running = false;
        A.U.roll.pat = pat;
        C.front({ ...front, pattern: undefined });
      }
    } },
  { id: 'macro.edit', label: msg('macro-edit'), tip: msg('macro-edit-tip'),
    icon: 'pencil', args: { name: 'str', text: 'str' },
    when: (c, a) => a.name?.trim() && a.text?.trim(),
    whyNot: (c, a) => msg(a.name?.trim() ? 'macro-bad-text' : 'macro-name'),
    run: (c, a) => own.keep(a.name, a.text) || fail(msg('script-this-browser-would-not-keep-it')) },
  { id: 'macro.key', label: msg('macro-key'), tip: msg('macro-key-tip'),
    icon: 'keys', args: { name: 'str', key: 'str' },
    when: (c, a) => !keyReason(a), whyNot: (c, a) => keyReason(a),
    run: (c, a) => own.bind(a.name, a.key.toUpperCase()) || fail(msg('script-this-browser-would-not-keep-it')) },
  { id: 'macro.delete', label: msg('macro-delete'), tip: msg('macro-delete-tip'),
    icon: 'trash', args: { name: 'str' }, when: (c, a) => !!own.get(a.name),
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
    const file = key + '.spl';
    if (!Host.download(file, new TextEncoder().encode(src), 'text/plain')) return K.err(msg('macro-failed'));
    return K.out(file);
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

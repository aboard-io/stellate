// STELLATE 88 core: THE CONSOLE (docs/STELLATE88.md 54, roadmap 5): the machine at a prompt. A line typed is run: a
// word of the console's own (help, ?, where, play, ls 2, in section 2, alias, undo ...) or SPL, in a session that keeps
// its names and functions from line to line (S88Spl.session). Each line is one undo step named by the line; what it
// said, what the commands said (Host.say) and why one was refused go to the log. For a person who cannot see the
// screen, for one who would rather type, and for a program driving the machine (tools/spl.js --repl). No drawing here:
// a surface shows U.console.
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C, Doc = window.S88Doc, M = window.S88;
const A = window.S88App;
const U = window.S88State.U;
const P = window.S88Spl;

const LOG = 400, HIST = 200, KEY = 's88.console.alias';
/** the short forms every machine starts with (a word of the console's own, or a line of SPL) @type {Record<string, string>} */
const ALIASES = { p: 'play', s: 'stop', l: 'loop', u: 'undo', r: 'redo', h: 'help', w: 'where' };
const store = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } })();
/** @type {Record<string, string>} */
let own = {}; try { own = JSON.parse((store && store.getItem(KEY)) || '{}') || {}; } catch (e) { own = {}; }
const aliases = () => Object.assign({}, ALIASES, own);
const saveAliases = () => { try { if (store) store.setItem(KEY, JSON.stringify(own)); } catch (e) { /* kept for this run */ } };

/** @param {'in' | 'out' | 'err' | 'say'} k @param {string} s */
const log = (k, s) => { const l = U.console.log; for (const x of String(s).split('\n')) { l.push({ k, s: x }); U.console.n++; } if (l.length > LOG) l.splice(0, l.length - LOG); };
const out = (/** @type {string} */ s) => log('out', s);
const err = (/** @type {string} */ s) => log('err', s);

// ============================================================ where the console is: the part being worked on
// A path of parts, entered with `in` and left with `out`: a section, a scene, a track, a pattern. Commands run here
// take what they leave out from it: t (the track), k (a section's), i (a scene's).
/** @typedef {{ kind: 'section' | 'scene' | 'track' | 'pattern', i: number }} Part */
const path = () => /** @type {Part[]} */ (U.console.at);
const atOf = (/** @type {Part['kind']} */ kind) => { const p = path().filter(x => x.kind === kind).pop(); return p ? p.i : -1; };
const trackHere = () => { const t = atOf('track'); return t >= 0 ? t : U.track; };
const nameOf = (/** @type {Part} */ p) => {
  const s = M.song;
  if (p.kind === 'section') { const x = /** @type {any} */ (s.sections[p.i] || {}), sc = s.scenes.find(c => c.id === x.scene); return x.name || (sc ? (p.i + 1) + ' ' + sc.name : 'SECTION ' + (p.i + 1)); } // (a section: its scene's name)
  if (p.kind === 'scene') return (s.scenes[p.i] || {}).name || 'SCENE ' + p.i;
  if (p.kind === 'track') return (s.tracks[p.i] || {}).name || 'TRACK ' + (p.i + 1);
  const tr = s.tracks[trackHere()] || { patterns: [] }; return (tr.patterns[p.i] || {}).name || 'PATTERN ' + p.i;
};
/** the prompt: the song, then each part entered */
const promptOf = () => [A.macroRecording() || String(M.song.name || 'SONG')].concat(path().map(nameOf)).join(' / ') + (U.console.more.length ? ' ...' : ' >');
// a command's arguments, filled from where the console is: what the line left out
/** @param {string} id @param {Record<string, any>} a */
const fill = (id, a) => {
  const c = C.get(id), ar = /** @type {Record<string, string>} */ ((c && c.args) || {}), x = Object.assign({}, a);
  if ('t' in ar && x.t === undefined) x.t = trackHere();
  if ('k' in ar && x.k === undefined && /^(section|arrange)\./.test(id)) { const k = atOf('section'); x.k = k >= 0 ? k : U.arrange.at | 0; }
  if ('i' in ar && x.i === undefined && /^scene\./.test(id) && atOf('scene') >= 0) x.i = atOf('scene');
  return x;
};
const base = A.splHost;
/** the language's host, as the console runs it: the commands, their arguments filled from the part @type {Parameters<S88SplApi['run']>[1]} */
const host = Object.assign({}, base, {
  has: (/** @type {string} */ id) => base.has(id) && !/^console\./.test(id),
  check: (/** @type {string} */ id, /** @type {any} */ a) => base.check(id, fill(id, a)),
  exec: (/** @type {string} */ id, /** @type {any} */ a) => base.exec(id, fill(id, a)),
  whyNot: (/** @type {string} */ id, /** @type {any} */ a) => base.whyNot(id, fill(id, a)),
});
let sess = P.session(host);

// a part by number or name: a number as shown (sections from 1, tracks from 1, scenes and patterns from 0), or a name
/** @param {any[]} list @param {string} w @param {number} from */
const pick = (list, w, from) => {
  if (/^\d+$/.test(w)) { const i = +w - from; return i >= 0 && i < list.length ? i : -1; }
  const want = w.toUpperCase(), nm = (/** @type {any} */ x) => String((x && (x.name || (x.scene && ((M.song.scenes.find(c => c.id === x.scene) || {}).name)))) || '').toUpperCase();
  return list.findIndex(x => nm(x) === want);
};
const LISTS = {
  section: () => ({ list: M.song.sections, from: 1 }), scene: () => ({ list: M.song.scenes, from: 0 }),
  track: () => ({ list: M.song.tracks, from: 1 }), pattern: () => ({ list: (M.song.tracks[trackHere()] || { patterns: [] }).patterns, from: 0 }),
};
const looping = () => { const d = C.describe('transport.loop'); return !!d.on; };
/** loop a scene, from its start (or from the next bar while one plays) @param {number} i */
const loopScene = i => { C.exec('scene.launch', { i }); if (!looping()) C.exec('transport.loop', {}); };
/** loop the scene a section plays @param {number} k */
const loopSection = k => { C.exec('section.launch', { k }); if (!looping()) C.exec('transport.loop', {}); };

/** enter a part: `in section 2`, `in track BASS`, `in pattern B`, `in scene X`, `in 2` (a section, else a scene, else a
 * track by name), and `loop` after it to loop it while you work @param {string[]} w */
const enter = w => {
  const lp = w[w.length - 1] === 'loop'; if (lp) w = w.slice(0, -1);
  let kind = /** @type {Part['kind'] | ''} */ (/^(section|scene|track|pattern)$/.test(w[0] || '') ? w[0] : '');
  const what = (kind ? w.slice(1) : w).join(' ').trim();
  if (!what) return err('IN WHAT? in section 2, in track BASS, in pattern B, in scene X');
  let i = -1;
  if (kind) { const L = LISTS[kind](); i = pick(L.list, what, L.from); }
  else for (const k of /** @type {Part['kind'][]} */ (['section', 'scene', 'track', 'pattern'])) { const L = LISTS[k](); i = pick(L.list, what, L.from); if (i >= 0) { kind = k; break; } }
  if (!kind || i < 0) return err('NO ' + (kind ? kind.toUpperCase() + ' ' : 'PART ') + what.toUpperCase());
  const p = { kind, i }, at = path();
  // (a track left: its pattern with it; a part of the same kind: in its place)
  for (let j = at.length - 1; j >= 0; j--) if (at[j].kind === kind || (kind === 'track' && at[j].kind === 'pattern')) at.splice(j, 1);
  at.push(p);
  if (kind === 'track') C.exec('track.select', { t: i });
  if (kind === 'pattern') { if (U.track !== trackHere()) C.exec('track.select', { t: trackHere() }); C.exec('pattern.launch', { i }); }
  if (kind === 'section') U.arrange.at = i;
  if (lp) { if (kind === 'section') loopSection(i); else if (kind === 'scene') loopScene(i); else loopScene(Math.max(0, A.playingScene ? A.playingScene() : 0)); }
  const nm = nameOf(p); out('IN ' + (nm.startsWith(kind.toUpperCase() + ' ') ? nm : kind.toUpperCase() + ' ' + nm) + (lp ? ', LOOPING' : ''));
};

// the numbers in a word as written: 2, -1, 0.5; a string otherwise
const val = (/** @type {string} */ v) => /^-?\d+(\.\d+)?$/.test(v) ? +v : v.replace(/^"(.*)"$/, '$1');
/** name=value pairs, as a command line gives them @param {string[]} w */
const pairs = w => { /** @type {Record<string, any>} */ const a = {}; for (const x of w) { const m = /^([a-z]\w*)=(.*)$/i.exec(x); if (m) a[m[1]] = val(m[2]); } return a; };
/** a command's signature: its id and its arguments, those it may leave out in [brackets] @param {string} id */
const sig = id => id + A.splArgs(id).map(([key, type]) =>
  ' ' + (type.endsWith('?') ? '[' + key + '=' + type.slice(0, -1) + ']' : key + '=' + type)).join('');
const commands = A.splCommands;

/** the console's own words, before SPL: each takes the line's words after it @type {Record<string, (w: string[], line: string) => any>} */
const WORDS = {
  help: w => {
    if (!w.length) {
      out('TYPE A COMMAND AND ITS ARGUMENTS: song.bpm value=124. OR SPL: let, repeat, if, def, say (help spl).');
      out('WORDS: help PART, ? COMMAND, where, play, stop, loop, ls SCENE, lx SECTION, in PART, out, undo, redo, alias, history, !N, clear, rack [east|west], open [SCRIPT].');
      out('Type macro to record picture or Loss Studio edits as SPL.');
      out('Try route A to follow an operator or trace 1 to inspect the first step. Hear the original with stage 0, then try stage 1.');
      out('Type lesson to browse. Type lesson one save to save a copy and begin.');
      out('SCRIPTS: open LISTS THE MACHINE\'S OWN (SONGS, STUDIOS, RACKS, PICTURES, GENRES); open fugue OPENS ONE, open run RUNS IT.');
      out('Type course to browse. Try course counterpoint save to keep your song first. Then type course map to choose an exercise.');
      out('SOUNDS: osc, sound: WHAT THE TRACK COULD SOUND LIKE, AS LINKS; ONE CHOSEN IS HEARD.');
      out('COMPOSING: in track NAME, then > < unit sel hear show = (write) style up down oct step inv rev harm del copy paste rows fugue [2-4] [develop]. A NUMBER FOLLOWS A LINK.');
      out('PHRASES KEPT: x = sel, THEN x | up 2 | rev (HEARD), y = x | inv, = x (WRITTEN). SCRIPTS: phrase.put text=x bar=2, phrase.move, phrase.fugue.');
      out('TESTS: test "NAME", THEN expect LINES, THEN end. test RUNS THE ONES YOU WROTE, test theory THE MACHINE\'S OWN.');
      out('PARTS: ' + [...new Set(commands().map(id => id.split('.')[0]))].join(' '));
      return;
    }
    if (w[0] === 'macro') return WORDS.macro([], 'macro');
    if (w[0] === 'spl') { out('SPL: let n = 4 · repeat 4 as i ... end · for x in xs ... end · if n > 2 ... else ... end · def f(a) ... return a end · use "songs" · say "TEXT"'); out('FUNCTIONS: ' + P.FUNCS.join(' ')); return; }
    const q = w[0].toLowerCase(), ids = commands().filter(id => id === q || id.startsWith(q + '.') || (q.includes('.') ? id.startsWith(q) : false));
    const hits = ids.length ? ids : commands().filter(id => id.includes(q) || C.labelOf(id, {}).toLowerCase().includes(q));
    if (!hits.length) return err('NOTHING CALLED ' + q.toUpperCase() + '. help LISTS THE PARTS');
    for (const id of hits.slice(0, 60)) { let tip = ''; try { tip = C.tipOf(id, fill(id, {})); } catch (e) { tip = ''; } if (/undefined|NaN/.test(tip)) tip = C.labelOf(id, {}); out(sig(id) + (tip ? '  · ' + tip : '')); }
    if (hits.length > 60) out('... AND ' + (hits.length - 60) + ' MORE: help ' + q + '.SOMETHING');
  },
  '?': w => {
    const id = w[0]; if (!id || !host.has(id)) return err(id ? 'NO COMMAND ' + id : '? COMMAND ARGS: WHAT IT IS, WHAT IT IS NOW, WHETHER IT CAN RUN');
    const a = fill(id, pairs(w.slice(1))), ar = /** @type {Record<string, string>} */ ((C.get(id) || {}).args || {});
    const miss = Object.keys(ar).filter(k => a[k] === undefined && !ar[k].endsWith('?') && k !== 'value' && !/^fn/.test(ar[k]));
    if (miss.length) { out(sig(id)); return err('SAY WHICH: ' + miss.map(k => k + '=').join(' ')); }
    let d; try { d = C.describe(id, a); } catch (e) { return err(id + ': ' + /** @type {Error} */ (e).message); }
    out(sig(id)); out(String(d.label || id).toUpperCase() + (d.text != null ? ': ' + d.text : d.on != null ? ': ' + (d.on ? 'ON' : 'OFF') : '') + (d.opts ? ' (' + d.opts.join(', ') + ')' : d.min != null ? ' (' + d.min + ' TO ' + d.max + ')' : ''));
    if (d.tip) out(d.tip);
    if (!d.enabled) err('CANNOT RUN NOW' + (d.why ? ': ' + d.why : ''));
  },
  where: () => {
    const tr = M.song.tracks[U.track], pat = tr ? tr.patterns[A.patternIndex(U.track)] : null, st = (A.chart ? A.chart().state : '') || 'STOPPED';
    out(promptOf().replace(/ [>.]+$/, '')); out('PAGE ' + String(U.page).toUpperCase() + ' · TRACK ' + (U.track + 1) + ' ' + (tr ? tr.name : '') + (pat ? ' · PATTERN ' + pat.name : '') + ' · ' + st);
  },
  // (roadmap 6) `rack`: the patch open on DESIGN read aloud, its modules then a line a cable. `rack east`: the rack of that
  // name (ui/spl/racks/NAME.spl) patched by its script, one undo step, and shown as a rack
  rack: async w => {
    if (w.length) { const name = w[0].toLowerCase(); if (!/^[a-z0-9-]+$/.test(name)) return err('rack NAME: east, west');
      const src = await window.S88L.fetchText('spl/racks/' + name + '.spl'); if (!src) return err('NO RACK ' + name.toUpperCase() + ': east, west');
      const r = await A.splRun(src); if (!r.ok) return err('LINE ' + r.line + ': ' + r.error);
      r.out.forEach((/** @type {string} */ s) => out(s)); U.design.view = 1; U.design.sel = ''; Host.go('design'); }
    const p = A.designProg(M.song); if (!p || !p.graph) return err('NO PATCH OPEN ON DESIGN: rack east MAKES ONE');
    const l = A.rackSay(p.graph); out(p.name + ': ' + A.rackOf(p.graph).modules.map(m => m.name).join(', ')); l.forEach(s => out(s)); if (!l.length) out('NO CABLES YET');
  },
  play: () => { A.hearStop(); if (!C.describe('transport.play').on) C.exec('transport.play', {}); out('PLAYING'); },
  stop: () => { C.exec('transport.stop', {}); out('STOPPED'); },
  loop: () => { if (!looping()) C.exec('transport.loop', {}); out('LOOPING'); },
  ls: w => { const L = LISTS.scene(), i = w.length ? pick(L.list, w.join(' '), 0) : Math.max(0, atOf('scene')); if (i < 0) return err('NO SCENE ' + w.join(' ').toUpperCase()); loopScene(i); out('LOOPING SCENE ' + M.song.scenes[i].name); },
  lx: w => { const L = LISTS.section(), k = w.length ? pick(L.list, w.join(' '), 1) : atOf('section'); if (k < 0) return err(w.length ? 'NO SECTION ' + w.join(' ').toUpperCase() : 'lx SECTION: WHICH (FROM 1)'); loopSection(k); out('LOOPING SECTION ' + nameOf({ kind: 'section', i: k })); },
  in: w => enter(w),
  out: w => { const at = path(); if (!at.length) return out('AT THE TOP'); if (w[0] === 'all') at.length = 0; else at.pop(); out(promptOf()); },
  '..': () => WORDS.out([], ''),
  undo: () => { if (!Doc.canUndo()) return err('NOTHING TO UNDO'); const l = Doc.history[Doc.history.length - 1].label; A.undo(); out('UNDID ' + l); },
  redo: () => { if (!Doc.canRedo()) return err('NOTHING TO REDO'); const l = Doc.future[Doc.future.length - 1].label; A.redo(); out('REDID ' + l); },
  alias: (w, line) => {
    const m = /^alias\s+([a-z?][\w.]*)\s*=\s*(.*)$/i.exec(line.trim());
    if (m) { const n = m[1].toLowerCase(); if (WORDS[n] && !ALIASES[n]) return err(n + ' IS A WORD OF THE CONSOLE');
      if (m[2].trim()) { own[n] = m[2].trim(); out(n + ' = ' + own[n]); } else { delete own[n]; out(n + (ALIASES[n] ? ' = ' + ALIASES[n] + ' AGAIN' : ' FORGOTTEN')); }
      saveAliases(); return; }
    const al = aliases(); for (const n of Object.keys(al).sort()) out(n + ' = ' + al[n]);
  },
  history: () => U.console.hist.slice(-20).forEach((h, j, l) => out('!' + (U.console.hist.length - l.length + j + 1) + '  ' + h.replace(/\n/g, ' ⏎ '))),
  clear: () => { U.console.log.length = 0; },
  test: async w => {
    const r = await A.splTestAsk(sess, w.join(' '), out);
    if (r.ok) out(r.said); else throw new Error(r.said);
  },
};

// a block (def, repeat, for, while, if) gathers its lines until its end, and runs whole
const OPEN = /^(?:test\s+"|(?:def|repeat|for|while|if|mangle|effect)(?=\s|$)|oversample\s+\d)/, END = /^end$/;
/** how deep a line leaves the block it is in @param {string} src */
const depth = src => src.split('\n').reduce((d, l) => { const t = l.replace(/#.*$/, '').trim(); return d + (OPEN.test(t) && !/\bend$/.test(t) ? 1 : 0) - (END.test(t) ? 1 : 0); }, 0);

/** a line, run: one undo step named by the line @param {string} text @returns {Promise<{ ok: boolean, error?: string }>} */
A.consoleLine = async text => {
  let line = String(text).replace(/\r/g, '').trim();
  const co = U.console; co.tab = null;
  if (co.more.length) { co.more.push(line); log('in', '... ' + line); if (depth(co.more.join('\n')) > 0) return { ok: true }; line = co.more.join('\n'); co.more = []; co.hist.push(line); if (co.hist.length > HIST) co.hist.shift(); }
  else {
    if (!line) return { ok: true };
    log('in', promptOf() + ' ' + line);
    // !n and !!: a line from the history, again
    const bang = /^!(!|\d+)$/.exec(line);
    if (bang) { const h = co.hist[bang[1] === '!' ? co.hist.length - 1 : +bang[1] - 1]; if (!h) { err('NO LINE ' + bang[1]); return { ok: false, error: 'NO LINE' }; } line = h; out('= ' + h); }
    // a number alone: the link of that number the last line offered (os/app/console-compose.js)
    const was = co.links; co.links = null; // (a link is the last line's: any line clears them)
    const ln = /^\d+$/.test(line) && was ? was[+line - 1] : undefined;
    if (ln) { line = ln.line; out('= ' + line); }
    // a short form: its line, then what was typed after it
    const first = line.split(/\s+/)[0], al = aliases();
    if (al[first.toLowerCase()] && first.toLowerCase() !== 'alias') { line = al[first.toLowerCase()] + line.slice(first.length); out('= ' + line); }
    if (depth(line) > 0 && (!WORDS[line.split(/\s+/)[0]] || /^test\s+"[^"]*"\s*(?:for\b|$)/.test(line))) { co.more = [line]; return { ok: true }; }
    if (co.hist[co.hist.length - 1] !== line) { co.hist.push(line); if (co.hist.length > HIST) co.hist.shift(); }
  }
  // (a test written here is SPL's to read; TEST and a name runs one)
  const w = line.split(/\s+/), word = /^test\s+"[^\n]*\n/.test(line) ? undefined : WORDS[w[0]];
  const said = Host.said.length;
  const tell = () => { for (const s of Host.said.slice(said)) log('say', s); };
  // what the console's other parts take before its words and SPL (a phrase as a value: x = sel, x | up 2)
  for (const f of A.consoleParts.before) { let took = false; try { took = await f(line); } catch (e) { err(/** @type {Error} */ (e).message); took = true; } if (took) { tell(); after(line); return { ok: true }; } }
  if (word && !/^\w+\s*=/.test(line)) {
    try { await word(w.slice(1), line); } catch (e) { err(/** @type {Error} */ (e).message); tell(); return { ok: false, error: /** @type {Error} */ (e).message }; }
    tell(); after(line); return { ok: true };
  }
  const r = await runSpl(line, line.split('\n')[0].slice(0, 32));
  for (const s of r.out) log('say', s);
  tell();
  if (!r.ok) err((line.includes('\n') && r.line ? 'LINE ' + r.line + ': ' : '') + r.error);
  after(line);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
};
/** SPL run in the console's session (its names and functions kept), what it changed one undo step called `label`
 * @param {string} src @param {string} label */
const runSpl = async (src, label) => { const h0 = Doc.history.length; Doc.seal(); Doc.begin(); let r; try { r = await sess.run(src); } finally { Doc.end(); } Doc.collapse(h0, label); return r; };
/** after a line has run: what the console's other parts add (a lesson under way: the way on) @param {string} line */
const after = line => { for (const f of A.consoleParts.after) try { f(line); } catch (e) { err(/** @type {Error} */ (e).message); } };
/** what a word of the console's takes next, given the words after it so far (os/app/console-teach.js puts in lesson,
 * sound and osc) @type {Record<string, (w: string[]) => string[]>} */
const COMPLETE = {};
/** what the console knows: its words, its short forms, the commands, the names and functions of the session */
A.consoleNames = () => ({ words: Object.keys(WORDS), aliases: aliases(), commands: commands(), names: sess.names(), funcs: sess.funcs().concat(P.FUNCS) });
A.consolePrompt = promptOf;
/** what the last word of a line could be: the line before it, the word, and what it could be (sorted)
 * @param {string} text @returns {{ head: string, w: string, hits: string[] }} */
const matchesOf = text => {
  const wide = !!COMPLETE[text.trim().split(/\s+/)[0]] && /\s/.test(text.trim() + text.slice(-1)); // (a word's own: its names may hold - and /)
  const m = (wide ? /([\w.?!/-]*)$/ : /([\w.?!]*)$/).exec(text), w = m ? m[1] : '', head = text.slice(0, text.length - w.length), first = !head.trim();
  if (!w && !/\s$/.test(text)) return { head, w, hits: [] };
  const n = A.consoleNames(), id = head.trim().split(/\s+/)[0];
  /** @type {string[]} */ let pool;
  if (first) pool = n.words.concat(Object.keys(n.aliases)).concat(n.commands, n.names, n.funcs);
  else if (host.has(id)) pool = A.splRemainingArgs(head, id).concat(n.names);
  else if (COMPLETE[id]) pool = COMPLETE[id](head.trim().split(/\s+/).slice(1)); // (a word's own: lesson, sound, osc, open)
  else if (/^(in|help|\?)$/.test(id)) pool = id === 'in' ? ['section', 'scene', 'track', 'pattern', 'loop'] : n.commands.concat(id === 'help' ? ['spl'] : []);
  else pool = n.names.concat(n.funcs, n.commands);
  return { head, w, hits: [...new Set(pool.filter(x => x.startsWith(w)))].sort() };
};
/** Tab: the last word completed as far as what it could be agrees; what it could be, when more than one
 * @param {string} text @returns {{ text: string, list: string[] }} */
A.consoleComplete = text => {
  const { head, w, hits } = matchesOf(text);
  if (!hits.length) return { text, list: [] };
  const pre = A.splCommonPrefix(hits);
  const one = hits.length === 1;
  return { text: head + (pre.length > w.length || one ? pre + (one && !pre.endsWith('=') && !pre.endsWith('.') ? ' ' : '') : w), list: one ? [] : hits };
};
// Tab at the console's line also filters: from the first Tab until the line is left (run, Escape, the field or the
// card left), what the word could be is shown as it is typed (A.consoleFilter); Tab again, when the word goes no
// further, steps through them (U.console.tab: the line Tab stepped from, the one it is on, the line it made)
/** Tab pressed at the line: the line it leaves @param {string} text */
A.consoleTab = text => {
  const co = U.console, t = co.tab;
  if (t && t.stem != null && text === t.at) { const m = matchesOf(t.stem); if (m.hits.length) { t.i = (t.i + 1) % m.hits.length; t.at = m.head + m.hits[t.i]; } return t.at; } // (again: the next)
  const r = A.consoleComplete(text);
  co.tab = { stem: null, i: -1, at: '' };
  if (r.text !== text || r.list.length < 2) return r.text;
  const m = matchesOf(text); co.tab = { stem: text, i: 0, at: m.head + m.hits[0] }; return co.tab.at; // (no further: the first of them)
};
/** the filter while it is on: what the last word could be, and the one Tab is on @param {string} text
 * @returns {{ word: string, head: string, list: string[], cur: number } | null} */
A.consoleFilter = text => {
  const t = U.console.tab; if (!t) return null;
  const stepping = t.stem != null && text === t.at, m = matchesOf(stepping ? /** @type {string} */ (t.stem) : text);
  return { word: m.w, head: m.head, list: m.hits, cur: stepping ? t.i : m.hits.indexOf(m.w) };
};
A.consoleTabOff = () => { U.console.tab = null; };
/** what a command is, from its docs, for a tooltip: its tip (and keys), its arguments, and the manual's words on it
 * (the sentence of its area that names it, else the area's first) @param {string} id */
A.cmdDoc = id => {
  const c = /** @type {any} */ (C.get(id)); if (!c) return '';
  let tip = ''; try { tip = C.tipOf(id, fill(id, {})); } catch (e) { tip = ''; } if (/undefined|NaN/.test(tip)) tip = '';
  const out = [tip || C.labelOf(id, {}) || id, sig(id)], man = manualOf(id); if (man) out.push(man);
  return out.join('\n');
};
/** @type {Map<string, string>} */
const manCache = new Map();
/** @param {string} id */
const manualOf = id => {
  const H = A.help; if (!H) return '';
  if (manCache.has(id)) return /** @type {string} */ (manCache.get(id));
  if (!H.ready) { H.load(); return ''; }
  const f = H.find(id); if (!f) { if (Object.keys(H.ch).length) manCache.set(id, ''); return ''; }
  const ar = (H.ch[f.ch].areas || []).find(a => a.name === f.area), text = String((ar && ar.text) || '');
  let lab = ''; try { lab = String(C.labelOf(id, {}) || ''); } catch (e) { lab = ''; }
  const ss = text.split(/(?<=[.!?])\s+/), s = (lab && lab.length > 2 && ss.find(x => x.includes(lab.toUpperCase()))) || ss[0] || '';
  const v = H.titleOf(f.ch) + ', ' + f.area + (s ? ': ' + (s.length > 110 ? s.slice(0, 108).replace(/\s+\S*$/, '') + ' …' : s) : '');
  manCache.set(id, v); return v;
};
/** as a line is typed: the command it runs (its signature and tip), or where it fails to parse @param {string} text */
A.consoleHint = text => {
  const t = text.trim(), id = t.split(/\s+/)[0] || ''; if (!t) return { sig: '', tip: '', error: '' };
  if (host.has(id)) { let tip = ''; try { tip = C.tipOf(id, fill(id, pairs(t.split(/\s+/).slice(1)))); } catch (e) { tip = ''; } return { sig: sig(id), tip: /undefined|NaN/.test(tip) ? '' : tip, error: '' }; }
  if (WORDS[id] || aliases()[id.toLowerCase()] || /^!/.test(id) || U.console.more.length || depth(t) > 0) return { sig: '', tip: '', error: '' };
  const c = A.consoleComplete(t); if (c.list.length || c.text !== t) return { sig: '', tip: '', error: '' }; // (a word still being typed)
  const pr = /** @type {any} */ (P.parse(t)); return { sig: '', tip: '', error: pr.ok ? '' : String(pr.error || '') };
};
A.consoleSig = sig;
/** for the console's composing words (os/app/console-compose.js): its words, its log, the track it is at */
A.consoleParts = { WORDS, COMPLETE, out, err, trackHere, runSpl, before: [], after: [], reset: [], names: () => sess.names() };
A.consoleReset = () => { sess = P.session(host); U.console.at.length = 0; U.console.more = []; for (const f of A.consoleParts.reset) f(); };

C.defs('global', [
  { id: 'console.open', args: {}, label: 'THE CONSOLE', icon: 'pConsole', on: () => !!U.console.open, keys: ['`'], tip: 'SPL console. Try help or ? song.bpm',
    gen: () => ({}), run: () => { U.console.open = U.console.open ? 0 : 1; U.console.focus = U.console.open; } },
  { id: 'console.line', args: { value: 'str' }, label: 'A LINE', noIcon: 'typed', tip: 'Run a line at the console: one undo step',
    gen: () => ({ value: 'where' }), run: (c, a) => A.consoleLine(String(a.value)).then(() => undefined) },
  { id: 'console.clear', args: {}, label: 'CLEAR', icon: 'trash', when: () => U.console.log.length > 0, whyNot: 'Nothing to clear', tip: 'Clear the console', gen: () => ({}), run: () => { U.console.log.length = 0; } },
]);
})();

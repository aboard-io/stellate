// THE CONSOLE'S OTHER WORDS: the ones that go somewhere in the song (in, out), that look (where, ls, labs, lines, stats, history, help)
// and that set the console up (alias, clear), each a command of its own (word.in { text: 'bass s 2' }). repl-desk.js is the desk they
// answer at.
(function () {
'use strict';
const A = window.S88App, M = window.S88, C = window.S88C, E = window.S88Edits, Host = window.S88Host, U = window.S88State.U, W = U.words, msg = window.S88L10n.t;
const { KEY_NAMES } = A.replNames;

// ---- the short names of lines: the console's own, and the ones made here, which are kept
const KEEP = 's88.repl.aliases', OWN = { p: 'play', s: 'stop', u: 'undo', r: 'redo', h: 'help', w: 'where', sc: 'view score', arr: 'view arrange', snd: 'view sound' };
/** @returns {Record<string, string>} */
const made = () => { try { return JSON.parse(Host.kept(KEEP) || '{}') || {}; } catch { return {}; } };
/** @returns {Record<string, string>} */
A.replAliases = () => ({ ...OWN, ...made() });

// ---- the library's songs in one line, asked for once
/** @type {Promise<ReplLibraryLine[]> | null} */ let asked = null;
const nice = (/** @type {string} */ s) => (s[0] || '').toUpperCase() + s.slice(1).toLowerCase();
/** @returns {Promise<ReplLibraryLine[]>} */
A.oneLines = () => asked ||= Promise.resolve(window.S88L?.fetchJSON('spl/scripts.json')).then((/** @type {{ lines?: ReplLibraryLine[] } | null} */ d) => {
  const l = (d?.lines || []).filter(x => x.line).map(x => ({ ...x, name: nice(x.name) }));
  if (!l.length) asked = null;
  return l;
});

/** the genres there are, and the ones written here, brought in when they are first wanted @returns {Promise<any>} */
A.genreBook = async () => {
  const W = /** @type {any} */ (window); if (!W.S88GenreBook) { await Host.script('genre-book.js'); await W.S88Drawers?.ready('genres'); W.S88GenreBook?.load(M.band.genreBook()); }
  return W.S88GenreBook || null;
};

// ---- every command as a row beside the console's own words: how it is written, what it does
/** @type {(ReplSpec[] & { of?: number }) | null} */ let rows = null;
/** the graph's commands, those a script may run (S88App.splHost) @returns {ReplSpec[]} */
const graph = () => {
  const h = A.splHost; if (!h) return [];
  if (rows?.of === C.all().length) return rows;
  rows = C.graph({ now: false }).filter(x => h.has(x.id)).map(x => ({ cmd: x.id, cat: x.family.toUpperCase(), syntax: [x.id, ...x.args.map(a => a.optional ? '[' + a.word + ']' : a.word + '=')].join(' '), desc: x.tip || x.label, label: x.label, example: '', takesArgs: x.args.length > 0 }));
  rows.of = C.all().length; return rows;
};
/** what an argument may be, in words @param {CommandArg} a */
const argWords = a => (a.choices ? a.choices.slice(0, 12).map(c => c && typeof c === 'object' ? c.label : c).join(', ') + (a.choices.length > 12 ? ' and ' + (a.choices.length - 12) + ' more' : '') : a.min != null && a.max != null ? a.min + ' to ' + a.max : a.min != null ? 'from ' + a.min : { int: 'a whole number', num: 'a number', bool: 'true or false', str: 'text', list: 'a list', obj: 'an object' }[a.type] || '') + (a.unit ? ' ' + a.unit : '');
/** the words that are commands of their own here (word.up), and what each stands for @returns {ReplSpec[]} */
const own = () => C.all().flatMap(c => { const l = c.line; return l ? [{ cmd: l.word, id: c.id, cat: l.cat, syntax: l.syntax, desc: String(typeof c.tip === 'function' ? c.label : c.tip), example: l.example, takesArgs: !!c.args?.text }] : []; });
A.replSpecs = { graph, own, argWords };

/** the words' work at one desk @param {ReplDesk} desk */
const looks = desk => {
  const { song, push, setLinks, about, entryOf, trackIdx, secIdx, where, prompt, findTrack, describeCtxEntry, parseInArgs } = desk;

  function help(topic) {
    if (topic === 'genres') {
      push('out', 'GENRES: genres [query] · genre <name> · genre intel · genre list <q> · genre hear · genre differs · genre edit · genre new <name>');
      push('out', 'SET FIELDS: genre tempo [112, 118] · genre space.ir "jazz-club" · genre space.stage "quartet" · genre era "LP, 1975"');
      push('out', 'TUNING: genre performer.profile "egypt" (Rast and Bayati only)');
      push('out', 'KEPT, NOT USED YET: genre room · performer.ornament · notation.font · canvas.paper · performance.mode · qualities.energy · lead.vocal');
      push('out', '3D: genre lead.mic "Ribbon" · genre lead.space_lfo {shape: "orbit", rate: 25, size: 18}');
      push('out', 'Docs: #manual.genres · #manual.mixing · #manual.tunings');
      setLinks([['LIST JAZZ', 'genres jazz'], ['TARAB INTEL', 'genre tarab'], ['SONG INTEL', 'intel']]);
      return;
    }
    if (topic === 'labs') {
      push('out', 'LABS: labs (all 10 Effect Labs, the voice and Canvas) · labs ir (all 25 VERBLAB convolution IRs)');
      push('out', 'ADD / SET: lab verblab ir=concert-hall mix=30 · lab delaylab mix=20 main · lab limitlab main · lab fuzzlab mix=45');
      push('out', 'OPEN: lab voice (the panel of the track that sings) · lab canvas (Handwriting Canvas)');
      push('out', 'SPL: lab.list · lab.put type="DELAYLAB" main=true mix=20 · intel.ir value="spring-tank" mix=35');
      push('out', 'Docs: #manual.effects-rack · #manual.mixing · #manual.voices · #manual.studios');
      setLinks([['ALL LABS', 'labs'], ['ALL 25 IRS', 'labs ir'], ['JAZZ CLUB IR', 'lab verblab ir=jazz-club mix=30']]);
      return;
    }
    if (topic === 'microtonal' || topic === 'tuning' || topic === 'maqam' || topic === 'performer') {
      push('out', 'MICROTONAL: tuning list · tuning 19 equal · tuning A=415 · tuning 9/8 5/4 3/2 · intel.performer profile="egypt" amount=100');
      push('out', 'PROFILES: shelf (default) · levant-folk (Bayati 6th -20 cents) · egypt (Rast 3rd -12 cents) · syria (Rast 3rd +12 cents)');
      push('out', 'KEPT, NOT USED YET: ornament · timing · articulation');
      push('out', 'Docs: #manual.tunings · #manual.genres');
      setLinks([['TUNING LIST', 'tuning list'], ['TARAB', 'genre tarab'], ['SONG INTEL', 'intel']]);
      return;
    }
    if (topic === 'notation') {
      push('out', 'NOTATION: view score');
      push('out', 'KEPT WITH THE SONG, NOT USED YET (intel.notation): bravura (classical) · petaluma (jazz) · leland (clean) · sebastian (microtonal/historical) · leipzig (baroque)');
      push('out', 'ACCIDENTALS: standard · quarter · arrow · cents · REPEATS: expand · barline');
      push('out', 'Docs: #manual.score · #manual.scores');
      setLinks([['OPEN SCORE', 'view score']]);
      return;
    }
    if (topic === 'canvas' || topic === 'handwriting') {
      push('out', 'CANVAS: lab canvas');
      push('out', 'KEPT WITH THE SONG, NOT USED YET (intel.canvas): slate · parchment · graph · staff · chalk · DENSITY: sparse · medium · dense');
      push('out', 'Docs: #manual.studios · #lab:handwriting');
      setLinks([['OPEN CANVAS', 'lab canvas']]);
      return;
    }
    if (topic === 'room' || topic === 'stage' || topic === 'space' || topic === '3d') {
      push('out', '3D ROOM & SPACE: intel.ir value="stone-cathedral" · stage.on · stage.depth · stage.height · stage.lfo');
      push('out', 'KEPT WITH THE SONG, NOT USED YET (intel.room): classical-orchestra · drone-cathedral · house · string-quartet · tape-lab · techno');
      push('out', '3D LFO SHAPES: orbit · fig8 · helix · pendulum · bounce · drift');
      push('out', 'Docs: #manual.mixing · #manual.room');
      setLinks([['SONG INTEL', 'intel'], ['ALL 25 IRS', 'labs ir']]);
      return;
    }
    if (topic === 'voice') {
      push('out', 'VOICE LAB: lab voice');
      push('out', 'KEPT WITH THE SONG, NOT USED YET (intel.vocal): plain · chest · operatic · folk · whisper · nasal · bright · dark · gravel · REGISTERS: chest · mix · head · falsetto');
      push('out', 'Docs: #manual.voices · #manual.singers');
      setLinks([['OPEN VOICE LAB', 'lab voice']]);
      return;
    }
    if (topic === 'transforms' || topic === 'transform') {
      push('out', 'TRANSFORMS: transform.open · transform.tile.add · transform.apply · up/down/oct/step/inv/rev/harm · cloud · mangle');
      push('out', '46 visual tiles across pitch, time, shape, voices, choice, and flow — all accessible from SPL and REPL.');
      push('out', 'Docs: #manual.transforms · #manual.spl');
      setLinks([['SONG INTEL', 'intel'], ['ALL LABS', 'labs'], ['UNDO', 'undo']]);
      return;
    }
    if (topic === 'shortcuts' || topic === 'keys') {
      push('out', 'REPL KEYS: Enter run · Shift+Enter newline (multi-line SPL) · Tab completes · Up/Down the lines before · Escape, then Tab or Shift+Tab, leaves the prompt · Escape twice empties it');
      push('out', 'NUMBER LINKS: When an answer offers numbered choices, type 1, 2, 3 and press Enter.');
      push('out', 'SCREEN READER: Console output and errors announce politely via aria-live. Type "intel" or "where" anytime for full context.');
      push('out', 'Docs: #manual.repl · #manual.access');
      return;
    }
    if (topic === 'docs' || topic === 'mixing') {
      push('out', 'DOCS & GUIDES:');
      push('out', '  #manual.repl — Command line & SPL prompt');
      push('out', '  #manual.genres — 540 genres, dials, reading & intelligence');
      push('out', '  #manual.effects-rack — All 10 Effect Labs & 25 convolution IRs');
      push('out', '  #manual.mixing — Consoles, 3D Space Cube, microphones & era masters');
      push('out', '  #manual.tunings — Microtonal tunings, maqam & ragas');
      push('out', '  #manual.score — Direct score engraving, SMuFL fonts & MusicXML');
      push('out', '  #manual.voices — Voices, words & singing');
      push('out', '  #manual.studios — Handwriting Canvas');
      push('out', '  #manual.transforms — 46-tile musical transformation system');
      push('out', '  #manual.spl — Full SPL programming manual');
      return;
    }
    if (topic === 'compose') {
      push('out', 'COMPOSE: = c4 e g b | a g f e · = [c4,e,g] ~ [d,f,a]@2 · = 0 2 4 7 · = c4*4 e(3,8)');
      push('out', 'LENGTHS: unit 1/16, then = c2*16 (every note a sixteenth, on over the bars) · unit off · gate 50 (each sounds half its length)');
      push('out', 'EDIT: append <phrase> · show · rows · style notes|intervals|tracker · hear · abc [notes]');
      push('out', 'MOVE: up/down <semi> · oct <n> · step <deg> · inv · rev · harm [deg] · copy · paste · del');
      push('out', 'SCOPE: in d s 1 · in b m 1-4 · in b s 4 m 1-4 · out  (edits only modify that section/measures)');
      push('out', 'CLOUD: cloud c3-c4 c5-c6 hits 4 12 vel 40 110 low  (random notes in the key, their bounds moving) · cloud again (another draw) · also hold 1 4, bars 4, seed 7, chromatic');
      push('out', 'GENRES: genre house · genre tempo [120, 126] · genre drums.kick [0, 6, 8] · genre differs · genre hear · genre edit');
      push('out', 'RAMPS: vel 40 110 · pitch c3 c5 · hold 0.5 4  (the notes between fill in) · vel 40 110 slow (or fast)');
      push('out', 'CASCADE: cascade 4 step 2 every 3 fade 20  (each note sets off 4 more) · cascade 6 step 2 -1 every 3 2 1 on 0 8');
      push('out', 'STEPS: slide 3 7 10-11 · accent 0 6 12 · slide off · cutoff 20 110 · cutoff off  (steps from 0, as rows shows them)');
      push('out', 'SUBS: sub 12-15 = c5 g4 / ~  (those steps play as they are, then each phrase in turn) · sub 1 add e5 d5 · sub 1 b · sub 1 rep b 3 · sub 1 keep');
      push('out', 'LIFE: sub 0-15 c4-c6 life conway glider  (cells that live by a rule: a new picture each time round) · sub 1 life rule 30 every 2 · sub 1 life seed 7 most 2 end new · sub 1 keep 3  (its third picture, as notes) · sub 1 type notes');
      push('out', 'NOTES THAT DECIDE: sub 1 play c4 > e4  (e4 plays when c4 does) · sub 1 stop c4 > e4 · sub 1 play !c4 > e4  (when it does not) · sub 1 random c4 e4 g4  (one of them) · sub 1 turn c4 e4 g4  (one after another) · sub 1 shuffle c4 e4 g4 x2 · sub 1 free e4');
      push('out', 'DRUMS: drums kick x... snare ....x... hat x.x.  (X hits harder; the pads: kick snare clap hat open tom rim bell)');
      push('out', 'MANGLES: mangle · mangle acid seed 7 density 80 · mangle 1 density 40 · mangle 1 off · mangle 1 del');
      push('out', 'CHORDS: chord C Am F G  (sets active scene progression)');
      return;
    }
    if (topic === 'mix') {
      push('out', 'MIX: ls [tracks|scenes|presets] · in <track> [s <n>] [m <a-b>] · mute [t] · solo [t] · vol [t] <0..100> · pan [t] <-50..50>');
      push('out', 'TRACKS: track add mono bass · track rename acid · track remove · mono · poly');
      push('out', 'SECTIONS: section · section add 8 · section copy · section repeat · section move 3 · section remove');
      push('out', 'SOUND: preset <query> (loads a sound by its name) | kind <model|cube|sample|audio|studio|voice>');
      return;
    }
    if (topic === 'spl') {
      push('out', 'SPL: let x = 60 · for i in 0..4 ... end · for x in xs ... end · def f(a) ... end · map · filter · say');
      push('out', 'COMMANDS: song.bpm value=128 · song.key value="D" · phrase.put text="c4 e g" bar=1 · go.mix  (help <command> tells its arguments; help <family>, as in help track, lists them; help menu, or help Track > Sound, shows them by place: ' + [...new Set(A.replSpecs.graph().map(r => r.cat.toLowerCase()))].join(' ') + ')');
      return;
    }
    const N = window.S88Menu, here = N && (topic === 'menu' ? '' : /[>]/.test(topic) || !A.replSpecs.graph().some(r => r.cat.toLowerCase() === topic || r.cmd.toLowerCase() === topic) ? N.find(topic) : null);
    if (topic && here != null) { // (a place in the menu tree: what is under it, and what is there, as it stands)
      const c = N.at(topic); if (c) { push('out', c.path + (c.text ? ' · ' + c.text : '')); push('out', '  ' + [c.about, A.replSpecs.argWords({ ...c, choices: c.choices, type: '' }), c.command, c.enabled ? '' : 'Not now: ' + c.why].filter(Boolean).join(' · ')); return; }
      const rows = N.list(topic === 'menu' ? '' : topic), places = rows.filter(x => x.kind === 'menu'), own = rows.filter(x => x.kind !== 'menu');
      push('out', (here || 'MENU') + (places.length ? ': ' + places.map(x => x.name).join(' · ') : ''));
      own.slice(0, 40).forEach(x => { const v = N.at(x.path); push('out', '  ' + x.name + (v && v.text ? ' · ' + v.text : '') + (v && v.command ? ' · ' + v.command : '')); }); if (own.length > 40) push('out', 'And ' + (own.length - 40) + ' more.');
      return;
    }
    if (topic && window.S88C) { // (a command, a family of them, or a word to look for: from the graph)
      const rows = A.replSpecs.graph(), one = rows.find(r => r.cmd.toLowerCase() === topic);
      if (one) {
        const x = C.info(one.cmd); push('out', one.cmd + ' · ' + x.label + ' · ' + x.tip); if (x.menu) push('out', '  In the menu: ' + x.menu);
        for (const a of x.args) push('out', '  ' + a.word + (a.optional ? ' (may be left out)' : '') + ': ' + [A.replSpecs.argWords(a), a.tip, a.now != null ? 'now ' + a.now : ''].filter(Boolean).join(' · '));
        if (x.enabled === false && !x.example && x.why) push('out', '  Not now: ' + x.why);
        return;
      }
      const hits = rows.filter(r => r.cat.toLowerCase() === topic), list = hits.length ? hits : rows.filter(r => (r.cmd + ' ' + r.label + ' ' + r.desc).toLowerCase().includes(topic));
      if (list.length) { list.slice(0, 24).forEach(r => push('out', r.syntax + ' · ' + r.desc)); if (list.length > 24) push('out', 'And ' + (list.length - 24) + ' more: help with a longer word.'); return; }
      push('err', 'Nothing about "' + topic + '". Try help, or help <command>.'); return;
    }
    push('out', 'Stellate CONSOLE · ' + prompt());
    push('out', 'Start: intel (full song readout) · genres [q] · labs [ir] · lab <LAB> [ir=] [mix=] [main] · explain <line>');
    push('out', 'Scope: in d s 1 · in b m 1-4 · in b s 4 m 1-4 · out [all] · where · ls · undo · redo');
    push('out', 'Compose: = c4 e g c5 | b4 g f d · append · show · rows · hear · abc · up/down/oct/inv/rev/harm · unit · gate · cloud · drums · mangle · chord');
    push('out', 'Session: play · stop · bpm <n> · key <C..B> [scale] · tuning <...> · mute/solo/vol/pan · preset <q> · view <room>');
    push('out', 'Help topics: help genres · labs · mixing · microtonal · notation · canvas · room · voice · transforms · shortcuts · compose · mix · spl · docs');
    push('out', 'Keys: Enter run · Shift+Enter newline · Tab complete · Up/Down history · Escape clear. Type 1-5 to follow numbered links.');
    setLinks([['ALL LABS', 'labs'], ['SONG INTEL', 'intel'], ['GENRES', 'genres'], ['DOCS', 'docs']]);
  }

  function labs(args) {
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'ir' || sub === 'irs' || sub === 'impulse') {
      push('out', '25 built-in VERBLAB convolution IRs (use: lab verblab ir=<slug> [mix=0..100] [main]):');
      const keys = Object.keys(window.S88GenreIntel.VERBLAB_IRS);
      for (let i = 0; i < keys.length; i += 5) {
        push('out', '  ' + keys.slice(i, i + 5).join(', '));
      }
      push('out', 'Docs: #manual.effects-rack');
      setLinks([['CONCERT HALL', 'lab verblab ir=concert-hall mix=30'], ['JAZZ CLUB', 'lab verblab ir=jazz-club mix=28'], ['SPRING TANK', 'lab verblab ir=spring-tank mix=35'], ['REVERSE BLOOM', 'lab verblab ir=reverse-bloom mix=40']]);
      return;
    }
    const labs = A.genreIntel.LABS;
    if (sub) {
      const hit = labs.find(l => l.id.toLowerCase() === sub || l.id.toLowerCase().includes(sub));
      if (!hit) { push('err', 'No lab called "' + args[0] + '". Type "labs" to list all 10 Effect Labs, Voice Lab, and Canvas.'); return; }
      push('out', hit.id + ': ' + hit.about);
      push('out', '  Controls: ' + hit.controls);
      push('out', '  Help: ' + hit.help + (hit.room ? ' · Open: lab ' + hit.id.toLowerCase() : ' · Add: lab ' + hit.id.toLowerCase() + ' mix=35'));
      setLinks([[hit.room ? 'OPEN ' + hit.id : 'ADD ' + hit.id, 'lab ' + hit.id.toLowerCase()]]);
      return;
    }
    push('out', 'Stellate Labs (10 Effect Labs + Voice Lab + Handwriting Canvas):');
    labs.forEach(l => push('out', '  ' + l.id + ' — ' + l.about + ' [' + l.controls + ']'));
    push('out', 'Try: labs ir · lab verblab ir=concert-hall mix=30 · lab delaylab main · lab voice · lab canvas');
    push('out', 'Docs: #manual.effects-rack · #manual.voices · #manual.studios');
    setLinks([['25 IRS', 'labs ir'], ['VOICE LAB', 'lab voice'], ['CANVAS', 'lab canvas'], ['ADD VERBLAB', 'lab verblab ir=jazz-club mix=30']]);
  }

  function goIn(args) {
    if (!args.length) {
      push('err', 'Usage: in <track> [s <n>] [m <from-to>]  (such as in d s 1 · in b m 1-4 · in b s 4 m 1-4)');
      return;
    }
    const s = song();
    const parsed = parseInArgs(args);
    if (parsed.root) {
      W.path = [];
      push('out', 'Returned to song root: ' + prompt());
      return about({ kind: 'track', track: trackIdx() });
    }
    let ti = null;
    if (parsed.trackTokens.length) {
      const tq = parsed.trackTokens.join(' ');
      ti = findTrack(tq);
      if (ti < 0) {
        const avail = (s && s.tracks || []).map((t, i) => (i + 1) + ' ' + t.name).join(', ');
        push('err', 'No track matching: ' + tq + (avail ? '. Available: ' + avail : ''));
        return;
      }
    }
    if (parsed.sec != null) {
      const secs = (s && s.sections) || [];
      if (parsed.sec < 0 || parsed.sec >= secs.length) {
        push('err', 'No section ' + (parsed.sec + 1) + ' (song has ' + secs.length + ' section' + (secs.length === 1 ? '' : 's') + ').');
        return;
      }
    }
    let patIdxVal = null;
    if (parsed.patTok != null) {
      const targetTi = ti != null ? ti : trackIdx();
      const tr = s && s.tracks && s.tracks[targetTi];
      const p = /^\d+$/.test(parsed.patTok)
        ? Number(parsed.patTok)
        : (tr && tr.patterns ? tr.patterns.findIndex(x => String(x.name || '').toLowerCase() === String(parsed.patTok).toLowerCase()) : -1);
      if (!tr || !tr.patterns || !tr.patterns[p]) {
        push('err', 'No pattern ' + parsed.patTok);
        return;
      }
      patIdxVal = p;
    }
    if (ti == null && parsed.sec == null && parsed.measures == null && patIdxVal == null) {
      push('err', 'Usage: in <track> [s <n>] [m <from-to>]  (e.g. in d s 1 · in b m 1-4 · in b s 4 m 1-4)');
      return;
    }
    // Build canonical hierarchy: track -> section -> pattern -> measures
    const prevTrack = entryOf('track');
    const prevSec = entryOf('section');
    const prevPat = entryOf('pattern');
    const nextPath = [];
    if (ti != null) {
      nextPath.push({ kind: 'track', i: ti });
      if (parsed.sec != null) nextPath.push({ kind: 'section', i: parsed.sec });
      if (patIdxVal != null) nextPath.push({ kind: 'pattern', i: patIdxVal });
      if (parsed.measures != null) nextPath.push({ kind: 'measures', from: parsed.measures.from, to: parsed.measures.to });
    } else {
      if (prevTrack) nextPath.push(prevTrack);
      if (parsed.sec != null) nextPath.push({ kind: 'section', i: parsed.sec });
      else if (prevSec) nextPath.push(prevSec);
      if (patIdxVal != null) nextPath.push({ kind: 'pattern', i: patIdxVal });
      else if (prevPat && parsed.sec == null) nextPath.push(prevPat);
      if (parsed.measures != null) nextPath.push({ kind: 'measures', from: parsed.measures.from, to: parsed.measures.to });
    }
    W.path = nextPath;
    const trEnt = entryOf('track'), secEnt = entryOf('section');
    if (!desk.dry) C.front({ ...(trEnt ? { track: trEnt.i } : {}), ...(secEnt ? { section: secEnt.i } : {}) });
    const desc = W.path.map(e => describeCtxEntry(e)).join(' · ');
    push('out', 'Entered ' + desc + '.');
    about(parsed.measures != null || patIdxVal != null
        ? { kind: 'phrase', track: trackIdx() }
        : (ti != null ? { kind: 'track', track: ti } : { kind: 'tempo' }));
  }

  function goOut(args) {
    if (args[0] && /^(?:all|top|root|\/)$/i.test(args[0])) {
      W.path = [];
      push('out', 'Exited to root: ' + prompt());
      return about({ kind: 'track', track: trackIdx() });
    }
    if (!W.path.length) {
      push('out', 'Already at song root (' + prompt() + ').');
      return about({ kind: 'track', track: trackIdx() });
    }
    const popped = W.path.pop();
    const remSec = entryOf('section');
    const remTr = entryOf('track');
    if (!desk.dry) C.front({ ...(remSec ? { section: remSec.i } : {}), ...(remTr ? { track: remTr.i } : {}) });
    push('out', 'Left ' + describeCtxEntry(popped) + '. Now at ' + prompt());
    return about({ kind: 'track', track: trackIdx() });
  }

  function here() {
    const w = where();
    if (!w) { push('out', 'No tracks.'); return; }
    push('out', prompt() + ' · ' + (w.s.bpm || 120) + ' BPM · ' + KEY_NAMES[w.s.key || 0] + ' ' + (w.s.scale || 'MAJOR') + ' · ' + (w.pat ? (w.pat.notes || []).length + ' notes' : 'no pattern'));
  }

  /** what there is: the tracks, the sections, the scenes, the sounds, or one thing of the song as it stands, ready to be changed @param {string[]} args */
  function ls(args) {
    const s = song(), what = (args[0] || 'tracks').toLowerCase();
    if (what === 'scenes') s.scenes.forEach((sc, i) => push('out', i + ': ' + (sc.name || 'Scene') + ' (' + (/** @type {{ bars?: number }} */ (sc).bars || 4) + 'b)'));
    else if (what === 'sections') {
      about({ kind: 'tempo' });
      s.sections.forEach((x, i) => { const sc = E.sceneOf(s, i); push('out', (i === secIdx() ? '▸ ' : '  ') + (i + 1) + ': ' + (sc?.name || x.scene) + '  ' + x.bars + ' bars' + ((x.repeat || 1) > 1 ? ' ×' + x.repeat : '')); });
    } else if (what === 'presets') {
      const list = A.presetPicker({ for: s.tracks[trackIdx()]?.mode === 3 ? 'kit' : 'patch', t: trackIdx() }).items;
      push('out', list.length ? list.slice(0, 30).map(p => p.name).join(' · ') + (list.length > 30 ? ' … (' + list.length + ' total)' : '') : 'Loading presets… try again in a moment.');
    } else if (what === 'tempo') {
      about({ kind: 'tempo' });
      push('out', ((s.tempo || []).map(p => 'bar ' + (p.bar + 1) + ' ' + p.bpm + ' ' + (p.to || 'HOLD')).join(' · ') || 'One tempo, ' + s.bpm + ' BPM') + (s.swell ? ' · swell ' + s.swell : ''));
    } else if (what === 'meter') {
      const m = s.meter || { num: 4, den: 4 };
      about({ kind: 'tempo' });
      push('out', 'Time signature: ' + m.num + '/' + m.den + ' (' + Math.max(1, Math.round(m.num * (16 / m.den))) + ' steps/bar).');
    } else if (what === 'tuning') {
      const T = window.S88TuningLine, line = T.write(s.tuning || null), r = T.reference(s);
      about({ kind: 'harmony' }, 'tuning ' + line);
      push('out', line + '. ' + T.noteName(r.n) + ' = ' + Math.round(r.hz * 100) / 100 + ' Hz');
    } else if (what === 'tunings') {
      about({ kind: 'harmony' });
      push('out', window.S88TuningLine.library().map(t => t.name.toLowerCase()).join(' · '));
    } else if (what === 'chords') {
      const prog = s.progs?.find(p => p.id === E.sceneOf(s, secIdx())?.prog);
      about({ kind: 'harmony' });
      if (!prog) { push('err', 'Active scene has no chord progression.'); return; }
      const line = window.S88Chords.write(prog.chords, s, { bar: window.S88Piece.metre(s).bar / 4 });
      about({ kind: 'harmony' }, 'chord ' + line);
      push('out', line || 'No chords yet. Try: chord C Am F G');
    } else {
      push('out', (s.bpm || 120) + ' BPM · ' + KEY_NAMES[s.key || 0] + ' ' + (s.scale || 'MAJOR') + ' · ' + s.sections.length + ' sections');
      s.tracks.forEach((t, i) => push('out', (i === trackIdx() ? '▸ ' : '  ') + (i + 1) + ': ' + (t.name || 'T' + (i + 1)) + '  vol ' + Math.round(t.level ?? 80) + (t.mute ? ' [M]' : '') + (t.solo ? ' [S]' : '')));
    }
  }

  /** @param {string} text */
  function alias(text) {
    if (!text) { Object.entries(A.replAliases()).forEach(([k, v]) => push('out', k + ' = ' + v)); return; }
    const m = text.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
    if (!m) { push('err', 'Usage: alias name=command'); return; }
    if (!Host.keep(KEEP, JSON.stringify({ ...made(), [m[1]]: m[2] }))) { push('err', 'There is no room here to keep it'); return; }
    push('out', 'Alias saved: ' + m[1] + ' = ' + m[2]);
  }

  /** the library's lines, or one of them, ready to run @param {string} pick */
  async function lines(pick) {
    const all = await A.oneLines(), q = pick.toLowerCase(), it = q && all.find(x => x.id === q || x.name.toLowerCase().startsWith(q));
    if (it) { push('out', it.about); desk.answer.prefill = it.line; return; }
    if (pick) { push('err', msg('line-no-such', { name: pick, some: all.map(x => x.id).join(', ') })); return; }
    for (const x of all) push('out', { text: x.name + ': ' + x.line, line: x.line });
  }

  /** a genre, or a field of it, and the ones you write (ui/genre-book.js, fetched the first time it is asked for) @param {string} text */
  async function genre(text) {
    const B = await A.genreBook(); if (!B) { push('err', 'Genres are not loaded.'); return; }
    await B.repl(text, push, setLinks, {
      ready: () => Promise.resolve(), composeGenre: (/** @type {string} */ n, /** @type {number} */ seed) => A.bandMake(n, seed || 1),
      openComposed: (/** @type {Song} */ s, /** @type {string} */ name, /** @type {boolean} */ hear) => { if (C.exec('song.load', { song: A.clone(s), name }) !== false && hear) C.exec('transport.play', { on: true }); },
      openGenre: (/** @type {string} */ k) => C.exec('go.to', { address: '#room:compose?genre=' + B.record(k).name }),
    });
  }

  const history = () => W.typed.slice(-15).forEach((h, i) => push('out', (Math.max(0, W.typed.length - 15) + i + 1) + ': ' + h));
  const stats = () => { const st = /** @type {any} */ (window).S88SplBridge?.stats?.() || {}; push('out', 'SPL runs=' + (st.runs ?? 0) + ' · lastSteps=' + (st.lastSteps ?? '?') + ' · libs=' + (st.loadedLibs || []).length); };
  return { genre, help, labs, goIn, goOut, here, ls, alias, lines, history, stats, clear: () => { desk.answer.clear = true; } };
};

A.replWords(looks, [
  { word: 'in', cat: 'SESSION', syntax: 'in <track> [s <n>] [m <from-to>] | in /', example: 'in b s 4 m 1-4', about: 'track', does: (l, _, args) => l.goIn(args) },
  { word: 'out', cat: 'SESSION', syntax: 'out [all]', example: 'out', about: 'track', does: (l, _, args) => l.goOut(args) },
  { word: 'where', cat: 'SESSION', syntax: 'where', example: 'where', about: 'track', does: l => l.here() },
  { word: 'ls', cat: 'SESSION', syntax: 'ls [tracks|sections|scenes|presets|chords|tempo|meter|tuning|tunings]', example: 'ls tracks', does: (l, _, args) => l.ls(args) },
  { word: 'labs', cat: 'MIX', syntax: 'labs [ir | <LAB>]', example: 'labs ir', does: (l, _, args) => l.labs(args) },
  { word: 'lines', cat: 'COMPOSE', syntax: 'lines [name]', example: 'lines acid', outside: 'it waits for the library to come', does: (l, text) => l.lines(text) },
  { word: 'genre', cat: 'COMPOSE', syntax: 'genre <name> | list [q] | intel | <field> [value] | hear | edit | differs | new <name> | back', example: 'genre list jazz', outside: 'it waits for the genres, and keeps the ones you write', does: (l, text) => l.genre(text) },
  { word: 'help', cat: 'SESSION', syntax: 'help [compose|mix|spl|menu]', example: 'help compose', does: (l, text) => l.help(text.toLowerCase()) },
  { word: 'history', cat: 'SESSION', syntax: 'history', example: 'history', does: l => l.history() },
  { word: 'alias', outside: 'it is kept on this computer', cat: 'SESSION', syntax: 'alias [name=cmd]', example: 'alias g=view score', does: (l, text) => l.alias(text) },
  { word: 'stats', cat: 'SESSION', syntax: 'stats', example: 'stats', does: l => l.stats() },
  { word: 'clear', cat: 'SESSION', syntax: 'clear', example: 'clear', does: l => l.clear() },
]);
})();

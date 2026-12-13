// STELLATE 88 core: SPL's commands (docs/STELLATE88.md 53, roadmap 5): the script being written (U.spl.src), RUN (one
// undo step, whatever it ran), the output and the line that failed, and a command inserted by its id. The language
// is ui/os/core/spl.js (S88Spl); its editor is DESIGN's SCRIPT tool (os/hires/pages/v-design.js).
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C, Doc = window.S88Doc, M = window.S88;
const A = window.S88App;
const U = window.S88State.U;
const P = window.S88Spl;

/** an example to start from: what a script looks like */
const EXAMPLE = 'spl 1\nsong.bpm value=124\nlet bars = 4\nrepeat 2 as i\n  say "PASS " + (i + 1) + ": " + len(song.tracks) + " TRACKS"\nend\n';

// a choice by its name: VALUE="MIN" for a command that takes the choice's place in its list (chord.q, fx.type ...),
// as its control would give it (C.act: the place, or the item's own value); a name it has not got, left for the check
/** @param {string} id @param {Record<string, any>} a */
const named = (id, a) => {
  if (typeof a.value !== 'string') return a;
  const c = /** @type {any} */ (C.get(id)); if (!c || (c.value && (c.value.unshow || !c.value.choices))) return a;
  let opts = null; try { opts = c.value && c.value.choices ? c.value.choices(C.ctx(), a) : c.opts ? c.opts(C.ctx(), a) : null; } catch (e) { opts = null; }
  if (!Array.isArray(opts)) return a;
  const want = a.value.trim().toUpperCase(), nm = (/** @type {any} */ o) => String(o && typeof o === 'object' ? (o.label != null ? o.label : o.name) : o).toUpperCase();
  const i = opts.findIndex(o => nm(o) === want); if (i < 0) return a;
  const o = opts[i]; return Object.assign({}, a, { value: !c.value && o && typeof o === 'object' && 'value' in o ? o.value : i });
};
// the host the language is given: the commands as the page runs them (confirmed: the script is the answer), the song
/** @type {Parameters<S88SplApi['run']>[1]} */
const host = {
  song: () => M.song,
  has: id => !!C.get(id) && !/^(spl\.|menu\.|help\.|console\.)/.test(id), // (not SPL's own, a menu's or the manual's)
  check: (id, args) => C.checkArgs(id, named(id, args)),
  exec: (id, args) => C.exec(id, named(id, args), { confirmed: true }),
  whyNot: (id, args) => C.whyNot(id, args),
  // where the machine is: what a script may ask of the screen (the chosen track, its pattern, the page, the operator)
  here: () => { const tr = M.song.tracks[U.track] || { cur: 0 }; return { track: U.track, pattern: tr.cur || 0, page: U.page, op: U.op, lores: !!(U.lo && U.lo.on), tab: U.lo ? U.lo.tab : '' }; },
  lib: name => /** @type {Promise<string | null>} */ (window.S88L.fetchText('spl/' + name + '.spl')), // (SPL's libraries: ui/spl/NAME.spl)
};
A.splHost = host; // (the headless scripts' spl lines: src/machine/main.cpp)
// a run: what it ran, as one undo step labelled RUN
/** @param {string} src */
A.splRun = async src => {
  const h0 = Doc.history.length; Doc.seal(); Doc.begin();
  let r; try { r = await P.run(src, host); } finally { Doc.end(); }
  Doc.collapse(h0, 'RUN');
  U.spl.out = r.out.slice(-200); U.spl.err = r.ok ? '' : r.error || ''; U.spl.line = r.ok ? 0 : r.line || 0; U.spl.ran = r.cmds;
  return r;
};

// ============================================================ the machine's own scripts (ui/spl/**), opened by name
// Each kind a folder of ui/spl, its scripts by file name (tests/spl.test.mjs holds the lists to the folders); the
// genres (516) are listed by ui/spl/genres/index.json and opened by name, not shown in the menu; the libraries are
// ui/spl/NAME.spl. A name is KIND/FILE, or the file alone (the first kind that has it, the genres last).
/** @type {{ kind: string, name: string, about: string, files: string[] }[]} */
const SHIPPED = [
  { kind: 'songs', name: 'SONGS', about: 'The demo songs, each from an empty machine', files: ['acid-jam', 'acid-line', 'band-river-road', 'channel-88', 'euclid', 'fifty-hertz', 'fugue', 'fugue-stellate', 'karaoke-mall', 'necklaces', 'new-river', 'quarterly-results', 'trance-gate'] },
  { kind: 'examples', name: 'EXAMPLES', about: 'Short scripts that show one thing', files: ['fugue'] },
  { kind: 'lessons', name: 'LESSONS', about: 'The console\'s lessons, run whole', files: ['acid', 'fugue'] },
  { kind: 'courses', name: 'COURSES', about: 'The courses, run whole: their examples and model answers', files: ['bass', 'counterpoint', 'drums', 'harmony'] },
  { kind: 'studios', name: 'STUDIES', about: 'THE STUDIOS\' pieces, each from an empty machine', files: ['grain-keys', 'grain-study', 'oscillator-study', 'splice-study', 'tape-study'] },
  { kind: 'racks', name: 'RACKS', about: 'Patches on DESIGN, a module at a time', files: ['east', 'west'] },
  { kind: 'pictures', name: 'PICTURES', about: 'MOTION and SOLID scenes on the VSE-88', files: ['chart', 'solid', 'title'] },
  { kind: 'mangles', name: 'MANGLES', about: 'The machine\'s mangles, written in SPL', files: ['acid', 'answer', 'call', 'canon', 'chord', 'drop', 'echo', 'euclid', 'harmony', 'harmony-voice', 'humanize', 'octave', 'roll', 'scale', 'split', 'thin', 'velocity'] },
  { kind: 'effects', name: 'EFFECTS', about: 'Insert effects written in SPL, a sample at a time', files: ['echo', 'folder', 'lowpass'] },
  { kind: 'voices', name: 'VOICES', about: 'LIVE voices written in SPL, a sample at a time', files: ['synth'] },
  { kind: '', name: 'LIBRARIES', about: 'The words the scripts use (use "NAME")', files: ['course', 'effects', 'euclid', 'fm', 'genres', 'grooves', 'lesson', 'mangles', 'presets', 'racks', 'songs', 'studios', 'writing'] },
];
A.SPL_SHIPPED = SHIPPED;
const pathOf = (/** @type {string} */ kind, /** @type {string} */ file) => (kind ? kind + '/' : '') + file;
/** a name as a script's path in ui/spl, or '' (a genre's: genres/NAME, its being there seen when it is fetched)
 * @param {string} name */
A.splFind = name => {
  const n = String(name || '').trim().toLowerCase().replace(/\.spl$/, ''); if (!/^[a-z0-9_-]+(\/[a-z0-9_-]+)?$/.test(n)) return '';
  const [a, b] = n.includes('/') ? n.split('/') : ['', n];
  if (a === 'genres') return n;
  if (a === 'libraries' || a === 'lib') return SHIPPED[SHIPPED.length - 1].files.includes(b) ? b : '';
  for (const k of SHIPPED) if ((!a || k.kind === a) && k.kind && k.files.includes(b)) return pathOf(k.kind, b);
  if (!a && SHIPPED[SHIPPED.length - 1].files.includes(b)) return b;
  return a ? '' : 'genres/' + b;
};
/** one of the machine's scripts, into SCRIPT (U.spl.src) to read and RUN @param {string} name
 * @returns {Promise<{ ok: boolean, path: string, src: string }>} */
A.splOpen = name => { const p = A.splFind(name); if (!p) return Promise.resolve({ ok: false, path: '', src: '' });
  return Promise.resolve(window.S88L.fetchText('spl/' + p + '.spl')).then(src => {
    if (src == null) return { ok: false, path: p, src: '' };
    U.spl.src = String(src).slice(0, 20000); U.spl.err = ''; U.spl.line = 0; U.spl.name = p; if (U.design) U.design.tool = SCRIPT;
    return { ok: true, path: p, src: U.spl.src }; }); };
const SCRIPT = 6; // (DESIGN's SCRIPT tool: A.DESIGN_TOOLS)
/** the menu's items: a kind a heading, its scripts under it (the genres not: GENRE DESIGN opens one, `open NAME` too) */
A.splOpenItems = () => SHIPPED.flatMap(k => /** @type {MenuItem[]} */ ([{ sep: true, label: k.name }]).concat(k.files.map(f => ({ cmd: 'spl.open', args: { name: pathOf(k.kind, f) }, label: f.toUpperCase().replace(/-/g, ' '), hint: k.name }))));

C.defs('global', [
  { id: 'spl.text', args: { value: 'str' }, label: 'SCRIPT', noIcon: 'typed', tip: 'The script',
    gen: () => ({ value: EXAMPLE }), run: (c, a) => { U.spl.src = String(a.value).slice(0, 20000); U.spl.err = ''; U.spl.line = 0; } },
  { id: 'spl.run', args: {}, label: 'RUN', icon: 'play', when: () => !!U.spl.src.trim(), whyNot: () => 'Write a script first', tip: 'Run the script',
    gen: () => ({}), run: () => A.splRun(U.spl.src).then(r => { Host.say(r.ok ? 'RAN ' + r.cmds + ' COMMANDS' : 'LINE ' + r.line + ': ' + r.error); }) },
  { id: 'spl.open', args: { name: 'str' }, label: (c, a) => a.name ? String(a.name).toUpperCase() : 'OPEN SCRIPT', icon: 'open', when: (c, a) => !!A.splFind(String(a.name || '')),
    whyNot: 'Name one of the machine\'s scripts: songs/fugue, studios/tape-study, east, house',
    tip: (c, a) => a.name ? 'Open ' + A.splFind(String(a.name)) : 'Open a script',
    gen: (c, r) => { const k = SHIPPED[Math.floor(r() * SHIPPED.length)]; return { name: pathOf(k.kind, k.files[Math.floor(r() * k.files.length)]) }; },
    run: (c, a) => A.splOpen(String(a.name)).then(o => { Host.say(o.ok ? o.path.toUpperCase() + ': RUN MAKES IT' + (/^(songs|studios|examples|lessons)\//.test(o.path) ? ', FROM AN EMPTY MACHINE' : '') : 'No script called ' + a.name); return null; }) },
  { id: 'spl.openMenu', args: { open: 'fn?' }, label: 'OPEN', icon: 'open', tip: 'Factory scripts',
    gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'spl.example', args: {}, label: 'EXAMPLE', icon: 'shText', tip: 'Example script', gen: () => ({}),
    run: () => { U.spl.src = EXAMPLE; U.spl.err = ''; U.spl.line = 0; U.spl.name = ''; } },
  { id: 'spl.insert', args: { id: 'str' }, label: (c, a) => a.id ? String(a.id) : 'INSERT', icon: 'plus', when: (c, a) => host.has(String(a.id)),
    tip: (c, a) => 'Insert ' + (a.id || 'a command'), gen: () => ({ id: 'song.bpm' }),
    run: (c, a) => { const ar = /** @type {Record<string, string>} */ ((C.get(String(a.id)) || {}).args || {}), req = Object.keys(ar).filter(k => !String(ar[k]).endsWith('?') && ar[k] !== 'fn' && ar[k] !== 'fn?');
      const line = a.id + req.map(k => ' ' + k + '=' + (/int|num/.test(String(ar[k])) ? '0' : '""')).join('');
      U.spl.src = (U.spl.src && !U.spl.src.endsWith('\n') ? U.spl.src + '\n' : U.spl.src) + line + '\n'; } },
  // FIND: what to look for; each run asks the editor for the next match (the page meets it: U.spl.seek)
  { id: 'spl.find', args: { value: 'str' }, label: 'FIND', noIcon: 'a field', tip: 'Find in the script', when: (c, a) => !!String(a.value || '').length, whyNot: () => 'Type what to find',
    gen: () => ({ value: 'song' }), run: (c, a) => { U.spl.find = String(a.value).slice(0, 60); U.spl.seek = (U.spl.seek | 0) + 1; } },
]);
})();

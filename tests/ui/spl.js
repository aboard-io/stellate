// The machine written in SPL (docs/STELLATE88.md 54): each ported part run as a script through the app's host, from
// an empty machine, and held to what the JavaScript made. A demo song: ui/spl/songs/NAME.spl, against ui/songs/NAME.json,
// both opened as the FILES page opens a song (A.setSong: the schema's defaults filled in), then compared on what plays:
// the song's settings, each track's sound, feel and mix, each pattern's notes and mangles, the sections in order.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, A = window.S88App, C = window.S88C, Doc = window.S88Doc;
  const root = path.join(__dirname, '..', '..', 'ui');
  // (a chord's numeral with its quality given: I and i are one chord to the engine, Chords.cpp)
  const deg = ch => ch && ch.q && typeof ch.deg === 'string' ? Object.assign({}, ch, { deg: ch.deg.toUpperCase() }) : ch;
  // (a note's slide and accent 0 where not given, schema.js; in any order)
  const notes = ns => ns.map(n => JSON.stringify(Object.assign({ g: 0, a: 0 }, n))).sort();
  // (an operator's engine is the voice model, read by a VOICE operator alone: on any other kind it says nothing)
  const sound = p => Array.isArray(p) ? p.map(sound) : p && p.ops ? Object.assign({}, p, { ops: p.ops.map(o => o.type === 'VOICE' ? o : Object.assign({}, o, { engine: 0 })) }) : p;
  /** what a song plays (drum tracks: their kit, not a patch; FOLLOW is for notes only) */
  const plays = s => ({
    song: { name: s.name, bpm: s.bpm, swing: s.swing, swingDiv: s.swingDiv, key: s.key, scale: s.scale, master: s.master, mix: s.mix, fxOrder: s.fxOrder || [0, 1, 2], fx: s.fx.map(f => Object.assign({ div: 0, feed: 0 }, f)), progs: s.progs.map(p => ({ chords: p.chords.map(deg), home: deg(p.home || p.chords[0]) })) }, // (no home: the first chord, schema.js)
    tracks: s.tracks.map(t => ({ name: t.name, mode: t.mode, level: t.level, pan: t.pan, sends: t.sends, human: t.human, groove: t.groove, div: t.div, inserts: t.inserts, eq: t.eq,
      follow: t.mode === 3 ? null : t.follow, sound: t.mode === 3 ? sound(t.kit) : sound(t.patch),
      pats: t.patterns.map(p => ({ name: p.name, len: p.len, notes: notes(p.notes), mangles: p.mangles, lanes: p.lanes, subs: (p.subs || []).map(u => Object.assign({}, u, { vars: u.vars.map(x => ({ rep: x.rep, notes: notes(x.notes) })) })) })) })),
    sections: s.sections.map(x => { const sc = s.scenes.find(c => c.id === x.scene) || {}; return { bars: x.bars, scene: sc.name, pats: sc.pats, prog: Math.max(0, s.progs.findIndex(p => p.id === sc.prog)) }; }), // (a scene without a sequence plays the first, A.progOfScene)
  });
  /** the first place two values part, as a path */
  const canon = (/** @type {any} */ v) => JSON.stringify(v, (k, o) => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map(q => [q, o[q]])) : o);
  const apart = (x, y, p = '') => {
    if (canon(x) === canon(y)) return null; // (the same values: a field's place in its object plays no part)
    if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const d = apart(x[k], y[k], p + '.' + k); if (d) return d; } }
    return p + ': ' + String(JSON.stringify(x)).slice(0, 120) + ' (SPL) against ' + String(JSON.stringify(y)).slice(0, 120) + ' (JS)';
  };
  for (const name of fs.readdirSync(path.join(root, 'spl', 'songs')).filter(f => f.endsWith('.spl')).map(f => f.replace(/\.spl$/, '')))
    T['spl: the demo song ' + name.toUpperCase().replace(/-/g, ' ') + ', written in SPL, plays as the one the JavaScript made'] = async () => {
      const start = V.clone(M.song);
      try {
        await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
        const r = await window.S88Spl.run(fs.readFileSync(path.join(root, 'spl', 'songs', name + '.spl'), 'utf8'), A.splHost);
        assert(r.ok, name + '.spl, line ' + r.line + ': ' + r.error);
        const made = V.clone(M.song);
        A.setSong(made); H.frames(1); const a = plays(V.clone(M.song));
        A.setSong(JSON.parse(fs.readFileSync(path.join(root, 'songs', name + '.json'), 'utf8'))); H.frames(1); const b = plays(V.clone(M.song));
        const d = apart(a, b); assert(!d, 'they part at ' + d);
      } finally { A.setSong(start); H.frames(1); }
    };
  // what the demo songs' scripts lean on: a sung line in one note.add, SAME WORDS AS counted as vid.from counts, and
  // FOLLOW on a drum track (OFF from the start, OFF taken, the rest refused)
  T['spl: note.add writes the words, track.wordsFrom counts tracks from 1, a drum track follows nothing'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      const drums = M.song.tracks.map((t, i) => t.mode === 3 ? i : -1).filter(i => i >= 0);
      assert(drums.length && drums.every(i => M.song.tracks[i].follow === 'OFF'), 'the empty machine\'s drum tracks follow nothing: ' + drums.map(i => M.song.tracks[i].follow));
      const r = await window.S88Spl.run([
        'track.follow t=' + drums[0] + ' value=0',
        'track.select t=2', 'pattern.len value=16',
        'note.add notes=[{s: 0, n: 60, l: 2}, {s: 4, n: 62, l: 2}, {s: 4, n: 55, l: 2}, {s: 8, n: 64, l: 4, w: "home"}] words="wea- ther"',
        'track.select t=3', 'note.add notes=[{s: 0, n: 48, l: 2}]', 'track.wordsFrom value=3',
      ].join('\n'), A.splHost);
      assert(r.ok, 'line ' + r.line + ': ' + r.error);
      const ns = M.song.tracks[2].patterns[M.song.tracks[2].cur].notes, w = ns.map(n => n.w || '');
      assert.deepStrictEqual(w, ['wea-', 'ther', '', 'home'], 'a syllable an onset (the chord\'s top note), a note\'s own word kept: ' + JSON.stringify(w));
      assert.strictEqual(M.song.tracks[3].wordsFrom, 2, 'value=3 is the third track (index 2), as vid.from counts');
      assert.strictEqual(C.describe('track.wordsFrom', {}).value, 3, 'and the control shows the same number');
      assert(C.exec('track.wordsFrom', { value: 0 }) !== false && M.song.tracks[3].wordsFrom === -1, 'value=0: its own words');
      assert(C.exec('track.wordsFrom', { value: 4 }) !== false && M.song.tracks[3].wordsFrom === -1, 'itself: no choice, its own');
      const byName = await window.S88Spl.run('track.wordsFrom value="' + M.song.tracks[2].name + '"', A.splHost);
      assert(byName.ok && M.song.tracks[3].wordsFrom === 2, 'a track by its name: ' + byName.error);
      assert(!C.can('track.follow', { t: drums[0], value: 1 }) && /drum track follows nothing/.test(C.whyNot('track.follow', { t: drums[0], value: 1 })), 'DEGREE on a drum track: refused, and why');
      const bad = await window.S88Spl.run('track.select t=' + drums[0] + '\nnote.add notes=[{s: 0, n: 0}] words="la"', A.splHost);
      assert(!bad.ok, 'words on a drum track: refused');
    } finally { A.setSong(start); H.frames(1); }
  };
  // SCRIPT's editor: line numbers, colours by kind, the caret's line, brackets, an error marked on its line, the keys
  // (Enter keeps the indent, Tab and shift-Tab indent and outdent the lines selected), FIND, undo
  const editor = () => { const U = H.U; H.page('design'); window.S88C.exec('design.tool', { value: 6 }); H.frames(2); return U; };
  T['spl-editor: the colours by kind: keywords, numbers, strings, comments, commands, functions'] = () => {
    const src = 'say 1  # hi\nsong.bpm value=124\nlet b = max(1, 2)\nsay "X " + b\nmangle M\nend\n', k = window.S88Spl.paint(src), at = w => k[src.indexOf(w)];
    assert.deepStrictEqual([at('say'), at('1  #'), at('# hi'), at('song.bpm'), at('124'), at('let'), at('max'), at('"X '), at('mangle'), at('b\nmangle'), at('value')], [1, 2, 4, 5, 2, 1, 6, 3, 7, 0, 0]);
    assert.strictEqual(k.length, src.length, 'a kind a character');
    assert.strictEqual(window.S88Spl.paint('say "open').length, 9, 'a broken line coloured as far as it reads');
  };
  T['spl-editor: line numbers in the gutter, the words in their colours, the failing line marked'] = () => {
    const U = editor(), G = H.G, C = window.S88C, src0 = U.spl.src, seen = [];
    const t0 = G.text; G.text = (x, cy, s, c, f) => { seen.push({ x, s, c }); return t0(x, cy, s, c, f); };
    try {
      C.exec('spl.text', { value: 'song.bpm value=120\nrepeat 2\n  say "HI"  # a greeting\nend\nlet x = (1 + 2\n' }); H.frames(1);
      const box = H.hit('sp.src'); assert(box, 'the editor');
      const nums = seen.filter(t => /^\d+$/.test(t.s) && t.x > box.x && t.x < box.x + 30).map(t => t.s);
      assert.deepStrictEqual(nums.slice(0, 6), ['1', '2', '3', '4', '5', '6'], 'a number a line: ' + nums);
      const col = w => (seen.find(t => t.s.includes(w) && t.x > box.x + 10) || {}).c;
      assert.deepStrictEqual([col('song.bpm'), col('repeat'), col('"HI"'), col('# a greeting'), col('120')], ['mB', 'mQl', 'mGl', 'g7', 'amberDk'], 'commands, keywords, strings, comments, numbers in their colours');
      assert(seen.some(t => t.s === '5' && t.c === 'white'), 'line 5 (the bracket not closed) marked in the gutter');
    } finally { G.text = t0; U.spl.src = src0; H.frames(1); }
  };
  T['spl-editor: page through wrapped source, find a word and change only that word'] = () => {
    const U = editor(), K = H.K, C = window.S88C, saved = { ...U.spl };
    try {
      const src = '# ' + 'listen for the echo '.repeat(600) + 'answer\nsay 1';
      C.exec('spl.text', { value: src }); H.frames(2); H.clickId('sp.src');
      H.key('Home', { ctrlKey: true }); H.key('PageDown');
      assert(K.scrolls['sp.src:text'].y > 0 && K.edit.caret < src.indexOf('answer'));
      H.key('PageUp'); assert.strictEqual(K.scrolls['sp.src:text'].y, 0);
      C.exec('spl.find', { value: 'answer' }); H.frames(2);
      assert.strictEqual(window.S88Text.selected(K.edit), 'answer');
      H.type('return'); H.key('Enter', { ctrlKey: true });
      assert.strictEqual(U.spl.src, src.replace('answer', 'return'));
    } finally { K.cancelEdit(); Object.assign(U.spl, saved); H.frames(1); }
  };
  T['spl-editor: Enter keeps the indent, Tab and shift-Tab indent the lines, brackets matched, FIND selects, undo'] = () => {
    const U = editor(), K = H.K, C = window.S88C, TX = window.S88Text, src0 = U.spl.src;
    try {
      C.exec('spl.text', { value: 'repeat 2' }); H.frames(1);
      H.clickId('sp.src'); const ed = K.edit; assert(ed && ed.id === 'sp.src', 'open');
      TX.goTo(ed, ed.value.length); H.key('Enter'); assert.strictEqual(ed.value, 'repeat 2\n  ', 'a block opened: two spaces in');
      H.type('say 1'); H.key('Enter'); assert.strictEqual(ed.value, 'repeat 2\n  say 1\n  ', 'the indent kept');
      TX.selectAll(ed); H.key('Tab'); assert.strictEqual(ed.value, '  repeat 2\n    say 1\n    ', 'Tab: every line in');
      H.key('Tab', { shiftKey: true }); H.key('Tab', { shiftKey: true }); assert.strictEqual(ed.value, 'repeat 2\nsay 1\n', 'shift-Tab: out');
      H.key('z', { metaKey: true }); assert.strictEqual(ed.value, 'repeat 2\n  say 1\n  ', 'undo');
      H.key('z', { metaKey: true, shiftKey: true }); assert.strictEqual(ed.value, 'repeat 2\nsay 1\n', 'redo');
      ed.value = 'say max(1, 2)\nsay 3\nsay 1'; TX.goTo(ed, 7);
      const fr = [], f0 = H.G.frame; H.G.frame = (x, y, w, h, c, t) => { fr.push(c); return f0(x, y, w, h, c, t); }; try { H.frames(1); } finally { H.G.frame = f0; }
      assert(fr.filter(c => c === 'select').length >= 2, 'the bracket at the caret and its partner framed');
      K.commitEdit(); H.frames(1);
      C.exec('spl.find', { value: 'say' }); H.frames(1); assert(K.edit && K.edit.id === 'sp.src' && TX.selected(K.edit) === 'say', 'FIND: the editor open, the match selected');
      const first = TX.range(K.edit)[0]; C.exec('spl.find', { value: 'say' }); H.frames(1); assert(TX.range(K.edit)[0] > first, 'again: the next');
      K.commitEdit(); H.frames(1); assert(H.hit('sp.find') && H.hit('sp.next'), 'FIND and NEXT on the page');
    } finally { K.edit = null; U.spl.src = src0; H.frames(1); }
  };
  T['spl-editor: Tab follows local names, chip vocabulary and library imports without running the draft'] = async () => {
    const U = editor(), K = H.K, TX = window.S88Text, saved = { ...U.spl };
    const tab = value => A.splComplete(value, value.length).insert;
    try {
      await A.consoleLine('let consoleOnly = 1');
      assert.strictEqual(tab('say consoleO'), '', 'a script cannot see the REPL session');
      assert.strictEqual(tab('let colour = 2\n# let colourful = 4\nsay colou'), 'r ');
      assert.strictEqual(tab('say "song.bp'), '');
      assert.strictEqual(tab('say 1 # song.bp'), '');
      assert.strictEqual(tab('song.bpm va'), 'lue=');
      assert.strictEqual(tab('song.bpm value=80 va'), '');
      assert.strictEqual(tab('let outerName = 2\ndef place(offset)\n  return outerN'), '');
      assert.strictEqual(tab('def place(offset)\n  return offse'), 't ');
      assert.strictEqual(tab('def place(offset)\n  return offset\nend\nlet x = plac'), 'e');
      assert.strictEqual(tab('repeat 2 as turnIndex\n  say turnI'), 'ndex ');
      assert.strictEqual(tab('repeat 2 as turnIndex\nend\nsay turnI'), '');
      assert.strictEqual(tab('for target in [] as cursor\n  say targe'), 't ');
      assert.strictEqual(tab('use "panels"\nlet x = slid'), 'er', 'panels imports controls');
      assert.strictEqual(tab('use "music"\nsay notena'), 'me', 'music imports the same names as courses');
      assert.strictEqual(tab('use "panels"\nlet x = here.ord'), 'er ');
      assert.strictEqual(tab('let x = slid'), '');
      assert.strictEqual(tab('mangle TEST\n  vel = velo'), 'city ');
      assert.strictEqual(tab('mangle TEST makes\n  vel = velo'), '');
      assert.strictEqual(tab('effect TEST\n  song.bp'), '');
      assert.strictEqual(tab('effect TEST\n  let pitch = trackN'), 'ote ');
      assert.strictEqual(tab('effect TEST\n  let phase = beatP'), 'hase');
      assert.strictEqual(tab('effect TEST\n  knob POWER = 50\n  control POW'), 'ER ');
      const src = fs.readFileSync(path.join(root, 'spl', A.splPaths['effects/tremolo'] + '.spl'), 'utf8');
      const draft = src.replace('1 / speed', '1 / spe');
      C.exec('spl.text', { value: draft }); H.frames(2); H.clickId('sp.src');
      const ed = K.edit;
      TX.goTo(ed, draft.indexOf('spe)') + 3); H.key('Tab');
      assert.strictEqual(ed.value, src, 'the right suffix inserted before an operator');
      H.key('z', { metaKey: true }); assert.strictEqual(ed.value, draft);
      H.key('z', { metaKey: true, shiftKey: true }); assert.strictEqual(ed.value, src);
      TX.selectAll(ed); TX.insert(ed, 'effect TEST # open', 'paste'); H.key('Enter');
      assert.strictEqual(ed.value, 'effect TEST # open\n  ');
    } finally { K.edit = null; A.consoleReset(); Object.assign(U.spl, saved); H.frames(1); }
  };
  T['spl-editor: Tab and live hints connect map fields to the control label without running a script'] = async () => {
    const U=editor(), K=H.K, saved={...U.spl}, before=JSON.stringify(M.song);
    const top='use "panels"\nlet pitch = slider("pitch", "Tilt", -30, 45, 18)\n';
    const tab=s=>A.splComplete(s,s.length).insert, hint=s=>A.splCallHint(s,s.length);
    try {
      assert.match(hint(top+'say pitch.'),/Tilt.*value/);
      assert.match(hint(top+'say pitch.valeu'),/Tilt.*Tab for pitch.value/);
      assert.strictEqual(tab(top+'say pitch.v'),'alue ');
      assert.strictEqual(tab(top+'pitch = 1\nsay pitch.v'),'');
      assert.strictEqual(tab(top+'def local(pitch)\n  return pitch.v'),'');
      assert.strictEqual(tab(top+'for pitch in []\n  say pitch.v'),'');
      assert.strictEqual(tab(top+'def slider(a)\n return a\nend\nsay pitch.v'),'');
      assert.strictEqual(tab(top+'say "pitch.v'),'');
      assert.strictEqual(hint(top+'# pitch.valeu'),'');
      assert.strictEqual(tab('use "controls"\nlet face=choice("face","Font",["A","B"],0)\nsay face.se'),'lected ');
      const src=top+'solid.cam key="pitch" value=pitch.v';
      C.exec('spl.text',{value:src}); H.frames(2); H.clickId('sp.src');
      H.key('End',{ctrlKey:true}); H.frames(2);
      assert(H.texts.some(t=>/Tilt.*pitch.value/.test(t.s)),JSON.stringify(H.texts.slice(-6)));
      H.key('Tab'); assert.strictEqual(K.edit.value.trim(),src+'alue');
      H.key('z',{metaKey:true}); assert.strictEqual(K.edit.value,src);
      H.type('aleu'); H.frames(2);
      H.key('Tab'); assert.strictEqual(K.edit.value,src+'alue');
      H.key('z',{metaKey:true}); assert.strictEqual(K.edit.value,src+'aleu');
      assert.strictEqual(JSON.stringify(M.song),before);
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: call hints follow imported arguments and the innermost unfinished call'] = async () => {
    const U=editor(), K=H.K, saved={...U.spl}, before=JSON.stringify(M.song);
    const hint=src=>A.splCallHint(src,src.length);
    const use='use "panels"\n';
    try {
      assert.match(hint('effect TEST\nlet level = toDb('),/^1\/1 amplitude/);
      assert.match(hint('effect TEST\nlet gain = fromDb('),/^1\/1 decibels/);
      assert.match(hint('effect TEST\nlet wet = svfLow(left, hz, '),/^3\/3 resonance/);
      assert.match(hint('effect TEST\nlet wave = sinTurns('),/^1\/1 turns/);
      assert.match(hint('effect TEST\nlet x = sampleHold(left, '),/^2\/2 trigger/);
      assert.match(hint('effect TEST\nlet p = phaseHz('),/^1\/1 rateHz/);
      const fx='effect TEST\nlet voice = bands(16, 120, ';
      assert.match(hint(fx),/^3\/5 highHz/);
      assert.match(hint('effect TEST\nlet x = stepMask("x.x.", '),/^2\/2 step/);
      assert.match(hint('effect TEST\nlet x = syncPhase(1, '),/^2\/2 freeHz/);
      assert.match(hint('effect TEST\nlet x = glide(1, '),/^2\/2 amount/);
      assert.match(hint('effect TEST\nlet x = feedbackDelay(tape, left, 4, '),/^4\/5 feedback/);
      assert.match(hint('effect TEST\nlet x = noiseHz(5, '),/^2\/2 rateHz/);
      assert.match(hint('effect TEST\nlet x = delaySamples(tape, left, '),/^3\/3 samples/);
      assert.match(hint('effect TEST\nlet bright = highpass(left, '),/^2\/3 frequency/);
      assert.match(hint('effect TEST\nhighpass('),/^1\/2 frequency/);
      assert.match(hint('effect TEST\nlet x = keyBands(voice, sawPair(45, '),/^2\/4 detuneRatio/);
      assert.match(hint('effect TEST\nlet x = waveFold(2, 0, '),/^3\/3 rate/);
      assert.strictEqual(hint('effect TEST\n# bands('),'');
      assert.match(hint('say pitch('),/use "pitch"/);
      assert.match(hint('use "music"\nsay pitch('),/^1\/1 word/);
      assert.match(hint(use+'let x=slider("a,b", "label", '),/^3\/5 low/);
      assert.match(hint(use+'let x=slider("a", "label", max(1, 2),\n# ) ,\n'),/^4\/5 high/);
      assert.match(hint('use "music"\nsay melody([1, 2], [1, '),/^2\/2 lengths/);
      assert.match(hint('use "music"\nsay pitches(pitch('),/^1\/1 word/);
      assert.match(hint('use "music"\nsay pitch("C4", '),/Too many/);
      assert.match(hint('use "music"\ndef pitch(custom)\n return custom\nend\nsay pitch('),/^1\/1 custom/);
      assert.strictEqual(hint('say "pitch("'),'');
      assert.strictEqual(hint('say 1 # pitch('),'');
      assert.strictEqual(hint('def pitch('),'');
      assert.strictEqual(hint('use "music"\nsay [1\nsay pitch('),'');
      assert.strictEqual(hint('use "music"\nsong.bpmm value=100\nsay pitch('),'');
      const draft='use "music"\nsay pitches("C4", ';
      C.exec('spl.text',{value:draft}); H.frames(2); H.clickId('sp.src');
      H.key('End',{ctrlKey:true}); H.frames(2);
      assert(H.texts.some(t=>t.s.includes('2/2 offsets')),JSON.stringify(H.texts.slice(-6)));
      assert.strictEqual(JSON.stringify(M.song),before);
      const result=await window.S88Spl.run('use "music"\nsay pitches("C4")', A.splHost);
      assert(!result.ok && result.line===2 && result.error.includes('pitches(root, offsets)'),result.error);
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: spelling hints keep the failing line and decline ambiguous guesses'] = async () => {
    const P = window.S88Spl;
    const source = fs.readFileSync(path.join(root, 'spl', A.splPaths['effects/tremolo'] + '.spl'), 'utf8');
    const parsed = P.parse(source.replace('DEPTH *', 'DETPH *'));
    assert(!parsed.ok && parsed.line === source.split('\n').findIndex(line=>line.includes('DEPTH *'))+1 && parsed.error.includes('Did you mean DEPTH?'), JSON.stringify(parsed));
    const run = src => P.run(src, A.splHost);
    const cmd = await run('song.bpmx value=90');
    assert(!cmd.ok && !cmd.cmds && cmd.line === 1 && cmd.error.includes('song.bpm?'), JSON.stringify(cmd));
    const local = await run('let colour = 1\nsay coluor');
    assert(!local.ok && local.line === 2 && local.error.includes('colour?'), JSON.stringify(local));
    const tied = await run('let blue = 1\nlet glue = 2\nsay flue');
    assert(!tied.ok && !tied.error.includes('Did you mean'));
    const lib = await run('use "panels"\nlet x = slidr()');
    assert(!lib.ok && lib.error.includes('slider?'), JSON.stringify(lib));
  };
  T['spl-editor: panel buttons complete actions and declared control keys'] = async () => {
    const U=editor(), K=H.K, track=U.track, saved={...U.spl}, before=JSON.stringify(M.song);
    const top='use "panels"\nlet title="Check"\nlet amount=slider("turn","Rotation",-8,8,1)\n';
    const hint=s=>A.splCallHint(s,s.length);
    const tab=s=>A.splComplete(s,s.length);
    try {
      assert.match(hint(top+'let panel=[button("after'),/Hear the preview/);
      assert.match(hint(top+'let panel=[presetbutton("turn'),/Rotation.*-8 to 8/);
      assert.strictEqual(tab(top+'let panel=[button("seq').insert,'uence');
      assert.strictEqual(tab(top+'let panel=[presetbutton("tu').insert,'rn');
      for (const s of ['let panel=[button("ap',top+'# button("ap',top+'let panel=[button("stop","ap',
        top+'def button(a,b)\n return a\nend\nlet x=button("ap'])
        assert.strictEqual(tab(s).insert,'');
      const bad=top+'let panel=[amount,\n  presetbutton("trun","Reset",0)]';
      C.exec('spl.text',{value:bad});
      const result=await A.splRun(bad); assert(!result.ok && result.line===5); H.frames(2);
      H.clickId('sp.src'); window.S88Text.goTo(K.edit,bad.indexOf('trun')+4); H.frames(2);
      H.key('Tab'); assert.strictEqual(K.edit.value,bad.replace('trun','turn'));
      K.commitEdit();
      assert((await A.splRun(U.spl.src)).ok);
      A.selectTrack(1);
      const orbit=fs.readFileSync(path.join(root,'spl','panels','orbit.spl'),'utf8');
      const reset=orbit.replace('presetbutton("gate", "Swap inside and outside", other)','presetbutton("turn", "Reset rotation", 0)');
      assert.notStrictEqual(reset,orbit);
      C.exec('spl.text',{value:reset});
      const preview=await A.splRun(reset); assert(preview.ok,preview.error);
      await C.exec('spl.action',{action:'preset',row:2});
      assert.strictEqual(A.panelControl('turn').value,0);
      assert.strictEqual(JSON.stringify(M.song),before);
    } finally { A.closePanel(); K.cancelEdit(); A.selectTrack(track); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: transition steps map pad names to the chip and stop bad rows before Run'] = async () => {
    const U=editor(), K=H.K, saved={...U.spl}, before=JSON.stringify(M.song), history=Doc.history.length;
    const top='section.transition k=here.section mode="SPACE" steps=[\n  {op: "';
    const score=op=>top+op+'", parts: 1}\n]';
    try {
      for (const pad of M.TRANSITIONS.filter(t=>t.op)) {
        const src=score(pad.name), caret=top.length+pad.name.length;
        const change=A.splChange(src,caret,caret,'Tab',false,'script');
        assert.strictEqual(src.slice(0,change.from)+change.text+src.slice(change.to),score(pad.op));
        assert(A.splCallHint(score(pad.op),top.length+pad.op.length).includes(pad.tip));
      }
      const complete=s=>A.splComplete(s,s.length);
      assert.deepStrictEqual(complete(top).list,M.TX_OPS);
      assert.strictEqual(complete(top+'ECHO').insert,'OUT');
      assert.strictEqual(complete(top+'REVRESE').insert,'REVERSE');
      assert.strictEqual(complete('let a={op:"ECHO').insert,'');
      assert.strictEqual(complete(top+'DRY",parts:1},\n# {op:"ECHO').insert,'');
      assert(A.splInspect('let n=2\n'+score('DRY').replace('parts: 1','parts: n')).ok);
      for (const [bad,hint] of [
        [score('FILTER DROP'),/FILTERDROP/],
        [score('GATE').replace('parts: 1','parts: 17'),/1 to 16/],
        [score('DRY').replace('parts:', 'part:'),/op and parts/],
        [score('DRY').replace('parts:','parts: 3, parts:'),/Duplicate/],
        [score('AUTO').replace('}', '}, {op:"DRY", parts:1}'),/whole transition/]
      ]) {
        const issue=A.splInspect(bad);
        assert(!issue.ok && issue.line===2,JSON.stringify(issue));
        assert.match(issue.error,hint);
        const r=await A.splRun('song.init\n'+bad);
        assert(!r.ok && r.cmds===0 && r.line===3 && r.error===issue.error,JSON.stringify(r));
      }
      assert.match(A.splInspect('section.transition k=0 mode="FILTERDROP"').error,/FILTER DROP/);
      const draft=score('HALF TIME');
      C.exec('spl.text',{value:draft}); H.frames(2);
      H.clickId('sp.src'); window.S88Text.goTo(K.edit,top.length+9); H.frames(1);
      assert.match(V.scriptField().hint,/Tab for HALF/);
      H.key('Tab'); H.frames(2);
      assert.strictEqual(K.edit.value,score('HALF'));
      assert(H.hit('sp.tx.hear') && !V.scriptField().message);
      assert.strictEqual(JSON.stringify(M.song),before);
      assert.strictEqual(Doc.history.length,history);
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: panel errors stay marked inside a call until the draft changes'] = async () => {
    const U=editor(), K=H.K, saved={...U.spl};
    const src='use "panels"\nlet title="Check"\nlet panel=[\n  steps("gate","Gate",[1,2])\n]';
    const draw=H.G.rtext, marks=[];
    H.G.rtext=(x,y,s,c,f)=>{if (s==='4' && c==='white') marks.push(x); return draw(x,y,s,c,f);};
    try {
      C.exec('spl.text',{value:src});
      const result=await A.splRun(src); assert(!result.ok); H.frames(2);
      H.clickId('sp.src'); window.S88Text.goTo(K.edit,src.indexOf('2]')); marks.length=0; H.frames(2);
      assert(H.texts.some(t=>t.s.includes('Gate') && t.s.includes('zeroes')),JSON.stringify(H.texts.slice(-8)));
      const box=H.hit('sp.src');
      assert(marks.some(x=>x>box.x && x<box.x+32),'line 4 marked in the gutter');
      H.key('Delete'); H.type('0'); H.frames(1);
      assert(!V.scriptField().message); assert(V.scriptField().hint);
    } finally { H.G.rtext=draw; K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: pixel rows explain the actual chip schedule, repair wires and catch overflow before Run'] = async () => {
    const U=editor(), K=H.K, saved={...U.spl}, before=JSON.stringify(M.song), history=Doc.history.length;
    const src=fs.readFileSync(path.join(root,'spl','pictures','lava.spl'),'utf8');
    const line=(s,token)=>s.slice(0,s.indexOf(token)).split('\n').length;
    try {
      for (const [token,scope] of [['oct','RAMP  FRAME'],['col','MULS  COL'],['row','MULS  ROW'],['colour','SEL  PIXEL']]) {
        const hint=A.splCallHint(src,src.indexOf('["'+token+'"')+2);
        assert(hint.includes(scope) && hint.includes('64/64 steps') && hint.includes('4 cyc/px'),hint);
      }
      for (const [word,typo] of [['RAMP','RMAP'],['span','spna'],['three','thre']]) {
        const bad=src.replace('"'+word+'"','"'+typo+'"'), pos=bad.indexOf('"'+typo+'"')+1+typo.length;
        const issue=A.splInspect(bad);
        assert(!issue.ok && issue.line===line(bad,'"'+typo+'"') && issue.error.includes('Try "'+word+'"'),issue.error);
        C.exec('spl.text',{value:bad}); H.frames(2); H.clickId('sp.src');
        window.S88Text.goTo(K.edit,pos); H.frames(1);
        H.key('Tab'); H.frames(1);
        assert.strictEqual(K.edit.value,src);
        assert(V.scriptField().hint.includes('64/64'));
        K.cancelEdit();
      }
      const many='design.pixel name="FULL" nodes=[\n'+Array.from({length:65},(_,i)=>'["n'+i+'","TIME",0,0]').join(',\n')+']';
      assert.strictEqual(A.splInspect(many).line,66);
      assert.match(A.splInspect(many).error,/65 nodes/);
      const over=src.replace('"b":"three"','"b":3');
      const issue=A.splInspect(over,'design');
      assert.strictEqual(issue.line,line(src,'["offset"'));
      assert.match(issue.error,/colour.*65.*"three".*offset.b/);
      const run=await A.splRun('song.bpm value=99\n'+over);
      assert(!run.ok && run.cmds===0 && run.line===issue.line+1 && run.error===issue.error);
      const bad=src.replace('"span":132','"span":500');
      assert.match(A.splInspect(bad).error,/oct.span.*1 to 256/);
      const duplicate=src.replace('["north",','["east",');
      assert.strictEqual(A.splInspect(duplicate).line,line(src,'["north"'));
      const cycle=src.replace('"a":"oct"','"a":"offset"');
      assert.strictEqual(A.splInspect(cycle).line,line(src,'["offset"'));
      assert(A.splInspect('let nodes=[]\ndesign.pixel name="MADE" nodes=nodes').ok,'computed graphs are checked by the runtime');
      assert.strictEqual(JSON.stringify(M.song),before);
      assert.strictEqual(Doc.history.length,history);
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: a failed new-song study restores the song, selection, undo and redo'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song),track=U.track,design={...U.design};
    try {
      await C.exec('song.init',{},{confirmed:true});
      C.exec('song.bpm',{value:137}); C.exec('song.swing',{value:61}); Doc.undo();
      V.selectTrack(3);
      const before=JSON.stringify(M.song),past=Doc.history.slice(),future=Doc.future.slice();
      const result=await A.splRun('use "studios"\nsong.init\nlet delta = 60\ntool(1,"TAPE LOOP",{length:40})\ntool(2,"PLATE",{decay:delta*2})');
      assert(!result.ok && result.line===5 && result.cmds>0,result.error);
      assert.match(result.error,/PLATE DECAY/);
      assert.strictEqual(M.song.bpm,137);
      assert.strictEqual(JSON.stringify(M.song),before);
      assert.strictEqual(U.track,3);
      assert.deepStrictEqual(Doc.history,past);assert.deepStrictEqual(Doc.future,future);
      assert(Doc.shadowEquals());
      Doc.redo();assert.strictEqual(M.song.swing,61);
      for (let i=0;i<205;i++) {Doc.seal(); C.exec('song.bpm',{value:137+i%2});}
      const full=Doc.history.slice();
      const failed=await A.splRun('song.init\nsong.bpm value=93\nfail "Stopped"');
      assert.match(failed.error,/Song restored/);
      assert.strictEqual(Doc.history.length,200);
      assert.strictEqual(Doc.history[0],full[0]);
      assert.strictEqual(Doc.history.at(-1),full.at(-1));
      const success=await A.splRun('song.init\nsong.bpm value=99');
      assert(success.ok);assert.strictEqual(M.song.bpm,99);
      Doc.undo();assert.strictEqual(M.song.bpm,137);assert.strictEqual(M.song.swing,61);
    } finally {Doc.load(song);V.selectTrack(track);Object.assign(U.spl,saved);Object.assign(U.design,design);H.frames(1);}
  };
  T['spl-editor: an intervening edit prevents a failed study from rewinding someone else’s work'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song),host=A.splHost,exec=host.exec;
    try {
      await C.exec('song.init',{},{confirmed:true}); C.exec('song.bpm',{value:137});
      let release;
      host.exec=(id,args)=>{
        const result=exec(id,args);
        return id==='song.init'?new Promise(resolve=>{release=()=>resolve(result);}):result;
      };
      const pending=A.splRun('song.init\nfail "Stopped"');
      C.exec('song.swing',{value:65});
      release();
      const r=await pending;
      assert(!r.ok && !r.error.includes('restored'));
      assert.strictEqual(M.song.swing,65);
      Doc.undo();assert.strictEqual(M.song.bpm,120,'the swing edit is independent');
      Doc.undo();assert.strictEqual(M.song.bpm,137);
    } finally {host.exec=exec;Doc.load(song);Object.assign(U.spl,saved);H.frames(1);}
  };
  T['spl-editor: a library wait never captures a separate edit in Run'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song),host=A.splHost,lib=host.lib;
    try {
      await C.exec('song.init',{},{confirmed:true});
      let release;
      host.lib=()=>new Promise(resolve=>{release=resolve;});
      const pending=A.splRun('use "slow"\nsong.bpm value=135');
      C.exec('song.swing',{value:65});
      release('def noop()\n  return 0\nend');
      assert((await pending).ok);
      Doc.undo();assert.strictEqual(M.song.bpm,120);
      assert.strictEqual(M.song.swing,65);
      Doc.undo();assert.notStrictEqual(M.song.swing,65);
    } finally {host.lib=lib;Doc.load(song);Object.assign(U.spl,saved);H.frames(1);}
  };
  T['spl-editor: Loss controls share names, units and errors with the machine panels'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song);
    const tab=s=>A.splComplete(s,s.length);
    const lead='loss.set k=0 key="';
    try {
      await C.exec('song.init',{},{confirmed:true});
      const before=JSON.stringify(M.song);
      assert.equal(tab(lead+'playb').insert,'ack');
      assert.equal(tab(lead+'target" value="Play').insert,'back');
      assert.equal(tab(lead+'speed" value="3.75 ').insert,'ips');
      assert.equal(tab(lead+'speed" value="3.7 ips').insert,'');
      assert.equal(tab('# '+lead+'target" value="Play').insert,'');
      const tip=lead+'playback" value="50%"';
      assert.match(A.splCallHint(tip,tip.length),/octave down/);
      for(const [bad,pattern] of [['playbak" value=100',/playback/],['speed" value="50%"',/3.75 ips/],
          ['playback" value=375',/50%/],['target" value="speed"',/Drift/],['period" value=-3',/Hz/]]) {
        const src='song.bpm value=140\nif 1\n  '+lead+bad+'\nend';
        const issue=A.splInspect(src);
        assert.equal(issue.line,3);
        assert.match(issue.error,pattern);
        const r=await A.splRun(src);
        assert(!r.ok && r.line===3 && !r.cmds,r.error);
        assert.equal(JSON.stringify(M.song),before);
      }
      const r=await A.splRun('loss.length k=0 tracks=1 value="1 bar"\n'+
        ['medium" value="Tape"', 'playback" value="50%"', 'speed" value="3.75 ips"',
         'copy" value="Freeze"', 'target" value="Playback"', 'amount" value="40%"',
         'period" value="3 beats"'].map(s=>lead+s).join('\n'));
      assert(r.ok,r.error);
      const {medium,playback,speed,copy,target,amount,period}=M.song.loss[0];
      assert.deepEqual([medium,playback,speed,copy,target,amount,period],[1,50,375,0,6,40,12]);
      Doc.undo(); assert.equal(JSON.stringify(M.song),before);
      const dynamic=await A.splRun('let rate=376\n'+lead+'speed" value=rate');
      assert(!dynamic.ok && dynamic.line===2 && /3\.75 ips/i.test(dynamic.error),dynamic.error);
    } finally {Doc.load(song);Object.assign(U.spl,saved);}
  };
  T['spl-editor: capture lengths use the Record labels and catch mistakes before edits'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song);
    const lead='loss.length k=0 tracks=1 value="';
    const tab=s=>A.splComplete(s,s.length);
    try {
      await C.exec('song.init',{},{confirmed:true});
      const before=JSON.stringify(M.song);
      assert.equal(tab(lead+'2 ba').insert,'rs');
      assert.equal(tab(lead+'5 bars').insert,'');
      assert.equal(tab('insert.duration t=0 slot=0 value="1 ba').insert,'r');
      for (let n=1;n<=64;n++) assert.equal(A.durationWords.get('loss.length')[A.durationName(n).toLowerCase()],n);
      assert.equal(tab(lead+'dotted 1/8').insert,'');
      assert.equal(tab('# '+lead+'2 ba').insert,'');
      assert.match(A.splCallHint(lead+'2 bars"',lead.length+7),/Loss +2 bars +32 steps/);
      for (const invalid of [lead+'5 bars"',lead+'Free"','insert.duration t=0 slot=0 value="2 bars"']) {
        const src='song.bpm value=72\nif 1\n  '+invalid+'\nend';
        assert.equal(A.splInspect(src).line,3);
        const r=await A.splRun(src);
        assert(!r.ok && r.line===3 && !r.cmds,r.error);
        assert.equal(JSON.stringify(M.song),before);
      }
      const r=await A.splRun('let length="Dotted 1/8"\n'+lead+'2 bars"\nloop.length k=1 value=length');
      assert(r.ok,r.error);
      assert.equal(M.song.loss[0].length,32);
      assert.equal(M.song.loss[1].inputSteps,3);
      Doc.undo(); assert.equal(JSON.stringify(M.song),before);
    } finally {Doc.load(song);Object.assign(U.spl,saved);}
  };
  T['spl-editor: studio measurements match every displayed setting and reject invalid units before edits'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song), track=U.track, design={...U.design};
    const top='use "studios"\n', lead=top+'tool(1, "TAPE LOOP", ';
    const hint=s=>A.splCallHint(s,s.length);
    try {
      let knobs=0;
      for (const family of A.STUDIOS) for (const tool of family.tools) {
        for (const c of A.studioControlsOf(tool)) if (c.unit) {
          knobs++;
          for (let n=0;n<=100;n++) {
            const text=A.faceValue(c,n,100);
            assert.equal(window.S88Spl.knobValue(c,text).value,n,tool.name+' '+c.label+' '+n+' '+text);
          }
        }
      }
      assert.equal(knobs,33);
      assert.match(hint(lead+'{length: "500ms"'),/^63 = 507ms/);
      assert.match(hint(lead+'{length: "500ms'),/^63 = 507ms/);
      const tab=s=>A.splComplete(s,s.length);
      assert.equal(tab(lead+'{length: "500m').insert,'s');
      assert.equal(tab(lead+'[".5').insert,'s');
      assert.equal(tab(lead+'[1, "60').insert,'%');
      assert.equal(tab(lead+'{length: "1 ba').insert,'r');
      assert.match(hint(lead+'{length: "1 bar"'),/Four echoes per turn, 1 beat apart/);
      assert.equal(tab(lead+'{tone: "2k').insert,'Hz');
      assert.equal(tab(lead+'{tone: "50').insert,'');
      assert.deepStrictEqual(tab(top+'tool(1,"WOBBULATOR", [1,2,"0.01').list,[]);
      assert.deepStrictEqual([...tab(top+'tool(1,"RING MODULATOR",["20').list],[]);
      assert.match(hint(lead+'[".5 s"'),/^63 = 507ms/);
      const code=lead+'{tone: "1.5kHz"})';
      assert.match(A.splCallHint(code,code.indexOf('kHz')),/^31 = .*Hz/);
      await C.exec('song.init',{},{confirmed:true});
      const before=JSON.stringify(M.song), history=Doc.history.length;
      for (const text of ['12','-1ms','0.01s','1.6s','1..2ms','Hz','8Hz','NaNms','500ms!','1e3ms']) {
        for (const src of [top+'song.bpm value=72\ntool(1,"TAPE LOOP",{\nlength:"'+text+'"})',
          top+'let x="'+text+'"\ntool(1,"TAPE LOOP",[x])']) {
          const r=await A.splRun(src);
          assert(!r.ok && r.cmds===0,r.error);
          assert.match(r.error,/LENGTH.*80ms.*1500ms/);
          assert.equal(r.line,src.split('\n').length);
        }
      }
      assert.equal(JSON.stringify(M.song),before);
      assert.equal(Doc.history.length,history);
      const run=async s=>{const r=await A.splRun(top+s);assert(r.ok,r.error);};
      const settings=()=>A.inserts(M.song.tracks[1]).map(i=>i.p);
      await run('tool(1,"TAPE LOOP",{length:"500ms",tone:"1.5 kHz",again:"95%",mix:42})');
      assert.deepStrictEqual(settings(),[[63,100,31,42]]);
      V.undo();assert.equal(JSON.stringify(M.song),before);
      V.redo();
      await run('let size = "400ms"\ntool(1,"GRAIN CLOUD",[size,"1x","5ms","0.5s"])');
      assert.deepStrictEqual(settings()[1],[100,50,0,100]);
      await run('tool(1,"TAPE LOOP",{length:"1 bar",mix:42})');
      assert.equal(A.tapeDuration({t:1,slot:2}),16);
      assert.equal(settings()[2][3],42);
      V.undo();
      await run('let time = "Dotted 1/8"\ntool(1,"TAPE LOOP",[time])');
      assert.equal(A.tapeDuration({t:1,slot:2}),3);
      V.undo();
      await run('tool(1,"TAPE LOOP",{length:"1/4"})');
      assert.equal(A.tapeDuration({t:1,slot:2}),4);
    } finally {V.setSong(song);V.selectTrack(track);Object.assign(U.spl,saved);Object.assign(U.design,design);H.frames(1);}
  };
  T['spl-editor: studio settings by name use the chip defaults and check every value before installation'] = async () => {
    const U=editor(), K=H.K, saved={...U.spl}, song=V.clone(M.song),track=U.track,design={...U.design};
    const top='use "studios"\n', lead=top+'tool(1, "TAPE LOOP", {';
    const tab=s=>A.splComplete(s,s.length);
    try {
      assert.strictEqual(tab(lead+'len').insert,'gth: ');
      assert.strictEqual(tab(lead+'length: max(1, 2), ag').insert,'ain: ');
      assert.strictEqual(tab(top+'tool(1,"WOW AND FLUTTER",{wow_r').insert,'ate: ');
      const src=lead+'again: 68, length: 62})', caret=src.indexOf('68')+2;
      assert.match(A.splCallHint(src,caret),/2\/4 AGAIN +0 to 100 +Default 60/);
      assert.match(A.splCallHint(src,caret),/^68 = 64.6%/);
      const read=s=>A.splCallHint(s,s.length);
      assert.match(read(lead+'length: 50'),/^50 = 346ms/);
      assert.match(read(top+'tool(1,"GRAIN CLOUD",[0,50,100,50'),/^50 = 250ms.*SPRAY/);
      assert.match(read(top+'tool(1,"WOBBULATOR",{centre: 50'),/^50 = 400Hz/);
      assert(!read(lead+'length: 20 + 5').includes('ms'));
      assert.match(A.splCallHint(src,caret-1),/^68 = 64\.6%/);
      const bad=src.replace('again','agian'),at=bad.indexOf('agian')+5;
      assert.match(A.splInspect(bad).error,/Did you mean again/);
      C.exec('spl.text',{value:bad}); H.frames(2); H.clickId('sp.src');
      window.S88Text.goTo(K.edit,at); H.frames(2); H.key('Tab');
      assert.strictEqual(K.edit.value,src);
      K.cancelEdit();
      await C.exec('song.init',{},{confirmed:true});
      const empty=JSON.stringify(M.song), history=Doc.history.length;
      for (const args of ['{length: 10, LENGTH: 12}', '{length: 1.5}', '{length: "low"}', '{nope: 12}']) {
        const r=await A.splRun(top+'song.bpm value=80\ntool(1,"TAPE LOOP",'+args+')');
        assert(!r.ok && r.line===3 && r.cmds===0,r.error);
      }
      for (const args of ['{length: 10, again: 100+1}', '[10, 1/2]', '{wrong: 42}', '[1,2,3,4,5]', '3']) {
        const r=await A.splRun(top+'let settings = '+args+'\ntool(1,"TAPE LOOP",settings)');
        assert(!r.ok && r.cmds===0,r.error);
        assert.match(r.error,/TAPE LOOP/);
      }
      assert.strictEqual(JSON.stringify(M.song),empty);
      assert.strictEqual(Doc.history.length,history);
      const run=async s=>{const r=await A.splRun(s);assert(r.ok,r.error);};
      const chain=()=>A.inserts(M.song.tracks[1]);
      await run(src);
      assert.deepStrictEqual(chain()[0].p,[62,68,60,50]);
      V.undo(); assert.strictEqual(JSON.stringify(M.song),empty);
      V.redo(); assert.deepStrictEqual(chain()[0].p,[62,68,60,50]);
      await run(top+'tool(1,"WOW AND FLUTTER",{wow_rate:85})');
      assert.deepStrictEqual(chain()[1].p,[35,30,85,50]);
      await run(top+'tool(1,"TAPE LOOP",[62,68])');
      assert.deepStrictEqual(chain()[0].p,chain()[2].p);
      const full=JSON.stringify(M.song), blocked=await A.splRun(src);
      assert.match(blocked.error,/Remove an insert/);
      assert.strictEqual(JSON.stringify(M.song),full);
    } finally {K.cancelEdit();V.setSong(song);V.selectTrack(track);Object.assign(U.spl,saved);Object.assign(U.design,design);H.frames(1);}
  };
  T['spl-editor: studio tool names, knob positions and preflight before song.init'] = async () => {
    const U=editor(), K=H.K, saved={...U.spl}, before=JSON.stringify(M.song);
    const top='use "studios"\nsong.init\n', lead=top+'let loop = tool(0, "';
    const tab=s=>A.splComplete(s,s.length), hint=s=>A.splCallHint(s,s.length);
    try {
      assert.strictEqual(tab(lead+'TAPE ').insert,'LOOP');
      assert.strictEqual(tab(lead+'grain c').insert,'GRAIN CLOUD');
      assert.strictEqual(tab(lead).list.length,10);
      assert.match(hint(lead+'TAPE LOOP'),/LENGTH +AGAIN +TONE +MIX/);
      assert.match(hint(lead+'TAPE LOOP", [max(1, 2), 5'),/2\/4 AGAIN +0 to 100 +Default 60/);
      assert.match(hint(top+'tool(max(1,2), "PLATE", [\n  1, 2, 3, '),/4\/4 DISTANCE/);
      for (const s of ['tool(0, "TAPE',top+'# tool(0, "TAPE',top+'say "tool(0, "TAPE',
          top+'def tool(t,n,k)\n return k\nend\ntool(0, "TAPE'])
        assert.strictEqual(tab(s).insert,'');
      for (const [call,message] of [['TAPE LOPO", [])',/Did you mean TAPE LOOP/],
          ['TAPE LOOP", [5, -2])',/2 is AGAIN/],['PLATE", [101])',/1 is DECAY/],
          ['GRAIN CLOUD", [1,2,3,4,5])',/up to 4/]]) {
        const src=lead+call, issue=A.splInspect(src);
        assert.strictEqual(issue.line,3);
        assert.match(issue.error,message);
        const run=await A.splRun(src);
        assert.strictEqual(run.cmds,0);assert.strictEqual(run.error,issue.error);
      }
      const badKnob=lead+'TAPE LOOP", [0, 101])';
      assert.strictEqual(A.splCallHint(badKnob,badKnob.indexOf('101')+2),'','keep the error visible');
      assert(A.splInspect(top+'let fx = "PLATE"\ntool(0, fx, [max(1,2)])').ok);
      const src=fs.readFileSync(path.join(root,'spl','studios','tape-study.spl'),'utf8');
      const a=src.indexOf('"TAPE LOOP"')+10;
      const bad=src.slice(0,a-2)+'PO'+src.slice(a);
      assert.match(A.splCallHint(bad,a),/Tab for TAPE LOOP/);
      C.exec('spl.text',{value:bad}); H.frames(2); H.clickId('sp.src');
      window.S88Text.goTo(K.edit,a); H.frames(2); H.key('Tab');
      assert.strictEqual(K.edit.value,src);
      assert.strictEqual(JSON.stringify(M.song),before);
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: studio kit and voice names complete from the factory catalog'] = async () => {
    const U=editor(), K=H.K, saved={...U.spl}, before=JSON.stringify(M.song);
    const src=fs.readFileSync(path.join(root,'spl','studios','acid.spl'),'utf8');
    const top='use "studio"\nlet studio = {\n';
    const tab=s=>A.splComplete(s,s.length);
    try {
      await Promise.all(['kits','patches'].map(kind=>window.S88L.presetsReady(kind)));
      assert.strictEqual(tab(top+'kit: "Twelve-').insert,'bit kit, sampled');
      assert.strictEqual(tab(top+'voice: "Acid b').insert,'ass');
      assert(tab(top+'voice: "Chip ').list.includes('Chip filter bass'));
      assert.strictEqual(tab(top+'kit: "rhythm b').insert,'Rhythm box kit');
      for (const s of ['let studio = {kit: "Twelve-',top+'# kit: "Twelve-',top+'hints: {kit: "Twelve-',top+'voice: "Twelve-'])
        assert.strictEqual(tab(s).insert,'');
      assert.match(A.splCallHint(src,src.indexOf('padbutton(1')+11),/Pad 1 +BOOM SNARE/);
      assert.match(A.splCallHint(src,src.indexOf('Acid bass')+9),/Acid bass +Bass/);
      const bad=src.replace('Acid bass','Acid bsas'), a=bad.indexOf('Acid bsas')+9;
      assert.match(A.splCallHint(bad,a),/Tab for Acid bass/);
      C.exec('spl.text',{value:bad}); H.frames(2); H.clickId('sp.src');
      window.S88Text.goTo(K.edit,a); H.frames(2);
      H.key('Tab'); assert.strictEqual(K.edit.value,src);
      assert.strictEqual(JSON.stringify(M.song),before);
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: studio fields and player hints complete in their own maps'] = () => {
    const U=editor(), K=H.K, saved={...U.spl}, before=JSON.stringify(M.song);
    const src=fs.readFileSync(path.join(root,'spl','studios','acid.spl'),'utf8');
    const top='use "studio"\nlet studio = {\n';
    const complete=s=>A.splComplete(s,s.length);
    try {
      for (const key of ['linked','late','added','removed']) {
        const guide='{title:"Try", steps:[{goal:"copy", ask:"Try", done:"OK", '+key+':7}]}';
        assert.match(A.splInspect(src.replace('variation()',guide)).error,new RegExp(key));
      }
      assert.strictEqual(complete(top+'slid').insert,'ers: ');
      assert.strictEqual(complete(top+'stepL').insert,'engths: ');
      assert.strictEqual(complete(top+'enve').insert,'lopes: ');
      assert.match(A.splInspect(src.replace('envpanel("amp"','envpanel("filter"')).error,/repeats target filter/);
      assert.match(A.splInspect(src.replace('stepLengths: [4','stepLengths: [257')).error,/stepLengths.*1 to 256/);
      assert.strictEqual(complete(top+'sectionB').insert,'ars: ');
      const bars='sectionBars: [1, 2, 4, 8, 12, 16, 24, 32]';
      for (const invalid of ['[]','[1,2,3,4,5,6,7,8,9]','[4,4]','[0]','[257]','[2.5]','"4"'])
        assert.match(A.splInspect(src.replace(bars,'sectionBars: '+invalid)).error,/sectionBars/);
      const parts=top+'par';
      assert.match(A.splCallHint(parts,parts.length),/looppart.*steps/);
      const sized=src.replace('part(1, "303 A")','looppart(1, "303 A", 15)');
      assert(A.splInspect(sized).ok);
      const pads=top+'pad';
      assert.match(A.splCallHint(pads,pads.length),/looppad.*pad, label, steps/);
      const split=src.replace('padbutton(1, "Snare")','looppad(1, "Snare", 13)');
      assert(A.splInspect(split).ok);
      assert.match(A.splInspect(split.replace(', 13)',', 0)')).error,/pads\[1\].*1 to 256/);
      assert.match(A.splInspect(split.replace(', 13)',')')).error,/takes a pad/);
      for(const bad of ['0','257','1.5','"12"'])
        assert.match(A.splInspect(sized.replace(', 15)',', '+bad+')')).error,/parts\[0\].*1 to 256/);
      assert.match(A.splCallHint(top+'slid',top.length+4),/sliders.*tone.*takebar/);
      assert.strictEqual(complete(top+'hints: {dru').insert,'ms: ');
      assert.strictEqual(complete(top+'hints: {cyc').insert,'les: ');
      assert.strictEqual(complete(top+'title: "TEST", ti').insert,'ming: ');
      for (const text of [top+'other: {slid',top+'# {slid',top+'hints: {slid',
        top+'hints: {drums: "Tap, slid','let studio = {slid'])
        assert(!complete(text).insert.endsWith(': '),text);
      const bad=src.replace('drums:','drmus:'), caret=bad.indexOf('drmus:')+5;
      const issue=A.splInspect(bad);
      assert.match(issue.error,/Use hints.drums/);
      assert.strictEqual(issue.line,bad.slice(0,caret).split('\n').length);
      assert.match(A.splInspect(src.replace('drums:', 'drums: "Try a pad", drums:')).error,/already defines hints.drums/);
      assert.match(A.splInspect(src.replace('drums:', 'drums: "", other:')).error,/hints.drums.*160/);
      C.exec('spl.text',{value:bad}); H.frames(2); H.clickId('sp.src');
      window.S88Text.goTo(K.edit,caret); H.frames(2);
      H.key('Tab'); assert.strictEqual(K.edit.value,src);
      assert.strictEqual(JSON.stringify(M.song),before);
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: studio icons complete in headers and literal controls'] = () => {
    const U=editor(), K=H.K, saved={...U.spl}, before=JSON.stringify(M.song);
    const src=fs.readFileSync(path.join(root,'spl','studios','acid.spl'),'utf8');
    const choices=group=>window.S88V.splCode.icons(()=>{},group);
    try {
      const groups=choices('').filter(g=>g.act);
      for (const g of groups) assert(window.S88G.hasIcon(g.icon),g.icon);
      const all=groups.flatMap(g=>choices(g.label).filter(i=>i.cmd).map(i=>i.icon));
      assert.deepStrictEqual([...all].sort(),Object.keys(window.S88G.ICONS).filter(name=>C.when('spl.icon',{name})).sort());
      assert(choices('Studios').some(i=>i.icon==='studioPulse'));
      assert(choices('Drum pads').some(i=>i.icon==='drumSnare'));
      for (const [word,name] of [['studioA','studioAcid'],['fx:MAIL E','fx:MAIL ECHO']]) {
        const s='# @icon '+word;
        assert.strictEqual(A.splIconHint(s,s.length)?.icon,name);
        assert.strictEqual(s+A.splComplete(s,s.length).insert,'# @icon '+name);
      }
      for (const s of ['say 1\n# @icon studioA','use "studio"\nlet other={icon:"drumS','use "studio"\n# icon: "drumS'])
        assert.strictEqual(A.splIconHint(s,s.length),null);
      const bad=src.replace('padbutton(0, "Kick")','{pad: 0, label: "Kick",\n    icon: "drumSnrae"}');
      const caret=bad.indexOf('drumSnrae')+9;
      assert.match(A.splInspect(bad).error,/pads\[0\].*drumSnare/);
      assert.strictEqual(A.splInspect(bad).line,bad.slice(0,caret).split('\n').length);
      assert.match(A.splCallHint(bad,caret),/Tab for drumSnare/);
      C.exec('spl.text',{value:bad}); H.frames(2); H.clickId('sp.src');
      window.S88Text.goTo(K.edit,caret); H.frames(2); H.key('Tab');
      assert.strictEqual(K.edit.value,bad.replace('drumSnrae','drumSnare'));
      assert(A.splInspect(K.edit.value).ok);
      assert.strictEqual(JSON.stringify(M.song),before);
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: studio controls suggest keys in context and repair a draft without running it'] = () => {
    const U=editor(), K=H.K, saved={...U.spl}, before=JSON.stringify(M.song);
    const src=fs.readFileSync(path.join(root,'spl','studios','acid.spl'),'utf8');
    const top='use "studio"\nlet studio = {\n';
    const hint=s=>A.splCallHint(s,s.length);
    try {
      const lead=top+'bassMangles: [manglebutton("OCT';
      assert.strictEqual(A.splComplete(lead,lead.length).insert,'AVE');
      assert.match(hint(lead+'AVE"'),/OCTAVE.*octave/i);
      assert(!hint(top+'drumMangles: [manglebutton(').includes('OCTAVE'));
      assert.match(A.splInspect(src.replace('manglebutton("ROLL"','manglebutton("OCTAVE"')).error,/drumMangles.*OCTAVE/);
      assert.match(A.splInspect(src.replace('manglebutton("ROLL"','manglebutton("THIN"')).error,/repeats type THIN/);
      assert.match(hint(top+'tools: [stepbutton('),/hit.*accent.*velocity/);
      assert.match(hint(top+'switches: [stepbutton('),/slide.*accent.*tie/);
      assert.match(hint(top+'sliders: [tone("cut"'),/^cut +.+/);
      for(const s of ['let studio = {sliders: [tone("re',top+'# sliders: [tone("re',top+'sliders: [tone("cut", "re'])
        assert.strictEqual(A.splComplete(s,s.length).insert,'');
      assert.match(hint(top+'sliders: [takebar("age"'),/Sketch or record per section/);
      assert.match(hint(top+'sliders: [tone("age"'),/This track across sections/);
      const prefix=top+'sliders: [takebar("dr';
      assert.strictEqual(A.splComplete(prefix,prefix.length).insert,'ive');
      assert.match(A.splInspect(src.replace('takebar("cut"','takebar("width"')).error,/Use tone/);
      assert.match(A.splInspect(src.replace('Record moves','')).error,/recordLabel/);
      const bad=src.replace('takebar("res"', '\n    takebar("ress"');
      const a=bad.indexOf('"ress"')+5, issue=A.splInspect(bad);
      assert.strictEqual(issue.line,bad.slice(0,a).split('\n').length);
      assert.match(issue.error,/sliders\[1\].*Try "res"/);
      C.exec('spl.text',{value:bad}); H.frames(2); H.clickId('sp.src');
      window.S88Text.goTo(K.edit,a); H.frames(2);
      H.key('Tab'); assert.strictEqual(K.edit.value,bad.replace('"ress"','"res"'));
      assert(A.splInspect(K.edit.value).ok);
      assert.strictEqual(JSON.stringify(M.song),before);
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['spl-editor: a draft checks commands inside functions and loops without changing the song'] = async () => {
    const U = editor(), K = H.K, TX = window.S88Text, saved = { ...U.spl }, before = JSON.stringify(M.song);
    try {
      const src = 'song.name value="UNTOUCHED"\ndef adjust(amount)\n  repeat 2\n    song.bpm vlaue=amount\n  end\nend';
      const draft = A.splInspect(src);
      assert(!draft.ok && draft.line === 4 && draft.error.includes('value='), JSON.stringify(draft));
      C.exec('spl.text', { value: src }); H.frames(2);
      assert(H.texts.some(t => t.s.includes('Try value=')));
      H.clickId('sp.src'); TX.selectAll(K.edit); TX.insert(K.edit, src.replace('vlaue', 'value'), 'paste'); H.frames(1);
      assert(!H.texts.some(t => t.s.includes('Try value=')));
      const typo = A.splInspect(src.replace('song.bpm vlaue', 'song.bpmx value'));
      assert(!typo.ok && typo.line === 4 && typo.error.includes('song.bpm?'));
      assert.strictEqual(JSON.stringify(M.song), before);
      for (const fail of ['fail "NO NAME COLUOR"', 'repeat 1\n  fail "NO NAME COLUOR"\nend']) {
        const r = await window.S88Spl.run('let colour = 1\n' + fail, A.splHost);
        assert.strictEqual(r.error, 'NO NAME COLUOR', 'preserve the script author’s message');
      }
    } finally { K.edit = null; Object.assign(U.spl, saved); H.frames(1); }
  };
  T['spl-editor: the factory catalog passes editor inspection without executing its programs'] = () => {
    for (const [folder, entries] of Object.entries(A.splFiles)) for (const file of entries) {
      if (file === 'current') continue; // (the song's own transition or picture: not a factory file)
      const at = A.splPaths[folder + '/' + file] || folder + '/' + file; // (a file in a subfolder: libraries/modular/racks)
      const scriptAt = path.join(root, 'spl', at + '.spl'), dataAt = path.join(root, at + '.json'), P = window.S88Spl;
      // (transitions, backdrops, Loss panels and tutorials are data, ui/<folder>/NAME.json: inspected as the script Script shows)
      const data = () => {
        if (folder === 'wipes') { const id = parseInt(file, 10), family = A.splWipes[id]; return window.S88Pix.wipeScripts(JSON.parse(fs.readFileSync(path.join(root, 'wipes', family + '.json'), 'utf8')))[id - parseInt(family, 10)]; }
        const d = JSON.parse(fs.readFileSync(dataAt, 'utf8'));
        return folder === 'transitions' ? P.transitionScript(d) : folder === 'backdrops' ? window.S88Pix.backdropScript(d) : folder === 'loss' ? P.lossScript(d) : P.tutorialScript(d);
      };
      const source = fs.existsSync(scriptAt) ? fs.readFileSync(scriptAt, 'utf8') : data();
      const check = A.splInspect(source);
      assert(check.ok, folder + '/' + file + ' line ' + check.line + ' ' + check.error);
    }
  };
  T['spl-editor: indent fits in full or leaves the draft, undo and selection untouched'] = () => {
    const U = editor(), K = H.K, TX = window.S88Text, saved = { ...U.spl };
    try {
      U.spl.src = 'say 1\nsay 2'; H.frames(2); H.clickId('sp.src');
      const ed = K.edit;
      ed.o.max = ed.value.length + 1;
      TX.select(ed, ed.value.length - 1, 1);
      const snapshot = () => [ed.value, ed.anchor, ed.caret, ed.undo.length];
      const before = snapshot();
      H.key('Tab'); assert.deepStrictEqual(snapshot(), before);
      ed.o.max += 3; H.key('Tab');
      assert.strictEqual(ed.value, '  say 1\n  say 2');
      assert(ed.anchor > ed.caret);
      H.key('z', { metaKey: true }); assert.deepStrictEqual(snapshot(), before);
      TX.selectAll(ed); TX.insert(ed, '  \nsay 1', 'paste'); TX.goTo(ed, 2);
      H.key('Tab', { shiftKey: true }); assert.strictEqual(ed.value, '\nsay 1');
    } finally { K.edit = null; Object.assign(U.spl, saved); H.frames(1); }
  };
  return T;
};

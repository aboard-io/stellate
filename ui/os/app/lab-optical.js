// STELLATE 88 core: THE FILM LAB's and THE GLITCH LAB's commands. They are in the song as song.labs.filmLab and song.labs.glitchLab;
// what can be done to them is ui/os/core/lab-optical.js. What they print goes in the film (A.labFilm, lab-videotape.js). No drawing:
// the pictures are made by ui/optical-labs.js, given to the store as the screens filmLab and glitchLab.
(function () {
'use strict';
const W = /** @type {any} */ (window), O = window.S88Ops, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, Takes = W.S88LabTakes, X = W.S88OpticalLab, F = A.labFilm; if (!X) return;
/** @typedef {() => number} Rnd */
const n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), ab = (/** @type {Rnd} */ r) => (r() < 0.5 ? 'a' : 'b');
const scenes = () => Array.from({ length: F.count() }, (_, i) => F.shot(i)).filter(Boolean);
/** every print in the film: [{ scene, name, id, lab, recipe }] */
const prints = () => scenes().flatMap((sc, scene) => (sc.objects || []).filter((/** @type {any} */ o) => o && o.tapePrint).map((/** @type {any} */ o) => ({ scene, name: o.name, id: o.id, lab: o.printLab, recipe: o.recipe })));
A.labFilm.prints = prints;
for (const [id, what] of [['filmLab', 'the Film Lab'], ['glitchLab', 'the Glitch Lab']]) {
  const st = () => Store.state(id), isFilm = id === 'filmLab', mine = () => prints().filter(p => p.lab === id && p.recipe);
  const sources = () => scenes().map((s, i) => ({ label: i + 1 + ' · ' + s.name, value: String(i + 1) })).concat(prints().map(p => ({ label: 'PRINT · ' + p.name, value: p.id })), isFilm ? [{ label: 'BLACK LEADER', value: 'black' }, { label: 'CLEAR LEADER', value: 'clear' }] : []);
  const there = () => st().layers.every((/** @type {any} */ l) => sources().some(x => x.value === l.source)), track = () => !!Takes.named(st().soundtrack);
  const made = (/** @type {any} */ spec, /** @type {() => string} */ no) => ({ args: {}, when: () => !!Store.screen(id) && there() && !no(), whyNot: () => (!Store.screen(id) ? F.SCREEN : !there() ? 'A strip\'s source is not in the film' : no()), gen: () => ({}), ...spec });
  A.labCommands(id, { what }, [
    { id: id + '.source', act: 'source', args: { strip: 'str', value: 'str?' }, label: 'SOURCE', noIcon: 'a list', tip: 'What is on strip a or b: a scene of the film by its number, a print by its id' + (isFilm ? ', or black or clear leader' : ''), choices: sources, get: (/** @type {any} */ _c, /** @type {any} */ a) => st().layers[a && a.strip === 'b' ? 1 : 0].source, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ strip: ab(r), value: sources()[n(r, sources().length)].value }) },
    ...(isFilm ? [
      { id: id + '.mark', act: 'mark', args: { strip: 'str', frame: 'int', points: 'list', tool: 'str?', width: 'num?' }, label: 'DRAW ON THE FILM', icon: 'pencil', tip: 'A scratch, ink, carmine or a punched hole on one frame of a strip (the first is 1), through points in 384 by 216. It comes back each time its frame does', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ strip: ab(r), frame: 1, tool: X.TOOLS[n(r, 4)], points: [[n(r, 384), n(r, 216)], [n(r, 384), n(r, 216)]] }) },
      { id: id + '.unmark', act: 'unmark', args: { strip: 'str' }, label: 'UNDO STROKE', icon: 'undo', tip: 'Take the last mark off a strip', needs: () => ['filmLab.mark', { strip: 'a', frame: 1, points: [[20, 20], [200, 100]] }], gen: () => (st().layers[0].marks.length ? { strip: 'a' } : null) },
    ] : [
      { id: id + '.setWipe', args: {}, label: 'SET INCOMING WIPE', icon: 'pVid', tip: 'The change that scene b comes in with, in the film, made this damage: b is the scene after a', writes: ['film', 'sections.*.entrance'], when: () => { const [a, b] = st().layers.map((/** @type {any} */ l) => +l.source); return !!st().wipe && b === a + 1 && b <= F.count(); }, whyNot: 'Choose the wipe, and two scenes one after the other', needs: () => ['song.edit', { ops: [O.set(['film'], { scenes: [0, 1].map(i => ({ id: 's' + i, name: 'SCENE ' + (i + 1), bars: 4, bg: '#050914', trans: { mode: 'CUT', beats: 1 }, objects: [] })) })] }], gen: () => ({}),
        run: () => { const s = st(), i = +s.layers[1].source - 1, to = { mode: s.mode, beats: s.beats, amount: s.depth / 100, rev: false }; return F.change(i, to); } },
    ]),
    made({ id: id + '.keep', label: 'KEEP CLIP', icon: 'save', tip: 'Print the 64 frames as a clip in the film, in the scene chosen (to). It can be opened again', writes: F.writes, run: async () => F.add(st().to - 1, await Store.screen(id)('clip', st())) }, () => (st().to <= F.count() ? '' : F.SCENE)),
    made({ id: id + '.sheet', label: 'PRINT PNG SHEET', icon: 'save', tip: 'The 64 frames as one picture file, eight across', writes: [], run: async () => { await Store.screen(id)('sheet', st()); return null; } }, () => ''),
    made({ id: id + '.movie', label: 'PRINT MOVIE', icon: 'pVid', tip: 'The frames once over the soundtrack, as a film file', writes: [], run: async () => { await Store.screen(id)('movie', st()); return null; } }, () => (track() ? '' : 'Choose a soundtrack first: a mix kept on the Radiophonic Bench')),
    { id: id + '.open', args: { value: 'str?' }, label: 'REOPEN PRINT', noIcon: 'a list', tip: 'Set the lab as it was when a print in the film was made', writes: ['labs'], opts: () => mine().map(p => ({ label: scenes()[p.scene].name + ' · ' + p.name, value: p.id })), get: () => st().print, when: (/** @type {any} */ _c, /** @type {any} */ a) => a.value === undefined || mine().some(p => p.id === a.value), whyNot: 'There is no such print of this lab in the film', gen: () => (mine().length ? { value: mine()[0].id } : null),
      run: (/** @type {any} */ _c, /** @type {any} */ a) => { const p = /** @type {any} */ (mine().find(x => x.id === a.value)); if (!p) return []; return Store.ops(id, 'put', { value: { ...p.recipe, to: p.scene + 1, print: p.id } }).ops; } },
  ]);
}
})();

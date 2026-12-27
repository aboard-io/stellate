// THE LYRICS EDITOR AND THE WORDS UNDER THE NOTES WITH NO PAGE, and a hand to work them. What is drawn, what a press or a letter does
// and what is said is the page's own code (ui/daw-lyrics.js, ui/daw-words.js), on the paper of paper.cjs.
//   const d = await wordsDesk(); d.sing([0, 1, 0, 1], [tune, chorus]); d.tab('sound'); await d.p.type('vocal.words.0', 'one two')
'use strict';
const { begin } = require('./session.cjs'), { paper } = require('./paper.cjs');
async function wordsDesk(H0) {
  const b = H0 ? { H: H0, C: window.S88C, M: window.S88, song: () => window.S88.song } : await begin(), { H, C, M } = b, A = window.S88App, E = window.S88Edits, S = () => M.song, W = A.W;
  const g = { U: { k: 0, t: 0, tab: 'sound', shut: false }, said: [] }, U = g.U;
  /** @type {any} */ let p = null, lane = null;
  const perBar = 16, secStart = k => E.sectionStart(S(), k), patAt = (k, t) => E.sceneOf(S(), k)?.pats[t] ?? -1;
  p = paper(b, () => draw());
  for (const f of ['sound-kinds.js', 'kit/plain.js', 'kit/hold.js', 'kit/icons.js', 'kit/synth-icons.js']) try { require('../../ui/' + f); } catch (e) { H.errors.push(f + ' ' + e.message); }
  window.S88SynthIcons ||= { of: () => ({ id: 'voice' }) };
  const nice = t => { const l = String(t).toLowerCase(); return l.charAt(0).toUpperCase() + l.slice(1); };
  const act = (id, args, merge) => { aim(); const was = S(), r = C.exec(id, args, { confirmed: true, ...(merge && { merge }) }); if (r === false) g.said.push('that can not be done here'); return r !== false && (S() !== was || r !== undefined || true); };
  const aim = () => { A.U.track = U.t; const pi = patAt(U.k, U.t); A.U.page = 'notes'; if (pi >= 0) A.U.roll.editCell = { k: U.k, t: U.t, p: pi, existing: true }; };
  Object.assign(g, { act, nice, paint: () => p.paint(), say: t => { if (t) g.said.push(String(t)); }, secName: k => nice(E.sceneOf(S(), k)?.name || 'Part ' + (k + 1)), secStart, patAt,
    // (ui/daw.js addHere: a pattern it has already, or a new one. The first of the menu is a new one)
    addHere(el, k, t) { hand.saw({ hand: 'press', on: 'menu', at: { k: 'new' }, travel: 80 }, () => act('cell.newNotes', { k, t })); U.k = k; U.t = t; U.tab = 'notes'; p.paint(); } });
  const hand = C.hand; hand.clear();
  require('../../ui/daw-lyrics.js'); require('../../ui/daw-words.js');
  const h = window.S88Plain.h, words = window.S88DawWords(g);
  const sel = () => A.U.roll.selKey === U.t + ':' + patAt(U.k, U.t) ? A.U.roll.sel : [];
  function draw() {
    U.t = Math.min(U.t, S().tracks.length - 1); aim();
    const tabs = h('div', {}, ['sound', 'notes'].map(q => h('button', { 'data-k': 'tab.' + q, onclick: () => { U.tab = q; p.paint(); } }, q)),
      S().sections.map((_, k) => h('button', { 'data-k': 'part.' + k, onclick: () => { U.k = k; p.paint(); } }, g.secName(k))), S().tracks.map((tr, t) => h('button', { 'data-k': 'track.' + t, onclick: () => { U.t = A.U.track = t; p.paint(); } }, nice(tr.name))));
    if (U.tab === 'notes') {
      const pi = patAt(U.k, U.t), pat = () => S().tracks[U.t].patterns[pi];
      if (!pat()) return [tabs, h('button', { 'data-k': 'addnotes', onclick: e => g.addHere(e.currentTarget, U.k, U.t) }, 'Add notes here')];
      const roll = { clientWidth: 1340, scrollLeft: 0 }, sw = () => 14;
      lane = words({ t: U.t, pi, tr: S().tracks[U.t], pat, x: s => s * sw(), sw, roll, KW: 60, col: '#333', run: (id, a, merge) => act(id, a, merge), sel, redraw() {}, row() {} });
      return [tabs, lane && [lane.head, lane.el]];
    }
    return [tabs, window.S88DawLyrics(g, U.t, act).slice().reverse().map(c => h('section', { 'data-card': c.id }, h('b', {}, c.name), c.acts, c.sections.map(s => s.body(560))))];
  }
  const d = { ...b, g, U, p, hand, W, act, S,
    /** a song of one singer. SECTIONS: which tune each has (-1: none yet), NAMES of them; TUNES: a line that phrase.put reads, for each */
    async sing(sections, tunes, names = []) {
      const s = Object.assign(M.newSong(), { v: window.S88Schema.VERSION, key: 0, scale: 'MAJOR' });
      s.tracks = [M.newTrack(0, { name: 'SINGER', patch: M.patch({ ops: [M.op({ type: 'VOICE', engine: 6, voiceType: 2, choir: 1 })] }) }), M.newTrack(1, { name: 'PIANO' })];
      const read = l => { const r = window.S88Phrase.read(l, { key: 0, scale: 'MAJOR', bar: 16 }); if (!r.ok) throw Error(r.error); return r.notes.map(n => M.note({ s: n.s, n: n.n, l: n.l, v: 100 })); };
      const bars = tunes.map(l => l.split('|').length);
      s.tracks[0].patterns = tunes.length ? tunes.map((l, i) => ({ ...E.newPattern('ABCDEFG'[i], 16 * bars[i]), notes: l.split('|').flatMap((bar, j) => read(bar.trim()).map(n => ({ ...n, s: n.s + j * 16 }))) })) : [E.newPattern('A', 64)];
      s.tracks[1].patterns = [{ ...E.newPattern('A', 64), notes: ['[c4,e4,g4]', '[a3,c4,e4]', '[f3,a3,c4]', '[g3,b3,d4]'].flatMap((bar, j) => read(bar).map(n => ({ ...n, s: n.s + j * 16 }))) }];
      s.scenes = sections.map((i, k) => ({ id: 's' + k, name: names[k] || 'PART ' + (k + 1), pats: [i, 0] }));
      s.sections = sections.map((i, k) => ({ scene: 's' + k, bars: i < 0 ? 4 : bars[i] }));
      window.S88Plain.typing = null; document.activeElement = document.body;
      window.S88Doc.load(s); window.S88Doc.history.length = 0; Object.assign(U, { k: 0, t: 0, tab: 'sound' }); g.said.length = 0;
      await p.settle(); p.paint(); hand.clear(); C.help.clear();
    },
    /** the words that a track sings in a section, a syllable an onset, as they are on the notes */
    sung: (k, t = 0) => { const pi = patAt(k, t), pat = S().tracks[t]?.patterns[pi]; return pat ? W.onsets(pat).map(o => o.map(i => W.text(pat.notes[i])).find(Boolean) || '-') : []; },
    notes: (k, t = 0) => S().tracks[t]?.patterns[patAt(k, t)]?.notes || [],
    async syl(text) { return (await W.splitNow(text.replace(/\s+/g, ' ').trim(), 'EN')).map(x => x.w); },
    /** the words of a section as they are before the job begins */
    async put(k, text) { act('words.section', { k, text, syl: await W.splitNow(text.replace(/\s+/g, ' ').trim(), 'EN') }); },
    /** the word under a note (which one, from 0) is pressed, in the note editor's own line of words */
    async under(i) {
      const pat = S().tracks[U.t].patterns[patAt(U.k, U.t)], n = pat.notes[W.onsets(pat)[i][0]], at = { x: 80, y: 860, w: 1340, h: 36 };
      hand.put('words', { box: () => at, point: ({ i }) => ({ x: i * 14 + 8, y: 18 }), down(e) { const el = p.find('words'); el.rect = at; el.dispatchEvent({ type: 'click', clientX: at.x + e.x, clientY: at.y + e.y }); } });
      hand.press('words', { i: n.s }); await p.settle(); return !!p.find('word');
    },
    /** letters into the word that is open there, as they are typed: a space or a hyphen goes on to the next note */
    async letters(text) { const e = p.find('word'); p.keys += text.length; hand.saw({ hand: 'type', on: 'keyboard', by: text.length }, () => { const same = /^[-\s]/.test(text) ? e.value : ''; e.value = same + text; e.dispatchEvent({ type: 'input' }); }); await p.settle(); },
    /** notes drawn on the grid, a press each (tools/compose/desk.cjs has the grid itself; here only the count of presses matters) */
    async draw(list) { for (const n of list) { hand.saw({ hand: 'press', on: 'notes', at: { s: n.s, n: n.n }, travel: 90 }, () => act('note.add', { notes: [n] })); await p.settle(); } },
    /** a key that is a command's */
    async cut(keys, id, args) { ++p.keys; hand.saw({ hand: 'key', on: 'keyboard', by: keys }, () => act(id, args)); await p.settle(); },
  };
  return d;
}
module.exports = { wordsDesk };

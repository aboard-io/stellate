// STELLATE 88 core: HELP, the machine's manual (roadmap 11): the logic and commands, no drawing
// (os/hires/pages/v-help.js draws it). The manual is data: ui/manual/<chapter>.json, one a page of the machine and
// THE MACHINE for what is everywhere (each its lead, its paragraphs, its areas with the commands that live there, its
// how-tos), ui/manual/icons.json (every icon, what it is a picture of: tools/make_icons.mjs writes it).
// Every command a person can run is in one chapter's area, so the manual cannot fall behind the machine. F1 (or ?) over
// a control opens the manual at that control's command.
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C, L = window.S88L;
const A = window.S88App;
const U = window.S88State.U;
/** the chapters in order: THE MACHINE, then the pages as their tabs run */
const CHAPTERS = ['machine', 'arrange', 'chords', 'notes', 'sound', 'table', 'cubes', 'driver', 'chip', 'mod', 'sample', 'audio', 'memory', 'mix', 'doomed', 'library', 'vid', 'paint', 'band', 'files', 'design', 'genre', 'studios'];
// a chapter about a part of a page (the others are a page's each): its page, the command that shows the part, its icon
/** @type {Record<string, { page: string, cmd?: string, args?: CommandArgs, icon: string, at: () => boolean }>} */
const PARTS = { genre: { page: 'design', cmd: 'design.tool', args: { value: 0 }, icon: 'pBand', at: () => U.design.tool === 0 },
  studios: { page: 'design', cmd: 'design.tool', args: { value: 2 }, icon: 'folder', at: () => false },
  cubes: { page: 'table', icon: 'cube16', at: () => false }, // (THE CUBES: the ideas every page's cube shares, CUBE's)
  doomed: { page: 'mix', icon: 'star', at: () => false }, // (the karaoke inserts of 37.1: MIX's, with no part of the page to show)
  paint: { page: 'vid', cmd: 'vid.view', args: { value: 8 }, icon: 'pVid', at: () => !!U.vid && U.vid.view === 8 } }; // (PAINT: VID's view 8, 43.18)
// the chapters after the pages': the glossaries (THE ICONS, THE BLOCKS) and LEARN
/** @type {Record<string, string>} */
const EXTRA = { icons: 'THE ICONS', blocks: 'THE BLOCKS', tutorials: 'LEARN' }; // (LEARN: the tutorials, the courses and the lessons, second in the list)
// THE BLOCKS (roadmap 4): every node kind of the three microcodes, a page each, read from their tables (so the manual
// cannot fall behind them): the sound's (S88Micro: MUSIC EFFECT and VOICE DESIGN), the notes' (S88Note: MANGLER
// DESIGN), the pictures' (S88Pix: VIDEO EFFECT and WIPE DESIGN)
const FAMILIES = [
  { key: 'sound', title: 'SOUND', api: 'S88Micro', about: 'The blocks of MUSIC EFFECT DESIGN and VOICE DESIGN. A signal (S) runs at the sample rate; a control (C) once every 64 samples. A setting not cabled is the number you set; cabled, the cable sets it.' },
  { key: 'notes', title: 'NOTES', api: 'S88Note', about: 'The blocks of MANGLER DESIGN, run once for every note going past: each reads or makes a number, and OUT says what the note becomes.' },
  { key: 'pictures', title: 'PICTURES', api: 'S88Pix', about: 'The blocks of VIDEO EFFECT and WIPE DESIGN, run once for every pixel: each reads or makes a number, and OUT says the pixel\'s colour, or when a wipe reaches it.' },
];
/** @param {number} v */
const num = v => String(Math.round(v * 1000) / 1000);
/** @returns {HelpBlockFamily[]} */
const blocks = () => FAMILIES.map(f => {
  const api = /** @type {{ NODES?: Record<string, MicroNodeType> } | undefined} */ (/** @type {any} */ (window)[f.api]), nodes = api && api.NODES ? api.NODES : {};
  /** @param {[string, string][]} l */
  const ports = l => l.map(([n, k]) => n.toUpperCase() + (f.key === 'sound' ? ' (' + (k === 'c' ? 'C' : k === 's' ? 'F' : k === 'v' ? 'V' : 'S') + ')' : '')).join(', ');
  return { key: f.key, title: f.title, about: f.about, nodes: Object.keys(nodes).map(type => { const d = nodes[type];
    return { type, group: d.group, about: d.about, ins: ports(d.ins), outs: ports(d.outs),
      params: d.params.map(([n, def, lo, hi]) => n.toUpperCase() + ' ' + num(lo) + ' TO ' + num(hi) + ' (' + num(def) + ')').join(', ') }; }) };
});
/** @type {HelpApi} */
const H = A.help = { CHAPTERS, EXTRA: Object.keys(EXTRA), titleOf: key => EXTRA[key] || (H.ch[key] || { title: key.toUpperCase() }).title, blocks, ch: {}, icons: [], ready: null, load: () => Promise.resolve(), find: () => null, 
  partIcon: key => PARTS[key] ? PARTS[key].icon : '',
  hovered: () => '' }; // (hovered: the command of the control under the pointer, the surface's to say: F1 looks it up)
H.load = () => H.ready || (H.ready = Promise.all([
  ...CHAPTERS.map(k => L.fetchJSON('manual/' + k + '.json').then(v => { if (v && typeof v === 'object') H.ch[k] = /** @type {HelpChapter} */ (v); })),
  L.fetchJSON('manual/icons.json').then(v => { H.icons = Array.isArray(v) ? v : []; }),
]).then(() => undefined));
/** where a command is explained: its chapter and the area it lives in */
H.find = id => {
  for (const k of CHAPTERS) { const c = H.ch[k]; if (!c) continue; for (const a of c.areas || []) if ((a.cmds || []).includes(id)) return { ch: k, area: a.name }; }
  return null;
};
/** @param {string} key */
const chapterOfPage = key => Object.keys(PARTS).find(k => PARTS[k].page === key && PARTS[k].at()) || (CHAPTERS.includes(key) ? key : 'machine');
C.defs('global', [
  { id: 'help.open', args: { cmd: 'str?', ch: 'str?', topic: 'str?' }, label: 'HELP', icon: 'mHELP', keys: ['f1', '?'],
    tip: 'The manual: what every page, control and icon is for',
    gen: (c, r) => r() < 0.5 ? {} : { ch: CHAPTERS[Math.floor(r() * CHAPTERS.length)] },
    run: (c, a) => {
      A.iconEditor.current = null;
      const id = a.cmd !== undefined ? String(a.cmd) : a.ch || a.topic ? '' : H.hovered(), at = id ? H.find(id) : null;
      if (U.page !== 'help') {
        U.help.from = U.page;
        U.help.card = '';
      }
      U.help.topic = String(a.topic || '');
      U.help.visit = (U.help.visit || 0) + 1;
      U.help.ch = a.ch && (CHAPTERS.includes(String(a.ch)) || !!EXTRA[String(a.ch)]) ? String(a.ch) : at ? at.ch : chapterOfPage(U.page);
      U.help.cmd = at ? id : '';
      H.load(); Host.go('help');
    } },
]);
C.defs('help', [
  { id: 'help.chapter', args: { ch: 'str' }, label: (c, a) => a.ch ? H.titleOf(String(a.ch)) : 'A CHAPTER',
    noIcon: 'a chapter: its title', tip: 'Read this chapter',
    gen: (c, r) => { const ks = CHAPTERS.concat(Object.keys(EXTRA)); return { ch: ks[Math.floor(r() * ks.length)] }; },
    run: (c, a) => { A.iconEditor.current = null; U.help.ch = String(a.ch); U.help.cmd = ''; U.help.topic = ''; U.help.visit = (U.help.visit || 0) + 1; } },
  { id: 'help.back', args: {}, shadows: ['aud.stop'], label: 'BACK', icon: 'left', keys: ['esc'], tip: 'Back to the page you were on',
    gen: () => ({}), run: () => {
      if (A.iconEditor.current) return C.exec('icon.action', { action: 'DONE' });
      Host.go(U.help.from && U.help.from !== 'help' ? U.help.from : 'notes');
      // Some touch cards, including Genres, have no corresponding desktop page.
    } },
  { id: 'help.show', args: { ch: 'str' }, label: 'SHOW ME', icon: 'right', tip: 'Go to the page this chapter is about',
    when: (c, a) => CHAPTERS.includes(String(a.ch)) && a.ch !== 'machine',
    gen: (c, r) => ({ ch: CHAPTERS[1 + Math.floor(r() * (CHAPTERS.length - 1))] }), run: (c, a) => { const p = PARTS[String(a.ch)]; Host.go(p ? p.page : String(a.ch)); if (p && p.cmd) C.exec(p.cmd, Object.assign({}, p.args)); } },
  // THE BLOCKS: a sound block heard, its own small patch round the test sound (S88Micro.demo), made on the screen
  { id: 'help.hear', args: { type: 'str' }, label: (c, a) => a.type ? 'HEAR ' + String(a.type) : 'HEAR A BLOCK', icon: 'speaker', tip: 'Hear this block: four plucked notes through a small patch round it',
    when: (c, a) => !!(window.S88Micro && window.S88Micro.demo(String(a.type))),
    gen: (c, r) => { const ks = window.S88Micro ? Object.keys(window.S88Micro.NODES).filter(k => k !== 'NATIVE') : []; return ks.length ? { type: ks[Math.floor(r() * ks.length)] } : null; },
    run: (c, a) => { const MC = window.S88Micro, sr = 32000, s = MC.demoSound(String(a.type), sr); if (!s) { Host.say('Nothing to hear for ' + a.type); return; } L.playBuffer([s.L, s.R], sr); Host.say('Hearing ' + a.type); } },
]);
H.load();
})();

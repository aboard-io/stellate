// THE SOURCE BROWSER's tree and picture (#/source/KIND/FILE). spl-ui.js holds the files and runs them (wb_*), and
// ui/spl/libraries/ui-browser.spl lays the page out: files | code | what is in hand. Here: which group a kind of file is
// in, its icon and name, the search over every file, and the picture of the file in hand, drawn as the Library draws it.
(function (root) {
'use strict';
// [group, [[id, name, icon, what RUN does]]]. The ids are in addresses.
const TREE = [
  ['Music', [['songs', 'Songs', 'pSong', 'OPEN SONG'], ['repertoire', 'Scores', 'studyNotes', 'OPEN SONG'], ['genres', 'Genres', 'pBand', 'MAKE A SONG'], ['mangles', 'Note changes', 'hand', ''], ['music', 'Theory', 'chord', '']]],
  ['Sound', [['instruments', 'Instruments', 'pSound', ''], ['voices', 'Waves', 'T_VECTOR', ''], ['patches', 'Presets', 'T_OSC', ''], ['effects', 'Effects', 'fx:USER', 'ADD TO TRACK'], ['racks', 'Racks', 'T_OSC', 'OPEN']]],
  ['Pictures', [['pictures', 'Scenes', 'pVid', 'WATCH'], ['wipes', 'Wipes', 'flip', ''], ['clip-mangles', 'Picture changes', 'clipHalf', '']]],
  ['Learning', [['lessons', 'Lessons', 'mCOURSE', ''], ['courses', 'Courses', 'mCOURSE', 'OPEN'], ['tutorials', 'Follow along', 'hand', 'OPEN'], ['examples', 'Examples', 'studyCode', ''], ['manual', 'Icon list', 'vidFlower', 'OPEN']]],
  ['The Studio', [['studios', 'Studios', 'studioOsc', 'OPEN'], ['panels', 'Panels', 'noteEmphasis', ''], ['ui', 'Screens', 'shBox', ''], ['spllib', 'Libraries', 'folder', ''], ['commands', 'Commands', 'gear', 'TRY IT']]],
];
const KIND = new Map(TREE.flatMap(([group, list]) => list.map(([id, label, icon, verb]) => /** @type {[string, any]} */ ([id, { id, label, icon, verb, group }]))));
const shelfItem = path => (path && root.S88Shelf ? root.S88Shelf.items().find(x => x.path === path && x.kind !== 'components') : null) || null;
const label = it => (/\.spl$/.test(it.name || '') || !root.S88Shelf ? it.name : root.S88Shelf.nice(it.name || it.id));

/** the kinds in the tree's order, each with its number of files. counts: id -> number */
const kinds = counts => [...KIND.values()].map(k => ({ ...k, count: counts[k.id] || 0 }));
/** files as the tree shows them */
const dress = list => list.map(it => { const s = shelfItem(it.path), k = KIND.get(it.kind) || {}; return { ...it, label: s ? s.label : label(it), icon: (s && root.S88Shelf.icon(s)) || it.icon || k.icon, where: k.label || '' }; });
/** every file with all the words in its name or in what is said of it: names first. files: () => all of them */
function search(files, q) {
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean), rank = [[], [], []];
  for (const it of files) {
    const name = (label(it) + ' ' + it.id).toLowerCase(), hay = name + ' ' + String(it.words || it.sub || '').toLowerCase() + ' ' + ((KIND.get(it.kind) || {}).label || '').toLowerCase();
    if (words.every(w => hay.includes(w))) rank[name.startsWith(words.join(' ')) ? 0 : words.every(w => name.includes(w)) ? 1 : 2].push(it);
  }
  return rank.flat().slice(0, 120);
}

let shown = null;
/** the picture of the file, the Library's own; nothing at all for a file that makes none */
function picture(el, path, host) {
  const it = shelfItem(path), P = root.S88ShelfPictures; if (!el || !P) return;
  const key = it && el.parentElement.offsetParent ? it.uid : ''; // (on a phone it is drawn when it is on the page: it fits the width)
  if (shown === key && (!key || el.firstChild)) return;
  shown = key; P.quiet(); el.replaceChildren(); if (!key) return;
  const h = root.S88Kit.h, pic = h('div.shelf-pic.sys-prev-box', { 'data-shelf-preview': root.S88Shelf.preview(it) }), hear = h('div.shelf-hear'), facts = h('div.shelf-facts');
  el.append(pic, hear, facts); P.show({ it, pic, facts, hear, host, jump: () => {} });
}

root.S88Source = { TREE, kinds, dress, search, picture, verb: id => (KIND.get(id) || {}).verb || '' };
if (typeof module !== 'undefined') module.exports = root.S88Source;
})(typeof window !== 'undefined' ? window : globalThis);

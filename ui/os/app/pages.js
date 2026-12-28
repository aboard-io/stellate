// The places a script can name (go.notes, go.vid): each a command that asks the host to show it (S88Host.go). With no
// one showing pages, it only sets which one is meant. Adds to S88App.pages. The page itself says where each is: ui/home.js.
(function () {
'use strict';
const A = window.S88App, Host = window.S88Host, U = window.S88State.U;
/** @type {[string, string, string, string][]} */ const PAGES = [
  ['chords', S88L10n.t('command-go-chords-label'), 'chord', S88L10n.t('command-go-chords-tip')],
  ['arrange', S88L10n.t('command-go-arrange-label'), 'pSong', S88L10n.t('command-go-arrange-tip')],
  ['vid', S88L10n.t('command-go-vid-label'), 'pVid', S88L10n.t('command-go-vid-tip')],
  ['table', S88L10n.t('command-go-table-label'), 'pTable', S88L10n.t('command-go-table-tip')],
  ['studios', S88L10n.t('command-go-studios-label'), 'studioEast', S88L10n.t('command-go-studios-tip')],
  ['mix', S88L10n.t('command-go-mix-label'), 'pMix', S88L10n.t('command-go-mix-tip')],
  ['design', S88L10n.t('command-go-design-label'), 'pencil', S88L10n.t('command-go-design-tip')],
  ['files', S88L10n.t('command-go-files-label'), 'pFiles', S88L10n.t('command-go-files-tip')],
  ['mod', S88L10n.t('command-go-mod-label'), 'pMod', S88L10n.t('command-go-mod-tip')],
  ['sound', S88L10n.t('command-go-sound-label'), 'pSound', S88L10n.t('command-go-sound-tip')],
  ['notes', S88L10n.t('command-go-notes-label'), 'pPattern', S88L10n.t('command-go-notes-tip')],
];
for (const [key, name, icon, tip] of PAGES) if (!A.page(key)) A.add({ key, name, icon, tip });
Host.use({ go: (/** @type {string} */ key) => { U.page = A.ALIAS[key] || key; } });
A.pageCmds();
})();

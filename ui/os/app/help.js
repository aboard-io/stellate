// STELLATE 88 core: help commands (help.*). Opens the Open source chapter of the manual.
(function () {
'use strict';
const C = window.S88C, Host = window.S88Host;
C.defs('ui', [
  { id: 'help.credits', words: ['open source', 'credits', 'licenses', 'about'], args: {}, label: 'OPEN SOURCE', icon: 'newdoc',
    tip: 'Open the list of open source libraries, fonts, tools, and research used in STELLATE',
    screen: 'Opens the Open source chapter of the manual', writes: [], gen: () => ({}),
    run: () => { Host.go('#manual.credits'); } },
]);
})();

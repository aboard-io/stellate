// A synth as it is drawn (docs/ROOM-SYNTHS.md). Its body is made from its rack's own data, and stands at its track: ui/room/synth.js
(function () {
'use strict';
const S = globalThis.S88RoomSynth;
S88TableLook('synth', { front: true, ends: { in: [], out: [[0, 6, 0]] }, shapes: S.shapes, more: S.more, draw: S.draw, near: S.view });
})();

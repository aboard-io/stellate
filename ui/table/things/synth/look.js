// A synth as it is drawn (docs/ROOM-SYNTHS.md). Its case, its panel and what stands on the panel are measured from the rack's own page: ui/room/synth.js
(function () {
'use strict';
const S = globalThis.S88RoomSynth;
S88TableLook('synth', { front: true, ends: { in: [], out: [[0, 6, 0]] }, shapes: S.shapes, draw: S.draw, near: S.view });
})();

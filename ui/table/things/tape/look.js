// The tape machine's box as it is drawn. The tape itself, the posts and the heads are the Tape Table's own picture
// (ui/tape-room.js), set out about it.
(function () {
'use strict';
S88TableLook('tape', {
  ends: { in: [[-5.2, 2.6, -3.6]], out: [[5.2, 2.6, 3.6]] },
  shapes(K) {
    const dome = Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI / 2; return [Math.max(0.001, Math.cos(a) * 1.1), 1.4 + Math.sin(a) * 1.1]; });
    return {
      box: K.join([K.box(10, 4.6, 14, 0.7), K.at(0, 2.9, 0)]), feet: K.join(...[[-3.8, -5.6], [3.8, -5.6], [-3.8, 5.6], [3.8, 5.6]].map(([x, z]) => [K.lathe([[0.8, 0], [0.8, 0.7], [0.001, 0.7]], 16), K.at(x, 0, z)])),
      plate: K.join([K.box(7.6, 0.22, 11.4, 0.08), K.at(0, 5.25, 0)]),
      // two valves in a row, and the sockets the strings go to
      valves: K.join(...[-3, 0].map(z => [K.lathe([[1.1, 0], [1.1, 1.4], ...dome], 24), K.at(-1, 5.3, z)])),
      caps: K.join(...[-3, 0].map(z => [K.lathe([[1.3, 0], [1.3, 0.55], [1.12, 0.6]], 24), K.at(-1, 5.3, z)])),
      sockets: K.join([K.lathe([[0.001, 5.4], [0.7, 5.4], [0.85, 5.2], [0.85, 4.9]].reverse(), 20), K.mul(K.at(0, 2.6, 3.6), K.tip(-Math.PI / 2))], [K.lathe([[0.001, 5.4], [0.7, 5.4], [0.85, 5.2], [0.85, 4.9]].reverse(), 20), K.mul(K.at(0, 2.6, -3.6), K.tip(Math.PI / 2))]),
      knob: K.lathe([[1.2, 0], [1.05, 1], [0.001, 1.05]], 28),
    };
  },
  draw(P, t) {
    P.part('feet', 'rubber', 'black'); P.part('box', 'enamel', 'teal'); P.part('plate', 'metal', 'steel'); P.part('caps', 'metal', 'brass'); P.part('sockets', 'metal', 'brass');
    P.part('valves', 'glass', 'white'); P.part('knob', 'dark', 'black', { x: 0, y: 5.35, z: 3.9 });
    for (const z of [-3, 0]) P.light(-1, 6.5, z, 2.4 + t.loud * 2, 'sound', 0.10 + t.loud * 0.6);
  },
});
})();

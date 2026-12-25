// The way out as it is drawn: a heavy box with a socket, and a lamp that is as bright as what the song is given.
S88TableLook('out', {
  ends: { in: [[-4.7, 2.2, 0]] },
  shapes: K => ({
    box: K.box(9, 4, 6.4, 0.5), plate: K.box(7.6, 0.2, 5, 0.08), socket: K.lathe([[1.05, 0], [1.05, 0.9], [0.6, 0.9], [0.6, 0.3]], 24), lamp: K.lathe([[1.35, 0], [1.3, 0.5], [0.9, 1.05], [0.001, 1.3]], 28),
    rim: K.lathe([[1.8, 0], [1.8, 0.35], [1.4, 0.5]], 28), screws: K.join(...[[-3.2, -1.9], [3.2, -1.9], [-3.2, 1.9], [3.2, 1.9]].map(([x, z]) => [K.lathe([[0.36, 0], [0.3, 0.16], [0.001, 0.18]], 14), K.at(x, 0, z)])),
  }),
  draw(P, t) {
    P.part('box', 'enamel', 'red', { y: 2.1 }); P.part('plate', 'steel', 'white', { y: 4.15 }); P.part('screws', 'metal', 'brass', { y: 4.25 }); P.part('socket', 'metal', 'brass', { x: -4.3, y: 2.2, tip: Math.PI / 2 });
    P.part('rim', 'metal', 'brass', { x: 1.4, y: 4.25 }); P.part('lamp', 'lamp', 'sound', { x: 1.4, y: 4.4, glow: 0.08 + t.loud * 2.2 }); P.light(1.4, 5.4, 0, 6, 'sound', t.loud * 0.9);
  },
});

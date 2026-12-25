// The way in as it is drawn: a small loudspeaker in a box of walnut. Its cone stands as far out as it swings with what the track
// plays, too fast to be followed.
S88TableLook('in', {
  ends: { out: [[-5.6, 3, 0]] },
  shapes: K => ({
    box: K.box(11, 19.4, 12, 0.7), face: K.box(0.5, 18, 10.6, 0.2), feet: K.join(...[[-4, -4], [4, -4], [-4, 4], [4, 4]].map(([x, z]) => [K.lathe([[0.9, 0], [0.9, 0.6]], 16), K.at(x, 0, z)])),
    ring: K.join([K.lathe([[4.5, 0], [4.9, 0.1], [4.9, 0.5], [4.4, 0.6]], 48), K.tip(-Math.PI / 2)], [K.lathe([[2, 0], [2.2, 0.1], [2.2, 0.4], [1.9, 0.5]], 36), K.mul(K.at(0, 8, 0), K.tip(-Math.PI / 2))]),
    cone: K.join([K.lathe([[4.3, 0.2], [3.9, 0.45], [3.6, 0.1], [1.3, -1.5]], 48), K.tip(-Math.PI / 2)]), cap: K.join([K.lathe([[1.5, -1.5], [1.2, -0.9], [0.6, -0.55], [0.001, -0.45]], 32), K.tip(-Math.PI / 2)]),
    high: K.join([K.lathe([[1.9, 0], [1.2, 0.5], [0.001, 0.85]], 32), K.tip(-Math.PI / 2)]), socket: K.lathe([[1, 0], [1, 1], [0.6, 1], [0.6, 0.4]], 24),
  }),
  draw(P, t) {
    const push = t.loud * 0.42, how = [t.loud];
    P.part('feet', 'rubber', 'black'); P.part('box', 'wood', 'walnut', { y: 10.3 }); P.part('face', 'felt', [0.06, 0.115, 0.085], { x: 5.45, y: 10.3 });
    P.in({ x: 5.7, y: 7.2 }, () => { P.part('ring', 'steel', 'white'); P.part('cone', 'paper', [0.16, 0.15, 0.14], { x: push, how }); P.part('cap', 'paper', [0.30, 0.28, 0.25], { x: push, how }); P.light(0.6, 0, 0, 7, 'sound', t.loud * 0.5); });
    P.part('high', 'paper', [0.30, 0.28, 0.25], { x: 5.7, y: 15.2 }); P.part('socket', 'metal', 'brass', { x: -5.4, y: 3, tip: Math.PI / 2 });
  },
});

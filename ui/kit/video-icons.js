// The icons of the video parts: a kind of thing in a scene, and each way one scene changes into the next. A change is
// drawn as a frame half way through it: the new scene in colour, the old one empty. Paths on the library's 24 x 24 grid
// (ui/kit/icons.js); where the drawn library has a picture for a thing, that one is used.
(function (root) {
'use strict';
const FRAME = 'M2.5 5H21.5V19H2.5Z', BLUE = '#1D5BFF', GOLD = '#F07C00';
// a change: what of the frame the new scene covers
const wipe = (d, eo) => ({ a: BLUE, p: [[d, 2, 0, 0, 1, eo ? 1 : 0], [FRAME, 0, 1, 1.8, 1, 0]] });
const poly = pts => 'M' + pts.map(p => p.map(v => +v.toFixed(1)).join(' ')).join('L') + 'Z';
const ring = (n, r, r2) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r2 : r; return [12 + q * Math.cos(a), 12 + q * Math.sin(a)]; }));
const oval = (rx, ry) => `M${12 - rx} 12A${rx} ${ry} 0 1 0 ${12 + rx} 12A${rx} ${ry} 0 1 0 ${12 - rx} 12Z`;
const cells = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) cells.push(`M${2.5 + x * 4.75} ${(5 + y * 4.67).toFixed(2)}h4.75v4.67h-4.75Z`);

root.S88Icons.add({
  paintShade: {a:BLUE,p:[[oval(9,9),0,1,2,1,0],['M12 3a9 9 0 0 1 0 18Z',2,1,1.5,1,0]]},
  paintGrab: {a:GOLD,p:[['M3 9V3H9M15 3H21V9M3 15V21H9M21 15V21H15',0,1,2,1,0],
    ['M8 8H16V16H8Z',2,1,1.5,1,0]]},
  paintFly: {a:BLUE,p:[['M2 10L22 3L15 21L11 14Z',2,1,1.7,1,0],['M11 14L22 3M3 20L7 16',0,1,1.7,1,0]]},
  paintBrush: {a:GOLD,p:[['M9 13L18 3Q22 1 21 6L12 16Z',2,1,1.7,1,0],
    ['M12 16Q11 22 2 21Q5 19 5 16Q5 13 9 13Z',1,1,1.5,1,0]]},
  paintPhoto: {a:'#35b999',p:[[FRAME,0,1,1.8,1,0],['M3 18L9 11L13 15L16 12L21 18Z',2,1,1.4,1,0],
    ['M14 8.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',1,0,1,1,0]]},
  'wipe:CUT': { a: BLUE, p: [['M12 5H21.5V19H12Z', 2, 0, 0, 1, 0], [FRAME, 0, 1, 1.8, 1, 0], ['M12 2.5V21.5', 0, 1, 2.4, 1, 0]] },
  'wipe:CROSSFADE': { a: BLUE, p: [['M8.5 5H21.5V19H8.5Z', 2, 0, 0, .45, 0], ['M15 5H21.5V19H15Z', 2, 0, 0, 1, 0], [FRAME, 0, 1, 1.8, 1, 0]] },
  'wipe:DIP BLACK': { a: BLUE, p: [['M16 5H21.5V19H16Z', 2, 0, 0, 1, 0], ['M8 5H16V19H8Z', 1, 0, 0, 1, 0], [FRAME, 0, 1, 1.8, 1, 0]] },
  'wipe:DIP WHITE': { a: BLUE, p: [['M16 5H21.5V19H16Z', 2, 0, 0, 1, 0], [FRAME, 0, 1, 1.8, 1, 0], ['M8 5V19M16 5V19', 0, 1, 1.4, 1, 0]] },
  'wipe:WIPE L': wipe('M12 5H21.5V19H12Z'), 'wipe:WIPE R': wipe('M2.5 5H12V19H2.5Z'),
  'wipe:WIPE U': wipe('M2.5 12H21.5V19H2.5Z'), 'wipe:WIPE D': wipe('M2.5 5H21.5V12H2.5Z'),
  'wipe:WIPE DIAG': wipe('M2.5 5H17L7 19H2.5Z'),
  'wipe:IRIS IN': wipe(oval(5, 5)), 'wipe:IRIS OUT': wipe(FRAME + oval(5, 5), true),
  'wipe:DIAMOND': wipe('M12 5L20 12L12 19L4 12Z'), 'wipe:CLOCK': wipe('M12 12V5H21.5V19H12Z'),
  'wipe:BARN DOOR': wipe('M7.5 5H16.5V19H7.5Z'),
  'wipe:BLINDS H': wipe('M2.5 5H21.5V7.6H2.5ZM2.5 9.7H21.5V12.3H2.5ZM2.5 14.4H21.5V17H2.5Z'),
  'wipe:BLINDS V': wipe('M2.5 5H5.4V19H2.5ZM7.3 5H10.2V19H7.3ZM12 5H14.9V19H12ZM16.8 5H19.7V19H16.8Z'),
  'wipe:CHECKER': wipe(cells.join('')), 'wipe:STAR': wipe(ring(5, 6.6, 2.9)),
  'wipe:SPIRAL': { a: BLUE, p: [[FRAME, 0, 1, 1.8, 1, 0], ['M12 12A1.6 1.6 0 0 1 15 12.6A3.4 3.2 0 0 1 8.4 12.6A5.2 4.6 0 0 1 18.4 11', 0, 2, 2.2, 1, 0]] },
  'wipe:SLIDE L': { a: BLUE, p: [['M12 5H21.5V19H12Z', 2, 0, 0, 1, 0], [FRAME, 0, 1, 1.8, 1, 0], ['M18.5 12H6M9 9L6 12L9 15', 0, 1, 1.8, 1, 0]] },
  'wipe:ZOOM': { a: BLUE, p: [['M8 9H16V15H8Z', 2, 0, 0, 1, 0], [FRAME, 0, 1, 1.8, 1, 0], ['M8 9L4.8 6.8M16 9L19.2 6.8M8 15L4.8 17.2M16 15L19.2 17.2', 0, 1, 1.5, 1, 0]] },
  'video:clip': { a: GOLD, p: [['M2.5 9H21.5V20H2.5Z', 2, 1, 1.8, 1, 0], ['M2.5 9L4 4.2L21 6.4V9', 0, 1, 1.8, 1, 0], ['M8 5L9.5 8.6M13.5 5.7L15 8.8', 0, 1, 1.8, 1, 0]] },
  'video:poly': { a: GOLD, p: [[poly(Array.from({ length: 6 }, (_, i) => [12 + 9 * Math.cos(i * Math.PI / 3), 12 + 9 * Math.sin(i * Math.PI / 3)])), 2, 1, 1.8, 1, 0]] },
  'video:torus': { a: BLUE, p: [['M2.5 12A9.5 6.5 0 1 0 21.5 12A9.5 6.5 0 1 0 2.5 12Z', 2, 1, 1.8, 1, 0], ['M7.5 11Q12 15 16.5 11M8.6 11.8Q12 8.8 15.4 11.8', 0, 1, 1.8, 1, 0]] },
  'video:sphere': { a: BLUE, p: [['M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12Z', 2, 1, 1.8, 1, 0], ['M3 12Q12 17 21 12M12 3Q6.5 12 12 21', 0, 1, 1.4, 1, 0]] },
  'video:pyramid': { a: GOLD, p: [['M12 3L21.5 17L14 21L2.5 17Z', 2, 1, 1.8, 1, 0], ['M12 3L14 21', 0, 1, 1.8, 1, 0]] },
  'video:swoop': { a: BLUE, p: [['M3 19C10 19 9 5 21 5', 0, 2, 3.4, 1, 0], ['M3 14C8 14 8 4 17 4M7 20C14 20 13 10 21 10', 0, 1, 1.6, 1, 0]] },
  'video:noise': { a: BLUE, p: [[FRAME, 0, 1, 1.8, 1, 0], ['M5 7.5h2M9.500 8h3M15 7h1.500M18 9h1.500M6 11h3M12 11h1.500M16 12h3M5 14h1.500M9 14.500h3M14.500 15h2M7 17h2M12 17h1.500M18 16.500h1', 0, 2, 1.8, 1, 0]] },
});
})(typeof window !== 'undefined' ? window : globalThis);

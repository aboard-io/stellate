export function tuners(shop, p, nut, dx) {
  const { block, box, shaft } = shop;
  const x = dx+nut.x, y = nut.y-p.height/2;
  block(p.of, [x-p.length/2,y,0], [p.length,p.height,p.width]);
  for (const side of [-1,1]) for (let i = 1; i <= 3; i++) {
    const u = x-p.length*i/4;
    shaft('nickelSilver', [u,y,side*p.width*.32], .005, .022);
    shaft('nickelSilver', [u,y,side*p.width/2-.012], .003, .024, 'z');
    block('nickelSilver', [u,y,side*(p.width/2+.012)], [.017,.012,.006]);
  }
  box(p.of, [x-p.length/2,y+.006,0], [p.length,.032,p.width+.03]);
}

export function frets(shop, nut, dx, span) {
  const { block, box } = shop;
  const y = nut.y-.001, x = dx+nut.x;
  for (let i = 1; i <= 20; i++) {
    const fret = x + span*(1-2**(-i/12));
    block('nickelSilver', [fret,y,0], [.0015,.002,.05]);
  }
  box('nickelSilver', [x+span*.35,y,0], [span*.7,.002,.05]);
}

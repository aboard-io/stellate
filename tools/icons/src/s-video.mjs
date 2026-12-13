// The monitor keeps three vertical colour bars and a short pedestal.
function screen(P, n) {
  const [x, y, w, h, rim] = {12: [0, 1, 12, 8, 0], 16: [1, 2, 14, 10, 1], 24: [1, 2, 22, 16, 2], 32: [2, 4, 28, 20, 2]}[n];
  const bar = Math.floor((w - 2 - 2 * rim)/3);
  P.rect(x, y, w, h, '#');
  if (rim) P.rect(x + 1, y + 1, w - 2, h - 2, rim === 1 ? 'S' : 'm');
  const inner = w - 2 - 2 * rim;
  for (let k = 0; k < 3; k++) {
    const a = Math.round(k * inner / 3), b = Math.round((k + 1)*inner / 3);
    P.rect(x + 1 + rim + a, y + 1 + rim, b - a, h - 2 - 2 * rim, 'ELU'[k]);
  }
  const neck = n <= 16 ? 2 : 4, foot = n <= 16 ? 1 : 2;
  return P.rect((n - neck)/2, y + h, neck, foot, 'N').rect(n / 2 - bar, y + h + foot, 2 * bar, foot, 'N');
}

function corners(P, n) {
  const pad = n === 12 ? 0 : 2, t = n === 12 ? 2 : 4, l = n === 12 ? 5 : 8;
  for (const right of [false, true]) for (const bottom of [false, true]) {
    P.rect(right ? n - pad - l : pad, bottom ? n - pad - t : pad, l, t, '#');
    P.rect(right ? n - pad - t : pad, bottom ? n - pad - l : pad, t, l, '#');
  }
  return P;
}

// The open eye isolates a layer. The diagonal must cut through the pupil
// without closing the two clear areas at button size.
const eye = [
  '............',
  '....####....',
  '..########..',
  '.###....###.',
  '###..##..###',
  '##..####..##',
  '##..####..##',
  '###..##..###',
  '.###....###.',
  '..########..',
  '....####....',
  '............',
];
function eye24(p) {
  return p.poly([[1,11],[6,6],[10,4],[14,4],[18,6],[23,11],[23,13],[18,18],[14,20],[10,20],[6,18],[1,13]],'#')
    .poly([[4,12],[8,8],[12,7],[16,8],[20,12],[16,16],[12,17],[8,16]],'.')
    .disc(12,12,3.4,'#');
}
function testCard(p,n) {
  const small=n===12, x=small?1:2, y=small?2:4, bar=small?2:4, h=small?6:11;
  const colours='WJLEU';
  for (let i=0;i<5;i++) p.rect(x+bar*i,y,bar,h,colours[i]);
  p.rect(x,y+h,bar*2,bar,'N').rect(x+bar*2,y+h,bar,bar,'W').rect(x+bar*3,y+h,bar*2,bar,'K');
  return p.outline();
}
function cartridge(p,n) {
  const u=n===12?1:2;
  p.rect(2*u,u,8*u,9*u,'S').rect(3*u,10*u,6*u,u,'Y')
    .rect(3*u,2*u,6*u,6*u,'W').rect(3*u,2*u,6*u,2*u,'N').rect(5*u,4*u,2*u,4*u,'N')
    .rect(2*u,8*u,8*u,2*u,'G');
  return p.outline();
}

export const icons = {
  vidSolo: {preferred:true, is:'an eye to show the soloed video channels together', 12:eye, 24:eye24},
  vidHide: {preferred:true, is:'a crossed eye to hide a picture without moving its fader',
    12:eye.map((r,y)=>[...r].map((c,x)=>x+y===10 || x+y===11 ? '#' : x+y===9 || x+y===12 ? '.' : c).join('')),
    24:p=>eye24(p).bar(3,21,21,3,6,'.').bar(3,21,21,3,3,'#')},
  vidTest: {preferred:true, is:'colour bars and a black level strip for the moving test card', 12:testCard, 24:testCard},
  vidType: {preferred:true, is:'a type cartridge with a capital T on the label', 12:cartridge, 24:cartridge},
  vidSkip: {preferred:true, is:'a play arrow meeting a stop bar to skip a box in the loop',
    12:p=>p.poly([[0,1],[8,6],[0,11]],'#').rect(9,1,3,10,'#'),
    24:p=>p.poly([[2,2],[17,12],[2,22]],'#').rect(18,2,4,20,'#')},
  pVid: { preferred: true, is: 'a video monitor showing red, green and blue bars', 12: screen, 16: screen, 24: screen, 32: screen },
  full: { preferred: true, is: 'four corners to expand the picture to full screen', 12: corners, 24: corners },
};

// Headless silhouettes from Room triangles. Measure each instrument before
// and after compositing front-to-back. Run from the repository root.
import { writeFileSync, mkdirSync } from 'node:fs';
import { drawn } from '../tests/table/drawn.mjs';
import { room } from '../tests/room/machine.mjs';

const { T, M } = await room();
const names = ['flute','oboe','bassoon','horn','melodic-tom','celesta','marimba','steel-guitar','violin'];
const tracks = names.map(name => {
  const [type,wave] = (T.kind(name).sounds || { horn:'BRASS:3', marimba:'STRUCK:6' }[name]).split(':');
  return M.newTrack(0,{ name, mode:1, patch:{ ops:[{ type,wave:+wave,level:100 }] } });
});
const seats = T.stands.seats({ ...M.song,tracks });
const W = 1500, H = 740, scale = 2;
const ink = '#17353d', background = '#faf7ef';
const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="100%" height="100%" fill="${background}"/>
<g font-family="Helvetica,sans-serif" fill="${ink}">
<text x="50" y="52" font-size="28" font-weight="bold">Nine seats in the Room</text>
<text x="1450" y="51" text-anchor="end" font-size="17">Projected mesh outlines · 23° down · 8.5 m from centre</text>`];

// Rasterise a mesh by scan lines, retaining openings and concavities.
function silhouette(kind, project) {
  const pixels = new Set();
  for (const mesh of drawn(kind,{ px:5 })) {
    const points = mesh.points.map(project);
    for (let i=0; i<mesh.faces.length; i+=3) {
      const [a,b,c] = [0,1,2].map(k => points[mesh.faces[i+k]]).sort((u,v) => u[1]-v[1]);
      for (let y=Math.ceil(a[1]); y<c[1]; y++) {
        const cross = (p,q) => p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]);
        const left = cross(a,c), right = y<b[1] ? cross(a,b) : cross(b,c);
        for (let x=Math.ceil(Math.min(left,right)); x<=Math.max(left,right); x++) pixels.add(y*W*scale+x);
      }
    }
  }
  return pixels;
}
const covered = new Set(), paths = [];
for (const { kind,x,y } of seats.sort((a,b) => b.y-a.y)) {
  const project = ([u,h,v]) => {
    const d = y+v+145, k = 1.99*850/(850-d*.92-(h-80)*.39);
    return [scale*(710+(x+u)*k),scale*(350+(.39*d-.92*(h-80))*k)];
  };
  const pixels = silhouette(kind,project), before = covered.size;
  let path = '';
  for (const p of pixels) {
    covered.add(p);
    if (pixels.has(p-1)) continue;
    let end = p+1;
    while (pixels.has(end)) end++;
    path += 'M'+p%(W*scale)+' '+Math.floor(p/(W*scale))+'h'+(end-p);
  }
  const visible = 100*(covered.size-before)/pixels.size;
  const [u,v] = project([0,0,0]).map(q => Math.round(q/scale));
  const label = kind.replaceAll('-',' ');
  paths.unshift(`<path transform="scale(.5)" stroke="${y < -150 ? '#336576' : '#9d4722'}" stroke-width="1.15" d="${path}"/>`);
  svg.push(`<text x="${u}" y="${v+32}" text-anchor="middle" font-size="16">${label}</text>`);
  console.log(kind,visible.toFixed(1)+'% visible');
}
mkdirSync('build',{ recursive:true });
writeFileSync('build/holders.svg',[...svg,...paths,'</g></svg>'].join('\n'));

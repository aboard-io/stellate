import { compile as bass } from '../finger-bass/compiler.mjs';
export { reference } from '../finger-bass/compiler.mjs';
export const optional = ['seat','bare'];

export function compile(parts,fit,g,shop) {
  shop.bareFingerboard = parts.board.bare;
  shop.fingerTravel = true;
  const result = bass(parts,fit,g,shop);
  for (const q of shop.draw) delete q.colour;
  // Run the fingertip along the crossbar, then just meet the selected wire.
  const tip = shop.draw.find(q=>q.of===parts.player.of && q.rod);
  const strings = shop.draw.filter(q=>q.line && q.motion?.channel!=null);

  const span = strings.map(q=>{
    const [a,b]=q.line;
    const t=(tip.at[0]-a[0])/(b[0]-a[0]);
    return a.map((v,i)=>v+t*(b[i]-v));
  });
  const frame=result.frame;
  result.frame=(note,f)=>{
    const row=frame(note,f), i=Math.max(0,row.findIndex(v=>v>0));
    const [,y,z]=span[i];
    return [...row,0,f*(y+strings[i].radius+.06-tip.at[1]),f*(z-tip.at[2])];
  };
  return result;
}

// Play sound zero through the picker's own command and the local WASM
// engine. Restore both song and engine memory before each exposure.
import { C, Doc, M, O, Hosts, engine, init, SR } from '../tests/hosts-kit.mjs';
import { Stand } from '../tests/table/drawn.mjs';
const catalog = Reflect.get(globalThis,'S88Instruments');
await catalog.ready();
await init(1);
const base=O.clone(M.song);
const player=await engine(Hosts.expand(base),false,128,false,SR,true);

/** @param {string} id */
async function sound(id) {
  Doc.load(O.clone(base));
  if (await C.exec('track.instrument',{id,t:0,sound:0})===false) throw Error(id);
  player.restart(Hosts.expand(M.song));
  const tr=M.song.tracks[0], note=tr.mode===3?tr.kit[0].note:catalog.get(id).family==='basses'?36:60;
  player.call('noteOn',0,note,100);
  const data=player.play(1.6);
  let peak=0,hit=0;
  data.forEach((x,j)=>{ if (Math.abs(x)>peak) { peak=Math.abs(x); hit=j; } });
  if (!peak || !data.every(Number.isFinite)) throw Error('No signal for '+id);
  const period=SR/(440*2**((note-69)/12));
  return {signal:data.map(x=>x/peak),period,hit};
}

/** @param {string} id @param {string} mode */
export async function display(id,mode) {
  const {signal,period,hit}=await sound(id);
  const width=500,height=400;
  const beam=new Float32Array(width*height);
  /** @param {number} x @param {number} y @param {number} light */
  function spot(x,y,light,r=3) {
    for(let j=-r;j<=r;j++) for(let i=-r;i<=r;i++) {
      const k=(Math.round(y)+j)*width+Math.round(x)+i;
      beam[k]=Math.max(beam[k]??0,light*Math.exp(-4*(i*i+j*j)/(r*r)));
    }
  }
  /** @param {number} index */
  const sample=index=>signal[Math.round(index)]??0;
  /** @param {number[][]} points */
  function draw(points,light=1) {
    let x=0,y=0;
    for (const [u=0,v=0] of points) {
      const n=x?Math.ceil(Math.hypot(u-x,v-y)):0;
      for(let i=0;i<n;i++) spot(x+(u-x)*i/n,y+(v-y)*i/n,light,5);
      x=u; y=v;
    }
  }
  const start=Math.max(0,Math.min(signal.length-12*period,Math.max(hit-2*period,mode==='trace'?SR*.09:0)));
  if (mode==='vector' || mode==='orbit') {
    // A delay portrait, or the same samples swept around a polar timebase.
    draw(Array.from({length:Math.ceil(period*5)},(_,j)=>{
      const x=sample(start+j),y=sample(start+j+period*.24);
      const a=j*2*Math.PI/(period*5);
      return mode==='vector'?[250+213*x,200+174*y]:[250+217*(.62+.38*x)*Math.cos(a),200+178*(.62+.38*x)*Math.sin(a)];
    }));
  } else if (mode==='waterfall') {
    for(let k=0;k<10;k++) {
      const from=k*(signal.length-3*period)/10;
      draw(Array.from({length:380},(_,i)=>[18+i+9*k,61+31*k+50*sample(from+i*period/160)]),.45+k*.06);
    }
  } else if (mode==='led') {
    // Log-spaced spectrum on the brightest part of the note.
    const offset=Math.max(0,Math.min(signal.length-4096,hit-1024));
    const levels=Array.from({length:32},(_,i)=>{
      const omega=2*Math.PI*55*2**(i/4)/SR;
      let u=0,v=0;
      for(let j=0;j<4096;j++) {
        const a=sample(offset+j)*Math.sin(Math.PI*j/4096)**2;
        u+=a*Math.cos(j*omega); v+=a*Math.sin(j*omega);
      }
      return Math.hypot(u,v);
    });
    const max=Math.max(...levels);
    levels.forEach((level,i)=>{
      for(let j=0;j<24*(level/max)**.25;j++) spot(33+14*i,40+14*j,1,8);
    });
  } else if (mode==='envelope') {
    const n=66;
    for(let k=0;k<n;k++) {
      const a=signal.subarray(k*signal.length/n,(k+1)*signal.length/n);
      const peak=a.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
      const x=25+450*(k+.5)/n;
      draw([[x,200-170*peak],[x,201+170*peak]],.38);
      spot(x,200-170*peak,1,5); spot(x,200+170*peak,1,5);
    }
  } else if (mode==='trace') {
    draw(Array.from({length:900},(_,i)=>[25+i*.5,200+170*sample(start+i*period/350)]));
  } else throw Error(mode);
  // Bloom in glass coordinates so the beam follows the face of the tube.
  const halo=beam.slice();
  for (const stride of [1,width]) for (const step of [1,2,4,8,16]) {
    const prev=halo.slice();
    for(let k=0;k<halo.length;k++) halo[k]=((prev[k-stride*step]??0)+2*(prev[k]??0)+(prev[k+stride*step]??0))/4;
  }
  const tint=mode==='vector'||mode==='led'?[255,134,44]:mode==='orbit'||mode==='trace'?[72,255,167]:[82,189,255];
  /** @type {import('./shelf_raster.mjs').Glass} */
  const glass=(x,y)=>{
    const u=x/36+.5,v=y/28.8+.5;
    const k=Math.floor(u*width)+width*Math.floor(v*height);
    const grid=Math.min(Math.abs(10*u-Math.round(10*u)),Math.abs(8*v-Math.round(8*v)))<.018;
    const shine=12+15*v+(grid?14:0);
    const energy=(beam[k]??0)+1.17*(halo[k]??0);
    return tint.map(c=>Math.min(255,shine+c*(.04+energy)*(1-.08*Math.cos(v*108*Math.PI*2))+38*energy**2));
  };
  const {K}=Stand;
  /** @type {import('./shelf_raster.mjs').Row} */
  const row=[K.box(36,28.8,.05),K.at(-9,22,20.8),Stand.MATERIAL.glass,[0,0,0],0,glass];
  return row;
}

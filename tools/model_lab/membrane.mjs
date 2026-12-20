// Coarse seed proposals only. Each seed still has to improve a rendered fit.
import {execFileSync} from 'node:child_process';

export function seeds(binary,models,reference){
  const inputs=[],grids=[];
  for(const model of models){
    const ref=reference(model);
    const samples=new Float32Array(Math.min(3600,Math.floor(ref.length/4)));
    for(let i=0;i<samples.length;i++){
      const k=4*i;
      samples[i]=(ref[k]+ref[k+1]+ref[k+2]+ref[k+3])/4;
    }
    const proposals=[];
    for(let i=0;i<16384;i++){
      const ratios=[(i%64)/63,((i>>6)%8)/7,((i>>9)%8)/7,(i>>12)/3];
      const [hz,bend,tau,decay]=ratios.map((v,j)=>{
        const [a,b]=model.bounds[j];return a+(b-a)*v;
      });
      proposals.push(hz,bend*(.5+.8*model.vel/127),tau*.001,decay*.001);
    }
    const grid=new Float32Array(proposals);
    grids.push(grid);
    inputs.push(Buffer.from(new Uint32Array([samples.length,grid.length/4]).buffer),
                Buffer.from(samples.buffer),Buffer.from(grid.buffer));
  }
  const output=execFileSync(binary,[],{input:Buffer.concat(inputs),stdio:['pipe','pipe','inherit']});
  if(output.length!==models.length*16384*4)throw Error('Incomplete GPU projection output');
  const result=new Map();
  models.forEach((model,m)=>{
    const scores=new Float32Array(output.buffer,output.byteOffset+m*65536,16384);
    const chosen=[];
    for(const j of Array.from(scores.keys()).sort((a,b)=>scores[b]-scores[a])){
      const [hz,bend,tau,decay]=grids[m].subarray(j*4,j*4+4);
      if(chosen.some(v=>Math.abs(v[0]-hz)<hz*.03))continue;
      chosen.push([hz,bend/(.5+.8*model.vel/127),tau*1000,decay*1000,...model.defaults.slice(4)]);
      if(chosen.length===6)break;
    }
    result.set(model.id,chosen);
  });
  return result;
}

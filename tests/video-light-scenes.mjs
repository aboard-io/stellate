// Shared by the recording device and the browser readback. Only the
// camera inputs are synthetic. Both paths run the player's layer stack.
export const scenes=['white','red','wave','feedback','loop','seek','resize','release',
  'checker','red-blue','tracks','border','bars'];
/** @param {string} name */
export function fixture(name){
  const w=64,h=36;
  /** @param {number} n */
  const frame=n=>name==='loop'?Math.floor(n*2%25/2):name==='seek'?n*47%101:n;
  /** @param {number} n @param {number} layer @param {number} i */
  function pixel(n,layer,i){
    const x=i%w,y=Math.floor(i/w);
    const cell=Math.floor(x/8)+8*Math.floor(y/6);
    let k=name==='wave'?Math.floor((n*11+cell)/48)%2:
      name==='release'&&n%40>=7?1:frame(n)%2;
    if(name==='red') return [88*k,0,0,255];
    if(name==='checker') k=(k+x+y)%2;
    if(name==='red-blue') return (k+Math.floor(x/4))%2?[157,0,0,255]:[0,0,255,255];
    if(name==='tracks' && layer && x%8<4) return [0,0,0,0];
    if(layer) k=1-k;
    // A 9-row band centered on the cell boundary. Split its half-row
    // across adjacent columns so both cells have exactly 75% coverage.
    const top=1+(x%8<4?1:0);
    const v=k*(name==='border'?(y>=top && y<top+9?99:0):name==='bars'?(x%4===1?160:0):255);
    return [v,v,v,255];
  }
  const tracks=Array.from({length:name==='tracks'?2:1},(_,j)=>({
    id:j+1,name:'Camera',opacity:1,x:.5,y:.5,size:1,turn:0,blend:'over',power:1,mix:1,mute:0,solo:0,
    signals:[{source:'camera:'+j,mode:'mix',level:1,cutoff:.5,softness:0}],clips:[],routes:[],
    stages:name==='feedback'||name==='seek'?[{kind:'feedback',id:3,on:1,wet:1,cross:0,
      decay:.35,turn:0,drift:0,dx:0,dy:0,x:.5,y:.5,zoom:1}]:[]
  }));
  return {w,h,frame,pixel,lab:{shape:'wide',next:4,tracks}};
}
/** @param {number} x */
export const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
/** @param {number[]} rgb */
export function bands(rgb){
  const [r=0,g=0,b=0]=rgb.map(linear);
  return [.2126*r+.7152*g+.0722*b,r>=4*(g+b)?r-g-b:0];
}
// Start each sliding second with the sample immediately before it.
// Report the largest count at any pixel and include the spatial mean.
/** @param {number[][][]} log @param {number[]} times */
export function peaks(log,times){
  return [.1,.0625].map((threshold,band)=>{
    const count=log[0]?.length||0;
    let max=0,total=0;
    for(let i=0;i<=count;i++){
      const values=log.map(row=>i<count?row[i]?.[band]??0:
        row.reduce((sum,v)=>sum+(v[band]??0),0)/count);
      for(let start=0;start<values.length;start++){
        let lo=Infinity,hi=-Infinity,up=true,down=true,edges=0;
        const end=(times[start+1]??Infinity)+1000;
        for(let j=start;j<values.length && (times[j]??0)<end-.00001;j++){
          const v=values[j]??0;
          lo=Math.min(lo,v);hi=Math.max(hi,v);
          if(up && v-lo>=threshold){edges++;up=false;down=true;hi=v;}
          else if(down && hi-v>=threshold){edges++;down=false;up=true;lo=v;}
        }
        max=Math.max(max,edges);
        if(start%25===0) total+=edges;
      }
    }
    return {edges:max,pairs:Math.floor(max/2),total};
  });
}

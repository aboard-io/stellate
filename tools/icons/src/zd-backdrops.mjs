// Draw a miniature picture inside a one-pixel monitor frame at each size.
function picture(is,pixel) {
  const draw=(p,n)=>{
    const left=n===12?0:1, top=n===12?1:3, w=n-2*left-2, h=n-2*top-2;
    p.rect(left,top,w+2,h+2,'#');
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
      const x=(i+.5)/w*10-5, y=(j+.5)/h*8-4;
      p.rect(left+i+1,top+j+1,1,1,pixel(x,y,i,j));
    }
    return p;
  };
  return {preferred:true,is,12:p=>draw(p,12),24:p=>draw(p,24)};
}
const r=Math.hypot;
export const icons={
  vidGlobe:picture('a wire globe for The News',(x,y)=>{
    const d=r(x,y);
    if(d>4)return 'N';
    return d>3.2 || r(2.3*x,y)<3.9 && Math.abs(x)>.8 || Math.abs(y)<.6?'W':'U';
  }),
  vidSunrise:picture('the sun rising over water',(x,y)=>y>1?Math.abs(x)<3-y/2?'J':'N':r(x,y-1)<3?'J':y< -2?'P':'E'),
  vidSnow:picture('snow against a night sky',(x,y,i,j)=>y>2.8+.6*Math.sin(x)?'S':(i*3+j*5)%13<2?'W':'N'),
  vidRoad:picture('a highway receding to the horizon',(x,y)=>y<0?y< -2?'P':'E':Math.abs(x)>y?'D':Math.abs(x)<.65?'J':'G'),
  vidWaves:picture('two ribbons on water',(x,y)=>Math.abs(Math.abs(y-Math.sin(x)) - 1.8)<.8?'W':'T'),
  vidLava:picture('bubbles in a lava lamp',(x,y)=>r(x+2,y-1)<2.3 || r(x-2,y+2)<1.7?'J':r(x-2,y-2)<1.6?'E':'P'),
  vidTape:picture('a band of video noise',(x,y,i,j)=>Math.abs(y+x*.18)<1.4?'WGSW'[(i+3*j)%4]:'N'),
  vidSpiral:picture('a spiral turning inwards',(x,y)=>Math.cos(2.6*r(x,y)+Math.atan2(y,x))>0?'W':'P'),
  vidDiamond:picture('a faceted diamond',(x,y)=>Math.abs(x)+Math.abs(y)*1.2>4.6?'N':x<0?y<0?'W':'T':y<0?'S':'U'),
  vidFlower:picture('a flower opening in the tunnel',(x,y)=>r(x,y)<1.4?'J':r(x,y)<3+.98*Math.cos(5*Math.atan2(y,x))?'E':'D'),
  vidStadium:picture('laser beams fanning upwards',(x,y)=>Math.abs(Math.abs(x)-(4-y)*.58)<.6?'J':Math.abs(x)<.6?'E':'N')
};

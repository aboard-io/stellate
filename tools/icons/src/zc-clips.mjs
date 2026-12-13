// Video transport marks. Reserve one pixel around the 24px drawing.
function mark(is,draw) {
  function render(p,n) {
    const edge=x=>n===12?x:1+Math.round(x*22/12);
    const rect=(x,y,w,h)=>p.rect(edge(x),edge(y),edge(x+w)-edge(x),edge(y+h)-edge(y),'#');
    const arrow=(x,y,w,h)=>p.poly([[edge(x),edge(y)],[edge(x+w),edge(y+h/2)],[edge(x),edge(y+h)]],'#');
    draw(rect,arrow);
    return p;
  }
  return {preferred:true,is,12:p=>render(p,12),24:p=>render(p,24)};
}
const speed=(name,count)=>mark(name,r=>{
  for (let i=0;i<3;i++) {
    const x=[0,4,9][i];
    r(x,1,3,2);
    r(x,9,3,2);
    if(i<count) r(x,3,3,6);
  }
});
const repeat=(name,width)=>mark(name,r=>{
  r(0,1,12,2); r(0,9,12,2);
  for(let x=0;x<12;x+=width) r(x,4,width-1,4);
});
export const icons = {
  clipHalf:speed('one speed bar for half speed',1),
  clipNormal:speed('two speed bars for normal speed',2),
  clipDouble:speed('three speed bars for double speed',3),
  clipReverse:mark('play the picture backwards',(_,a)=>a(11,0,-10,12)),
  clipForward:mark('play the picture forwards',(_,a)=>a(1,0,10,12)),
  clipBeat:repeat('two equal sections of film',6),
  clipHalfBeat:repeat('four short sections of film',3),
  clipBar:repeat('one long section of film',12),
  clipHold:mark('pause on the last frame',r=>{r(1,1,4,10);r(7,1,4,10)}),
  clipMirror:mark('a picture reflected about the centre',(_,a)=>{a(5,0,-5,12);a(7,0,5,12)}),
  clipSpin:mark('two reverse triangles for backspin',(_,a)=>{a(5,0,-5,12);a(12,0,-6,12)}),
  clipBounce:mark('two play arrows facing one another',(_,a)=>{a(0,0,5,12);a(12,0,-5,12)}),
  clipEnd:mark('an arrow pointing to the cut at the end of a clip',(r,a)=>{r(0,4,5,4);a(4,0,6,12);r(10,0,2,12)}),
  clipAdvance:mark('step forward from the start mark',(r,a)=>{r(0,1,3,10);a(5,1,7,10)}),
  clipRetreat:mark('step back from the end mark',(r,a)=>{r(9,1,3,10);a(7,1,-7,10)}),
  clipTrade:mark('arrows trading sides',(r,a)=>{r(0,2,7,2);a(6,0,6,6);r(5,8,7,2);a(6,6,-6,6)}),
};

// Sequence actions. Keep the frames hollow so they read in disabled ink too.
function mark(is, draw) {
  function render(p,n) {
    const edge=v=>n===12?v:1+Math.round(v*22/12);
    const rect=(x,y,w,h,c='#')=>p.rect(edge(x),edge(y),edge(x+w)-edge(x),edge(y+h)-edge(y),c);
    const frame=(x,y,w,h)=>{
      rect(x,y,w,h);
      rect(x+1,y+1,w-2,h-2,'.');
    };
    const poly=points=>p.poly(points.map(([x,y])=>[edge(x),edge(y)]),'#');
    draw(rect,frame,poly,p,n);
    return p;
  }
  return {preferred:true,is,12:p=>render(p,12),24:p=>render(p,24)};
}

export const icons={
  vidAdjust:mark('three sliders set at different positions',(r,f,t,p,n)=>{
    const large=n===24;
    const size=large?6:3;
    (large?[5,14,9]:[2,7,4]).forEach((x,i)=>{
      const y=large?2+7*i:4*i;
      p.rect(large?1:0,y+(large?2:1),large?22:12,large?2:1,'#');
      p.rect(x,y,size,size,'#');
      if(large) p.rect(x+2,y+2,2,2,'.');
    });
  }),
  vidPlace:mark('an arrow dropping a scene into a gap in the sequence',(r,f,t)=>{
    r(5,0,2,4);
    t([[2,3],[10,3],[6,7]]);
    f(0,7,4,5); f(8,7,4,5);
    r(5,8,2,3);
  }),
  vidCapture:mark('a picture held in four viewfinder corners',(r,f,t,p,n)=>{
    for(const x of [0,8]) for(const y of [0,8]){
      r(x,y?10:0,4,2);
      r(x?10:0,y,2,4);
    }
    p.disc(n/2,n/2,n===12?2.5:5,'#');
  }),
  vidMangle:mark('a frame sliced into three sliding strips',r=>{
    r(1,0,10,2); r(1,2,2,1); r(9,2,2,1);
    r(0,4,2,4); r(5,4,4,4);
    r(3,9,2,1); r(10,9,2,1); r(3,10,9,2);
  }),
  vidInMix:mark('two pictures sharing part of the screen',(r,f)=>{
    f(0,1,8,7); f(4,4,8,7); r(4,4,4,4);
  }),
  vidSplice:mark('two halves of a picture meeting on a diagonal',(r,f,t)=>{
    t([[0,1],[10,1],[0,11]]);
    t([[2,11],[12,1],[12,11]]);
  }),
  vidIndependent:mark('one path branching to two separate frames',(r,f)=>{
    f(6,0,6,5); f(6,7,6,5);
    r(2,2,2,8); r(2,2,4,1); r(2,9,4,1); r(0,5,2,2);
  }),
  vidVariation:mark('a picture with a sparkle in its upper corner',(r,f,t)=>{
    f(0,3,10,9); r(5,2,6,5,'.');
    t([[1,11],[4,6],[8,11]]);
    r(8,0,1,6); r(6,2,6,1); r(7,1,3,3);
  }),
  vidFindClip:mark('a magnifier around a play arrow',(r,f,t,p,n)=>{
    const c=n===12?4.5:9.5;
    p.disc(c,c,n===12?4.5:8.5,'#').disc(c,c,n===12?3.5:6.5,'.');
    t([[3,2],[7,5],[3,7]]);
    t([[6,8],[8,6],[12,10],[10,12]]);
  })
};

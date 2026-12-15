// Instruments for the studio picker. Keep the silhouettes readable at 12 px.
function instrument(is,draw) {
  const render=(p,n)=>{
    const edge=x=>n===12?x:Math.round(1+x*22/12);
    const box=(x,y,w,h,c='#')=>p.rect(edge(x),edge(y),edge(x+w)-edge(x),edge(y+h)-edge(y),c);
    const disc=(x,y,r,c='#')=>p.disc(edge(x),edge(y),n===12?r:2*r,c);
    draw(box,disc,n);
    // A single ink pixel around the metal case. Inside, use flat panel colours.
    const rows=p.rows();
    return rows.map((line,y)=>[...line].map((c,x)=>{
      if(c!=='#' || [rows[y-1]?.[x],rows[y+1]?.[x],line[x-1],line[x+1]].some(a=>!a||a==='.')) return c;
      return 'G';
    }).join(''));
  };
  return {is,12:render,24:render};
}
export const icons={
  studioAcid:instrument('a silver bass synth with three knobs and a short keyboard',(r,d,n)=>{
    r(0,1,12,10); r(1,2,10,8,'S');
    for(const x of [2,5,8]) { r(x,3,2,2,'K'); if(n===24) r(x+.5,3,.5,1,'W'); }
    r(1,6,10,4,'K'); r(2,7,8,2,'W');
    for(const x of [3,5,8]) r(x,7,1,1,'K');
    r(1,5,2,1,'E');
  }),
  studioPulse:instrument('a drum machine with two rows of red and gold pads',(r,d,n)=>{
    r(0,1,12,10); r(1,2,10,8,'N');
    r(2,2,4,1,'E'); r(8,2,2,1,'W');
    for(const x of [2,5,8]) {r(x,4,2,2,'o');r(x,7,2,2,'y');}
  }),
  studioTape:instrument('a pair of open reels feeding a tape head',(r,d,n)=>{
    r(1,3,10,8); r(2,4,8,6,'S');
    for(const x of [3,9]) {d(x,4,n===24?2.5:3); d(x,4,2,'W');d(x,4,1);}
    r(4,8,4,2); r(5,8,2,1,'E');
  }),
  studioReel:instrument('a reel of brown tape, its strip cut by a red splice',(r,d,n)=>{
    d(5,4.5,3.5); d(5,4.5,2.5,'N'); d(5,4.5,1,'S');
    r(0,7,12,4); r(1,8,10,2,'N'); r(7,8,1,2,'R');
  }),
  studioOsc:instrument('a green waveform on an oscilloscope',(r,d,n)=>{
    r(0,1,12,10);r(1,2,10,6,'N');
    [5,4,3,4,5,6,6,5,4,4].forEach((y,x)=>r(x+1,y,1,1,'L'));
    r(2,9,4,1,'S');r(8,9,2,1,'J');
  }),
  studioGrains:instrument('a violet wave scattering into grains',r=>{
    for(const [x,y,w,h] of [[0,4,3,4],[2,2,3,8],[4,3,3,5],[6,1,3,3],[7,6,3,3],[9,3,3,3],[9,8,3,3]]) {
      r(x,y,w,h); r(x+1,y+1,w-2,h-2,'Q');
    }
  }),
  studioEast:instrument('a black modular cabinet with silver knobs and bright patch cables',(r,d,n)=>{
    r(1,1,10,10); r(2,2,8,8,'K');
    for(const x of [3,7]) { r(x,3,2,2,'S'); r(x,6,2,2,'S'); }
    r(5,4,2,2,'o'); r(5,7,2,2,'y');
  }),
  studioWest:instrument('a cream panel with coloured jacks and a folded wave',(r,d,n)=>{
    r(0,1,12,10); r(1,2,10,8,'W');
    [6,4,3,5,7,5,3,4,6,5].forEach((y,x)=>r(x+1,y,1,1,'Q'));
    r(2,8,2,2,'o'); r(5,8,2,2,'y'); r(8,8,2,2,'L');
  }),
  studioCabinet:instrument('a black cabinet of two rows of modules, a cable across them',(r,d,n)=>{
    r(1,1,10,10); r(2,2,8,3,'K'); r(2,6,8,4,'K');
    for(const x of [3,7]) { r(x,2,2,2,'S'); r(x,7,2,2,'S'); }
    r(5,3,2,5,'o');
  }),
  studioWest200:instrument('a cream cabinet of two rows of panels, a fold and coloured jacks',(r,d,n)=>{
    r(1,1,10,10); r(2,2,8,3,'W'); r(2,6,8,4,'W');
    [4,3,2,3,4,3,2,3].forEach((y,x)=>r(x+2,y,1,1,'Q'));
    r(3,7,2,2,'o'); r(7,7,2,2,'y');
  }),
  studioFux:instrument('two lines of notes on a staff, one against the other',(r,d,n)=>{
    r(0,1,12,10); r(1,2,10,8,'W');
    for(const y of [3,5,7,9]) r(1,y,10,1,'S');
    r(2,6,2,2); r(5,4,2,2); r(8,5,2,2);
    r(3,8,2,2,'E'); r(6,8,2,2,'E'); r(9,7,2,2,'E');
  }),
  studioMelody:instrument('a tune on a staff that climbs to one amber peak and comes home',(r,d,n)=>{
    r(0,1,12,10); r(1,2,10,8,'W');
    for(const y of [3,5,7,9]) r(1,y,10,1,'S');
    r(1,7,2,2); r(3,5,2,2); r(5,3,2,2,'E'); r(7,5,2,2); r(9,7,2,2);
  }),
  studioLoss:instrument('three fading copies with a folded corner',r=>{
    for(const [i,c] of [[4,'N'],[2,'S'],[0,'T']]) {
      r(i,i,8,8);r(i+1,i+1,6,6,c);
    }
    r(2,3,4,1);r(2,5,2,1);r(5,1,2,2,'W');r(5,2,1,1);
  })
};

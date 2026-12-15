// The DRUM AND BASS studio: a break's waveform cut into slices, a long sub note under it. Readable at 12 px.
function instrument(is,draw) {
  const render=(p,n)=>{
    const edge=x=>n===12?x:Math.round(1+x*22/12);
    const box=(x,y,w,h,c='#')=>p.rect(edge(x),edge(y),edge(x+w)-edge(x),edge(y+h)-edge(y),c);
    const disc=(x,y,r,c='#')=>p.disc(edge(x),edge(y),n===12?r:2*r,c);
    draw(box,disc,n);
    // A single ink pixel around the case. Inside, flat panel colours.
    const rows=p.rows();
    return rows.map((line,y)=>[...line].map((c,x)=>{
      if(c!=='#' || [rows[y-1]?.[x],rows[y+1]?.[x],line[x-1],line[x+1]].some(a=>!a||a==='.')) return c;
      return 'G';
    }).join(''));
  };
  return {is,12:render,24:render};
}
export const icons={
  studioDnb:instrument('the hits of a drum break in yellow and green, a long orange bass note under it',(r)=>{
    r(0,1,12,10); r(1,2,10,6,'N');
    r(1,3,2,4,'y'); r(4,5,2,2,'L'); r(7,3,2,4,'y'); r(9,4,1,3,'L');
    r(1,8,10,2,'o');
  }),
};

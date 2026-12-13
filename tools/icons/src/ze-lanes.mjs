// Match the filled bars in the lane. Each column is the top of the level.
function shape(is,small,large) {
  return {preferred:true,is,
    12:p=>{ small.forEach((y,x)=>p.rect(x,y,1,11-y,'#')); return p; },
    24:p=>{ large.slice(1,-1).forEach((y,x)=>p.rect(x+1,y,1,22-y,'#')); return p; }
  };
}
// Arrowheads are stepped by hand so the two directions stay distinct
// at twelve pixels, even when the button uses a single ink.
function route(is,paint) {
  const draw=k=>p=>{
    const edge=v=>Math.max(k-1,Math.min(11*k+1,v*k));
    const bar=(x,y,w,h)=>p.rect(edge(x),edge(y),edge(x+w)-edge(x),edge(y+h)-edge(y),'#');
    const arrow=(x,y,length,dir)=>{
      bar(dir>0?x:x-length+1,y,length,2);
      for (let i=1;i<=2;i++) bar(x+dir*(length-1-i),y-i,1,2+2*i);
    };
    paint(bar,arrow);
    return p;
  };
  return {preferred:true,is,12:draw(1),24:draw(2)};
}
export const icons = {
  laneLoop:route('a forward arrow with a return path to the first step',(bar,arrow)=>{
    arrow(1,3,9,1);
    bar(10,4,2,6); bar(1,9,10,2); bar(0,6,2,4);
  }),
  laneOnce:route('a forward arrow stopping at a vertical bar',(bar,arrow)=>{
    arrow(0,5,9,1); bar(5,2,1,8); bar(10,1,2,10);
  }),
  laneBounce:route('two arrows running in opposite directions on alternating passes',(bar,arrow)=>{
    arrow(1,2,11,1); arrow(10,8,11,-1);
  }),
  laneStep:shape('three levels held until the next step',
    [9,9,9,9,5,5,5,5,1,1,1,1],
    [19,19,19,19,19,19,19,19,10,10,10,10,10,10,10,10,2,2,2,2,2,2,2,2]),
  laneGlide:shape('a straight slide between two levels',
    [9,9,9,8,7,6,5,4,3,2,2,2],
    [19,19,19,19,19,18,17,16,15,14,13,12,11,10,9,8,7,6,5,4,3,2,2,2]),
  laneCurve:shape('a rounded crest joining the steps',
    [9,9,8,6,3,1,1,2,5,8,9,9],
    [19,19,19,18,17,15,12,8,5,3,2,2,2,3,5,8,12,15,17,18,19,19,19,19]),
  laneRise:shape('two ramps climbing to their step levels',
    [9,8,6,4,2,1,9,8,6,4,2,1],
    [19,18,16,14,13,11,9,8,6,4,2,2,19,18,16,14,13,11,9,8,6,4,2,2]),
  laneFall:shape('two quick attacks that fade between steps',
    [1,5,7,8,9,9,1,5,7,8,9,9],
    [2,2,7,11,14,16,17,18,18,19,19,19,2,2,7,11,14,16,17,18,18,19,19,19])
};

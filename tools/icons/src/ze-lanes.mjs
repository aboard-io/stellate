// Match the filled bars in the lane. Each column is the top of the level.
function shape(is,small,large) {
  return {preferred:true,is,
    12:p=>{ small.forEach((y,x)=>p.rect(x,y,1,11-y,'#')); return p; },
    24:p=>{ large.slice(1,-1).forEach((y,x)=>p.rect(x+1,y,1,22-y,'#')); return p; }
  };
}
export const icons = {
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

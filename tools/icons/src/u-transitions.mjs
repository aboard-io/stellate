// Read each pad from left to right. Columns are the rhythm of the move.
const meter = (is, heights, colour) => {
  function draw(P, n) {
    if (n === 12) {
      heights.forEach((h,i) => {
        const height = Math.max(2,Math.round(10*h/14));
        // The two inner columns share an edge. Shade one like a metal fader.
        P.rect([1,4,6,9][i],11-height,2,height,i===2 && h ? 'm' : colour);
      });
      return P.outline();
    }
    if (n === 24) {
      heights.forEach((h,i) => {
        const height = Math.max(2,Math.round(18*h/14));
        P.rect(2+i*5,21-height,4,height,colour);
      });
      return P.outline();
    }
    const s = n/16;
    heights.forEach((h,i) => {
      const x = (2+i*3)*s, y = (14-Math.min(12,h))*s;
      P.rect(x,y,3*s-1,Math.min(12,h)*s,colour);
    });
    return P.outline();
  }
  return {is,preferred:true,12:draw,16:draw,24:draw,32:draw};
};
export const icons = {
  'rx:BRAKE': meter('a falling staircase ending in silence',[14,11,7,2],'r'),
  'rx:BOUNCE': meter('two short beats alternating with two tall beats',[6,14,6,14],'g'),
  'rx:BACKSPIN': meter('a short scratch followed by a long rewind',[5,14,14,14],'b'),
  'rx:VAPOUR': meter('four echoes fading into the distance',[14,10,7,4],'m'),
  'rx:TRIPWIRE': meter('a long gate with a clipped third pulse',[14,14,6,2],'y'),
  'rx:RATCHET': meter('four rising steps for an accelerating roll',[4,7,10,14],'r'),
  'rx:TAKEOFF': meter('a rising ramp with a last short echo',[6,10,14,5],'g'),
  'rx:BREATH': meter('two beats, a space and a pickup',[14,14,0,8],'b'),
};

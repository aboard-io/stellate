// The mounts and their drive. Glass is registered in the same local frame as the metal holding it.
// The two numbers before the live optical settings are the train's actual position and speed (Glass.h).
(function (root) {
'use strict';
const tau = Math.PI * 2;
const dial = (t, i, id) => t.told[2] > i ? t.told[3 + i] : t.v(id);
// Between two live engine pictures, advance by at most one report. A freshly supplied
// position (including a seek or a film frame) always has age zero. Never integrate over frames.
const drive = t => {
  const steps = t.told[2] ? t.told[0]+t.told[1]*(t.age || 0) : t.rim.at;
  return t.rim.sign * steps * tau / t.rim.steps;
};
// Panes going by at more than 2.4 a second are seen as one, as an eye does it, before they could flash (three a
// second is the most that is safe). From half of that on their colours run together: 0 apart, 1 one colour.
const STEADY = 2.4;
const runs = (t, n) => {
  const speed = t.told[2] ? t.told[1] : t.rim.pace, u = Math.abs(speed || 0)*n/t.rim.steps/STEADY*2-1;
  const f = Math.max(0,Math.min(1,u));
  return f*f*(3-2*f);
};
// The same grip takes a tap (HIT), a drag (the main dial) and a double tap (look in).
const grip = (x, y, z, r, dial) => t => [{
  at: [x,y,z], part: 0, r: Math.max(22,r*t.px), dial, by: dial==='TILT' ? [0,18,0] : [r*2,0,0]
}];
const corners = (w, h, d) => [-1, 1].flatMap(i => [-1, 1].flatMap(j => [[i*w, 0, j*d], [i*w, h, j*d]]));
function mount(K, width, depth) {
  const { box, at, join, lathe } = K, pin = lathe([[.48,0],[.48,.13],[.38,.19],[.001,.19]], 20);
  return {
    base: join([box(width, 2.5, depth, .36), at(0,1.25,0)]),
    shoe: join([box(width-1, .5, depth-1, .14), at(0,2.72,0)],
      ...[-1,1].flatMap(i => [-1,1].map(j => [pin, at(i*(width/2-2),2.97,j*(depth/2-2))]))),
  };
}
function foot(P) { P.part('base','walnut'); P.part('shoe','brassTarnished'); }
function wheel(K, n) {
  return {
    gear: K.gear(n,n*3.6/tau,4.4,5.3,6),
    stem: K.tower(.8,16),
    socket: K.lathe([[4.6,.04],[4.6,.48],[4.35,.65],[3.75,.65],[3.75,1.18],[3.5,1.4],[2,1.4]],56),
    nut: K.lathe([[1.55,5.42],[1.55,5.9],[1.24,6.22],[.75,6.22]],8)
  };
}
function train(P,t) {
  const turn = drive(t) + t.rim.teeth;
  P.part('socket','walnut'); P.part('stem','springSteel');
  P.part('gear','brass',null,{turn}); P.part('nut','brassTarnished',null,{turn});
}
// Deflection of glass in its mount while it rings (cm).
/** @param {StandThingArg} t */
function shake(t) { return t.still ? 0 : .12 * t.loud * Math.sin(95 * t.secs); }
root.S88OpticsKit = { shake, dial, drive, runs, STEADY, grip, corners, mount, foot, wheel, train };
})(window);

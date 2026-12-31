// Alternate performance of the Courtyard score. Times are in seconds within
// each 30-second section. No recordings are used by the player.
'use strict';
const {steps}=require('./bayati-solo.cjs');

/** @typedef {{ s: number, n: number, l: number, v: number, w?: string, ph?: string, x?: { b: number[] } }} CourtyardNote */

// Change fingers quickly inside a bow. Let selected approaches take longer.
/** @param {CourtyardNote} n @param {boolean} [slow] @returns {CourtyardNote} */
function fingers(n,slow=false) {
  if(!n.x?.b) return n;
  const b=n.x.b, curve=[];
  for(let i=0;i<b.length;i+=2) {
    const t=b[i] ?? 0, v=b[i+1] ?? 0;
    const prevV=b[i-1] ?? 0, prevT=b[i-2] ?? 0;
    if(i && Math.abs(v-prevV)>=.45) {
      const width=Math.min(t-prevT,steps(slow ? .051 : .022));
      curve.push(t-width,prevV);
    }
    curve.push(t,v);
  }
  return {...n,x:{b:curve}};
}
/** @param {CourtyardNote[][]} rows @param {number} k */
function perform(rows,k) {
  /** @param {number} t @param {number} n @param {number} d @param {number} v */
  const pluck=(t,n,d,v)=>rows[1]?.push({s:steps(t),n,l:steps(d),v});
  /** @param {number} t @param {number[]} pitches @param {number[]} gaps @param {number[]} force @param {number} [tail] */
  function turn(t,pitches,gaps,force,tail=.36) {
    pitches.forEach((n,i)=>{
      const dt=gaps[i];
      pluck(t,n,dt ? dt*1.08 : tail,force[i] ?? 64);
      t+=dt||0;
    });
  }
  if(k===0) {
    // Give the first statement to the oud. Low strokes have their own decay.
    for(const r of rows) r.length=0;
    pluck(.12,50,1.39,110);
    pluck(.137,57,.86,69);
    pluck(.153,62,1.2,102);
    turn(1.46,[65,64,65,64,62],[.31,.099,.076,.62],[104,74,62,85,91],.7);
    turn(2.95,[62,64,62,60],[.097,.082,.109],[67,56,63,59],.26);
    turn(3.58,[48,50],[.23],[65,87],.68);
    pluck(5.04,50,1.48,89);
    turn(5.06,[62,64,65,67],[.3,.16,.71],[110,72,96,111],.85);
    turn(6.87,[67,69,67,65,67],[.094,.061,.1,.084],[78,60,74,49,65],.24);
    pluck(7.48,55,.97,79);
    turn(7.5,[69,67,65,67,65,64,62],[.21,.36,.13,1.28,.4,.67],[97,88,54,69,84,66,88],.68);
    turn(8.73,[62,65,67,65],[.18,.091,.095],[79,65,75,55],.27);
    pluck(10.63,50,.82,79);
    turn(10.91,[57,60,62],[.134,.105],[66,58,74],.54);
    // A distinct answer above the ringing bass.
    turn(19.85,[55,62,65,67,65,64,62],[.28,.16,.11,.19,.085,.17],[107,87,78,91,52,64,71],.5);
    pluck(27.41,50,1.53,85);
    turn(28.16,[57,60,62],[.125,.19],[43,48,62]);
  }
  const old=rows[0] ?? [];
  const from=k===0?11.96:k===1||k===4?5.06:k===3?11.96:0;
  const until=k===3?20.6:30;
  if(!k) old.push(...require('./bayati-solo.cjs').notes.filter(n=>n.s>=steps(from)));
  rows[0]=[];
  /** @param {number} t @param {number} n @param {number} d @param {number} v @param {number[]} [bend] */
  function bow(t,n,d,v,bend) {
    rows[0]?.push({s:steps(t),n,l:steps(d),v,...(bend?{x:{b:bend}}:{})});
  }
  for(const n of old) {
    const t=n.s*30/128;
    if(t<from-.005||t>=until)continue;
    if(Math.abs(t-18.13)<.005) {
      // Rapid left-hand turn on one stroke, then a less forceful reiteration.
      bow(18.13,69,.76,88,[0,0,.96,0,1.06,1,1.29,1,1.4,0,1.68,0,1.78,1,2,1,2.1,0]);
      bow(18.97,69,.26,65);
      continue;
    }
    // Short strokes, a burst of fingered notes and a held arrival.
    if(Math.abs(t-12.39)<.005) {
      bow(12.39,69,.47,101);
      bow(12.99,70,.109,66);
      bow(13.11,69,.25,80);
    } else if(Math.abs(t-16.84)<.005) {
      bow(16.84,72,.22,94);
      bow(17.12,74,.104,74);
      bow(17.25,72,.3,89);
    } else if(Math.abs(t-21.38)<.005) {
      bow(21.38,65,.26,97);
      bow(21.71,64,.089,62);
      bow(21.81,65,.48,76);
    } else if(Math.abs(t-24.63)<.005) {
      bow(24.63,65,.37,96);
      bow(25.09,67,.145,79);
      bow(25.27,65,.35,74);
    } else {
      const sustain=[6.23,15.47,25.9].some(a=>Math.abs(a-t)<.005);
      const q=fingers(n,sustain);
      q.l=Math.max(.25,n.l-steps(sustain ? .046 : n.l<2 ? .045 : .092));
      q.v=Math.min(123,Math.round(n.v*(sustain?1.08:t>19 ? .91 : 1)));
      if(q.x) q.x.b=q.x.b.filter((_,i,b)=> (b[i-i%2] ?? 0)<=q.l);
      rows[0]?.push(q);
    }
  }
  rows[7]=(rows[7] ?? []).map(n=>fingers(n,true));
  for(const t of [2,7,8]) for(const n of (rows[t] ?? [])) n.v=Math.round(n.v*(t===2 ? .74 : .82));
  if(k===1||k===3) {
    // Keep the soloist's answers free of strumming and regular drum fills.
    for(const t of [1,6,8]) rows[t]=(rows[t] ?? []).filter(n=>k===1?n.s>=48:n.s<51||n.s>=88);
  }
  if(k===4) {
    rows[4]=[]; rows[6]=[];
    pluck(10.78,50,.74,83);
    pluck(15.53,50,1.13,64);
  }
}
module.exports=perform;

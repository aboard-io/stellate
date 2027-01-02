// The shared board inside fx-face. Controls, gestures, taps, comparison and listening
// belong to the ordinary face. This file holds only layout, selection and the preset bank.
(function (W) {
'use strict';
/** @param {string} key @param {Record<string, string|number>} [args] */
const msg = (key, args) => W.S88L10n.t('labs-' + key, args);
/** @param {number} x */
const clamp = (x,lo=0,hi=100) => Math.max(lo, Math.min(hi, x));
/** @param {number} n */
const wave = n => n === 7 ? msg('follower') : n > 4 ? msg('envelope', { n: n - 4 }) : msg('wave', { n });
const multiplier=(/** @type {number[]} */ p)=>.0625*64**((p[0]??0)/100)/.75;
// Delay Lab's four tap choices. The earlier Reverse value (50) rounds up to
// Reverse, just as the DSP does. Nearest-mark lookup would tie it with Grain.
const tapMode=(/** @type {number} */ value)=>Math.round(value*3/100);
const grainStart=(/** @type {number} */ matrix)=>matrix+98;
const tapColourStart=(/** @type {number} */ matrix)=>grainStart(matrix)+3;
const grainFields=(/** @type {number} */ matrix)=>sequence(3).map(i=>grainStart(matrix)+i);
const sequence = (/** @type {number} */ n) => Array.from({ length: n }, (_, i) => i);
/** @param {number} n @param {number} code */
function order(n, code) {
  const a = sequence(n);
  for (let i = 0; i < n; ++i) {
    const j = i + code % (n - i);
    [a[i], a[j]] = [a[j], a[i]];
    code = Math.floor(code / (n - i));
  }
  return a;
}

// Group by the job of the sound, keeping the original choice numbers in songs.
function groups(kind, pick) {
  if (kind==='beat' || kind==='pitch' || kind==='modulation' || kind==='space' || kind==='eq' || kind==='delay') return [['',[pick[0]]],[msg('parts'),pick.slice(1)]];
  const jobs = kind === 'dynamics' ? { level:[1,2,3,4,5,6,7] } : kind === 'filter' ? {
    cuts: [1,2,3,4,5,22,23,24,25,38,39,40],
    peaks: [6,7,26,27,48,56],
    round: [8,9,10,11,12,41,42,43,44,45,46,47,52,55],
    rough: [13,14,15,16,28,29,30,31,32,49,50,51,53,54],
    talk: [17,18,19,57],
    teeth: [20,21],
    colour: [33,34,35,36,37],
  } : {
    bends: [1,2,3,4,5,6,7,8,9,12,13],
    crush: [10,11,14,28],
    circuits: [15,16,17,18,19,20,21],
    colour: [22,23,24],
    level: [25,26,27],
  };
  return [['', [pick[0]]], ...Object.entries(jobs).map(([name, ids]) => [msg(name), ids.map(i => pick[i])])];
}

// Local axes follow the part. Band, channel and blend have fixed addresses.
const gain = (/** @type {number} */ db) => 10**(db/20);
const knee = (/** @type {number} */ x) => x / Math.sqrt(1 + x * x), fold = (/** @type {number} */ x) => { const t = (x + 1) / 4, u = t - Math.floor(t); return u < 0.5 ? 4 * u - 1 : 3 - 4 * u; };
const WIDE = 4, N = 1024;
let broken = null;
function pane() {
  if (broken) return broken;
  const y = broken = new Float32Array(N + 1); let r = 0x9E3779B9, from = 0, to = 0, low = 0, high = 0, a = 0, b = 0;
  const die = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return (r >>> 8) / (1 << 24); };
  for (let i = 0; i <= N; ++i) {
    if (i >= b) {
      a = b; from = -WIDE + 2 * WIDE * a / N;
      b = a + 3 + Math.floor(die() * die() * 48); to = -WIDE + 2 * WIDE * b / N;
      low = high + (die() - 0.5) * 0.5; low = knee(from) * 0.6 + low * 0.4;
      high = knee(to) + (die() - 0.5) * 0.9;
    }
    y[i] = low + (high - low) * (-WIDE + 2 * WIDE * i / N - from) / (to - from);
  }
  return y;
}
const glass = x => { const y = pane(), p = clamp((x + WIDE) * N / (2 * WIDE), 0, N), i = Math.min(Math.floor(p), N - 1); return y[i] + (y[i + 1] - y[i]) * (p - i); };
/** a curve as an amount sets it: the gain into it, the bend, and how much noise follows it */
/** @param {number} kind @param {number} db @returns {{g:number, f:(x:number)=>number, noise:number}} */
function made(kind, db) {
  const far = db / 48, full = Math.min(1, db / 18), all = (/** @type {(x:number)=>number} */ f) => ({ g: gain(db), f, noise: 0 });
  switch (kind) {
    case 1: return all(Math.tanh);
    case 2: return all(x => { x += 0.25; const u = x > 0 ? x : x / 0.55; return x / Math.sqrt(1 + u * u); });
    case 3: return all(knee);
    case 4: return all(x => clamp(x, -1, 1));
    case 5: return all(fold);
    case 6: return all(x => knee(x) * (x > 0 ? 1 : 1 - full));
    case 7: return all(x => knee(x) * (x > 0 ? 1 : 1 - 2 * full));
    case 8: return all(x => { const C = 0.8090169943749475, u = clamp(x / (5 * C), -1, 1) * C, t = u * u; return u * (5 + t * (16 * t - 20)); });
    case 9: { const q = Math.pow(2, -9 + 8.5 * Math.min(1, far)); return { g: gain(db * 0.4), f: x => Math.floor(clamp(x, -1, 1) / q + 0.5) * q, noise: 0 }; }
    case 11: { const r = Math.min(1, db / 30); return { g: gain(db * 0.7), f: x => (1 - r) * knee(x) + r * glass(x), noise: 0 }; }
    case 12: { const r = Math.min(1, db / 30); return { g: gain(db * 0.7), f: x => { let y = knee(x), k = 3, h = 0.5; for (let i = 0; i < 4; ++i, k *= 3, h /= 2) y += r * h * fold(k * x); return y; }, noise: 0 }; }
  }
  const soft = (/** @type {number} */ x) => { x = clamp(x, -3, 3); return x * (27 + x * x) / (27 + 9 * x * x); };
  return kind === 10 ? { g: gain(db * 0.5), f: soft, noise: far * 1.2 } : all(soft);
}
const LEANS = 0.8;
/** where a lean stands: with Bits never on the edge between two steps @param {number} kind @param {number} db @param {number} lean -1 to 1 */
function leaning(kind, db, lean) { const b = lean * LEANS; if (kind !== 9) return b; const q = Math.pow(2, -9 + 8.5 * Math.min(1, db / 48)), n = Math.floor(b / q + 0.5) * q; return n + clamp(b - n, -q / 4, q / 4); }
/** out for in, its rest taken away @param {number} kind @param {number} db @param {number} lean -1 to 1 @param {number} x */
function driveCurve(kind, db, lean, x) { const c = made(kind, db), b = leaning(kind, db, lean); return c.f(x * c.g + b) - c.f(b); }

const motionAxes=[[],[2,3,5,4,8],[2,3,4],[2,3,4,8],[2,3,5,4],
  [2],[2],[2,3],[2,3],[2,3,4],[2],[2],[2,3,8]];
const motionStart=(/** @type {number} */ id)=>[[0,20,50,20,50,0,0,26,40,51,80,0,62][id],id===7?16:50];
const beatNames=[[],['source'],[null,null,null,null,'kind-33','drop'],
  ['depth','soft','open'],[],['position','size-label','density','kind-50','spread-label','return-label'],
  ['kind-50'],['amount-label'],['cut'],['kind-75','period','duration','fade-label',null,'duck'],
  ['kind-83'],['amount-label','time','return-label'],['amount-label','size-label','return-label']];
function field(ctx, k) {
  const { sheet } = ctx;
  let q=sheet.params[k];
  if(sheet.lab.kind==='loop') return q;
  if(sheet.lab.kind==='delay' && q.id.startsWith('POS'))
    return {...q,get high(){return 4*multiplier(ctx.x().p);}};
  if(/^SLICES$|^STEPS\d+$/.test(q.id)) return {...q,scale:'steps'};
  if(q.id==='SELECTED') return {...q,unit:'note'};
  if(sheet.lab.kind==='dynamics' && k===1 && Math.round(ctx.full()[9]*.07)===1)
    return {...q,label:msg('beat-range'),scale:'linear',low:0,high:80,unit:'dB'};
  if(sheet.lab.kind==='beat' && k>=9 && k<65) {
    const j=(k-9)%7, id=Math.round(ctx.full()[k-j]*.12);
    if(id===6 && j===1) return {...q,label:msg('beat-kind-50'),low:-24,high:24,unit:'st'};
    if(id===10 && j===1) return {...q,label:msg('beat-kind-83'),low:-100,high:100};
    const name=beatNames[id]?.[j-1];
    if(name) return {...q,label:msg('beat-'+name)};
  }
  if(sheet.lab.kind==='pitch' && k>=9 && k<81) {
    const j=(k-9)%9,id=Math.round(ctx.full()[k-j]*.09);
    if(j===4 && id===1) return {...q,marks:{0:q.marks[0],50:q.marks[50]}};
    if(j===4 && id===2) return {...q,marks:{
      0:q.marks[0],25:msg('pitch-diatonic'),50:q.marks[50],100:q.marks[100]}};
    if(id===3 && j===3 && ctx.full()[k-j+4]===75)
      return {...q,label:msg('pitch-detune'),low:0,high:30,unit:'cent'};
    if(id===3 && ctx.full()[k-j+4]===25) {
      if(j===5) return {...q,label:msg('time-label'),low:100,high:400,unit:'ms'};
      if(j===6) return {...q,label:msg('feedback-label'),low:0,high:90,unit:'%'};
    }
    if(j===4 && id>=6) return {...q,label:msg('pitch-carrier'),marks:{
      0:msg('pitch-chord'),50:msg('pitch-key'),100:msg('pitch-pair')}};
    if(j===4 && id===5) return {...q,label:msg('pitch-strings'),marks:{
      0:msg('pitch-chords'),50:msg('pitch-key-note'),100:msg('pitch-low')}};
    if(j===1 && id===5) return {...q,label:msg('pitch-key-note'),marks:
      Object.fromEntries(W.S88.NOTE_NAMES.map((name,i)=>[Math.round(i*100/11),name]))};
    if(j===2 && (id===7 || id===8)) return {...q,label:msg('pitch-colour'),low:0,high:100,unit:'%'};
  }
  if(sheet.lab.kind==='modulation') {
    const p=ctx.full();
    if(k>=9 && k<89) {
      const j=(k-9)%10, id=Math.round(p[k-j]*.12);
      if(j===2 || j===3) q={...q,def:motionStart(id)[j-2]};
      const slider=(label,low,high,unit,scale='linear')=>({...q,label:msg(label),low,high,unit,scale});
      if(j===2) {
        if(id===3) return {...q,high:5};
        if(id===4 || id===12) return slider('centre',40,10240,'Hz','exp');
        if([5,6,11].includes(id)) return slider('start-angle',0,360,'°');
        if(id===7) return slider('horn',0,8,'×');
        if(id===8) return slider('frequency',30,3000,'Hz','exp');
        if(id===9) return slider('shift-label',-500,500,'Hz');
        if(id===10) return slider('width-label',50,150,'%');
      }
      if(j===3) {
        if(id===3) return {...q,high:5};
        if(id===4 || id===12) return slider('sweep',0,id===4?4:3,'oct');
        if(id===7) return slider('drum',0,8,'×');
        if(id===8) return slider('leak',0,8,'%');
        if(id===9) return slider('spread',-50,50,'Hz');
      }
      if(j===5 && id===4) return {...q,label:msg('notches')};
      if(j===8 && id===3) return {...q,label:msg('through'),scale:'switch'};
      if(j===8 && id===12) return {...q,label:msg('direction'),marks:{0:msg('low'),100:msg('high')}};
    }
  }
  if(sheet.lab.kind==='space') {
    const p=ctx.full();
    if(k>=10 && k<49 && (k-10)%5===0) {
      const id=Math.round(p[k-1]*.09);
      if(id===4) return {...q,label:msg('pitch-label'),low:-12,high:12,unit:'st'};
      if(id===6) return {...q,label:msg('space-kind-67'),scale:'switch'};
      if(id===5 || id===9) return {...q,label:msg('thresh-label'),low:-60,high:-12,unit:'dB'};
    }
  }
  if (sheet.lab.kind==='eq' && k>=11 && k<sheet.lab.sources) {
    const start=9+10*Math.floor((k-9)/10), kind=Math.round(ctx.full()[start]*.13);
    if(kind>=12 && k>=start+2 && k<=start+4) {
      const id=(kind===12?['speed','blend','residual']:['base','blend','sense'])[k-start-2];
      const range=id==='speed'?[.002,.5,'']:id==='base'?[2,2000,'Hz']:null;
      return {...q,label:msg(id),scale:range?'exp':'linear',low:range?.[0]??0,high:range?.[1]??100,unit:range?.[2]??'%'};
    }
  }
  if (sheet.lab.kind === 'drive' && q.id === 'TUNE')
    return { ...q, returnTime: () => ctx.host.song().bpm };
  if (sheet.lab.kind !== 'drive' || !q.id.startsWith('AMOUNT')) return q;
  const part = Math.round(ctx.full()[k-2]*.28);
  if (part >= 22 && part <= 24)
    return { ...q, label: msg('cutoff'), low: 40, high: 19200, scale: 'exp', unit: 'Hz' };
  return q;
}

// Last 16 values of the insert status row, exported by the lab host.
function position(sheet,row,k) {
  if (sheet.lab.kind==='loop') return;
  if (!row || row.length!==sheet.params.length+19 || (sheet.lab.kind!=='beat' && row.at(-1)!==sheet.lab.count)) return;
  if (sheet.lab.kind==='delay' && k>=grainStart(sheet.lab.matrix) && k<tapColourStart(sheet.lab.matrix)) return row[k+3];
  if (sheet.lab.count>4) return k<sheet.lab.matrix && !sheet.lab.fields[k]?.[3] ? row[k+3] : undefined;
  if (k>=0 && k<4) return row.at(k-16);
  if (k>=11 && k<sheet.lab.sources && (k-11)%7<2)
    return row.at(-12+2*Math.floor((k-11)/7)+(k-11)%7);
}

// The symbols and the ear notes share keys. A choice keeps its original
// value, even if it is drawn beside others that do the same job.
const h = (...args) => W.S88Plain.h(...args);
const glyphs = {
  'send-always':'M8 8C6 5 5 5 4 5a3 3 0 0 0 0 6C7 11 9 5 12 5a3 3 0 0 1 0 6C11 11 10 11 8 8Z',
  'send-notes':'M1 13h3l4-10 4 10h3M1 7h2m10 0h2',
  'send-trigger':'M9 1 2.5 9H8l-1 6 6.5-8H8Z',
  'send-hold':'M4 3h2v10H4zM10 3h2v10h-2z',
  'send-pattern':'M2 2h4v4H2zM10 2h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z',
  'loop-browse':'M1 5h14v9H1zM3 2h10M4 10q2-5 4 0t4 0',
  'loop-digital':'M1 13h4V9h4V5h4V2h2',
  'loop-film':'M1 2h14v12H1zM1 5h14M1 11h14M4 2v3m4-3v3m4-3v3M4 11v3m4-3v3m4-3v3',
  'loop-disc':'M8 1a7 7 0 1 0 .01 0M8 6a2 2 0 1 0 .01 0M4 8q0-3 3-4m5 4q0 3-3 4',
  'loop-wear':'M1 8q2-10 4 0t4 0l1-4 1 7 1-9 1 11 2-5',
  'loop-return':'M5 5H4a3 3 0 0 0 0 6h5M7 9l2 2-2 2M8 5h6m-3-3v6',
  'loop-breathe':'M1 4h3c2 0 2 9 4 9s2-9 4-9h3M8 1v7M6 6l2 2 2-2',
  'loop-period':'M1 6q2-8 4 0t4 0 4 0l2 3M2 13h11m-11-2v4m11-4v4',
  'loop-empty':'M8 2a6 6 0 1 0 .01 0',
  'loop-wait':'M8 1a7 7 0 1 0 .01 0M8 4v4l3 2',
  'loop-recording':'M8 1a7 7 0 1 0 .01 0M5.5 5.5h5v5h-5z',
  'loop-playing':'M3 2l9 6-9 6zM13 2v4m-2-2h4',
  'loop-dubbing':'M6 2a5 5 0 0 0 0 10M10 4a5 5 0 1 0 .01 0M8 9h4m-2-2v4',
  'loop-stopped':'M5 3l9 5-9 5zM2 3v10',
  'loop-stop-one':'M3 3h10v10H3z',
  'loop-stop':'M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z',
  'loop-together':'M5 2a3 3 0 1 0 .01 0M11 2a3 3 0 1 0 .01 0M5 8a3 3 0 1 0 .01 0M11 8a3 3 0 1 0 .01 0',
  'loop-undo':'M6 2L2 6l4 4M2 6h8a4 4 0 0 1 0 8H7',
  'loop-reset':'M2 2v5h5M2 7a6 6 0 1 1 1 5M8 6v4',
  'loop-clear':'M1 4h14M6 2h4M3 4l1 10h8l1-10M6 7v4m4-4v4',
  'loop-confirm':'M2 8l4 5L14 3',
  clock:'M1 8q2-9 5 0t5 0h4m-3-3 3 3-3 3',
  leftgain:'M1 7h2l4-4v10l-4-4H1zM10 12V8m3 4V5',
  rightgain:'M15 7h-2L9 3v10l4-4h2zM6 12V8m-3 4V5',
  audio:'M2 6v4m3-8v12m3-10v8m3-6v4m3-5v6',
  pad:'M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z',
  gaterange:'M2 3h12M2 13h12M8 5v6l-2-2m2 2 2-2',
  diatonic:'M1 13h4V9h4V5h5M11 11l3-3',
  keys:'M2 3h12v10H2zM5 3v6m3-6v10m3-10v6',
  'strings-low':'M2 4h12M2 7h12M2 11q3-5 6 0t6 0',
  'this-track':'M2 4h12M2 8h12M2 12h12M6 6l4 2-4 2z',
  'other-track':'M2 3h12M2 13h12M8 5v6l-3-3m3 3 3-3',
  'beat-pos':'M2 8h2l1-4 2 8 2-10 2 10 2-4h1M4 2v12',
  'beat-size':'M1 4v8m14-8v8M3 8q2 7 5 0t5 0',
  'beat-time':'M2 3v10m5-8v6m5-5v4M2 14h10',
  'echo-time':'M2 7a5 5 0 1 0 10 0 5 5 0 0 0-10 0M7 4v3h3M13 10v4',
  'echo-return':'M3 6a5 5 0 1 1 0 6M2 3v4h4M7 10l3-3',
  drive:'M2 13Q8 12 8 8T14 3M2 8h3M11 8h3',
  tone:'M1 11l14-6M8 8l-3 5h6z',
  bite:'M1 9h3l2-7 3 12 2-7 2 2h2',
  touch:'M2 13Q4 2 7 3t7 10M3 8h10',
  cut:'M2 4h5l7 9M2 13l7-9h5M8 1v14',
  balance:'M1 6h14M8 6v7m-4 0h8M3 6l-2 4h4zM13 6l-2 4h4z',
  top:'M1 12h8l3-8h3M11 1v14',
  amount:'M3 13V3l10 5z',
  lean:'M3 13l9-11M2 8h12M8 13h5',
  weight:'M8 2v9m-3-3 3 3 3-3M2 14h12',
  blend:'M1 3h5l6 10h3M1 13h5l6-10h3',
  level:'M2 12h3V4h3v8h3V7h3',
  return:'M2 3h8a5 5 0 0 1 0 10H2l3-3M2 13l3 2',
  tune:'M4 2v5a4 4 0 0 0 8 0V2M8 11v4',
  cutoff:'M1 4h6q2-4 4 2l4 8',
  resonance:'M1 10h3c3 0 2-8 4-8s1 8 4 8h3',
  follow:'M1 12l3-9 4 8 3-5 4 6M1 15h14',
  offset:'M1 12h3l3-9 3 9h5M11 3h4m-2-2 2 2-2 2',
  edge:'M2 11h3l3-8 3 8h3M3 14h10',
  shape:'M1 12C5-9 10 23 15 3',
  threshold:'M1 6h14M3 13l4-10 2 8 3-3 2 5',
  ratio:'M2 14l6-6 6-2M8 8l6-6',
  attime:'M2 14V2m2 12Q5 3 14 3',
  reltime:'M2 3Q12 3 12 14m2 0V2',
  thresholdshift:'M2 5h12M2 11h12M8 2v12l-2-2m2 2 2-2',
  factor:'M1 13l6-6 8-4M7 7h8',
  timefactor:'M1 4h14M2 13l3-6 3 6 3-6 3 6',
  topdb:'M1 3h14M2 13l6-8h6',
  shift:'M2 12l10-10m-5 0h5v5M5 14l9-9',
  width:'M6 5 2 9l4 4M10 5l4 4-4 4M2 9h12',
  range:'M2 4h12M2 12h12M8 2v12l2-2M8 2 6 4',
  lowgain:'M1 12V5h4v7M7 12h8',
  midgain:'M1 12h5V4h4v8h5',
  highgain:'M1 12h10V5h4v7',
  split:'M1 6h4l4 6M7 12l4-6h4M5 2v12m6-12v12',
  freq:'M2 12C6 12 5 3 8 3s2 9 6 9M8 8v6',
  gain:'M1 8h14M3 6l5-4 5 4M3 10l5 4 5-4',
  q:'M1 13l5-8m9 8-5-8M4 13l4-11 4 11',
  thresh:'M1 7h14M1 13l5-10 3 9 3-8 3 9',
  swingrange:'M1 8Q8-4 15 8Q8 20 1 8M8 3v10',
  open:'M2 14Q3 2 14 2M7 13l6-6m-4 0h4v4',
  close:'M2 2Q3 14 14 14M7 3l6 6m-4 0h4V5',
  decay:'M2 14V2l12 12zM6 6v8',
  size:'M2 2h12v12H2zM5 11l6-6M7 5h4v4',
  pre:'M2 2v12m9-11v10m-6-5h4M7 6l2 2-2 2',
  bass:'M2 3q5 0 12 10M2 8v5h5',
  treble:'M2 3q1 8 12 10M9 3h5v5',
  tail:'M2 3l2 10 2-7 2 6 2-4 2 3 2-1',
  dose:'M8 2Q0 11 8 14Q16 11 8 2z',
  corner:'M1 13Q8 13 8 8T15 3M8 8v6',
  span:'M2 4v8m12-8v8M2 8h12M5 6 2 8l3 2',
  wet:'M2 4h5v8H2zM10 2h4v12h-4z',
  diffusion:'M1 8h3m2-5v10m3-9v8m3-7v6m3-5v4',
  drift:'M1 6q4-6 7 0t7 0M1 11q4-4 7 0t7 0',
  lowcut:'M1 13l6-10h8M2 8h2',
  speed:'M2 12a7 7 0 1 1 12 0M8 10l4-4M6 13h4',
  reach:'M2 8q3-10 6 0t6 0M1 2h14M1 14h14',
  spread:'M8 12 2 4m6 8 6-8M2 8V4h4m4 0h4v4',
  highcut:'M1 3h8l6 10M9 9h5',
  stereoWidth:'M1 4h14v8H1zM5 4v8m6-8v8',
  waitms:'M2 3v10m3-7v7m7-9v9m3-6v6',
  travel:'M1 8h14M4 5 1 8l3 3m8-6 3 3-3 3M8 3v10',
  returnpc:'M3 4h7a4 4 0 0 1 0 8H4m2-2-2 2 2 2M2 2v5',
  edgehz:'M1 12h6l4-9h4M9 2v12',
  blendpc:'M2 4h12M2 12h12M6 4l4 8',
  strength:'M2 4l6 4 6-4M2 12l6-4 6 4M2 8h12',
  retune:'M1 12Q5 2 8 5t7 0M1 5h14',
  formant:'M1 13l3-8 3 8 3-11 4 11',
  ease:'M1 12h3C8 12 8 4 12 4h3',
  loose:'M2 3v10M6 4v8M12 3v10M15 5v6',
  breath:'M1 4q4 4 8 0t5 2M1 8h10M1 12q5-3 9 0',
  interval:'M2 12h6V4h6M5 8h6',
  voice:'M5 6V4a3 3 0 0 1 6 0v4a3 3 0 0 1-6 0zM2 8q6 11 12 0M8 13v2',
  fine:'M2 7h12M8 3v10M4 5v4m8-4v4',
  ringtime:'M2 3v10m3-9v8m3-7v6m3-5v4m3-3v2',
  air:'M1 5h10q5 0 2-3M1 9h13M1 13h8',
  position:'M2 10Q8 0 14 10M3 13h10M8 8v5',
  selected:'M2 3h12v10H2zM6 3v10m4-10v10M7 10h2',
  cents:'M2 8h12M8 3v10M4 6v4M12 6v4',
  restore:'M2 2v5h5M2 7a6 6 0 1 1 2 6',
  grid:'M2 3v10m4-10v10m4-10v10m4-10v10M2 8h12',
  length:'M2 4v8M14 4v8M3 8h10m-3-3 3 3-3 3',
  chance:'M2 2h12v12H2zM5 5h.1M8 8h.1M11 11h.1',
  fade:'M2 13Q11 12 14 2M2 2v11h12',
  slices:'M1 3h14v10H1zM5 3v10m6-10v10',
  seed:'M3 4l5-2 5 2v8l-5 2-5-2zM5 6l6 4m-6 0 6-4',
  seam:'M1 8h4l1-4 2 9 2-9 1 4h4M8 1v3',
  now:'M1 4h8v8H1zM11 4l4 4-4 4z',
  series:'M1 6h5v4H1zM10 6h5v4h-5zM6 8h4',
  parallel:'M1 8h2V4h10v8H3V8m10 0h2',
  split2:'M1 13l6-10h8M1 3h6l8 10',
  split3:'M1 4h3l4 9 4-9h3M1 13l7-10 7 10',
  split4:'M1 12l3-8 3 8 3-8 4 8M1 7h14',
  bassband:'M1 13h14M2 10V3h3v7z',
  midband:'M1 13h14M6 10V3h3v7z',
  highband:'M1 13h14M10 10V3h3v7z',
  topband:'M1 13h14M12 10V3h3v7z',
  normal:'M1 8l4-5 6 10 4-5',
  inverted:'M1 8l4 5 6-10 4 5',
  local:'M2 8h12M4 5v6m4-8v10m4-8v6',
  soft:'M1 13C14 13 2 3 15 3',
  valve:'M1 11Q6 13 8 7t7-4',
  diode:'M1 12h3l6-9h5M5 4l6 8',
  hard:'M1 13h5l4-10h5',
  fold:'M1 8l4 5 6-10 4 5M2 2v3M14 11v3',
  half:'M1 10h6q4-14 8 0',
  full:'M1 12q3-18 7 0 3-18 7 0',
  poly:'M1 11Q3 0 6 9t5-2 4 0',
  steps:'M1 13h4V9h5V5h5',
  noise:'M1 8l2-4 2 9 2-11 2 9 2-6 2 7 2-4',
  glass:'M1 13l4-4 2 2 3-8 2 3 3-3',
  fractal:'M1 12l2-4 2 3 3-7 2 4 2-6 3 2',
  crusher:'M1 12h4V4h6v8h4M1 8h14',
  starve:'M1 8h4l3-5v10l3-5h4',
  twin:'M1 10Q4 1 8 8t7-2M1 13Q4 4 8 11t7-2',
  amp:'M2 3h12v10H2zM2 6h12M5 9h6',
  oxide:'M2 3h12v10H2zM5 6h6M4 13l2-4h4l2 4',
  growl:'M1 11l3-6 3 7 2-9 2 8 4-5',
  circuit:'M2 8h4V4h5v8H6V8m5 0h3',
  low:'M1 4h7l7 9',
  high:'M1 13l7-9h7',
  speaker:'M3 2h10v12H3zM8 6a3 3 0 1 0 .1 0M8 4h.1',
  punch:'M1 12l3-10 3 7 3-3 5 6',
  glue:'M1 6h6v4H1zM9 6h6v4H9zM5 3h6M5 13h6',
  under:'M1 5q3-6 7 0t7 0M1 12q7-7 14 0',
  wear:'M1 5l3-2 2 3 3-4 6 4M1 12l4-3 3 4 4-4 3 2',
  gate:'M1 13h5V3h5v10h4',
  compress:'M1 13l6-6 8-2M1 3h14',
  deess:'M1 5h8l2 7 2-7h2',
  pump:'M1 4v9l6-9v9l7-9',
  swell:'M1 13Q11 13 14 3M1 9Q8 9 10 3',
  bell:'M1 12C6 12 4 3 8 3s2 9 7 9',
  lowshelf:'M1 4h5l4 8h5',
  highshelf:'M1 12h5l4-8h5',
  notch:'M1 3h4l3 10 3-10h4',
  tilt:'M1 13 15 3M8 5v6',
  predict:'M1 12l4-8 4 6 4-7m-4 0h4v4',
  smooth:'M1 10q3-6 7 0t7 0M1 6q7-7 14 0',
  early:'M1 2v12m4-10v8m4-6v4m4-3v2',
  freeze:'M8 1v14M2 4l12 8M2 12l12-8M6 3l2 2 2-2M6 13l2-2 2 2',
  blur:'M2 5h8m-5 3h9M2 11h8',
  room:'M2 3l12-1v12L2 13zM2 3l5 4v4l-5 2M7 7l7-5',
  plate:'M3 2h10v12H3zM6 5v6m4-6v6',
  hall:'M2 14V8a6 6 0 0 1 12 0v6M5 14V8a3 3 0 0 1 6 0v6',
  gated:'M2 3l9 5v5h4',
  shimmer:'M1 12l4-7 4 7M12 1v8M9 5h6',
  spring:'M1 8q2-10 4 0t4 0 4 0l2 2',
  shoebox:'M2 5l8-3 4 3v7l-8 2-4-3zM2 5l4 3v6m0-6 8-3',
  hall16:'M1 13V7a7 6 0 0 1 14 0v6M4 8v5m3-5v5m3-5v5',
  tank:'M2 4h12v9H2zM2 7q3-3 6 0t6 0',
  impulse:'M1 8h2l1-7 2 14 2-10 2 6 2-4 2 1h1',
  four:'M2 2h4v4H2zM10 2h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z',
  hollow:'M2 8a6 6 0 1 0 .1-1M6 8h5',
  studio:'M2 4h12v9H2zM5 4v9m6-9v9',
  'concert-hall':'M2 14V7a6 6 0 0 1 12 0v7M2 14h12M6 14v-3h4v3',
  cathedral:'M8 1L4 7v7h8V7zM8 1v3m-2 10v-3a2 2 0 0 1 4 0v3',
  club:'M2 12h12M4 12V7a4 4 0 0 1 8 0v5M8 3V1',
  tile:'M2 2h12v12H2zM2 6h12M2 10h12M6 2v12M10 2v12',
  garage:'M2 13V4h12v9M5 4v9m3-9v9m3-9v9',
  stairwell:'M2 14h3v-3h3V8h3V5h3V2',
  darkplate:'M3 2h10v12H3zM5 5h6M5 8h6M5 11h6',
  tapechamber:'M2 4h12v8H2zM5.5 8a1.5 1.5 0 1 0 .01 0M10.5 8a1.5 1.5 0 1 0 .01 0',
  cistern:'M3 4c0-1.5 10-1.5 10 0v8c0 1.5-10 1.5-10 0zM3 4c0 1.5 10 1.5 10 0',
  subway:'M2 13V9a6 6 0 0 1 12 0v4M5 13v-3a3 3 0 0 1 6 0v3',
  forest:'M5 13V9M5 3L2 9h6zM11 13V9M11 4l-3 5h6z',
  silo:'M4 14V5a4 4 0 0 1 8 0v9M4 9h8M4 12h8',
  atrium:'M2 14L8 2l6 12zM8 2v12M4.5 9h7',
  canyon:'M2 3l4 10 2-3 2 3 4-10',
  pianoharp:'M2 13V4l12 3v6zM5 5v8m3-7v7m3-6v6',
  gong:'M4 12h8l-1.5-4a2.5 2.5 0 0 0-5 0zM8 4V2m-1 10a1 1 0 0 0 2 0',
  revbloom:'M13 3L3 8l10 5zM13 13V3',
  radio:'M2 5h12v9H2zM4 5l6-3M5 9.5a1.5 1.5 0 1 0 .01 0M10 8h2m-2 3h2',
  glassharp:'M5 2h6l-1 6a2 2 0 0 1-4 0zM8 10v4m-3 0h6',
  sheet:'M2 4l12-2v10L2 14z',
  coil:'M2 10Q2 2 8 3t5 9Q6 16 6 8t5 1',
  small:'M4 4h8v8H4z',
  large:'M1 1h14v14H1z',
  sample:'M1 9h2l2-7 3 12 2-10 2 7 2-2',
  chorus:'M1 5q3-6 7 0t7 0M1 9q3-6 7 0t7 0M1 12q3-6 7 0t7 0',
  double:'M2 2h8v8H2zM6 10v4h8V6h-4',
  flange:'M1 3l3 10 3-10 3 10 3-10h2',
  allpass:'M1 8q3-10 7 0t7 0M1 8q3 10 7 0t7 0',
  tremolo:'M1 3v10m3-8v6m3-4v2m3-4v6m3-8v10',
  rotor:'M8 8Q0 7 4 2q5-2 4 6 8 1 4 6-5 2-4-6z',
  ring:'M1 8q3-12 7 0t7 0M1 8h14',
  orbit:'M2 10C-2 4 13 1 14 6s-10 10-12 4M8 7v2',
  clean:'M1 8h14',
  tunevoice:'M1 10q2-10 5-4t5 0h4M1 13h14',
  harmony:'M1 12h4V8h5V4h5M1 8h4V4h5',
  string:'M1 8h14M1 8Q8-2 15 8Q8 18 1 8',
  vocoder:'M2 4v8m3-10v12m3-9v6m3-8v10m3-7v4',
  shufflevoice:'M2 5h4l4 7h4M2 12h4l4-7h4',
  morph:'M1 4h5l4 8h5M1 12Q8 12 8 8t7-4',
  whisper:'M1 8l2-3 2 7 2-10 2 10 2-8 2 6 2-2',
  song:'M2 3h12M2 8h12M2 13h12M5 6v4m6-9v4',
  chord:'M3 11h3V4M7 8h3V2m1 11h3V6',
  chromatic:'M1 3h14v10H1zM5 3v5m6-5v5M8 8v5',
  choose:'M2 3h12v10H2zM5 8l2 2 4-5',
  slice:'M2 4h12v8H2zM8 1v14',
  grain:'M1 4h3m3 0h2m3 0h2M3 8h4m3 0h5M1 12h6m3 0h2',
  scatter:'M1 6h2m3 5h2m-4-8h2m2 4h2m1 6h2m0-9h2',
  crush:'M1 12h4V8h4V4h6M1 3h4',
  echo:'M2 3v10m4-8v6m4-5v4m4-3v2',
  twobars:'M1 4h14v8H1zM8 4v8M12 6v4',
  each:'M2 4v8m4-8v8m4-8v8m4-8v8M2 8h12',
  last:'M1 4h14v8H1zM12 4v8',
  lane:'M1 11h4V5h4v6h6',
  hand:'M3 9l3 4h6l2-5-5-2V3a1.5 1.5 0 0 0-3 0v6z',
  bandstop:'M1 13l5-10h4l5 10',
  slope:'M1 3l14 10',
  ladder:'M1 3h4v3h3v3h3v3h4',
  acid:'M1 8h4l3-6 3 11h4',
  poles:'M2 3v10m4-10v10m4-10v10m4-10v10M1 5l14 6',
  ota:'M2 3l10 5-10 5zM12 8h3',
  scream:'M1 8h4l2-6 2 12 2-10 4 8',
  clip:'M1 8l3-5h4l3 10h4',
  chip:'M4 4h8v8H4zM1 6h3m8 0h3M1 10h3m8 0h3M6 1v3m4-3v3',
  fold24:'M1 4h4l3 6 3-5 4 8',
  vowel:'M1 12Q5-6 8 12Q12-2 15 12',
  throat:'M3 2q5 6 0 12M13 2q-5 6 0 12M6 8h4',
  pluck:'M1 13l3-11 2 10 3-6 2 6 2-3 2 4',
  combup:'M1 13V6h4v7h4V6h4v7M9 3h6m-3-2v4',
  combdown:'M1 5v8h4V5h4v8h4V5M9 2h6',
  single:'M1 4q8 0 14 9',
  low12:'M1 12l8-8h6',
  low24:'M1 13l5-10h9',
  low48:'M1 14l3-11h11',
  high12:'M1 4h6l8 8',
  high24:'M1 3h9l5 10',
  high48:'M1 3h11l3 11',
  band24:'M2 13l3-10h6l3 10',
  multi:'M1 12l5-8h9M1 4h9l5 8M8 4v9',
  light:'M1 6h6q5 0 8 5',
  coupled:'M1 12Q3-3 8 8Q13-3 15 12',
  fm:'M1 8q5-10 7 0t4 0 3 0',
  crushed:'M1 4h6v4h4v4h4',
  resonate:'M1 9h3l2-6 2 10 2-10 2 6h3',
  steep:'M1 3h8v10h6',
  ripple:'M1 5l2-2 2 2 2-2 2 2 4 8h2',
  elliptic:'M1 4h6l2 9 2-4 2 4 2-4',
  round:'M1 3Q14 3 14 14',
  ic:'M2 4h12v8H2zM5 2v12m6-12v12',
  basement:'M1 4h4l3 8h7M1 8h3',
  tandem:'M1 4h4l4 9M7 4h4l4 9',
  field:'M2 3q11 5 0 10M13 3Q2 8 13 13',
  transistor:'M2 8h5m0-5v10M7 6l6-4M7 10l6 4',
  state:'M2 4h12L8 13zM8 4v9',
  pairlow:'M1 3h4l7 10M1 7h4l4 6',
  pairhi:'M1 13l7-10h7M5 13l4-6h6',
  logic:'M1 11V4h5v8h5V4h4',
  silver:'M1 7h6l2-4 6 10M1 10h6',
  wild:'M1 10l2-6 2 8 3-10 2 8 2-5 3 8',
  inverter:'M2 3v10l9-5zM11 8a2 2 0 1 0 .01-.1',
  ladderb:'M1 4h5v4h4v4h5M4 2v12',
  stateb:'M2 12h12L8 3zM8 3v9',
  bank:'M1 13l2-8 2 8 3-11 3 11 2-8 2 8',
  safe:'M1 7h14M2 13l4-10h4l4 10',
  even:'M1 5h14M1 11h14M5 3v4m6 2v4',
  ceiling:'M1 3h14M2 12l5-6h7',
  isolate:'M1 4h14M4 2v12m8-12v12M1 12h14',
  exception:'M1 10h14M5 4h6v9H5z',
  through:'M1 3l14 10M1 13 15 3M8 1v14',
  eqamount:'M2 8h12M8 2v12M5 5l3-3 3 3',
  eqwidth:'M1 13Q8-9 15 13M4 13Q8 1 12 13',
  bandmid:'M1 12h6l4-8h4M6 2v12M10 2v12',
  lowpass24:'M1 4h10l4 9',
  highpass24:'M1 13l4-9h10',
  disable:'M2 8h12M4 5l8 6',
  above:'M1 12h6l2-8h6M12 7v5',
  below:'M1 4h6l2 8h6M4 7v5',
  allband:'M1 5h14M1 8h14M1 11h14',
  carrier:'M2 4h12v8H2zM4 8q2-5 4 0t4 0',
  choir:'M3 4v8m3-6v5m4-5v5m3-7v8',
  pair:'M2 4v8m4-6v4m4-4v4m4-6v8',
  detune:'M1 11l14-7M1 5l14 7',
  sweep:'M1 8Q4-2 8 8t7 0M2 14h12',
  horn:'M2 6h5l7-4v12l-7-4H2z',
  drum:'M2 4Q8 1 14 4v8q-6 3-12 0zM2 4q6 3 12 0',
  leak:'M2 4h12M2 8h7M2 12h3',
  start:'M8 2v12M8 3l6 3-6 3M2 14h12',
  color:'M1 13l4-8 3 6 4-9 3 11',
  density:'M1 5h2m2 0h5m2 0h3M2 8h5m2 0h5M1 11h4m2 0h6',
  drop:'M1 4h14M8 6v8m-3-3 3 3 3-3',
  stepscount:'M2 3v10m4-10v10m4-10v10m4-10v10M1 13h14',

  input:'M2 8h9M7 4l4 4-4 4M12 2h2v12h-2', output:'M4 2H2v12h2M5 8h9m-4-4 4 4-4 4',
  mix:'M6 3a5 5 0 1 0 0 10 5 5 0 1 0 0-10M10 3a5 5 0 1 0 0 10 5 5 0 1 0 0-10',
  time:'M8 2a6 6 0 1 0 .01 0M8 5v3l3 2', feedback:'M2 8a6 6 0 1 1 2 4.5M1 4l1 4 4-1',
  damp:'M2 4h5q3 0 4 4l3 5M3 10h4M3 13h2', duck:'M1 5h3l2 7h4l2-7h3M8 1v7m-2-2 2 2 2-2',
  cross:'M2 3c7 0 5 10 12 10M2 13C9 13 7 3 14 3', slide:'M1 12h3c5 0 3-8 8-8h3M8 2l2 2-2 2',
  off:'M3 13 13 3', filter:'M1 4h5q3 0 4 4t5 4', tape:'M1 5.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M9 5.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M1.5 7l3 6h7l3-6',
  bucket:'M1 3h4v3h4v4h4v3h2M2 13h6', bounce:'M2 5h12m-3-3 3 3-3 3M14 11H2m3-3-3 3 3 3',
  shuffle:'M1 4h3c4 0 4 8 8 8h2m-2-2 2 2-2 2M1 12h3l2-2m4-5 2-1h2m-2-2 2 2-2 2',
  diffuser:'M1 8h4m1-2 6-4M7 8h8M6 10l6 4',
  mirror:'M8 2v12M2 4l4 4-4 4zM14 4l-4 4 4 4z', thin:'M2 3v10m6-10v10m6-10v10M4 8h2m4 0h2',
  fill:'M2 3v10m12-10v10M8 5v6M5 8h6', straight:'M2 4v8m4-8v8m4-8v8m4-8v8',
  dotted:'M2 3v8m6-8v8m6-8v8M5 13h.1m6 0h.1', triplet:'M2 10v4m6-4v4m6-4v4M2 6V3h12v3',
  swing:'M2 4v8m7-8v8m5-8v8M4 6l2 2-2 2',
  pan:'M1 11a7 7 0 0 1 14 0M8 11l3-4M7 12h2', pos:'M1 13h14M5 10V2l6 2.5L5 7', vol:'M2 13V9m4 4V6m4 7V3m4 10V8',
  pitch:'M5 12a2 2 0 1 1-2-2h2V4l8-2v8a2 2 0 1 1-2-2h2',
  repeat:'M2 7V6q0-2 2-2h10m-3-3 3 3-3 3M14 9v1q0 2-2 2H2m3-3-3 3 3 3',
  left:'M6 3a5 5 0 0 0 0 10ZM10 5v6', right:'M10 3a5 5 0 0 1 0 10ZM6 5v6',
  stereo:'M6 3a5 5 0 0 0 0 10ZM10 3a5 5 0 0 1 0 10Z',
  mid:'M1 8h5L4 6m2 2-2 2M15 8h-5l2-2m-2 2 2 2M8 2v12', side:'M6 8H1l2-2M1 8l2 2M10 8h5l-2-2m2 2-2 2M8 5v6',
  forward:'M4 3l9 5-9 5z', reverse:'M12 3 3 8l9 5z',
  rate:'M1 8q2-10 4 0t4 0 3 0 3 0', phase:'M8 2a6 6 0 1 0 .01 0M8 2v6h6M8 8l4-4',
  rise:'M1 13C3 3 8 3 14 3M2 2h4M2 2v4',fall:'M2 3c1 9 6 10 12 10M10 3h4v4',
  attack:'M2 13V3l12 10M6 7h8',release:'M2 3h12L2 13z',depth:'M2 8h12M8 1v14M5 4l3-3 3 3M5 12l3 3 3-3',
  division:'M3 13 13 3M4 4h1M11 12h1', 'follow-clock':'M3 13 6 3h4l3 10zM8 10l5-7',multiply:'M2 4l6 7m0-7-6 7M11 12l3-8',
  restart:'M4 3v10M7 8l6-5v10z', compare:'M2 3h5v10H2zM10 3h4v10h-4', listen:'M2 10V8a6 6 0 0 1 12 0v2M2 8h3v6H2zM14 8h-3v6h3z',
  save:'M2 2h9l3 3v9H2zM5 2v4h5V2M5 14V9h6v5', export:'M2 10v4h12v-4M8 10V2M4 6l4-4 4 4', import:'M2 10v4h12v-4M8 2v8M4 6l4 4 4-4',
  rename:'M2 14l1-4 9-9 3 3-9 9zM10 3l3 3', keep:'M2 9l4 4L14 3',cancel:'M3 3l10 10M13 3 3 13',
  remove:'M2 4h12M6 2h4M4 6l1 8h6l1-8', power:'M8 1v7M4 4a6 6 0 1 0 8 0',
  key:'M7 6a3 3 0 1 0-6 0 3 3 0 1 0 6 0M6 8l6 6m-3-3 2-2m1 5 2-2'
};
const options = {
  'drive-kind':'off soft tape valve diode hard fold half full poly steps noise glass fractal crusher starve twin amp oxide air growl circuit low high speaker punch glue under wear',
  'filter-kind':'off low high bandstop notch slope double morph ladder acid diode poles ota scream clip chip fold24 vowel throat pluck combup combdown single lowpass24 highpass24 band24 twin multi light ring coupled fm crushed bell tilt allpass flange resonate steep ripple elliptic clean round ic basement tandem field transistor state pairlow pairhi logic silver wild inverter ladderb stateb bank',
  'dynamics-kind':'off gate compress punch deess duck pump swell',
  'eq-kind':'off bell lowshelf highshelf low12 low24 low48 high12 high24 high48 notch tilt predict smooth',
  'space-kind':'off early diffuser low shift gate freeze blur duck compress',
  'modulation-kind':'off chorus double flange allpass tremolo pan rotor ring shift width orbit low',
  'pitch-kind':'off tunevoice harmony shift formant string vocoder shufflevoice morph whisper',
  'beat-kind':'off slice now gate reverse grain pitch crush low level pan echo room',
  space:'room plate hall gated shimmer reverse spring shoebox hall16 tank impulse four',
  ir:'hollow studio concert-hall cathedral club plate garage stairwell tile darkplate spring subway pianoharp tapechamber cistern small forest silo atrium canyon large gong revbloom radio glassharp sample',
  join:'series parallel split2 split3 split4', band:'bassband midband highband topband',
  plane:'stereo mid side',side:'stereo mid side left right',trigger:'local key',polarity:'normal inverted',
  style:'clean bucket', notes:'song chord chromatic choose', when:'twobars each last lane hand',

  channel:'stereo left right mid side', colour:'off filter tape bucket bounce shuffle diffuser',
  glide:'cross slide', 'delay-kind':'off grain reverse forward', wave:'sine triangle saw square'
};
const waves = [0,1,2,4];
// The chip in the editor and the four windows on a Room machine.
function oscillator(p,k,code,bpm) {
  const mode=code&7;
  const ratio=(1+(code>>6&15))/(1+(code>>10&15));
  const hz=mode===2?bpm/60:mode===1||mode===3?bpm/60*ratio:.02*1000**(p[k]/100);
  const shape=waves[Math.round(p[k+1]*.03)];
  return {shape,hz,rate:Math.log2(hz/.02)*127/12,phase:p[k+2]*3.6,mode,
    sample:x=>W.S88.lfoShapeAt(shape,x||.0001,{})};
}
function icon(key) {
  const shape = waves[options.wave.split(' ').indexOf(key)];
  if (shape != null) return W.S88LfoShape.tile({shape});
  const d = glyphs[key==='grainsize'?'beat-size':key] || glyphs[key.split('-').at(-1)];
  if (!d) return W.S88Plain.icon(key,18);
  return h('span',{class:'lab-sign','aria-hidden':'true',html:
    '<svg viewBox="-1 -1 18 18" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>'});
}
function help(e,label,key) {
  const line=msg('hear-'+key);
  e.setAttribute('aria-label',label);
  e.setAttribute('aria-description',line);
  e.title=line;
  if(!e.hasAttribute('data-lab-help')) {
    e.setAttribute('data-lab-help','');
    W.S88Hold.rests(e,()=>W.S88Hint.show(e));
  }
  return e;
}
function button(label,key,go,art=icon(key)) {
  return help(h('button',{class:'lab-btn',type:'button',onclick:go},art),label,key);
}
const row=(...kids)=>h('div',{class:'lab-row'},kids);
function fieldKey(ctx,q) {
  if(q.ear) return q.ear;
  const base=q.id.toLowerCase().replace(/\d+$/,'');
  const kind=ctx.sheet.lab.kind;
  if(kind==='drive' && base==='amount' && q.unit==='Hz') return 'cutoff';
  if(kind==='dynamics' && base==='ratio' && q.unit==='dB') return 'gaterange';
  if(base==='kind') return kind+'-kind';
  if(base==='mid') return 'bandmid';
  if(base==='stereo') return 'stereoWidth';
  if(kind==='eq') {
    const adaptive=['speed','base','blend','sense','residual'].find(id=>q.label===msg(id));
    if(adaptive) return {speed:'speed',base:'freq',blend:'blend',sense:'follow',residual:'amount'}[adaptive];
    return {amount:'eqamount',width:'eqwidth',swing:'swingrange'}[base]||base;
  }
  if(kind==='dynamics') return {offset:'thresholdshift',edge:'factor',shape:'timefactor'}[base]||base;
  if(kind==='pitch') {
    if(base==='voice' && q.unit==='%') return 'color';
    if(base==='fine' && !q.low) return 'detune';
    if(base==='ringtime' && q.unit==='ms') return 'echo-time';
    if(base==='air' && q.high===90) return 'echo-return';
    if(base==='interval' && q.marks) return 'note';
    return base==='speed'?'retune':base;
  }
  if(kind==='modulation') {
    if(base==='left'||base==='right') return base+'gain';
    const id=['centre','start-angle','horn','frequency','shift-label','width-label','sweep','drum','leak','spread','through','direction','notches'].find(id=>q.label===msg(id));
    if(id) return {centre:'freq',frequency:'freq','start-angle':'start','shift-label':'shift','width-label':'width'}[id]||id;
    if(base==='offset') return 'phase';
  }
  if(kind==='space' && base==='dose') return q.scale==='switch'?'freeze':q.unit==='st'?'pitch':q.unit==='dB'?'threshold':base;
  if(kind==='beat') {
    if(base==='steps') return 'stepscount';
    if(q.k>=9 && q.k<65) {
      const j=(q.k-9)%7,id=Math.round(ctx.full()[q.k-j]*.12);
      return [[],['seam'],[,,,, 'beat-reverse','drop'],['depth','fade','length'],[],
        ['beat-pos','beat-size','density','pitch','spread','return'],['pitch'],['amount'],['cutoff'],
        ['level','grid','length','fade',,'beat-duck'],['beat-pan'],['amount','beat-time','return'],['amount','size','return']][id]?.[j-1]||base;
    }
  }
  return base;
}
function choices(label,items,read,go,id,keys=true) {
  return W.S88Widgets.choiceGroup({
    label, id, nearest:true, keys,
    className:'lab-row', buttonClass:'lab-btn',
    read, choose:go,
    items:items.map(([v,s,key,art])=>({
      value:v, label:s, ariaLabel:label+' · '+s,
      content:art!==undefined?art:icon(key)
    })),
    decorate:(btn,item,i)=>{ help(btn,label+' · '+item.label,items[i]?.[2]||''); }
  });
}
// The recording a room is made from: a name between two arrows, like the
// presets. Its shelf shows every recording by its waveform, kind by kind.
const pictures=new Map();
async function waveform(group) {
  if(pictures.has(group.group)) return pictures.get(group.group);
  const data=await W.S88.sampleData(W.S88.samples[group.best]);
  const n=64, each=data.length/n, tops=sequence(n).map(i=>{
    let top=0;
    const to=Math.floor((i+1)*each), by=Math.max(1,Math.floor(each/200));
    for(let j=Math.floor(i*each);j<to;j+=by) top=Math.max(top,Math.abs(data[j]));
    return top;
  });
  const loud=Math.max(...tops,1e-6);
  const path=tops.map((v,i)=>{
    const high=Math.max(.6,v/loud*21);
    return `M${i*2+1} ${round(24-high)}V${round(24+high)}`;
  }).join('');
  pictures.set(group.group,path);
  return path;
}
function recordings(ctx,id,nice,open) {
  const {h}=W.S88Plain, D=W.S88D;
  const groups=()=>D.sampleCats().flatMap(cat=>D.sampleGroups().filter(g=>g.cat===cat));
  const at=()=>groups().findIndex(g=>g.group===ctx.x().ir);
  const choose=name=>ctx.recall(ctx.full(),{recall:0,ir:name});
  const step=d=>{
    const list=groups(), i=at(), n=list.length;
    choose(list[i<0?(d<0?n-1:0):(i+d+n)%n].group);
  };
  const title=h('span');
  const browse=button(msg('space-ir-100'),'sample',open,title);
  browse.dataset.k=id+'.recording';
  const nav=h('div',{class:'lab-presets lab-recording'},
    button(msg('prev-recording'),'prev-recording',()=>step(-1),W.S88Plain.icon('back1',16)),browse,
    button(msg('next-recording'),'next-recording',()=>step(1),W.S88Plain.icon('fwd',16)));
  let box, cards=[];
  const show=()=>{
    const name=ctx.x().ir||'';
    title.textContent=name?nice(name):'—';
    browse.setAttribute('aria-label',msg('space-ir-100')+' · '+(name?nice(name):msg('none')));
    browse.setAttribute('aria-expanded',String(!!box?.isConnected));
    for(const {e,group} of cards) {
      e.classList.toggle('active',group===name);
      e.setAttribute('aria-pressed',String(group===name));
    }
  };
  const shelf=()=>{
    if(!box) {
      const seen=new IntersectionObserver(all=>{
        for(const {target,isIntersecting} of all) if(isIntersecting) {
          seen.unobserve(target);
          const g=cards.find(c=>c.e===target);
          waveform(g.from).then(d=>g.path.setAttribute('d',d)).catch(()=>{});
        }
      });
      const card=g=>{
        const art=h('span',{class:'fs lab-pick-art','aria-hidden':'true',
          html:'<svg viewBox="0 0 128 48" preserveAspectRatio="none"><path/></svg>'});
        const e=button(nice(g.group),'sample',()=>choose(g.group),[art,h('span',{class:'lab-pick-name'},nice(g.group))]);
        e.className='lab-pick-btn lab-pick-wave';
        cards.push({e,group:g.group,from:g,path:art.querySelector('path')});
        seen.observe(e);
        return e;
      };
      box=h('div',{class:'lab-shelf'},D.sampleCats().map(cat=>{
        const some=D.sampleGroups().filter(g=>g.cat===cat);
        return some.length && [h('h4',{class:'lab-kind'},nice(cat)),h('div',{class:'lab-pick'},some.map(card))];
      }).flat().filter(Boolean));
    }
    setTimeout(()=>{show();cards.find(c=>c.e.classList.contains('active'))?.e.scrollIntoView({block:'center'});});
    return box;
  };
  show();
  return {nav,browse,shelf,show};
}
function namedRow(box,labels,caption=false) {
  box.classList.add('lab-named');
  if(caption) box.classList.add('lab-captioned');
  [...box.children].forEach((e,i)=>e.append(h('span',{class:'lab-option-name'},labels[i])));
  return box;
}
// Keep the full bank available without making a wall of response curves.
// Use the original choice nodes so keyboard, help and automation IDs survive.
function modelBank(box,parts,id) {
  const buttons=[...box.children];
  // Keep the choiceGroup ancestor so its keyboard handler spans all sections.
  box.className='lab-model-groups';
  const summary=h('summary',{'data-k':id+'.models'},buttons.find(b=>b.getAttribute('aria-pressed')==='true')?.getAttribute('aria-label'));
  const picker=h('details',{class:'lab-color-picker lab-model-picker'},summary,box);
  for(const [label,items] of parts) {
    const group=row(buttons.splice(0,items.length));
    group.classList.add('lab-named');
    if(label) box.append(h('div',{class:'lab-subhead'},label));
    box.append(group);
  }
  picker.addEventListener('click',e=>{
    if(e.target.closest('button')) { picker.open=false; summary.focus(); }
  });
  picker.show=()=>{
    box.show();
    const active=box.querySelector('[aria-pressed=true]');
    if(active) summary.textContent=active.getAttribute('aria-label');
  };
  return picker;
}
function parameter(ctx,q,id,pick,read,choose) {
  const key=fieldKey(ctx,q);
  if(key==='loop-machine')
    return namedRow(choices(q.label,machines.map((m,i)=>[i,loopText(m),'loop-'+m]),read,choose,id),machines.map(m=>loopText(m)));
  if(key==='loop-reverse'||key==='loop-frozen') {
    const b=button(q.label,key,()=>choose(+!read()),icon(key==='loop-frozen'?'freeze':'reverse'));
    b.append(h('span',{class:'lab-option-name'},loopText(key.slice(5))));
    b.dataset.k=id;
    b.show=()=>b.setAttribute('aria-pressed',String(!!read()));
    return b;
  }
  if(pick) {
    let icons=options[key==='tapcolour'?'colour':key]?.split(' ');
    if(key==='join' && ctx.sheet.lab.kind==='dynamics') icons=['series','parallel','split3'];
    if(key==='band' && ctx.sheet.lab.kind==='modulation') icons=['allband','above','below'];
    if(key==='band' && ctx.sheet.lab.kind==='filter') icons=['bassband','topband'];
    if(key==='direction') icons=['low','high'];
    const kind=ctx.sheet.lab.kind;
    if(key==='style' && kind==='pitch') {
      const voice=Math.round(ctx.full()[q.k-4]*.09);
      const names=voice>=6?{0:'chord',50:'other-track',100:'this-track'}:
        voice===5?{0:'chord',50:'note',100:'strings-low'}:
        {0:'carrier',25:voice===2?'diatonic':'echo-return',50:'keys',75:'choir',100:'pair'};
      icons=pick.map(([v])=>names[v]);
    }
    if(['safe','even','ceiling','isolate','exception','through','freeze'].includes(key)) icons=['disable',key];
    const items=pick.map(([v,s],i)=>{
      if(key==='wait'||key==='lockstep') return [v,s,i?'sync':'hz',s];
      if(key==='copies'||key==='notches'||key==='note') return [v,s,key,s];
      const symbol=icons[i], context=kind+'-'+symbol;
      const ear=['drive-tape','dynamics-duck','space-duck','space-reverse','modulation-bucket',
        'beat-reverse','beat-pan','beat-gate','delay-off','delay-grain'].includes(context)?context:symbol;
      /** @type {Record<string, number>} */
      const EQ_SOLVER={off:0,bell:10,low12:1,low24:22,high12:2,high24:23,notch:4,tilt:11};
      const solver=key==='filter-kind' ? W.S88D?.FILTER_LAB_SOLVER?.[i] : key==='eq-kind' ? EQ_SOLVER[symbol] : undefined;
      const art=typeof solver==='number' && W.S88D?.filterIconSvg
        ? h('span',{class:'lab-sign fb-ico','aria-hidden':'true',html:W.S88D.filterIconSvg(solver,20,16)})
        : symbol==='disable'?h('span',{class:'lab-disabled'},icon(key)):icon(symbol);
      return [v,s,key==='tapcolour'?'tap-'+symbol:ear,art];
    });
    const parts=key.endsWith('-kind')?groups(kind,items):null;
    const list=parts?parts.flatMap(([,group])=>group):items;
    const box=choices(q.label,list,key==='delay-kind'?()=>tapMode(read())*100/3:read,choose,id);
    if(key==='band') [...box.children].forEach((b,i)=>{
      // Modlab begins with All, followed by Above and Below.
      if(kind!=='modulation'||i) tint(b,kind==='modulation'?2-i:i);
    });
    if(parts || ['channel','glide','tapcolour','colour','space','ir','join','band','plane','side','trigger','polarity',
      'style','notes','when','safe','even','ceiling','isolate','exception','through','freeze'].includes(key)) {
      const caption=!parts && !['channel','glide','tapcolour','colour'].includes(key);
      namedRow(box,list.map(item=>item[1]),caption);
      box.classList.add('lab-options-'+key);
      if(parts && list.length>16) return modelBank(box,parts,id);
    }
    if(['wait','lockstep','copies','notches'].includes(key)) box.classList.add('lab-captioned');
    if(key==='wait'||key==='lockstep') box.classList.add('lab-divisions');
    if(key.endsWith('-kind') || key==='ir') box.classList.add('lab-models');
    return box;
  }
  const {host,sheet}=ctx, k=q.k;
  const bar=W.S88Plain.range({id,label:q.label,icon:icon(key),min:q.min,max:q.max,def:q.def,
    value:read(),mid:q.low<0 && q.high===-q.low,step:q.ear?1:.01,fine:q.ear?1:.1,
    format:v=>{
      if(key==='loop-period') return String(Math.round(v));
      const text=W.S88FxFace.valueOf(q,v,host.nice).replace(/ beats?$/,' ♩');
      return host.single ? text.replace(/ °$/,'°') : text;
    },
    parse:t=>W.S88FxFace.typed(q,t.replace(/♩$/,'')),set:(v,m)=>ctx.put(k,v,m),done:host.paint});
  help(bar,q.label,key);
  if(host.single) bar.title=q.label+' · '+bar.title;
  let reach,dot;
  const way=bar.querySelector('.rg-way');
  bar.addEventListener('focusin',e=>{
    if(e.target!==bar) help(e.target,q.label,key);
  });
  bar.show=()=>{
    const v=read(),span=ctx.localReach?.(k,v);
    bar.sees(v);
    if (!span) { reach?.remove(); reach=null; return; }
    if (!reach) way.append(reach=h('s',{class:'ff-reach'}));
    reach.style.left=span[0]+'%';
    reach.style.width=(span[1]-span[0])+'%';
  };
  bar.onShape=true;
  bar.position=r=>{
    const v=position(sheet,r,k)??r?.[k==='mix'?2:k+3];
    if(!Number.isFinite(v) || Math.abs(v-read())<.02) {
      if(dot) dot.hidden=true;
      return;
    }
    if(!dot) way.append(dot=h('s',{class:'ff-position'}));
    dot.hidden=false;
    dot.style.transform='translateX('+clamp(100*(v-q.min)/(q.max-q.min))+'%)';
  };
  return bar;
}
function handleHelp(ctx,e,k) {
  const q=field(ctx,k);
  help(e,e.getAttribute('aria-label')||q.label,fieldKey(ctx,q));
  if(e.dataset.songY) {
    const y=field(ctx,k+1);
    const both=ctx.sheet.lab.kind!=='modulation'||motionAxes[Math.round(ctx.full()[k-2]*.12)].includes(3);
    if(both) {
      const text=e.getAttribute('aria-description')+' '+msg('hear-'+fieldKey(ctx,y));
      e.setAttribute('aria-description',text);
      e.title=text;
    }
  }
}

const loopText=(key,args)=>W.S88L10n.t('looplab-'+key,args);
const decks=sequence(4);
// Node can draw Lab pictures without mounting the rest of the controls.
if(!W.S88Plain && typeof require==='function') require('./plain.js');
const ink=(/** @type {number} */ i)=>W.S88Plain.part(i);
/** @param {HTMLElement} el @param {number} i */
const tint=(el,i)=>W.S88Plain.tint(el,i);
// The permutation only moves a tab. The addresses and letters stay put.
/** @param {{kind:string,count:number,stride:number,matrix:number}} lab @param {unknown} k */
function partAt({kind,count,stride,matrix},k) {
  if(typeof k!=='number') return -1;
  if(kind==='loop') return k>=48?k-48:Math.floor(k/12);
  if(kind==='delay') {
    const first=tapColourStart(matrix);
    if(k>=first && k<first+count) return k-first;
  }
  if(kind==='beat' && k>=185 && k<217) return k-185;
  if(kind==='beat' && k>=217 && k<224) return k-217;
  if(kind==='eq' && k>=5 && k<=7) return k-5;
  if(k>=9 && k<9+stride*count) return Math.floor((k-9)/stride);
  return -1;
}
const machines=['clean','digital','tape','room','film','disc'];
// Meter state -> what is heard, next press, requested mode.
const loopStates=[
  ['empty','take',1],['recording','close',2],['playing','dub',3],
  ['dubbing','close',2],['stopped','play',2],['wait','cancel',0]
];
// Looplab.h appends four readings per loop after the 52 settings.
// The request in p[0] can still say Record long after the take has closed.
function loopReadings(place) {
  const row=W.S88FxShapes.insertRow(place,71);
  const r=row?.length===71?row:null;
  return decks.map(i=>{
    const j=55+4*i, code=r?.[j]||0;
    return {state:code%10,undo:code>=10,head:(r?.[j+1]||0)/1000,pass:r?.[j+2]||0,peak:(r?.[j+3]||0)/100};
  });
}
// A loop sound never carries transport, record length, reset or undo. A recall
// always applies to the live decks, even if playback began with the shelf open.
const loopFields=decks.flatMap(i=>[2,3,4,5,6,7,9,10].map(j=>i*12+j)).concat([48,49,50,51]);
function loopItem(ctx,values) {
  return {
    p:Object.assign(ctx.full(),values),
    matches:p=>Object.keys(values).every(k=>p[k]===values[k]),
    go() {
      ctx.many(Object.assign(ctx.full(),values),'palette'+(++gesture));
      ctx.host.paint();ctx.refresh();
    }
  };
}
function loopPresets(ctx) {
  // Medium, wear, dip depth and period, then overdub feedback, level,
  // reverse and freeze. Each column is one setting for decks A through D.
  function sound(key,folder,medium,wear,depth,period,feedback,level,reverse=0,freeze=0) {
    const values={};
    for(const i of decks) {
      const k=i*12;
      for(const [n,setting] of [[2,medium],[3,wear],[4,feedback],[5,level],[6,reverse],[7,freeze],[9,depth],[10,period]]) {
        if(setting!=null) values[k+n]=Array.isArray(setting)?setting[i]:setting;
      }
    }
    const starter=folder==='basics';
    return {...loopItem(ctx,values),folder,
      label:starter?loopText(key):msg('loop-'+key),
      about:starter?msg('hear-loop-'+key+'-preset'):msg('loop-'+key+'-about')};
  }
  return [
    // The two starter palettes leave deck levels, feedback and direction alone.
    sound('palette','basics',[2,4,3,5],[60,35,50,40],[5,10,20,10],[16,6,12,8],null,null,null),
    sound('clean','basics',0,40,0,16,null,null,null),
    sound('archive','layers',[0,2,4,5],[0,16,25,38],[0,4,6,8],[16,32,24,16],95,[70,52,43,35]),
    sound('hall','layers',[2,2,3,3],[8,22,32,56],[3,6,12,15],[16,12,24,32],90,[72,58,42,34]),
    sound('patina','layers',2,[8,25,47,70],[2,4,7,12],[32,24,16,12],94,[67,55,47,38]),
    sound('contrast','layers',[1,5,1,4],[25,36,54,55],[4,10,7,13],[8,12,16,24],90,[62,49,48,45]),
    sound('cascade','motion',[2,3,4,5],[9,15,21,24],[12,20,28,38],[16,12,8,4],98,[62,55,50,45]),
    sound('cross','motion',[1,2,4,3],[5,12,20,25],[28,32,20,16],[3,4,3,4],96,[58,55,52,48]),
    sound('long','motion',[2,2,3,3],[20,32,12,28],[15,25,20,30],[64,48,24,16],97,[70,55,50,43]),
    sound('pulse','motion',[1,1,2,0],[16,27,22,0],[40,36,18,0],[2,4,12,16],94,[52,47,56,60]),
    sound('answer','dubs',[2,1,3,5],[14,25,9,7],[8,12,2,3],[8,6,12,16],[15,35,85,95],[65,55,52,43]),
    sound('erase','dubs',[1,2,4,3],[6,10,18,23],[4,8,11,4],[6,8,12,16],[0,30,60,90],[68,60,47,40]),
    sound('stack','dubs',[0,2,1,3],[0,6,12,25],[0,3,12,18],[16,32,8,6],[100,98,60,32],[47,45,55,58]),
    sound('fade','dubs',[2,5,3,4],[23,37,50,62],[8,12,16,20],[16,12,8,6],[65,50,35,20],[60,56,50,47]),
    sound('mirror','interplay',[2,2,4,4],[15,28,12,23],[12,12,18,18],[8,8,12,12],92,[64,54,45,41],[0,1,0,1]),
    sound('freeze','interplay',[1,2,4,5],[20,26,12,45],[0,16,0,20],[8,12,8,16],90,[55,55,45,45],0,[1,0,1,0]),
    sound('wheel','interplay',[1,3,2,5],[7,23,14,27],[15,19,16,23],[8,5,16,7],93,[55,48,58,44],[0,1,0,1]),
    sound('anchor','interplay',[0,2,5,4],[0,31,27,40],[0,13,19,33],[16,6,9,12],[100,80,70,15],[70,50,44,35],[0,1,1,0]),
  ];
}


/** @param {{t:number,slot:number}} place */
function loopPicture(place) {
  return place && W.S88.status?.mix?.loopPictures?.find(r=>r[0]===place.t && r[1]===place.slot);
}
function loopLimit(/** @type {number} */ bpm) {
  return clamp(Math.floor((bpm||120)*16/15),1,64);
}
function loopTime(/** @type {number} */ n,/** @type {number} */ bar) {
  if(n%4 || bar%4) return loopText('steps',{n});
  const bars=Math.floor(n/bar),beats=n%bar/4;
  return [bars && loopText('bars',{n:bars}),beats && loopText('beats',{n:beats})].filter(Boolean).join(' ');
}
function loopLength(ctx,/** @type {number} */ k) {
  const read=()=>Math.min(ctx.full()[k],max), label=loopText('length'),id=ctx.host.id+'.p.'+k;
  const meter=ctx.host.song().meter;
  const bar=meter?.num && meter.den && !meter.unmetered ? 16*meter.num/meter.den : 16;
  const max=loopLimit(ctx.host.song().bpm);
  const times=[...new Set([4,8,bar,2*bar,4*bar])].filter(n=>Number.isInteger(n)&&n<=max);
  const items=times.map(n=>[n,loopTime(n,bar),'loop-length',loopTime(n,bar)]);
  const common=choices(label,items,read,n=>{if(!box.locked) ctx.put(k,n,'length'+(++gesture));},id);
  const slider=help(W.S88Plain.range({id,label,min:1,max,step:1,arrow:4,fine:1,def:Math.min(16,max),
    value:read(),format:n=>loopTime(n,bar),
    parse:text=>{
      const s=W.S88Typed.plain(text);
      const steps=/^(\d+)(?:\s*steps?)?$/.exec(s);
      if(steps) return Number(steps[1]);
      const time=/^(?:(\d+)\s*bars?\s*)?(?:(\d+)\s*beats?)?$/.exec(s);
      return s && time ? Math.round(Number(time[1]||0)*bar+Number(time[2]||0)*4) : NaN;
    },set:(v,m)=>{
      if(!box.locked) ctx.put(k,v,m);
      else slider.sees(read());
    },done:ctx.host.paint}),label,'loop-length');
  if(ctx.host.single) slider.title=label+' · '+slider.title;
  const note=h('span',{class:'loop-note'});
  const box=h('div',{class:'loop-length'},slider,common,note);
  box.lock=locked=>{
    if(box.locked===locked) return;
    box.locked=locked;
    slider.inert=common.inert=locked;
    box.setAttribute('aria-disabled',String(locked));
    slider.setAttribute('aria-disabled',String(locked));
    note.textContent=locked?loopText('lock'):max<64?loopText('limit',{n:max}):'';
    note.hidden=!note.textContent;
    common.hidden=locked;
  };
  box.show=()=>{
    slider.sees(read());
    [...common.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(times[i]===read())));
  };
  return box;
}

/**
 * @param {HTMLElement} mixHead
 * @param {HTMLElement} mixSlider
 */
function loopControls(ctx,el,flow,block,column,control,mixHead,mixSlider) {
  const {host}=ctx;
  let timing='', selected=-1, fields=[], pending=0, length, last='';
  const start=()=>{
    W.S88.start();
    if(!W.S88App.playing()) W.S88C.exec('transport.play',{on:true});
  };
  const read=()=>loopReadings(host.at);
  const change=fn=>{
    const p=ctx.full();
    fn(p);
    ctx.many(p,'loops'+(++gesture));
    host.paint();ctx.refresh();
  };
  const put=(i,v)=>ctx.put(12*selected+i,v,'loop'+(++gesture));
  const action=(key,go)=>{
    const b=button(loopText(key),'loop-'+key,()=>{if(b.getAttribute('aria-disabled')!=='true') go();});
    b.append(h('span',{class:'lab-option-name'},loopText(key)));
    b.dataset.k='looplab-'+key;
    return b;
  };
  function arm(p,i) {
    const k=12*i;
    p[k+1]=Math.min(p[k+1],loopLimit(host.song().bpm));
    p[k]=1;
  }
  function take(i) {
    if(ctx.x().on===0) return;
    ctx.choose(i);
    const {state}=read()[i];
    if(state===2 && !W.S88App.playing()) return start();
    if(!state) change(p=>arm(p,i));
    else put(0,loopStates[state][2]);
    if(state!==5) start();
  }
  const tiles=decks.map(i=>{
    const letter='ABCD'[i];
    const choose=button(loopText('select',{letter}),'loop-select',()=>ctx.choose(i),letter);
    choose.dataset.k=host.id+'.part.'+i;
    const press=button(loopText('take'),'loop-take',()=>take(i),icon('loop-empty'));
    press.dataset.k=host.id+'.take.'+i;
    const tile=h('div',{class:'loop-deck','data-deck':i},choose,press);
    const bars=[12*i+5,48+i].map(k=>{
      const c=control(k);
      c.dataset.labSetting=k;
      c.setAttribute('aria-label',letter+' · '+ctx.sheet.params[k].label);
      if(host.single) c.title=letter+' · '+c.title;
      return c;
    });
    const pair=h('div',{class:'loop-pair','data-deck':i},bars);
    for(const t of [tile,choose,pair]) tint(t,i);
    return {tile,choose,press,letter,bars,pair};
  });
  const together=action('together',()=>{
    change(p=>read().forEach(({state},i)=>{if(!state) arm(p,i);}));
    start();
  });
  const stop=action('stop',()=>change(p=>read().forEach(({state},i)=>{
    if(state) p[12*i]=state===5?0:4;
  })));
  const one=action('stop-one',()=>put(0,4));
  const trigger=j=>change(p=>{
    const k=12*selected;
    p[k]=2;p[k+j]=+!p[k+j];
  });
  const undo=action('undo',()=>trigger(11)), restore=action('reset',()=>trigger(8));
  const clear=action('clear',()=>{
    if(pending>performance.now()) {pending=0;put(0,0);}
    else {
      pending=performance.now()+2600;
      update();
      W.setTimeout(()=>{if(el.isConnected) update();},2610);
    }
  });
  const output=block('output',row(together,stop));
  output.classList.add('lab-main-mix');
  output.prepend(mixHead,mixSlider);
  function update() {
    const loops=read(), running=W.S88App.playing(), off=ctx.x()?.on===0;
    const confirm=pending>performance.now();
    const key=[selected,off,running,confirm,...loops.flatMap(l=>[l.state,l.undo,!!l.pass])].join();
    if(last===key) return;
    last=key;
    for(const [i,{tile,press,letter}] of tiles.entries()) {
      const s=loops[i].state;
      const [state,act]=loopStates[s===2&&!running?4:s];
      tile.dataset.state=state;
      press.setAttribute('aria-disabled',String(off));
      help(press,[letter,loopText(state),loopText(act)].join(' · '),'loop-'+act);
      press.replaceChildren(icon('loop-'+state));
    }
    const l=loops[selected];
    one.setAttribute('aria-disabled',String(off||![1,2,3].includes(l.state)));
    undo.setAttribute('aria-disabled',String(off||!l.undo));
    restore.setAttribute('aria-disabled',String(off||!l.pass));
    clear.setAttribute('aria-disabled',String(off||!l.state));
    const name=confirm?'confirm':'clear';
    clear.classList.toggle('confirm',confirm);
    help(clear,loopText(name),'loop-'+name).replaceChildren(icon('loop-'+name),h('span',{class:'lab-option-name'},loopText(name)));
    together.setAttribute('aria-disabled',String(off||loops.every(l=>l.state)));
    stop.setAttribute('aria-disabled',String(off||loops.every(l=>!l.state||l.state===4)));
    length.lock(!!l.state);
  }
  let running=false;
  W.S88Frames.on(el,()=>{
    const on=W.S88App.playing();
    if(on || running) update();
    running=on;
    return on;
  });
  return ()=>{
    const song=host.song(), clock=[loopLimit(song.bpm),song.meter?.num,song.meter?.den].join();
    if(selected!==ctx.selected || timing!==clock) {
      selected=ctx.selected;pending=0;timing=clock;last='';
      tiles.forEach(({choose},i)=>choose.setAttribute('aria-pressed',String(i===selected)));
      if(!fields.length) el.picture.append(...tiles.flatMap(t=>[t.tile,t.pair]));
      fields=[mixSlider,...tiles.flatMap(t=>t.bars)];
      const add=j=>{
        const k=12*selected+j;
        const c=j===1?loopLength(ctx,k):control(k);
        c.dataset.labSetting=k;
        fields.push(c);
        return c;
      };
      length=add(1);
      const bank=block('bank',length,row(one,add(6),add(7),undo,restore,clear));
      const machine=block('reference',add(2),add(3),add(4),add(9),add(10));
      bank.dataset.section=loopText('select',{letter:tiles[selected].letter})+' · '+loopText('length');
      machine.dataset.section=loopText('machine');
      output.dataset.section=msg('output-label');
      for(const b of [bank,machine]) tint(b,selected);
      flow.replaceChildren(column(bank),column(output,machine));
    }
    update();
    return fields;
  };
}

/** @typedef {{kind:string, matrix:number, sources:number, fields:unknown[][]}} Lab */
// The board and its picture use the same addresses, including the second bank.
/** @param {Lab} lab */
function addresses(lab) {
  const {matrix,kind}=lab, loop=kind==='loop', taps=kind==='delay', beat=kind==='beat', vocal=kind==='pitch';
  // Destination codes 64..95 are depths, 99 is Mix. Keep stored field
  // numbers and song paths independent of the order on the screen.
  // Delay Lab places the shared grain settings after the matrix. Their
  // destination codes follow the last pre-matrix setting in the upper bank.
  const grains=taps?grainFields(matrix):[];
  const grainCode=matrix-64+.25;
  /** @param {number | "mix"} k */
  const codeOf = k => {
    if (loop) return -1;
    if (k === 'mix') return 99;
    if (!lab.fields[k] || lab.fields[k][3]) return -1;
    if (k < matrix) return k<64?k:k-64+.25;
    if (k < matrix+96) return 64+Math.floor((k-matrix)/3);
    if (grains.includes(k)) return grainCode+grains.indexOf(k);
    return taps || vocal || beat?-1:matrix+k-(matrix+97);
  };
  /** @param {number} to */
  const targetOf=to=>{
    if(to===99) return 'mix';
    if(to%1) return grains[to-grainCode]??Math.floor(to)+64;
    if(to>=64) return matrix+(to-64)*3+2;
    return to>=matrix?to+97:to;
  };
  const rows = loop?[]:sequence(32).map(i => matrix + 3*i);
  return {codeOf,targetOf,rows,grains};
}
/** @param {Lab} lab @param {()=>number[]} clocks @param {()=>number} bpm @param {number} [track] */
function waveBank({sources},clocks,bpm,track) {
  /** @param {number} n */
  const base=n=>sources+(n<=4?3*(n-1):12+2*(n-5));

  /** @param {number} n @param {number[]} p */
  function source(n,p) {
    const k=base(n), code=clocks()[n-1]||0;
    if(n>4) {
      const a=(n===7?1000:2000)**((p[k]??0)/100), b=5*1000**((p[k+1]??0)/100);
      const length=3*(a+b), peak=a/(a+b);
      const sample=(/** @type {number} */ x)=>{
        const level=x<peak?1-Math.exp(-x*length/a):(1-Math.exp(-3))*Math.exp(-(x-peak)*length/b);
        if(n!==7) return level;
        const t=clamp((level*.251189-.015849)/(.251189-.015849),0,1);
        return t*t*(3-2*t);
      };
      return {hz:1000/length,peak,sample,mode:0,shape:0,phase:0,rate:0,uni:1};
    }
    return oscillator(p,k,code,bpm());
  }
  const turns=new Map();
  /** One clock for the chip, source editor and all destinations.
   * @param {number} n @param {number} now @param {ReturnType<typeof source>} l */
  function read(n,now,l) {
    const q=turns.get(n) || {at:now,turn:0};
    const dt=Math.max(0,now-q.at)*.001;
    q.at=Math.max(now,q.at);
    const word=clocks()[n-1]||0, ref=word>>3&7;
    const linked=l.mode>=2 && ref && track!=null && W.S88ModLive?.clock?.(track,ref-1);
    const hz=linked || bpm()/60;
    if(l.mode===4) q.turn=((q.turn+dt*hz)%1);
    else q.turn=(q.turn+dt*l.hz*(linked?hz*60/bpm():1))%1;
    turns.set(n,q);
    const phase=((l.mode===4?q.turn*l.hz/hz:q.turn)+l.phase/360)%1;
    return {phase,value:l.sample(phase)};
  }
  return {base,source,read};
}

// Compile the 32 rows when their settings change. Depths can have routes
// of their own. Count their inputs first, as Movement::route does.
/** @param {Lab} lab @param {number[]} p */
function matrixPlan(lab,p) {
  const {rows,targetOf,codeOf}=addresses(lab);
  const pending=new Map(), ready=[], plan=[];
  for(const r of rows) {
    const code=p[r]??0, src=code%8, via=code>>3, to=targetOf(p[r+1]??0);
    if(!src || via>7 || codeOf(to)<0) continue;
    const q={r,src,via,to,depth:(p[r+2]??50)*2-100,inputs:0};
    pending.set(r+2,q);
  }
  for(const q of pending.values()) if(pending.has(q.to)) pending.get(q.to).inputs++;
  for(const q of pending.values()) if(!q.inputs) ready.push(q);
  for(const q of ready) {
    plan.push(q);
    const dest=pending.get(q.to);
    if(dest && !--dest.inputs) ready.push(dest);
  }
  // Inputs that move another row's depth are already in depth units.
  // Envelopes and the follower only visit the signed side of that depth.
  const spans=new Map(), active=[];
  for(const q of plan) {
    const [a,b]=spans.get(q.r+2)||[0,0];
    const lo=clamp(q.depth+a,-100,100), hi=clamp(q.depth+b,-100,100);
    const size=Math.max(Math.abs(lo),Math.abs(hi));
    if(!size) continue;
    const [down,up]=spans.get(q.to)||[0,0];
    spans.set(q.to,[down+(q.src<=4?-size:Math.min(0,lo)), up+(q.src<=4?size:Math.max(0,hi))]);
    active.push(q);
  }
  return {plan:active,spans};
}

function board({ctx,sheet,control,shown,status}) {
  const { host } = ctx, { matrix } = sheet.lab;
  const {count,stride,orders:last}=sheet.lab, space=sheet.lab.kind==='space', taps=count===16, eq=sheet.lab.kind==='eq';
  const mod=sheet.lab.kind==='modulation', vocal=sheet.lab.kind==='pitch', beat=sheet.lab.kind==='beat';
  const loop=sheet.lab.kind==='loop';
  let lane=0;
  const name=i=>String.fromCharCode(65+i);
  const encodeOrder=seq=>{
    const a=sequence(seq.length);
    let result=0, place=1;
    seq.forEach((id,i)=>{
      const j=a.indexOf(id);
      result+=place*(j-i);
      place*=a.length-i;
      [a[i],a[j]]=[a[j],a[i]];
    });
    return result*100/last;
  };
  const el=h('div',{class:'lab'});
  let selected=0,src=0,key='',controls=[];
  const toggle=n=>{
    src=src===n?0:n;
    ctx.refresh();
  };
  const change = action => {
    const p = ctx.full();
    action(p);
    ctx.recall(p,{recall:0});
  };
  // A different part gives these addresses different units. Start it
  // in stereo, keeping the letter, its band, blend and all its wires.
  const startPart=(p,k,value)=>{
    p[k]=value;
    if(!value) return;
    const id=Math.round(value*.12);
    [p[k+2],p[k+3]]=motionStart(id);
    p[k+4]=50;
    p[k+7]=p[k+8]=0;
  };
  function singer(p,k,value) {
    const id=Math.round(value*.09);
    p.splice(k,9,value,id===2?66.667:id===3?79.167:50,id===4?68:50,50,0,35,60,50,id===2?35:100);
  }
  function slice(p,k,value) {
    const id=Math.round(value*.12);
    p.splice(k,7,value,[0,0,100,90,100,30,64.58,24,70,72,70,34,26][id],
      id===3?10:50,id===3?75:50,50,id===5?30:0,0);
  }
  if(beat) ctx.choosePart=(k,value)=>change(p=>slice(p,k,value));
  if(vocal) ctx.choosePart=(k,value)=>change(p=>singer(p,k,value));
  if(mod) ctx.choosePart=(k,value)=>change(p=>startPart(p,k,value));
  ctx.admit = p => {
    if (W.S88.labCost(ctx.x().type, p) <= 1536) return true;
    status(msg('full'));
    return false;
  };
  const clocksOf = x => clocksFor(host,x);
  ctx.recall = (p, extra = {}) => {
    const type = ctx.x().type;
    if (!ctx.admit(p)) return;
    if (ctx.drafts) {
      const draft = ctx.drafts[ctx.drafts.on];
      draft.p = p.slice();
      if(beat && (extra.rows || extra.recall!==0)) draft.rows=extra.rows||[];
      if (extra.labClock || extra.recall !== 0) draft.labClock = clocksOf(extra);
      if (extra.ir != null) draft.ir=extra.ir;
      if (extra.mix != null) draft.mix = extra.mix;
      if (extra.on != null) draft.on = extra.on;
      ctx.drafts.audio.changed();
    } else {
      if (host.run('insert.lab', recallArgs(host,type,p,extra)) === false) return status(msg('full'));
    }
    if(extra.recall!==0 && !taps && count>4 && !p[9+selected*stride]) {
      const active=sequence(count).filter(i=>p[9+i*stride]);
      if(active.length===1) selected=active[0];
    }
    status(''); if (extra.recall !== 0) key = ''; host.paint(); ctx.refresh();
  };
  ctx.choose=i=>{selected=i;ctx.refresh();};
  // Resolve a control to the SVG group carrying its actual parameter address.
  // The art is replaced on live updates, so keep the address on the board.
  const point=target=>{
    const key=target?.closest?.('[data-lab-setting]')?.dataset.labSetting;
    const tab=target?.closest?.('[data-k*=".part."]')?.dataset.k;
    const grip=target?.closest?.('.fs-grip')?.dataset.song;
    const k=key??(tab?(loop?0:9)+stride*Number(tab.split('.').pop()):grip?.split('.').pop());
    if(el.lit===k) return;
    el.lit=k;
    el.light();
  };
  el.light=()=>{
    for(const g of el.picture?.querySelectorAll('.lab-lit')||[]) g.classList.remove('lab-lit');
    if(el.lit!=null) for(const g of el.picture?.querySelectorAll('[data-fields~="'+el.lit+'"]')||[])
      g.classList.add('lab-lit');
  };
  for(const type of ['pointerover','focusin']) el.addEventListener(type,e=>point(e.target));
  for(const type of ['pointerleave','focusout']) el.addEventListener(type,()=>point(null));
  const {codeOf,targetOf,rows,grains}=addresses(sheet.lab);
  function connect(from,to) {
    const p=ctx.full();
    const k=rows.find(k => p[k]%8===from && p[k+1]===to) ?? rows.find(k=>!p[k]);
    if (k==null) return status(msg('full'));
    if(!p[k]) change(v=>{ v[k+2]=60; v[k]=from; v[k+1]=to; });
    el.querySelector('[data-lab-setting="'+(k+2)+'"]')?.scrollIntoView({block:'nearest'});
  }
  el.dropWave = (from,k) => {
    const to=codeOf(k);
    if (from>=1 && from<=7 && to>=0) connect(from,to);
  };
  let localSpans=new Map();
  ctx.localReach = (k,v) => {
    if(loop) {
      const q=sheet.params[k];
      return ctx.moves.reach(k,v)?.map(n=>q?clamp(100*(n-q.min)/(q.max-q.min)):n);
    }
    const span=localSpans.get(k);
    return span ? [clamp(v+span[0]),clamp(v+span[1])] : null;
  };
  // The engine reports destinations, not local phases. Run the same preview
  // clock for the chip and its editor. Gates use a sample pulse for the preview.
  const bpm=()=>Number(host.song().bpm)||120;
  const clocks=()=>ctx.x().labClock||[0,0,0,0];
  const {base,source,read}=ctx.waves=waveBank(sheet.lab,clocks,bpm,host.at.t);
  const chips=loop?[]:sequence(7).map(i=>{
    const n=i+1, chip=W.S88ModBar.waveChip(host.id+'.source.'+n);
    const {e,name,count,path,dot,put}=chip;
    name.textContent=String(n);
    help(e,wave(n),n===7?'follower':n>4?'env':'source');
    let l,drawn='';
    const live=now=>read(n,now,l);
    const show=p=>{
      const used=rows.filter(r=>p[r]%8===n || (p[r]>>3)===n).length;
      const key=[...p.slice(base(n),base(n)+(n<=4?3:2)),used,src,clocks()[i],bpm()].join();
      if(key===drawn) return;
      drawn=key;
      l=source(n,p);
      path.setAttribute('d',n<=4?W.S88ModBar.wave({...l,phase:0}):
        W.S88ModBar.line(sequence(37).map(j=>2*l.sample(j/36)-1)));
      count.textContent=used||'';
      e.classList.toggle('chosen',src===n);
      e.classList.toggle('idle',!used);
      e.setAttribute('aria-pressed',String(src===n));
    };
    show(ctx.full());
    W.S88ModLive.each(e,now=>{
      dot.style.display=now==null?'none':'';
      if(now!=null) { const x=live(now); put(x.phase,n<=4?x.value:2*x.value-1); }
    });
    const local={name:wave(n),settings(target) {
      if(!el.closest('.ff')?.contains(target)) return [];
      const path=target.dataset.song||target.dataset.k||'';
      if(!path.startsWith(host.id+'.')) return [];
      if(path!==host.id+'.mix' && !path.startsWith(host.id+'.p.')) return [];
      const to=path.endsWith('.mix')?'mix':Number(path.slice((host.id+'.p.').length));
      if(codeOf(to)<0) return [];
      if(target.dataset.songY) {
        const values=ctx.full();
        if(!mod || motionAxes[Math.round(values[to-2]*.12)]?.includes(3)) {
          return [to,to+1].map((k,j)=>({to:k,name:field(ctx,k).label,way:(mod?!j:j)?'y':'x',own:true}));
        }
      }
      return [{to,name:target.getAttribute('aria-label'),own:true}];
    },put:k=>el.dropWave(n,k)};
    const drag=W.S88Surface.page.g.movers.drag;
    const open=()=>{e.focus({preventScroll:true});toggle(n);};
    drag.grab(e,n,open,local);
    e.addEventListener('click',ev=>{if(!ev.detail) open();});
    e.addEventListener('keydown',ev=>{
      if(ev.key!=='Enter') return;
      ev.preventDefault(); ev.stopPropagation();
      if(!ev.repeat) drag.pick(e,n,local);
    });
    return {e,show,live};
  });
  ctx.closeBoard=()=>{for(const {e} of chips) W.S88ModLive.each(e,null);};
  const wavesBar=h('div',{class:'lab-waves'},chips.map(c=>c.e));
  function movement(add) {
    const n=src, k=base(n), env=n>4, mode=clocks()[n-1]&7;
    const settings=()=>source(n,ctx.full()), synced=!env && [1,2,3].includes(mode);
    const plot=W.S88LfoShape.plot({name:wave(n),song:host.id,bpm,lfo:settings,compact:true,
      done:host.paint, live:chips[n-1].live,
      trace:env?N=>{const l=settings();return sequence(N+1).map(i=>l.sample(i/N));}:null,
      handles(list,way) {
        if(!env) return list.filter(q=>q.id==='phase'||(!synced && q.id==='rate'))
          .map(q=>({...q,song:host.id+'.p.'+(q.id==='rate'?k:k+2)}));
        const l=settings();
        return [0,1].map(j=>{
          const q=sheet.params[k+j], v=ctx.full()[k+j];
          return {id:q.id,cls:'pt',song:host.id+'.p.'+(k+j),label:q.label,box:way,x:j?l.peak+(1-l.peak)/3:l.peak,y:j?.35:.95,
            lo:0,hi:100,now:v,from:v,text:W.S88FxFace.valueOf(q,v,host.nice),
            move:(dx,dy,id,start)=>ctx.put(k+j,clamp(start+dx*150),id),
            key:(dx,dy,id)=>ctx.put(k+j,clamp(v+(dx||dy)),id),back:()=>ctx.put(k+j,q.def,'reset')};
        });
      },
      run:(cmd,{value},id)=>cmd==='lfo.phase'?ctx.put(k+2,clamp(value/3.6),id):
        ctx.put(k,clamp(value*1200/127/Math.log2(1000)),id)
    });
    const panel=h('div',{class:'lab-motion'},plot.el);
    const knobs=h('div',{class:'lab-pair'});
    if(!synced) knobs.append(add(k));
    knobs.append(add(k+(env?1:2)));
    const picks=h('div',{class:'lab-clock'});
    if(!env) {
      picks.append(add(k+1));
      const word=clocks()[n-1];
      const set=(value,shift,bits)=>{
        const labClock=clocks().slice();
        labClock[n-1]=(word&~(bits<<shift|56))|(value<<shift);
        ctx.recall(ctx.full(),{labClock,recall:0});
      };
      picks.append(choices(msg('clock'),['free','division','follow-clock','multiply','restart']
        .map((id,i)=>[i,msg(id),i?id:'clock']),()=>mode,v=>set(v,0,7)));
      if(mode===1 || mode===3) for(const shift of [6,10]) {
        const id=shift===6?'turns':'beats';
        picks.append(choices(msg(id),sequence(16).map(j=>[j,String(j+1),id,(j+1)+(shift===6?'×':'♩')]),()=>word>>shift&15,v=>set(v,shift,15)));
      }
    }
    panel.append(knobs,picks);
    let last='';
    editorControls.push({show(){
      const current=ctx.x().p.slice(k,k+(env?2:3)).join()+':'+bpm();
      if(current===last) return;
      last=current; plot.redraw();
      for(const e of plot.el.querySelectorAll('[role=slider]'))
        help(e,e.getAttribute('aria-label'),e.dataset.k.split('.').pop().toLowerCase().replace(/\d+$/,''));
    }});
    return panel;
  }
  function routes(p,add) {
    return rows.filter(r=>p[r]).map(r=>{
      const from=p[r]%8,k=targetOf(p[r+1]);
      const label=k==='mix'?W.S88L10n.t('fxface-amount'):field(ctx,k).label;
      const part=k>=9 && k<9+count*stride?Math.floor((k-9)/stride):-1;
      const suffix=part<0?'':h('b',{style:{color:ink(part).color}},taps?part+1:name(part));
      const depth=add(r+2);
      depth.setAttribute('aria-label',wave(from)+' → '+label+' · '+msg('depth'));
      const via=choices(msg('via'),sequence(8).map(i=>[i,i?wave(i):msg('none'),i?'via':'none',i?String(i):icon('off')]),
        ()=>p[r]>>3,i=>change(v=>{v[r]=from+8*i;}));
      return h('div',{class:'lab-wire'},row(String(from),'→',icon(k==='mix'?'mix':fieldKey(ctx,field(ctx,k))),suffix),depth,'×',via,
        button(msg('remove'),'remove',()=>change(v=>{v[r]=v[r+1]=0;v[r+2]=50;})));
    });
  }
  function delay(p,seq,add,input) {
    const active=sequence(16).filter(i=>p[9+5*i]);
    if(active.some(i=>tapMode(p[9+5*i])===1)) {
      const label=msg('grain-taps');
      input.append(h('div',{class:'lab-grains',role:'group','aria-label':label},h('strong',null,label),grains.map(add)));
    }
    const taps=h('div',{class:'lab-taps'});
    const k=9+5*selected, feedback=Math.round(p[209]*.15);
    for(const i of sequence(16)) {
      const at=9+5*i, on=p[at]>0, feeds=i===feedback;
      const shade=Math.round(p[tapColourStart(matrix)+i]*.06);
      const bar=h('i'), b=button('', 'tap',()=>{
        if(i===selected) change(v=>{v[at]=v[at]?0:100;});
        else ctx.choose(i);
      },[h('span',null,i+1),shade>0 && icon(options.colour.split(' ')[shade]),feeds&&icon('repeat'),h('em',null,bar)]);
      tint(b,i);
      b.classList.toggle('part-off',!on);
      b.dataset.k=host.id+'.part.'+i;
      b.setAttribute('aria-pressed',String(on));
      b.setAttribute('aria-current',String(i===selected));
      b.classList.toggle('grain',tapMode(p[at])===1);
      b.classList.toggle('reverse',tapMode(p[at])===2);
      controls.push({show(){
        const q=ctx.x().p;
        bar.style.left=q[at+2]+'%';
        bar.style.height=q[at+3]+'%';
        b.setAttribute('aria-label',msg('tap-state',{n:i+1,state:W.S88FxShapes.markAt(sheet.params[at],tapMode(q[at])*100/3),
          level:Math.round(q[at+3]),time:+(q[at+2]*multiplier(q)/25).toFixed(3)})+(shade?' · '+msg('colour-'+Math.round(shade*100/6)):'')+(feeds?' · '+msg('repeat-label'):''));
      }});
      taps.append(b);
    }
    const send=button(msg('repeat-label')+' · '+(selected+1),'repeat',()=>change(v=>{v[209]=selected*100/15;}));
    send.setAttribute('aria-pressed',String(selected===feedback));
    send.append(h('span',null,msg('repeat-label')+' '+(selected+1)));
    const sub=label=>h('div',{class:'lab-subhead'},label);
    const colorPicker=(index,local=false)=>{
      const optionsRow=add(index);
      if(local) optionsRow.classList.add('lab-tap-colour');
      const name=W.S88FxShapes.markAt(sheet.params[index],p[index]);
      const summary=h('summary',{'data-k':host.id+'.color.'+index,'aria-label':sheet.params[index].label+' · '+name},
        icon(options.colour.split(' ')[Math.round(p[index]*.06)]),name);
      const picker=h('details',{class:'lab-color-picker'},summary,optionsRow);
      optionsRow.onclick=()=>{picker.open=false;summary.focus();};
      return picker;
    };
    const colourIndex=tapColourStart(matrix)+selected;
    const bank=block('bank',taps,sub(msg('delay-kind-label',{n:selected+1})),add(k),
      h('div',{class:'lab-pair'},[2,3,1,4].map(j=>add(k+j))),
      sub(sheet.params[colourIndex].label),colorPicker(colourIndex,true));
    const loop=block('loop',send,add(1),add(2));
    tint(bank,selected);
    tint(send,selected);
    const slots=h('div',{class:'lab-slots'});
    seq.forEach((id,j)=>{
      const slot=5+id;
      const grip=help(h('span',{tabindex:0,class:'lab-sort'},String(j+1)),msg('slot',{n:j+1}),'sort');
      grip.dataset.k=host.id+'.slot.'+id;
      const box=h('div',{class:'lab-slot'},grip,colorPicker(slot));
      tint(box,j);
      box.classList.toggle('part-off',!p[slot]);
      sortable(box,seq,j);
      slots.append(box);
    });
    loop.append(sub(msg('feedback-colors')),slots);
    const pattern=(key,fn)=>button(msg(key),key,()=>change(v=>fn(v,active.slice())),[icon(key),h('span',{class:'lab-option-name'},msg(key))]);
    const actions=row(pattern('mirror',(v,ids)=>{
      const times=ids.map(i=>v[11+5*i]),sum=Math.min(...times)+Math.max(...times);
      for(const i of ids) v[11+5*i]=sum-v[11+5*i];
    }),pattern('thin',(v,ids)=>{
      ids.sort((a,b)=>v[11+a*5]-v[11+b*5]);
      ids.forEach((i,j)=>{if(j%2) v[9+5*i]=0;});
    }),pattern('fill',v=>{
      for(const i of sequence(16)) if(!v[9+i*5]) {
        v[9+i*5]=100; v[11+i*5]=(i+1)*6.25; v[12+i*5]=25;
      }
    }));
    const snap=row(['straight','dotted','triplet','swing'].map((id,j)=>pattern(id,v=>{
      const factor=multiplier(v)/25;
      for(const i of active) {
        const k=11+5*i,t=v[k]*factor,beat=Math.floor(t),step=[.25,.375,1/3][j];
        const swung=beat+(t-beat<1/3?0:t-beat<5/6?2/3:1);
        v[k]=clamp((j===3?swung:Math.round(t/step)*step)/factor);
      }
    })));
    const patterns=block('patterns',actions,sub(msg('snap-grid')),snap);
    return [bank,loop,block('whole',add(3)),patterns];
  }
  function repeatNow() {
    const press=button(msg('beat-now-label'),'now',()=>{},[icon('now'),msg('beat-now-label')]);
    const hold=on=>{
      if(on===pressed) return;
      pressed=on;
      press.setAttribute('aria-pressed',String(on));
      ctx.put(6,on?100:0,'repeat'+gesture);
      if(!on) { ++gesture; host.paint(); }
    };
    let pressed=false;
    press.onpointerdown=e=>{ press.setPointerCapture(e.pointerId); hold(true); };
    press.onlostpointercapture=press.onblur=()=>hold(false);
    press.onkeydown=e=>{ if([' ','Enter'].includes(e.key)) { e.preventDefault(); hold(true); } };
    press.onkeyup=()=>hold(false);
    return press;
  }
  // Change only the value of a step. Keep chance, ties and glides in the song.
  function stepCell(label,initial,lo,hi,on,write,order=false,place=0) {
    const bar=h('i'), number=order && h('span'), key=order?'sequence':'step';
    let cur=initial, moved=false;
    const b=button(label,key,e=>{
      if(!moved || !e?.detail) write(cur?0:on);
      moved=false;
    },[bar,number,place && h('small',null,String(place))]);
    if(place) tint(b,place-1);
    if(lo<0) b.classList.add('bipolar');
    b.setAttribute('role','slider');
    b.setAttribute('aria-orientation','vertical');
    b.setAttribute('aria-valuemin',lo);
    b.setAttribute('aria-valuemax',hi);
    const draw=v=>{
      const percent=n=>100*(n-lo)/(hi-lo);
      bar.style.bottom=percent(Math.min(v,0))+'%';
      bar.style.height=100*Math.abs(v)/(hi-lo)+'%';
      if(number) number.textContent=v?String(v):'·';
      b.setAttribute('aria-valuetext',String(v));
      b.setAttribute('aria-valuenow',v);
    };
    b.setVal=(/** @type {number} */ v)=>{ cur=v; draw(v); };
    draw(cur);
    b.onkeydown=e=>{
      const delta={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];
      if(!delta && !['Home','End'].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      write(delta?clamp(cur+delta,lo,hi):e.key==='Home'?lo:hi);
    };
    b.onpointerdown=e=>{
      if(e.button) return;
      moved=false;
      const start=cur;
      let value=start;
      W.S88Hold.start(e,{
        move:q=>{
          const dy=e.clientY-q.clientY;
          if(!moved && Math.abs(dy)<3) return;
          moved=true;
          value=clamp(Math.round(start+dy*(hi-lo)/100),lo,hi);
          draw(value);
        },
        cancel:()=>draw(start),
        end:()=>{ if(value!==start) {draw(start);write(value);} }
      });
    };
    return b;
  }
  function laneEditor(pane,add,row) {
    const names=[75,67,58,50,83,92,100].map(id=>msg('beat-kind-'+id));
    const readLine=()=>W.S88.readRow(W.S88.rowsOf(ctx.x())[row] || '',row);
    const cells=h('div',{class:'lab-cells'});
    const write=(i,value)=>{
      const rows=W.S88.rowsOf(ctx.x()), line=W.S88.readRow(rows[row] || '',row);
      rows[row]=W.S88.writeRow(line.map((s,j)=>i===j?{...s,much:value}:s));
      const next=ctx.full(), parts=sequence(8).map(i=>Math.round(next[9+i*7]*.12));
      const partKind=[9,8,7,6,10,11,12][row] ?? 0;
      if(rows[row] && !parts.includes(partKind) && (row || !parts.includes(3))) {
        const vacant=parts.indexOf(0);
        if(vacant<0) return status(msg('full'));
        slice(next,9+7*vacant,[75,67,58,50,83,92,100][row]);
        next[4]=25;
      }
      ctx.recall(next,{rows,recall:0});
    };
    const hi=row===3?24:100,lo=row===3||row===4?-hi:0;
    const cellEls=readLine().map((/** @type {{ much: number }} */ s,/** @type {number} */ i)=>{
      const on=row===3?7:row===4?i%2?-60:60:100;
      const c=stepCell(names[row]+' '+(i+1),s.much,lo,hi,on,(/** @type {number} */ v)=>write(i,v),false,i+1);
      tint(c,i);
      cells.append(c);
      return c;
    });
    controls.push({show(){ readLine().forEach((/** @type {{ much: number }} */ s,/** @type {number} */ i)=>cellEls[i]?.setVal(s.much)); }});
    const lanes=choices(msg('beat-when-75'), names.map((t,i)=>[i,t,['level','filter','crush','pitch','pan','echo','room'][i]]),
      ()=>lane,i=>{lane=i;ctx.refresh();});
    [...lanes.children].forEach(tint);
    pane.append(namedRow(lanes,names),add(217+row),cells);
  }
  function sliceOrder(cuts) {
    const readVals=()=>(W.S88.rowsOf(ctx.x())[7] || '').trim().split(/ +/).map(Number);
    const cells=h('div',{class:'lab-cells lab-order'});
    const initial=readVals();
    const cellEls=sequence(cuts).map((/** @type {number} */ i)=>{
      const c=stepCell(msg('beat-order')+' '+(i+1),initial[i]||0,0,Math.max(cuts,initial[i]||0),i+1,(/** @type {number} */ v)=>{
        const rows=W.S88.rowsOf(ctx.x()), values=(rows[7] || '').trim().split(/ +/).map(Number);
        while(values.length<=i) values.push(0);
        values[i]=v;
        rows[7]=values.join(' ').replace(/( 0)+$/,'').replace(/^0$/,'');
        ctx.recall(ctx.full(),{rows,recall:0});
      },true);
      tint(c,i);
      cells.append(c);
      return c;
    });
    controls.push({show(){ const vals=readVals(); cellEls.forEach((/** @type {{ setVal(v: number): void }} */ c,/** @type {number} */ i)=>c.setVal(vals[i]||0)); }});
    return cells;
  }
  // Move identities in the stored permutation. Never swap their settings or wires.
  function sortable(handle,seq,from,zone=()=>0) {
    const valid=to=>to>=0 && to<seq.length && zone(seq[from])===zone(seq[to]);
    const move=to=>{
      if(!valid(to) || from===to) return;
      const ids=seq.slice();
      ids.splice(from,1);
      ids.splice(to,0,seq[from]);
      if(!taps) selected=seq[from];
      change(v=>{v[matrix-1]=encodeOrder(ids);});
    };
    handle.classList.add('lab-sort');
    handle.onkeydown=e=>{
      const d={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];
      if(!e.altKey || !d) return;
      e.preventDefault(); e.stopPropagation();
      move(from+d);
    };
    handle.onpointerdown=e=>{
      if(e.button || e.target?.closest?.('details')) return;
      const boxes=[...handle.parentElement.children];
      let over;
      const clear=()=>{over?.classList.remove('lab-drop');handle.classList.remove('lab-lift');};
      W.S88Hold.start(e,{waits:true,cancel:clear,move:q=>{
        clear();
        over=null;
        if(Math.hypot(q.clientX-e.clientX,q.clientY-e.clientY)<4) return;
        handle.classList.add('lab-lift');
        const target=document.elementFromPoint(q.clientX,q.clientY);
        const to=boxes.findIndex(el=>el.contains(target));
        over=valid(to)?boxes[to]:null;
        over?.classList.add('lab-drop');
      },end:()=>{clear();if(over) move(boxes.indexOf(over));}});
    };
  }
  // Declarative board layout descriptors for every Effect Lab kind.
  // Each spec declares its signal-path blocks (input, front, paneExtra, part, whole, output),
  // optional stage zone sorting, and sidechain listener placement so one renderer builds all Labs.
  /** @param {number[]} p @param {number} i */
  const pv=(p,i)=>p[i]??0;
  /** @param {number[]} p */
  const splitInput=p=>{
    const p4=pv(p,4), out=[4];
    if(p4>=(count<4?75:38)) {
      out.push(5);
      if((count===4 && p4>=63)||count===3) out.push(7);
      if(count===4 && p4===100) out.push(8);
    } else if(p4) out.push(6);
    return out;
  };
  /** @param {number[]} p @param {number} k */
  const splitPart=(p,k)=>{
    const pk=pv(p,k);
    if(!pk) return [];
    const out=[];
    if(pv(p,4)>=(count<4?75:38)) out.push(k+1);
    const part=Math.round(pk*.28);
    const fields=count!==4 || (part!==14 && part<22) ? [2,3,4,5,6]
      : part>=22 && part<=24 ? [2,5,6] : [2,4,5,6];
    for(const j of fields) out.push(k+j);
    return out;
  };
  /** @type {Record<string, {
   *   input?: (p: number[]) => number[];
   *   front?: (p: number[]) => (number | Node | false | null | undefined)[];
   *   zone?: (p: number[], i: number) => number;
   *   paneExtra?: (p: number[], add: (k: number) => HTMLElement) => (number | Node | false | null | undefined)[];
   *   part?: (p: number[], k: number, add: (k: number) => HTMLElement) => (number | Node | false | null | undefined)[];
   *   whole?: (p: number[], add: (k: number) => HTMLElement, pane: HTMLElement) => (number | Node | false | null | undefined)[];
   *   output: () => number[];
   *   listener: (p: number[], k: number) => '' | 'reference' | 'bank' | 'whole';
   * }>} */
  const LAB_SPECS={
    drive:{
      input:splitInput,
      part:splitPart,
      whole:()=>[matrix+97,matrix+98,matrix+99],
      output:()=>[matrix-2,matrix-3,matrix-4],
      listener:()=>'reference',
    },
    filter:{
      input:splitInput,
      part:splitPart,
      whole:()=>[],
      output:()=>[matrix-2,matrix-3,matrix-4],
      listener:()=>'reference',
    },
    dynamics:{
      input:splitInput,
      part:splitPart,
      whole:()=>[],
      output:()=>[matrix-3,matrix+97,matrix+98,matrix-4],
      listener:(p,k)=>[1,2,5].includes(Math.round(pv(p,k)*.07))?'bank':'',
    },
    eq:{
      part:(p,k)=>{
        const pk=pv(p,k);
        return !pk?[]:(pk>=89?[2,3,4]:sequence(stride-1).map(i=>i+1)).map(j=>k+j);
      },
      whole:p=>pv(p,4)>=50?[4,5,6,7,8]:[4],
      output:()=>[matrix-4],
      listener:(p,k)=>pv(p,k) && pv(p,k)<89 && pv(p,k+9)>=50?'bank':'',
    },
    modulation:{
      input:()=>[209],
      part:(p,k)=>{
        const pk=pv(p,k);
        if(!pk) return [];
        const id=Math.round(pk*.12), axes=motionAxes[id]||[];
        return [...axes.map(j=>k+j),k+1,pv(p,k+1)?k+6:false,id!==10&&k+7,k+9];
      },
      whole:()=>[4,5,6,7,8],
      output:()=>[matrix-4],
      listener:()=>'',
    },
    space:{
      front:()=>[7],
      paneExtra:()=>[4],
      zone:(p,i)=>{ const v=pv(p,9+stride*i); return !v?2:v<28?0:1; },
      part:(p,k)=>{
        const pk=pv(p,k);
        if(!pk) return [];
        const id=Math.round(pk*.09);
        return [k+(id===3?2:1),[5,8,9].includes(id)&&k+3,k+4];
      },
      whole:p=>{
        const model=Math.round(pv(p,4)*.11);
        /** @type {(number | Node | false | null | undefined)[]} */
        const out=[];
        if(model===10) {
          out.push(53);
          if(Math.round(pv(p,53)*25/100)===25 && !host.rack) {
            out.push(recording.nav);
            controls.push(recording);
          }
        }
        if(model<=4 || model===7 || model===8 || model===11) out.push(5);
        if(model<=4 || model===7 || model===8) out.push(6);
        if(model<=7) out.push(49);
        if(model<=4 || model===6 || model===7) out.push(50);
        out.push(52,8,51);
        return out;
      },
      output:()=>[matrix-4],
      listener:(p,k)=>[5,8,9].includes(Math.round(pv(p,k)*.09))?'bank':'',
    },
    pitch:{
      part:(p,k)=>{
        const pk=pv(p,k);
        if(!pk) return [];
        const id=Math.round(pk*.09), style=pv(p,k+4), sung=id===2 && (!style || style===25);
        /** @type {(number | Node | false | null | undefined)[]} */
        const out=[];
        if(id!==4 && id!==9) out.push(k+4);
        if(id<=2 || id===5 || id===6) {
          out.push(4);
          if(pv(p,4)>83) {
            const grid=h('div',{class:'lab-scale'});
            W.S88.NOTE_NAMES.forEach((n,j)=>{
              const b=button(n,'allow',()=>change((/** @type {number[]} */ v)=>{v[201+j]=100-pv(v,201+j);}),n);
              b.setAttribute('aria-pressed',String(pv(p,201+j)>=50));
              grid.append(b);
            });
            out.push(grid);
          }
        }
        if(id===1 && !style) {
          out.push(5,213,214);
          if(pv(p,214)>=50) out.push(215,216,button(msg('pitch-restore'),'restore',()=>change((/** @type {number[]} */ v)=>{
            v[214]=0; v[215]=50; v[216]=pv(v,1);
          })));
        }
        if(id===2 || id===3 || id===5 && style===50) out.push(k+1);
        if(id===4 || sung || id<=3 && !style || id>=6) out.push(k+2);
        if(id===2 || id===3) out.push(k+3);
        if(sung) out.push(k+7);
        if(id===3 && style===25) out.push(k+5,k+6);
        if(id===3 && style===75) out.push(k+6);
        if(id>=5) out.push(k+5,k+6);
        out.push(k+8);
        return out;
      },
      whole:()=>[6,7,8],
      output:()=>[matrix-4],
      listener:(p,k)=>pv(p,k)>=66 && pv(p,k+4)===50?'bank':'',
    },
    beat:{
      front:()=>[4,repeatNow(),7,8],
      paneExtra:p=>{
        const cuts=1+Math.round(.31*pv(p,5));
        const seams=choices(msg('beat-slices-label'),sequence(cuts).map(i=>[i,msg('beat-seam-label',{n:i+1}),'seam',String(i+1)]),
          ()=>ctx.cut,(/** @type {number} */ i)=>{ctx.cut=i;ctx.refresh();});
        seams.classList.add('lab-seams');
        [...seams.children].forEach(tint);
        return [5,185+ctx.cut,seams];
      },
      part:(p,k)=>{
        const id=Math.round(pv(p,k)*.12), names=beatNames[id]||[];
        /** @type {(number | Node | false | null | undefined)[]} */
        const out=[];
        names.forEach((nm,j)=>{ if(nm) out.push(k+1+j); });
        if(id===1) out.push(sliceOrder(1+Math.round(.31*pv(p,5))));
        return out;
      },
      whole:(_p,add,wholeEl)=>{ laneEditor(wholeEl,add,lane); return []; },
      output:()=>[matrix-4],
      listener:()=>'',
    },
    delay:{
      input:()=>[0,h('div',{class:'lab-subhead'},msg('glide-label')),4],
      output:()=>[matrix-4],
      listener:()=>'whole',
    },
  };
  const spec=LAB_SPECS[sheet.lab.kind];
  /** Append a declarative list of parameter numbers and DOM nodes into a Lab block.
   * @param {HTMLElement} target @param {(number | Node | false | null | undefined)[] | undefined} items @param {(k: number) => HTMLElement} add */
  const appendSpec=(target,items,add)=>{
    if(!items) return;
    for(const item of items) {
      if(item===false || item==null) continue;
      target.append(typeof item==='number'?add(item):item);
    }
  };
  /** @param {number[]} p @param {number[]} seq @param {(k: number) => HTMLElement} add @param {HTMLElement} input */
  function stages(p,seq,add,input) {
    const front=block('reference'),pane=block('bank'),whole=block('whole');
    const tabs=h('div',{class:'lab-tabs'});
    const k=9+stride*selected;
    const zoneFn=spec?.zone;
    /** @param {number} i */
    const zone=zoneFn ? i=>zoneFn(p,i) : ()=>0;
    if(zoneFn) seq.sort((a,b)=>zone(a)-zone(b));
    for(const i of seq) {
      const at=9+i*stride, q=sheet.params[at], val=pv(p,at);
      const index=Math.round(val*(Object.keys(q.marks).length-1)/100);
      const key=options[fieldKey(ctx,q)].split(' ')[index];
      const part=button(name(i)+' · '+W.S88FxShapes.markAt(q,val),'part',()=>ctx.choose(i),
        [name(i),icon(key),!!index && h('span',{class:'lab-stage-name'},W.S88FxShapes.markAt(q,val))]);
      part.setAttribute('aria-pressed',String(i===selected));
      tint(part,i);
      part.classList.toggle('part-off',!index);
      part.dataset.k=host.id+'.part.'+i;
      sortable(part,seq,seq.indexOf(i),zone);
      tabs.append(part);
    }
    const stageName=msg('stage-bank')+' · '+name(selected);
    const stage=['filter','drive'].includes(sheet.lab.kind)?stageName:stageName+' · '+W.S88FxShapes.markAt(sheet.params[k],pv(p,k));
    pane.dataset.section=stage;
    pane.setAttribute('aria-label',stage);
    tint(pane,selected);
    pane.append(tabs,add(k));
    appendSpec(input,spec?.input?.(p),add);
    appendSpec(front,[0,1,2,3,...(spec?.front?.(p)||[])],add);
    appendSpec(pane,spec?.paneExtra?.(p,add),add);
    appendSpec(pane,spec?.part?.(p,k,add),add);
    appendSpec(whole,spec?.whole?.(p,add,whole),add);
    return [front,pane,whole];
  }
  const block=(kind,...kids)=>{
    const el=h('div',{class:'lab-block lab-'+kind},kids);
    if(!loop) {
      const [main,global]={
        filter:['filter-shape','global-controls'],drive:['drive-shape','return-label'],
        dynamics:['dynamics-shape','global-controls'],eq:['eq-shape','isolate-label'],
        space:['room-shape','room-tail'],modulation:['motion-shape','motion-tone'],
        pitch:['voice-shape','voice-group'],beat:['beat-shape','step-lane'],
      }[sheet.lab.kind] || ['main-controls','global-controls'];
      const label=msg(({input:'input-label',bank:taps?'tap-bank':'stage-bank',loop:'feedback-label',
        patterns:'pattern-tools',reference:main,whole:taps?'duck-label':global,output:'output-label'})[kind]);
      el.dataset.section=label;
      el.setAttribute('role','group');
      el.setAttribute('aria-label',label);
    }
    return el;
  };
  // The key is one insert address. Show it alongside the selected
  // detector, or with a local envelope/follower when that is the listener.
  /** @param {number[]} p */
  const listener=p=>spec ? spec.listener(p,9+selected*stride) : '';
  function keySources() {
    const song=host.song(), g=W.S88Surface.page.g;
    return W.S88App.keyChoices(song,host.at).map(({label,key,keyPad},i)=>{
      if(!i) return [W.S88L10n.t(label==='ITSELF'?'fxface-itself':'fxface-nothing')];
      const tr=song.tracks[key];
      const sign=keyPad>=0?W.S88DrumIcons.of(tr.kit[keyPad]):
        W.S88Edits.playsInto(song,key)>=0?'midi':W.S88SynthIcons.of(tr).id;
      return [label.split(': ').map(host.nice).join(' · '),sign,g.color(key)];
    });
  }
  function keyInput(list) {
    const box=choices(sheet.input?.label || msg('trigger-100'),list.map(([label,sign,color],i)=>[i,label,'key',
      i?h('span',{class:'lab-tile',style:{'--tile':color}},W.S88Plain.icon(sign,18)):icon('key')]),
      ()=>W.S88App.keyIndex(host.song(),host.at,ctx.x()),value=>{
        ctx.change('insert.key',{value},'key'+(++gesture));host.paint();ctx.refresh();
      },host.id+'.key');
    box.classList.add('lab-keys');
    [...box.children].forEach((e,i)=>{
      e.title=msg('hear-trigger-source',{name:list[i][0]});
      e.setAttribute('aria-description',e.title);
    });
    return box;
  }
  // Rebuild only when the mode or source layout changes. Step toggles, drags and sliders update in place.
  function sendPanel() {
    const x=ctx.x(), mode=x.send||0;
    /** @param {string} k */
    const word=k=>W.S88L10n.t('labgrid-'+k);
    /** @param {object} args @param {string} [m] */
    const put=(args,m)=>{
      ctx.change('insert.send',args,m||'send'+(++gesture));
      ctx.refresh();
    };
    /** @param {string} id @param {string | Node | (string | Node)[]} sign @param {unknown} on @param {() => void} go @param {string} [label] */
    const key=(id,sign,on,go,label=word(id))=>help(h('button',{type:'button',
      'aria-pressed':String(!!on),onclick:go},sign),label,'send-'+id);
    const panel=h('div',{class:'lg-send',role:'group','aria-label':word('send')},
      h('b',null,word('send')));
    const modes=['always','notes','trigger','hold'].map((id,send)=>{
      const b=key(id,icon('send-'+id),send===mode,()=>put({send}));
      if (send===3) {
        b.setAttribute('aria-keyshortcuts','H');
        b.title=word('hold')+' (H)';
        b.append(h('kbd',{'aria-hidden':'true'},'H'));
      }
      b.dataset.send=String(send);
      b.dataset.k=host.id+'.send.'+send;
      return b;
    });
    panel.append(h('div',null,modes));
    /** @type {(() => void)[]} */
    const sync=[];
    const showSend=()=>{ for (const fn of sync) fn(); };
    if (mode===1 || mode===2) {
      const trigger=mode===2;
      const srcBtns=[
        key(trigger?'pattern':'input',icon(trigger?'send-pattern':'input'),!x.hears,()=>put({hears:0})),
        key('hears',icon('key'),x.hears,()=>put({hears:1}))
      ];
      panel.append(h('div',{class:'lg-source'},srcBtns));
      if (x.hears && !listener(ctx.full())) {
        const ki=keyInput(keySources());
        panel.append(ki);
        sync.push(()=>{ if ('show' in ki && typeof ki.show==='function') ki.show(); });
      }
      const steps=trigger && !x.hears;
      if (steps) {
        const grid=W.S88Widgets.stepGrid({
          count:16,
          label:word('pattern'),
          className:'lg-steps',
          readPattern:()=>ctx.x().pattern??4369,
          readLength:()=>ctx.x().length??16,
          onChange:pattern=>put({pattern}),
          stepLabel:i=>W.S88L10n.t('labgrid-step',{n:i+1}),
          decorate:(b,i)=>{ tint(b,i); help(b,W.S88L10n.t('labgrid-step',{n:i+1}),'send-step'); }
        });
        sync.push(grid.show);
        panel.append(grid.el);
      }
      if (!(trigger && x.hears && x.key>=0)) {
        const k=steps?'length':'threshold', def=steps?16:-24;
        const slider=help(W.S88Plain.range({id:host.id+'.'+k,label:word(k),
          value:x[k]??def,def,min:steps?1:-60,max:steps?16:0,step:1,
          format:(/** @type {number} */ v)=>Math.round(v)+(steps?'':' dB'),
          set:(/** @type {number} */ v,/** @type {string} */ m)=>{
            ctx.change('insert.send',{[k]:Math.round(v)},m);
            showSend();
          },done:ctx.refresh}),word(k),'send-'+k);
        sync.push(()=>slider.sees(ctx.x()[k]??def));
        panel.append(slider);
      }
    }
    return { panel, show: showSend };
  }
  const canSend=(space||taps) && !host.single && !host.rack && !host.whole && host.at.loss==null;
  if (canSend) {
    /** @type {number | null} */
    let was=null;
    const release=()=>{
      if (was==null) return;
      const send=was;
      was=null;
      ctx.change('insert.send',{send},'hold'+gesture);
      ctx.refresh();
    };
    el.addEventListener('keydown',e=>{
      /** @param {unknown} x @returns {x is Element} */
      const isEl = x => !!x && typeof x === 'object' && 'closest' in x;
      if (e.code!=='KeyH' || e.ctrlKey || e.metaKey || e.altKey || (isEl(e.target) && e.target.closest('input,textarea'))) return;
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      was=ctx.x().send||0;
      W.addEventListener('keyup',function up(ev) {
        if(ev.code!=='KeyH') return;
        W.removeEventListener('keyup',up);
        W.removeEventListener('blur',release);
        release();
      });
      W.addEventListener('blur',release,{once:true});
      ctx.change('insert.send',{send:3},'hold'+(++gesture));
      ctx.refresh();
    });
  }
  const view=h('div',{class:'lab-view'});
  const flow=h('div',{class:'lab-flow lab-front lab-path-'+sheet.lab.kind});
  const column=(...children)=>h('div',{class:'lab-column'},children);
  el.append(view,flow);
  // Keep the normal effect parameter (including its address and live modulation) on the board.
  const mixReadout=h('span',{class:'lab-mix-io'});
  const mixHead=h('div',{class:'lab-mix-head'},mixReadout);
  const mixSlider=control('mix');
  const showLoops=loop && loopControls(ctx,el,flow,block,column,control,mixHead,mixSlider);
  let editorKey='',editorControls=[],sendKey='';
  /** @type {{ panel: HTMLElement; show(): void } | null} */
  let sendState=null;
  function show() {
    ctx.selected=selected;
    const p=ctx.full();
    const hears=!loop && !host.single && !host.rack && W.S88App.hasKey(ctx.x());
    const group=hears && listener(p);
    const list=hears && (group || src>=5)?keySources():[];
    if(beat) ctx.cut=Math.min(Math.round(p[5]*.31),ctx.cut??1);
    const now=[selected,lane,ctx.cut,ctx.x().key,ctx.x().keyPad,!!ctx.drafts,ctx.x().ir,
      group && JSON.stringify(list),beat&&Math.round(p[5]*.31),
      ...(loop?[]:p.filter((/** @type {number} */ _,/** @type {number} */ k)=>!(beat && k===6) && sheet.lab.fields[k][3]))].join('|');
    const editor=[src,...clocks(),!group && JSON.stringify(list)].join('|');
    const nextSend=canSend ? [ctx.x().send||0,!!ctx.x().hears,!!group,ctx.x().send===2 && !!ctx.x().hears && ctx.x().key>=0,
      ctx.x().hears && !group ? JSON.stringify(keySources()) : ''].join('|') : '';
    const active=document.activeElement;
    const focusId=node=>node.dataset.k || node.getAttribute('aria-label');
    const focus=el.contains(active)&&focusId(active.closest?.('.lab-color-picker')?.querySelector('summary')||active);
    const setting=(k,items)=>{
      const c=control(k);
      c.dataset.labSetting=k;
      if(partAt(sheet.lab,k)===selected) c.classList.add('lab-chosen');
      items.push(c);
      return c;
    };
    const rebuild=now!==key;
    if(rebuild) {
      for(const grip of el.picture.querySelectorAll('.fs-grip')) {
        const k=Number(grip.dataset.song.split('.').pop());
        handleHelp(ctx,grip,k);
      }
      key=now;
    }
    if(loop) controls=showLoops();
    else if(rebuild) {
      controls=[];
      const add=k=>setting(k,controls);
      const input=block('input',add(matrix-5),add(matrix+96));
      const output=block('output');
      output.classList.add('lab-main-mix');
      output.append(mixHead,mixSlider);
      controls.push(mixSlider);
      appendSpec(output,spec?.output(),add);
      if(taps) appendSpec(input,spec?.input?.(p),add);
      const seq=order(taps?4:count,Math.round(p[matrix-1]*last/100));
      const [first,middle,whole,patterns]=taps?delay(p,seq,add,input):stages(p,seq,add,input);
      if(group) {
        const side=keyInput(list);
        controls.push(side);
        ({whole,reference:first,bank:middle})[group].append(side);
      }
      const wires=routes(p,add);
      // The way the sound goes: in and its shape, the stages, and out. What is left of the whole stands under the output.
      const columns=taps
        ? [column(input,patterns),column(first,whole,...wires),column(output,middle)]
        : [column(input,first),column(middle,...wires),column(output,whole)];
      const scroll=[...flow.children].map(c=>c.scrollTop);
      flow.replaceChildren(...columns);
      [...flow.children].forEach((c,i)=>{c.scrollTop=scroll[i]||0;});
    }
    if (canSend) {
      if (nextSend!==sendKey || !sendState?.panel.isConnected) {
        sendKey=nextSend;
        const next=sendPanel();
        if (sendState?.panel.isConnected) sendState.panel.replaceWith(next.panel);
        else view.after(next.panel);
        sendState=next;
      } else sendState.show();
    }
    // Opening a different view never remounts or scrolls a control column.
    if(editor!==editorKey) {
      editorKey=editor;
      editorControls=[];
      let panel;
      if(src>0) {
        panel=movement(k=>setting(k,editorControls));
        if(!group && list.length) {
          const side=keyInput(list);
          editorControls.push(side);
          panel.append(side);
        }
      } else if(src<0) panel=src===-2?recording.shelf():shelf;
      el.picture.hidden=!!panel;
      W.S88Plain.fill(view,[el.picture,panel]);
      if(src===-1) drawShelf();
    }
    if(focus && !active.isConnected)
      [...el.querySelectorAll('button,input,summary,[role=slider],.lab-sort')].find(n=>focusId(n)===focus)?.focus({preventScroll:true});
    if(!loop) localSpans=matrixPlan(sheet.lab,p).spans;
    chips.forEach(c=>c.show(p));
    const wet=Math.round(ctx.x().mix??100), bypassed=ctx.x().on===0;
    mixReadout.textContent=bypassed?'Bypassed':`Wet ${wet}% · Dry ${100-wet}%`;
    mixReadout.dataset.off=bypassed?'1':'0';
    for(const c of controls) c.show();
    for(const c of editorControls) c.show();
    if(!host.single) showPreset();
  }
  const shelf=h('div',{class:'lab-shelf'});
  const recording=recordings(ctx,host.id,host.nice,()=>toggle(-2));
  const title=loop?icon('loop-browse'):h('span');
  const browse=button(msg('preset'),loop?'loop-browse':'browse',()=>{browse.focus({preventScroll:true});toggle(-1);},title);
  browse.dataset.k=host.id+'.preset';
  let bank=[],current='';
  function step(d) {
    const list=visible();
    if(!list.length) return;
    const i=list.findIndex(item=>item.label===current);
    recall(stepPreset(list,i,d));
  }
  function recall(item) {
    current=item.label;
    item.go();
    if(src===-1) {toggle(-1);browse.focus({preventScroll:true});}
  }
  const nav=h('div',{class:'lab-presets'},
    button(msg('prev-preset'),'prev-preset',()=>step(-1),W.S88Plain.icon('back1',16)),browse,
    button(msg('next-preset'),'next-preset',()=>step(1),W.S88Plain.icon('fwd',16)));
  el.tools=[!loop && wavesBar,!host.single && nav];
  el.escape=e=>{
    if(e.key!=='Escape'||e.defaultPrevented||!src) return;
    e.preventDefault();e.stopPropagation();
    const opener=src===-2?recording.browse:src<0?browse:chips[src-1].e;
    toggle(src);
    opener.focus({preventScroll:true});
  };
  function showPreset() {
    const x=ctx.x();
    const matches=item=>isSound(sheet,x,item,clocks());
    const previous=bank.find(item=>item.label===current);
    const match=previous && matches(previous)?previous:bank.find(matches);
    if(match) current=match.label;
    else if(!previous) current='';
    const label=current||'—';
    if(!loop && title.textContent!==label) title.textContent=label;
    browse.setAttribute('aria-label',msg('preset')+' · '+label);
    browse.setAttribute('aria-expanded',String(src===-1));
    browse.classList.toggle('edited',!loop && !!current&&!match);
    if(src===-1) for(const item of visible()) {
      if(!item.card) continue;
      item.card.classList.toggle('active',item===match);
      item.card.setAttribute('aria-pressed',String(item===match));
    }
  }
  // Build the list for previous/next immediately. Draw thumbnails only when
  // the shelf opens. Large banks do not add SVG work to opening an effect.
  let folder='all', actions=[];
  const visible=()=>bank.filter(item=>folder==='all'||item.folder===folder);
  function presets() {
    const items=library(ctx,status,presets);
    if(!loop) startSound(ctx,items);
    bank=[]; actions=[];
    for(const item of items) {
      if(item.action) { actions.push(item); continue; }
      bank.push({folder:loop?'basics':'all',...item});
    }
    if(src===-1) drawShelf();
  }
  function drawShelf() {
    presetShelf({sheet,shelf,bank,actions,folder,select:key=>{folder=key;},recall,showPreset,bpm,nice:host.nice});
  }

  if(!host.single) {
    presets();
    if(!loop) W.S88L?.presetsReady?.('inserts').then(()=>{if(el.isConnected){presets();show();}});
  }
  shown.push({show,position:r=>[...controls,...editorControls].forEach(c=>c.position?.(r))});
  return el;
}

// Existing presets can carry a track clock. Keep it intact on its original host.
/** @param {{rack?:unknown,at?:{t?:number,g?:number,pad?:number,loss?:number}}} host @param {{labClock?:ArrayLike<number>}} x */
const clocksFor=(host,x)=>{
  const owned=!host.rack && host.at?.t!=null && host.at.g==null && host.at.pad==null && host.at.loss==null;
  return Array.from(x.labClock || [0,0,0,0],code=>owned?code:code & ~(7<<3));
};
/** What insert.lab is given to recall a sound: everything that is in the sound, and nothing of the one before it.
 * @param {Parameters<typeof clocksFor>[0]} host @param {string} type @param {number[]} p
 * @param {{recall?:number,rows?:string[],labClock?:number[],ir?:string,mix?:number,on?:number}} [extra] */
function recallArgs(host,type,p,extra={}) {
  /** @type {typeof extra & {type:string,p:number[]}} */
  const args={type,p,recall:extra.recall??1};
  if(type==='BEATLAB' && (extra.rows || args.recall)) args.rows=extra.rows||[];
  if(extra.labClock || args.recall) args.labClock=clocksFor(host,extra);
  return Object.assign(args,Object.fromEntries(Object.entries({ir:extra.ir,mix:extra.mix,on:extra.on}).filter(([,v])=>v!=null)));
}
/** whether an effect is set to a sound of its bank, to the last setting
 * @param {{lab:{matrix:number,kind:string}}} sheet @param {Insert} x @param {LabShelfItem & {matches?:(p:number[])=>boolean}} item @param {ArrayLike<number>} [clocks] */
function isSound(sheet,x,item,clocks=x.labClock||[0,0,0,0]) {
  if(item.matches) return item.matches(x.p);
  const {matrix,kind}=sheet.lab;
  return W.S88FxFace.same(sheet,x,{values:item.p,mix:item.mix}) &&
    item.p.slice(matrix,matrix+96).every((v,i)=>x.p[matrix+i]===v) &&
    (kind!=='beat' || W.S88.rowsOf(x).every((v,i)=>v===(item.rows?.[i]||''))) &&
    Array.from(clocks).every((v,i)=>v===(item.labClock?.[i]||0)) && (kind!=='space' || (x.ir||'')===(item.ir||''));
}
/** the sound that an effect has when it is put in goes first, where no sound of the bank is the same
 * @param {{x():Insert,sheet:object,recall(p:number[],extra?:object):unknown}} ctx @param {LabShelfItem[]} items */
function startSound(ctx,items) {
  const initial=W.S88.insert({type:ctx.x().type});
  if(!items.some(i=>i.p && W.S88FxFace.same(ctx.sheet,initial,{values:i.p,mix:i.mix,rows:i.rows})))
    items.unshift({...initial,label:W.S88L10n.t('fxface-as-it-starts'),go:()=>ctx.recall(initial.p.slice(),initial)});
}
/** The sounds of an effect for a card, which has no board: their names in the order of its shelf, and which of them it is set to.
 * go() is the same one command as on the board, so one Undo takes it back. Null for an effect that has none
 * @param {Parameters<typeof clocksFor>[0] & {run(id:string,args:object):unknown}} host
 * @returns {{list:LabShelfItem[],now?:LabShelfItem}|null} */
function sounds(host) {
  const ctx=W.S88FxFace.context(host), {sheet}=ctx, x=ctx.x();
  if(!sheet?.lab) return null;
  ctx.recall=(p,extra={})=>{
    if(W.S88.labCost(x.type,p)>1536) return false;
    return host.run('insert.lab',recallArgs(host,x.type,p,extra));
  };
  const list=presetBank(x.type,sheet,ctx.recall,undefined,ctx);
  if(sheet.lab.kind!=='loop') startSound(ctx,list);
  return {list,now:list.find(item=>isSound(sheet,x,item))};
}

// One shelf for the effect board and the Room console. Cards are built only
// for the visible folder and only after an explicit request to browse.
function presetShelf({sheet,shelf,bank,actions=[],folder='all',select,recall,showPreset,bpm,nice}) {
  const {matrix,kind}=sheet.lab, loop=kind==='loop';
  const folders=h('div',{class:'lab-folders',role:'group','aria-label':msg('folders')});
  const cards=h('div',{class:'lab-pick lab-sounds'});
  const tools=h('div',{class:'lab-preset-actions',role:'group','aria-label':msg('folder-actions')});
  const choices=['all','repair','warm','move','break','space','basics','layers','motion','touch','dubs','interplay','library','saved']
    .filter(key=>key==='all'||bank.some(item=>item.folder===key));
  if(!choices.includes(folder)) folder='all';
  for(const key of choices) {
    const label=msg('folder-'+key);
    const tab=button(label,'folder-'+key,()=>{
      folder=key;
      showFolder();
    },label);
    tab.dataset.folder=key;
    folders.append(tab);
  }
  for(const item of actions) {
    if(item.owner) continue;
    tools.append(button(item.label,item.action,item.go,[icon(item.action),item.label]));
  }
  shelf.replaceChildren(folders);
  if(actions.length) shelf.append(tools);
  if(loop) shelf.append(h('div',{class:'lab-note'},msg('loop-scope')));
  shelf.append(cards);
  function showFolder() {
    for(const tab of folders.children) tab.setAttribute('aria-pressed',String(folder===tab.dataset.folder));
    cards.replaceChildren();
    for(const item of bank.filter(q=>folder==='all'||q.folder===folder)) {
      item.card ??= presetCard(item);
      if(item.owner && actions.length) {
        const commands=actions.filter(action=>action.owner===item.owner);
        cards.append(h('div',{class:'lab-saved-sound'},item.card,h('div',{class:'lab-preset-actions'},commands.map(action=>
          button(action.label,action.action,action.go,[icon(action.action),msg(action.action)])))));
      } else cards.append(item.card);
    }
    shelf.scrollTop=0;
    select?.(folder);
    showPreset();
  }
  showFolder();
  function presetCard(item) {
    const {p,mix,rows}=item;
    const preview=shape({sheet,p:()=>p,mix:()=>mix,small:true,selected:()=>0,rows:()=>rows,bpm,
      value:(k,v)=>W.S88FxFace.valueOf(sheet.params[k],v,nice)}).look(128,48);
    const count=loop?0:sequence(32).filter(i=>p[matrix+3*i]).length;
    const card=button(item.label,'preset',()=>recall(item),[
      h('span',{class:'fs lab-pick-art','aria-hidden':'true',
        html:'<svg viewBox="0 0 128 48" preserveAspectRatio="none">'+preview.html+'</svg>'}),
      h('span',{class:'lab-sound-copy'},
        h('strong',{},item.label),
        item.about && h('span',{},item.about),
        count>0 && h('small',{},msg('preset-routing',{count})))]);
    card.className='lab-pick-btn';
    card.dataset.folder=item.folder;
    if(item.about) card.title=/[.!?]$/.test(item.about)?item.about:item.about+'.';
    card.setAttribute('aria-description',count?card.title+' '+msg('preset-routing',{count})+'.':card.title);
    return card;
  }

}

function stepPreset(list,i,d) {
  const start=i<0 && d<0?0:i;
  return list[(start+d+list.length)%list.length];
}

function presetItems(sheet,recall) {
  return sheet.presets.map(q=>{
    const p=sheet.params.map(f=>q.values[f.k]??f.def);
    if(sheet.lab?.kind==='space') q={...q,ir:q.ir||''};
    return {...q,p,label:q.name,go:()=>recall?.(p.slice(),q)};
  });
}

// A bounded SPL data literal, with an optional recording name for Impulse.
function encode(x) {
  const sound=x.type==='LOOPLAB'?loopFields.map(k=>x.p[k]??0):
    [x.mix,x.on,...x.p,...(x.labClock || []),...(x.ir?[x.ir]:[]),...(x.type==='BEATLAB'?[x.rows||[]]:[])];
  // A distinct header prevents clock values being mistaken for grain controls.
  return '# ' + x.type + (x.type==='DELAYLAB'?' 2':' 1') + '\nlet sound = ' + JSON.stringify(sound) + '\n';
}
function decode(type, text) {
  const prefix = '# ' + type + (type==='DELAYLAB'?' 2':' 1') + '\nlet sound = ';
  if (text.length > 8192 || !text.startsWith(prefix)) throw Error(type);
  const a = JSON.parse(text.slice(prefix.length));
  if(!Array.isArray(a)) throw Error(type);
  if(type==='LOOPLAB') {
    const {params}=W.S88.INSERT_TYPES.find(d=>d.name===type);
    if(a.length===32) a.push(0,0,0,0);
    if(a.length!==loopFields.length) throw Error(type);
    const values={};
    loopFields.forEach((k,i)=>{
      const {min,max}=params[k];
      if(!Number.isFinite(a[i]) || a[i]<min || a[i]>max || (params[k].list && !Number.isInteger(a[i]))) throw Error(type);
      values[k]=a[i];
    });
    return {type,values};
  }
  const spec=W.S88.LABS[type];
  const rows=type==='BEATLAB' && Array.isArray(a?.at(-1))?a.pop():[];
  // Version 2 before per-tap color ended at Scatter, optionally followed by four clocks.
  if(type==='DELAYLAB') {
    const end=2+tapColourStart(spec.matrix);
    if(a.length===end || a.length===end+4) a.splice(end,0,...Array(spec.count).fill(0));
  }
  if(rows.length>8 || !rows.every(s=>typeof s==='string' && s.length<=480)) throw Error(type);
  const ir=type==='VERBLAB' && Array.isArray(a) && typeof a.at(-1)==='string' ? a.pop() : '';
  if(ir.length>64) throw Error(type);
  if (type!=='DELAYLAB' && a.length===spec.matrix+98)
    a.push(...spec.fields.slice(spec.matrix+96).map(q=>q[2]));
  const labClock=Array.isArray(a) && a.length===spec.fields.length+6 ? a.splice(-4) : [0,0,0,0];
  if (!labClock.every(v=>Number.isInteger(v) && v>=0 && v<16384 && (v&7)<=4 && ((v>>3)&7)<=4)) throw Error(type);
  if (!Array.isArray(a) || a.length !== W.S88.LABS[type].fields.length + 2 ||
      !a.every(v => Number.isFinite(v) && v >= 0 && v <= 100) || ![0, 1].includes(a[1])) throw Error(type);
  return { type, mix: a[0], on: a[1], p: a.slice(2), labClock, ...(type==='BEATLAB'?{rows}:{}), ...(type==='VERBLAB'?{ir}:{}) };
}
/**
 * @typedef {{name:string,value:string}} SavedSound
 * @param {string} type
 * @returns {SavedSound[]}
 */
function savedSounds(type) {
  let entries;
  try { entries=JSON.parse(localStorage.getItem('s88.labs.'+type) || '[]'); } catch { return []; }
  return Array.isArray(entries)?entries.filter(e=>typeof e?.name==='string' && typeof e.value==='string'):[];
}

// Reading the shelf never changes storage or the insert. Only the board adds
// management commands. The console steps through the same sounds in order.
/**
 * @param {string} type
 * @param {{lab:{matrix:number},params:object[]}} sheet
 * @param {(p:number[],value:object)=>void} [recall]
 * @param {SavedSound[]} [entries]
 * @param {object} [ctx]
 */
function presetBank(type,sheet,recall,entries=savedSounds(type),ctx) {
  const bank=type==='LOOPLAB'?loopPresets(ctx):presetItems(sheet,recall);
  if(type!=='LOOPLAB') for(const {name,about,insert} of W.S88L?.presets?.inserts || []) {
    if(insert?.type!==type || !Array.isArray(insert.p)) continue;
    const sound=type==='DELAYLAB' && insert.p.length===tapColourStart(sheet.lab.matrix)
      ? W.S88.insert(insert) : type==='VERBLAB'?{...insert,ir:insert.ir||''}:insert;
    if(sound.p.length===sheet.params.length)
      bank.push({...sound,about,folder:'library',label:name,go:()=>recall?.(sound.p.slice(),sound)});
  }
  for(const entry of entries) {
    let value;
    try { value=decode(type,entry.value); } catch { continue; }
    const item='p' in value?{...value,go:()=>recall?.(value.p.slice(),value)}:loopItem(ctx,value.values);
    bank.push({...item,owner:entry,folder:'saved',label:entry.name});
  }
  const labels=new Set();
  for(const item of bank) {
    const base=item.label;
    let n=1;
    while(labels.has(item.label)) item.label=base+' '+(++n);
    labels.add(item.label);
  }
  return bank;
}
function library(ctx, status, refresh=()=>{}) {
  const type = ctx.x().type, id = 's88.labs.' + type;
  const entries=savedSounds(type);
  /** @param {SavedSound[]} next */
  const save = next => {
    try { localStorage.setItem(id, JSON.stringify(next)); status(''); refresh(); ctx.refresh(); }
    catch { status(msg('failed')); }
  };
  /** @param {string} value @param {SavedSound} [replacing] */
  const naming = (value, replacing) => {
    const name = W.prompt(msg(replacing ? 'rename' : 'save'), replacing?.name || '')?.trim().slice(0, 28);
    if (!name || entries.some(e => e.name === name)) return;
    save([...entries.filter(e => e !== replacing), { name, value }]);
  };
  /** @param {string} text */
  const load = text => {
    try {
      const value=decode(type,text);
      if(!('p' in value)) loopItem(ctx,value.values).go();
      else ctx.recall(value.p,value);
    }
    catch { status(msg('failed')); }
  };
  const current = () => encode({ type, rows:ctx.x().rows, ir:ctx.x().ir, labClock:ctx.x().labClock, p: ctx.full(), mix: ctx.x().mix ?? 100, on: ctx.x().on ?? 1 });
  return [{ action:'save',label: msg('save'), go: () => naming(current()) },
    { action:'export',label: msg('export'), go() {
      const a = document.createElement('a');
      a.download = type.toLowerCase() + '.spl'; a.href = URL.createObjectURL(new Blob([current()], { type: 'text/plain' }));
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } },
    { action:'import',label: msg('import'), go() {
      const file = document.createElement('input'); file.type = 'file'; file.accept = '.spl';
      file.onchange = async () => { const f = file.files[0]; if (f) load(f.size <= 8192 ? await f.text() : ''); };
      file.click();
    } }, ...presetBank(type,ctx.sheet,ctx.recall,entries,ctx).flatMap(item=>{
      const e=item.owner;
      if(!e) return [item];
      return [item,
      { owner:e,action:'rename',label: msg('rename') + ' · ' + e.name, go: () => naming(e.value, e) },
      { owner:e,action:'delete',label: msg('delete') + ' · ' + e.name, go: () => { if (W.confirm(msg('delete-ask'))) save(entries.filter(q => q !== e)); } }];
    })];
}

// A grip keeps the inverse of the very scale that placed it. Snapshot that
// inverse on pointerdown: neither the engine clock nor a repaint can move it.
let gesture=0;
const unit=(/** @type {number} */ x)=>clamp(x,0,1), tau=2*Math.PI;
const round=(/** @type {number} */ x)=>Math.round(x*100)/100;
/** Conservative measured width (px) for SVG text labels across monospace and sans fonts.
 * @param {string | number} str @param {number} [size] @param {number} [tracking] */
function measureText(str, size = 9.5, tracking = 0) {
  const text = String(str ?? '');
  let em = 0, count = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) || 0;
    em += cp > 0x2e7f ? 1.05 : /[WMwm%∞—–]/.test(ch) ? 0.85 : /[A-Z0-9+−×°♩]/.test(ch) ? 0.72 : 0.62;
    count++;
  }
  return (em + Math.max(0, count - 1) * tracking) * size;
}
function shape(face) {
  const {sheet,small}=face, {kind,count,stride,matrix,orders}=sheet.lab;
  const handles=[], maps=new Map(), home=new Map(), keys=i=>9+stride*i;
  let addAt, last, when=0, levels, spectrum, singing=[], previous='', pianoBase=48;
  const bank=face.waves || waveBank(sheet.lab,()=>face.clocks?.()||[],()=>face.bpm?.()||120,face.place?.t);
  /** @type {number[]|null} */ let held=null;
  /** @type {number[]|null} */ let shown=null;
  let staticCache=null, stale=null, prior=null, interval=0;
  const smooth=new Map();
  const quiet=W.matchMedia?.('(prefers-reduced-motion: reduce)');

  /** @param {number} k @param {string} role @param {number|null} [part] */
  function handle(k,role,part=null) {
    const name=role+k, max=role==='level'?150:100;
    const limit=(/** @type {number} */ v)=>clamp(v,0,max);
    handles.push({k,role,part,bind(e,el) {
      e.tabIndex=0;
      e.setAttribute('role','slider');
      e.setAttribute('aria-valuemin','0');
      e.setAttribute('aria-valuemax',String(max));
      e.setAttribute('aria-label',sheet.params[k].label);
      if(role==='x' && (kind!=='modulation'||motionAxes[Math.round(face.p()[k-2]*.12)].includes(3)))
        e.setAttribute('data-song-y',face.id+'.p.'+(k+1));
      e.sees=()=>{
        const m=maps.get(name),p=face.p();
        if(!m) return;
        const q=field({sheet,full:face.p,x:()=>({p})},k);
        const pair=m.pair;
        e.dataset.axis=m.axis;
        if(kind==='modulation') e.dataset.reverse='1';
        if(pair) e.dataset.songY=face.id+'.p.'+(k+1);
        else delete e.dataset.songY;
        e.setAttribute('aria-label',(part==null||kind==='loop'?'':(part+1)+' · ')+q.label+
          (pair?(kind==='modulation'?' ↕ ':' ↔ ')+field({sheet,full:face.p,x:()=>({p})},k+1).label+(kind==='modulation'?' ↔':' ↕'):''));
        e.setAttribute('aria-valuenow',String(round(p[k])));
        e.setAttribute('aria-valuetext',face.value(k,p[k])+(pair?' · '+face.value(k+1,p[k+1]):''));
        e.style.zIndex=part!=null && face.selected()===part?'1':'';
      };
      const edit=(values,id)=>{
        for(const [j,v] of values.entries()) if(Number.isFinite(v) && face.p()[k+j]!==limit(v))
          face.put(k+j,limit(v),id);
      };
      e.addEventListener('keydown',ev=>{
        const dx=Number(ev.key==='ArrowRight')-Number(ev.key==='ArrowLeft');
        const dy=Number(ev.key==='ArrowUp')-Number(ev.key==='ArrowDown');
        const p=face.p(), step=ev.shiftKey ? .1 : 1, id='point-key'+(++gesture);
        if(ev.key==='Delete' && part!=null && kind!=='loop') face.put(keys(part),0,id);
        else if(ev.key==='Home'||ev.key==='End') edit([ev.key==='End'?max:0],id);
        else if(dx || dy) edit(maps.get(name).pair?kind==='modulation'?[p[k]+dy*step,p[k+1]+dx*step]:[p[k]+dx*step,p[k+1]+dy*step]:[p[k]+(dx||dy)*step],id);
        else return;
        ev.preventDefault(); ev.stopPropagation(); face.done();
      });
      e.addEventListener('dblclick',()=>{
        const id='point-reset'+(++gesture);
        if(part!=null && (kind==='delay'||kind==='eq')) face.put(keys(part),0,id);
        else edit(sequence(maps.get(name).pair?2:1).map(j=>field({sheet,full:face.p},k+j).def),id);
        face.done();
      });
      const begin=(/** @type {PointerEvent} */ ev,ring=false)=>{
        const m=(ring?home:maps).get(name);
        if(ev.button || !m) return;
        ev.preventDefault(); ev.stopPropagation(); e.focus({preventScroll:true});
        const zoom=el.getBoundingClientRect().width/el.offsetWidth||1;
        const id='point'+(++gesture), start=face.p().slice(k,k+(m.pair?2:1));
        const frozen=(ring?face.p():shown||face.p()).slice();
        const origin=m.move(0,0);
        const end=()=>{held=null;face.done();};
        if(W.S88Hold.start(ev,{
          move(q) {
            const scale=(q.shiftKey ? .2 : 1)/zoom;
            /** @type {number[]} */
            const values=m.move((q.clientX-ev.clientX)*scale,(ev.clientY-q.clientY)*scale);
            // Keep the offset under the finger. Only the distance travelled
            // changes the song, including on a nonlinear scale.
            edit(values.map((v,j)=>{
              const delta=limit(v)-limit(origin[j]);
              frozen[k+j]=limit(v);
              return start[j]+delta;
            }),id);
            for(let j=0;j<values.length;j++) if(ring || Math.abs(start[j]-origin[j])<.00001)
              frozen[k+j]=face.p()[k+j];
          },
          end,cancel(){edit(start,id);end();}
        })) held=frozen;
      };
      e.addEventListener('pointerdown',(/** @type {PointerEvent} */ ev)=>begin(ev));
      e.takeRing=(/** @type {PointerEvent} */ ev)=>begin(ev,true);
    }});
  }
  switch(kind) {
    case 'loop': for(const i of decks) {handle(i*12+5,'level',i);handles.push(loopHandle(i));} break;
    case 'space': for(const k of [2,0,5,6,3,52]) handle(k,'edge'); break;
    case 'dynamics': handle(0,'threshold');handle(1,'ratio');break;
    case 'drive': handle(0,'drive');handle(2,'bite');break;
    case 'pitch': handle(2,'speed');handle(213,'note');break;
    case 'beat': handle(2,'chance');for(const i of sequence(32)) handle(185+i,'cut');break;
    default:
      for(const i of sequence(count)) {
        handle(keys(i)+2,'x',i);
        if(kind==='eq') for(const role of ['low','high']) handle(keys(i)+4,role,i);
      }
  }

  const motionStroke=(/** @type {string} */ id)=>{
    const i=partAt(sheet.lab,handles.find(h=>h.role+h.k===id)?.k);
    return i<0?'':' stroke="'+ink(i).color+'"';
  };
  function mount(el) {
    if(small) return;
    el.style.touchAction='pan-y';
    let hit=false;
    el.addEventListener('pointerdown',ev=>{
      const piece=ev.target.closest('[data-piece]');
      hit=!!piece || !!ev.target.closest('.fs-grip, .fs-home');
      if(piece && !ev.button) face.choose(Number(piece.dataset.piece));
    },true);
    el.addEventListener('click',ev=>{
      if(hit || ev.detail>1 || ev.target.closest('.fs-grip, .fs-home')) return;
      if(!addAt) return;
      const r=el.getBoundingClientRect(),z=r.width/el.offsetWidth||1;
      addAt((ev.clientX-r.left)/z,(ev.clientY-r.top)/z);
    });
  }
  function hear(type,d) {
    if(type==='level') levels=[Math.max(...d.in),Math.max(...d.out)];
    if(type==='spectrum') spectrum=[d.in.slice(),d.out.slice()];
    if(type==='pitch') {
      for(let i=0;i<d.heard.length;i+=4) singing.push([d.heard[i],d.given[i]]);
      singing=singing.slice(-400);
    }
  }
  function mark(marks,at,k,role,x,y,axis,form,move,localX=x,localY=y) {
    const id=role+k;
    at[id]=[x,y];
    maps.set(id,{axis,pair:axis==='xy',move});
    const shapes={
      dot:'M-4.8 0a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0-9.6 0M-.9 0a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0-1.8 0',
      peak:'M-5.5 4L0-5 5.5 4Z', foot:'M-5.5-4L0 5 5.5-4Z',
      edge:'M-3-5a3 3 0 0 1 6 0V5a3 3 0 0 1-6 0Z', flat:'M-5-3H5a3 3 0 0 1 0 6H-5a3 3 0 0 1 0-6Z',
      diamond:'M-5.5 0L0-5.5 5.5 0 0 5.5Z', cap:'M-4-3H4a3 3 0 0 1 0 6H-4a3 3 0 0 1 0-6Z',
      left:'M4-5L-4.5 0 4 5Z',right:'M-4-5L4.5 0-4 5Z',
      seam:'M-4.5-7H4.5L1.6-2V7H-1.6V-2Z', square:'M-4.5-4.5H4.5V4.5H-4.5Z'
    };
    const index=partAt(sheet.lab,k);
    const atPoint='data-fields="'+k+(axis==='xy'?' '+(k+1):'')+'" transform="translate('+localX+' '+localY+')" class="lab-grip"';
    if(index>=0) {
      const {color,form}=ink(index);
      const badge=['M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0','M-10-9H10V9H-10Z',
        'M-11 0L-7-9H7L11 0 7 9H-7Z','M-8-9H11L8 9H-11Z'][form];
      marks.push('<g class="part-mark" style="--f:'+color+'"><path '+atPoint+' d="'+badge+'"/>'+
        '<text x="'+localX+'" y="'+round(localY+3.6)+'" text-anchor="middle">'+(index+1)+'</text></g>');
      return;
    }
    // A common thumb and centre pin for free movement, short ribs for constrained axes.
    const thumb=axis==='xy'?'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0':shapes[form];
    const detail=axis==='xy'?'M-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0':
      form==='edge'?'M0-3v6':form==='flat'||form==='cap'?'M-3 0h6':'';
    marks.push('<path '+atPoint+' d="'+thumb+'Z"/>'+
      (detail?'<path transform="translate('+localX+' '+localY+')" class="lab-pin" d="'+detail+'"/>':''));
  }
  /** @type {{key:string,ring:number[],d:string}[]} */
  const contours=[];
  function loopHandle(/** @type {number} */ i) {
    const k=12*i+1,name='length'+k;
    return {k,role:'length',part:i,bind(e,el) {
      e.tabIndex=0;
      e.setAttribute('role','slider');
      e.setAttribute('aria-label','ABCD'[i]+' · '+loopText('length'));
      e.setAttribute('aria-valuemin','1');
      const max=()=>loopLimit(face.bpm?.());
      const locked=()=>!!loopReadings(face.place)[i]?.state;
      e.sees=()=>{
        e.setAttribute('aria-valuemax',String(max()));
        const n=Math.min(max(),face.p()[k]);
        e.setAttribute('aria-valuenow',String(n));
        e.setAttribute('aria-valuetext',loopTime(n,4*(face.bar?.()||4)));
      };
      const put=(/** @type {number} */ n,/** @type {string} */ id)=>{
        const steps=clamp(n,1,max());
        if(!locked() && steps!==face.p()[k]) face.put(k,steps,id);
      };
      e.addEventListener('keydown',ev=>{
        const step=ev.shiftKey||ev.altKey?1:4, n=Math.min(max(),face.p()[k]);
        const next={ArrowLeft:n-step,ArrowDown:n-step,ArrowRight:n+step,ArrowUp:n+step,Home:1,End:max()}[ev.key];
        if(next==null || locked()) return;
        ev.preventDefault();ev.stopPropagation();
        put(next,'dial'+(++gesture));face.done();
      });
      e.addEventListener('dblclick',()=>{put(16,'dial'+(++gesture));face.done();});
      e.addEventListener('pointerdown',ev=>{
        const c=maps.get(name);
        if(ev.button || !c || locked()) return;
        ev.preventDefault();ev.stopPropagation();e.focus({preventScroll:true});
        const rect=el.getBoundingClientRect(),z=rect.width/el.offsetWidth||1;
        const angle=q=>Math.atan2(q.clientX-rect.left-z*c.x,rect.top+z*c.y-q.clientY);
        const start=Math.min(max(),face.p()[k]), id='dial'+(++gesture);
        let raw=start,last=angle(ev),time=ev.timeStamp;
        W.S88Hold.start(ev,{
          move(q) {
            const a=angle(q), delta=Math.atan2(Math.sin(a-last),Math.cos(a-last))*64/tau;
            const fine=q.shiftKey || q.altKey || Math.abs(delta)<.018*(q.timeStamp-time);
            raw=clamp(raw+delta,1,max());
            last=a;time=q.timeStamp;
            put(fine?Math.round(raw):4*Math.round(raw/4),id);
          },
          end:face.done,cancel(){put(start,id);face.done();}
        });
      });
    }};
  }
  function loops(/** @type {number} */ width,/** @type {number} */ height,p) {
    const selected=face.selected?.()??0, live=loopReadings(face.place);
    const running=!!W.S88.transport?.playing, picture=loopPicture(face.place);
    const w=width/(small?4:2), h=height/(small?1:2),out=[];
    /** @type {Record<string,number[]>} */
    const at={};
    maps.clear();
    for(const i of decks) {
      const k=12*i,x=small?w*i:w*(i%2),y=small?0:h*Math.floor(i/2);
      const [,length,machine,,,,reverse,freeze]=p.slice(k,k+8);
      const {state,pass,head,peak}=live[i];
      const steps=state?length:Math.min(length,loopLimit(face.bpm?.()));
      const cx=small?w/2:(w+48)/2,cy=small?h/2:(h-68)/2;
      const r=Math.max(2,Math.min(w-(small?2:60),cy*2-(small?2:10))*.39);
      /** @param {number} t @returns {[number,number]} */
      const point=(t,d=r)=>[round(cx+d*Math.sin(t*tau)),round(cy-d*Math.cos(t*tau))];
      const fields=[...sequence(12).map(j=>k+j),48+i].join(' ');
      out.push('<g data-piece="'+i+'" data-fields="'+fields+'" class="lab-piece'+(!small&&i===selected?' chosen':'')+
        '" style="'+ink(i).style+'" transform="translate('+round(x)+' '+round(y)+')">');
      if(!small) out.push('<rect class="fs-floor lab-frame" x="2" y="2" width="'+(w-4)+'" height="'+(h-4)+'" rx="8" fill="var(--f)" fill-opacity="'+
        (i===selected?.07:.015)+'" stroke="var(--f)" stroke-opacity="'+(i===selected?1:.2)+'"/>');
      const path=(/** @type {string} */ d,opacity=1,weight=1)=>out.push('<path class="fs-out" d="'+d+'" opacity="'+opacity+
        '" style="stroke-width:'+weight+'"/>');
      const circle='M'+point(0).join(' ')+'a'+r+' '+r+' 0 1 1 0 '+2*r+'a'+r+' '+r+' 0 1 1 0 '+(-2*r);
      path(circle,state===5?.3:.65);
      if(!small) {
        path(sequence(Math.round(steps)).map(j=>{
          const t=j/steps;
          return 'M'+point(t,r+1).join(' ')+'L'+point(t,r+(j%4?3:6)).join(' ');
        }).join(''),.55);
        const d=[glyphs.clean,glyphs['loop-digital'],glyphs.tape,glyphs.room,glyphs['loop-film'],glyphs['loop-disc']][machine];
        if(d) out.push('<path d="'+d+'" transform="translate('+(cx-8)+' '+(cy-8)+')" stroke="var(--f)" stroke-width="1.5" stroke-linecap="round"/>');
        const end=w-8;
        out.push('<text x="'+end+'" y="16" text-anchor="end">'+loopTime(steps,4*(face.bar?.()||4))+(reverse?' ←':' →')+'</text>');
        if(freeze) path('M60 8v12m-5-9 10 6m-10 0 10-6',1,1.7);
        if(pass) out.push('<text x="'+end+'" y="'+(h-77)+'" text-anchor="end">×'+pass+'</text>');
        if(!state) {
          const [a,b]=point(steps/64),name='length'+(k+1);
          at[name]=[x+a,y+b];maps.set(name,{x:x+cx,y:y+cy});
          out.push('<circle class="lab-grip" data-fields="'+(k+1)+'" cx="'+a+'" cy="'+b+'" r="6"/>');
        }
      }
      // One packed stereo peak per bin. Left extends outward, right inward.
      const index=3+2*i,ring=picture?.[index+1];
      if(Array.isArray(ring) && state && state!==5) {
        const key=[w,h,picture[index]].join();
        let contour=contours[i];
        if(contour?.key!==key || contour.ring!==ring) {
          const d=ring.map((v,j)=>{
            if(!v) return '';
            return 'M'+point(j/192,r*(1-(v>>8)/450)).join(' ')+'L'+point(j/192,r*(1+(v&255)/650)).join(' ');
          }).join('');
          contours[i]=contour={key,ring,d};
        }
        if(contour.d) path(contour.d,state===4?.5:1,Math.max(1,r*tau/192));
      }
      if(running && state>=1 && state<=3) {
        const t=quiet?.matches?0:head;
        if(state!==2) out.push('<path d="'+circle+'" pathLength="1" stroke="#d63619" stroke-width="3" stroke-dasharray="'+t+' 1"/>');
        if(state===3) out.push('<path d="'+circle+'" transform="translate('+cx+' '+cy+') scale(.84) translate('+(-cx)+' '+(-cy)+')" pathLength="1" stroke="#d63619" stroke-width="2" stroke-dasharray="'+t+' 1"/>');
        const [px,py]=point(reverse&&state!==1?1-t:t);
        out.push('<circle cx="'+px+'" cy="'+py+'" r="'+(small?2:round(4+3*unit(peak)))+
          '" fill="'+(state===2?'#182829':'#d63619')+'" stroke="white" stroke-width="1.5"/>');
      } else if(!small && (state===4||state===2)) path('M58 '+(cy-5)+'v10m6-10v10',1,3);
      if(!small) {
        const span=w-82, gx=58+span*p[k+5]/150, gy=h-61;
        path('M58 '+gy+'H'+round(gx),1,2);
        mark(out,at,k+5,'level',x+gx,y+gy,'x','edge',dx=>[p[k+5]+150*dx/span],gx,gy);
      }
      out.push('</g>');
    }
    if(!small) out.push('<path class="fs-out" data-fields="mix" d="M4 '+(height-3)+'h'+round((width-8)*(face.mix?.()??100)/100)+'"/>');
    return {base:'',ink:out.join(''),at,word:W.S88FxShapes.insertRow(face.place,71)?'live':'settings',text:''};
  }
  /** @param {number} width @param {number} height @param {string} word */
  function look(width,height,word) {
    const set=face.p(), chosen=face.selected?.()??0;
    const now=performance.now(), still=small||quiet?.matches||face.enabled?.()===false;
    const limit=(k,v)=>clamp(v,sheet.params[k]?.min??0,sheet.params[k]?.max??100);
    const mix=(face.mix?.()??100)/100;
    const row=!still && word==='live' && W.S88FxShapes.insertRow(face.place);
    const fresh=row!==last;
    if(fresh) {
      interval=now-when;
      prior=interval>0 && interval<250?last:null;
      last=row; when=now; stale=null;
    }
    const live=row && now-when<250 && row.length===sheet.params.length+19 && (kind==='beat'||kind==='loop'||row.at(-1)===count)?row:null;
    const bpm=face.bpm?.()||120, bar=face.bar?.()||4;
    const rowsVal=kind==='beat'?(face.rows?.()||[]):null;
    const cutVal=kind==='beat'?(face.cut?.()??1):0;
    const seedVal=kind==='beat'?(face.song?.()?.seed||0):0;
    const tuningSong=kind==='pitch'?(face.song?.()||W.S88.song):null;
    const pitchKey=tuningSong?[face.track?.(),face.key?.(),tuningSong.ref,tuningSong.tuning,tuningSong.key,tuningSong.scale]:null;
    const staticKey=JSON.stringify([width,height,!!small,set,mix,bpm,bar,chosen,cutVal,rowsVal,seedVal,pitchKey,face.trigger?.(),face.clocks?.(),W.S88L10n?.lang?.()||'']);
    const song=face.song?.(), lanes=W.S88.lanesPlayed;
    if(!staticCache || staticCache.key!==staticKey || staticCache.song!==song || staticCache.lanes!==lanes) {
      if(previous!==staticKey) {spectrum=null;singing=[];previous=staticKey;}
      if(staticCache && staticCache.settings!==JSON.stringify(set) && !fresh) {
        stale=row; prior=null;
      }
      const {plan,spans}=matrixPlan(sheet.lab,set), external=new Map();
      for(const k of face.destinations?.()||[]) {
        const m=face.motion(k);
        if(m) external.set(k,m);
      }
      const ranges=new Map();
      const routed=new Set([...spans.keys(),...external.keys()]);
      for(const k of smooth.keys()) if(!routed.has(k)) smooth.delete(k);
      for(const k of routed) {
        const v=k==='mix'?mix*100:set[k], [down,up]=spans.get(k)||[0,0];
        const [lo,hi]=external.get(k)?.far(v)||[v,v];
        ranges.set(k,[limit(k,lo+down),limit(k,hi+up)]);
      }
      const draw=kind==='loop'?(/** @type {number[]} */ p)=>loops(width,height,p):plot(width,height,set,chosen,bpm,bar,rowsVal,cutVal,seedVal);
      const fixed=draw(set,mix);
      home.clear();
      for(const [id,m] of maps) home.set(id,m);
      /** @type {Record<string,number[]>} */ const rest={};
      const reach=[];
      // Project the extremes with the same scales as the actual drawing.
      for(const [k,limits] of ranges) {
        if(k==='mix') continue;
        const axes=handles.filter(h=>h.k===k || h.k+1===k && home.get(h.role+h.k)?.pair);
        if(!axes.length && ![0,1,2,3].includes(k)) continue;
        const ends=limits.map((/** @type {number} */ v)=>{const p=set.slice();p[k]=v;return draw(p,mix,true).at;});
        for(const id of Object.keys(fixed.at)) {
          const a=ends[0][id], b=ends[1][id];
          if(!a||!b || a[0]===b[0] && a[1]===b[1] && !axes.some(h=>h.role+h.k===id)) continue;
          rest[id]=fixed.at[id];
          reach.push('<path'+motionStroke(id)+' d="M'+a.join(' ')+'L'+b.join(' ')+'"/>');
        }
      }
      if(ranges.size) draw(set,mix);
      staticCache={key:staticKey,settings:JSON.stringify(set),song,lanes,draw,fixed,plan,external,rest,reach:reach.join(''),last:null};
    }
    const cache=staticCache, {plan,external,fixed,draw}=cache;
    const values=set.slice(), offsets=new Map(), sources=new Map();
    values.mix=mix*100;
    active=!still && (plan.length>0 || !!(word==='live' && levels?.some(v=>v>-60)));
    if(!still && !held) {
      for(const [k,m] of external) {
        const v=m.now(now,true);
        if(v!=null) { values[k]=limit(k,v); active=true; }
      }
      const sample=(/** @type {number} */ n)=>{
        if(!sources.has(n)) sources.set(n,bank.read(n,now,bank.source(n,values)).value);
        return sources.get(n);
      };
      for(const {r,src,via,to} of plan) {
        const scale=!via?1:via<=4?(1+sample(via))/2:sample(via);
        const amount=clamp(2*values[r+2]-100+(offsets.get(r+2)||0),-100,100);
        offsets.set(to,(offsets.get(to)||0)+sample(src)*scale*amount);
      }
      for(const [k,v] of offsets) values[k]=limit(k,values[k]+v);
      if(live && live!==stale) {
        values.mix=live[2];
        const fraction=clamp((now-when)/clamp(interval,16,100),0,1);
        for(let k=0;k<set.length;k++) {
          const read=(/** @type {number[]} */ r)=>position(sheet,r,k)??(kind==='loop'||external.has(k)?r[k+3]:undefined);
          const v=read(live), old=prior && read(prior);
          if(Number.isFinite(v)) values[k]=Number.isFinite(old)?old+(v-old)*fraction:v;
        }
        if(kind==='filter'||kind==='drive') values[0]+=live.at(-4)*(values[3]-50)*(kind==='drive'?.5:8/Math.log2(1000));
        if(kind==='eq' && values[1]) for(let i=0;i<count;i++) values[keys(i)+3]+=live.at(i-12)*5000/36/values[1];
      }
      // A report owns the drawing while it is fresh. Cross the clock
      // boundary at the last painted position, then drop the correction.
      if(W.S88ModLive?.handoff) for(const k of new Set([...offsets.keys(),...external.keys()])) {
        if(!smooth.has(k)) smooth.set(k,W.S88ModLive.handoff());
        values[k]=smooth.get(k)(now,values[k],!!live && live!==stale);
      }
    }
    shown=held||values;
    const amount=values.mix/100;
    const changed=amount!==mix||shown.some((v,k)=>v!==set[k]);
    if(!changed && cache.last) {
      maps.clear();
      for(const [id,m] of home) maps.set(id,m);
    }
    const scene=kind==='loop'||changed?draw(shown,amount):fixed;
    cache.last=changed;
    const rest={...cache.rest}, rings=[];
    for(const id of Object.keys(scene.at)) {
      const a=fixed.at[id], b=scene.at[id];
      if(!a || !rest[id] && (held||a[0]===b[0] && a[1]===b[1])) continue;
      rest[id]=a;
      const stroke=motionStroke(id);
      rings.push('<circle'+stroke+' cx="'+a[0]+'" cy="'+a[1]+'" r="'+(stroke?11:6)+'"/>');
      if(!still) rings.push('<path'+stroke+' d="M'+a.join(' ')+'L'+b.join(' ')+'"/>');
    }
    const base=scene.base+(cache.reach?'<g class="lab-reach">'+cache.reach+'</g>':'');
    const ink=(rings.length?'<g class="lab-home">'+rings.join('')+'</g>':'')+scene.ink;
    /** @type {string[]} */ const lo=[];
    for(const task of scene.tasks||[]) task(live,lo,word);
    const overlay=scene.live||lo.join('');
    return {html:base+ink+overlay,base,ink,live:overlay,rest,at:scene.at,word:scene.word||(live?'live':'settings'),text:''};
  }
  // The rulers and frame stay mounted. Only the response and the signal
  // traces change. The same functions draw a hand edit and a moving value.
  /** @param {number} width @param {number} height @param {number} chosen @param {number} bpm @param {number} bar
   * @param {string[]|null} rowsVal @param {number} cutVal @param {number} seedVal */
  function plot(width,height,set,chosen,bpm,bar,rowsVal,cutVal,seedVal) {
      let p=set, mixVal=1, projecting=false;
      const val=(/** @type {number} */ k)=>W.S88FxShapes.real(sheet.params[k],p[k]);
      const norm=(/** @type {number} */ k)=>p[k]*.01;
      /** @type {string[]} */ let out=[];
      /** @type {string[]} */ let marks=[];
      let at={};
      /** @type {Array<(lv: number[] | null, lo: string[], wd: string) => void>} */
      let liveTasks=[];
      let base='';
      /** @param {()=>void} draw */
      const grid=draw=>{
        if(base) return;
        const layer=out;
        out=[];
        draw();
        base=out.join('');
        out=layer;
      };
      // Keep the dB labels clear of the input meter and leave a
      // separate column for Out beyond the final frequency tick.
      const X0=small?2:['filter','eq','dynamics'].includes(kind)?58:42;
      let Y0=small?2:24;
      const w=Math.max(1,width-X0-(small?2:kind==='filter'?46:28));
      let h=Math.max(1,height-Y0-(small?2:36));
      // (the height under a head of two lines, known before the head is drawn: what is square is measured by it)
      const clear=small?h:h-14;
      let stacked=false;
      const X=(/** @type {number} */ u)=>round(X0+w*u),Y=(/** @type {number} */ v)=>round(Y0+h*(1-v));
      const point=(/** @type {number} */ u,/** @type {number} */ v)=>X(u)+' '+Y(v);
      const seq=order(kind==='delay'?4:count,Math.round(norm(matrix-1)*orders));
      const parts=(kind==='delay'?sequence(count):seq).map(keys).filter(k=>val(k)>0);
      /** @param {string} id */
      const paramIndex=id=>sheet.params.findIndex((/** @type {{ id: string }} */ q)=>q.id===id);
      const safeIdx=count<=4?paramIndex('SAFE'):-1;
      const evenIdx=count<=4 && kind!=='dynamics'?paramIndex('EVEN'):-1;
      const safeOn=safeIdx>=0 && p[safeIdx]>=50;
      const evenOn=evenIdx>=0 && p[evenIdx]>=50;
      const safeText=msg('disp-safe'), evenText=msg('disp-even');
      const safeW=Math.max(26,Math.ceil(measureText(safeText,8.5,.05))+8);
      const evenW=Math.max(26,Math.ceil(measureText(evenText,8.5,.05))+8);
      const badgeShift=(safeOn?safeW+4:0)+(evenOn?evenW+4:0);
      /** @param {number} hz */
      const fmtHz=hz=>hz>=1000?+(hz/1000).toFixed(hz>=10000?0:1)+'k':Math.round(hz)+' Hz';
      /** @param {number} sec */
      const fmtTime=sec=>sec<1?Math.round(sec*1000)+' ms':+sec.toFixed(sec>=10?0:1)+' s';
      /** @param {number} d */
      const fmtDb=d=>(d>0.05?'+':d<-0.05?'−':'')+Math.abs(d).toFixed(Math.abs(d)>=10?0:1)+' dB';
      /** @param {number} x @param {number} y @param {number} rw @param {number} rh */
      const rect=(x,y,rw,rh,cls='fs-grid',a=1)=>{
        if(rw>0 && rh>0) out.push('<rect class="'+cls+'" x="'+round(x)+'" y="'+round(y)+'" width="'+round(rw)+'" height="'+round(rh)+'"'+(a<1?' opacity="'+round(a)+'"':'')+'/>');
      };
      /** @param {string} d @param {string} [cls] @param {number} [opacity] */
      const path=(d,cls='fs-in',opacity=1)=>out.push('<path class="'+cls+'" opacity="'+opacity+'" d="'+d+'"/>');
      /** @param {number} u @param {number} v @param {number} x @param {number} y @param {string} [cls] @param {number} [a] */
      const line=(u,v,x,y,cls='fs-rule',a=1)=>path('M'+point(u,v)+'L'+point(x,y),cls,a);
      /** @param {string} d @param {number} a @param {string} [c] */
      const fill=(d,a,c='var(--f)')=>out.push('<path style="fill:'+c+'" opacity="'+a+'" d="'+d+'Z"/>');
      /** @param {number} x @param {number} y @param {number} dx @param {number} dy @param {number} a @param {string} [c] */
      const box=(x,y,dx,dy,a,c='var(--f)')=>fill('M'+point(x,y)+'h'+round(dx*w)+'v'+round(-dy*h)+'h'+round(-dx*w),a,c);
      const fieldFrame=(u0=0,v0=0,u1=1,v1=1)=>{
        if(small) return;
        const x0=X(u0), y0=Y(v1), fw=(u1-u0)*w, fh=(v1-v0)*h;
        rect(x0,y0,fw,fh,'fs-grid lab-field');
        path('M'+round(x0)+' '+round(y0)+'h'+round(fw)+'v'+round(fh)+'h'+round(-fw)+'Z','fs-floor lab-frame');
      };
      /** @param {(t: number) => number} fn @param {number} [n] @param {number} [lo] @param {number} [hi] @param {number[]} [extra] */
      const curve=(fn,n=160,lo=0,hi=1,extra=[])=>{
        const ts=sequence(n+1).map(i=>lo+(hi-lo)*i/n);
        if(extra.length) {
          for(const e of extra) if(e>lo && e<hi) ts.push(e);
          ts.sort((a,b)=>a-b);
        }
        return ts.map((t,i)=>(i?'L':'M')+point(t,unit(fn(t)))).join('');
      };
      /** @param {number} x @param {number} y @param {string | number} t */
      const label=(x,y,t,anchor='middle',cls='')=>{
        if(!small) out.push('<text'+(cls?' class="'+cls+'"':'')+' x="'+round(x)+'" y="'+round(y)+'" text-anchor="'+anchor+'">'+t+'</text>');
      };
      const stackHeader=()=>{
        if(stacked) return;
        stacked=true;
        Y0=36;
        h=Math.max(1,height-Y0-36);
      };
      /** Fit a title + readout against measured width and active badges; abbreviate or stack to prevent overlap.
       * @param {string} title @param {string} [readout] */
      const header=(title,readout='')=>{
        if(small) return;
        const avail=Math.max(1,w-(badgeShift?badgeShift+6:0));
        const shortTitle=title.includes(' · ')?title.split(' · ')[0]:title;
        const titleW=measureText(title,9.5,.08);
        const shortW=measureText(shortTitle,9.5,.08);
        const readW=readout?measureText(readout,9.5,.01):0;
        const gap=8;
        if(!readout) {
          label(X0,14,titleW<=avail?title:shortTitle,'start','lab-hdr');
          return;
        }
        // Reserve the same height as the readout changes with the cutoff.
        const narrow=kind==='filter' && avail<240;
        if(!narrow && titleW+gap+readW<=avail) {
          label(X0,14,title,'start','lab-hdr');
          label(X0+avail,14,readout,'end','lab-read');
          return;
        }
        if(!narrow && shortTitle!==title && shortW+gap+readW<=avail) {
          label(X0,14,shortTitle,'start','lab-hdr');
          label(X0+avail,14,readout,'end','lab-read');
          return;
        }
        stackHeader();
        label(X0,12,titleW<=avail?title:shortTitle,'start','lab-hdr');
        let fitRead=readout;
        if(measureText(fitRead,9.5,.01)>w) fitRead=fitRead.replaceAll(' · ','·');
        while(fitRead.includes('·') && measureText(fitRead,9.5,.01)>w)
          fitRead=fitRead.slice(0,fitRead.lastIndexOf('·'));
        label(X0,26,fitRead,'start','lab-read');
      };
      /** @param {number} x */
      const minorX=(x,v0=0,v1=1)=>{ if(!small) line(x,v0,x,v1,'fs-grid lab-minor'); };
      /** @param {number} y */
      const minorY=(y,u0=0,u1=1)=>{ if(!small) line(u0,y,u1,y,'fs-grid lab-minor'); };
      /** @param {number} x @param {string | number} s */
      const tick=(x,s)=>{
        line(x,0,x,1,'fs-grid');
        if(!small) {
          const px=X(x), py=Y(0);
          path('M'+px+' '+py+'v3','fs-floor lab-tick');
          label(px,py+14,s);
        }
      };
      /** @param {number} y @param {string | number} s */
      const level=(y,s,zero=false)=>{
        line(0,y,1,y,zero?'fs-floor lab-zero':'fs-grid');
        if(!small) {
          const py=Y(y);
          path('M'+(X0-3)+' '+py+'h3','fs-floor lab-tick');
          label(X0-6,py+3.5,s,'end');
        }
      };
      const group=(fields,draw,part=null)=>{
        const attr=part==null?'':' data-piece="'+part+'" style="'+ink(part).style+'" class="lab-piece'+(part===chosen?' chosen':'')+'"';
        out.push('<g data-fields="'+fields.join(' ')+'"'+attr+'>');draw();out.push('</g>');
      };
      /** @param {number} i @param {()=>void} draw */
      const segment=(i,draw)=>{
        out.push('<g class="lab-segment" style="'+ink(i).style+'">');draw();out.push('</g>');
      };
      const crossover=(/** @type {number[]} */ cuts)=>cuts.slice(1).forEach((end,i)=>segment(i,()=>{
        line(cuts[i],.035,end,.035,'fs-out thin');
        if(!small) label(X((cuts[i]+end)/2),Y(.055),i+1,'middle','part-number');
      }));
      const piece=(k,draw)=>{
        const i=(k-9)/stride, fields=sequence(stride).map(j=>k+j);
        if(kind==='delay') fields.push(tapColourStart(matrix)+i);
        group(fields,draw,i);
      };
      const strong=(/** @type {number} */ k)=>keys(chosen)===k;
      const pen=(/** @type {number} */ k)=>strong(k)?'fs-out':'fs-out thin';
      /** @param {string[]} liveOut @param {number} u @param {number} v */
      const phaseAt=(liveOut,u,v,/** @type {number} */ k)=>liveOut.push('<circle cx="'+X(unit(u))+'" cy="'+Y(unit(v))+'" r="6" fill="none" stroke="'+ink((k-9)/stride).color+'" stroke-width="1.5"/>');
      /** @param {string[]} liveOut @param {string} d @param {string} [cls] @param {number} [opacity] */
      const livePath=(liveOut,d,cls='lab-live',opacity=1)=>liveOut.push('<path class="'+cls+'" opacity="'+opacity+'" d="'+d+'"/>');
      /** @param {string[]} liveOut @param {number} u @param {number} v @param {number} x @param {number} y @param {string} [cls] @param {number} [a] */
      const liveLine=(liveOut,u,v,x,y,cls='lab-live',a=1)=>livePath(liveOut,'M'+point(u,v)+'L'+point(x,y),cls,a);
      /** @param {string[]} liveOut @param {string} d @param {number} a @param {string} [c] */
      const liveFill=(liveOut,d,a,c='var(--fx-signal)')=>liveOut.push('<path style="fill:'+c+'" opacity="'+a+'" d="'+d+'Z"/>');
      // Coordinates are fractions of the axes. A positive dy always means up.
      function grip(k,role,u,v,axis,invert,form='dot') {
        if(small) return;
        const x=X(unit(u)),y=Y(unit(v));
        const settings=p;
        mark(marks,at,k,role,x,y,axis,form,(dx,dy)=>{
          // A ring and its solid handle may have different scales.
          const current=p;
          p=settings;
          const result=invert(u+dx/w,v+dy/h);
          p=current;
          return result;
        });
      }
      const add=(id,values)=>{
        const i=sequence(count).find(i=>!p[keys(i)]);
        if(i==null) return;
        const q=p.slice(),k=keys(i);
        q[k]=id;q[k+2]=clamp(values[0]);q[k+3]=clamp(values[1]);
        if(kind==='modulation') {q[k+4]=50;q[k+7]=q[k+8]=0;}
        face.recall(q);face.choose(i);
      };
      const fraction=(x,y)=>[(x-X0)/w,1-(y-Y0)/h];
      const hzX=(/** @type {number} */ hz)=>Math.log(hz/20)/Math.log(1000);
      const db=(/** @type {number} */ x)=>20*Math.log10(Math.max(.00001,x));
      const bends=n=>sequence(n).map(i=>[5,7,8][i]);
      function boundaries(n) {
        let f=0;
        return [0,...bends(n-1).map(k=>hzX(f=Math.max(f*1.259921,val(k)))),1];
      }
      function room() {
        const {beats,walls}=sheet.lab.geometry, model=val(4), sync=val(7);
        // Fixed log time with a finite origin. Even a 12 ms gap is large enough
        // to hold, and moving an endpoint cannot rescale the axis underneath it.
        const time=t=>t<=1?.68*Math.log1p(t/.025)/Math.log(41):.68+.32*Math.log(t)/Math.log(41);
        const seconds=x=>x<=.68?.025*Math.expm1(x*Math.log(41)/.68):41**((x-.68)/.32);
        const wait=sync?Math.min(1,beats[sync]*60/bpm):p[2]*.002;
        const start=time(wait),decay=Math.max(model===8?.3:0,val(0));
        const lo=hzX(val(52)),hi=hzX(val(3)),mid=(lo+hi)/2;
        const bass=model<=4 || model===7 || model===8 || model===11;
        const high=bass && model!==11;
        const lowRatio=bass?Math.max(model===8?.25:0,p[5]/50):1;
        const topRatio=high?(model===8?clamp(p[6]/50,.05,1):p[6]/50):1;
        const low=time(wait+Math.max(.04,decay*lowRatio)),top=time(wait+Math.max(.04,decay*topRatio)),end=time(wait+decay);
        const find=id=>parts.filter(k=>val(k)===id);
        const freeze=find(6).find(k=>p[k+1]>=50 && p[k+4]>0);
        const gates=find(5),cut=Math.min(1,...gates.filter(k=>p[k+4]>=99.99).map(k=>time(val(k+3)*.001)));
        const diffuse=find(2).reduce((a,k)=>a+norm(k+1)*norm(k+4),0);
        const blur=find(7).reduce((a,k)=>a+norm(k+1)*norm(k+4),0);
        const edge=f=>freeze?1:end+Math.abs(f*2-1)*((f<.5?low:top)-end);
        const pitch=f=>lo+f*(hi-lo);
        grid(()=>{
          header(msg('disp-decay'),(freeze?msg('disp-freeze'):fmtTime(decay))+' · '+fmtTime(wait)+' · '+fmtHz(val(52))+'–'+fmtHz(val(3)));
          fieldFrame();
          for(const s of [.025,.05,.25,.5,2,5,10,20]) minorX(time(s));
          for(const f of [50,250,500,2500,5000]) minorY(hzX(f));
          for(const s of [0,.1,1,40]) tick(time(s),s+' s');
          for(const f of [20,100,1000,10000]) level(hzX(f),f<1000?f:f/1000+'k');
          label(X0-6,Y0-5,'Hz','end','lab-micro');
        });
        const front=f=>start+blur*.028*(1+Math.sin(f*15));
        function body(shift,alpha) {
          const v=t=>unit(pitch(t)+shift);
          const contour='M'+point(start,v(0))+'L'+point(low,v(0))+'L'+point(end,v(.5))+'L'+point(top,v(1))+'L'+point(start,v(1));
          if(!shift && !freeze && !small && (cut<Math.max(low,top,end)||blur))
            path(contour,'fs-limit',.4);
          const n=small?12:44;
          for(let j=0;j<n;j++) {
            const f=(j+.5)/n,y=v(f),stop=Math.min(cut,edge(f)),x=front(f);
            if(stop<=x || y===0 || y===1) continue;
            let a=alpha;
            for(const k of find(3)) {
              const r=20*1000**y/val(k+2);
              a*=1-norm(k+4)*(1-r/Math.hypot(1,r));
            }
            const irIdx=model===10?Math.round(p[53]*25/100):-1;
            const isRev=model===5 || irIdx===22;
            const isShort=irIdx===15 || irIdx===20 || irIdx===23;
            const isCanyon=irIdx===19;
            const isLong=irIdx===3 || irIdx===14;
            const span=isShort?Math.min(stop-x,.09):isLong?Math.min(1-x,(stop-x)*1.25):stop-x;
            const density=model===1?1:model===3?.97:isLong?.85:.46+.38*norm(49)+.14*diffuse;
            const depth=(isRev?f:1-f)*norm(50);
            const seed=(j*37+model*13+(model===10?irIdx*17:0))%47/47;
            const dy=Math.abs(hi-lo)/n;
            let ink='M'+point(x,y);
            const waves=2+norm(1)*5;
            for(let i=1;i<=12;i++) {
              const t=i/12;
              ink+='L'+point(x+t*span,unit(y+.007*depth*Math.sin(t*tau*waves+j)));
            }
            box(x,y-dy/2,span,dy,a*.13);
            if(model===6 || isCanyon) {
              const count=isCanyon?5:4;
              for(let i=0;i<count;i++) {
                const t=isCanyon?(.08+i*.19+(j&1?.04:0)):(i+(1-f)*(.38+.28*norm(1)))/4;
                line(x+t*span,y,x+(t+.06)*span,y,'fs-out thin',a*(1-i*(isCanyon?.16:.23)));
              }
            } else {
              const fade=model===3 || freeze ? 1 : .18+.82*seed;
              const from=isRev?1-fade:0;
              out.push('<path d="'+ink+'" stroke="var(--f)" stroke-dasharray="0 '+span*w*from+' '+span*w*fade+' '+width+'" stroke-width="'+Math.max(.6,dy*h*density)+'" opacity="'+a*(.35+.55*seed)+'"/>');
            }
          }
        }
        group([0,1,2,3,4,5,6,7,8,49,50,52,53],()=>body(0,norm(8)));
        for(const k of parts) piece(k,()=>{
          const id=val(k),dose=norm(k+1),mix=norm(k+4);
          const span=val(k+3)*.001;
          if(id===1) {
            for(const [j,t] of walls.entries()) {
              const x=time(wait+t*(.55+norm(1)));
              const amplitude=(1-.09*j)*dose*mix;
              line(x,0,x,amplitude,'lab-wall',.95);
              line(x-2/w,amplitude,x+2/w,amplitude,'lab-wall',.95);
            }

          }
          if(id===2 || id===7) {
            const n=small?8:32;
            for(let j=0;j<n;j++) {
              const f=(j+.5)/n,tail=Math.min(cut,edge(f));
              const x=front(f)+(tail-front(f))*(id===2?.9:.15)*((j*17)%31)/31;
              if(tail>x) line(x,pitch(f),Math.min(tail,x+.008+.035*dose),pitch(f),'fs-out thin',mix*(.18+.6*dose));
            }
          }
          if(id===3) {
            const y=hzX(val(k+2)),until=Math.min(cut,edge(unit((y-lo)/(hi-lo||1))));
            if(until>start) {
              if(y>lo) box(start,lo,until-start,y-lo,.45*mix,'var(--fx-paper)');
              line(start,y,until,y,'fs-limit',.3+.7*mix);
            }
          }
          if(id===4) {
            const delta=(dose-.5)*2*hzX(40);
            body(delta,.55*mix*norm(8));
            line(start,unit(hi+delta),Math.min(cut,edge(1)),unit(hi+delta),'fs-out thin',.6*mix);
          }
          if(id===5) {
            const x=time(span);
            if(mix<1) box(x,lo,Math.max(0,Math.max(low,end,top)-x),hi-lo,mix*.8,'var(--fx-paper)');
            line(x,lo,x,hi,'fs-limit',.45+.55*mix);
            line(x,lo,x,pitch(.2+.8*dose),'fs-out',mix);
          }
          if(id===6) {
            const x=freeze===k?1:end;
            for(const d of [0,.012]) line(x-d,mid-.06,x-d,mid+.06,'fs-out',mix*(dose>=.5?1:.35));
          }
          if(id===8 || id===9) {
            // One reference hit at the input, with the part's recovery time.
            const stop=Math.min(cut,edge(1)),depth=mix*(id===8?dose:.6*(1-dose*.8));
            if(stop>start) {
              const d=curve(x=>hi-(hi-lo)*depth*Math.exp(-(seconds(x)-wait)/span),42,start,stop);
              fill(d+'L'+point(stop,hi)+'L'+point(start,hi),.85,'var(--fx-paper)');
              path(d,id===8?'fs-limit':'fs-out thin',.76);
            }
          }
        });
        const right=f=>Math.max(start,Math.min(cut,edge(f)));
        line(start,lo,start,hi,'fs-out');
        line(start,hi,right(1),hi,'fs-out thin');
        line(start,lo,right(0),lo,'fs-out thin');
        if(!freeze) {
          path('M'+point(low,lo)+'L'+point(end,mid)+'L'+point(top,hi),'fs-out',cut<Math.max(low,top,end)?.32:1);
          grip(0,'edge',end,mid,'x',x=>[100*Math.log(Math.max(.1,seconds(x)-wait)/.1)/Math.log(200)],'diamond');
          if(bass) grip(5,'edge',low,lo,'x',x=>[50*(seconds(x)-wait)/decay],'foot');
          if(high) grip(6,'edge',top,hi,'x',x=>[50*(seconds(x)-wait)/decay],'peak');
        }
        if(!sync) grip(2,'edge',start,mid,'x',x=>[500*seconds(x)],'edge');
        grip(3,'edge',(start+right(1))/2,hi,'y',(_,y)=>[150*y-50],'flat');
        grip(52,'edge',(start+right(0))/2,lo,'y',(_,y)=>[100*y/hzX(1000)],'cap');

      }
      function delay() {
        const scale=4*multiplier(p),limit=bpm/10;
        // Keep the ruler independent of every tap, including the rightmost.
        const span=Math.max(bar,Math.min(scale,limit));
        const beat=k=>Math.min(limit,norm(k+2)*scale);
        const send=keys(Math.round(p[209]*.15)),step=beat(send);
        const loop=seq.map(i=>5+i).filter(k=>val(k));
        const bounce=loop.some(k=>val(k)===4);
        const grains=grainFields(matrix);
        // Draw a grain at the tap time and its two neighbours at their mean
        // spacing. The shaded band covers the range of possible start times.
        const cloud=(x,low,high,alpha)=>group(grains,()=>{
          const [ms,density,scatter]=grains.map(k=>W.S88FxShapes.real(sheet.params[k],p[k]));
          const duration=ms*bpm/(60000*span), spread=duration*scatter/100;
          if(spread) box(unit(x-spread),low,unit(x+spread)-unit(x-spread),high-low,.16*alpha);
          for(const i of [-1,0,1]) {
            const offset=x+i*duration/density;
            const start=unit(offset),end=unit(offset+duration);
            if(end===start) continue;
            const y=low+(high-low)*(i+2)/4;
            line(start,y,end,y,'fs-out',alpha);
          }
        });
        grid(()=>{
          header(msg('disp-impulse'),round(span)+' ♩ · '+msg('disp-fb')+' '+Math.round(val(1))+'%'+(bounce?' · P/P':''));
          fieldFrame();
          if(!small) rect(X0,Y0,w,h/2,'fs-grid lab-pane',.55);
          for(let i=1;i<16;i++) if(i%4) minorX(i/16);
          for(const y of [.25,.75]) minorY(y);
          for(let i=0;i<=4;i++) tick(i/4,round(i*span/4)+' ♩');
          level(.5,'0',true);level(1,'L');level(0,'R');
          line(0,.15,0,.85,'fs-in',.45);
        });
        const feedback=val(send) ? .0095*p[1]*norm(send+3) : 0;
        group([0,1,2,3,4,5,6,7,8,209],()=>{
          if(step && feedback) {
            const upEnv=curve(x=>.5+.5*norm(send+3)*feedback**(x*span/step-1),100,step/span,1);
            const dnEnv=curve(x=>.5-.5*norm(send+3)*feedback**(x*span/step-1),100,step/span,1);
            fill(upEnv+'L'+point(1,.5)+'L'+point(step/span,.5),.04);
            fill(dnEnv+'L'+point(1,.5)+'L'+point(step/span,.5),.04);
            path(upEnv,'fs-rule');
            path(dnEnv,'fs-rule');
          }
          const duck=curve(x=>.5*norm(3)*Math.exp(-6*x*span*60/bpm));
          fill(duck+'L'+point(1,0)+'L'+point(0,0),.12);
          path(duck,'fs-limit',.55);
          if(norm(3)>.02) label(X0+6,Y(.06),msg('disp-duck'),'start','lab-tag');
        });

        for(const k of parts) piece(k,()=>{
          const mode=val(k),t=beat(k),pan=norm(k+1)*2-1,v=norm(k+3),dir=mode===2?-1:1;
          const up=pan<=0,lean=dir*(small?2:8)/w;
          const local=val(tapColourStart(matrix)+(k-9)/5);
          let a=v,brightness=.24+.76*norm(2),flip=local===4;
          for(let j=0;j<=24 && t+j*step<=span;j++) {
            const x=(t+j*step)/span;
            const left=.5*a*Math.min(1,1-pan),right=.5*a*Math.min(1,1+pan);
            const l=.5+(flip?right:left),r=.5-(flip?left:right);
            const style=j?'fs-out thin':k===send?'fs-out fat':'fs-out';
            const alpha=(j?.73:1)*brightness;
            line(x,r,x,l,style,j?alpha:1);
            if(mode===1) cloud(x,r,l,alpha);
            else if(mode===2) {
              fill('M'+point(unit(x+lean),.5)+'L'+point(x,l)+'L'+point(x,r),.18*alpha);
              for(const y of [l,r]) line(unit(x+lean),.5,x,y,'fs-out thin',alpha);
            } else {
              const cap=3/w;
              for(const y of [l,r]) line(unit(x-cap),y,unit(x+cap),y,'fs-out thin',alpha);
              if(p[4]>=50) line(unit(x+3/w),(r+.5)/2,unit(x+3/w),(l+.5)/2,'fs-out thin',alpha*.75);
            }
            const dy=(norm(k+4)-.5)*.14;
            if(Math.abs(dy)>.002) {
              const px=unit(x+dir*4/w);
              line(px,.5,px,.5+dy,'fs-out thin',alpha);
              line(px-1.5/w,.5+dy*.78,px,.5+dy,'fs-out thin',alpha);
              line(px+1.5/w,.5+dy*.78,px,.5+dy,'fs-out thin',alpha);
            }
            if(!feedback || !step || a<.003) break;
            a*=norm(send+3);
            for(const slot of loop) {
              switch(val(slot)) {
                case 1:brightness*=.73;break;
                case 2:a=Math.tanh(3*a)/3;break;
                case 3:brightness*=.55;break;
                case 4:flip=!flip;break;
                case 5:a*=.72+.28*Math.sin((j+1)*step*3*Math.PI);break;
                case 6:a*=.53;break;
              }
            }
            a*=p[1]*.0095;
            if(bounce && flip) brightness=Math.max(.3,brightness);
          }
          const sign=up!==(local===4)?1:-1;
          grip(k+2,'x',t/span,.5+sign*v*.5,'xy',(x,y)=>[x*span*100/scale,sign*(y-.5)*200],dir<0?'left':'right');

        });
        addAt=(x,y)=>{const [u,v]=fraction(x,y);add(100,[u*span*100/scale,Math.abs(v-.5)*200]);};
      }
      function equalizer() {
        const sr=W.S88FxShapes.rate(),bands=[],freq=t=>20*900**t;
        const shift=(p[0]-50)*.203795;
        const split=val(8)*2**(val(0)/12);
        const selKey=keys(chosen), selOn=val(selKey)>0 && val(selKey)<12;
        const eqRead=selOn
          ? 'B'+(chosen+1)+' '+fmtHz(freq(unit((p[selKey+2]+shift)/100)))+' '+fmtDb((unit(.5+(norm(selKey+3)-.5)*p[1]/50)-.5)*36)
          : val(4)?msg('disp-split')+' '+fmtHz(split)+' / '+fmtHz(split*8):parts.length+'×';
        grid(()=>{
          header(msg('disp-spectrum'),eqRead);
          fieldFrame();
          for(const f of [50,200,500,2000,5000,10000]) minorX(Math.log(f/20)/Math.log(900));
          for(const d of [-12,-6,6,12]) minorY(.5+d/36);
          for(const f of [20,100,1000,18000]) tick(Math.log(f/20)/Math.log(900),f<1000?f+' Hz':f/1000+'k');
          for(const d of [-18,0,18]) level(.5+d/36,d===0?'0 dB':d>0?'+'+d:String(d),d===0);
        });
        for(const k of parts) piece(k,()=>{
          const id=val(k),x=unit((p[k+2]+shift)/100),y=unit(.5+(norm(k+3)-.5)*p[1]/50);
          if(id>=12) {
            // Predict and Smooth depend on the source. Draw their adaptation
            // window and residual rather than inventing an EQ for them.
            const speed=norm(k+2),wet=norm(k+3),sense=norm(k+4);
            if(id===12) {
              const rate=.002*250**speed;
              path(curve(t=>.5+.4*wet*(1-(1-rate)**(t*100))),'fs-out thin');
              line(0,.5-sense*.4,1,.5-sense*.4,'fs-limit');
            } else {
              const u=unit(Math.log((2*1000**speed)/20)/Math.log(900));
              box(u,.5,1-u,.4*wet,.12+.3*sense);
              line(u,.5,u,.5+.4*wet,pen(k));
            }
            return;
          }
          const q=clamp(p[k+4]-24.719*Math.log(.25+.0175*p[2]));
          const args=[100*x,100*y,q,[0,1,2,3,3,3,4,4,4,5,6][id-1]*100/6,p[k+1]];
          args[92]=50*((id-4)%3);
          const band=W.S88FxShapes.surgicalBand(args,0,sr);
          bands.push(band);
          const read=W.S88FxShapes.surgicalCurve([band],band.channel,100,sr);
          const hill=curve(t=>.5+read(freq(t))/36);
          fill(hill+'L'+point(1,.5)+'L'+point(0,.5),strong(k)?.16:.06);
          path(hill,'fs-out thin',strong(k)?1:.83);
          const range=(norm(k+6)-.5)*p[3]/50,trigger=p[k+9]>=50;
          const rise=val(k+7)*.0006,fall=val(k+8)*.00025;
          // Put the detector on the band itself, following the response
          // between its attack and release shoulders.
          const depth=.2+.5*norm(k+5)+.2*norm(3);
          const detector=curve(t=>.5+read(freq(t))/36,24,unit(x-rise),unit(x+fall));
          path(detector,trigger?'fs-limit':'fs-out thin',depth);
          // (what it hears of another sound comes in from above)
          if(trigger) line(x,1,x,y,'fs-limit',depth);
          if(range) {
            line(x,y,x,unit(y+range),'fs-limit');
            line(unit(x-3/w),unit(y+range),unit(x+3/w),unit(y+range),'fs-limit');
          }
          if(id>=4 && id<=9) {
            const span=Math.asinh(.5/val(k+4))/Math.log(900);
            line(unit(x-span),.17,unit(x+span),.17,'fs-rule');
          }
          if(id===1 && strong(k)) {
            const width=.25+.0175*p[2],ratio=20/.35;
            const reach=Math.asinh(.5*width/(.35*ratio**norm(k+4)))/Math.log(900);
            const uLo=unit(x-reach), uHi=unit(x+reach), sy=.5+read(freq(uHi))/36;
            line(uLo,sy,uHi,sy,'fs-rule',.6);
            for(const sign of [-1,1]) {
              const u=unit(x+sign*reach);
              if(!projecting && (u<=0 || u>=1)) continue;
              grip(k+4,sign<0?'low':'high',u,.5+read(freq(u))/36,'x',
                t=>[100*Math.log(.5*width/(.35*Math.sinh(Math.max(.00001,sign*(t-x))*Math.log(900))))/Math.log(ratio)],sign<0?'left':'right');
            }
          }
          const shelf=id===2 || id===3, atGain=shelf?.5+(y-.5)/2:y;
          if(id>=4 || strong(k)) line(x,.5,x,atGain,'fs-rule',strong(k)?.65:.4);
          grip(k+2,'x',x,atGain,'xy',(u,v)=>[u*100-shift,50+(v-.5)*(shelf?10000:5000)/Math.max(.01,p[1])],id>=4?'diamond':'dot');

        });
        const read=W.S88FxShapes.surgicalCurve(bands,0,100,sr);
        const response=t=>{
          const hz=freq(t);
          if(!val(4)) return .5+read(hz)/36;
          const warp=f=>Math.tan(Math.PI*Math.min(.45,f/sr));
          const low=f=>1/(1+(warp(hz)/warp(f))**4);
          const a=low(split),b=low(8*split),g=i=>Math.max(0,1+(p[5+i]-50)*p[1]*.0004);
          return .5+(read(hz)+db(a*g(0)+(1-a)*(b*g(1)+(1-b)*g(2))))/36;
        };
        group([0,1,2,3,4,5,6,7,8],()=>{
          if(val(4)) for(const f of [split,split*8]) {
            const x=Math.log(f/20)/Math.log(900);
            line(x,0,x,1,'fs-limit',.6);
            if(x>.06 && x<.94) label(X(x),Y0+10,fmtHz(f),'middle','lab-tag');
          }
          if(val(4)) crossover([0,...[split,split*8].map(f=>unit(Math.log(f/20)/Math.log(900))),1]);
          const total=curve(response,260);
          fill(total+'L'+point(1,.5)+'L'+point(0,.5),.06);
          path(total,'fs-out');
        });
        addAt=(x,y)=>{const [u,v]=fraction(x,y);add(8,[u*100-shift,50+(v-.5)*5000/Math.max(1,p[1])]);};
      }
      // The routing frame is common to Filter, Drive and Dynamics. In a split,
      // each band starts dry. Parallel assigns alternating stages to the two sides.
      const mode=kind==='dynamics' && val(4)===2?3:val(4);
      const lanes=()=>Array.from({length:mode===1?2:Math.max(mode,1)},()=>[]);
      const lane=k=>mode===1?seq.indexOf((k-9)/stride)%2:clamp(val(k+1),0,Math.max(0,mode-1));
      /** @param {number} k @param {number} a @param {number} b */
      const blend=(k,a,b)=>a+norm(k+5)*(gain(val(k+6))*b-a);
      function filter() {
        const span=6*Math.log2(1000),sr=W.S88FxShapes.rate(),bands=lanes(),cuts=boundaries(bands.length);
        const hz=(/** @type {number} */ t)=>Math.tan(Math.PI*Math.min(.45,20*1000**t/sr));
        const axis=(/** @type {number} */ d)=>unit((d+36)/60);
        const modeTag=mode===2?msg('disp-split'):mode===1?msg('disp-par'):msg('disp-ser');
        const stageFor=(/** @type {number} */ k)=>{
          const x=unit(norm(0)+(p[k+2]-50)/span),r=unit(norm(1)+2*norm(k+3)-1);
          const id=val(k),shape=norm(k+4),d=2-1.92*r;
          const response=t=>{
            const u=hz(t)/hz(x),square=u*u,den=Math.hypot(1-square,d*u);
            const low=1/den,high=square/den,band=u/den;
            let a=low;
            if([2,24,50].includes(id)) a=high;
            if([3,25,48,56].includes(id)) a=band;
            if(id===4) a=Math.abs(1-square)/den;
            if([5,7,27].includes(id)) a=(1-shape)*low+shape*high;
            if([6,17,18,19,26,57].includes(id)) a=band+.65/Math.hypot(1-(u/(1.3+shape*3))**2,d*u);
            if([20,21,36].includes(id)) a=1/Math.hypot(1-r*Math.cos(tau*u)*(id===21?-1:1),r*Math.sin(tau*u));
            if(id===22) a=1/Math.hypot(1,u);
            if(id===33) a=1+band*shape;
            if(id===34) a=2**((shape-.5)*(2*unit(t-x+.5)-1)*4);
            if(id===35) a=1;
            if([8,9,11,12,16,23,24,25,38,39,40,55].includes(id)) a*=a;
            return blend(k,1,a);
          };
          return {x,r,id,shape,d,response};
        };
        const stages=parts.map(k=>[k,stageFor(k)]);
        const leadEntry=stages.find(([k])=>k===keys(chosen))||stages[0];
        const fRead=leadEntry?(()=>{
          const st=leadEntry[1], mag=st.response(st.x);
          const gainText=mag<=1e-4?'−∞ dB':fmtDb(db(mag));
          return fmtHz(20*1000**st.x)+' · '+gainText+' · '+modeTag;
        })():modeTag;
        grid(()=>{
          header(msg('disp-bode'),fRead);
          fieldFrame();
          for(const f of [50,200,500,2000,5000,10000]) minorX(hzX(f));
          for(const d of [-24,-12,-6,6,12,18]) minorY(axis(d));
          for(const f of [20,100,1000,20000]) tick(hzX(f),f<1000?f+' Hz':f/1000+'k');
          for(const d of [-36,-18,0,24]) level(axis(d),d===0?'0 dB':d>0?'+'+d:String(d),d===0);
        });
        const stageXs=[];
        for(const [k,st] of stages) piece(k,()=>{
          const {x,shape,d,response}=st;
          stageXs.push(x);
          bands[lane(k)].push(response);
          const dB=t=>axis(db(response(t)));
          const trace=curve(dB,160,0,1,[x]);
          if(mode===2) line(cuts[lane(k)],.012,cuts[lane(k)+1],.012,'fs-out',.2+.8*norm(k+5));
          fill(trace+'L'+point(1,0)+'L'+point(0,0),strong(k)?.1:.04);
          path(trace,'fs-out thin',.8+.2*norm(k+5));
          // Resonance is also the gain of the reference two-pole section at fc.
          const y=axis(-db(d)),sweep=unit(x+(norm(3)-.5)*8/Math.log2(1000));
          line(x,0,x,y,'fs-rule',strong(k)?.65:.3);
          if(Math.abs(sweep-x)>.005) {
            const dir=sweep>x?-1:1;
            line(x,y,sweep,y,'fs-limit');
            line(sweep,y,unit(sweep+dir*4/w),unit(y+3/h),'fs-limit');
            line(sweep,y,unit(sweep+dir*4/w),unit(y-3/h),'fs-limit');
          }
          const reach=.008+.045*shape, cy=unit(y-.035);
          line(unit(x-reach),cy,unit(x+reach),cy,'fs-out thin',.65);
          line(unit(x-reach),unit(cy-.016),unit(x-reach),unit(cy+.016),'fs-out thin',.65);
          line(unit(x+reach),unit(cy-.016),unit(x+reach),unit(cy+.016),'fs-out thin',.65);
          grip(k+2,'x',x,y,'xy',(u,v)=>[50+(u-norm(0))*span,50+50*((2-gain(36-60*v))/1.92-norm(1))],'peak');

        });
        group([0,1,2,3,4,5,6],()=>{
          if(mode===2) {
            line(cuts[1],0,cuts[1],1,'fs-limit',.7);
            crossover(cuts);
          } else if(mode===1) {
            label(X0+6,Y(.05),'A/B','start','lab-micro');
          }
          const total=curve(t=>{
            const a=bands.map(b=>b.reduce((m,f)=>m*f(t),1));
            const mix=mode===2?1/(1+(hz(cuts[1])/hz(t))**4):norm(6);
            return axis(val(2)+db(mode?a[0]*(1-mix)+a[1]*mix:a[0]));
          },240,0,1,stageXs);
          fill(total+'L'+point(1,0)+'L'+point(0,0),.09);
          fill(total+'L'+point(1,1)+'L'+point(0,1),.05,'var(--fx-sum)');
          path(total,'fs-out');
        });
      }
      function drive() {
        const bands=lanes(),cuts=boundaries(bands.length);
        const tilt=val(1),bite=norm(2)*2-1;
        // The transfer curve is a square, in against out on one scale. The waveform takes the width that it leaves.
        const S=clamp(.72*clear/w,.36,.74), mid=S/2, V=S+.06, L=1-V;
        const signal=t=>Math.sin(t*tau*2)*.56+Math.sin(t*tau*6)*.19*gain(tilt);
        const trace=fn=>curve(t=>.4+.36*fn(2*t/S-1),140,0,S);
        const wave=fn=>curve(t=>.4+.33*fn(signal((t-V)/L)),112,V,1);
        grid(()=>{
          if(!small) {
            const transferTitle=msg('disp-transfer'), waveTitle=msg('disp-waveform'), gainText=fmtDb(val(0));
            const leftAvail=S*w, rightAvail=L*w-(badgeShift?badgeShift+6:0);
            const needStack=measureText(transferTitle,9.5,.08)+6+measureText(gainText,9.5,.01)>leftAvail ||
              measureText(waveTitle,9.5,.08)>rightAvail;
            if(needStack) {
              stackHeader();
              label(X0,12,transferTitle,'start','lab-hdr');
              label(X(S),26,gainText,'end','lab-read');
              label(X(V),26,waveTitle,'start','lab-hdr');
            } else {
              label(X0,14,transferTitle,'start','lab-hdr');
              label(X(S),14,gainText,'end','lab-read');
              label(X(V),14,waveTitle,'start','lab-hdr');
            }
            // Three framed sub-regions: transfer plot, waveform scope, top stage strip.
            fieldFrame(0,.04,S,.76);
            fieldFrame(V,.07,1,.76);
            rect(X(0),Y(.99),w,.19*h,'fs-grid lab-pane',.65);
            path('M'+point(0,.80)+'L'+point(1,.80),'fs-floor lab-frame');
            if(mode>=2) for(const c of cuts.slice(1,-1)) line(c,.80,c,.99,'fs-limit',.45);
            for(const f of [-.5,.5]) {
              minorX(mid+f*mid,.04,.76);
              minorY(.4+f*.36,0,S);
              minorY(.4+f*.33,V,1);
            }
            line(0,.4,S,.4,'fs-floor lab-zero');
            line(mid,.04,mid,.76,'fs-floor lab-zero');
            line(V,.4,1,.4,'fs-floor lab-zero');
            label(X(0),Y(0)+14,'−1');label(X(mid),Y(0)+14,'0');label(X(S),Y(0)+14,'+1');
            label(X0-6,Y(.76)+3.5,'+1','end');label(X0-6,Y(.4)+3.5,'0','end');label(X0-6,Y(.04)+3.5,'−1','end');
          } else {
            line(0,.4,1,.4,'fs-grid');line(mid,.04,mid,.76,'fs-grid');
          }
        });
        path(trace(x=>x));path(wave(x=>x));
        const apply=(chain,x)=>chain.reduce((v,f)=>f(v),x);
        for(const [j,k] of parts.entries()) piece(k,()=>{
          const id=val(k),i=lane(k),weight=norm(k+4);
          const amount=clamp(val(k+2)+weight*val(0),-12,48);
          const lean=clamp(val(k+3)/100+.45*bite*Math.abs(bite)*weight,-1,1);
          const fn=x=>{
            const q=2**(15-13*Math.max(0,amount/48));
            if(id===14 || id===28) return blend(k,x,Math.round(q*x)/q);
            if(id===26) return blend(k,x,x/(1+Math.max(0,amount/48)*Math.max(0,Math.abs(x)-.08)*5));
            return blend(k,x,id<=13?driveCurve(id-1,amount,lean,x):x);
          };
          const chain=bands[i];chain.push(fn);
          path(trace(x=>apply(chain,x)),pen(k),.85);
          const a=mode<2?0:cuts[i],b=mode<2?1:cuts[i+1],y=.98-j*.044;
          const cutoff=hzX(40*480**norm(k+2));
          const left=id===23?Math.max(a,cutoff):a,right=id===22 || id===24?Math.min(b,cutoff):b;
          if(right>left) {
            box(left,y,right-left,-.03,.15+.55*norm(k+5));
            line(left,y-.03,left+(right-left)*unit((amount+12)/60),y-.03,'fs-out thin');
            if(id>=15 && id<=21) {
              const bias=left+(right-left)*(.5+.45*lean);
              line(bias,y,bias,y-.03,'fs-limit');
            }
          }
        });
        const sum=x=>{
          const a=bands.map(chain=>apply(chain,x));
          return mode===1?a[0]*(1-norm(6))+a[1]*norm(6):a.reduce((u,v)=>u+v,0)/a.length;
        };
        group([0,1,2,3,4,5,6,7,8],()=>{
          const comp=trace(sum), outWave=wave(sum);
          fill(comp+sequence(21).reverse().map(i=>{const t=S*i/20;return 'L'+point(t,.4+.36*(2*t/S-1));}).join(''),.09);
          fill(outWave+'L'+point(1,.4)+'L'+point(V,.4),.08);
          path(comp,'fs-out');path(outWave,'fs-out');
          if(mode>=2) crossover(cuts);
          const u=S*(.95-.393*norm(0)),y=unit(.4+.36*sum(2*u/S-1));
          const far=unit(u-.2*S*(norm(3)-.5));
          line(u,.04,u,y,'fs-rule',.35);
          line(0,y,u,y,'fs-rule',.35);
          path(curve(t=>.4+.36*sum(2*t/S-1),24,u,far),'fs-out fat',.45);
          grip(0,'drive',u,y,'x',x=>[100*(.95-x/S)/.393],'diamond');
          const bias=mid+.13*S*bite;
          line(mid,.4,bias,.4,'fs-out fat');
          line(mid,.38,mid,.42,'fs-floor lab-tick');
          grip(2,'bite',bias,.4,'x',x=>[50+(x-mid)/(.0026*S)],'edge');

        });
        group([157,158,159],()=>{
          const time=1-norm(158),sign=p[159]?-1:1;
          if(!small) label(X(V),Y(.028)+3,msg('disp-fb'),'start','lab-micro');
          const fx0=small?V:V+.07, spanF=1-fx0;
          line(fx0,.028,fx0+spanF*time,.028,'fs-rule');
          line(fx0+spanF*time,.028,fx0+spanF*time,.028+sign*.022,'fs-out thin');
          if(p[157]) path(curve(t=>.028+sign*.022*norm(157)*Math.sin(t*tau*(1+9*norm(158)))*Math.exp(-2*t),96,fx0,1),'fs-out thin');
        });
      }
      function dynamics() {
        // Two reference hits with a sustained middle and a quiet recovery.
        const n=300,times=sequence(n+1),bands=lanes();
        const input=times.map(i=>{
          const t=i*4,age=t<640?t:t-640;
          return -45+Math.min(1,age/14)*(t<640?42:36)*Math.exp(-Math.max(0,age-210)/130);
        });
        const plot=a=>a.map((v,i)=>(i?'L':'M')+point(i/n,unit(1+v/60))).join('');
        const ceiling=p[matrix+97]>=50;
        const dRead=msg('disp-thr')+' '+fmtDb(val(0))+' · '+(Math.round(p[9]*.07)===1?Math.round(p[1]*.8)+' dB':(+val(1).toFixed(1))+':1')+
          (ceiling?' · '+msg('disp-ceil')+' '+fmtDb(val(matrix+98)):'');
        grid(()=>{
          header(msg('disp-envelope'),dRead);
          fieldFrame();
          for(const t of [150,450,750,1050]) minorX(t/1200);
          for(const d of [-48,-36,-24,-18,-12,-6]) minorY(1+d/60);
          for(const d of [-60,-30,0]) level(1+d/60,d===0?'0 dB':String(d).replace('-','−'),d===0);
          for(const t of [0,300,600,900,1200]) tick(t/1200,t+' ms');
        });
        const inCurve=plot(input);
        fill(inCurve+'L'+point(1,0)+'L'+point(0,0),.07,'var(--fx-signal)');
        path(inCurve,'fs-in lab-ref');
        label(X0+6,Y(.06),msg('disp-ref'),'start','lab-tag');
        const run=(k,a)=>{
          const id=val(k),threshold=val(0)+val(k+2),ratio=clamp(val(1)*val(k+3),1,64);
          const ms=val(k+4);
          let reduction=0;
          return a.map((v,i)=>{
            const detector=id===6?db(1-(i*.004*bpm/60)%1):id===5?input[i]:v;
            const delta=detector-threshold;
            let target=-Math.max(0,delta)*(1-1/ratio);
            if(id===1) target=delta>0?0:-.8*p[1];
            if(id===7) target=Math.min(0,2*delta);
            if(id===3) target=(norm(0)-.5)*2*Math.max(0,v-a[Math.max(0,i-6)])+(norm(1)-.5)*Math.max(0,a[Math.max(0,i-18)]-v);
            const time=ms*(target<reduction?val(2):val(3));
            reduction+=(target-reduction)*(1-Math.exp(-4/Math.max(.001,time)));
            return v+db(blend(k,1,gain(reduction)));
          });
        };
        const all=bands.map(()=>input);
        for(const k of parts) piece(k,()=>{
          const b=lane(k),a=all[b]=run(k,all[b]);
          path(plot(a),pen(k),.85);
          const y=unit(norm(0)+val(k+2)/60);
          line(0,y,.025+.07*norm(k+3),y,'fs-out thin');
          if(mode===3) {
            const a=boundaries(3);
            line(a[b],.012,a[b+1],.012,'fs-out thin');
          }
        });
        const output=times.map(i=>Math.min(ceiling?val(matrix+98):0,db(all.reduce((a,b,j)=>
          a+gain(b[i])*(mode===1?(j?norm(6):1-norm(6)):1/bands.length),0))));
        group([0,1,2,3,4,5,6,7,matrix+97,matrix+98],()=>{
          fill(inCurve+times.reverse().map(i=>'L'+point(i/n,unit(1+output[i]/60))).join(''),.22,'var(--fx-signal)');
          path(plot(output),'fs-out');
          if(mode===3) crossover(boundaries(3));
          const cy=1+val(matrix+98)/60;
          line(ceiling?0:.96,cy,1,cy,'lab-ceil',ceiling?1:.48);
          if(ceiling && cy<.93) label(X(.98),Y(cy)-4,msg('disp-ceil'),'end','lab-tag-hot');
          const y=norm(0),held=y+(1-y)/val(1);
          line(0,y,1,y,'fs-limit');
          if(y<.93) label(X(.98),Y(y)-4,msg('disp-thr'),'end','lab-tag');
          // Calibrated ratio/knee slope wedge anchored to the handle rail at x=0.13.
          line(.03,y,.13,1,'fs-in',.5);
          line(.03,y,.13,held,'fs-out thin');
          line(.13,y,.13,1,'fs-rule',.35);
          line(.13,y,.13,held,'fs-out');
          line(.105,held,.155,held,'fs-out');
          grip(0,'threshold',.94,y,'y',(_,v)=>[100*v],'flat');
          if(projecting || y<1) grip(1,'ratio',.13,held,'y',(_,v)=>[100*Math.log((1-y)/Math.max(.0001,v-y))/Math.log(16)],'foot');

        });
      }
      function modulation() {
        const depth=norm(1),width=norm(2),phase=norm(3);
        const sync=val(209),period=sync?60/bpm*16/2**(sync-1):1/val(0);
        const delayAxis=parts.length && parts.every(k=>val(k)<=2);
        grid(()=>{
          header(delayAxis?msg('disp-delay-sweep'):msg('disp-phase'),
            (sync?fmtTime(period):(+val(0).toFixed(val(0)>=10?1:2))+' Hz · '+fmtTime(period))+' · '+Math.round(val(1))+'%');
          fieldFrame();
          for(const t of [.125,.375,.625,.875]) minorX(t);
          if(delayAxis) for(const ms of [5,15,35]) minorY(Math.asinh(ms*9/50)/Math.asinh(9));
          else for(const v of [.25,.75]) minorY(v);
          for(const t of [0,.25,.5,.75,1]) {
            if(t===.5 && !small) line(.5,0,.5,1,'fs-floor lab-zero');
            tick(t,t===1?round(period)+' s':360*t+'°');
          }
          if(delayAxis) for(const ms of [0,10,25,50]) level(Math.asinh(ms*9/50)/Math.asinh(9),ms===50?'50 ms':ms);
          else for(const v of [0,.5,1]) level(v,v*100+'%',v===.5);
        });
        for(const k of parts) piece(k,()=>{
          const id=val(k),x=norm(k+2),y=norm(k+3),fb=norm(k+4)-.5;
          const copies=id===1 || id===4?1+val(k+5):1;
          const mix=norm(k+9),alternate=p[k+8]>=50;
          const amp=[0,.2,.2,1,.5,0,0,0,0,0,0,0,.375][id]*depth;
          const project=z=>delayAxis ? Math.asinh(z*9)/Math.asinh(9):z;
          const unproject=z=>delayAxis ? Math.sinh(z*Math.asinh(9))/9:z;
          const trace=(t,j,ch)=>{
            const turn=t+(id===1?j/(copies+1):0)+ch*phase*(id<4?1:width);
            const s=Math.sin(tau*turn);
            if(id<=4 || id===12) {
              const wave=id===2?.78*s+.22*Math.sin(3*tau*turn):s;
              const u=x+amp*y*wave;
              if(id===4) return u+Math.log2(Math.tan((2*j+1)*Math.PI/(4*copies)))/8;
              if(id===3 && alternate) return (1+u)/3;
              return project(u);
            }
            if(id===5) return 1-.5*depth*(1+Math.sin(tau*(turn+x)));
            if(id===6||id===11) return .5+.5*depth*width*Math.sin(tau*(t+x));
            if(id===7) return .5+.45*Math.sin(tau*t*8*(ch?y:x));
            if(id===8) return x+.08*y;
            if(id===9) return x+(ch?1:-1)*(y-.5)*.1;
            return .5+(x-.5)*width;
          };
          const start=val(k+1)===1?norm(k+6):0,end=val(k+1)===2?norm(k+6):1;
          if(val(k+1)) line(start,.02,end,.02,'fs-out thin',.6);
          const fns=[];
          for(let j=0;j<copies;j++) for(let ch=0;ch<([6,8,10,11,12].includes(id)?1:2);ch++) {
            const fn=t=>trace(t,j,ch),d=curve(fn,170);
            fns.push(fn);
            const a=(strong(k)?1:.52)*(.2+.8*mix)*(ch?.35+.45*width:1);
            path(d,ch?'fs-in':pen(k),!j&&!ch?.8+.2*mix:a);
            if(val(k+7)) path(d,'fs-limit',val(k+7)===1?.18:.36);
            if(id===1 && alternate) path(curve(t=>fn(Math.floor(t*24)/24),120),'fs-out thin',.55);
            if(id===12) fill(d+'L'+point(1,+alternate)+'L'+point(0,+alternate),.08);
            else if(!ch && !j && strong(k)) fill(d+'L'+point(1,project(x))+'L'+point(0,project(x)),.07);
            if(fb && motionAxes[id].includes(4)) path(curve(t=>fn(t)+fb*.14),'fs-rule',.55);
          }
          liveTasks.push((lv,lo)=>{
            if(lv) for(const fn of fns) phaseAt(lo,lv.at(-12),fn(lv.at(-12)),k);
          });
          if(!strong(k)) return;
          if([5,6,11].includes(id)) {
            grip(k+2,'x',1-x,id===5?1-.5*depth:.5,'x',u=>[(1-u)*100],'diamond');
          } else {
            // A quarter-turn bracket reads the center and the unscaled
            // excursion independently, including when master depth is zero.
            const pair=motionAxes[id].includes(3);
            const reach=pair?.25+.5*y:.25;
            line(0,project(x),reach,project(x),'fs-limit',.45);
            if(pair) {
              const topY=unit(trace(reach,0,0));
              line(reach,project(x),reach,topY,'fs-out thin');
              line(unit(reach-3/w),topY,unit(reach+3/w),topY,'fs-out thin');
            }
            grip(k+2,'x',reach,project(x),pair?'xy':'y',(u,v)=>pair?[100*unproject(v),200*(u-.25)]:[100*v],'square');

          }
        });
        group([0,1,2,3,4,5,6,7,8,209],()=>{
          const split=norm(8)/2, loF=hzX(val(5)), hiF=hzX(val(4));
          line(loF,.985,hiF,.985,'fs-out thin',.55);
          line(loF,.965,loF,1,'fs-out thin',.55);
          line(hiF,.965,hiF,1,'fs-out thin',.55);
          for(const [i,k] of [6,7].entries()) {
            const y=.5+(i?1:-1)*split;
            line(0,y,norm(k)*.12,y,'fs-out thin');
          }
          line(phase,0,phase,.045,'fs-out thin');
          line(unit(phase-3/w),.02,phase,.045,'fs-out thin');
          line(unit(phase+3/w),.02,phase,.045,'fs-out thin');
          liveTasks.push((lv,lo)=>{
            if(lv) liveLine(lo,lv.at(-12),0,lv.at(-12),1,'lab-live');
          });
        });
        addAt=null;
        if(!p[keys(chosen)]) addAt=(u,v)=>{const [x,y]=fraction(u,v);add(8,[y*100,(x-.25)*200]);};
      }
      function piano() {
        const mode=val(4),song=face.song?.()||W.S88.song,tr=face.track?.(),editor=W.S88App.sung;
        const scale=editor.pitches(song,tr,mode>=2?{to:'semitone'}:{});
        const selected=p[213]+12;
        const base=pianoBase;
        const y=n=>unit((n-base)/24);
        const allowed=mode===3?scale.filter(n=>p[201+Math.round(n)%12]>=50):scale;
        const nearest=n=>allowed.reduce((a,b)=>Math.abs(n-a)<Math.abs(n-b)?a:b,allowed[0]??n);
        const input=W.S88FxShapes.sungPhrase(n=>[0,2,4,5,7,9,11].includes(n%12));
        const trace=(a,delay=0)=>{
          let pen='M',d='';
          for(let i=0;i<a.length;i+=2) {
            const t=delay+i/a.length;
            if(!a[i] || t>1) {pen='M';continue;}
            d+=pen+point(t,.15+.85*y(a[i]));pen='L';
          }
          return d;
        };
        group([4,213,214,215,216,...sequence(12).map(i=>201+i)],()=>{
          const tr=Math.round(val(0));
          const pRead=(W.S88.noteName?.(Math.round(selected))||'')+' · '+fmtTime(val(2)/1000)+(tr?' · '+(tr>0?'+':'−')+Math.abs(tr)+' st':'');
          const semiH=.85/24;
          grid(()=>{
            header(msg('disp-pitch'),pRead);
            fieldFrame(0,.15,1,1);
            fieldFrame(0,0,1,.125);
            for(let i=base;i<=base+24;i++) {
              const v=.15+.85*y(i),on=allowed.some(n=>Math.abs(n-i)<.5);
              const semitone=((i%12)+12)%12;
              const b0=Math.max(.15,v-semiH/2), b1=Math.min(1,v+semiH/2);
              if(!small && [1,3,6,8,10].includes(semitone)) rect(X0,Y(b1),w,(b1-b0)*h,'fs-grid lab-pane',.85);
              if(!small && on) rect(X0,Y(b1),w*.022,(b1-b0)*h,'fs-grid',.26);
              // (a chord takes some of the key's notes, and others at the next)
              line(0,v,1,v,i%12===0?'fs-floor lab-zero':on?mode===1?'fs-note fs-some':'fs-note':'fs-grid');
              if(i%12===0) label(X0-6,Y(v)+3.5,'C'+(i/12-1),'end');
            }
          });
          const v=.15+.85*y(selected);
          const s0=Math.max(.15,v-semiH/2), s1=Math.min(1,v+semiH/2);
          box(0,s0,1,s1-s0,.07);
          line(0,v,1,v,'fs-limit');
          if(p[214]>=50) line(.7,v,.96,v+val(215)*.035,'fs-out',norm(216));
          grip(213,'note',1,v,'y',(_,v)=>[base-12+24*(v-.15)/.85],'left');
        });
        path(trace(input),'fs-in');
        let pull=0,slow=0;
        const notes=input.map(n=>{
          if(!n) {pull=0;return 0;}
          if(Math.abs(n-slow)>1.2) slow=n;
          slow+=.04*(n-slow);
          const heard=n+norm(5)*(slow-n),target=nearest(heard);
          const one=p[214]>=50 && Math.round(target)===Math.round(selected);
          const want=(target-heard)*(one?norm(216):norm(1))+(one?val(215):0);
          pull+=(want-pull)*(1-Math.exp(-W.S88FxShapes.FRAME*1000/val(2)));
          return pull;
        });
        let lead=input.map(n=>n?n+val(0):0);
        for(const k of parts) piece(k,()=>{
          const id=val(k),style=val(k+4),wet=norm(k+8);
          const pitch=(id===2 || id===3)?val(k+1)+val(k+3)/100:0;
          const voice=lead.map((n,i)=>!n?0:id===1?n+notes[i]:id===2 && style===1?nearest(n+pitch):
            id===5 && style===2?60+Math.round(norm(k+1)*11):n+pitch);
          const lag=id===2?val(6)/3600:id===3 && style===1?(.1+.3*norm(k+5))/3.6:0;
          const d=trace(voice,lag);
          if(style) {
            const spacing=style===3?.008:.004;
            for(let i=0;i<style;i++) path(trace(voice,lag+(1+i)*spacing),'fs-rule',.5);
          }
          path(d,pen(k),.8+.2*wet);
          if(id===2 || id>=5 || style) {
            const pan=(norm(k+7)-.5)*norm(7);
            path(trace(voice,lag+.012*pan),'fs-rule',wet);
            if(id>=5 || style===1) path(trace(voice,lag+.06*norm(k+5)),'fs-rule',norm(k+6));
          } else lead=voice.map((n,i)=>lead[i]+(n-lead[i])*wet);
          const formant=(val(3)+val(k+2))/24;
          if(formant) path(trace(voice.map(n=>n?n+formant:0)),'fs-rule',wet);
        });
        group([0,1,2,3,5,6,7,8],()=>{
          path(trace(lead),'fs-out',.8+.2*norm(8));
          path(trace(input),'lab-input-note');
          const offset=.05+.16*norm(6);
          line(.05,.095,offset,.095,'fs-rule');
          for(const d of [-1,1]) line(offset,.095,offset+.06,.095+d*.025*norm(7),'fs-out thin');
          if(!small) rect(X0,Y(.045)-1.5,w,3,'fs-grid lab-meter-bg');
          line(0,.045,norm(2),.045,'fs-out');
          grip(2,'speed',norm(2),.045,'x',x=>[100*x],'right');
          label(X(0)+2,Y(0)+14,'5 ms','start');
          label(X(.5),Y(0)+14,msg('disp-retune'),'middle','lab-micro');
          label(X(1)-2,Y(0)+14,'1 s','end');
          liveTasks.push((lv,lo)=>{
            if(lv) for(const i of [0,1]) livePath(lo,trace(singing.map(v=>v[i])),'lab-live',i?1:.5);
          });
        });
      }
      function slices() {
        const cuts=Math.round(val(5)),step=val(0)/bar,length=val(1)/bar;
        const rows=rowsVal||[],mode=val(4),selected=Math.min(cuts-1,cutVal);
        const edge=i=>(i+norm(185+i)-.5)/cuts;
        const hash=W.S88Note.hash32;
        const seed=hash(seedVal,face.place?.t||0,0x1a5+(face.place?.slot||0))+Math.imul(p[7],2654435761);
        const n=Math.ceil(1/step),fade=val(3)*.001*bpm/(60*bar);
        const reverse=parts.some(k=>val(k)===4);
        group([0,1,2,3,4,5,6,7,8],()=>{
          grid(()=>{
            header(msg('disp-slices'),cuts+'× · '+Math.round(val(2))+'%');
            fieldFrame(0,.64,1,1);
            fieldFrame(0,.09,1,.60);
            fieldFrame(0,0,1,.065);
            if(!small) {
              for(const i of [0,8]) rect(X(i/16),Y(.60),w*.25,.51*h,'fs-grid lab-pane',.65);
              for(const i of [4,8,12]) line(i/16,.09,i/16,.60,'fs-grid');
            }
          });
          for(let i=0;i<n;i++) {
            const x=i*step,span=Math.min(1-x,step),r=Math.min(span/2,fade);
            const active=p[6]>=50 || (mode===0?i===n-1:mode===2?x>=1-1/bar:
              mode===3?!!W.S88.readRow(rows[0],0)[i%Math.round(val(217))].much:mode!==4);
            const d='M'+point(x,.66)+'L'+point(x+r,.96)+'L'+point(x+span-r,.96)+'L'+point(x+span,.66);
            fill(d,active?.14+.34*norm(2):.04,ink(i).color);
            const die=(hash(seed,0,i)>>>8)/16777216;
            line(x+span*.18,.66,x+span*.18,.66+.28*die,'fs-rule',.55);
            segment(i,()=>path(d,p[8]?'fs-limit':'fs-rule'));
          }
          line(unit(1-length),.62,1,.62,'fs-out');
          line(unit(1-length),.61,unit(1-length),.63,'fs-out thin');
          // The seven lane lengths and their written cells are independent of
          // the number of slices. An empty lane has no sounding part.
          for(let j=0;j<7;j++) group([217+j],()=>{
            const steps=Math.round(val(217+j)),u=steps/16,yv=.65+j*.045;
            segment(j,()=>line(u,yv-.012,u,yv+.012,'fs-out thin',rows[j]?.9:.3));
          });
          for(let i=0;i<cuts;i++) {
            const u=unit(edge(i));
            segment(i,()=>line(u,.64,u,1,'fs-out thin',i===selected?1:.7));
            if(i===selected) grip(185+i,'cut',u,.82,'x',x=>[50+100*(cuts*x-i)],'seam');
          }
          if(!small) rect(X0,Y(.025)-1.5,w,3,'fs-grid lab-meter-bg');
          line(0,.025,norm(2),.025,'fs-out');
          grip(2,'chance',norm(2),.025,'x',x=>[100*x],'diamond');
          label(X(0)+2,Y(0)+14,'0%','start');
          label(X(.5),Y(0)+14,msg('disp-chance'),'middle','lab-micro');
          label(X(1)-2,Y(0)+14,'100%','end');
          liveTasks.push((lv,lo)=>{
            if(lv) for(let j=0;j<40;j++) {
              const r=((lv.at(-10+(j>>2))>>((j%4)*6))&63)/400;
              if(r) liveLine(lo,(j+.5)/40,.82-r,(j+.5)/40,.82+r,'lab-live',.6);
            }
            if(lv && lv.at(-12)>=0) liveLine(lo,lv.at(-12)/cuts,.64,lv.at(-12)/cuts,1,'lab-live');
          });
        });
        for(const [j,k] of parts.entries()) piece(k,()=>{
          const id=val(k),m=norm(k+1),size=norm(k+2),shape=norm(k+3);
          const row=[-1,-1,-1,0,-1,-1,3,2,1,0,4,5,6][id];
          const cells=row>=0?W.S88.readRow(rows[row],row):[];
          const steps=row>=0?Math.round(val(217+row)):16;
          const y=.585-(j+1)*.475/parts.length,dy=.39/parts.length;
          label(X0-6,Y(y+dy/2)+3,(k-9)/stride+1,'end','part-number');
          const order=String(rows[7]||'').split(' ').map(Number);
          if(!small && j>0) line(0,y+dy+.042/parts.length,1,y+dy+.042/parts.length,'fs-grid',.7);
          if(!small && (row===3||row===4)) line(0,y+dy*.5,1,y+dy*.5,'fs-floor lab-zero',.7);
          if(id===9) {
            const span=2**Math.round(3*size),duration=2**Math.round(2*shape)/bar;
            const x=unit(1-duration/span);
            line(x,y,x+norm(k+4)*(1-x),y+dy,'fs-out thin',.3+.7*norm(k+6));
            for(let beat=1;beat<span;beat++) line(beat/span,y,beat/span,y+dy*.25,'fs-rule');
          }
          for(let i=0;i<steps;i++) {
            const a=cells[i],value=rows[row]?a.much/(row===3?24:100):row===3||row===4?2*m-1:m;
            const u=i/16,d=1/16;
            const active=mode!==0 || p[6] || i===steps-1;
            const alpha=(strong(k)?.82:.54)*(active?1:.24);
            const sign=reverse?-1:1;
            box(u,y,d-.002,dy,.07);
            if(id===1) box(u,y,d-.003,dy*(order[i]?unit(order[i]/cuts):m),alpha);
            else if(id===2 || id===4) {
              const x=u+(sign<0?d:0),r=sign*Math.min(d,length);
              fill('M'+point(x,y)+'l'+round(r*w)+' 0L'+point(x,y+dy*(1-.65*norm(k+6))),alpha*(1-.65*norm(k+5)));
            } else if(id===3) {
              const ramp=d*shape*size*.5;
              path('M'+point(u,y)+'L'+point(u+ramp,y+dy*m)+'H'+X(u+d*shape-ramp)+'L'+point(u+d*shape,y),'fs-out thin');
            } else if(id===5) {
              for(let g=0;g<1+shape*6;g++) {
                const x=u+d*((m*.78+g*.16)%1);
                line(x,y+dy*norm(k+4),x+d*size*.22,y+dy*norm(k+5),'fs-out thin',.35+.6*norm(k+6));
              }
            } else {
              const signed=row===3||row===4,base=y+(signed?dy*.5:0);
              const end=base+value*dy*(signed?.5:1);
              if(a.glides) line(u,base,u+d,end,'fs-out thin');
              else box(u,base,d*(a.tied?1:.88),end-base,alpha*a.likely/100);
              if(id>=11) line(u,end,u+d*size,base+(end-base)*shape,'fs-out thin');
            }
          }
        });
      }
      return (/** @type {number[]} */ values,/** @type {number} */ mix,project=false)=>{
        if(kind==='pitch' && !project && !held) {
          const note=values[213]+12;
          const bottom=note<48 || note>72 ? clamp(Math.floor(note)-12,12,89) : 48;
          if(bottom!==pianoBase) { pianoBase=bottom; base=''; }
        }
        p=values; mixVal=mix; projecting=project;
        out=[];marks=[];at={};liveTasks=[];
        maps.clear();
        ({space:room,delay,eq:equalizer,filter,drive,dynamics,modulation,pitch:piano,beat:slices})[kind]();
        // Recessed input/output trim meters, mix rail, and SAFE/EVEN flags.
        if(!small) {
          const my=Y0+h+27;
          group(['mix'],()=>{
            rect(X0,my,w,3,'fs-grid lab-meter-bg');
            path('M'+X0+' '+round(my+1.5)+'L'+X(mixVal)+' '+round(my+1.5),'fs-out');
            label(X0-6,my+4.5,msg('disp-mix'),'end','lab-micro');
          });
          const badgeFields=[safeIdx,evenIdx].filter(i=>i>=0);
          if(badgeFields.length && (safeOn || evenOn)) group(badgeFields,()=>{
            const badgeY=stacked?12:13, lineY=stacked?16:17;
            let right=X0+w;
            if(safeOn) {
              path('M'+(right-safeW)+' '+lineY+'h'+safeW,'fs-limit',.8);
              label(right-safeW/2,badgeY,safeText,'middle','lab-tag');
              right-=safeW+4;
            }
            if(evenOn) {
              path('M'+(right-evenW)+' '+lineY+'h'+evenW,'fs-rule',.85);
              label(right-evenW/2,badgeY,evenText,'middle','lab-tag');
            }
          });
          const channel=val(matrix+96);
          for(const j of [0,1]) group([matrix-5+j,matrix+96,...(kind==='space'?[51]:[])],()=>{
            const baseX=j?X0+w+(kind==='filter'?26:10):8;
            const v=norm(matrix-5+j);
            const xs=[];
            for(const side of [0,1]) {
              const sx=baseX+side*(kind==='space'?3+7*norm(51):5);
              xs.push(sx);
              const a=channel===0||channel===side+1?1:channel===3?.7:channel===4?.5:.18;
              rect(sx-1.25,Y0,2.5,h,'fs-grid lab-meter-bg');
              path('M'+round(sx)+' '+round(Y0+h)+'V'+round(Y0+h*(1-v)),'fs-out thin',round(a*.65));
            }
            label(baseX+2.5,Y0+h+14,msg(j?'out':'in'),'middle','lab-micro');
            liveTasks.push((lv,lo,wd)=>{
              if(wd==='live' && levels) for(const sx of xs)
                livePath(lo,'M'+round(sx)+' '+round(Y0+h)+'V'+round(Y0+h*(1-unit(1+levels[j]/60))),'lab-live');
            });
          });
        }
        /** @param {ArrayLike<number>} bins @param {number} maxHz */
        const spectrumPath=(bins,maxHz)=>{
          const denom=Math.max(1,bins.length-1), logSpan=Math.log(maxHz/20), scale=Math.log(1000)/logSpan;
          let d='', prevU=0, prevY=0;
          for(let i=0;i<bins.length;i++) {
            const u=(i/denom)*scale, y=unit(1+(bins[i]??-90)/90);
            if(u<=1) {
              d+=(i?'L':'M')+point(u,y);
              prevU=u; prevY=y;
            } else {
              if(i>0 && prevU<1) {
                const frac=(1-prevU)/(u-prevU);
                d+='L'+point(1,prevY+(y-prevY)*frac);
              }
              break;
            }
          }
          return d;
        };
        liveTasks.unshift((lv,lo)=>{
          if(!lv || !spectrum) return;
          const maxHz=kind==='eq'?18000:20000;
          for(const bins of spectrum) {
            const sp=spectrumPath(bins,maxHz);
            if(!sp) continue;
            if(kind==='eq') liveFill(lo,sp+'L'+point(1,0)+'L'+point(0,0),.09,'var(--fx-signal)');
            livePath(lo,sp,'lab-live',.23);
          }
        });
        return {base,ink:'<g class="lab-result">'+out.join('')+'</g>'+marks.join(''),at,tasks:liveTasks};
      };
  }
  let active=false;
  return {handles,look,mount,hear,kinds:sheet.live, moving:()=>active,
    meterRow:(word,still)=>{
      if(kind!=='loop') return [face.enabled?.(),levels,word==='live' && W.S88FxShapes.insertRow(face.place)];
      const data=W.S88FxShapes.insertRow(face.place,71)?.slice(55);
      const pic=loopPicture(face.place);
      return [face.enabled?.(),W.S88.transport?.playing,...decks.map(i=>pic?.[3+2*i]),still?data?.filter((v,i)=>i%2===0):data];
    },
    reset(){active=false;levels=last=spectrum=null;singing=[];staticCache=null;smooth.clear();}};
}
W.S88Labs = { sounds, presetBank, presetItems, presetShelf, stepPreset, partAt, oscillator, parameter, help, icon, glyphs, fieldKey, field, groups, board, shape, position, library, encode, decode, measureText };
})(window);

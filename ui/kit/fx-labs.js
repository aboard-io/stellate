// The shared board inside fx-face. Controls, gestures, taps, comparison and listening
// belong to the ordinary face. This file holds only layout, selection and the preset bank.
(function (W) {
'use strict';
const msg = (key, args) => W.S88L10n.t('labs-' + key, args);
const clamp = x => Math.max(0, Math.min(100, x));
const wave = n => n === 7 ? msg('follower') : n > 4 ? msg('envelope', { n: n - 4 }) : msg('wave', { n });
const multiplier=p=>.0625*64**(p[0]/100)/.75;
const sequence = n => Array.from({ length: n }, (_, i) => i);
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
const gain = db => 10**(db/20);
const knee = x => x / Math.sqrt(1 + x * x), fold = x => { const t = (x + 1) / 4, u = t - Math.floor(t); return u < 0.5 ? 4 * u - 1 : 3 - 4 * u; };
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
function made(kind, db) {
  const far = db / 48, full = Math.min(1, db / 18), all = f => ({ g: gain(db), f, noise: 0 });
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
  const soft = x => { x = clamp(x, -3, 3); return x * (27 + x * x) / (27 + 9 * x * x); };
  return kind === 10 ? { g: gain(db * 0.5), f: soft, noise: far * 1.2 } : all(soft);
}
const LEANS = 0.8;
/** where a lean stands: with Bits never on the edge between two steps @param {number} kind @param {number} db @param {number} lean -1 to 1 */
function leaning(kind, db, lean) { const b = lean * LEANS; if (kind !== 9) return b; const q = Math.pow(2, -9 + 8.5 * Math.min(1, db / 48)), n = Math.floor(b / q + 0.5) * q; return n + clamp(b - n, -q / 4, q / 4); }
/** out for in, its rest taken away @param {number} kind @param {number} db @param {number} lean -1 to 1 @param {number} x */
function driveCurve(kind, db, lean, x) { const c = made(kind, db), b = leaning(kind, db, lean); return c.f(x * c.g + b) - c.f(b); }

const motionAxes=[[],[2,3,5,4,8],[2,3,4],[2,3,4,8],[2,3,5,4],
  [2],[2],[2,3],[2,3],[2,3,4],[2],[2],[2,3,8]];
const motionStart=id=>[[0,20,50,20,50,0,0,26,40,51,80,0,62][id],id===7?16:50];
const beatNames=[[],['source'],[null,null,null,null,'kind-33','drop'],
  ['depth','soft','open'],[],['position','size-label','density','kind-50','spread-label','return-label'],
  ['kind-50'],['amount-label'],['cut'],['kind-75','period','duration','fade-label',null,'duck'],
  ['kind-83'],['amount-label','time','return-label'],['amount-label','size-label','return-label']];
function field(ctx, k) {
  const { sheet } = ctx;
  let q=sheet.params[k];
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
  if (!row || row.length!==sheet.params.length+19 || (sheet.lab.kind!=='beat' && row.at(-1)!==sheet.lab.count)) return;
  if (sheet.lab.count>4) return k<sheet.lab.matrix && !sheet.lab.fields[k]?.[3] ? row[k+3] : undefined;
  if (k>=0 && k<4) return row.at(k-16);
  if (k>=11 && k<sheet.lab.sources && (k-11)%7<2)
    return row.at(-12+2*Math.floor((k-11)/7)+(k-11)%7);
}

function board({ h, ctx, sheet, control, shown, status, wider, hears }) {
  const { host } = ctx, { sources, matrix } = sheet.lab;
  const {count,stride,orders:last}=sheet.lab, space=sheet.lab.kind==='space', taps=count===16, eq=sheet.lab.kind==='eq';
  const mod=sheet.lab.kind==='modulation', vocal=sheet.lab.kind==='pitch', beat=sheet.lab.kind==='beat';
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
  const btn = (label, action) => h('button', { type: 'button', class: 'pl-b pl-q', onclick: action }, label);
  const pick = (label, items, v, change) => h('select', { class: 'pl-pick', 'aria-label': label,
    onchange: e => change(+e.target.value,e.target) }, items.map(([value, s]) => h('option', { value, selected: value === v }, s)));
  const front = h('div', { class: 'lab-front' });
  for (const k of [0, 1, 2, 3, 'mix']) {
    const c = control(k);
    c.setAttribute?.('data-lab-setting',String(k));
    front.append(c); shown.push(c);
  }
  const waves = h('div', { class: 'lab-waves' });
  const main=Array.from(front.children);
  let seams, seamCount=0;
  if(beat) {
    const press=btn(msg('beat-now-label'),()=>{});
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
    seams=pick(msg('beat-slices-label'),[],0,i=>{ ctx.cut=i; ctx.refresh(); });
    front.append(press,seams);
  }
  front.append(waves);
  // The seven rows are document data. Keep the same row syntax in the
  // editor, rack, saved preset and song. Only this row changes on a tap.
  function laneEditor(add,pickRow) {
    const row=pickRow;
    const names=[75,67,58,50,83,92,100].map(id=>msg('beat-kind-'+id));
    const rows=W.S88.rowsOf(ctx.x()), line=W.S88.readRow(rows[row],row);
    const cells=h('div',{class:'lab-cells'});
    const text=h('input',{class:'pl-in',value:rows[row],maxLength:480,
      placeholder:'100_ 100 . 60?50 20/', 'aria-label':names[row]});
    const write=value=>{
      rows[row]=W.S88.writeRow(W.S88.readRow(value,row));
      const next=ctx.full(), parts=sequence(8).map(i=>Math.round(next[9+i*7]*.12));
      if(rows[row] && !parts.includes([9,8,7,6,10,11,12][row]) && (row || !parts.includes(3))) {
        const vacant=parts.indexOf(0);
        if(vacant<0) return status(msg('full'));
        slice(next,9+7*vacant,[75,67,58,50,83,92,100][row]);
        next[4]=25;
      }
      ctx.recall(next,{rows,recall:0});
    };
    text.onchange=()=>write(text.value);
    line.forEach((s,i)=>{
      const b=btn(s.much?String(s.much):'·',()=>{
        s.much=s.much?0:row===3?7:row===4?i%2?-60:60:100;
        write(W.S88.writeRow(line));
      });
      b.setAttribute('aria-label',names[row]+' '+(i+1));
      b.setAttribute('aria-pressed',String(!!s.much));
      cells.append(b);
    });
    pane.append(pick(msg('beat-when-75'),names.map((name,i)=>[i,name]),row,
      i=>{ lane=i; key=''; show(); }),add(217+row),cells,text);
  }

  const pane = h('div', { class: 'lab-pane' }), tabs = h('div', { class: 'lab-tabs' });
  const el = h('div', { class: 'lab' }, front, h('div', { class: 'lab-detail' }, tabs, pane));
  let selected = 0, page = space?'output':'parts', key = '', local = true, src = 1, dst = 0, via = 0, controls = [];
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
  const hasOwner = () => !host.rack && host.at?.t != null && host.at.g == null && host.at.pad == null && host.at.loss == null;
  const clocksOf = x => Array.from(x.labClock || [0,0,0,0], code => hasOwner() ? code : code & ~(7<<3));
  ctx.recall = (p, extra = {}) => {
    const type = ctx.x().type;
    if (!ctx.admit(p)) return;
    if (ctx.drafts) {
      const draft = ctx.drafts[ctx.drafts.on];
      draft.p = p.slice();
      if(beat && (extra.rows || extra.recall!==0)) draft.rows=extra.rows||[];
      if (extra.recall !== 0) draft.labClock = clocksOf(extra);
      if (extra.ir != null) draft.ir=extra.ir;
      if (extra.mix != null) draft.mix = extra.mix;
      if (extra.on != null) draft.on = extra.on;
      ctx.drafts.audio.changed();
    } else {
      const args = { type, p, recall:extra.recall??1 };
      if(beat && (extra.rows || args.recall)) args.rows=extra.rows||[];
      if (args.recall) args.labClock=clocksOf(extra);
      if (extra.ir != null) args.ir=extra.ir;
      if (extra.mix != null) args.mix = extra.mix;
      if (extra.on != null) args.on = extra.on;
      if (host.run('insert.lab', args) === false) return status(msg('full'));
    }
    if(count>4 && !p[9+selected*stride]) {
      const active=sequence(count).filter(i=>p[9+i*stride]);
      if(active.length===1) selected=active[0];
    }
    status(''); key = ''; host.paint(); ctx.refresh();
  };
  const choose = tab => { page = tab; key = ''; show(); };
  ctx.choose = i => { selected = i; choose('parts'); ctx.refresh(); };
  // Destination codes 64..95 are depths, 99 is Mix. Keep stored field
  // numbers and song paths independent of the order on the screen.
  const codeOf = k => {
    if (k === 'mix') return 99;
    if (!sheet.params[k] || sheet.lab.fields[k][3]) return -1;
    if (k < matrix) return k<64?k:k-64+.25;
    if (k < matrix+96) return 64+Math.floor((k-matrix)/3);
    return taps || vocal || beat?-1:matrix+k-(matrix+97);
  };
  const rows = sequence(32).map(i => matrix + 3*i);
  function connect(from, to, by=0) {
    const p=ctx.full();
    const k=rows.find(k => p[k]%8===from && p[k+1]===to) ?? rows.find(k=>!p[k]);
    if (k==null) return status(msg('full'));
    change(v=>{ if (!v[k]) v[k+2]=60; v[k]=from+by*8; v[k+1]=to; });
  }
  el.dropWave = (from,k) => {
    const to=codeOf(k);
    if (from>=1 && from<=4 && to>=0) connect(from,to);
  };
  ctx.localReach = (k,v) => {
    const p=ctx.full(), to=codeOf(k);
    let span=0;
    for (const r of rows) if (p[r] && p[r+1]===to) span+=Math.abs(p[r+2]*2-100);
    return span ? [clamp(v-span),clamp(v+span)] : null;
  };
  for (const i of [1,2,3,4]) {
    const chip=btn('∿'+i,()=>{ src=i; openMatrix(true); });
    chip.setAttribute('aria-label',wave(i));
    const suppress=q=>{ if(q.detail) q.stopImmediatePropagation(); };
    chip.onpointerdown=e=>{
      chip.removeEventListener('click',suppress,true);
      if (e.button) return;
      const face=el.closest('.ff'), id=host.id+'.';
      let hit=null, dragged=false, field;
      const move=q=>{
        if (!dragged && Math.hypot(q.clientX-e.clientX,q.clientY-e.clientY)<5) return;
        dragged=true;
        hit?.classList.remove('lab-target');
        hit=document.elementFromPoint(q.clientX,q.clientY)?.closest('[role=slider]');
        const path=hit?.dataset.song || hit?.dataset.k || '';
        const key=path.slice(id.length);
        field=key==='mix'?'mix':Number(key.replace(/^p\./,''));
        if (!face.contains(hit) || !path.startsWith(id) || codeOf(field)<0) hit=null;
        hit?.classList.add('lab-target');
      };
      const end=cancel=>{
        if (!dragged) return;
        chip.addEventListener('click',suppress,{once:true,capture:true});
        hit?.classList.remove('lab-target');
        if (!cancel && hit) el.dropWave(i,field);
      };
      W.S88Hold.start(e,{move,end:()=>end(false),cancel:()=>end(true)});
    };
    waves.append(chip);
  }
  ctx.more = more => choose(more ? 'matrix' : 'parts');
  function openMatrix(lab) {
    local = lab;
    if (wider.getAttribute('aria-expanded') !== 'true') wider.click();
    choose('matrix');
    pane.scrollIntoView({ block: 'nearest' });
  }
  el.matrix = openMatrix;
  function show() {
    ctx.selected = selected;
    const p = ctx.full(), seq = order(taps?4:count, Math.round(p[matrix - 1] * last / 100));
    // One hand-sized grip even when 32 cuts share a phone display.
    if(beat && seamCount!==1+Math.round(.31*p[5])) {
      seamCount=1+Math.round(.31*p[5]);
      ctx.cut=Math.min(seamCount-1,ctx.cut??1);
      seams.replaceChildren(...sequence(seamCount).map(i=>
        h('option',{value:i,selected:i===ctx.cut},msg('beat-seam-label',{n:i+1}))));
    }
    const trackWires = page === 'matrix' && !local ? sheet.params.flatMap((q, k) =>
      sheet.lab.fields[k][3] ? [] : ctx.moves.routes(k).map(([r,i]) => [k,i,r.src,r.via])) : [];
    const now = [page, selected, local, src, dst, via, trackWires, !!ctx.drafts, ...clocksOf(ctx.x()), ...p.filter((_, k) => sheet.lab.fields[k][3])].join(',');
    if (key !== now) {
      if(space) {
        const model=Math.round(p[4]*.11);
        for(const [k,c] of Array.from(front.children).slice(0,4).entries()) {
          c.inert=k===2 ? p[7]>=100/12 : (k===1 && model===10 && !sequence(8).some(i=>[1,2,7].includes(Math.round(p[9+5*i]*.09))));
          if(c.style) c.style.opacity=c.inert?'.45':'';
        }
      }
      const active=globalThis.document?.activeElement;
      const focusId=node=>node.getAttribute('data-k') || node.getAttribute('aria-label') || node.textContent;
      const focus=active && (tabs.contains(active) || pane.contains(active)) && focusId(active);
      key = now; controls = [];
      const add = k => { const c = control(k); controls.push(c); return c; };
      tabs.replaceChildren();
      const tab = (label, active, go) => {
        const b = btn(label, go); b.setAttribute('aria-pressed', String(active)); return b;
      };
      if(mod) {
        const kinds=sequence(count).map(i=>Math.round(p[9+stride*i]*.12));
        const uses=[[1,2,3,4,5,6,7,11,12],[1,2,3,4,5,6,7,11,12],
          [1,2,4,5,6,7,10,11],[1,2,3,4,5,7]];
        const primary=main.slice(0,4);
        front.replaceChildren(...primary,main[4],waves);
        for(const [j,c] of primary.entries()) {
          const synced=!j && p[209]>0;
          c.inert=synced || (!kinds.some(id=>uses[j].includes(id)));
          if(c.style) c.style.opacity=c.inert?'.45':'';
        }
      }
      const parts=taps?sequence(16):seq;
      // Early and Diffuser have their own order ahead of the space.
      if(space) {
        const zone=i=>!p[9+stride*i]?2:p[9+stride*i]<28?0:1;
        seq.sort((a,b)=>zone(a)-zone(b));
      }
      const single=p[9+selected*stride] && !parts.some(i=>i!==selected && p[9+i*stride]);
      if(count>4 && !single) tabs.append(pick(msg('parts'),parts.map(i=>{
        const k=9+stride*i;
        return [i,name(i)+' · '+W.S88FxShapes.markAt(sheet.params[k],p[k])];
      }),selected,ctx.choose));
      for (const i of parts) {
        if(count>4 && i!==selected) continue;
        const k = 9 + stride * i, title = W.S88FxShapes.markAt(sheet.params[k], p[k]);
        const active = page === 'parts' && i === selected;
        const part = tab(String.fromCharCode(65 + i) + ' · ' + title, active, () => ctx.choose(i));
        part.setAttribute('data-k',host.id+'.part.'+i);
        if (!active) { tabs.append(part); continue; }
        const group = h('div', { class:'lab-order' }, part);
        if(!taps) for (const d of [-1, 1]) {
          const from = seq.indexOf(i), to = from + d;
          if (to < 0 || to >= count) continue;
          if(space && (!p[k] || !p[9+stride*seq[to]] || (p[k]<28)!==(p[9+stride*seq[to]]<28))) continue;
          const title = msg(d < 0 ? 'earlier' : 'later');
          const arrow = btn(d < 0 ? '←' : '→', () => change(v => {
            [seq[from], seq[to]] = [seq[to], seq[from]];
            v[matrix - 1] = encodeOrder(seq);
          }));
          arrow.title = title;
          arrow.setAttribute('aria-label', title);
          group.append(arrow);
        }
        tabs.append(group);
      }
      if(count>4) {
        const next=parts.find(i=>!p[9+stride*i]);
        if(next!=null) {
          const plus=btn('+',()=>{
            const vacant=space && [33,89,56,78,67,44,100,11,22].find(id=>!seq.some(i=>Math.round(p[9+i*stride]*.09)===Math.round(id*.09)));
            const after=selected;
            ctx.choose(next);
            change(v=>{
              if(beat) slice(v,9+stride*next,25);
              else if(vocal) singer(v,9+stride*next,22);
              else if(mod) startPart(v,9+stride*next,42);
              else v[9+stride*next]=vacant || (eq?8:100);
              if((mod || vocal || beat) && next!==after) {
                const ids=seq.filter(i=>i!==next);
                ids.splice(ids.indexOf(after)+1,0,next);
                v[matrix-1]=encodeOrder(ids);
              }
            });
          });
          plus.setAttribute('aria-label',msg('add-point'));
          tabs.append(plus);
        }
        if(p[9+stride*selected]) {
          const minus=btn('−',()=>change(v=>{v[9+stride*selected]=0;}));
          minus.setAttribute('aria-label',msg('take-point'));
          tabs.append(minus);
        }
      }
      tabs.append(tab(msg('output-label'), page === 'output', () => choose('output')));
      pane.replaceChildren();
      pane.classList.toggle('matrix', page === 'matrix');
      if (page === 'output') {
        if(!mod && !vocal) pane.append(add(4));
        if(mod) {
          pane.append(add(209),add(4),add(5),add(6),add(7),add(8));
        } else if(space) {
          const model=Math.round(p[4]*.11);
           {
            if(model===10) {
              pane.append(add(53));
              if(p[53]>=90 && !host.rack) {
                const names=W.S88D.sampleGroups().map(g=>g.group);
                pane.append(pick(msg('space-ir-100'),[[-1,'–'],...names.map((s,i)=>[i,s])],
                  names.indexOf(ctx.x().ir),i=>ctx.recall(p,{recall:0,ir:names[i]||''})));
              }
            }
            if(model<=4 || model===7 || model===8 || model===11) pane.append(add(5));
            if(model<=4 || model===7 || model===8) pane.append(add(6));
            if(model<=7) pane.append(add(49));
            if(model<=4 || model===6 || model===7) pane.append(add(50));
            pane.append(add(52));
          }
          pane.append(add(7),add(8),add(51));
        } else if(eq) {
          if(p[4]>=50) for(let k=5;k<=8;k++) pane.append(add(k));
        } else if(taps) {
          const active=parts.filter(i=>p[9+i*5]);
          const pattern=(label,fn)=>btn(msg(label),()=>change(v=>fn(v,active)));
          pane.append(pattern('mirror',(v,ids)=>{
            const times=ids.map(i=>v[11+5*i]), sum=Math.min(...times)+Math.max(...times);
            for(const i of ids) v[11+5*i]=sum-v[11+5*i];
          }),pattern('thin',(v,ids)=>{
            ids.sort((a,b)=>v[11+a*5]-v[11+b*5]);
            ids.forEach((i,j)=>{if(j%2) v[9+5*i]=0;});
          }),pattern('fill',v=>{
            for(const i of parts) if(!v[9+i*5]) {
              v[9+i*5]=100; v[11+i*5]=(i+1)*6.25; v[12+i*5]=25;
            }
          }));
          // Snap once in sounding beats. Further edits are free again.
          pane.append(pick(msg('snap'),['snap','straight','dotted','triplet','swing'].map((s,i)=>[i,msg(s)]),0,(grid,select)=>{
            select.value=0;
            if(grid) change(v=>{
              const factor=multiplier(v)/25;
              for(const i of active) {
                const k=11+5*i, t=v[k]*factor, beat=Math.floor(t);
                const step=[0,.25,.375,1/3][grid];
                const swung=beat+(t-beat<1/3?0:t-beat<5/6?2/3:1);
                v[k]=clamp((grid===4?swung:Math.round(t/step)*step)/factor);
              }
            });
          }));
          for(const [j,id] of seq.entries()) {
            pane.append(add(5+id));
            const arrows=h('div',{class:'lab-order'});
            for(const d of [-1,1]) if(seq[j+d]!=null) {
              const move=btn(d<0?'←':'→',()=>change(v=>{
                [seq[j],seq[j+d]]=[seq[j+d],seq[j]];
                v[matrix-1]=encodeOrder(seq);
              }));
              move.title=msg(d<0?'earlier':'later');
              move.setAttribute('aria-label',move.title+' '+name(id));
              arrows.append(move);
            }
            pane.append(arrows);
          }
        } else if(beat) pane.append(add(5),add(7),add(8));
        else if(vocal) {
          pane.append(add(6),add(7),add(8));
        } else if (p[4] >= (count < 4 ? 75 : 38)) {
          pane.append(add(5));
          if ((count === 4 && p[4] >= 63) || count===3) pane.append(add(7));
          if (count === 4 && p[4] === 100) pane.append(add(8));
        } else if (p[4]) pane.append(add(6));
        for (let k = matrix - 5; k < matrix - (sheet.lab.kind==='dynamics'||count>4?2:1); ++k) pane.append(add(k));
        if(hears && !host.single && sheet.input) {
          const hear=hears(); controls.push(hear); pane.append(hear);
        }
        for (let k=matrix+96;k<p.length;++k) {
          if((beat && k>184) || (vocal && k>200)) continue;
          if(mod && k===209) continue;
          pane.append(add(k));
        }
        pane.append(h('span', null, msg('cost', { n: W.S88.labCost(ctx.x().type, p) })));
      } else if (page === 'parts') {
        const k = 9 + stride * selected;
        pane.append(add(k));
        if(beat) {
          pane.append(add(4));
          const id=Math.round(p[k]*.12);
          beatNames[id].forEach((name,j)=>{ if(name) pane.append(add(k+1+j)); });
          if(id===1) {
            const rows=W.S88.rowsOf(ctx.x());
            pane.append(h('input',{class:'pl-in lab-sequence',value:rows[7],
              'aria-label':msg('beat-order'),placeholder:'1 2 4 3 …',maxLength:480,
              onchange:e=>{
                rows[7]=e.target.value.trim().split(/\s+/).slice(0,32)
                  .map(v=>Math.min(32,Math.max(0,Math.round(Number(v)||0)))).join(' ');
                ctx.recall(p,{rows,recall:0});
              }}));
          }
          laneEditor(add,lane);
        } else if(vocal && p[k]) {
          const id=Math.round(p[k]*.09),style=p[k+4];
          const sung=id===2 && (!style || style===25);
          if(id!==4 && id!==9) pane.append(add(k+4));
          if(id<=2 || id===5 || id===6) {
            pane.append(add(4));
            if(p[4]>83) {
              const grid=h('div',{class:'lab-scale'});
              W.S88.NOTE_NAMES.forEach((name,j)=>{
                const b=btn(name,()=>change(v=>{v[201+j]=100-v[201+j];}));
                b.setAttribute('aria-pressed',String(p[201+j]>=50));
                grid.append(b);
              });
              pane.append(grid);
            }
          }
          if(id===1 && !style) {
            pane.append(add(5),add(213),add(214));
            if(p[214]>=50) pane.append(add(215),add(216),btn(msg('pitch-restore'),()=>change(v=>{
              v[214]=0; v[215]=50; v[216]=v[1];
            })));
          }
          if(id===2 || id===3 || id===5 && style===50) pane.append(add(k+1));
          if(id===4 || sung || id<=3 && !style || id>=6) pane.append(add(k+2));
          if(id===2 || id===3) pane.append(add(k+3));
          if(sung) pane.append(add(k+7),add(6),add(7));
          if(id===3 && style===25) pane.append(add(k+5),add(k+6));
          if(id===3 && style===75) pane.append(add(6),add(7),add(k+6));
          if(id>=5) pane.append(add(k+5),add(k+6));
          pane.append(add(k+8));
        } else if(mod && p[k]) {
          const id=Math.round(p[k]*.12);
          for(const j of motionAxes[id]) pane.append(add(k+j));
          pane.append(h('strong',{class:'lab-group'},msg('band-settings')),add(k+1));
          if(p[k+1]) pane.append(add(k+6));
          if(id!==10) pane.append(add(k+7));
          pane.append(add(k+9));
        } else if(space && p[k]) {
          const id=Math.round(p[k]*.09);
          pane.append(add(k+(id===3?2:1)));
          if([5,8,9].includes(id)) pane.append(add(k+3));
          pane.append(add(k+4));
        } else if(count>4 && p[k]) {
          const adaptive=eq && p[k]>=89;
          for(const j of adaptive?[2,3,4]:sequence(stride-1).map(i=>i+1)) pane.append(add(k+j));
          if(taps) pane.append(add(209),add(4),add(5),add(6),add(7),add(8));
        } else if (p[k]) {
          if (p[4] >= (count < 4 ? 75 : 38)) pane.append(add(k + 1));
          const part = Math.round(p[k]*.28);
          const fields = count!==4 || (part!==14 && part<22) ? [2,3,4,5,6]
            : part>=22 && part<=24 ? [2,5,6] : [2,4,5,6];
          for (const j of fields) pane.append(add(k + j));
        }
      } else {
        const sourcesList = sequence(7).map(i => [i + 1, wave(i + 1)]);
        const dests = sheet.params.flatMap((q, i) => {
          if(sheet.lab.fields[i][3] || (local && codeOf(i)<0)) return [];
          if(i>=matrix && i<matrix+96 && !p[i-2]) return [];
          const part=i>=9 && i<(space?9+count*stride:sources);
          const letter=part?String.fromCharCode(65+Math.floor((i-9)/stride))+' · ':'';
          if(mod && i<sources) {
            if(i>=4 && i<9) return [];
            if(part) {
              const j=(i-9)%stride, kind=Math.round(p[i-j]*.12);
              if(!kind || !(j===9 || (j===6 && p[i-j+1]) || motionAxes[kind].includes(j))) return [];
            }
            q=field(ctx,i);
            if(q.movable===false || q.list) return [];
          }
          return [[local?codeOf(i):i,letter+q.label]];
        });
        if (local) dests.push([99,W.S88L10n.t('fxface-amount')]);
        if (!dests.some(([k]) => k === dst)) dst = dests[0]?.[0]??0;
        const MV = W.S88Movers, track = MV.ALL.map(n => [n, MV.name(n)]);
        if (!local && !track.some(([k]) => k === src)) src = track[0][0];
        pane.append(btn(msg('track'), () => { local = false; src = MV.LFOS[0]; choose('matrix'); }),
          btn(msg('local'), () => { local = true; src = 1; choose('matrix'); }));
        pane.children[+local].setAttribute('aria-pressed', 'true');
        pane.append(pick(msg('source'), local ? sourcesList : track, src, n => { src = n; choose('matrix'); }),
          pick(msg('destination'), dests, dst, n => { dst = n; choose('matrix'); }));
        if (local) pane.append(pick(msg('via'), [[0, msg('via') + ' · ' + msg('none')], ...sourcesList], via, n => { via = n; }));

        const plus = btn(msg('add'), () => {
          if (!local) { ctx.moves.add(dst, src); host.paint(); choose('matrix'); return; }
          connect(src,dst,via);
        });
        plus.disabled = !local && (!!ctx.drafts || !ctx.moves.dest(dst));
        pane.append(plus);
        if (local) {
          for (const k of rows) if (p[k]) {
            const label = wave(p[k] % 8) + ' → ' + (dests.find(d => d[0] === p[k + 1])?.[1] || '—');
            pane.append(h('div', { class: 'lab-wire' }, h('span', null, label + (p[k] > 7 ? ' · ' + msg('via') + ' ' + wave(p[k] >> 3) : '')),
              add(k + 2), btn(msg('remove'), () => change(v => { v[k] = v[k + 1] = 0; v[k + 2] = 50; }))));
          }
          if(src<=4 && !ctx.drafts && !ctx.host.id.startsWith('rack')) {
            const i=src-1, code=clocksOf(ctx.x())[i];
            const mode=code&7;
            const set=(value,shift,bits)=>{
              const clocks=clocksOf(ctx.x());
              clocks[i]=(clocks[i] & ~(bits<<shift)) | (value<<shift);
              if(host.run('insert.lab',{type:ctx.x().type,p:ctx.full(),labClock:clocks,recall:0})!==false) {
                key=''; host.paint(); show();
              }
            };
            const list=labels=>labels.map((s,i)=>[i,s]);
            pane.append(pick(msg('clock'),list(['Hz',msg('division'),msg('follow-clock'),msg('multiply'),msg('restart')]),mode,v=>set(v,0,7)));
            if(mode>=2 && hasOwner()) pane.append(pick(msg('clock-source'),list([msg('beat'),...sequence(4).map(j=>msg('track')+' · '+wave(j+1))]),code>>3&7,v=>set(v,3,7)));
            if(mode===1 || mode===3) for(const shift of [6,10])
              pane.append(pick(msg(shift===6?'turns':'beats'),list(sequence(16).map(j=>String(j+1))),code>>shift&15,v=>set(v,shift,15)));
          }
          const base = sources + (src <= 4 ? 3 * (src - 1) : 12 + 2 * (src - 5));
          for (let j = 0; j < (src <= 4 ? 3 : 2); j++) pane.append(add(base + j));
        } else for (const [k, i, from, by] of trackWires) {
          const label = dests.find(d => d[0] === k)?.[1], read = () => ctx.moves.routes(k).find(([,n]) => n === i)?.[0].amt ?? 0;
          const depth = W.S88Controls.control({ id: host.id + '.move.' + i, label: msg('depth'), shape: 'slider',
            min: -100, max: 100, def: 25, value: read(), format: v => Math.round(v) + '%',
            set: (v, merge) => ctx.moves.amount(i, Math.round(v), merge), done: host.paint });
          controls.push({ show() { depth.sees(read()); } });
          const viaPick = pick(msg('via'), [[0, msg('via') + ' · ' + msg('none')], ...track], by || 0,
            n => { ctx.moves.via(i, n); choose('matrix'); });
          pane.append(h('div', { class: 'lab-wire' }, h('span', null, MV.name(from) + ' → ' + label),
            depth, btn(msg('remove'), () => { ctx.moves.off(i); choose('matrix'); }), viaPick));
        }
      }
      if (focus) {
        const items=[...el.querySelectorAll('button,select,[role=slider]')];
        const target=items.find(n=>focusId(n)===focus) ||
          items.find(n=>n.getAttribute('data-k')===host.id+'.part.'+selected);
        target?.focus({preventScroll:true});
      }
    }
    for (const c of controls) c.show();
  }
  shown.push({ show, position: row => controls.forEach(c=>c.position?.(row)) });
  return el;
}

// A bounded SPL data literal, with an optional recording name for Impulse.
const encode = x => '# ' + x.type + ' 1\nlet sound = ' + JSON.stringify([x.mix, x.on, ...x.p,...(x.labClock || []),...(x.ir?[x.ir]:[]),...(x.type==='BEATLAB'?[x.rows||[]]:[])]) + '\n';
function decode(type, text) {
  const prefix = '# ' + type + ' 1\nlet sound = ';
  if (text.length > 8192 || !text.startsWith(prefix)) throw Error(type);
  const a = JSON.parse(text.slice(prefix.length));
  const spec=W.S88.LABS[type];
  const rows=type==='BEATLAB' && Array.isArray(a?.at(-1))?a.pop():[];
  if(rows.length>8 || !rows.every(s=>typeof s==='string' && s.length<=480)) throw Error(type);
  const ir=type==='VERBLAB' && Array.isArray(a) && typeof a.at(-1)==='string' ? a.pop() : '';
  if(ir.length>64) throw Error(type);
  if (Array.isArray(a) && a.length===spec.matrix+98)
    a.push(...spec.fields.slice(spec.matrix+96).map(q=>q[2]));
  const labClock=Array.isArray(a) && a.length===spec.fields.length+6 ? a.splice(-4) : [0,0,0,0];
  if (!labClock.every(v=>Number.isInteger(v) && v>=0 && v<16384 && (v&7)<=4 && ((v>>3)&7)<=4)) throw Error(type);
  if (!Array.isArray(a) || a.length !== W.S88.LABS[type].fields.length + 2 ||
      !a.every(v => Number.isFinite(v) && v >= 0 && v <= 100) || ![0, 1].includes(a[1])) throw Error(type);
  return { type, mix: a[0], on: a[1], p: a.slice(2), labClock, ...(type==='BEATLAB'?{rows}:{}), ...(type==='VERBLAB'?{ir}:{}) };
}
function library(ctx, status) {
  const type = ctx.x().type, id = 's88.labs.' + type;
  let entries;
  try { entries = JSON.parse(localStorage.getItem(id) || '[]'); } catch { entries = []; }
  const save = next => {
    try { localStorage.setItem(id, JSON.stringify(next)); status(''); }
    catch { status(msg('failed')); }
  };
  const naming = (value, replacing) => {
    const name = W.prompt(msg(replacing ? 'rename' : 'save'), replacing?.name || '')?.trim().slice(0, 28);
    if (!name || entries.some(e => e.name === name)) return;
    save([...entries.filter(e => e !== replacing), { name, value }]);
  };
  const load = text => {
    try { const value = decode(type, text); ctx.recall(value.p, value); }
    catch { status(msg('failed')); }
  };
  const factory = (W.S88L?.presets?.inserts || [])
    .filter(q => q.insert?.type === type && q.insert.p.length === ctx.x().p.length)
    .map(({name, insert}) => ({
      label: name, go: () => ctx.recall(insert.p.slice(), insert)
    }));
  const current = () => encode({ type, rows:ctx.x().rows, ir:ctx.x().ir, labClock:ctx.x().labClock, p: ctx.full(), mix: ctx.x().mix ?? 100, on: ctx.x().on ?? 1 });
  return [{ label: msg('save'), go: () => naming(current()) },
    { label: msg('export'), go() {
      const a = document.createElement('a');
      a.download = type.toLowerCase() + '.spl'; a.href = URL.createObjectURL(new Blob([current()], { type: 'text/plain' }));
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } },
    { label: msg('import'), go() {
      const file = document.createElement('input'); file.type = 'file'; file.accept = '.spl';
      file.onchange = async () => { const f = file.files[0]; if (f) load(f.size <= 8192 ? await f.text() : ''); };
      file.click();
    } }, ...entries.flatMap(e => [{ label: e.name, go: () => load(e.value) },
      { label: msg('rename') + ' · ' + e.name, go: () => naming(e.value, e) },
      { label: msg('delete') + ' · ' + e.name, go: () => { if (W.confirm(msg('delete-ask'))) save(entries.filter(q => q !== e)); } }]), '-', ...factory];
}

// Live spectra and pairs of peak readings come from the insert taps.
// Stopped faces use an engine probe, with a settings sketch while it arrives.
let gesture=0;
// Two bars on the sung editor's lines. Silence leaves a gap in each trace.
// The tap supplies the lead, the same insert reading supplies its companions.
function piano(face) {
  const lines=[];
  let low=48,clock=0,width=1,height=1;
  const handles=[
    {k:2,role:'speed',drag:(dx,dy,v)=>clamp(v+dx*130/width)},
    {k:213,role:'note',drag:(dx,dy,v)=>clamp(Math.round(v-dy*24/height))}
  ];
  function hear(kind,d) {
    if(kind!=='pitch') return;
    const row=W.S88FxShapes.insertRow(face.place);
    const voices=row?.at(-1)===8?row.slice(-10,-2):[];
    const at=Number(d.at)||0;
    if(at<clock-.1) lines.length=0;
    clock=at;
    const n=d.heard.length;
    for(let i=0;i<n;i+=4) {
      const time=clock-(n-i-1)*(face.bpm?.()||120)/15*64/(W.S88FxShapes.rate());
      lines.push([time,d.heard[i],d.given[i],...voices]);
    }
    const first=lines.findIndex(a=>a[0]>=at-2*(face.bar?.()||16));
    if(first>0) lines.splice(0,first);
    if(lines.length>1600) lines.splice(0,lines.length-1600);
  }
  function look(w,h,word,track) {
    width=w; height=h-28;
    const p=face.p(),s=face.song?.()||W.S88.song,tr=face.track?.();
    const mode=Math.round(p[4]*.03);
    const editor=W.S88App.sung;
    const chord=mode===1 && word && W.S88FxShapes.insertRow(face.place)?.at(-12);
    const allowed=editor.pitches(s,tr,mode>=2?{to:'semitone'}:{});
    const selected=Math.round(p[213])+12;
    const note=n=>editor.pitchOf(s,tr,n)??n;
    const live=word && lines.length;
    const span=2*(face.bar?.()||16);
    const probe=!live && !face.small && !word && track && face.unit &&
      track.see(face.unit({view:'notes',phrase:example,ref:s.ref,tuning:tr?.tuning||s.tuning}));
    const data=live?lines:probe?probe.given.map((v,i)=>[i*probe.step/3.6*span,example[2*i],v]):[];
    const from=live?clock-span:0;
    const heard=data.at(-1)?.[1];
    const centre=heard || note(selected);
    if(centre<low+1 || centre>low+23) low=Math.floor(centre)-12;
    const y=v=>8+height*(1-(v-low)/24);
    const x=t=>34+Math.max(0,(t-from)/span)*(w-46);
    const out=[];
    for(let k=0;k<128;k++) {
      const value=note(k);
      if(value<low || value>low+24) continue;
      const on=mode===3?p[201+k%12]>=50:
        chord?chord&(1<<(k%12)):allowed.some(n=>Math.abs(n-value)<.001);
      const cls=k===selected?'fs-limit':on?'fs-note':'fs-grid';
      out.push(`<path class="${cls}" d="M29 ${y(value)}H${w-8}"/>`);
      if(!face.small && (k===selected || k%12===0 && Math.abs(k-selected)>2))
        out.push(`<text x="2" y="${y(value)+4}">${W.S88.NOTE_NAMES[k%12]}${Math.floor(k/12)-1}</text>`);
    }
    for(let j=1;j<=10;j++) {
      let d='',pen='M';
      for(const q of data) {
        if(!q[j] || q[0]<from) { pen='M'; continue; }
        d+=pen+x(q[0]).toFixed(1)+' '+y(q[j]).toFixed(1);
        pen='L';
      }
      if(d) out.push(`<path class="${j===1?'fs-in':'fs-out'}" opacity="${j<=2?1:.55}" d="${d}"/>`);
    }
    const speed=38+p[2]*.01*(w-84);
    out.push(`<path class="fs-rule" d="M38 ${h-10}H${speed}"/>`);
    return {html:out.join(''),text:W.S88.pitchDelay(p)?msg('pitch-latency'):msg('pitch-instant'),word:live?word:probe?'test':'settings',
      at:{note213:[w-23,Math.max(8,Math.min(h-22,y(note(selected))))],speed2:[speed,h-10]}};
  }
  const example=W.S88FxShapes.sungPhrase(n=>[0,2,4,5,7,9,11].includes(n%12));
  return {look,hear,handles,kinds:['pitch'],reset(){ lines.length=0; clock=0; }};
}
// The audio thread supplies four six-bit peaks per word. The tape is
// circular, so the oldest light is just ahead of the writing head.
function slices(face) {
  let width=1,count=16;
  const handles=[{k:2,role:'chance',drag:(dx,dy,v)=>clamp(v+100*dx/width)},
    ...sequence(32).map(i=>({k:185+i,role:'cut',drag:(dx,dy,v)=>clamp(v+100*dx*count/width)}))];
  function look(w,h,word) {
    const p=face.p(), row=W.S88FxShapes.insertRow(face.place)?.slice(-16);
    count=1+Math.round(.31*p[5]);
    width=Math.max(1,w-48);
    const x=t=>24+width*t/count, y=h*.32, out=[], at={};
    const live=row && word==='live' && row[4]>=0;
    const head=live?row[4]:-1, step=live?row[5]>>7:-1;
    const reading=live?((row[5]>>1)&63)-1:-1;
    const edge=i=>x(i+(p[185+i]-50)/100);
    const light=(x,y,w,h,a)=>out.push('<rect fill="currentColor" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" opacity="'+a+'"/>');
    light(24,y,width,1,.25);
    if(!live && p[4]<12.5) light(edge(count-1),3,width/count,2*y,.2);
    if(live) {
      for(let i=0;i<40;i++) {
        const peak=(row[6+(i>>2)]>>((i%4)*6))&63;
        const r=y*.84*peak/63;
        if(r) light(24+i*width/40,y-r,width/43,2*r,.7);
      }
      if(reading>=0) light(edge(reading),3,width/count,2*y,.22);
      light(x(head),3,2,2*y,row[5]&1?1:.55);
    }
    for(let i=0;i<count;i++) {
      const u=Math.max(12,edge(i));
      light(u,3,1,2*y,.5);
      if(i===Math.min(count-1,face.cut?.()??1)) at['cut'+(185+i)]=[Math.max(23,u),y];
    }
    const steps=face.rows?.() || [];
    for(let j=0;j<7;j++) {
      const n=1+Math.round(p[217+j]*.15), dh=(h-2*y-14)/7;
      const line=W.S88.readRow(steps[j],j);
      for(let i=0;i<n;i++) {
        const a=line[i], lit=live && step%n===i;
        light(24+i*width/16,2*y+5+j*dh,width/16-1,Math.max(1,dh-1),
          lit?1:a.much?.25+.5*a.likely/100:.09);
      }
    }
    at.chance2=[24+width*p[2]/100,h-8];
    return {html:out.join(''),at,word:live?'live':'settings',text:''};
  }
  return {handles,look,hear(){},reset(){},kinds:['level']};
}
function shape(face) {
  if(face.sheet.lab.kind==='beat') return slices(face);
  if(face.sheet.lab.kind==='pitch') return piano(face);
  const {count,stride,matrix}=face.sheet.lab, space=face.sheet.lab.kind==='space', eq=face.sheet.lab.kind==='eq', taps=count===16;
  const mod=face.sheet.lab.kind==='modulation';
  const dynamics=face.sheet.lab.kind==='dynamics';
  let left=0,top=0,travel=1;
  const axis=(p,k)=>mod?p[k]:eq?clamp(p[k]+(p[0]-50)*.203795):taps?clamp(p[k]*multiplier(p)/travel):pitch(p,k);
  const heightOf=(p,k)=>mod?p[k+1]:eq?clamp(50+(p[k+1]-50)*p[1]*.02):taps?p[k+1]:resonance(p,k);
  const filter = face.sheet.lab.kind === 'filter', small = face.small;
  let w = 1, h = 1, peaks=null, last=null, when=0, spectrum=null, marks=[];
  const trail=[];
  function hear(kind,d) {
    if (kind==='spectrum') spectrum=[d.in.slice(),d.out.slice()];
    if (kind==='level') {
      peaks=[Math.max(...d.in),Math.max(...d.out)];
      if (!filter) {
        trail.push(peaks);
        if (trail.length>18) trail.shift();
      }
    }
  }
  function meter(word) {
    const loc=face.place;
    if (!word || !loc) return null;
    const row=W.S88FxShapes.insertRow(loc);
    if (row!==last) { last=row; when=performance.now(); }
    return row && performance.now()-when<250 && row.length===face.sheet.params.length+19 &&
      row.at(-1)===count ? row.slice(-16) : null;
  }
  // A and B edit their own offsets. The two reference sliders still
  // move both. The same gesture ID covers both axes, including in a rack.
  const span = 6 * Math.log2(1000);
  const pitch = (p,k) => clamp(p[0] + (p[k]-50)*100/span);
  const resonance = (p,k) => clamp(p[1] + 2*(p[k+1]-50));
  let seconds=1, decay=.55;
  const handles = space ? [2,5,6].map(k=>({k,role:'x',
    drag:(dx,dy,v)=>clamp(v+dx*seconds/w*(k===2?500:50/decay))
  })) : dynamics ? [
    {k:0,role:'x',drag:(dx,dy,v)=>clamp(v+dx*100/w)},
    {k:1,role:'y',drag:(dx,dy,v)=>clamp(v+dy*100/h)}
  ] : mod || filter || eq || taps ? sequence(count).map(i=>11+i*stride).map((k,part) => ({
    k, part, role: 'x',
    bind(e, el, show) {
      const letter=String.fromCharCode(65+part);
      const label = filter?msg('point',{name:letter}):letter+' · '+face.sheet.params[k].label+' ↔ '+face.sheet.params[k+1].label+' ↕';
      e.tabIndex = 0;
      e.setAttribute('role','slider');
      e.setAttribute('aria-valuemin','0');
      e.setAttribute('aria-valuemax','100');
      e.setAttribute('aria-label',label);
      e.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown');
      e.sees = () => {
        const p=face.p(), x=axis(p,k), y=heightOf(p,k);
        if(mod) {
          const ctx={sheet:face.sheet,full:()=>p};
          const kind=Math.round(p[k-2]*.12);
          const other=motionAxes[kind].includes(3)?' ↔ '+field(ctx,k+1).label+' ↕':'';
          e.setAttribute('aria-label',letter+' · '+field(ctx,k).label+other);
        }
        e.setAttribute('aria-valuenow',String(+x.toFixed(2)));
        const single=mod && !motionAxes[Math.round(p[k-2]*.12)].includes(3);
        const text=filter?face.value(0,x)+' · '+face.value(1,y):
          face.value(k,p[k])+(single?'':' · '+face.value(k+1,p[k+1]));
        e.setAttribute('aria-valuetext',text);
        e.style.zIndex=face.selected()===part ? '1' : '';
      };
      const edit = (x,y,id) => {
        const p=face.p();
        if (x!==p[k]) face.put(k,x,id);
        if (y!==p[k+1]) face.put(k+1,y,id);
        show(true);
      };
      const move = (p,dx,dy,id) => {
        if(mod) {
          const kind=Math.round(p[k-2]*.12);
          if(!kind) return;
          const scale=[0,Math.max(10,p[1]*p[k+1]*.002)/50,1.2,3,1.25][kind]??1;
          if(Math.abs(dx)>=100) dx=Math.sign(dx)*100/scale;
          const vertical=motionAxes[kind].includes(3);
          return edit(clamp(p[k]+dx*scale),vertical?clamp(p[k+1]+dy):p[k+1],id);
        }
        if(eq || taps) return edit(clamp(p[k]+dx*(taps?travel/multiplier(p):1)),
          clamp(p[k+1]+dy*(eq?50/Math.max(1,p[1]):1)),id);
        const x=dx ? clamp(50+(clamp(pitch(p,k)+dx)-p[0])*span/100) : p[k];
        const y=dy ? clamp(50+(clamp(resonance(p,k)+dy)-p[1])/2) : p[k+1];
        edit(x,y,id);
      };
      e.addEventListener('keydown', ev => {
        if((mod || eq || taps) && ev.key==='Delete') {
          ev.preventDefault(); face.put(k-2,0,'remove'+(++gesture)); face.done(); return;
        }
        const dx=Number(ev.key==='ArrowRight')-Number(ev.key==='ArrowLeft');
        const dy=Number(ev.key==='ArrowUp')-Number(ev.key==='ArrowDown');
        const edge=ev.key==='Home' ? -100 : ev.key==='End' ? 100 : 0;
        if (!dx && !dy && !edge) return;
        ev.preventDefault(); ev.stopPropagation();
        const step=ev.shiftKey ? .1 : 1;
        move(face.p(),edge || dx*step,dy*step,'point-key'+(++gesture));
        face.done();
      });
      e.addEventListener('dblclick', () => {
        if(eq || taps) { face.put(k-2,0,'remove'+(++gesture)); face.done(); return; }
        const reset=mod?motionStart(Math.round(face.p()[k-2]*.12))
          :[face.sheet.params[k].def,face.sheet.params[k+1].def];
        edit(...reset,'point-reset'+(++gesture));
        face.done();
      });
      // One selected part owns the whole plot, including every copy
      // and notch. Keep a single focusable address for the keyboard.
      const surface=mod?el:e;
      if(mod) el.style.touchAction='pan-y';
      surface.addEventListener('pointerdown', ev => {
        if(mod && ev.pointerType==='touch' && !e.contains(ev.target)) return;
        if (ev.button || (mod && (e.hidden || ev.target.closest('button,select')))) return;
        ev.preventDefault(); ev.stopPropagation();
        e.focus({preventScroll:true});
        const start=face.p().slice(), id='point'+(++gesture);
        const zoom=el.getBoundingClientRect().width/el.offsetWidth || 1;
        W.S88Hold.start(ev,{
          move(q) {
            const scale=(q.shiftKey ? 20 : 100)/zoom;
            move(start,(q.clientX-ev.clientX)*scale/w,(ev.clientY-q.clientY)*scale/h,id);
          },
          end:face.done,
          cancel() { edit(start[k],start[k+1],id); face.done(); }
        });
      });
    }
  })) : [
    { k:0, role:'x', drag:(dx,dy,v)=>clamp(v-dx*100/(w*.39)) },
    { k:2, role:'y', drag:(dx,dy,v)=>clamp(v-dy*100/h) }
  ];
  if(eq) for(let i=0;i<count;i++) for(const sign of [-1,1]) {
    handles.push({k:13+i*stride,part:i,role:sign<0?'low':'high',
      label:String.fromCharCode(65+i)+' · '+face.sheet.params[13+i*stride].label+(sign<0?' ←':' →'),
      drag:(dx,dy,v)=>clamp(v-sign*dx*150/w)});
  }
  function look(width, height, word, track) {
    const measured=meter(word), p=face.p().slice();
    const live=word && peaks && Math.max(...peaks)>-90;
    // The probe engine has no song recordings.
    const recorded=space && Math.round(p[4]*.11)===10 && p[53]>=90;
    const test=!recorded && !dynamics && !small && !live && track && face.unit && track.see(face.unit({view:mod?'field':space?'decay':filter||eq?'response':taps?'taps':'transfer'}));
    if (measured) {
      for (let k=0;k<4;k++) p[k]=measured[k];
      if(mod || space || eq || taps) {
        const row=W.S88FxShapes.insertRow(face.place);
        for(let k=4;k<matrix;k++) p[k]=row[k+3];
      } else for (let i=0;i<count;i++) {
        p[11+7*i]=measured[4+2*i]; p[12+7*i]=measured[5+2*i];
      }
      if (filter) p[0]+=measured[12]*(p[3]-50)/50*4*10.0343;
      else if(!mod && !space && !dynamics && !eq && !taps) p[0]+=measured[12]*(p[3]-50)/50*25;
    }
    const at = {}, a = small ? 2 : 36, b = small ? 2 : filter || taps || eq ? 24 : 48;
    w = Math.max(1, width - a - (small?2:filter||eq||taps?24:18)); h = Math.max(1, height - b - (small ? 2 : 30));
    const X = u => a + u * w, Y = v => b + (1 - v) * h;
    const line = (d, c = 'fs-in') => '<path class="' + c + '" d="' + d + '"/>';
    const graph = fn => line(sequence(181).map(i => (i ? 'L' : 'M') + X(i / 180).toFixed(2) + ' ' + Y(clamp(100 * fn(i / 180)) / 100).toFixed(2)).join(' '), 'fs-out');
    const label = (x, y, t) => small ? '' : '<text x="' + x + '" y="' + y + '" text-anchor="middle">' + t + '</text>';
    let html = '';
    for (let i = 0; i <= 4; ++i) html += '<path stroke="#9da6ab" opacity=".25" d="M' + X(i/4) + ' ' + b + 'v' + h + (filter ? '' : 'M' + a + ' ' + Y(i/4) + 'h' + w) + '"/>';
    let text = '';
    const kind = k => Math.round(p[k] * (filter ? .57 : .28));
    left=a; top=b;
    if(mod) {
      const i=face.selected?.()??0, k=11+stride*i;
      const id=Math.round(p[k-2]*.12), x=p[k]/100, y=p[k+1]/100;
      const tau=2*Math.PI, phase=live && measured ? measured[4] : 0;
      const depth=p[1]/100, spread=p[2]/100, offset=p[3]/100;
      const n=1+Math.round(p[k+3]*.03);
      const dot=(x,y,r,alpha=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+
        '" fill="var(--f)" opacity="'+alpha+'"/>';
      const baseline=(l,r)=>label(a,height-7,l)+label(X(.92),height-7,r);
      const name=k-2;
      text=(String.fromCharCode(65+i)+' · ')+W.S88FxShapes.markAt(face.sheet.params[name],p[name]);
      if([3,6,7,11].includes(id) || (id!==1 && p[k+5]===100)) text+=' · '+msg('fold');
      if(test?.width) for(const [j,v] of test.width.entries())
        html+=line('M'+X(j/10+.05)+' '+Y(0)+'v'+(-v*h*.3));
      if(id) at['x'+k]=[X(x),Y(y)];
      if(id>=1 && id<=3) {
        const flange=id===3, zero=flange && p[k+6]>=50;
        const reach=depth*y*(flange?5:10), centre=x*(flange?5:50)+(zero?5:0);
        const span=id===1?Math.max(10,2*reach):flange?15:60;
        const from=id===1?Math.max(0,centre-span/2):0;
        const time=t=>X(Math.max(0,(t-from)/span));
        html+=baseline(String(+from.toFixed(1)),+(from+span).toFixed(1)+' ms');
        if(zero) html+=line('M'+time(centre)+' '+b+'v'+h,'fs-out thin');
        const total=id===1?n:1;
        for(let j=0;j<total;j++) for(let ch=0;ch<2;ch++) {
          const t=phase+j/(total+1)+ch*offset;
          const drift=id===2?.78*Math.sin(tau*t)+.22*Math.sin(3*tau*t):Math.sin(tau*t);
          const v=Y((2*j+ch+.5)/(2*total));
          html+=line('M'+time(centre-reach)+' '+v+'H'+time(centre+reach),'fs-out thin');
          html+=dot(time(centre+reach*drift),v,4,ch?.65:1);
        }
        at['x'+k]=[time(centre),Y(y)];
      } else if(id===4) {
        // Left response of the closed loop. Include each exact zero
        // between pixels so that narrow notches never skip a frame.
        const sr=W.S88FxShapes.rate(), pi=Math.PI;
        const fc=40*2**(8*x+4*y*depth*Math.sin(tau*phase));
        const g=Math.tan(pi*Math.min(.43*sr,Math.max(20,fc))/sr);
        const fb=.019*(p[k+2]-50);
        const samples=Math.ceil(w), points=sequence(samples+1).map(i=>i/samples);
        html+=baseline('20 Hz · L','20 kHz');
        for(let j=0;j<n;j++) {
          const hz=sr/pi*Math.atan(g*Math.tan((2*j+1)*pi/(4*n)));
          const u=Math.log2(hz/20)/10;
          if(j===Math.floor(n/2)) at['x'+k]=[X(clamp(u*100)/100),Y(.1)];
          if(u<0 || u>1) continue;
          points.push(u);
          html+=dot(X(u),Y(.1),3);
        }
        html+=line(points.sort((a,b)=>a-b).map((u,j)=>{
          const half=2*n*Math.atan(Math.tan(pi*20*2**(10*u)/sr)/g);
          const v=(1-fb)*Math.abs(Math.cos(half));
          const gain=v/Math.hypot(v,(1+fb)*Math.sin(half));
          const db=20*Math.log10(Math.max(1e-5,gain));
          return (j?'L':'M')+X(u).toFixed(2)+' '+Y(.94+.02*Math.max(-42,db)).toFixed(2);
        }).join(' '),'fs-out');
      } else if(id===7) {
        const packed=live && measured ? measured[5+i] : 0;
        const cx=X(.5), cy=Y(.5);
        for(let j=0;j<2;j++) {
          const r=Math.min(w,h)*(j?.25:.45);
          const t=tau*(j?packed%4096:Math.floor(packed/4096))/4096;
          const u=cx+r*Math.cos(t),v=cy+r*Math.sin(t);
          html+='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" class="fs-in" fill="none"/>';
          html+=line('M'+cx+' '+cy+'L'+u+' '+v,'fs-out')+dot(u,v,j?4:6);
          const ear=tau*(.5-offset+(j?-1:1)*spread*.25);
          const ly=cy+.45*h*Math.sin(ear);
          if(spread>.1 || !j)
            html+=label(cx+.41*w*Math.cos(ear),ly+4,spread<=.1?'L+R':j?'R':'L');
        }
        at['x'+k]=[cx,cy];
        html+=baseline(msg('horn')+' '+ +(8*x).toFixed(1)+'×',
          msg('drum')+' '+ +(8*y).toFixed(1)+'×');
      } else if(id) {
        const fixed=[8,9,10].includes(id);
        if(fixed) {
          const delta=id===9?(y-.5)*.1:0;
          for(const v of delta?[x-delta,x+delta]:[x])
            html+=line('M'+X(id===9?(v+.05)/1.1:v)+' '+Y(0)+'V'+Y(1),'fs-out');
          if(id===9) at['x'+k]=[X((x+.05)/1.1),Y(y)];
          html+=baseline(...(id===8?['30','3 kHz']:id===9?['−550','+550 Hz']:['50','150%']));
        } else {
          const curve=f=>graph(f)+(depth && (id===5 || (id===12?y:spread))?dot(X(phase),Y(clamp(100*f(phase))/100),4):'');
          if(id===5) {
            for(const ear of [0,offset*spread])
              html+=curve(t=>1-.5*depth*(1+Math.sin(tau*(t+x+ear))));
          } else if(id===12) {
            html+=curve(t=>x+3/8*y*depth*Math.sin(tau*t));
          } else html+=curve(t=>.5+.5*depth*spread*Math.sin(tau*(t+x)));
          if(id===5 || id===6 || id===11) at['x'+k]=[X(x),Y(.5)];
          html+=baseline('0','360°');
        }
      }
    } else if(space) {
      const model=Math.round(p[4]*.11), sync=Math.round(p[7]*.06);
      const {beats,walls}=face.sheet.lab.geometry;
      const wait=sync?Math.min(1,beats[sync]*60/(face.bpm?.()||120)):p[2]*.002;
      decay=Math.max(model===8?.3:0,.1*200**(p[0]*.01));
      seconds=Math.max(1,Math.ceil(wait+decay*Math.max(1.5,p[5]/50,p[6]/50)),test?.secs||0);
      const atTime=t=>X(Math.min(1,t/seconds));
      text=W.S88FxShapes.markAt(face.sheet.params[4],p[4]);
      if(!sync) at.x2=[atTime(wait),Y(.95)];
      html+=line('M'+atTime(wait)+' '+Y(0)+'V'+Y(1),'fs-out thin');
      const index=sequence(8).find(i=>Math.round(p[9+i*5]*.09)===1);
      if(index!=null) for(let j=0;j<8;j++) {
        const t=wait+walls[j]*(.55+p[1]*.01);
        html+=line('M'+atTime(t)+' '+Y(0)+'V'+Y((1-.09*j)*p[10+index*5]*p[13+index*5]*.0001));
      }
      if(test?.all?.length) for(const [j,band] of [test.low||test.all,test.top].entries())
        html+=line(band.map((db,i)=>(i?'L':'M')+atTime(i*test.secs/band.length).toFixed(1)+' '+Y(1+db/72).toFixed(1)).join(' '),j?'fs-in':'fs-out thin');
      if((model<=4 || model===7 || model===8 || model===11)) {
        for(const k of model===11?[5]:[5,6]) {
          const ratio=model===8 ? k===5?Math.max(.25,p[k]/50):Math.max(.05,Math.min(1,p[k]/50)) : p[k]/50;
          const x=atTime(wait+decay*ratio), end=Y(1/6), y=k===5?end+18:end-28;
          // Separate rails keep the grips reachable when both decays agree.
          at['x'+k]=[x,y];
          html+=line('M'+atTime(wait)+' '+Y(1)+'L'+x+' '+end+'V'+y,k===5?'fs-out':'fs-in');
          html+=label(x+(x>X(.78)?-27:27),y+4,k===5?msg('low'):msg('high'));
        }
      }
      html+=label(17,Y(1)+5,'0 dB')+label(17,Y(1/6)+4,'−60')+label(X(.94),height-7,seconds+' s');
    } else if(eq || taps) {
      const selected=face.selected?.()||0, letter=i=>String.fromCharCode(65+i);
      const enabled=sequence(count).filter(i=>p[9+i*stride]>=(eq?4:25));
      const bar=face.bar?.()||4;
      travel=taps?Math.max(bar,...enabled.map(i=>p[11+i*stride]*.04*multiplier(p)))/4:1;
      if(eq) {
        if(live && spectrum) for(const bins of spectrum)
          html+=line(Array.from(bins,(v,i)=>(i?'L':'M')+X((i+.5)/bins.length).toFixed(1)+' '+Y(clamp(100+v*100/90)/100).toFixed(1)).join(' '));
        for(const db of [-18,0,18]) html+=label(16,Y(.5+db/36)+4,db?db:'0 dB');
        html+=label(a,height-8,'20')+label(X(.5),height-8,msg('frequency'))+label(X(.98),height-8,'18k');
        const sr=W.S88FxShapes.rate();
        const bands=order(8,Math.round(p[matrix-1]*40319/100)).flatMap(i=>{
          const k=11+i*stride, id=Math.round(p[k-2]*.13)-1;
          if(id<0 || id>10) return [];
          const shape=[0,1,2,3,3,3,4,4,4,5,6][id], q=[axis(p,k),heightOf(p,k),
            clamp(p[k+2]-24.719*Math.log(.25+.0175*p[2])),shape*100/6,p[k-1]];
          q[92]=50*((id-3)%3);
          return [W.S88FxShapes.surgicalBand(q,0,sr,measured?.[4+i]||0)];
        });
        const read=W.S88FxShapes.surgicalCurve(bands,Math.round(p[10+stride*selected]/25),100,sr);
        // The matched LR4 branches share phase. Their low magnitudes
        // are 1/(1+r^4) in the same prewarped frequency as the engine.
        const split=100*8**(p[8]/100)*2**((p[0]-50)/50);
        const gain=i=>Math.max(0,1+(p[5+i]-50)*p[1]*.0004);
        const response=hz=>{
          if(p[4]<50) return read(hz);
          const warp=f=>Math.tan(Math.PI*Math.min(.45,f/sr));
          const low=f=>1/(1+(warp(hz)/warp(f))**4);
          const a=low(split), b=low(8*split);
          const sum=a*gain(0)+(1-a)*(b*gain(1)+(1-b)*gain(2));
          return read(hz)+20*Math.log10(Math.max(.000001,sum));
        };
        if(test?.curves?.length) html+=line(test.hz.map((f,i)=>(i?'L':'M')+X(clamp(100*Math.log(f/20)/Math.log(900))/100)+' '+Y(clamp(50+test.curves[0][i]*100/36)/100)).join(' '),'fs-out');
        else html+=graph(t=>.5+response(20*900**t)/36);
      } else {
        html+=line('M'+a+' '+Y(.5)+'h'+w);
        for(let j=0;j<=4*travel;j+=Math.ceil(travel)) html+=label(X(j/(4*travel)),height-8,j+' ♩');
        if(test?.left) for(const [c,values] of [test.left,test.right].entries())
          values.forEach((v,i)=>{if(v>.002 && i*test.beats/values.length<=4*travel)
            html+=line('M'+X(i*test.beats/values.length/(4*travel))+' '+Y(.5)+'V'+Y(.5+(c?-.45:.45)*Math.min(1,v)));});
      }
      for(const i of enabled) {
        const k=11+stride*i, u=axis(p,k)/100,v=heightOf(p,k)/100,x=X(u),y=Y(v);
        at['x'+k]=[x,y];
        if(taps) {
          const pan=p[k-1]*.02-1, feeds=i===Math.round(p[209]*.15);
          html+=line('M'+x+' '+Y(.5+.5*v*Math.min(1,1-pan))+'V'+Y(.5-.5*v*Math.min(1,1+pan)),'fs-out');
          if(feeds && u>0) for(let j=2;j<=16 && j*u<=1;j++)
            html+=line('M'+X(j*u)+' '+Y(.5)+'v'+(-h*v*.5*(p[1]*.0095)**(j-1)),'fs-out thin');
          html+=label(x,Y(.5)+5,letter(i)+(feeds?' ↺':''));
        } else if(i===selected && p[k-2]<12) {
          const q=.35*(20/.35)**(p[k+2]/100)/(.25+.0175*p[2]);
          const reach=Math.max(45/w,Math.asinh(.5/q)/Math.log(900));
          for(const s of [-1,1]) if(u+s*reach>=0 && u+s*reach<=1)
            at[(s<0?'low':'high')+(k+2)]=[X(u+s*reach),Y(.25+.5*v)];
        }
        if(i===selected) {
          text=letter(i)+' · '+W.S88FxShapes.markAt(face.sheet.params[k-2],p[k-2])+' · '+(face.value?.(k,p[k])||'');
          html+='<circle class="fs-out thin" fill="none" cx="'+x+'" cy="'+y+'" r="14"/>';
        }
      }
    } else if(dynamics) {
      const knee=p[0]/100, ratio=16**(p[1]/100);
      const curve=u=>u<knee?u:knee+(u-knee)/ratio;
      html+=line('M'+X(0)+' '+Y(0)+'L'+X(1)+' '+Y(1))+graph(curve);
      html+=label(X(.1),height-8,'−60 dB')+label(X(.94),height-8,'0 dB');
      if(p[face.sheet.lab.matrix+97]>=50) {
        const y=Y(.8+.002*p[face.sheet.lab.matrix+98]);
        html+=line('M'+X(0)+' '+y+'H'+X(1),'fs-limit');
      }
      at.x0=[X(knee),Y(knee)]; at.y1=[X(.98),Y(curve(.98))];
      text=msg('reference')+' · '+(.6*p[0]-60).toFixed(1)+' dB · '+ratio.toFixed(1)+'×';
    } else if (filter) {
      const sections = [9, 16].map(k => ({
        f: pitch(p,k+2) / 100,
        r: resonance(p,k+2) / 100, kind: kind(k)
      }));
      const simple = !p[4] && sections.every(s => s.kind <= 4);
      const hz = t => Math.tan(Math.PI * 20 * 1000 ** t / 48000);
      const spectrumOn=live && spectrum;
      const ordinate=db=>Y(clamp(spectrumOn ? 100+db*100/90 : 80+db*100/60)/100);
      for (const db of spectrumOn ? [0,-30,-60,-90] : [12,0,-24,-48]) {
        const y=ordinate(db);
        html+=line('M'+a+' '+y+'h'+w,db===0?'fs-in':'fs-grid');
        html+=label(17,y+4,(db>0?'+':'')+db+(db===0?' dB':''));
      }
      if (live && spectrum) {
        for (const [j,bins] of spectrum.entries())
          html+=line(Array.from(bins,(v,i)=>(i?'L':'M')+X((i+.5)/bins.length).toFixed(1)+' '+ordinate(v).toFixed(1)).join(' '),j?'fs-out thin':'fs-in');
      } else if (test?.curves?.length) {
        html+=line(test.hz.map((f,i)=>(i?'L':'M')+X(clamp(100*Math.log(f/20)/Math.log(1000))/100)+' '+ordinate(test.curves[0][i])).join(' '),'fs-out');
      } else if (simple) html += graph(t => {
        let gain = 1;
        for (const s of sections) if (s.kind) {
          const r = hz(t) / hz(s.f), d = 2 - 1.92 * s.r;
          gain *= [1, 1, r*r, r, Math.abs(1-r*r)][s.kind] / Math.hypot(1-r*r, d*r);
        }
        return .8 + Math.log10(Math.max(1e-5, gain)) / 3;
      });
      for (const [i, s] of sections.entries()) if (s.kind) {
        const x = X(s.f), y = Y(s.r);
        if (i===(face.selected?.()||0)) {
          text=String.fromCharCode(65+i)+' · '+W.S88FxShapes.markAt(face.sheet.params[9+7*i],p[9+7*i]);
          html+='<circle class="fs-out thin" fill="none" cx="'+x+'" cy="'+y+'" r="14"/>';
        }
        html += line('M' + x + ' ' + Y(0) + 'V' + y, 'fs-out thin');
        html+=label(x,y<32?y+24:y-14,i?'B':'A');
        at[i ? 'x18' : 'x11']=[x,y];
      }
      html += label(X(0), height-8, '20') +
        label(X(.5), height-8, msg('frequency')) + label(X(.98), height-8, '20k');
    } else {
      const i = face.selected?.() || 0, k = 9 + 7*i;
      marks.forEach((m,j)=>m.setAttribute('aria-pressed',String(i===j)));
      const curve = kind(k)-1, db = Math.min(48,p[k+2]*.48+(p[0]*.48-12)*p[k+4]/100), bite = p[2]/50-1;
      text = String.fromCharCode(65+i) + ' · ' + W.S88FxShapes.markAt(face.sheet.params[k],p[k]);
      const lean = Math.min(1,Math.max(-1,p[k+3]/50-1+.45*bite*Math.abs(bite)*p[k+4]/100));
      html += line('M'+a+' '+Y(0)+'L'+X(1)+' '+b);
      const fn = u => .5 + .5 * driveCurve(curve,db,lean,2*u-1);
      if (test?.y) html+=line(test.y.map((y,i)=>(i?'L':'M')+X(i/(test.y.length-1))+' '+Y(clamp(50+50*y)/100)).join(' '),'fs-out');
      else if (curve>=0 && curve<13) html += graph(fn);
      if (live) for (const [j,[input,output]] of trail.entries()) {
        const point=db=>.5+.5*Math.min(1,10**(db/20));
        html+='<circle cx="'+X(point(input))+'" cy="'+Y(point(output))+'" r="3" fill="var(--f)" opacity="'+((j+1)/trail.length)+'"/>';
      }
      if (!small && p[157]) text+=' · '+msg('loop',{ hz:+(1000**(p[158]/100)).toFixed(1) });
      const knee = .56 + .39*clamp(100-p[0])/100;
      at.x0 = [X(knee),Y(curve>=0 && curve<13 ? clamp(fn(knee)*100)/100 : .7)];
      at.y2 = [X(.5),Y(p[2]/100)];
      html += label(16, b+6, '+1') + label(16,Y(.5),msg('out')) + label(16,Y(0),'−1') +
        label(a,height-8,'−1') + label(X(.5),height-8,msg('in')) + label(X(1),height-8,'+1');
    }
    if (live) for (const [j,db] of peaks.entries()) {
      const u=clamp(100+db*100/60)/100;
      html+=line('M'+(width-12+j*7)+' '+Y(0)+'V'+Y(u),j?'fs-out':'fs-in');
    }
    return { html, at, word: live ? word : test ? 'test' : 'settings', text };
  }
  function mount(el) {
    if (small || filter || dynamics || space) return;
    if(mod) {
      el.addEventListener('click',ev=>{
        const p=face.p().slice(), i=face.selected?.()??0, k=9+i*stride;
        if(p[4] || p[k] || ev.detail>1 || ev.target.closest('.fs-grip')) return;
        const box=el.getBoundingClientRect();
        p[k]=8;
        p[k+2]=clamp((ev.clientX-box.left)*100/box.width);
        p[k+3]=clamp((box.bottom-ev.clientY)*100/box.height);
        p[k+4]=50;
        p[k+7]=p[k+8]=0;
        face.recall(p); face.choose(i);
      });
      return;
    }
    if(eq || taps) {
      el.addEventListener('click',ev=>{
        if(ev.target.closest('.fs-grip') || ev.detail>1 || (taps && face.p()[210]>=6.25)) return;
        const r=el.getBoundingClientRect(), z=r.width/el.offsetWidth || 1;
        const p=face.p().slice(), i=sequence(count).find(i=>!p[9+i*stride]);
        if(i==null) return;
        const k=11+stride*i;
        p[k-2]=eq?8:100;
        const x=100*((ev.clientX-r.left)/z-left)/w;
        p[k]=clamp(eq?x-(p[0]-50)*.203795:x*travel/multiplier(p));
        const y=100-100*((ev.clientY-r.top)/z-top)/h;
        p[k+1]=clamp(eq?50+(y-50)*50/Math.max(1,p[1]):y);
        face.recall(p); face.choose(i);
      });
      return;
    }
    const {h}=W.S88Plain;
    marks=sequence(4).map(i=>h('button',{
      type:'button', onclick:()=>face.choose(i), 'aria-label':face.sheet.params[9+7*i].label
    }, String.fromCharCode(65+i)));
    el.append(h('div',{class:'lab-marks'},marks));
  }
  return { handles, look, mount, kinds: filter||eq?['level','spectrum']:['level'], hear,
    moving: word=>!!word && (!eq || !peaks || Math.max(...peaks)>-90), reset(){ peaks=last=spectrum=null; trail.length=0; } };
}
W.S88Labs = { field, groups, board, shape, position, library, encode, decode };
})(window);

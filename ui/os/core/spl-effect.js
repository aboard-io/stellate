// S88Effect: an insert effect written in SPL (docs/STELLATE88.md 74; plan 5d2): the numeric part of the language, a
// sample at a time, compiled to the DSP-88's microcode (version 4: blocks or one SAMPLE region, sixteen knobs), as a design a
// USER insert plays. A block, its body SPL itself:
//
//   effect "ONE POLE"                    an effect, its name
//     about "A GENTLE LOW-PASS"          what it is, in a line
//     knob CUTOFF = 50                   a knob (16 at most, in order) and where it starts, 0 to 100; read as 0 to 1
//     state y = 0                        a number kept from one sample to the next, and where it starts
//     line echo = 0.5                    a delay line of so many seconds (8 at most, 25.6 seconds in all)
//     drawing HAND = 4                   something drawn by hand, as so many lines (4 drawings at most). The program is made
//                                        with it empty; a command fills it. drawn(HAND, 0, turns) reads its first line
//     let c = 1 - exp(-6.283 * 20 * pow(1000, CUTOFF) / sr)
//     y = y + c * (left - y)             left and right: the sample coming in, and what goes out
//     left = y
//     right = y
//   end
//
// The body runs once a sample: `let` a value of this sample's, a state set for the next, IF (both sides worked out,
// the names each sets chosen between), REPEAT by a number (unrolled), a DEF of numbers or lines (written in where it is called);
// numbers, + - * / %, comparisons, AND OR NOT, and SPL's functions of numbers but ATAN2; sr, bpm and pos (the song's
// sixteenths), trackNote, trackGate and trackVelocity read the transport and track.
// tap(LINE, SECONDS) is the line that far back (between samples, the two either side), write(LINE,
// X) puts this sample's into it, once a sample. A fixed list can map a choice knob to numbers.
// oversample 2, 4 or 8 ... end runs its lines that many times a sample (74.1). A state or a line at the start of a DEF, a
// REPEAT or an oversample block is its own: one for each call, each pass (74.2: copies in a line).
// Knobs, sr and bpm are evaluated once per chunk. The sample loop handles audio and feedback.
// SPL runs the block (S88Spl.block) as a call of the `effects` library (ui/spl/libraries/effects.spl): design.program puts the
// program in the song's designs, the block as written kept on it (its SPL view). reference() writes the same block as a
// plain SPL script over a list of samples: what the program is held to (tests/spl.test.mjs).
'use strict';
(function () {
  const MC = window.S88Micro;
  const filters = new Map([['lowpass','QLP'],['highpass','QHP'],['allpass','QAP'],['bandpass','QBP']]);
  const sweeps=['svfLow','svfBand','svfHigh','svfNotch'];
  const shapers = ['softClip','waveFold'];
  const bandCalls={
    bands:['count','lowHz','highHz','Q','stages'], keyBands:['bank','fallback'],
    rotateBands:['bank','shift'], bandLevels:['bank','attackMs','releaseMs'],
    multiplyBands:['first','second'], mixBands:['bank','mix','gain','highpassHz?','level?'],
    levelled:['timeMs','floor','gain'], sawPair:['fallbackNote','detuneRatio','noise','gain'],
    bandState:['initial']
  };
  const bandOps=Object.keys(bandCalls);
  const gatedFilters=new Map([...filters.keys()].map(name=>[name+'When',name]));
  const phaseCalls={syncPhase:['beats','freeHz'],phaseHz:['rateHz'],phaseFrom:['rateHz','initialTurns'],phaseStep:['turnsPerSample'],blockPhaseHz:['rateHz']};
  const signatures={slideKnob:['knob'],glide:['target','amount'],fastSinTurns:['turns'],cubicSat:['signal'],...bandCalls,...phaseCalls,stepMask:['pattern','step'],noiseBlock:['seed'],noise:['seed'],noiseHz:['seed','rateHz'],lag:['signal','amount'],sampleHold:['signal','trigger'],roundAway:['signal'],softLimit:['signal'],
    beatCycle:['beats'],beatPhase:['beats'],songPhase:['beats'],blockPhase:['beats'],tickHz:['rate'],
    saturate:['signal'],prewarp:['cutoffHz'],scaled:['knob'],softClip:['gain','bias','rate'],waveFold:['gain','bias','rate'],
    sinTurns:['turns'],cosTurns:['turns'],exp2:['exponent'],nextSeed:['seed'],seedNoise:['seed'],
    toDb:['amplitude'],fromDb:['decibels'],peakHold:['signal','releaseMs'],follow:['signal','attackMs','releaseMs'],mono:[],
    tap:['line','seconds'],delaySamples:['line','signal','samples'],feedbackDelay:['line','signal','samples','feedback','damping'],tapSamples:['line','samples'],cubicTap:['line','samples'],blockTap:['line','samples'],write:['line','signal'],drawn:['drawing','line','turns'],
    ...Object.fromEntries(sweeps.map(name=>[name,['signal','cutoffHz','resonance']])),
    ...Object.fromEntries([...gatedFilters.keys()].map(name=>[name,['gate','signal','frequency','Q']])),
    ...Object.fromEntries([...filters.keys()].map(name=>[name,['frequency','Q']]))};
  const chipOps = Object.keys(signatures);
  // What keeps a memory of its own and can be used in a function or a repeat, each place with its own (74.2)
  const owning = new Set(['lag','follow','peakHold','sampleHold','noise','delaySamples','feedbackDelay','phaseHz','phaseFrom','phaseStep',
    ...filters.keys(),...gatedFilters.keys(),...sweeps]);
  // What runs at the song's rate only: the lines, the clocks, the block's own ramps (74.1)
  const songRate = new Set(['tap','tapSamples','cubicTap','blockTap','write','delaySamples','feedbackDelay','beatPhase','songPhase',
    'beatCycle','blockPhase','tickHz','syncPhase','blockPhaseHz','noiseBlock','noiseHz','glide','slideKnob']);
  const OPENS = /^\s*(?:(?:if|repeat|for|while|def|dsp)\b|export\s+(?:def|dsp)\b|oversample\s+\S*\d)/, ENDS = /^\s*end\s*(?:#.*)?$/;
  /** @type {((name: string) => string | null) | null} */
  let libResolver = null;
  const operands = new Map(MC.OPS.map(op=>[op[0],op]));
  const opOf = (/** @type {(string | number)[]} */ c) => String(c[0] ?? '');
  const argN = (/** @type {(string | number)[]} */ c, /** @type {number} */ i) => Number(c[i] ?? 0);
  const opInfo = (/** @type {(string | number)[]} */ c) => operands.get(opOf(c));
  /** @type {WeakMap<(string | number)[], [number, number][]>} */
  const packed = new WeakMap();
  /** @typedef {{ c: number, b?: boolean | undefined } | { r: number, ch: boolean, b?: boolean | undefined }} EffVal */
  /** @typedef {{ f: string, ps: string[], params?: SplParam[] | undefined, retType?: string | null | undefined, exported?: boolean | undefined, body: SplStmt[], line?: number | undefined, lib?: string | null | undefined, isDsp?: boolean | undefined, env?: Record<string, EffDef> | undefined, ns?: Map<string, Record<string, EffDef>> | undefined }} EffDef */
  /** @typedef {{ before: number, after: number, folded: number, propagated: number, lifted: number, eliminated: number }} EffSsaStats */
  // (an effect's values from the top of the first 192, as before a program had 256: its code stays as it was)
  const writable=Array.from({length:192},(_,i)=>i).filter(i=>!MC.isInput(i));

  // Pull single-use output arithmetic out of SAMPLE. B2/B3 carry the
  // wet samples. Each channel can still read its dry input until the
  // final instruction writes B0/B1. State and delay writes stay inside.
  /** @param {(string|number)[][]} pre @param {(string|number)[][]} body
   * @param {number[]} lines @param {number[]} inputs @param {Set<number>} kept */
  function blockOutputs(pre,body,lines,inputs,kept) {
    const fixed=new Set(pre.filter(c=>opInfo(c)?.[1]==='W').map(c=>argN(c,1)));
    const scalar=(/** @type {number} */ r)=>MC.isInput(r)||fixed.has(r);
    /** @type {Map<number,number>} */ const writer=new Map();
    /** @type {Map<number,number>} */ const reads=new Map();
    body.forEach((c,i)=>{
      const op=opInfo(c), d=argN(c,1);
      if (op?.[1]==='W') writer.set(d,writer.has(d)?-1:i);
      for (let j=2;j<=3;j++) if (op?.[j]==='K') reads.set(argN(c,j),(reads.get(argN(c,j))||0)+1);
    });
    /** @type {(string|number)[][]} */ const post=[];
    /** @type {number[]} */ const postLines=[];
    const removed=new Set();
    // When both channels return one value, export it once. Copy the
    // finished block after any gain or mix, preserving the right source line.
    const left=body.find(c=>c[0]==='BK' && c[1]===2);
    const right=body.findIndex(c=>c[0]==='BK' && c[1]===3);
    const rightIns=right>=0 ? body[right] : undefined;
    if (left && rightIns && left[2]===rightIns[2]) {
      removed.add(right);
      const r=argN(left,2);
      reads.set(r,(reads.get(r)||0)-1);
    }
    for (const [channel,input] of inputs.entries()) {
      if (channel===1 && removed.has(right)) {
        post.push(['BMOV',1,0,0]); postLines.push(lines[right] ?? 0);
        continue;
      }
      const wet=2+channel, out=body.find(c=>c[0]==='BK' && c[1]===wet);
      if (!out) throw Error('Missing DSP output');
      const start=post.length;
      let value=argN(out,2);
      while (!kept.has(value) && reads.get(value)===1) {
        const i=writer.get(value);
        const c=i!=null && i>=0 ? body[i] : undefined;
        if (!c || i==null) break;
        const op=opOf(c), a=argN(c,2), b=argN(c,3);
        const dest=post.length===start?channel:wet;
        if (op==='KADDI'||op==='KMULI') {
          post.push([op==='KADDI'?'BADDI':'BMULI',dest,wet,0,argN(c,4)]);
          value=a;
        } else if (op==='KADD'||op==='KMUL'||op==='KSUB') {
          const kind=op==='KADD'?'BADD':op==='KMUL'?'BMUL':'BSUB';
          if (op!=='KSUB' && (scalar(a)||scalar(b))) {
            post.push([kind+'K',dest,wet,scalar(b)?b:a]);
            value=scalar(b)?a:b;
          } else if (b===input) { post.push([kind,dest,wet,channel]); value=a; }
          else if (a===input) { post.push([kind,dest,channel,wet]); value=b; }
          else break;
        } else break;
        removed.add(i); postLines.push(lines[i] ?? 0);
      }
      out[2]=value;
      if (start===post.length) { post.push(['BMOV',channel,wet,0]); postLines.push(0); }
      else {
        post.push(...post.splice(start).reverse());
        postLines.push(...postLines.splice(start).reverse());
      }
    }
    for (let i=body.length-1;i>=0;i--) if (removed.has(i)) {
      body.splice(i,1); lines.splice(i,1);
    }
    return {post,postLines};
  }

  const blockOps=new Set(['DLOOP','BSIN','BSAT','BENV','BTANH','BQ','BSVF','BSH','BROUND','BCLIP','BNOISE','BLAG']);
  // Feed-forward chains run one instruction per block. Translate
  // single-assignment arithmetic, envelopes and saturation.
  // If the graph needs feedback, an unsupported op or too many buffers,
  // keep the original SAMPLE program unchanged.
  /** @param {(string|number)[][]} pre @param {(string|number)[][]} body @param {number[]} lines */
  function feedForwardBlocks(pre,body,lines) {
    const clocked=pre.some(ins=>ins[0]==='BCLOCK' || ins[0]==='BPHASE');
    if (!body.some(([op])=>blockOps.has(String(op)) || op==='DTAP' || op==='KCMP' || (op==='KFN' && clocked))) return undefined;
    const fixed=new Set(pre.filter(c=>opInfo(c)?.[1]==='W').map(c=>argN(c,1)));
    const scalar=(/** @type {number} */ r)=>MC.isInput(r)||fixed.has(r);
    /** @type {Map<number,number>} */ const last=new Map();
    /** @type {Map<number,number>} */ const slots=new Map();
    const inputs=new Set([0,1,2,3]);
    for (const [i,c] of body.entries()) {
      if (c[0]==='KLAST' && c[2]!==4 && c[2]!==5) inputs.add(argN(c,2));
      const op=opInfo(c);
      for (let k=2;k<=3;k++) if (op?.[k]==='K') last.set(argN(c,k),i);
    }
    const pool=Array.from({length:MC.NBUF},(_,i)=>i).filter(i=>!inputs.has(i));
    /** @type {(string|number)[][]} */ const code=[];
    /** @type {number[]} */ const source=[];
    for (let i=0;i<body.length;i++) {
      const c=body[i]; if (!c) continue;
      const op=opOf(c), d=argN(c,1), a=argN(c,2), b=argN(c,3);
      const line=lines[i] ?? 0;
      const push=(/** @type {(string|number)[]} */ ins)=>{code.push(ins);source.push(line);};
      if (op==='KLAST' && a!==4 && a!==5) {
        slots.set(d,a);
        // A clock or shared noise block is private after this one read.
        if (a>=8) inputs.delete(a);
        continue;
      }
      // Materialise a scalar as a buffer only for operations without a
      // scalar operand. Reclaim all last uses after resolving both inputs.
      const read=(/** @type {number} */ id)=>{
        const saved=slots.get(id);
        if (saved!=null) return saved;
        if (!scalar(id)) return -1;
        const slot=pool.pop();
        if (slot==null) return -1;
        push(['BK',slot,id,0]); slots.set(id,slot); return slot;
      };
      if (op==='BNOISE') {
        const dest=pool.pop(), result=body[i+1];
        if (dest==null || !result || result[0]!=='KLAST' || result[2]!==4) return undefined;
        push(['BNOISE',dest,a,0]);
        slots.set(argN(result,1),dest);
        i++;
        continue;
      }
      const x=read(a);
      if (x<0) return undefined;
      // Sample and hold and the delay pack one extra buffer, the swept filter two.
      // Resolve all inputs before returning their buffers to the pool.
      const b1=body[i+1], b2=body[i+2];
      if (op==='BK' && d===4 && b1?.[0]==='BK' && b1[1]===5) {
        const hold=b2?.[0]==='BSH', delay=b2?.[0]==='DLOOP', end=i+(hold||delay?2:3);
        const chip=body[end], result=body[end+1];
        if (!chip || !result) return undefined;
        if (!hold && !delay && (chip[0]!=='BSVF' || b2?.[0]!=='BK' || b2[1]!==7)) return undefined;
        if (result[0]!=='KLAST' || result[2]!==4) return undefined;
        const ids=body.slice(i,end).map(ins=>argN(ins,2));
        const extra=ids.slice(1).map(read);
        if (extra.some(slot=>slot<0)) return undefined;
        for (const id of new Set(ids)) {
          const slot=slots.get(id);
          if (slot!=null && !inputs.has(slot) && (last.get(id)??Infinity)<end) pool.push(slot);
        }
        const dest=pool.pop();
        if (dest==null) return undefined;
        const e0=extra[0] ?? 0, e1=extra[1] ?? 0;
        const packedImm=hold ? e0 : delay ? (argN(chip,4)&~240)+16*e0 : (argN(chip,4)&~255)+e0+16*e1;
        push([opOf(chip),dest,x,argN(chip,3),packedImm]);
        slots.set(argN(result,1),dest);
        i=end+1;
        continue;
      }
      const next=b1;
      if (op==='KMOV' && next?.[0]==='KSEL' && next[1]===d) {
        // BSEL takes the fallback explicitly. Read all three inputs before
        // recycling any slot, including a condition shared by both channels.
        const n2=argN(next,2), n3=argN(next,3);
        const yes=read(n2), condition=read(n3);
        if (yes<0 || condition<0) return undefined;
        for (const id of new Set([a,n2,n3])) {
          const slot=slots.get(id);
          if (slot!=null && !inputs.has(slot) && (last.get(id)??Infinity)<=i+1) pool.push(slot);
        }
        const dest=pool.pop();
        if (dest==null) return undefined;
        push(['BSEL',dest,yes,x,condition]);
        slots.set(d,dest);
        i++;
        continue;
      }
      // abs(x) is max(x, -x) in scalar code. Its negation is private.
      if (op==='KMULI' && c[4]===-1 && next?.[0]==='KMAX' && next[2]===a && next[3]===d && last.get(d)===i+1) {
        const dest=pool.pop();
        if (dest==null) return undefined;
        push(['BABS',dest,x,0]);
        slots.set(argN(next,1),dest);
        if (last.get(a)===i+1 && !inputs.has(x)) pool.push(x);
        i++;
        continue;
      }
      // Seeds need all 32 bits. A sample buffer would round the low bits.
      if (op==='KFN' && argN(c,4)>=8) return undefined;
      const onKnobs=(op==='KMUL'||op==='KADD') && scalar(b);
      const unary=onKnobs||op==='KMOV'||op==='BK'||op==='KFN'||op==='KFLOOR'||op==='KMULI'||op==='KADDI';
      const y=unary?0:read(b);
      if (y<0) return undefined;
      for (const id of new Set(unary?[a]:[a,b])) {
        const slot=slots.get(id);
        if (slot!=null && !inputs.has(slot) && last.get(id)===i) pool.push(slot);
      }
      if (op==='BK' && d===4 && next?.[0]==='DWRITE') {
        push(['DWRITE',argN(next,1),x,0]);
        i++;
        continue;
      }
      if (op==='BK' && (d===2 || d===3)) { push(['BMOV',d,x,0]); continue; }
      const dest=pool.pop();
      if (dest==null) return undefined;
      if (op==='KCMP') {
        push(c[4]===0 ? ['BGT',dest,y,x] : ['BCMP',dest,x,y,argN(c,4)]);
        slots.set(d,dest);
      } else if (op==='BK' && d===4) {
        const env=body[i+1], result=body[i+2];
        if (env?.[0]==='DTAP' && result?.[0]==='KLAST' && result[2]===5) {
          push(['DTAP',dest,x,argN(env,3)]);
          slots.set(argN(result,1),dest);
          i+=2;
          continue;
        }
        if (!env || !result || result[0]!=='KLAST' || result[2]!==4) return undefined;
        if (!blockOps.has(opOf(env)) || env[1]!==4 || env[2]!==4) return undefined;
        push([opOf(env),dest,x,...env.slice(3)]);
        slots.set(argN(result,1),dest);
        i+=2;
      } else {
        if (!['KMOV','KADD','KSUB','KMUL','KDIV','KMAX','KMIN','KFN','KFLOOR','KMULI','KADDI'].includes(op)) return undefined;
        /** @type {(string|number)[]} */
        const ins=['B'+op.slice(1)+(onKnobs?'K':''),dest,x,onKnobs?b:y];
        ins.push(...c.slice(4));
        push(ins);
        slots.set(d,dest);
      }
    }
    return code.length<=body.length+2 ? {code,source} : undefined;
  }

  // ---------------------------------------------------------------- parts at a higher rate (74.1)
  const VBUF = 1000; // (a block register's number until it is given a real one)
  /** @typedef {{s:SplStmt,rate:number,line:number,body:(string|number)[][],lines:number[],head:(string|number)[][],headLines:number[],own:Set<number>,
   *   ins:Map<number,{src:number,buf:number,line:number,v:{r:number,ch:boolean,b?:boolean|undefined}}>,outs:{buf:number,r:number,line:number}[],
   *   moved:{r:number,value:EffVal,assigned:number|undefined}[],sr?:EffVal,isr?:EffVal,names?:{n:string,b:boolean,still:boolean}[],set?:string[],back?:{n:string,b:boolean}[]}} FastPart */
  /** the samples a trip up and down delays low frequencies: each half-band's two paths and the half sample between them */
  const tripSamples = (/** @type {number} */ rate) => {
    const once=MC.halfBand.reduce((/** @type {number} */ a,/** @type {number} */ c)=>a+(1-c)/(1+c),0.5);
    return once*(2-2/rate);
  };
  /** the highest rate a program reaches, as a shift: its chunks are that much shorter @param {SplStmt[]} list @param {Map<number,number>} fast @returns {number} */
  function fastest(list,fast) {
    let most=0;
    for (const s of list) {
      if (s.k==='repeat') most=Math.max(most,Math.log2(fast.get(s.line)||1),fastest(s.body||[],fast));
      const f=s.k==='expr' && s.e?.k==='call' && typeof s.e.f==='string' ? s.e.f : '';
      const rv=f && shapers.includes(f) ? s.e?.args?.[2]?.v : undefined;
      if (typeof rv==='number' && [2,4,8].includes(rv)) most=Math.max(most,Math.log2(rv));
    }
    return most;
  }
  /** every name some lines read or set @param {unknown} x @param {Set<string>} [names] */
  function namesIn(x,names=new Set()) {
    if (Array.isArray(x)) for (const y of x) namesIn(y,names);
    else if (x && typeof x==='object') {
      const k=Reflect.get(x,'k'), n=Reflect.get(x,'n');
      if ((k==='var' || k==='set') && typeof n==='string' && n) names.add(n);
      for (const y of Object.values(x)) if (y && typeof y==='object') namesIn(y,names);
    }
    return names;
  }
  // A stretch of sample code that keeps no state, as whole blocks: the same sums on block registers, cheaper by the
  // region's own price. Null if a step has no block form.
  /** @param {(string|number)[][]} list @param {number[]} at @param {() => number} fresh @param {{r:number}[]} moved */
  function wholeBlocks(list,at,fresh,moved) {
    const made=new Set(list.filter(c=>opInfo(c)?.[1]==='W').map(c=>argN(c,1)));
    if (list.some(c=>/^D/.test(opOf(c)) || (opInfo(c)?.[1]==='W' && argN(c,1)<MC.NK)) ||
      list.some(c=>[2,3].some(j=>opInfo(c)?.[j]==='K' && moved.some(m=>m.r===c[j])))) return null;
    /** @type {(string|number)[][]} */ const code=[];
    /** @type {number[]} */ const lines=[];
    /** @type {Map<number,number>} */ const slots=new Map();
    /** @type {Map<number,number>} */ const scratch=new Map();
    let line=0;
    /** @param {(string|number)[]} ins @param {[number,number][]} [pack] */
    const push=(ins,pack)=>{ if (pack) packed.set(ins,pack); code.push(ins); lines.push(line); };
    const read=(/** @type {number} */ id)=>{
      const held=slots.get(id); if (held!=null) return held;
      const buf=fresh(); push(['BK',buf,id,0]); if (!made.has(id)) slots.set(id,buf); return buf;
    };
    for (let i=0;i<list.length;i++) {
      const c=list[i]; if (!c) continue;
      const op=opOf(c), d=argN(c,1), a=argN(c,2), b=argN(c,3), rest=c.slice(4), next=list[i+1];
      line=at[i] ?? 0;
      if (op==='KLAST') {
        const sbuf=a===4 || a===5 ? scratch.get(a) : a;
        if (sbuf==null) return null;
        slots.set(d,sbuf); continue;
      }
      if (op==='BK') {
        if (d===4 || d===5 || d===7) scratch.set(d,read(a));
        else if (made.has(a)) push(['BMOV',d,read(a),0]);
        else push(['BK',d,a,0]);
        continue;
      }
      const to=fresh();
      if (op==='KMOV' && next?.[0]==='KSEL' && next[1]===d) {
        const no=read(a), yes=read(argN(next,2)), on=read(argN(next,3));
        push(['BSEL',to,yes,no,0],[[on,1]]); slots.set(d,to); i++;
        continue;
      }
      if (op==='BNOISE') { push([op,to,a,b,...rest]); scratch.set(d,to); continue; }
      if (op==='BSVF' || op==='BSH' || op==='BQGATE') {
        const x=scratch.get(a), k=argN(c,4), p0=scratch.get(k&15);
        if (x==null || p0==null) return null;
        /** @type {[number,number][]} */ const pack=[[p0,1]];
        if (op==='BSVF') { const p1=scratch.get((k>>4)&15); if (p1==null) return null; pack.push([p1,16]); }
        push([op,to,x,b,op==='BSVF' ? k&~255 : k&~15],pack); scratch.set(d,to);
        continue;
      }
      if (/^B/.test(op)) {
        const x=scratch.get(a); if (x==null || operands.get(op)?.[3]==='B') return null;
        push([op,to,x,b,...rest]); scratch.set(d,to);
        continue;
      }
      if (op==='KCMP') { push(['BCMP',to,read(a),read(b),...rest]); slots.set(d,to); continue; }
      if (!['KMOV','KADD','KSUB','KMUL','KDIV','KMAX','KMIN','KFN','KFLOOR','KMULI','KADDI'].includes(op) || (op==='KFN' && argN(c,4)>=8)) return null;
      const turns=op==='KMUL' || op==='KADD', fixedB=turns && !slots.has(b) && !made.has(b), fixedA=turns && !fixedB && !slots.has(a) && !made.has(a);
      const x=read(fixedA?b:a);
      if (fixedA || fixedB) push(['B'+op.slice(1)+'K',to,x,fixedA?a:b,...rest]);
      else push(['B'+op.slice(1),to,x,operands.get(op)?.[3]==='K'?read(b):0,...rest]);
      slots.set(d,to);
    }
    return {code,lines};
  }
  // Give every numbered buffer a block register. One read or written inside a SAMPLE region is held for all of it.
  /** @param {(string|number)[][]} code @returns {boolean} whether they fit */
  function placeBuffers(code) {
    /** @type {[number,number][]} */ const span=[];
    for (let i=0;i<code.length;i++) span.push([i,i]);
    for (let i=0,start=-1;i<code.length;i++) {
      const ci=code[i]; if (!ci) continue;
      if (ci[0]==='SAMPLE') start=i;
      if (ci[0]==='END') { for (let j=start;j<=i;j++) span[j]=[start,i]; start=-1; }
    }
    /** @type {Map<number,[number,number][]>} */ const uses=new Map();
    const see=(/** @type {number} */ buf,/** @type {number} */ i)=>{ const si=span[i]; if (!si) return; const u=uses.get(buf); if (u) u.push(si); else uses.set(buf,[si]); };
    code.forEach((c,i)=>{
      const op=opInfo(c), pack=packed.get(c);
      for (let j=1;j<=3;j++) if (op?.[j]==='B') see(argN(c,j),i);
      if (pack) for (const [buf] of pack) see(buf,i);
      else if (op?.[4] && /^(BSVF|BSH|BQGATE|BSEL|BFOLD|DLOOP)$/.test(opOf(c)))
        for (const buf of MC.blockAccess([MC.OPS.indexOf(op),argN(c,1),argN(c,2),argN(c,3),argN(c,4)]).rd) see(buf,i);
    });
    /** @param {[number,number][]} u @returns {[number,number]} */
    const whole=u=>[Math.min(...u.map(x=>x[0])),Math.max(...u.map(x=>x[1]))];
    /** @type {[number,number][][]} */
    const busy=[];
    for (let b=0;b<MC.NBUF;b++) {
      if (b<2) busy.push([[-1,code.length]]);
      else {
        const u=uses.get(b);
        busy.push(!u ? [] : b===4 || b===5 || b===7 ? u : [whole(u)]);
      }
    }
    /** @type {Map<number,number>} */ const real=new Map();
    const waiting=[...uses].filter(([b])=>b>=VBUF).map(([b,u])=>({b,s:whole(u)})).sort((x,y)=>x.s[0]-y.s[0] || y.s[1]-x.s[1]);
    for (const {b,s} of waiting) {
      // (one that ends where another begins may share: an instruction reads each sample before it writes it)
      const end=Math.max(s[1],s[0]+0.5);
      const r=busy.findIndex(list=>list.every(([p,q])=>!(s[0]<Math.max(q,p+0.5) && p<end)));
      const slot=r>=0 ? busy[r] : undefined;
      if (!slot) return false;
      slot.push(s); real.set(b,r);
    }
    for (const c of code) {
      const op=opInfo(c), pack=packed.get(c);
      for (let j=1;j<=3;j++) if (op?.[j]==='B') c[j]=real.get(argN(c,j))??argN(c,j);
      if (pack) for (const [buf,times] of pack) c[4]=argN(c,4)+(real.get(buf)??buf)*times;
      packed.delete(c);
    }
    return true;
  }

  // SSA-lite optimization pass over virtual-register chunk (`pre`) and sample (`body`) microcode before register allocation:
  //   1. Constant folding & algebraic identities (`x + 0`, `x * 1`, `x * 0`, constant binops/floor)
  //   2. Copy propagation for single-def non-rounding `KMOV`
  //   3. Loop-invariant code motion (auto-lift pure non-feedback ops out of `SAMPLE ... END` into `pre`)
  //   4. Dead-code elimination to fixed point (preserving side effects, state stores, and `post` reads)
  const PURE_OPS = new Set(['KSET', 'KMOV', 'KADD', 'KSUB', 'KMUL', 'KDIV', 'KADDI', 'KMULI', 'KMIN', 'KMAX', 'KFLOOR', 'KCMP', 'KSEL', 'KFN']);
  /** @param {(string|number)[][]} pre @param {number[]} preLines @param {(string|number)[][]} body @param {number[]} bodyLines
   * @param {(string|number)[][]} post @param {Set<number>} olds @param {{r:number,value:unknown}[]} moved @returns {EffSsaStats} */
  function ssaOptimize(pre, preLines, body, bodyLines, post, olds, moved) {
    const before = pre.length + body.length;
    let folded = 0, propagated = 0, lifted = 0, eliminated = 0;
    const stateRegs = new Set(olds);
    for (const m of moved) stateRegs.add(m.r);
    const isPure = (/** @type {(string|number)[]} */ ins) => {
      const op = opOf(ins);
      if (!PURE_OPS.has(op)) return false;
      if (op === 'KFN' && argN(ins, 4) >= 8) return false; // RNG seed ops stay put
      return true;
    };
    const countDefs = () => {
      /** @type {Map<number, number>} */ const dc = new Map();
      const seen = new Set();
      for (const list of [pre, body]) for (const ins of list) {
        const op = opInfo(ins), d = op?.[1] === 'W' ? argN(ins, 1) : -1;
        if (d >= MC.NK) dc.set(d, (dc.get(d) || 0) + 1);
      }
      // Any virtual reg read in `body` before being written in `body` (or not written in `pre`) is loop-carried state
      for (const ins of pre) { const op = opInfo(ins); if (op?.[1] === 'W') seen.add(argN(ins, 1)); }
      const bodyWritten = new Set();
      for (const ins of body) {
        const op = opInfo(ins);
        for (let j = 2; j <= 3; j++) if (op?.[j] === 'K' && argN(ins, j) >= MC.NK && !seen.has(argN(ins, j)) && !bodyWritten.has(argN(ins, j))) stateRegs.add(argN(ins, j));
        if (op?.[1] === 'W') bodyWritten.add(argN(ins, 1));
      }
      return dc;
    };

    // 1. Constant folding & algebraic identities
    {
      const defCount = countDefs();
      /** @type {Map<number, number>} */ const consts = new Map();
      const foldList = (/** @type {(string|number)[][]} */ list) => {
        for (const ins of list) {
          const op = opOf(ins), d = argN(ins, 1);
          const singleDef = d >= MC.NK && !stateRegs.has(d) && defCount.get(d) === 1;
          if (op === 'KSET') { const iv = argN(ins, 4); if (singleDef && Number.isFinite(iv)) consts.set(d, iv); continue; }
          if (!isPure(ins) || !singleDef) continue;
          const a = argN(ins, 2), b = argN(ins, 3), imm = argN(ins, 4);
          const ca = consts.get(a), cb = consts.get(b);
          if ((op === 'KADDI' || op === 'KMULI') && ca !== undefined) {
            const v = op === 'KADDI' ? ca + imm : ca * imm;
            if (Number.isFinite(v)) { ins.splice(0, ins.length, 'KSET', d, 0, 0, v); consts.set(d, v); folded++; continue; }
          }
          if (op === 'KADDI' && imm === 0) { ins.splice(0, ins.length, 'KMOV', d, a, 0); folded++; continue; }
          if (op === 'KMULI' && imm === 1) { ins.splice(0, ins.length, 'KMOV', d, a, 0); folded++; continue; }
          if (op === 'KMULI' && imm === 0) { ins.splice(0, ins.length, 'KSET', d, 0, 0, 0); consts.set(d, 0); folded++; continue; }
          if (op === 'KFLOOR' && ca !== undefined) {
            const v = Math.floor(ca);
            ins.splice(0, ins.length, 'KSET', d, 0, 0, v); consts.set(d, v); folded++; continue;
          }
          if (op === 'KMOV' && !ins[5] && ca !== undefined) {
            ins.splice(0, ins.length, 'KSET', d, 0, 0, ca); consts.set(d, ca); folded++; continue;
          }
          if (ca !== undefined && cb !== undefined && ['KADD', 'KSUB', 'KMUL', 'KDIV', 'KMIN', 'KMAX'].includes(op)) {
            if (op === 'KDIV' && cb === 0) continue;
            const v = op === 'KADD' ? ca + cb : op === 'KSUB' ? ca - cb : op === 'KMUL' ? ca * cb : op === 'KDIV' ? ca / cb : op === 'KMIN' ? Math.min(ca, cb) : Math.max(ca, cb);
            if (Number.isFinite(v)) { ins.splice(0, ins.length, 'KSET', d, 0, 0, v); consts.set(d, v); folded++; continue; }
          }
          if ((op === 'KADD' || op === 'KMUL') && (ca !== undefined || cb !== undefined)) {
            const val = cb !== undefined ? cb : (ca ?? 0);
            const other = cb !== undefined ? a : b;
            if (op === 'KADD' && val === 0) { ins.splice(0, ins.length, 'KMOV', d, other, 0); folded++; }
            else if (op === 'KMUL' && val === 1) { ins.splice(0, ins.length, 'KMOV', d, other, 0); folded++; }
            else if (op === 'KMUL' && val === 0) { ins.splice(0, ins.length, 'KSET', d, 0, 0, 0); consts.set(d, 0); folded++; }
            else { ins.splice(0, ins.length, op + 'I', d, other, 0, val); folded++; }
          } else if (op === 'KSUB' && cb !== undefined) {
            if (cb === 0) { ins.splice(0, ins.length, 'KMOV', d, a, 0); folded++; }
            else { ins.splice(0, ins.length, 'KADDI', d, a, 0, -cb); folded++; }
          }
        }
      };
      foldList(pre); foldList(body);
    }

    // 2. Copy propagation (single-def non-rounding KMOV)
    {
      const defCount = countDefs();
      /** @type {Map<number, number>} */ const copies = new Map();
      const resolve = (/** @type {number} */ r) => {
        let cur = r;
        for (let guard = 0; guard < 32; guard++) {
          const next = copies.get(cur);
          if (next === undefined) break;
          cur = next;
        }
        return cur;
      };
      const collect = (/** @type {(string|number)[][]} */ list, /** @type {boolean} */ inPre) => {
        for (const ins of list) {
          if (ins[0] !== 'KMOV' || ins[5]) continue;
          const d = argN(ins, 1), s = argN(ins, 2);
          if (d < MC.NK || stateRegs.has(d) || defCount.get(d) !== 1) continue;
          if (stateRegs.has(s)) continue;
          if (!inPre && !MC.isInput(s) && defCount.get(s) !== 1) continue;
          if (s >= MC.NK && !MC.isInput(s) && defCount.get(s) !== 1) continue;
          if (s !== d) copies.set(d, s);
        }
      };
      collect(pre, true); collect(body, false);
      if (copies.size) {
        for (const list of [pre, body, post]) for (const ins of list) {
          const op = opInfo(ins);
          for (let j = 2; j <= 3; j++) if (op?.[j] === 'K') {
            const orig = argN(ins, j), rep = resolve(orig);
            if (rep !== orig) { ins[j] = rep; propagated++; }
          }
        }
      }
    }

    // 3. Loop-invariant code motion: lift pure non-feedback instructions out of SAMPLE ... END into `pre`
    {
      const defCount = countDefs();
      const inv = new Set();
      for (const ins of pre) { const op = opInfo(ins); if (op?.[1] === 'W' && !stateRegs.has(argN(ins, 1))) inv.add(argN(ins, 1)); }
      for (let i = 0; i < body.length; ) {
        const ins = body[i]; if (!ins) { i++; continue; }
        const op = opInfo(ins), d = op?.[1] === 'W' ? argN(ins, 1) : -1;
        if (isPure(ins) && d >= MC.NK && !stateRegs.has(d) && defCount.get(d) === 1) {
          let allInv = true;
          for (let j = 2; j <= 3; j++) if (op?.[j] === 'K') {
            const r = argN(ins, j);
            if (!MC.isInput(r) && !inv.has(r)) { allInv = false; break; }
          }
          if (allInv) {
            pre.push(ins); preLines.push(bodyLines[i] ?? 0);
            body.splice(i, 1); bodyLines.splice(i, 1);
            inv.add(d); lifted++;
            continue;
          }
        }
        i++;
      }
    }

    // 4. Dead-code elimination to fixed point
    for (let changed = true; changed; ) {
      changed = false;
      const defCount = countDefs();
      const used = new Set();
      const markReads = (/** @type {(string|number)[]} */ ins) => {
        const op = opInfo(ins);
        for (let j = 2; j <= 3; j++) if (op?.[j] === 'K') used.add(argN(ins, j));
      };
      for (const ins of post) markReads(ins);
      for (const list of [pre, body]) for (const ins of list) {
        const op = opInfo(ins), d = op?.[1] === 'W' ? argN(ins, 1) : -1;
        if (!isPure(ins) || d < MC.NK || stateRegs.has(d) || (defCount.get(d) || 0) > 1) markReads(ins);
      }
      for (let prevSize = -1; prevSize !== used.size; ) {
        prevSize = used.size;
        for (const list of [pre, body]) for (const ins of list) {
          const op = opInfo(ins);
          if (op?.[1] === 'W' && used.has(argN(ins, 1))) markReads(ins);
        }
      }
      const sweep = (/** @type {(string|number)[][]} */ list, /** @type {number[]} */ lns) => {
        for (let i = list.length - 1; i >= 0; i--) {
          const ins = list[i]; if (!ins) continue;
          const op = opInfo(ins), d = op?.[1] === 'W' ? argN(ins, 1) : -1;
          if (isPure(ins) && d >= MC.NK && !stateRegs.has(d) && defCount.get(d) === 1 && !used.has(d)) {
            list.splice(i, 1); lns.splice(i, 1); eliminated++; changed = true;
          }
        }
      };
      sweep(body, bodyLines);
      sweep(pre, preLines);
    }

    return { before, after: pre.length + body.length, folded, propagated, lifted, eliminated };
  }

  // The effect compiler emits a straight-line chunk calculation followed
  // by at most one SAMPLE loop. A chunk result read inside the loop must be kept
  // for the next sample, even after its last textual use.
  /** @param {(string|number)[][]} code @param {number[]} lines @param {number|[number,number][]} loop where SAMPLE is, or each region's SAMPLE and END
   * @param {number[]} free @param {number} at */
  function assignRegisters(code,lines,loop,free,at) {
    let peak=writable.length-free.length;
    /** @type {Map<number,number>} */ const last=new Map();
    /** @type {Map<number,number>} */ const slots=new Map();
    /** @type {Map<number,number>} */ const first=new Map();
    const regions=typeof loop==='number' ? null : loop;
    code.forEach((ins,i)=>{
      const op=opInfo(ins);
      for (let j=1;j<=3;j++) {
        const id=argN(ins,j);
        if (id<MC.NK || (op?.[j]!=='W' && op?.[j]!=='K')) continue;
        if (regions || typeof loop!=='number') {
          // (a value from before a region is read on every pass of it: kept to its END)
          if (!first.has(id)) first.set(id,i);
          const fId=first.get(id) ?? i;
          const around=regions?.find(([s,e])=>i>s && i<e && fId<s);
          last.set(id,Math.max(last.get(id)||0,around ? around[1] : i));
          continue;
        }
        const end=last.get(id);
        if (end!==Infinity) last.set(id,end!=null && end<loop && i>loop?Infinity:i);
      }
    });
    code.forEach((ins,i)=>{
      const op=opInfo(ins);
      if (regions && ins[0]==='END') for (const [id,end] of last) {
        const sl=slots.get(id);
        if (end===i && sl!==undefined) free.push(sl);
      }
      // Resolve both reads before recycling either operand. The same
      // temporary can occur twice, or be updated in place by KIFNEG or KSEL.
      const d=op?.[1]==='W'?argN(ins,1):-1;
      const a=op?.[2]==='K'?argN(ins,2):-1, b=op?.[3]==='K'?argN(ins,3):-1;
      if (a>=MC.NK) ins[2]=slots.get(a)??a;
      if (b>=MC.NK) ins[3]=slots.get(b)??b;
      if (a!==d && last.get(a)===i) free.push(argN(ins,2));
      if (b!==d && b!==a && last.get(b)===i) free.push(argN(ins,3));
      if (d<MC.NK) return;
      const r=slots.get(d)??free.pop();
      if (r==null) throw bad(lines[i]||at,'DSP-88 registers full. Keep fewer values live at once.');
      slots.set(d,r);
      ins[1]=r;
      peak=Math.max(peak,writable.length-free.length);
      if (last.get(d)===i) free.push(r);
    });
    return {used:peak,capacity:writable.length};
  }
  /** @param {number} line @param {string} m @returns {Error & { line: number }} */
  const bad = (line, m) => Object.assign(new Error(m), { line });
  const SCALES = /** @type {const} */ (['linear','exp','steps','choice','powers','switch']);
  const asScale = (/** @type {unknown} */ s) => SCALES.find(x => x === s) || null;
  /** @param {FaceControl} c */
  const validControl = ({ label, tip, scale, low, high, unit }) =>
    typeof label === 'string' && !!label.trim() && label.length <= 16 &&
    typeof tip === 'string' && tip.length <= 140 && typeof unit === 'string' && unit.length <= 6 &&
    !/[\r\n]/.test(label + tip + unit) && ['linear','exp','steps','choice','powers','switch'].includes(scale) &&
    Number.isFinite(low) && Number.isFinite(high) && Number.isFinite(high - low) && (scale==='powers'?high!==low:high>low) &&
    (scale !== 'exp' || (low > 0 && Number.isFinite(high / low))) &&
    (scale !== 'powers' || (low>0 && high>0 && Number.isInteger(Math.log2(high/low)) && Math.abs(Math.log2(high/low))<=100)) &&
    (!['steps','choice'].includes(scale) || (Number.isInteger(low) && Number.isInteger(high)));
  // Shared by Script, Design and the offline SPL catalogue.
  /** @param {CommandArgs} a @param {number} count @param {{kind?:string,px?:number[][]}|null|undefined} program @returns {FaceControl | null} */
  function panelControl(a,count,program) {
    const k=a.k;
    if (typeof k!=='number' || !Number.isInteger(k) || k<0 || k>=count) return null;
    if (a.group!==undefined && (typeof a.group!=='string' || a.group.length>16 || /[\r\n]/.test(a.group))) return null;
    const scale=asScale(a.scale ?? 'linear');
    if (!scale) return null;
    if (scale==='switch' && (a.low!=null || a.high!=null || a.unit)) return null;
    if (a.start!=null && (program?.kind!=='GEN' || !program.px?.some(q=>q[0]===1 && q[4]===8+k) ||
      typeof a.start!=='number' || !Number.isInteger(a.start) || a.start<0 || a.start>255)) return null;
    if (typeof a.label!=='string') return null;
    const low=a.low==null ? 0 : a.low, high=a.high==null ? 100 : a.high;
    const unit=a.unit==null ? '' : a.unit, tip=a.tip==null ? '' : a.tip;
    if (typeof low!=='number' || typeof high!=='number' || typeof unit!=='string' || typeof tip!=='string') return null;
    /** @type {FaceControl} */
    const c={group:(typeof a.group==='string'?a.group:'').trim(),label:a.label,scale,low,high,unit,tip,...(typeof a.start==='number'?{start:a.start}:{})};
    return validControl(c) ? c : null;
  }
  const MAX_KNOBS = 16, MAX_LINES = 8, MAX_UNROLL = 64, MAX_INLINE = 8;
  // a picture's kinds and its handles' roles (docs/PICTURES.md)
  /** @type {PictureKind[]} */ const PICTURES = ['taps', 'response', 'transfer', 'cycle', 'field'];
  /** @type {PictureRole[]} */ const ROLES = ['across', 'up', 'shade', 'width'];
  // the kinds a face draws from the sound as it plays, or from the settings: nothing is probed for these
  /** @type {PictureKind[]} */ const DRAWN = ['dip', 'loudness', 'curve', 'harmonics', 'filter', 'contour', 'notes'];
  const asPictureKind = (/** @type {unknown} */ s) => PICTURES.find(x => x === s) || DRAWN.find(x => x === s) || null;
  const asPictureRole = (/** @type {unknown} */ s) => ROLES.find(x => x === s) || null;
  const kindsSaid = PICTURES.concat(DRAWN).slice(0, -1).join(', ') + ' or ' + (DRAWN[DRAWN.length - 1] ?? '');
  // the jobs of the built-in effects (docs/PLUGIN-STANDARD.md, 5): a picture takes its family's color
  const FAMILIES = ['dynamics', 'eq', 'drive', 'echo', 'space', 'movement', 'stereo', 'pitch', 'grains', 'measure', 'synth'];
  // what the engine can be asked to measure while a face is on the screen (M.watch)
  const LIVE = ['gain', 'level', 'spectrum', 'hits', 'pitch'];
  // a row's steps: a number or . for a rest, ?60 by chance, _ tied to the next, / gliding to it
  const ROW = /^ *(?:(?:\.|-?\d+(?:\.\d+)?)(?:\?\d{1,3})?_?\/?(?: +|$)){0,32}$/;
  const PRESETS = 24, OUT = 6; // (settings on the face itself; More holds the rest)
  // what a body reads: the chunk's (K4 SR, K5 BPM, K7 POS) and the sample's
  /** @type {Record<string, number>} */
  const READS = { sr: 4, bpm: 5, pos: 7 };
  const IO = ['left', 'right'];
  const LOOK = ['delayedLeft','delayedRight'];
  const SIDE = ['inputB', 'hasInputB'];
  const TRACK = ['trackGate', 'trackVelocity', 'trackNote']; // KNOTE selector order
  // SPL's functions of numbers an effect has, [fewest arguments, most]
  /** @type {Record<string, [number, number]>} */
  const FNS = { min: [2, 8], max: [2, 8], floor: [1, 1], round: [1, 1], ceil: [1, 1], abs: [1, 1], sign: [1, 1], sqrt: [1, 1],
    float32: [1, 1], sin: [1, 1], cos: [1, 1], tan: [1, 1], exp: [1, 1], log: [1, 1], log2: [1, 1], pow: [2, 2], clamp: [3, 3] };
  const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
  const CUBE_RULES = ['step', 'oct', 'db', 'time', 'decay', 'slope', 'lin']; // (a SETTING cube axis: the space it is even in, docs/CUBE.md)
  // (each worked out at once where every argument is a number: as SPL's own)
  /** @type {Record<string, (...a: number[]) => number>} */
  const CF = { min: Math.min, max: Math.max, floor: Math.floor, round: Math.round, ceil: Math.ceil, abs: Math.abs, sign: Math.sign,
    float32: Math.fround, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, log: Math.log, log2: Math.log2, pow: Math.pow, clamp: (x = 0, lo = 0, hi = 0) => Math.max(lo, Math.min(hi, x)) };

  // Lower a stereo loop to two local scopes before parsing. The normal
  // state allocator, source map and plain SPL reference all see the same
  // circuit. No channel switch or loop instruction runs on the chip.
  /** @param {{line:number,text:string}[]} lines */
  function stereoLoops(lines) {
    if (!lines.some(l=>/^\s*for\s+\w+\s+in\s+stereo\b/.test(l.text))) return lines;
    /** @type {{line:number,text:string}[]} */ const declarations=[];
    /** @type {{line:number,text:string}[]} */ const body=[];
    const source=lines.map(l=>l.text).join('\n');
    let prefix='channel_';
    for (let suffix=1;source.includes(prefix);suffix++) prefix='channel_'+suffix+'_';
    let depth=0;
    for (let i=0;i<lines.length;i++) {
      const head=lines[i]; if (!head) continue;
      const match=/^\s*for\s+(\w+)\s+in\s+stereo\s*(?:#.*)?$/.exec(head.text);
      if (!match) {
        if (OPENS.test(head.text)) depth++;
        if (ENDS.test(head.text)) depth--;
        body.push(head);
        continue;
      }
      if (depth) throw bad(head.line,'Put the stereo loop at the top level of the effect.');
      const sample=match[1] ?? '';
      /** @type {{line:number,name:string,value:string}[]} */ const local=[];
      /** @type {{line:number,text:string}[]} */ const code=[];
      for (++i;i<lines.length;i++) {
        const row=lines[i]; if (!row) break;
        const text=row.text.replace(/#.*/,'').trim();
        if (text==='end' && !depth) break;
        if (/^for\s+\w+\s+in\s+stereo\b/.test(text)) throw bad(row.line,'A stereo loop already covers both channels.');
        if (OPENS.test(text)) depth++;
        if (text==='end') depth--;
        const state=depth ? null : /^state\s+(\w+)\s*=\s*(.+)$/i.exec(text);
        if (state && state[1] && state[2]) {
          if (code.length) throw bad(row.line,'Declare channel state at the start of the stereo loop.');
          local.push({line:row.line,name:state[1],value:state[2]});
        } else if (text) code.push(row);
      }
      const endRow=lines[i];
      if (!endRow) throw bad(head.line,'Close the stereo loop with end.');
      for (const channel of IO) {
        const key=prefix+i+'_'+channel+'_';
        body.push({line:head.line,text:'repeat 1'},{line:head.line,text:'let '+sample+' = '+channel});
        for (const {line,name,value} of local) {
          declarations.push({line,text:'state '+key+name+' = '+value});
          body.push({line,text:'let '+name+' = '+key+name});
        }
        for (const row of code) body.push(row);
        for (const {line,name} of local) body.push({line,text:key+name+' = '+name});
        body.push({line:endRow.line,text:channel+' = '+sample},{line:endRow.line,text:'end'});
      }
    }
    return declarations.concat(body);
  }

  /** lower leading `state`/`line` declarations inside a `dsp` module body into `state_`/`line_` calls
   * @param {{ line: number, text: string }[]} rawLines @param {S88SplApi} SP @param {string[]} chipNames */
  function lowerDspBody(rawLines, SP, chipNames) {
    /** @type {string[]} */ const out = [];
    /** @type {string[]} */ const open = [];
    for (const l of rawLines) {
      const t = l.text.replace(/#.*$/, '').trim();
      const own = /^(state|line)\s+(\w+)\s*=\s*(.+)$/i.exec(t);
      if (own && own[2] && own[3] && !open.length) {
        const kind = (t.split(/\s/)[0] ?? '').toLowerCase(), nm = own[2];
        if (SP.KEYWORDS.includes(nm) || SP.FUNCS.includes(nm) || READS[nm] != null || IO.includes(nm) || LOOK.includes(nm) || SIDE.includes(nm) || TRACK.includes(nm) || chipNames.includes(nm))
          throw bad(l.line, nm + ' is a word of SPL\'s: another name');
        out.push('let ' + nm + ' = ' + kind + '_(' + own[3] + ')');
        continue;
      }
      if (OPENS.test(t)) open.push(t.split(/\W/)[0] ?? '');
      else if (ENDS.test(t)) open.pop();
      out.push(l.text);
    }
    return out;
  }
  // for i in 0..4: written out, as repeat 4 is, with a name for the count
  const COUNTS = /^for\s+(\w+)\s+in\s+(.+?)\s*\.\.\s*(.+)$/;
  /** @param {SplStmt[]} list */
  function counted(list) {
    for (const s of list) {
      if (s.k === 'for' && s.e?.k === 'range') {
        if (s.e.by) throw bad(s.line, 'A loop in an effect counts by one: for ' + s.v + ' in 0..4');
        Object.assign(s, { k: 'repeat', from: s.e.a, e: s.e.b, as: s.v });
      }
      for (const b of [s.body, s.yes, s.no]) if (Array.isArray(b)) counted(b);
    }
  }
  /** parse a `dsp` module AST record into a callable effect def object
   * @param {SplDsp} rec @param {S88SplApi} SP @param {string | null} libName @returns {EffDef} */
  function compileDspRec(rec, SP, libName) {
    const bodyLines = lowerDspBody(rec.lines, SP, chipOps);
    const wrapped = 'def ' + rec.f + '(' + rec.ps.join(', ') + ')\n' + bodyLines.join('\n') + '\nend';
    const parsed = SP.parse(wrapped);
    if (!parsed.ok) throw bad(rec.line + (parsed.line || 1) - 1, (libName ? 'The library ' + libName + ': ' : '') + (parsed.error || 'ERROR'));
    /** @type {SplDef | undefined} */
    const d = parsed.defs?.[rec.f];
    if (!d) throw bad(rec.line, (libName ? 'The library ' + libName + ': ' : '') + 'ERROR');
    counted(d.body);
    return { f: d.f, ps: d.ps, body: d.body, params: rec.params || d.params, retType: rec.retType || d.retType, exported: !!rec.exported, lib: libName || null, line: rec.line, isDsp: true };
  }
  /**
   * A block read and compiled: { name, about, prog, knobs (as the code names them), lines ([name, secs]), states
   * ([name, start]), main (the body's lines, its DEFs apart), defs (theirs) }, or an Error thrown at its line.
   * @param {string} name @param {{ line: number, text: string }[]} lines @param {number} at the block's line @param {string} [text] the block as written
   * @param {{ lib?: ((n: string) => string | null) | undefined, imports?: { path: string, alias: string | null, line: number }[] | undefined }} [opts]
   */
  function read(name, lines, at, text, opts) {
    lines=stereoLoops(lines);
    const SP = window.S88Spl;
    /** @type {string[]} */ const knobs = [];
    /** @type {number[]} */ const defaults = [];
    /** @type {number[]} */ const knobLines = [];
    /** @type {[string, number][]} */ const lns = [];
    /** @type {[string, number][]} */ const states = [];
    /** @type {[string, number][]} */ const drawings = [];
    /** @type {{name:string,line:number}|undefined} */ let ahead;
    let about = '', started = false;
    /** @type {number|'step'} */ let automation = 0;
    /** @type {{name:string,line:number}|undefined} */ let partials;
    /** @type {EffectFace} */
    const face = { title: '', meter: false, controls: [] };
    /** @type {{ gain?: { name: string, line: number }, hits?: { name: string, line: number } }} */
    const liveDecl = {};
    const assigned = new Set();
    let group = '';
    /** @type {PictureHandle[]} */ const pictured = []; // (handles written before the picture line)
    let pictureLine = 0, handleLine = 0;
    /** @type {{line:number, names:string[], put:(k:number[])=>void}[]} */ const named = []; // (lines that name knobs: read when all are known)
    const taken = (/** @type {string} */ n) => knobs.includes(n) || lns.some(l => l[0] === n) || drawings.some(d => d[0] === n) || states.some(s => s[0] === n);
    const word = (/** @type {string} */ n, /** @type {number} */ line) => {
      if (!NAME.test(n)) throw bad(line, 'A name is a word');
      if (SP.KEYWORDS.includes(n) || SP.FUNCS.includes(n) || READS[n] != null || IO.includes(n) || LOOK.includes(n) || SIDE.includes(n) || TRACK.includes(n) || chipOps.includes(n)) throw bad(line, n + ' is a word of SPL\'s: another name');
      if (taken(n)) throw bad(line, n + ' twice');
      return n;
    };
    /** @type {string[]} */ const body = []; // (the lines SPL parses: a header's blank, so a line is where it was)
    /** @type {{what:string,code:boolean}[]} */ const open = []; // (the blocks a line is inside, and whether their code has begun)
    /** @type {Map<number,number>} */ const fast = new Map(); // (74.1: each oversample's row and its rate)
    /** @type {Map<number,string>} */ const lowered = new Map(); // (a row as SPL parses it, where that is not as written)
    let copied=false; // (a call that keeps a memory, in a function or a repeat: each place with its own)
    for (const l of lines) {
      const t = l.text.replace(/#.*$/, '').trim();
      const inside=open[open.length-1];
      if (inside && t) {
        const own=/^(state|line)\s+(\w+)\s*=\s*(.+)$/i.exec(t);
        if (own || /^(state|line)\s+\w+$/i.test(t)) {
          const kind=(t.split(/\s/)[0] ?? '').toLowerCase();
          if (!own || !own[2] || !own[3]) throw bad(l.line, 'Say where it starts, like '+(kind==='state'?'state y = 0.':'line echo = 0.5 for half a second.'));
          if (inside.what==='if' || inside.what==='for' || inside.what==='while' || inside.code)
            throw bad(l.line, 'Declare a '+kind+' at the start of a function, a repeat or an oversample block, before its other lines.');
          if (kind==='line' && open.some(o=>o.what==='oversample')) throw bad(l.line,'Keep delay lines outside the faster block.');
          const nm=own[2];
          if (SP.KEYWORDS.includes(nm) || SP.FUNCS.includes(nm) || READS[nm]!=null || IO.includes(nm) || LOOK.includes(nm) ||
            SIDE.includes(nm) || TRACK.includes(nm) || chipOps.includes(nm)) throw bad(l.line, nm+' is a word of SPL\'s: another name');
          lowered.set(body.length, 'let '+nm+' = '+kind+'_('+own[3]+')');
          body.push(l.text);
          continue;
        }
        if (!ENDS.test(t)) inside.code=true;
        if (open.some(o=>o.what==='def' || o.what==='dsp' || o.what==='repeat') && [...t.matchAll(/\b(\w+)\s*\(/g)].some(m=>!!m[1] && owning.has(m[1]))) copied=true;
      }
      if (/^oversample\b(?!\s*=)/.test(t)) {
        const rate=/^oversample\s+([248])$/.exec(t);
        if (!rate || !rate[1]) throw bad(l.line,'Use oversample 2, oversample 4 or oversample 8, with end after the lines it holds.');
        started=true;
        fast.set(body.length+1,+rate[1]);
        lowered.set(body.length,'repeat 1');
        open.push({what:'oversample',code:false});
        body.push(l.text);
        continue;
      }
      if (OPENS.test(t)) open.push({what:COUNTS.test(t)?'repeat':(t.split(/\W/)[0] ?? ''),code:false}); // (for i in 0..4 is a repeat that counts)
      else if (ENDS.test(t)) open.pop();
      let m = /^about\s+"([^"]*)"$/i.exec(l.text.trim());
      if (m && m[1]!=null && !started) { about = m[1].toUpperCase().slice(0, 160); body.push(''); continue; }
      if (/^automation\b/i.test(t) && !/^automation\s*=/i.test(t)) {
        const match=/^automation\s+(16|32|step)$/i.exec(t);
        if (!match || !match[1] || started || automation) throw bad(l.line,'Use automation 16, automation 32 or automation step once before the signal code.');
        automation=match[1].toLowerCase()==='step'?'step':Number(match[1]);
        body.push(''); continue;
      }
      if (/^lookahead\b/i.test(t) && !/^lookahead\s*=/i.test(t)) {
        const match=/^lookahead\s+(\w+)$/i.exec(t);
        if (!match || !match[1] || started || ahead) throw bad(l.line,'Use lookahead LOOK once before the signal code.');
        ahead={name:match[1],line:l.line};
        body.push(''); continue;
      }
      // Interface declarations are part of the source. They consume no DSP
      // instructions and leave the knob order and automation addresses intact.
      if (/^(faceplate|meter|control|switch|group|signal|scope|mark|cube|picture|beside|handle|native|family|main|live|listen|preset|input|row)\s+/i.test(t) && !/^[a-z]+\s*=/i.test(t)) {
        if (started) throw bad(l.line, 'Put the faceplate before the signal code.');
        const title = /^faceplate\s+"([^"]{1,24})"$/i.exec(t);
        const signal = /^signal\s+(hit|buzz)(?:\s+(\d+)\s+beats?(?:\s+from\s+beat\s+(\d+))?)?$/i.exec(t);
        const section = /^group\s+"([^"]{0,16})"$/i.exec(t);
        const spec = /^(control|switch)\s+(\w+)\s+"([^"]{1,16})"(?:\s+(linear|exp|steps|choice|powers)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+"([^"]{0,6})")?(?:\s+"([^"]{1,140})")?$/i.exec(t);
        const meterVar = /^meter\s+(?:gain\s+)?(\w+)$/i.exec(t);
        if (title && title[1] && !face.title) face.title = title[1];
        else if (faceLine(t, l.line, face, named, liveDecl)) { /* (what the standard asks of a face) */ }
        else if (/^meter level$/i.test(t) && !face.meter) face.meter = true;
        else if (meterVar && meterVar[1] && meterVar[1].toLowerCase() !== 'level') {
          if (liveDecl.gain) throw bad(l.line, 'Name one gain reduction variable.');
          face.meter = true;
          liveDecl.gain = { name: meterVar[1], line: l.line };
          face.live = [...new Set([...face.live || [], 'gain'])];
        }
        else if (/^signal\b/i.test(t)) {
          if (face.signal) throw bad(l.line,'Choose one preview signal.');
          if (!signal || !signal[1] || (signal[2]!=null && !(+signal[2]>=1 && +signal[2]<=16)))
            throw bad(l.line,'Use signal hit or signal buzz. Add 1 to 16 beats for a timed preview.');
          face.signal=signal[1].toLowerCase()==='hit'?'hit':'buzz';
          if (signal[2]!=null) face.beats=+signal[2];
          if (signal[3]!=null) {
            if (!(+signal[3]>=1 && Number.isSafeInteger(+signal[3]*4))) throw bad(l.line,'Count the first beat as 1.');
            face.startBeat=+signal[3];
          }
        }
        else if (/^cube\b/i.test(t)) { // (its SETTING cube, docs/CUBE.md: three knobs, X Y Z, each with its read rule)
          const words=t.split(/\s+/).slice(1);
          /** @type {{k:number,rule:string}[]} */ const axes=[];
          for (const w of words) {
            const lastAxis=axes[axes.length-1];
            if (CUBE_RULES.includes(w.toLowerCase()) && lastAxis && lastAxis.rule==='') lastAxis.rule=w.toLowerCase();
            else { const k=knobs.indexOf(w); if (k<0 || axes.some(a=>a.k===k)) throw bad(l.line,'Name three knobs for the cube, like cube TIME step FEEDBACK decay TONE oct.'); axes.push({k,rule:''}); }
          }
          if (axes.length!==3 || face.cube) throw bad(l.line,'Name three knobs for the cube, like cube TIME step FEEDBACK decay TONE oct.');
          face.cube=axes;
        }
        else if (/^mark\b/i.test(t)) {
          const mark=/^mark\s+(\w+)\s+(\d+)\s+"([^"]{1,8})"$/i.exec(t);
          if (!mark || !mark[1] || !mark[2] || !mark[3] || +mark[2]>100 || !mark[3].trim()) throw bad(l.line,'Use mark MODE 50 "Band" with a position from 0 to 100 and up to eight letters.');
          const k=knobs.indexOf(mark[1]), control=face.controls[k];
          if (!assigned.has(k) || !control || control.scale==='switch') throw bad(l.line,'Declare a control for '+mark[1]+' before marking it.');
          const marks=control.marks??={};
          if (marks[+mark[2]]) throw bad(l.line,'That position already has a label.');
          marks[+mark[2]]=mark[3].trim();
        }
        else if (/^picture\b/i.test(t)) {
          // the still, measured face (docs/PICTURES.md): what the effect does, its handles on it
          const kind=asPictureKind(/^picture\s+(\w+)$/i.exec(t)?.[1]?.toLowerCase());
          if (face.picture) throw bad(l.line,'Choose one picture.');
          if (!kind) throw bad(l.line,'Use picture '+kindsSaid+'.');
          face.picture={kind,handles:pictured.splice(0)};
          pictureLine=l.line;
        }
        else if (/^beside\b/i.test(t)) { // (a second, smaller picture: the handles after it are its own)
          const kind=asPictureKind(/^beside\s+(\w+)$/i.exec(t)?.[1]?.toLowerCase());
          if (!face.picture?.handles.length) throw bad(l.line,'Write the picture and its handles first, then beside.');
          if (face.beside) throw bad(l.line,'One picture stands beside the first.');
          if (!kind || kind===face.picture.kind) throw bad(l.line,'Use beside with another kind of picture, like beside transfer.');
          face.beside={kind,handles:[]};
        }
        else if (/^handle\b/i.test(t)) {
          const hand=/^handle\s+(\w+)\s+(\w+)$/i.exec(t), role=asPictureRole(hand?.[2]?.toLowerCase());
          if (!hand || !hand[1] || !role) throw bad(l.line,'Use handle KNOB across, up, shade or width.');
          const k=knobs.indexOf(hand[1]), control=face.controls[k];
          if (k<0) throw bad(l.line,'Declare knob '+hand[1]+' first.');
          if (!assigned.has(k) || !control) throw bad(l.line,'Declare a control for '+hand[1]+' before its handle.');
          if (control.scale==='switch') throw bad(l.line,'A handle moves a number. Use a control for '+hand[1]+', not a switch.');
          const list=face.beside ? face.beside.handles : face.picture ? face.picture.handles : pictured;
          if (list.some(q=>q.role===role)) throw bad(l.line,'Give each role one handle. '+role+' is taken.');
          if (list.some(q=>q.k===k)) throw bad(l.line,'Give '+hand[1]+' one handle.');
          if (list.length>=3) throw bad(l.line,'Use one to three handles.');
          list.push({knob:hand[1],k,role});
          handleLine=handleLine||l.line;
        }
        else if (/^scope\b/i.test(t)) {
          if (face.scopeMs!=null || face.bands || face.stereo || face.spectrumHz || partials) throw bad(l.line,'Choose one scope view.');
          const pitch=/^scope\s+partials\s+(\w+)$/i.exec(t);
          if (/^scope\s+bands$/i.test(t)) face.bands=true;
          else if (/^scope\s+stereo$/i.test(t)) face.stereo=true;
          else if (/^scope\s+spectrum\b/i.test(t)) {
            const hz=Number(/^scope\s+spectrum\s+(\d+)\s+Hz$/i.exec(t)?.[1]);
            if (!(hz>=500 && hz<=16000)) throw bad(l.line,'Use scope spectrum 5000 Hz. Choose a limit from 500 to 16000 Hz.');
            face.spectrumHz=hz;
          }
          else if (pitch && pitch[1]) partials={name:pitch[1],line:l.line};
          else {
            const time=/^scope\s+(?:(wave)\s+)?(\d+)\s+ms$/i.exec(t);
            const ms=Number(time?.[2]);
            if (!(ms>=1 && ms<=1500)) throw bad(l.line,'Use scope 160 ms, scope wave 16 ms (1 to 1500 ms), scope stereo, scope bands, scope spectrum 5000 Hz or scope partials PITCH.');
            face.scopeMs=ms;
            if (time?.[1]) face.wave=true;
          }
        } else if (section && section[1]!=null) group = section[1].trim();
        else if (spec && spec[1] && spec[2] && spec[3]) {
          const k = knobs.indexOf(spec[2]);
          if (k < 0) throw bad(l.line, 'Declare knob ' + spec[2] + ' first.');
          if (assigned.has(k)) throw bad(l.line, 'Two controls for ' + spec[2]);
          assigned.add(k);
          const toggle = spec[1].toLowerCase() === 'switch';
          if (toggle && spec[4]) throw bad(l.line, 'A switch has no scale.');
          const scale = asScale(toggle ? 'switch' : (spec[4] || 'linear').toLowerCase()) ?? 'linear';
          const low = Number(spec[5] ?? 0), high = Number(spec[6] ?? 100);
          /** @type {FaceControl} */
          const fc = { group, order: assigned.size - 1, label: spec[3], scale, low, high, unit: spec[7] || '', tip: spec[8] || '' };
          face.controls[k] = fc;
          if (scale==='powers' && !validControl(fc)) throw bad(l.line,'Use a positive range of doublings, like powers 1 16.');
          if (!validControl(fc)) throw bad(l.line, 'Check the control range. Exponential scales start above zero.');
        } else throw bad(l.line, 'Check the title, meter, signal or control. Use signal hit or signal buzz.');
        body.push(''); continue;
      }
      m = /^(knob|line|state|drawing)\s+(\S+)\s*(?:=\s*(-?[0-9.]+(?:e[+-]?\d+)?))?$/i.exec(t);
      if (m && m[1] && m[2]) {
        if (started) throw bad(l.line, 'The knobs, lines and states come first');
        const kind = m[1].toLowerCase(), n = word(m[2], l.line), v = m[3] == null ? NaN : +m[3];
        if (kind === 'knob') {
          if (knobs.length >= 229) throw bad(l.line, '229 knobs at most');
          const d = m[3] == null ? 50 : v; if (!(d >= 0 && d <= 100)) throw bad(l.line, 'A knob starts at 0 to 100');
          knobs.push(n); defaults.push(Math.round(d)); knobLines.push(l.line);
          face.controls.push({ label: n, scale: 'linear', low: 0, high: 100, unit: '', tip: '' });
        } else if (kind === 'drawing') {
          if (drawings.length >= MC.NTAB) throw bad(l.line, 'An effect has four drawings at most.');
          if (!Number.isInteger(v) || v < 1 || v > 16) throw bad(l.line, 'Say how many lines are drawn, like drawing '+n+' = 4 (1 to 16).');
          drawings.push([n, v]);
        } else if (kind === 'line') {
          if (lns.length >= MAX_LINES) throw bad(l.line, MAX_LINES + ' lines at most');
          if (!(v > 0)) throw bad(l.line, 'It is written line name = seconds');
          lns.push([n, v]);
        } else {
          if (!Number.isFinite(v)) throw bad(l.line, 'It is written state name = 0');
          if (states.length>=writable.length) throw bad(l.line,'DSP-88 registers full. Declare fewer states.');
          states.push([n, v]);
        }
        body.push(''); continue;
      }
      if (!started && /^(knob|line|state|drawing)\s+[A-Za-z_]/i.test(t)) {
        /** @type {Record<string, string>} */
        const hints = { drawing: 'Say how many lines are drawn, like drawing HAND = 4 (1 to 16).', knob: 'It is written knob NAME = 0 to 100', line: 'It is written line name = seconds', state: 'It is written state name = 0' };
        throw bad(l.line, hints[(t.split(/\s/)[0] ?? '').toLowerCase()] ?? 'It is written knob NAME = 0 to 100');
      }
      if (!started && /^about(\s|$)/i.test(t)) throw bad(l.line, 'It is written about "what it is"');
      if (t) started = true;
      body.push(l.text);
    }
    for (const n of named) n.put(n.names.map(name=>{
      const k=knobs.indexOf(name);
      if (k<0) throw bad(n.line,'Declare knob '+name+' first.');
      return k;
    }));
    if (handleLine && !face.picture) throw bad(handleLine,'Add a picture line for the handles: picture '+kindsSaid+'.');
    if (face.picture && !face.picture.handles.length) throw bad(pictureLine,'Add one to three handle lines, like handle '+(knobs[0]||'KNOB')+' across.');
    let look;
    if (ahead) {
      const k=knobs.indexOf(ahead.name), c=face.controls[k];
      if (!c || c.scale!=='linear' || c.unit!=='ms' || c.low<1 || c.high>MC.LATE_MS)
        throw bad(ahead.line,'Choose a linear control in ms within 1 to '+MC.LATE_MS+' ms.');
      if (lns.length+2>MAX_LINES) throw bad(ahead.line,'Lookahead needs two free delay lines.');
      look={k,lo:c.low,hi:c.high,line:ahead.line};
    }
    if (partials) {
      const k=knobs.indexOf(partials.name), c=face.controls[k];
      if (!c || !(c.unit==='MIDI' && c.low>=0 && c.high<=127 || c.unit==='Hz' && c.low>0 && c.high<=16000))
        throw bad(partials.line,'Give scope partials a pitch control in MIDI (0 to 127) or Hz (above 0 to 16000).');
      face.partialKnob=k;
    }
    const secs = lns.reduce((a, l) => a + l[1], 0);
    if (secs + (look ? 2*look.hi*0.001 : 0) > MC.LINE_SECS + 1e-9) throw bad(at, 'Lines of ' + MC.LINE_SECS + ' seconds in all at most');
    const r = SP.parse(body.map((row,i)=>lowered.get(i)??row).join('\n'));
    const lineOf = (/** @type {number} */ k) => (lines[k - 1] || { line: at }).line;
    if (!r.ok) throw bad(lineOf(r.line || 1), r.error || 'ERROR');
    /** @type {SplStmt[]} */ const parsedProg = r.prog || [];
    /** @type {Record<string, SplDef>} */ const parsedDefs = r.defs || {};
    /** @type {Record<string, SplDsp>} */ const parsedDsps = r.dsps || {};
    counted(parsedProg); for (const d of Object.values(parsedDefs)) counted(d.body);
    /** @type {Record<string, EffDef>} */ const allDefs = Object.assign(Object.create(null), parsedDefs);
    for (const [dn, rec] of Object.entries(parsedDsps)) {
      allDefs[dn] = compileDspRec(rec, SP, null);
    }
    if (allDefs.beatPhase) throw bad(lineOf(allDefs.beatPhase.line || 1),'beatPhase is the song clock. Choose another function name.');
    for (const name of chipOps) {
      const def = allDefs[name];
      if (def) throw bad(lineOf(def.line || 1),name+' is a chip operation. Choose another function name.');
    }
    // Resolve `use "lib"` / `use "lib" as alias`: the effect's own, which it must have, and the script's above it, which
    // are mostly the script's business. The effect may call what is in those, if their source is at hand (spl.js run fetches
    // it), but neither its own names nor the machine's give way to them
    const above = opts?.imports || [], allImports = above.concat(r.imports || []);
    /** @type {Map<string, Record<string, EffDef>>} */ const namespaces = new Map();
    if (allImports.length) {
      const loader = opts?.lib || libResolver || window.S88Spl.source;
      /** @param {string} lp @param {number} impLine @param {Set<string>} seen @returns {{ defs: Record<string, EffDef>, ns: Map<string, Record<string, EffDef>> }} */
      const loadDspLib = (lp, impLine, seen) => {
        if (!lp || lp.length > 64 || lp.startsWith('/') || lp.endsWith('/') || lp.includes('..') || !/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(lp))
          throw bad(impLine || at, 'use names a library, in small letters: use "theory"');
        if (seen.has(lp)) return { defs: Object.create(null), ns: new Map() };
        seen.add(lp);
        const src = loader(lp);
        if (typeof src !== 'string') throw bad(impLine || at, 'There is no library ' + lp);
        const lpr = SP.parse(src);
        if (!lpr.ok) throw bad(impLine || at, 'The library ' + lp + ', line ' + lpr.line + ': ' + lpr.error);
        if ((lpr.prog || []).length) throw bad(impLine || at, 'The library ' + lp + ' does more than def, dsp and use');
        /** @type {Record<string, EffDef>} */ const libDefs = Object.create(null);
        /** @type {Record<string, EffDef>} */ const internal = Object.create(null);
        /** @type {Map<string, Record<string, EffDef>>} */ const libNs = new Map();
        for (const sub of lpr.imports || []) {
          const loaded = loadDspLib(sub.path, sub.line || impLine, seen);
          if (sub.alias) libNs.set(sub.alias, loaded.defs);
          else Object.assign(internal, loaded.defs);
        }
        /** @type {Record<string, SplDef>} */ const lprDefs = lpr.defs || {};
        /** @type {Record<string, SplDsp>} */ const lprDsps = lpr.dsps || {};
        for (const [fn, d] of Object.entries(lprDefs)) { counted(d.body); internal[fn] = { f: d.f, ps: d.ps, body: d.body, params: d.params, retType: d.retType, exported: d.exported, line: d.line, lib: lp, env: internal, ns: libNs }; }
        for (const [dn, rec] of Object.entries(lprDsps)) {
          const cd = compileDspRec(rec, SP, lp);
          cd.env = internal; cd.ns = libNs;
          internal[dn] = cd;
        }
        const keys = Object.keys(internal).filter(k => (lprDefs[k] || lprDsps[k]));
        for (const k of keys) {
          const d = internal[k];
          if (d && (lpr.hasExport ? !!d.exported : !k.startsWith('_'))) libDefs[k] = d;
        }
        return { defs: libDefs, ns: libNs };
      };
      for (const imp of allImports) {
        const script = above.includes(imp); if (script && typeof loader(imp.path) !== 'string') continue;
        const loaded = loadDspLib(imp.path, imp.line || at, new Set());
        if (imp.alias) namespaces.set(imp.alias, loaded.defs);
        else for (const [k, d] of Object.entries(loaded.defs)) if (!script || !(Object.hasOwn(allDefs, k) || Object.hasOwn(FNS, k) || chipOps.includes(k))) allDefs[k] = d;
      }
    }
    // A native face may describe more controls than a chip program can read.
    // Keep the verifier and its register limit unchanged.
    const wide = knobs.length > MAX_KNOBS;
    if (wide && !face.native)
      throw bad(knobLines[MAX_KNOBS] ?? at, MAX_KNOBS + ' knobs at most');
    const hasLiveDecl = !!(liveDecl.gain || liveDecl.hits);
    const {prog,sourceLines,registers,knobUses,parts,ssaStats} = compile(String(name).toUpperCase().slice(0, 24), about, wide ? [] : knobs, wide ? [] : defaults, lns, drawings, states, parsedProg, allDefs, namespaces, lineOf, at, look, face.controls, automation, fast, hasLiveDecl ? liveDecl : null);
    if (wide) { prog.knobs = knobs.slice(); prog.defaults = defaults.slice(); }
    if (face.native && started)
      throw bad(at, 'The sound of a native effect is in the engine. Write only its settings, its words and its picture.');
    if (face.bands && !prog.code?.some(c=>c[0]==='VMIX'))
      throw bad(lines.find(l=>/^\s*scope\s+bands\b/i.test(l.text))?.line??at,'Use scope bands with mixBands.');
    // Native faces carry a complete preset catalogue. Only programmable
    // inserts save their source in the song's bounded microcode slot.
    if (text) prog.spl = face.native ? text : text.slice(0, 20000);
    // the body apart from its DEFs (each to its END), for the reference script
    /** @type {string[]} */ const main = [];
    /** @type {string[]} */ const defs = [];
    let depth = 0, inDef = false;
    for (const s of body) {
      const opens = OPENS.test(s), ends = ENDS.test(s);
      if (!inDef && depth === 0 && /^\s*(?:export\s+)?(?:def|dsp)\b/.test(s)) inDef = true;
      (inDef ? defs : main).push(inDef ? s.replace(/^(\s*)(?:export\s+)?dsp\b/, '$1def') : s);
      if (opens) ++depth; else if (ends && --depth === 0 && inDef) inDef = false;
    }
    // (the lines as parsed, for the drawing of the path: spl-path.js)
    /** @type {Record<number, number>} */ const fastObj = {};
    for (const [k, v] of fast) fastObj[k] = v;
    const tree = { body: parsedProg, defs: allDefs, at: lines.map(l=>l.line), fast: fastObj };
    return { tree, parts, owns: lowered.size>0 || copied, ssaStats, face, sourceLines, registers, knobLines, knobUses, name: prog.name, about, prog, knobs, lines: lns, drawings, states, main, defs };
  }

  /** What a face says of itself beside its controls (docs/PLUGIN-STANDARD.md, 2): its family, the main setting, the named
   * groups behind More, what is measured while it plays, what Listen turns on, what it hears, and its presets. True when
   * the line was one of these @param {string} t @param {number} line @param {EffectFace} face
   * @param {{line:number, names:string[], put:(k:number[])=>void}[]} named
   * @param {{ gain?: { name: string, line: number }, hits?: { name: string, line: number } }} reads the variables the engine reads for it: gain, hits */
  function faceLine(t, line, face, named, reads) {
    const [word, ...rest] = t.split(/\s+/), w = (word ?? '').toLowerCase();
    const one = (/** @type {'main'|'listen'} */ key, /** @type {string} */ say) => {
      if (rest.length !== 1) throw bad(line, say);
      if (face[key] != null) throw bad(line, 'Choose one ' + key + ' setting.');
      face[key] = -1;
      named.push({ line, names: rest, put: ([k]) => { if (k !== undefined) face[key] = k; } });
      return true;
    };
    if (w === 'family') {
      const kind = rest.length === 1 ? (rest[0] ?? '').toLowerCase() : '';
      if (!FAMILIES.includes(kind)) throw bad(line, 'Use one family: ' + FAMILIES.join(', ') + '.');
      if (face.family) throw bad(line, 'Choose one family.');
      face.family = kind;
      return true;
    }
    if (w === 'native') { // its sound is the engine's own: what is written here is its settings, its words and its picture
      const m = /^native\s+(?:"([^"]{1,32})"|(\w{1,32}))$/i.exec(t);
      const nativeName = m?.[1] || m?.[2];
      if (!nativeName || face.native) throw bad(line, 'Use native "NAME" once, with the name the engine has for it.');
      face.native = nativeName;
      return true;
    }
    if (w === 'main') return one('main', 'Name the one setting that matters most, like main DEPTH.');
    if (w === 'listen') return one('listen', 'Name the switch that plays only what the effect does, like listen SOLO.');
    if (w === 'live') { // what is read while it plays; gain and hits may name what the engine reads: live gain dip hits fire
      const kinds = face.live || (face.live = []);
      for (let i = 0; i < rest.length; ++i) {
        const kind = (rest[i] ?? '').toLowerCase(), next = rest[i + 1];
        const again = kinds.includes(kind) && !(kind === 'gain' && face.meter && !reads.gain);
        if (!LIVE.includes(kind) || again) throw bad(line, 'Use live with gain, level, spectrum, hits or pitch, each once.');
        if (!kinds.includes(kind)) kinds.push(kind);
        if (!next || LIVE.includes(next.toLowerCase())) continue;
        if (kind !== 'gain' && kind !== 'hits') throw bad(line, 'Use live ' + kind + ' without a variable name.');
        reads[kind] = { name: next, line };
        ++i;
      }
      if (!rest.length) throw bad(line, 'Use live with gain, level, spectrum, hits or pitch, each once.');
      return true;
    }
    if (w === 'input') {
      const m = /^input\s+B(\s+optional)?(?:\s+"([^"]{1,16})")?$/i.exec(t);
      if (!m || face.input) throw bad(line, 'Use input B "Hears" once. Add optional after B if it works without one.');
      face.input = { label: m[2] || '', optional: !!m[1] };
      return true;
    }
    if (w === 'group') { // (group "Name" alone heads the controls under it; with knobs it is a group behind More)
      const m = /^group\s+"([^"]{1,16})"((?:\s+\w+)+)$/i.exec(t);
      if (!m || !m[1] || !m[2]) return false;
      const groups = face.groups ??= [], label = m[1].trim();
      if (!label || groups.some(g => g.label === label)) throw bad(line, 'Give each group its own name.');
      /** @type {{ label: string, knobs: number[] }} */
      const g = { label, knobs: [] };
      groups.push(g);
      named.push({ line, names: m[2].trim().split(/\s+/), put: ks => {
        for (const k of ks) {
          if (groups.some(o => o.knobs.includes(k))) throw bad(line, 'Put each setting in one group.');
          g.knobs.push(k);
        }
      } });
      return true;
    }
    if (w === 'row') { // a lane of steps, and where it starts: row LEVEL "Level" "100 . 70?50 40/"
      const m = /^row\s+(\w{1,12})\s+"([^"]{1,16})"\s+"([^"]{0,480})"$/i.exec(t), rows = face.rows ??= [];
      if (!m || !m[1] || !m[2] || m[3] == null || !ROW.test(m[3])) throw bad(line, 'Use row LEVEL "Level" "100 . 70?50 40/", with 32 steps at most.');
      if (rows.length >= 8 || rows.some(r => r.id === m[1]?.toUpperCase())) throw bad(line, 'Give each row its own name, 8 at most.');
      rows.push({ id: m[1].toUpperCase(), label: m[2], text: m[3] });
      return true;
    }
    if (w === 'preset') {
      const m = /^preset\s+"([^"]{1,28})"\s*\{([^}]*)\}$/i.exec(t), presets = face.presets ??= [];
      if (!m || !m[1] || !m[1].trim() || m[2] == null) throw bad(line, 'Use preset "Name" { DEPTH: 70, LENGTH: "55%" }.');
      const presetName = m[1], presetBody = m[2];
      if (presets.some(q => q.name === presetName)) throw bad(line, 'Give each preset its own name.');
      // A native Lab has a folder browser and stores only named changes.
      const limit = /LAB$/.test(face.native || '') ? 100 : PRESETS;
      if (presets.length >= limit) throw bad(line, limit + ' presets at most.');
      const pairs = [...presetBody.matchAll(/\s*(\w+)\s*:\s*(?:"([^"]*)"|(-?[\d.]+))\s*(?:,|$)/g)];
      if (pairs.map(q => q[0]).join('').trim() !== presetBody.trim()) throw bad(line, 'Write a preset as { DEPTH: 70, LENGTH: "55%" }.');
      /** @type {{ name: string, values: Record<number,number>, rows?: string[] }} */
      const preset = { name: presetName, values: {} };
      presets.push(preset);
      // (a row by its name; those not named are empty)
      if (face.rows) preset.rows = face.rows.map(r => {
        const i = pairs.findIndex(q => (q[1] ?? '').toUpperCase() === r.id); if (i < 0) return '';
        const text = pairs.splice(i, 1)[0]?.[2];
        if (text == null || !ROW.test(text)) throw bad(line, r.id + ': use its steps, like "100 . 70?50 40/".');
        return text;
      });
      named.push({ line, names: pairs.map(q => q[1] ?? ''), put: ks => ks.forEach((k, i) => {
        const pair = pairs[i]; if (!pair) return;
        const [, name, words, number] = pair, c = face.controls[k];
        if (!c) return;
        const given = words == null ? { value: Number(number), error: undefined } : markValue(c, words) ?? window.S88Spl.knobValue(c, words);
        if (preset.values[k] != null) throw bad(line, name + ' is there twice.');
        if (given.error || !(Number(given.value) >= 0 && Number(given.value) <= 100)) throw bad(line, name + ': ' + (given.error || 'Use a number from 0 to 100.'));
        preset.values[k] = /LAB$/.test(face.native || '') ? Number(given.value) : Math.round(Number(given.value));
      }) });
      return true;
    }
    return false;
  }
  /** a choice by the word on it: "1/8" @param {FaceControl} c @param {string} words */
  const markValue = (c, words) => {
    const at = Object.keys(c.marks || {}).find(k => c.marks?.[+k] === words);
    return at == null ? null : { value: Number(at), error: undefined };
  };

  // ---- the one list of settings (docs/PLUGIN-STANDARD.md, 3). The face, the strip, the commands, the routes, the
  // automation and the manual read this; none guesses from a label. Read once from a program's own text.
  /** @type {Map<string, EffectSheet|null>} */ const sheets = new Map();
  /** @param {{spl?:string, knobs?:string[], defaults?:number[], about?:string, name?:string}|null|undefined} prog */
  function sheet(prog) {
    const text = prog?.spl;
    if (!text) return null;
    const kept = sheets.get(text);
    if (kept !== undefined) return kept;
    /** @type {EffectSheet|null} */ let made = null;
    try { made = sheetOf(from(text)); } catch { /* (its own text does not read: it has no face of its own) */ }
    if (sheets.size > 200) sheets.clear();
    sheets.set(text, made);
    return made;
  }
  /** @param {S88EffectRead} read @returns {EffectSheet} */
  function sheetOf(read) {
    const { face, knobs, prog } = read, handles = face.picture?.handles || [];
    const main = face.main ?? handles[0]?.k ?? 0, order = knobs.map((_, k) => k).filter(k => k !== face.listen);
    const placed = (/** @type {number} */ k) => face.groups?.find(g => g.knobs.includes(k))?.label;
    // out: what is in no group, the main one first. With no groups written, the ones on the picture and then in order
    let out = order.filter(k => !placed(k));
    if (!face.groups) out.sort((a, b) => Number(handles.some(h => h.k === b)) - Number(handles.some(h => h.k === a)) || a - b);
    out = [main, ...out.filter(k => k !== main)].slice(0, OUT);
    /** @type {{label:string, knobs:number[]}[]} */ const groups = [];
    for (const k of order) if (!out.includes(k)) {
      const label = placed(k) || face.controls[k]?.group || '', g = groups.find(q => q.label === label);
      if (g) g.knobs.push(k); else groups.push({ label, knobs: [k] });
    }
    groups.sort((a, b) => at(a) - at(b));
    function at(/** @type {{label:string}} */ g) { const i = (face.groups || []).findIndex(q => q.label === g.label); return i < 0 ? 99 : i; }
    /** @type {FaceControl} */
    const fallbackCtrl = { label: '', scale: 'linear', low: 0, high: 100, unit: '', tip: '' };
    const params = knobs.map((id, k) => {
      const fc = face.controls[k] ?? fallbackCtrl;
      return { id, k, ...fc, movable: k !== face.listen && !['switch', 'choice'].includes(fc.scale), def: prog.defaults?.[k] ?? 50, out: out.includes(k),
        group: out.includes(k) ? '' : groups.find(g => g.knobs.includes(k))?.label || '' };
    });
    return { name: face.title || read.name, about: read.about, family: face.family || '', main, out, groups, params,
      picture: face.picture || null, beside: face.beside || null, live: face.live || [], listen: face.listen ?? null,
      input: face.input || null, presets: face.presets || [], rows: face.rows || [], native: face.native || '' };
  }

  /**
   * The body compiled: the program. Each value is a constant ({ c }) or a scalar register ({ r, ch }: ch, known once a
   * chunk); b marks a comparison's (SPL keeps those apart from numbers).
   * @param {string} name @param {string} about @param {string[]} knobs @param {number[]} defaults @param {[string, number][]} lns
   * @param {[string, number][]} drawings @param {[string, number][]} states @param {SplStmt[]} prog @param {Record<string, EffDef>} defs @param {Map<string, Record<string, EffDef>>} namespaces @param {(k: number) => number} lineOf @param {number} at
   * @param {{k:number,lo:number,hi:number,line:number}|undefined} look
   * @param {FaceControl[]} controls
   * @param {number|'step'} automation
   * @param {Map<number,number>} fast each oversample's row and its rate (74.1)
   * @param {{ gain?: { name: string, line: number }, hits?: { name: string, line: number } } | null} [liveDecl]
   * @returns {{prog:MicroProg, parts:FastPart[], sourceLines:number[], knobUses:number[][], registers:{used:number,capacity:number}, ssaStats:EffSsaStats|null}}
   */
  function compile(name, about, knobs, defaults, lns, drawings, states, prog, defs, namespaces, lineOf, at, look, controls, automation, fast, liveDecl = null) {
    /** @type {EffVal[]} */ const pipeVals = [];
    // A rate change runs shorter chunks, so its samples fit a block register
    const shift=fastest(prog,fast);
    const interval=Math.min(automation===16 || automation===32 ? automation : MC.CHUNK, MC.CHUNK>>shift);
    /** @typedef {{ kind: string, v: EffVal, at?: number | undefined, assigned?: number | undefined, mine?: Map<string, Ent> | undefined, home?: number | undefined }} Ent */
    /** @type {(string | number)[][]} */ const pre = [];
    /** @type {(string | number)[][]} */ const body = [];
    /** @type {number[]} */ const init = [0, 0, 0, 0, 0, 0, 0, 0];
    // B0..B7 belong to stereo I/O, delay lines and Input B.
    /** @type {Map<string,EffVal>} */ const clocks = new Map();
    /** @type {Map<number,number>} */ const noiseBlocks=new Map();
    let nextClock=8, blockRead=0, sampleRead=0;
    const tapped=new Set(), delays=new Set();
    const clockBuffer=()=>{
      if (nextClock>=bufferLimit) throw bad(line,look?'Lookahead leaves room for six effect clocks.':'DSP-88 has eight effect clocks. Share a phase with let.');
      return nextClock++;
    };
    // Track source alongside each scheduling queue. Zero denotes chip housekeeping.
    /** @type {number[]} */ const preLines = [];
    /** @type {number[]} */ const bodyLines = [];
    // State occupies fixed registers across samples. Temporary IDs live
    // outside the register file until chunk and sample code are scheduled.
    const free = writable.slice().reverse();
    let next = MC.NK, line = at, inIf = 0;
    /** @type {number[]} */ const calls = [];
    const alloc = () => next++;
    // A stateful block has a contiguous register bank. Extended knobs
    // interrupt the writable range, so reserve all cells together.
    /** @param {number} size @param {string} name @returns {number} */
    const bank=(size,name)=>{
      const start=free.findIndex((r,i)=>free[i+size-1]===r-size+1);
      if (start<0) throw bad(line,name+' needs '+size+' consecutive DSP registers. Use fewer states.');
      const r=free.splice(start,size)[size-1];
      if (r===undefined) throw bad(line,name+' needs '+size+' consecutive DSP registers. Use fewer states.');
      return r;
    };
    /** @param {boolean} ch @param {string} op @param {number} d @param {number} [a] @param {number} [b] @param {number} [imm] */
    const emit = (ch, op, d, a = 0, b = 0, imm) => {
      // Reserve SAMPLE, END and the two output moves before unrolling more.
      if (pre.length+body.length+parts.reduce((n,p)=>n+p.body.length,0)+4>=MC.MAXCODE)
        throw bad(line,'DSP-88 holds '+MC.MAXCODE+' instructions. Shorten the calculation or repeat fewer times.');
      /** @type {(string | number)[]} */
      const c = [op, d, a, b];
      if (imm != null) c.push(imm);
      (ch ? pre : sink.body).push(c);
      (ch ? preLines : sink.lines).push(line === at ? 0 : line);
      if (!ch && part && operands.get(op)?.[1]==='W') part.own.add(d);
      return d;
    };
    // ---- the faster parts (74.1). Each keeps its own instructions, the registers they make, the signals it takes in and
    // gives out (each through a buffer numbered from VBUF until all are placed), its states to store, and its head: what
    // runs at its rate a chunk at a time, before its samples.
    /** @type {FastPart[]} */ const parts = [];
    /** @type {FastPart|null} */ let part = null;
    let sink = { body, lines: bodyLines }, nextBuffer = VBUF;
    /** the song's rate, or the part's, as a value; and what it takes to go the other way */
    const srNow = () => part ? part.sr ??= mul({ r: READS.sr ?? 4, ch: true }, { c: part.rate }) : { r: READS.sr ?? 4, ch: true };
    const isrNow = () => part ? part.isr ??= mul({ r: 6, ch: true }, { c: 1 / part.rate }) : { r: 6, ch: true };
    /** what is worked out at the song's rate, though a part asked for it first @template T @param {() => T} f @returns {T} */
    const outside = f => { const p = part, k = sink; part = null; sink = { body, lines: bodyLines }; try { return f(); } finally { part = p; sink = k; } };
    /** an instruction at the start of a chunk, at the rate of where it is @param {string} op @param {number} d @param {number} [a] @param {number} [b] @param {number} [imm] */
    const emitHead = (op, d, a = 0, b = 0, imm) => {
      if (!part) return emit(true, op, d, a, b, imm);
      part.head.push(imm == null ? [op, d, a, b] : [op, d, a, b, imm]); part.headLines.push(line);
      return d;
    };
    /** a signal from outside, brought into the part once @param {{ r: number, ch: boolean, b?: boolean | undefined }} v @returns {{ r: number, ch: boolean, b?: boolean | undefined }} */
    const crossIn = v => {
      const p = part; if (!p) return v;
      const key = v.r, prior = p.ins.get(key); if (prior) return prior.v;
      const buf = nextBuffer++, r = emit(false, 'KLAST', alloc(), buf);
      /** @type {{ r: number, ch: boolean, b?: boolean | undefined }} */ let own = { r, ch: false };
      p.ins.set(key, { src: v.r, buf, line, v: own });
      if (v.b) {
        const cmp = compare({ c: 0.5 }, own, 0);
        if (!isC(cmp)) { own = cmp; p.ins.set(key, { src: v.r, buf, line, v: own }); }
      }
      return own;
    };
    // ---- states a function, a repeat's pass or a part declares (74.2), stored when it ends
    /** @type {{r:number,value:EffVal,assigned:number|undefined}[]} */ const owned = [];
    /** @type {{c:() => EffVal, no?:boolean}[]} */ const guards = []; // (the branches around: a state moves only where they are taken)
    /** @param {Map<string, Ent>} env */
    const settle = env => {
      for (const e of env.values()) if (e.mine===env && e.home!=null && !(!isC(e.v) && e.v.r===e.home)) {
        const keep = line; line = e.assigned ?? line;
        let value = e.v; const old = { r: e.home, ch: false };
        for (let i=guards.length-1;i>=0;i--) {
          const g = guards[i];
          if (g) value = g.no ? pick(g.c(),old,value) : pick(g.c(),value,old);
        }
        (part ? part.moved : owned).push({ r: e.home, value, assigned: e.assigned });
        line = keep;
      }
    };
    const lineNames = lns.map(l=>l[0]), lineSecs = lns.map(l=>l[1]);
    /** @type {Map<number, number>} */ const consts = new Map();
    /** a value's register: a constant set once a chunk @param {EffVal} v @returns {{ r: number, ch: boolean }} */
    const reg = v => {
      if (!isC(v)) return part && !v.ch && !part.own.has(v.r) ? crossIn(v) : v;
      let r = consts.get(v.c); if (r == null) { r = alloc(); emit(true, 'KSET', r, 0, 0, v.c); consts.set(v.c, r); }
      return { r, ch: true };
    };
    /** @param {EffVal} v @returns {v is { c: number, b?: boolean | undefined }} */
    const isC = v => 'c' in v;
    const chOf = (/** @type {EffVal[]} */ ...vs) => vs.every(v => isC(v) || v.ch);
    /** an instruction of two values into a new register @param {string} op @param {EffVal} a @param {EffVal} [b] @param {number} [imm] @returns {EffVal} */
    const op2 = (op, a, b, imm) => { const ch = b ? chOf(a, b) : chOf(a), ra = reg(a), rb = b ? reg(b) : { r: 0 }, d = alloc(); emit(ch, op, d, ra.r, rb.r, imm); return { r: d, ch }; };
    const opI = (/** @type {string} */ op, /** @type {EffVal} */ a, /** @type {number} */ imm) => op2(op, a, undefined, imm);
    /** @param {EffVal} a @param {EffVal} b @param {number} mode @returns {EffVal} */
    const compare = (a,b,mode) => {
      if (isC(a) && isC(b)) return {c:+(mode===0?a.c<b.c:mode===1?a.c<=b.c:mode===2?a.c===b.c:a.c!==b.c),b:true};
      return Object.assign(op2('KCMP',a,b,mode),{b:true});
    };
    const bool = (/** @type {EffVal} */ x) => x.b ? x : compare(x,{c:0},3);
    /** @param {EffVal} a @param {EffVal} b @returns {EffVal} */
    const add = (a, b) => isC(a) && isC(b) ? { c: a.c + b.c } : isC(b) ? opI('KADDI', a, b.c) : isC(a) ? opI('KADDI', b, a.c) : op2('KADD', a, b);
    const neg = (/** @type {EffVal} */ a) => isC(a) ? { c: -a.c } : opI('KMULI', a, -1);
    const sub = (/** @type {EffVal} */ a, /** @type {EffVal} */ b) => isC(a) && isC(b) ? { c: a.c - b.c } : isC(b) ? opI('KADDI', a, -b.c) : op2('KSUB', a, b);
    const mul = (/** @type {EffVal} */ a, /** @type {EffVal} */ b) => isC(a) && isC(b) ? { c: a.c * b.c } : isC(b) ? opI('KMULI', a, b.c) : isC(a) ? opI('KMULI', b, a.c) : op2('KMUL', a, b);
    const div = (/** @type {EffVal} */ a, /** @type {EffVal} */ b) => { if (isC(b) && b.c === 0) throw bad(line, 'This divides by 0'); return isC(a) && isC(b) ? { c: a.c / b.c } : op2('KDIV', a, b); };
    const mod = (/** @type {EffVal} */ a, /** @type {EffVal} */ b) => {
      if (isC(b) && b.c === 0) throw bad(line, 'This divides by 0');
      if (isC(a) && isC(b)) return { c: ((a.c % b.c) + b.c) % b.c };
      const q = op2('KDIV', a, b); if (!isC(q)) emit(q.ch, 'KFLOOR', q.r, q.r); return sub(a, mul(q, b));
    };
    const floor = (/** @type {EffVal} */ a) => isC(a) ? { c: Math.floor(a.c) } : opI('KFLOOR', a, 0);
    // Select the active value directly. Zero times an overflowing alternative
    // would contaminate a valid sample and any feedback derived from it.
    /** @param {EffVal} c @param {EffVal} a @param {EffVal} b @returns {EffVal} */
    const pick = (c,a,b) => {
      if (isC(c)) return c.c ? a : b;
      const flag=a.b && b.b ? true : undefined;
      if (isC(a) && isC(b) && a.c===1 && b.c===0) return {...c,b:flag};
      const ch=chOf(c,a,b), yes=reg(a).r, no=reg(b).r, d=alloc();
      emit(ch,'KMOV',d,no);
      emit(ch,'KSEL',d,yes,reg(c).r);
      return {r:d,ch,b:flag};
    };
    const fn = (/** @type {EffVal} */ a, /** @type {number} */ k, /** @type {number} */ scale) => { const x = scale === 1 ? a : mul(a, { c: scale }); return opI('KFN', x, k); };
    const want = (/** @type {EffVal} */ v, /** @type {string} */ o) => { if (v.b) throw bad(line, o + ' wants numbers'); return v; };

    // Record reads before register allocation and common expression reuse.
    // Stereo expansion and unrolled loops can visit a source line many times.
    /** @type {Set<number>[]} */
    const reads=knobs.map(()=>new Set());
    /** @type {Map<number,EffVal>} */ const scaled=new Map();
    /** @param {number} k @param {EffVal} knob */
    const scaledValue=(k,knob)=>{
      reads[k]?.add(line);
      const prior=scaled.get(k);
      if (prior) return prior;
      const fc=controls[k];
      if (!fc) throw bad(line,'Unknown knob');
      const {scale,low,high}=fc;
      // Follow the chip's octave curve exactly. Even the last bit
      // can affect a resonant stage after many trips around its loop.
      const value=scale==='exp'?mul({c:low},high/low<=2**1000?
        fn(knob,1,Math.log2(high/low)):op2('KPOW',{c:high/low},knob)):
        scale==='powers'?mul({c:low},fn(floor(add(mul(knob,{c:Math.abs(Math.log2(high/low))}),{c:0.5})),1,high>low?1:-1)):
        scale==='choice'?add({c:low},floor(add(mul(knob,{c:high-low}),{c:0.5}))):
        scale==='steps'?add({c:low},floor(mul(knob,{c:high-low+0.99}))):
        scale==='switch'?floor(add(knob,{c:0.5})):add(mul(knob,{c:high-low}),{c:low});
      scaled.set(k,value);
      return value;
    };
    /** an expression @param {SplExpr} e @param {Map<string, Ent>} env @returns {EffVal} */
    function ex(e, env) {
      switch (e.k) {
        case 'lit':
          if (typeof e.v === 'number') return { c: e.v };
          if (typeof e.v === 'boolean') return { c: e.v ? 1 : 0, b: true };
          throw bad(line, 'An effect is numbers only');
        case 'pipe_ref': {
          const pv = pipeVals[pipeVals.length - 1];
          if (!pv) throw bad(line, 'There is no pipe value');
          return pv;
        }
        case 'pipe_bind': {
          if (!e.a || !e.body) throw bad(line, 'An effect is numbers only');
          const v = ex(e.a, env);
          pipeVals.push(v);
          try { return ex(e.body, env); } finally { pipeVals.pop(); }
        }
        case 'dcall': {
          const fnExpr = typeof e.f === 'object' ? e.f : null;
          if (fnExpr?.k === 'get' && fnExpr.a?.k === 'var' && typeof fnExpr.a.n === 'string' && fnExpr.path?.length === 1 && typeof fnExpr.path[0] === 'string') {
            const ns = namespaces.get(fnExpr.a.n);
            const target = ns?.[fnExpr.path[0]];
            if (target) return inline(e, env, target);
          }
          throw bad(line, 'An effect calls a dsp or a def by name or imported alias');
        }
        case 'var': {
          const vn = typeof e.n === 'string' ? e.n : '';
          const n = env.get(vn);
          const readReg = Object.hasOwn(READS, vn) ? READS[vn] : undefined;
          if (!n && calls.length && readReg !== undefined) return vn==='sr' ? srNow() : { r: readReg, ch: true };
          if (n && vn==='sr' && part) return srNow();
          if (n?.kind==='state') atHome(vn,n);
          if (n?.kind==='io' && !vectors.mixed && usesBands)
            throw bad(line,'Read left and right after mixBands. The bank uses the stereo input.');
          if (n?.kind==='bands') throw bad(line,'Use a band operation on '+vn+', then mixBands to return to stereo.');
          if (n?.kind==='knob') reads[knobs.indexOf(vn)]?.add(line);
          if (n?.kind==='delayed') readsDelay=true;
          if (!n && LOOK.includes(vn)) throw bad(line,'Declare lookahead LOOK before using '+vn+'.');
          if (!n) throw bad(line, 'There is no name ' + vn);
          if (n.kind === 'drawing') throw bad(line, 'Read a drawing with drawn('+vn+', 0, turns).');
          if (n.kind === 'line') throw bad(line, 'A line is read by tap(' + vn + ', seconds)');
          if (n.kind === 'track') {
            // One read per chunk, shared across branches and both channels.
            n.v = { r: emit(true, 'KNOTE', alloc(), 0, 0, TRACK.indexOf(vn)), ch: true };
            n.kind = 'read';
          }
          // BSIDE reads a whole block outside SAMPLE. B4/B5 belong to delay
          // lines. Reserve B6 for audio and B7 for its connection flag only
          // on first use, sharing that read across both arms of an IF.
          if (n.kind === 'side') {
            const flag = vn === 'hasInputB', buf = flag ? 7 : 6;
            emit(true, 'BSIDE', buf, 0, 0, +flag);
            const r = alloc();
            outside(()=>emit(flag, 'KLAST', r, buf));
            n.kind = 'read';
            n.v = flag ? { r, ch: true, b: true } : { r, ch: false };
          }
          return n.v;
        }
        case 'get': {
          const p0 = e.path?.[0];
          if (e.a?.k!=='list' || e.path?.length!==1 || !p0 || typeof p0==='string')
            throw bad(line,'Index a fixed list, like [0.25, 0.5, 1][scaled(RATE)].');
          const items=e.a.items || [];
          if (!items.length || items.length>32) throw bad(line,'Use 1 to 32 numbers in a control list.');
          const index=want(ex(p0,env),'List index');
          const values=items.map(item=>literal(item,env));
          if (isC(index)) {
            const val = Number.isInteger(index.c) ? values[index.c] : undefined;
            if (val === undefined)
              throw bad(line,'Choose a list position from 0 to '+(values.length-1)+'.');
            return {c:val};
          }
          const knob=Array.from(scaled).find(([,v])=>v===index)?.[0];
          const c=knob!=null ? controls[knob] : undefined;
          if (!c || !['steps','choice','switch'].includes(c.scale) || c.low!==0)
            throw bad(line,'Index the list with scaled(NAME) on a choice, steps or switch control starting at zero.');
          if (c.high+1!==values.length)
            throw bad(line,c.label+' needs '+(c.high+1)+' values, one for each position from 0 to '+c.high+'.');
          // The panel guarantees an integer index. Only the matching
          // coefficient survives. No table or sample loop is needed.
          /** @type {EffVal} */ let sum={c:0};
          for (const [i,value] of values.entries()) {
            if (!value) continue;
            const d=i ? sub(index,{c:i}) : index;
            const delta=i ? op2('KMIN',d,neg(d)) : neg(d);
            const match=op2('KMAX',add(delta,{c:1}),{c:0});
            const term=mul(match,{c:value});
            sum=isC(sum)?term:add(sum,term);
          }
          return sum;
        }
        case 'neg': if (!e.a) throw bad(line, 'An effect is numbers only'); return neg(want(ex(e.a, env), 'MINUS'));
        case 'not': if (!e.a) throw bad(line, 'An effect is numbers only'); return compare(ex(e.a,env),{c:0},2);
        case 'bin': {
          if (!e.a || !e.b || !e.o) throw bad(line, 'An effect is numbers only');
          const o = e.o, a = ex(e.a, env);
          // Plain SPL can skip the right operand. A delay write there
          // would advance a line only on some samples.
          const conditional = o==='and' || o==='or';
          if (conditional) { ++inIf; guards.push({c:()=>bool(a),no:o==='or'}); }
          const b = ex(e.b, env);
          if (conditional) { --inIf; guards.pop(); }
          if (o === 'and') { const x = bool(a), y = bool(b); return isC(x) && isC(y) ? { c: x.c * y.c, b: true } : Object.assign(op2('KMIN', x, y), { b: true }); }
          if (o === 'or') { const x = bool(a), y = bool(b); return isC(x) && isC(y) ? { c: Math.max(x.c, y.c), b: true } : Object.assign(op2('KMAX', x, y), { b: true }); }
          if (o==='==' || o==='!=') {
            if (!!a.b !== !!b.b) return {c:+(o==='!='),b:true};
            return compare(a,b,o==='=='?2:3);
          }
          want(a, o); want(b, o);
          switch (o) {
            case '<': return compare(a,b,0);
            case '>': return compare(b,a,0);
            case '<=': return compare(a,b,1);
            case '>=': return compare(b,a,1);
            case '+': return add(a, b);
            case '-': return sub(a, b);
            case '*': return mul(a, b);
            case '/': return div(a, b);
            case '%': return mod(a, b);
          }
          throw bad(line, 'What is ' + o + '?');
        }
        case 'fn': {
          const fname = typeof e.f === 'string' ? e.f : '';
          const f = FNS[fname]; if (!f) throw bad(line, 'There is no ' + fname + ' in an effect');
          const eargs = e.args || [];
          if (eargs.length < f[0] || eargs.length > f[1]) throw bad(line, fname + ' takes ' + (f[0] === f[1] ? f[0] : f[0] + ' or more'));
          const a = eargs.map(x => want(ex(x, env), fname.toUpperCase()));
          if (a.every(isC)) { const cfn = CF[fname]; if (cfn) return { c: cfn(...a.map(x => x.c)) }; }
          const a0 = a[0]; if (!a0) throw bad(line, fname + ' takes ' + f[0]);
          switch (fname) {
            case 'min': case 'max': return a.slice(1).reduce((x, y) => op2(fname === 'min' ? 'KMIN' : 'KMAX', x, y), a0);
            case 'clamp': { const a1 = a[1], a2 = a[2]; if (!a1 || !a2) throw bad(line, 'clamp takes 3'); return op2('KMIN', op2('KMAX', a0, a1), a2); } // (as SPL's: max(lo, min(hi, x)))
            case 'floor': return floor(a0);
            case 'round': return floor(add(a0, { c: 0.5 }));
            case 'ceil': return neg(floor(neg(a0)));
            case 'abs': return op2('KMAX', a0, neg(a0));
            // KDIV returns zero at zero, including the origin of sign.
            case 'sign': return div(a0,op2('KMAX',a0,neg(a0)));
            case 'float32': {
              const value=opI('KMOV',a0,0);
              const ops=chOf(value)?pre:sink.body;
              ops[ops.length-1]?.push(1); // KMOV.F
              return value;
            }
            case 'sqrt': return fn(a0, 6, 1);
            case 'sin': return fn(a0, 4, 1 / (2 * Math.PI));
            case 'cos': return fn(a0, 5, 1 / (2 * Math.PI));
            case 'tan': return fn(a0, 7, 1 / Math.PI);
            case 'exp': return fn(a0, 1, Math.LOG2E);
            case 'log': return mul(fn(a0, 0, 1), { c: Math.LN2 });
            case 'log2': return fn(a0, 0, 1);
            case 'pow': { const a1 = a[1]; if (!a1) throw bad(line, 'pow takes 2'); return op2('KPOW', a0, a1); }
          }
          throw bad(line, 'There is no ' + fname + ' in an effect');
        }
        case 'call': {
          const cf = typeof e.f === 'string' ? e.f : '';
          const cargs = e.args || [];
          atSongRate(cf);
          if (bandOps.includes(cf)) throw bad(line,'Use '+cf+' in a band bank declaration, pan loop or mix.');
          if (cf==='tickHz') {
            const a0=cargs[0]; if (cargs.length!==1 || !a0) throw bad(line,'Use tickHz(rate).');
            const rate=op2('KMAX',control(a0,env),{c:0});
            const acc=bank(1,cf);
            const advance=mul(mul(rate,{r:6,ch:true}),{c:interval});
            emit(true,'KADD',acc,acc,reg(advance).r);
            const trigger=floor({r:acc,ch:true});
            emit(true,'KSUB',acc,acc,reg(trigger).r);
            return op2('KMIN',trigger,{c:1});
          }
          if (cf==='beatCycle' || cf==='blockPhase') {
            const a0=cargs[0]; if (cargs.length!==1 || !a0) throw bad(line,'Use '+cf+'(beats).');
            const beats=control(a0,env);
            if (isC(beats) && !(beats.c>=1/16)) throw bad(line,'The shortest clock period is 1/16 of a beat.');
            const clock=bank(4,cf);
            emit(true,'KMOV',clock,reg(beats).r);
            emit(true,'BCLOCK',3,0,clock,0);
            return {r:cf==='beatCycle'?clock+1:emit(true,'KLAST',alloc(),3),ch:true};
          }
          if (cf === 'beatPhase' || cf==='songPhase') {
            const a0=cargs[0]; if (cargs.length!==1 || !a0) throw bad(line,'Use '+cf+'(1) for one cycle per beat.');
            const beats=want(ex(a0,env),cf);
            if (!chOf(beats)) throw bad(line,'Give '+cf+' a number or a control. Audio and state change within a beat.');
            if (isC(beats) && !(beats.c>=1/16 && Number.isFinite(beats.c)))
              throw bad(line,'The shortest clock period is 1/16 of a beat. Try '+cf+'(0.25) for sixteenth notes.');
            const period=reg(beats).r, key=cf+period, prior=clocks.get(key);
            if (prior) return prior;
            const buf=clockBuffer();
            // BCLOCK reads the period and retains three counters. Reserve a
            // contiguous run, skipping the extended knob input addresses.
            const k=bank(4,cf);
            emit(true,'KMOV',k,period);
            emit(true,'BCLOCK',buf,0,k,cf==='songPhase'?2:0);
            const phase={r:emit(false,'KLAST',alloc(),buf),ch:false};
            clocks.set(key,phase);
            return phase;
          }
          if (cf==='nextSeed' || cf==='seedNoise') {
            const a0=cargs[0]; if (cargs.length!==1 || !a0) throw bad(line,'Use '+cf+'(seed).');
            return fn(want(ex(a0,env),cf),cf==='nextSeed'?8:9,1);
          }
          if (cf==='sinTurns' || cf==='cosTurns' || cf==='exp2') {
            const a0=cargs[0]; if (cargs.length!==1 || !a0) throw bad(line,'Use '+cf+(cf==='exp2'?'(exponent).':'(turns).'));
            return fn(want(ex(a0,env),cf),cf==='exp2'?1:cf==='sinTurns'?4:5,1);
          }
          if (cf==='toDb' || cf==='fromDb') {
            const a0=cargs[0]; if (cargs.length!==1 || !a0) throw bad(line,'Use '+(cf==='toDb'?'toDb(amplitude).':'fromDb(decibels).'));
            const x=want(ex(a0,env),cf);
            if (cf==='fromDb') return fn(x,1,0.05*Math.log2(10));
            return mul(fn(op2('KMAX',x,neg(x)),0,1),{c:20/Math.log2(10)});
          }
          if (cf==='stepMask') {
            const [pattern,index]=cargs;
            if (cargs.length!==2 || !pattern || !index || pattern.k!=='lit' || typeof pattern.v!=='string' || !/^[x.]{1,32}$/.test(pattern.v))
              throw bad(line,'Use stepMask("x..x", step) with 1 to 32 marks. Use x for open and . for closed.');
            const bits=parseInt([...pattern.v].reverse().map(mark=>mark==='x'?1:0).join(''),2);
            const step=floor(want(ex(index,env),cf));
            const bit=mod(step,{c:pattern.v.length});
            const shifted=floor(mul({c:bits},fn(bit,1,-1)));
            return mod(shifted,{c:2});
          }
          if (Object.hasOwn(phaseCalls,cf) || ['sampleHold','lag','noise','noiseBlock','slideKnob','glide','delaySamples','feedbackDelay','noiseHz'].includes(cf))
            throw bad(line,'Use let value = '+cf+'(...) on a line of its own, outside a branch.');
          if (cf==='softLimit') {
            const a0=cargs[0]; if (cargs.length!==1 || !a0) throw bad(line,'Use softLimit(signal).');
            const input=reg(want(ex(a0,env),cf));
            emit(input.ch,'BK',4,input.r);
            emit(input.ch,'BCLIP',4,4,0,3);
            const x={r:emit(input.ch,'KLAST',alloc(),4),ch:input.ch};
            const square=mul(x,x);
            return div(mul(add(square,{c:27}),x),add(mul(square,{c:9}),{c:27}));
          }
          if (['saturate','roundAway','fastSinTurns','cubicSat'].includes(cf)) {
            const a0=cargs[0]; if (cargs.length!==1 || !a0) throw bad(line,'Use '+cf+'(signal).');
            const v=reg(want(ex(a0,env),cf));
            // B4 is scratch. A delay or envelope only needs it during
            // its own transfer. Read the result before evaluating more SPL.
            emit(v.ch,'BK',4,v.r);
            /** @type {Record<string, string>} */
            const unaryOp={saturate:'BTANH',roundAway:'BROUND',fastSinTurns:'BSIN',cubicSat:'BSAT'};
            emit(v.ch,unaryOp[cf] ?? 'BTANH',4,4);
            return {r:emit(v.ch,'KLAST',alloc(),4),ch:v.ch};
          }
          if (cf==='prewarp') {
            const a0=cargs[0]; if (cargs.length!==1 || !a0) throw bad(line,'Use prewarp(cutoffHz).');
            const hz=want(ex(a0,env),cf);
            const ratio=div(hz,srNow());
            return fn(op2('KMIN',op2('KMAX',ratio,{c:0}),{c:0.45}),7,1);
          }
          if (cf==='scaled') {
            const arg=cargs[0], argName=arg?.k==='var' && typeof arg.n==='string' ? arg.n : '', entry=argName ? env.get(argName) : null;
            if (cargs.length!==1 || entry?.kind!=='knob') throw bad(line,'Use scaled(NAME) with a knob from this panel.');
            return scaledValue(knobs.indexOf(argName),entry.v);
          }
          if (cf==='peakHold' || cf==='follow') throw bad(line,'Use let level = '+cf+'(signal, '+(cf==='follow'?'attackMs, ':'')+'releaseMs) on a line of its own, outside a branch.');
          if (cf==='mono') throw bad(line,'Put mono() on its own line before the first filter or calculation.');
          if (shapers.includes(cf)) throw bad(line,'Put '+cf+'(gain, bias, rate) on its own line before the first calculation.');
          if (sweeps.includes(cf)) throw bad(line,'Use let wet = '+cf+'(signal, cutoffHz, resonance) on a line of its own, outside a branch.');
          if (gatedFilters.has(cf)) throw bad(line,'Use let wet = '+cf+'(gate, signal, frequency, Q) on a line of its own, outside a branch.');
          if (filters.has(cf)) throw bad(line,'Use let wet = '+cf+'(signal, frequency, Q) on a line of its own, outside a branch. For stereo input put '+cf+'(frequency, Q) on its own line first.');
          if (cf === 'tap' || cf === 'tapSamples' || cf==='cubicTap' || cf==='blockTap') {
            const usage=cf==='tap'?'TAP(LINE, SECONDS)':cf+'(line, samples)';
            const a0=cargs[0], a1=cargs[1];
            if (cargs.length !== 2 || !a0 || !a1) throw bad(line, usage);
            const ln = a0.k === 'var' && typeof a0.n === 'string' ? env.get(a0.n) : null;
            if (!ln || ln.kind !== 'line' || ln.at == null) throw bad(line, usage+': a line of the effect\'s');
            if (delays.has(ln.at)) throw bad(line,'Use a separate line for delaySamples.');
            if (cf==='blockTap') {
              if (written.has(ln.at)) throw bad(line,'Read blockTap before writing its line.');
              blockRead=line;
            } else { sampleRead=line; tapped.add(ln.at); }
            if (blockRead && sampleRead) throw bad(line,'Use blockTap for every delay or keep every tap in the sample loop.');
            const delay = want(ex(a1, env), cf);
            const d = reg(cf==='tap' ? mul(delay, { r: READS.sr ?? 4, ch: true }) : delay), r = alloc();
            emit(false, 'BK', 4, d.r); emit(false, cf==='cubicTap'?'DCUBIC':'DTAP', 5, 4, ln.at); emit(false, 'KLAST', r, 5); return { r, ch: false };
          }
          if (cf === 'drawn') {
            const a0=cargs[0], a1=cargs[1], a2=cargs[2];
            const of = a0?.k === 'var' && typeof a0.n === 'string' ? env.get(a0.n) : null, lane = a1?.k === 'lit' && typeof a1.v === 'number' ? a1.v : NaN;
            const drawSlot = of?.kind === 'drawing' ? of.at : undefined;
            const drawRec = drawSlot != null ? drawings[drawSlot] : undefined;
            if (cargs.length !== 3 || !a2 || drawSlot == null || !drawRec || !Number.isInteger(lane) || lane < 0 || lane >= drawRec[1])
              throw bad(line, 'Use drawn(DRAWING, 0, turns): a drawing of the effect, the number of one of its lines, and how far along it, 0 to 1.');
            if (part) throw bad(line, 'Read a drawing outside the faster block.');
            const turns = reg(want(ex(a2, env), cf)), rows = drawRec[1], row = reg({ c: rows > 1 ? lane / (rows - 1) : 0 }), r = alloc();
            emit(false, 'BK', 4, turns.r); emit(false, 'BK', 5, row.r); emit(false, 'TREAD', 4, 4, 5, drawSlot); emit(false, 'KLAST', r, 4);
            return { r, ch: false };
          }
          if (cf === 'write') throw bad(line, 'It is written write(line, x) on a line of its own');
          return inline(e, env);
        }
      }
      throw bad(line, 'An effect is numbers only');
    }
    /** a DEF or DSP module written in where it is called: its inputs its only names, its value its last line's RETURN
     * @param {SplExpr} e @param {Map<string, Ent>} env @param {EffDef} [targetDef] @returns {EffVal} */
    function inline(e, env, targetDef) {
      const fnName = typeof e.f === 'string' ? e.f : '';
      const curEnv = calls.length ? currentDefEnv[currentDefEnv.length - 1] : undefined;
      const d = targetDef || (fnName && curEnv ? curEnv[fnName] : null) || (fnName ? defs[fnName] : null);
      if (!d) throw bad(line, 'There is no function ' + fnName);
      const ps = d.ps || [], params = d.params || ps.map(pName => ({ name: pName, type: null, default: null }));
      const pos = e.args || [], kw = e.kw || [];
      if (pos.length > ps.length) throw bad(line, String(d.f || fnName) + ' takes ' + ps.length);
      if (calls.length >= MAX_INLINE) throw bad(line, 'Functions call each other ' + MAX_INLINE + ' deep at most in an effect');
      /** @type {Map<string, Ent>} */ const own = new Map();
      const keep = line;
      /** @type {(SplExpr | null)[]} */ const slots = new Array(ps.length).fill(null);
      for (let i = 0; i < pos.length; ++i) slots[i] = pos[i] ?? null;
      for (const [kn, kv] of kw) {
        const idx = ps.indexOf(kn);
        if (idx < 0) throw bad(line, String(d.f || fnName) + ' takes no ' + kn);
        if (slots[idx] !== null) throw bad(line, String(d.f || fnName) + ' was given ' + kn + ' twice');
        slots[idx] = kv;
      }
      ps.forEach((p, i) => {
        const arg = slots[i];
        if (!arg) {
          const pd = params[i]?.default;
          if (!pd) throw bad(line, String(d.f || fnName) + ' takes ' + ps.length);
          own.set(p, { kind: 'let', v: ex(pd, own) });
          return;
        }
        const entry = arg.k === 'var' && typeof arg.n === 'string' ? env.get(arg.n) : null;
        // A line argument names the original hardware slot, even through
        // nested calls. All callers share the same write check.
        own.set(p, entry?.kind === 'line' || entry?.kind === 'drawing' ? entry : { kind: 'let', v: ex(arg, env) });
      });
      const last = d.body[d.body.length - 1];
      if (!last || last.k !== 'return' || !last.e) throw bad(d.lib ? (d.line ?? at) : lineOf(d.line ?? 1), 'A function of an effect ends in return and a value');
      calls.push(keep);
      if (d.env) currentDefEnv.push(d.env);
      const savedLineOf = d.lib ? lineOf : null;
      void savedLineOf;
      try { sts(d.body.slice(0, -1), own); line = d.lib ? (d.line ?? at) : lineOf(last.line); const v = ex(last.e, own); settle(own); return v; } finally { if (d.env) currentDefEnv.pop(); calls.pop(); line = keep; }
    }
    /** @type {Record<string, EffDef>[]} */ const currentDefEnv = [];
    const first=prog[0];
    const mono=first?.k==='expr' && first.e?.k==='call' && first.e.f==='mono';
    let filterCount=0, inputStages=Number(mono);
    // Keep the rate change local to the nonlinear stage. B2 and B3
    // are scratch until SAMPLE, so neither channel damages the next.
    /** @param {SplExpr} e @param {Map<string, Ent>} env */
    function shapeInput(e,env) {
      const cf = typeof e.f === 'string' ? e.f : '', eargs = e.args || [];
      const a0=eargs[0], a1=eargs[1], a2=eargs[2];
      if (eargs.length!==3 || !a0 || !a1 || !a2) throw bad(line,'Use '+cf+'(gain, bias, rate). Try '+cf+'(4, 0, 2).');
      const gain=want(ex(a0,env),cf), bias=want(ex(a1,env),cf);
      const rate=want(ex(a2,env),cf);
      if (!chOf(gain,bias)) throw bad(line,'Use numbers or controls for gain and bias.');
      if (!isC(rate) || ![1,2,4,8].includes(rate.c)) throw bad(line,'Choose a fixed rate of 1, 2, 4 or 8.');
      const up=rate.c>1, mode=Math.log2(rate.c)-1;
      const symmetric=cf==='softClip' && isC(bias) && bias.c===0;
      const g=reg(gain).r, b=symmetric?0:reg(bias).r;
      for (const ch of mono?[0]:[0,1]) {
        const buf=up?2:ch;
        const fold=cf==='waveFold'?bank(2,cf):-1;
        if (fold>=0) emit(true,'KMOV',fold+1,b);
        if (up) emit(true,'BUP',buf,ch,bank(12,cf),mode);
        if (fold>=0) {
          emit(true,'BK',3,g);
          emit(true,'BFOLD',buf,buf,fold,3);
        } else {
          emit(true,'BMULK',buf,buf,g);
          if (!symmetric) emit(true,'BADDK',buf,buf,b);
          emit(true,'BTANH',buf,buf);
          // Remove the offset at zero input, even with asymmetric drive.
          if (!symmetric) {
            emit(true,'BK',3,b);
            emit(true,'BTANH',3,3);
            emit(true,'BSUB',buf,buf,3);
          }
        }
        if (up) emit(true,'BDOWN',ch,buf,bank(13,cf),mode);
      }
    }
    const usesBands=prog.some(s=>s.k==='let' && s.e?.k==='call' && s.e.f==='bands');
    const vectors=window.S88SplBands({emit:(...args)=>emit(true,...args),alloc,bank,init,
      constant:c=>reg({c}).r,fail:msg=>bad(line,msg)});
    /** @param {SplExpr} e @param {Map<string,Ent>} env */
    function control(e,env) {
      const v=want(ex(e,env),'Band control');
      if (!chOf(v)) throw bad(line,'Use a number or a control here. Audio changes inside each block.');
      return v;
    }
    /** @param {SplExpr} e @param {Map<string,Ent>} env */
    function literal(e,env) {
      const v=control(e,env);
      if (!isC(v) || !Number.isFinite(v.c)) throw bad(line,'Use a fixed number here.');
      return v.c;
    }
    /** @param {SplStmt} s @param {Map<string,Ent>} env */
    function panLoop(s,env) {
      const sv=s.v ?? '';
      const v=vectors.lookup(s.e ?? undefined);
      if (v.pan!=null || vectors.mixed || s.as || !sv || env.has(sv) || env.has('pan') || sv==='pan')
        throw bad(line,'Use one loop per bank before mixBands. Try for i in wet, then set pan.');
      const pan=v.pan=bank(v.count,'pan');
      for (let i=0;i<v.count;i++) {
        /** @type {Map<string,Ent>} */ const local=new Map(env);
        /** @type {Map<string,number>} */ const memory=new Map();
        for (const [n,entry] of env) if (['state','let','io'].includes(entry.kind))
          local.set(n,{...entry,kind:'shared'});
        local.set(sv,{kind:'index',v:{c:i}});
        local.set('pan',{kind:'let',v:{c:0}});
        for (const partStmt of s.body || []) {
          line=lineOf(partStmt.line);
          if (partStmt.k==='let' && partStmt.e?.k==='call' && partStmt.e.f==='bandState') {
            const ba0=partStmt.e.args?.[0];
            if (partStmt.e.args?.length!==1 || !ba0 || !partStmt.n || local.has(partStmt.n)) throw bad(line,'Start each band with let x = bandState(number).');
            const r=bank(1,'bandState');
            init[r]=literal(ba0,local);
            memory.set(partStmt.n,r);
            local.set(partStmt.n,{kind:'let',v:{r,ch:true}});
          } else {
            const samples=body.length;
            sts([partStmt],local);
            if (body.length!==samples) throw bad(lineOf(partStmt.line),'Band pans update once per block. Use controls or bandState here.');
          }
        }
        const output=local.get('pan');
        if (!output?.assigned) throw bad(lineOf(s.line),'Set pan between -1 and 1 inside your band loop.');
        // Capture the pan before updating state. Snapshot any direct
        // state-to-state copies so swapping two memories is safe.
        line=output.assigned;
        emit(true,'KMOV',pan+i,reg(control({k:'var',n:'pan'},local)).r);
        /** @type {[number, number, number][]} */ const copies=[];
        for (const [n,r] of memory) {
          const entry=local.get(n);
          if (!entry?.assigned) continue;
          line=entry.assigned;
          const value=reg(control({k:'var',n},local)).r;
          copies.push([r,[...memory.values()].includes(value)?emit(true,'KMOV',alloc(),value):value,line]);
        }
        for (const [r,value,origin] of copies) { line=origin; emit(true,'KMOV',r,value); }
      }
    }
    // Two signals with identical settings can use the two independent
    // histories of one stereo slot. Match virtual registers before allocation.
    /** @type {Map<string,number>} */
    const halfFilters=new Map();
    /** @param {{ f: string, args: SplExpr[] }} e @param {Map<string, Ent>} env @param {boolean} named */
    function configureFilter(e,env,named) {
      const start=Number(named);
      const a0=e.args[start], a1=e.args[start+1];
      if (e.args.length!==start+2 || !a0 || !a1) throw bad(line,'Use '+e.f+'('+(named?'signal, ':'')+'frequency, Q).');
      const hz=want(ex(a0,env),e.f), q=want(ex(a1,env),e.f);
      if (!chOf(hz)) throw bad(line,'Use a number or control for the filter frequency.');
      if (!chOf(q)) throw bad(line,'Use a number or control for filter Q. Audio changes within the block.');
      if (isC(q) && !(q.c>=0.1 && q.c<=128)) throw bad(line,'Use a constant Q between 0.1 and 128.');
      const frequency=reg(hz).r;
      const key=[part?parts.length:0,e.f,frequency,isC(q)?q.c:'K'+q.r].join('/');
      const other=halfFilters.get(key);
      if (named && other!=null) {
        halfFilters.delete(key);
        return {index:other,channel:1};
      }
      if (filterCount>=MC.NBQ) throw bad(line,'DSP-88 has room for '+MC.NBQ+' stereo filters.');
      const index=filterCount++;
      if (named) halfFilters.set(key,index);
      const fop=filters.get(e.f);
      if (isC(q) && q.c<=40 && fop) emitHead(fop,index,frequency,0,q.c);
      else emitHead('QVAR',index,frequency,reg(q).r,[...filters.keys()].indexOf(e.f));
      return {index,channel:0};
    }
    // ---- a state has one rate: a part's, if it sets it (74.1)
    /** @type {Map<string, SplStmt>} */ const homes = new Map();
    /** @param {string} name @param {Ent} n */
    const atHome = (name,n) => {
      const s = n.mine ? null : homes.get(name);
      if (s && part?.s!==s) throw bad(line,name+' runs inside the faster block on line '+lineOf(s.line)+'. Copy it there to a name made before the block, and use that name here.');
    };
    const atSongRate = (/** @type {string} */ f) => {
      if (part && songRate.has(f)) throw bad(calls[0]??line,f+' runs at the song\'s rate. Use it before the faster block, and read its value inside.');
    };
    /** @param {SplStmt[]} list */
    const findHomes = list => {
      for (const s of list) if (s.k==='repeat') {
        if (!fast.has(s.line)) { findHomes(s.body||[]); continue; }
        const sets = (/** @type {SplStmt[]} */ xs) => { for (const x of xs) {
          if (x.k==='set' && x.n && states.some(q=>q[0]===x.n)) {
            const other=homes.get(x.n);
            if (other && other!==s) throw bad(lineOf(x.line),x.n+' already runs inside the block on line '+lineOf(other.line)+'. Give this block a state of its own.');
            homes.set(x.n,s);
          }
          sets(x.body||[]); sets(x.yes||[]); sets(x.no||[]);
        } };
        sets(s.body||[]);
      }
    };
    /** lines at a higher rate @param {SplStmt} s @param {Map<string, Ent>} env @param {number} rate */
    function faster(s,env,rate) {
      const own=new Map(env);
      /** @type {FastPart} */ const p={s,rate,line,body:[],lines:[],head:[],headLines:[],own:new Set(),ins:new Map(),outs:[],moved:[]};
      const used=namesIn(s.body||[]);
      // (which names come in as signals: the reference script filters the same ones)
      p.names=[...env].filter(([n,e])=>used.has(n) && (n==='inputB' || (['let','io','state','delayed'].includes(e.kind) && homes.get(n)!==s)))
        .map(([n,e])=>({n,b:!!e.v.b,still:n!=='inputB' && (isC(e.v) || e.v.ch)}));
      for (const [n,home] of homes) {
        const sr=sreg.get(n);
        if (home===s && sr!==undefined) p.own.add(sr);
      }
      parts.push(p); part=p; sink={body:p.body,lines:p.lines};
      sts(s.body||[],own);
      settle(own);
      /** @type {Map<number,number>} */ const sent=new Map();
      /** @type {[string,Ent][]} */ const back=[];
      for (const n of env.keys()) {
        const e=own.get(n), prev=env.get(n);
        if (!e || !prev || e.v===prev.v) continue;
        if (homes.get(n)===s && !e.mine) {
          const sr=sreg.get(n);
          if (sr!==undefined) p.moved.push({r:sr,value:e.v,assigned:e.assigned});
          continue;
        }
        if (isC(e.v) || e.v.ch) { env.set(n,e); (p.set??=[]).push(n); continue; }
        line=e.assigned??lineOf(s.line);
        const r=reg(e.v).r;
        let buf=sent.get(r);
        if (buf==null) { buf=nextBuffer++; sent.set(r,buf); emit(false,'BK',buf,r); }
        back.push([n,{...e,at:buf}]);
      }
      if (!back.length) throw bad(lineOf(s.line),'Nothing leaves this block. Set left, right or a name made before it.');
      p.back=back.map(([n,e])=>({n,b:!!e.v.b}));
      // The states, at the end of each of its samples
      shiftHistory(p.moved);
      store(p.moved);
      part=null; sink={body,lines:bodyLines};
      /** @type {Map<number,number>} */ const got=new Map();
      for (const [n,e] of back) {
        const buf=e.at ?? 0;
        line=e.assigned??lineOf(s.line);
        let r=got.get(buf);
        if (r==null) { r=emit(false,'KLAST',alloc(),buf); got.set(buf,r); p.outs.push({buf,r,line}); }
        const {at:_,...plain}=e;
        void _;
        /** @type {EffVal} */ const v={r,ch:false};
        env.set(n,{...plain,v:e.v.b?compare({c:0.5},v,0):v});
      }
    }
    /** statements @param {SplStmt[]} list @param {Map<string, Ent>} env */
    function sts(list, env, single=list===prog) {
      for (const s of list) {
        line = lineOf(s.line);
        // A function, a repeat and a part may use what keeps a memory: each place has its own
        const own = (/** @type {string} */ f) => list===prog || (!inIf && owning.has(f));
        switch (s.k) {
          case 'let': {
            const sn = s.n ?? '', se = s.e;
            if (!sn || !se) throw bad(line, 'An effect is numbers only');
            if (env.has(sn)) throw bad(line, sn + ' is already made');
            const sf = se.k === 'call' && typeof se.f === 'string' ? se.f : '';
            const sargs = se.args || [];
            if (sf) atSongRate(sf);
            if (sf==='state_') {
              const a0=sargs[0]; if (!a0) throw bad(line,'Say where it starts.');
              const start=literal(a0,env), r=free.pop();
              if (r==null) throw bad(calls[0]??line,'DSP-88 registers full. Use fewer copies, or fewer states in each.');
              init[r]=start; part?.own.add(r); olds.add(r);
              env.set(sn,{kind:'state',v:{r,ch:false},mine:env,home:r});
            } else if (sf==='line_') {
              const a0=sargs[0]; if (!a0) throw bad(line,'A delay line needs a length in seconds, above zero.');
              const secs=literal(a0,env), where=calls[0]??line;
              if (!(secs>0)) throw bad(line,'A delay line needs a length in seconds, above zero.');
              if (inIf) throw bad(where,'Use this delay line outside a branch.');
              if (lineSecs.length+(look?2:0)>=MAX_LINES) throw bad(where,'An effect has eight delay lines at most. Use fewer copies.');
              if (lineSecs.reduce((a,b)=>a+b,secs)+(look?2*look.hi*0.001:0)>MC.LINE_SECS+1e-9) throw bad(where,'Lines of '+MC.LINE_SECS+' seconds in all at most');
              env.set(sn,{kind:'line',v:{c:0},at:lineSecs.length+(look?2:0)});
              lineSecs.push(secs); lineNames.push(sn);
            } else if (list===prog && sf && vectors.vectorOps.includes(sf)) {
              if (mono || body.length!==2 || env.get('left')?.assigned || env.get('right')?.assigned)
                throw bad(line,'Build the band bank before editing individual samples.');
              vectors.define(sn,{k:'call',f:sf,args:sargs},arg=>reg(control(arg,env)).r,arg=>literal(arg,env));
              env.set(sn,{kind:'bands',v:{c:0}});
            } else if (sf && own(sf) && (sf==='delaySamples' || sf==='feedbackDelay')) {
              const loop=sf==='feedbackDelay', a0=sargs[0], a1=sargs[1], a2=sargs[2];
              const ln=a0?.k==='var' && typeof a0.n==='string' ? env.get(a0.n) : null;
              if (sargs.length!==(loop?5:3) || !a1 || !a2 || ln?.kind!=='line' || ln.at==null)
                throw bad(line,'Use '+sf+(loop?'(line, signal, samples, feedback, damping).':'(line, signal, samples).'));
              const slot=ln.at;
              if (slot>=4) throw bad(line,'Put '+sf+' on one of the first four lines, including lookahead.');
              const input=reg(want(ex(a1,env),sf));
              const delay=reg(want(ex(a2,env),sf));
              const k=bank(3,sf);
              if (loop) {
                // DLOOP preserves its filter memory in k across knob changes.
                for (const i of [3,4]) {
                  const ai=sargs[i]; if (!ai) continue;
                  const lo=i===3?-1:0, value=control(ai,env);
                  if (isC(value) && (value.c<lo || value.c>1))
                    throw bad(line,'Use '+(i===3?'feedback from -1':'damping from 0')+' to 1.');
                  emit(true,'KMOV',k+i-2,reg(op2('KMIN',op2('KMAX',value,{c:lo}),{c:1})).r);
                }
              }
              if (written.has(slot) || tapped.has(slot)) throw bad(line,'Use a separate line for delaySamples.');
              written.set(slot,line);
              delays.add(slot);
              // DLOOP taps before writing each incoming sample, including
              // short delays where a tap reads from inside this same block.
              emit(false,'BK',4,input.r);
              emit(false,'BK',5,delay.r);
              emit(false,'DLOOP',4,4,k,256+5*16+slot);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),4),ch:false}});
            } else if (list===prog && sf==='slideKnob') {
              const arg=sargs[0];
              if (sargs.length!==1 || !arg || arg.k!=='var' || typeof arg.n!=='string' || env.get(arg.n)?.kind!=='knob')
                throw bad(line,'Use slideKnob with one knob name.');
              const goal=reg(ex(arg,env)).r, state=bank(1,'slideKnob'), buf=clockBuffer();
              init[state]=-1;
              emit(true,'KIFNEG',state,goal);
              emit(true,'BSLIDE',buf,state,goal);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),buf),ch:false}});
            } else if (list===prog && sf==='glide') {
              const a0=sargs[0], a1=sargs[1];
              if (sargs.length!==2 || !a0 || !a1) throw bad(line,'Use glide(target, amount).');
              const target=control(a0,env), amount=literal(a1,env);
              if (!(amount>0 && amount<=1)) throw bad(line,'Use a glide amount above zero and at most one.');
              // Nonnegative targets leave -1 available for first use.
              const state=bank(1,'glide'), buf=clockBuffer();
              init[state]=-1;
              const goal=reg(op2('KMAX',target,{c:0})).r;
              emit(true,'KIFNEG',state,goal);
              emit(true,'BGLIDE',buf,state,goal,amount);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),buf),ch:false}});
            } else if (list===prog && sf==='syncPhase') {
              // Re-align the chip ramp at each block. With zero beats keep
              // the last phase and continue at the free rate instead.
              const a0=sargs[0], a1=sargs[1];
              if (sargs.length!==2 || !a0 || !a1) throw bad(line,'Use syncPhase(beats, freeHz).');
              const beats=control(a0,env);
              if (isC(beats) && beats.c<1/16 && beats.c!==0)
                throw bad(line,'Use at least 1/16 beat, or zero with a free rate.');
              const length=mul(op2('KMAX',beats,{c:1/16}),{c:4});
              const isr={r:6,ch:true};
              let advance=div(mul(mul({r:READS.bpm ?? 5,ch:true},isr),{c:1/15}),length);
              const acc=bank(1,'syncPhase'), current={r:acc,ch:true};
              const sync=compare({c:0},beats,0);
              const freeVal=op2('KMIN',mul(op2('KMAX',control(a1,env),{c:0}),isr),{c:1});
              advance=add(freeVal,mul(sub(advance,freeVal),sync));
              const base=sub(div({r:READS.pos ?? 7,ch:true},length),advance);
              const phase=sub(base,floor(base));
              const start=add(current,mul(sub(phase,current),sync));
              emit(true,'KMOV',acc,reg(start).r);
              const buf=clockBuffer();
              emit(true,'BPHASE',buf,acc,reg(advance).r);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),buf),ch:false}});
            } else if (sf && own(sf) && Object.hasOwn(phaseCalls,sf)) {
              const a0=sargs[0], a1=sargs[1];
              if (sf==='phaseFrom') {
                if (sargs.length!==2 || !a0 || !a1) throw bad(line,'Use phaseFrom(rateHz, initialTurns).');
              } else if (sargs.length!==1 || !a0) throw bad(line,'Use '+sf+(sf==='phaseStep'?'(turnsPerSample).':'(rateHz).'));
              const rate=control(a0,env), acc=bank(1,sf);
              if (sf==='phaseFrom' && a1) {
                const start=control(a1,env);
                init[acc]=-1;
                emit(true,'KIFNEG',acc,reg(sub(start,floor(start))).r);
              }
              const step=sf==='phaseStep'?rate:sf==='phaseFrom'?div(rate,srNow()):mul(rate,isrNow());
              const inc=op2('KMAX',step,{c:0});
              if (sf==='blockPhaseHz') {
                emit(true,'KADD',acc,acc,reg(mul(inc,{c:interval})).r);
                emit(true,'KSUB',acc,acc,reg(floor({r:acc,ch:true})).r);
                env.set(sn,{kind:'let',v:{r:acc,ch:true}});
              } else {
                const buf=clockBuffer();
                const stepR=reg(op2('KMIN',inc,{c:1})).r;
                emitHead('BPHASE',buf,acc,stepR);
                env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),buf),ch:false}});
              }
            } else if (sf && own(sf) && (sf==='noise' || sf==='noiseBlock' || sf==='noiseHz')) {
              const held=sf==='noiseHz', a0=sargs[0], a1=sargs[1];
              if (sargs.length!==(held?2:1) || !a0 || (held && !a1)) throw bad(line,'Use '+sf+(held?'(seed, rateHz).':'(seed).'));
              const seed=literal(a0,env);
              if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw bad(line,'Use a whole seed from 0 to 4294967295.');
              // A shared stream delivers successive blocks in source order.
              // Ordinary noise calls have separate state even for equal seeds.
              const shared=sf==='noiseBlock';
              const state=(shared?noiseBlocks.get(seed):undefined)??bank(held?6:1,sf);
              const buf=shared||held?clockBuffer():4;
              if (shared) noiseBlocks.set(seed,state);
              init[state]=seed;
              if (held && a1) {
                const hz=literal(a1,env);
                if (hz<=0) throw bad(line,'Use a positive noise rate in Hz.');
                // BDRIFT advances the seed only when its countdown expires.
                init[state+5]=1;
                emit(true,'KMOV',state+4,reg(div({r:4,ch:true},{c:hz})).r);
                emit(true,'BDRIFT',buf,0,state);
              } else emit(shared,'BNOISE',buf,state);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),buf),ch:false}});
            } else if (sf && own(sf) && sf==='lag') {
              const a0=sargs[0], a1=sargs[1];
              if (sargs.length!==2 || !a0 || !a1) throw bad(line,'Use lag(signal, amount).');
              const x=reg(want(ex(a0,env),'lag')), amount=literal(a1,env);
              if (amount<0 || amount>1) throw bad(line,'Use a lag amount from 0 to 1.');
              emit(false,'BK',4,x.r);
              emit(false,'BLAG',4,4,bank(1,'lag'),amount);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),4),ch:false}});
            } else if (sf && own(sf) && sf==='sampleHold') {
              const a0=sargs[0], a1=sargs[1];
              if (sargs.length!==2 || !a0 || !a1) throw bad(line,'Use sampleHold(signal, trigger).');
              const x=reg(want(ex(a0,env),'sampleHold')).r;
              // SPL comparisons already produce the chip's 0/1 trigger.
              const trigger=reg(ex(a1,env)).r;
              emit(false,'BK',4,x);
              emit(false,'BK',5,trigger);
              emit(false,'BSH',4,4,bank(2,'sampleHold'),5);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),4),ch:false}});
            } else if (sf && own(sf) && sweeps.includes(sf)) {
              if (sargs.length!==3) throw bad(line,'Use '+sf+'(signal, cutoffHz, resonance).');
              // Evaluate nested operations first. B7's side-chain flag was
              // captured in a scalar before SAMPLE, leaving it free here.
              const values=sargs.map(arg=>reg(want(ex(arg,env),sf)).r);
              [4,5,7].forEach((buf,i)=>emit(false,'BK',buf,values[i] ?? 0));
              emit(false,'BSVF',4,4,bank(3,sf),2048+256*sweeps.indexOf(sf)+16*7+5);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),4),ch:false}});
            } else if ((single || (sf && own(sf))) && sf && (filters.has(sf) || gatedFilters.has(sf))) {
              const kind=gatedFilters.get(sf);
              if (kind && sargs.length!==4) throw bad(line,'Use '+sf+'(gate, signal, frequency, Q).');
              const filter={f:kind || sf,args:kind?sargs.slice(1):sargs};
              const {index,channel}=configureFilter(filter,env,true);
              const fa0=filter.args[0]; if (!fa0) throw bad(line,'Use '+sf+'(signal, frequency, Q).');
              const x=reg(want(ex(fa0,env),sf));
              const ga0=sargs[0];
              const gate=kind && ga0?reg(bool(ex(ga0,env))):null;
              emit(false,'BK',4,x.r);
              if (gate) {
                emit(false,'BK',5,gate.r);
                emit(false,'BQGATE',4,4,index,5+16*channel);
              } else emit(false,'BQ',4,4,index,channel);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),4),ch:false}});
            } else if (sf && own(sf) && (sf==='peakHold'||sf==='follow')) {
              const peak=sf==='peakHold', a0=sargs[0];
              if (sargs.length!==(peak?2:3) || !a0) throw bad(line,peak?'Use peakHold(signal, releaseMs).':'Use follow(signal, attackMs, releaseMs).');
              const x=reg(want(ex(a0,env),sf)), k=bank(3,sf);
              for (let i=1;i<sargs.length;i++) {
                const ai=sargs[i]; if (!ai) continue;
                const ms=want(ex(ai,env),sf);
                if (!chOf(ms) || (isC(ms) && !(ms.c>0))) throw bad(line,'Envelope times use positive milliseconds or a control.');
                const t=isC(ms)?ms:op2('KMAX',ms,{c:0.000001});
                const samples=mul(mul(t,{c:0.001}),srNow());
                const decay=fn(div({c:-1},samples),1,Math.LOG2E);
                emit(true,'KMOV',k+(peak?2:i),reg(peak?decay:sub({c:1},decay)).r);
              }
              emit(false,'BK',4,x.r);
              emit(false,'BENV',4,4,k,+peak);
              env.set(sn,{kind:'let',v:{r:emit(false,'KLAST',alloc(),4),ch:false}});
            } else env.set(sn, { kind: 'let', v: ex(se, env) });
            break;
          }
          case 'set': {
            const sn = s.n ?? '', se = s.e;
            const n = env.get(sn); if (!n || !se) throw bad(line, 'There is no name ' + sn);
            if (!['let', 'state', 'io'].includes(n.kind)) throw bad(line, sn + ' is ' + (n.kind === 'knob' ? 'a knob' : n.kind === 'line' ? 'a line' : n.kind === 'drawing' ? 'a drawing' : 'read only') + ': not set');
            if (n.kind==='state') atHome(sn,n);
            env.set(sn, Object.assign({}, n, { assigned:line, v: ex(se, env) })); break;
          }
          case 'if': {
            if (!s.e) throw bad(line, 'An effect is numbers only');
            const c = bool(ex(s.e, env));
            if (isC(c)) {
              const own = new Map(env); ++inIf; sts(c.c ? (s.yes || []) : (s.no || []), own); --inIf;
              for (const k of env.keys()) { const v = own.get(k); if (v) env.set(k, v); }
              break;
            }
            const yes = new Map(env), no = new Map(env); ++inIf;
            guards.push({c:()=>c}); sts(s.yes || [], yes); guards.pop();
            guards.push({c:()=>c,no:true}); sts(s.no || [], no); guards.pop(); --inIf;
            line = lineOf(s.line);
            for (const [k, e0] of env) {
              const a = yes.get(k), b = no.get(k);
              if (a && b && a.v !== b.v) env.set(k,{...e0,assigned:line,v:pick(c,a.v,b.v)});
            }
            break;
          }
          case 'for': {
            if (list!==prog) throw bad(line,'Put a band loop at the top level.');
            panLoop(s,env);
            break;
          }
          case 'repeat': {
            const fastRate = fast.get(s.line);
            if (fastRate !== undefined) {
              if (part) throw bad(line,'This block already runs faster. Set the higher rate on the outer one.');
              if (inIf || !(list===prog || single)) throw bad(line,'Put oversample at the top level of the effect or of a stereo loop.');
              faster(s,env,fastRate);
              break;
            }
            if (!s.e) throw bad(line, 'Repeat in an effect: a number, 0 to ' + MAX_UNROLL + ' (it is written out)');
            const low = s.from ? ex(s.from, env) : { c: 0 }, from = isC(low) ? low.c : NaN, top = ex(s.e, env), n = isC(top) && !top.b ? { c: top.c - from } : top;
            if (!isC(n) || n.b || !(n.c >= 0) || n.c > MAX_UNROLL) throw bad(line, 'Repeat in an effect: a number, 0 to ' + MAX_UNROLL + ' (it is written out)');
            for (let i = 0; i < Math.floor(n.c); ++i) {
              const own = new Map(env); if (s.as) own.set(s.as, { kind: 'const', v: { c: from + i } });
              sts(s.body || [], own, single && n.c===1); settle(own);
              for (const k of env.keys()) { const v = own.get(k); if (v) env.set(k, v); }
            }
            break;
          }
          case 'expr': {
            const e = s.e; if (!e) break;
            const ef = e.k === 'call' && typeof e.f === 'string' ? e.f : '';
            const eargs = e.args || [];
            if (ef==='mixBands') {
              if (list!==prog || body.length!==2 || env.get('left')?.assigned || env.get('right')?.assigned)
                throw bad(line,'Use mixBands before the first sample calculation.');
              if (eargs.length===5 && filterCount>=MC.NBQ) throw bad(line,'No filter left for the high-pass.');
              vectors.mix({k:'call',f:ef,args:eargs},arg=>reg(control(arg,env)).r,filterCount++);
              break;
            }
            if (ef==='mono') {
              if (list!==prog || s!==prog[0] || eargs.length) throw bad(line,'Use mono() once before the first filter or calculation.');
              emit(true,'BADD',0,0,1);
              emit(true,'BMULI',0,0,0,0.5);
              break;
            }
            if (ef && shapers.includes(ef)) {
              if (list!==prog || prog[inputStages]!==s) throw bad(line,'Put '+ef+' before the first calculation.');
              shapeInput(e,env);
              ++inputStages;
              break;
            }
            const filter = ef ? filters.get(ef) : undefined;
            if (filter) {
              // Filtering B0/B1 after a read would also change earlier aliases.
              if (list!==prog || prog[inputStages]!==s) throw bad(line,'Put input filters before the first calculation.');
              const {index}=configureFilter({f:ef,args:eargs},env,false);
              ++inputStages;
              for (const channel of mono?[0]:[0,1]) emit(true,'BQ',channel,channel,index,channel);
              break;
            }
            if (ef === 'write') {
              const a0=eargs[0], a1=eargs[1];
              if (eargs.length !== 2 || !a0 || !a1) throw bad(line, 'It is written write(line, x)');
              const ln = a0.k === 'var' && typeof a0.n === 'string' ? env.get(a0.n) : null;
              if (!ln || ln.kind !== 'line' || ln.at == null) throw bad(line, 'It is written write(line, x): a line of the effect\'s');
              const slot=ln.at, origin=calls[0] ?? line;
              if (inIf) throw bad(origin, 'Write a line outside an if or a short-circuit condition, once a sample');
              const prior=written.get(slot);
              if (prior!=null) throw bad(origin, (lineNames[slot-(look?2:0)] ?? 'line')+' is already written on line '+prior+'. Write each line ONCE A SAMPLE.');
              written.set(slot, origin);
              const x = reg(want(ex(a1, env), 'WRITE')); emit(false, 'BK', 4, x.r); emit(false, 'DWRITE', slot, 4); break;
            }
            ex(e, env); break;
          }
          case 'return': throw bad(line, 'return ends a function, on its last line');
          default: {
            /** @type {Record<string, string>} */
            const labels = { cmd: 'a command', put: 'setting a part' };
            throw bad(line, 'Not in an effect: ' + (labels[s.k] || String(s.k)));
          }
        }
      }
    }
    const olds = new Set();
    // Shift history from oldest to newest, before replacing the head.
    // A cycle (e.g. a swap) needs one temporary to break it.
    /** @param {{r:number,value:EffVal,assigned:number|undefined}[]} moved */
    function shiftHistory(moved) {
      const copies=moved.filter(({value:v})=>!isC(v) && olds.has(v.r));
      while (copies.length) {
        const needed=new Set(copies.map(({value:v})=>isC(v)?-1:v.r));
        const i=copies.findIndex(({r})=>!needed.has(r));
        if (i<0) {
          const c=copies[0]; if (!c) break;
          line=c.assigned??at;
          c.value={r:emit(false,'KMOV',alloc(),reg(c.value).r),ch:false};
          continue;
        }
        const [c]=copies.splice(i,1); if (!c) break;
        line=c.assigned??at;
        emit(false,'KMOV',c.r,reg(c.value).r);
        moved.splice(moved.indexOf(c),1);
      }
    }
    // Give a temporary its final state register when the old value is
    // dead by the first write. Only sample-local temporaries qualify.
    // A destination can also be a source in the same instruction.
    /** @param {{r:number,value:EffVal,assigned:number|undefined}[]} moved */
    function store(moved) {
      const body=sink.body;
      /** @type {Map<number, number>} */ const firstWrite=new Map();
      /** @type {Map<number, number>} */ const lastRead=new Map();
      /** @type {Map<number, number>} */ const into=new Map();
      body.forEach((ins,i)=>{
        const op=opInfo(ins);
        if (op?.[1]==='W' && !firstWrite.has(argN(ins,1))) firstWrite.set(argN(ins,1),i);
        for (let j=2;j<=3;j++) if (op?.[j]==='K') lastRead.set(argN(ins,j),i);
      });
      for (const {r,value,assigned} of moved) {
        line = assigned ?? at;
        if (isC(value)) emit(false, 'KSET', r, 0, 0, value.c);
        else if (!value.ch && !into.has(value.r) && (firstWrite.get(value.r)??-1)>=(lastRead.get(r)??0))
          into.set(value.r,r);
        else emit(false, 'KMOV', r, value.r);
      }
      for (const ins of body) {
        const op=opInfo(ins);
        for (let j=1;j<=3;j++) if (op?.[j]==='K' || op?.[j]==='W')
          ins[j]=into.get(argN(ins,j))??argN(ins,j);
      }
    }
    // the names a body starts with: the knobs (P1..P4 K0..K3, P5..P16 K128..K139, 0 to 1), the chunk's, the lines, the
    // states (each its register, kept), left and right (the sample, from B0 and B1)
    /** @type {Map<string, Ent>} */ const env = new Map();
    knobs.forEach((k, i) => env.set(k, { kind: 'knob', v: { r: i < 4 ? i : MC.KP5 + i - 4, ch: true } }));
    for (const k of TRACK) env.set(k, { kind: 'track', v: { c: 0 } });
    for (const k of SIDE) env.set(k, { kind: 'side', v: { c: 0 } });
    for (const k of Object.keys(READS)) env.set(k, { kind: 'read', v: { r: READS[k] ?? 4, ch: true } });
    lns.forEach(([n], i) => env.set(n, { kind: 'line', v: { c: 0 }, at: i+(look?2:0) }));
    drawings.forEach(([n], i) => env.set(n, { kind: 'drawing', v: { c: 0 }, at: i }));
    /** @type {Map<string, number>} */ const sreg = new Map();
    for (const [n, v] of states) {
      const r = free.pop();
      if (r === undefined) throw bad(at, 'DSP-88 registers full. Declare fewer states.');
      init[r] = v; sreg.set(n, r); olds.add(r); env.set(n, { kind: 'state', v: { r, ch: false } });
    }
    const inL = alloc(), inR = alloc();
    emit(false, 'KLAST', inL, 0);
    // Both names read the same sample. Keep B1 out of the output mix
    // optimization since it still contains the original right channel.
    if (!mono) emit(false, 'KLAST', inR, 1);
    env.set('left', { kind: 'io', v: { r: inL, ch: false } }); env.set('right', { kind: 'io', v: { r: mono?inL:inR, ch: false } });
    const bufferLimit=MC.NBUF-(look?2:0);
    let lookPeriod, readsDelay=false;
    if (look) {
      // The mixer and both taps use the same scaled, rounded control.
      // DLOOP handles delays shorter than a chunk, including preview rates.
      line=look.line;
      const knobName=knobs[look.k] ?? '', knob=env.get(knobName);
      if (!knob) throw bad(look.line,'Declare knob '+knobName+' first.');
      const ms=scaledValue(look.k,knob.v);
      const samples=reg(floor(add(mul(mul(ms,{c:0.001}),{r:READS.sr ?? 4,ch:true}),{c:0.5})));
      lookPeriod=samples.r;
      for (const channel of [0,1]) {
        const r=emit(false,'KLAST',alloc(),bufferLimit+channel);
        const lookName=LOOK[channel];
        if (lookName) env.set(lookName,{kind:'delayed',v:{r,ch:false}});
      }
    }
    /** @type {Map<number,number>} */ const written = new Map();
    findHomes(prog);
    sts(prog, env);
    vectors.finish(pre,preLines,bad);
    if (look && lookPeriod!=null) {
      if (!readsDelay) throw bad(look.line,'Use delayedLeft or delayedRight in the output, or remove lookahead.');
      // Keep the delayed inputs read-only in SAMPLE. A buffer written
      // anywhere in the loop holds history rather than the next input.
      line=look.line;
      emit(true,'BK',4,lookPeriod);
      for (const channel of [0,1]) emit(true,'DLOOP',bufferLimit+channel,mono?0:channel,bank(3,'lookahead'),256+4*16+channel);
    }
    line = at;
    // Output expressions can still name an old state. Capture them
    // before committing any assignments for the following sample.
    for (const [i, n] of IO.entries()) {
      const ent = env.get(n); if (!ent) continue;
      const {v,assigned} = ent;
      line = assigned ?? at;
      if (v.b) throw bad(line, n + ' is a number, not a comparison');
      emit(false, 'BK', 2 + i, reg(v).r);
    }
    const moved = states.flatMap(([n]) => {
      const r = sreg.get(n), ent = env.get(n);
      if (r === undefined || !ent) return [];
      const {v,assigned} = ent;
      return !isC(v) && v.r===r ? [] : [{r,value:v,assigned}];
    }).concat(owned);
    /** @type {{ gainK?: number, hitK?: number } | null} */
    let liveMeta = null;
    if (liveDecl) {
      liveMeta = {};
      const bindLive = (/** @type {{ name: string, line: number }} */ decl) => {
        const ent = env.get(decl.name);
        if (!ent) throw bad(decl.line, 'There is no variable ' + decl.name + ' for live tap');
        const existing = sreg.get(decl.name);
        if (existing !== undefined) return existing;
        const r = free.pop();
        if (r == null) throw bad(decl.line, 'Out of registers for live tap ' + decl.name);
        init[r] = 0;
        olds.add(r);
        moved.push({ r, value: ent.v, assigned: ent.assigned });
        return r;
      };
      if (liveDecl.gain) liveMeta.gainK = bindLive(liveDecl.gain);
      if (liveDecl.hits) liveMeta.hitK = bindLive(liveDecl.hits);
    }
    /** @type {EffSsaStats | null} */ let ssaStats = null;
    if (parts.length) return finishParts();
    shiftHistory(moved);
    const kept=new Set(moved.flatMap(({value})=>isC(value)?[]:[value.r]));
    const {post,postLines}=blockOutputs(pre,body,bodyLines,[inL,inR],kept);
    // Use spare block buffers for periods that stay fixed throughout a
    // chunk. A modulated tap or a full buffer bank keeps its local BK.
    let buffer = nextClock;
    const fixed = new Set(pre.filter(c=>opInfo(c)?.[1]==='W').map(c=>argN(c,1)));
    for (let i=body.length-2;!blockRead && i>=0;i--) {
      const bi=body[i], next=body[i+1]; if (!bi || !next) continue;
      const op=opOf(bi), d=argN(bi,1), r=argN(bi,2);
      if (op!=='BK' || d!==4) continue;
      if ((next[0]==='DTAP' || next[0]==='DCUBIC') && buffer<bufferLimit && (MC.isInput(r)||fixed.has(r))) {
        next[2]=buffer;
        pre.push(['BK',buffer++,r,0]); preLines.push(bodyLines[i] ?? 0);
      } else if (next[0]==='DWRITE') {
        // The delay and output often share a sample. Export it once,
        // at the write, before any state register can change.
        const out=body.findIndex(c=>c[0]==='BK' && (c[1]===2 || c[1]===3) && c[2]===r);
        const outIns=out>=0 ? body[out] : undefined;
        if (!outIns || out<=i || body.slice(i+1,out).some(c=>opInfo(c)?.[1]==='W' && c[1]===r)) continue;
        bi[1]=next[2]=argN(outIns,1);
        bodyLines[i]=bodyLines[out] ?? 0;
        body.splice(out,1); bodyLines.splice(out,1);
        continue;
      } else continue;
      body.splice(i,1); bodyLines.splice(i,1);
    }
    store(moved);
    ssaStats = ssaOptimize(pre, preLines, body, bodyLines, post, olds, moved);
    // A stereo input chain followed by independent gain controls needs
    // no sample loop. The block arithmetic already has the original input.
    const direct=(inputStages>0 || vectors.mixed) && !mono && !states.length && !owned.length && !liveMeta && body.length===4 &&
      body[0]?.[0]==='KLAST' && body[1]?.[0]==='KLAST' &&
      [inL,inR].every((r,ch)=>{ const bc=body[2+ch]; return bc?.[0]==='BK' && bc[1]===2+ch && bc[2]===r; });
    if (direct) {
      // Only the first read of each wet buffer is the input. Later
      // reads need its intermediate result, possibly mixed with dry.
      const written=new Set();
      for (const ins of post) {
        const op=opInfo(ins);
        for (let j=2;j<=3;j++) if (op?.[j]==='B' && (ins[j]===2 || ins[j]===3) && !written.has(ins[j]))
          ins[j]=argN(ins,j)-2;
        written.add(ins[1]);
      }
    }
    /** @type {(string|number)[][]} */ const emptyCode=[];
    /** @type {number[]} */ const emptySrc=[];
    const blocks=direct ? {code:emptyCode,source:emptySrc} : !states.length && !owned.length && !liveMeta && (!lineSecs.length || blockRead || (delays.size && !sampleRead)) ? feedForwardBlocks(pre,body,bodyLines) : undefined;
    if (blockRead && !blocks) throw bad(blockRead,'This effect needs a sample loop. Use tapSamples instead of blockTap.');
    if (blocks && post.length===2 && [0,1].every(ch=>{
      const move=blocks.code[blocks.code.length-2+ch], pch=post[ch];
      // Both outputs are already in scratch buffers, and neither needs
      // the original L/R. A swap still requires the staging buffers.
      return move?.[0]==='BMOV' && move[1]===2+ch && argN(move,2)>=4 &&
        pch?.[0]==='BMOV' && pch[2]===2+ch;
    })) {
      for (const ch of [0,1]) { const mv=blocks.code[blocks.code.length-2+ch]; if (mv) mv[1]=ch; }
      post.length=postLines.length=0;
    }
    const code=blocks ? pre.concat(blocks.code,post) : pre.concat([['SAMPLE',0,0,0]],body,[['END',0,0,0]],post);
    const sourceLines=blocks ? preLines.concat(blocks.source,postLines) : preLines.concat(0,bodyLines,0,postLines);
    if (direct) for (let i=code.length-1;i>=pre.length;i--) {
      const c=code[i];
      if (c && c[0]==='BMOV' && c[1]===c[2]) { code.splice(i,1); sourceLines.splice(i,1); }
    }
    return program(code,sourceLines,assignRegisters(code,sourceLines,blocks?code.length:pre.length,free,at));
    /** the scheduled code as a program, its small leftovers cleared
     * @param {(string|number)[][]} code @param {number[]} sourceLines @param {{used:number,capacity:number}} registers @param {number} [samples] its delay */
    function program(code,sourceLines,registers,samples=0) {
    // The allocator only reuses a temporary after its last read. When
    // float32 rounds an arithmetic result in place, let that instruction
    // do the rounding. Keep separate source lines independently traceable.
    for (let i=code.length-1;i>0;i--) {
      const move=code[i], op=code[i-1], nextIns=code[i+1];
      if (!move || !op) continue;
      // A selection often inherits its fallback's register. KSEL reads
      // the old destination, so copying that value to itself is redundant.
      if (move[0]==='KMOV' && move[1]===move[2] && !move[5] &&
          nextIns?.[0]==='KSEL' && nextIns[1]===move[1]) {
        code.splice(i,1);
        sourceLines.splice(i,1);
        continue;
      }
      if (!move[5] || move[1]!==move[2] || op[1]!==move[1] || sourceLines[i]!==sourceLines[i-1]) continue;
      if (!(move[0]==='KMOV' && /^K(ADD|MUL|SUB|DIV)I?$/.test(opOf(op))) &&
          !(move[0]==='BMOV' && /^B(ADD|MUL|SUB|DIV)[IK]?$/.test(opOf(op)))) continue;
      op[4]??=0;
      op[5]=1;
      code.splice(i,1);
      sourceLines.splice(i,1);
    }
    const names = knobs.map(k => k.toUpperCase().slice(0, 10)); while (names.length < 4) names.push('P' + (names.length + 1));
    const dflt = defaults.slice(); while (dflt.length < names.length) dflt.push(50);
    /** @type {MicroProg} */
    const p = { mc: 4, name, knobs: names, defaults: dflt, lines: lineSecs, init: Array.from(init,x => x || 0), code, tool: 'MUSIC EFFECT' };
    if (look) {
      p.late={k:look.k,lo:look.lo,hi:look.hi};
      p.lines?.unshift(look.hi*0.001,look.hi*0.001);
    }
    if (samples) p.late=Object.assign({},p.late,{samples});
    // (a drawing starts empty: a program must have a table to read)
    if (drawings.length) p.tables = drawings.map(([, rows]) => ({ frames: rows, data: Array(rows * 2).fill(0) }));
    if (automation) p.automation = automation;
    if (about) p.about = about;
    if (liveMeta) p.live = liveMeta;
    const v = MC.verify(p);
    if (!v.ok) throw bad(at, 'It does not fit the DSP-88: ' + v.error);
    p.cost = v.cost;
    return {prog:p, parts, sourceLines, registers, knobUses:reads.map(lines=>[...lines].sort((a,b)=>a-b)), ssaStats};
    }
    // ---- an effect with faster parts (74.1): the lines outside them in regions, one before each part and one after the
    // last. Every step goes in the first region its inputs reach, so nothing need stand where the script has it. A value
    // read in a later region than its own crosses in a block register.
    function finishParts() {
      const count=parts.length;
      /** @typedef {{ins:(string|number)[][],lines:number[],reads:Set<number>,writes:Set<number>,slot:number,pure:boolean,level:number,late:number}} Step */
      /** @type {Step[]} */ const steps=[];
      /** @type {Map<number,Step>} */ const makers=new Map();
      /** @type {Map<number,{buf:number,from:number,line:number}>} */ const buffers=new Map(); // (a value a block register holds)
      /** @type {Map<number,{r:number,value:EffVal,assigned:number|undefined,level:number}>} */ const stores=new Map(moved.map(m=>[m.r,{...m,level:0}]));
      /** @type {{d:number,slot:number,buf:number,line:number}[]} */ const taps=[];
      /** @type {{x:number,slot:number,line:number}[]} */ const writes=[];
      /** @type {{channel:number,x:number,line:number}[]} */ const outputs=[];
      parts.forEach((p,i)=>p.outs.forEach(o=>buffers.set(o.r,{buf:o.buf,from:i+1,line:o.line})));
      const scratch=(/** @type {string|number|undefined} */ b)=>b===4 || b===5 || b===7;
      const slotOf=(/** @type {(string|number)[]} */ c)=>c[0]==='DTAP' || c[0]==='DCUBIC' ? argN(c,3) : c[0]==='DWRITE' ? argN(c,1) : c[0]==='DLOOP' ? argN(c,4)&3 : -1;
      for (let i=0;i<body.length;i++) {
        const c=body[i]; if (!c) continue;
        if (c[0]==='KLAST' && !scratch(c[2])) {
          if (!buffers.has(argN(c,1))) buffers.set(argN(c,1),{buf:argN(c,2),from:0,line:bodyLines[i] ?? 0});
          continue;
        }
        if (c[0]==='BK' && (c[1]===2 || c[1]===3)) { outputs.push({channel:argN(c,1),x:argN(c,2),line:bodyLines[i] ?? 0}); continue; }
        /** @type {Step} */ let step={ins:[],lines:[],reads:new Set(),writes:new Set(),slot:-1,pure:true,level:0,late:0};
        const prior=steps[steps.length-1];
        const chain=(c[0]==='BK' && scratch(c[1])) || c[0]==='BNOISE';
        if (!chain && prior?.writes.has(argN(c,1)) && opInfo(c)?.[1]==='W') step=prior; // (worked on in place)
        else steps.push(step);
        if (chain) step.pure=false;
        for (;i<body.length;i++) {
          const ins=body[i]; if (!ins) break;
          const op=opInfo(ins);
          step.ins.push(ins); step.lines.push(bodyLines[i] ?? 0);
          for (let j=2;j<=3;j++) if (op?.[j]==='K' && !step.writes.has(argN(ins,j))) step.reads.add(argN(ins,j));
          if (op?.[1]==='W') { step.writes.add(argN(ins,1)); makers.set(argN(ins,1),step); }
          step.slot=Math.max(step.slot,slotOf(ins));
          if (!chain || (ins[0]==='KLAST' && scratch(ins[2])) || ins[0]==='DWRITE') break;
        }
        if (!blockRead || step.slot<0) continue;
        // (blockTap: whole blocks, read before the regions and written after the one that has the signal)
        steps.pop();
        const sIns0=step.ins[0], sInsLast=step.ins[step.ins.length-1];
        if (!sIns0 || !sInsLast) continue;
        const firstRead=step.reads.values().next().value;
        const x=firstRead!==undefined ? firstRead : argN(sIns0,2), stepAt=step.lines[0] ?? 0;
        if (sInsLast[0]==='DWRITE') { writes.push({x,slot:step.slot,line:stepAt}); continue; }
        if (makers.has(x) || buffers.has(x) || olds.has(x)) throw bad(stepAt||line,'Use a number or a control for the time of a blockTap round a faster block.');
        const r=argN(sInsLast,1), buf=nextBuffer++;
        taps.push({d:x,slot:step.slot,buf,line:stepAt}); buffers.set(r,{buf,from:0,line:stepAt}); makers.delete(r);
      }
      const moves=(/** @type {number} */ r)=>buffers.has(r) || makers.has(r) || stores.has(r);
      const level=(/** @type {number} */ r)=>buffers.get(r)?.from ?? makers.get(r)?.level ?? stores.get(r)?.level ?? 0;
      for (let again=true;again;) {
        again=false;
        const raise=(/** @type {{level:number}} */ x,/** @type {number} */ to)=>{ if (to>x.level) { x.level=to; again=true; } };
        /** @type {Map<number,number>} */ const slots=new Map();
        for (const s of steps) {
          for (const r of s.reads) raise(s,level(r));
          if (s.slot>=0) slots.set(s.slot,Math.max(slots.get(s.slot)||0,s.level));
        }
        for (const s of steps) if (s.slot>=0) raise(s,slots.get(s.slot)||0);
        for (const m of stores.values()) if (!isC(m.value)) raise(m,level(m.value.r));
      }
      parts.forEach((p,i)=>{ for (const x of p.ins.values()) if (level(x.src)>i)
        throw bad(lineOf(p.s.line),'What leaves this block comes back into it, a sample or more later. Put that loop inside the block, or read the delay with blockTap.'); });
      // Work that only a later region wants, and that costs no more to do there, moves there
      for (let i=steps.length-1;i>=0;i--) {
        const s=steps[i]; if (!s || !s.pure) continue;
        let need=count, used=false;
        const see=(/** @type {number} */ r,/** @type {number} */ l)=>{ if (s.writes.has(r)) { used=true; need=Math.min(need,l); } };
        for (const q of steps) if (q!==s) for (const r of q.reads) see(r,q.level);
        for (const m of stores.values()) if (!isC(m.value)) see(m.value.r,m.level);
        parts.forEach((p,k)=>{ for (const x of p.ins.values()) see(x.src,k); });
        for (const w of writes) see(w.x,s.level);
        if (used || outputs.some(o=>s.writes.has(o.x))) if (need>s.level && [...s.reads].filter(r=>moves(r) && !buffers.has(r)).length<=1) s.level=need;
      }
      // The delay the filters add along the longest way to the output
      const partLate=parts.map(()=>0), lateOf=(/** @type {number} */ r)=>{ const b=buffers.get(r); return b ? (b.from ? (partLate[b.from-1] ?? 0) : 0) : makers.get(r)?.late||0; };
      for (let again=true;again;) {
        again=false;
        for (const s of steps) { const l=Math.max(0,...[...s.reads].map(lateOf)); if (l>s.late) { s.late=l; again=true; } }
        parts.forEach((p,i)=>{ const l=Math.max(0,...[...p.ins.values()].map(x=>lateOf(x.src)))+tripSamples(p.rate); if (l>(partLate[i] ?? 0)) { partLate[i]=l; again=true; } });
      }
      const samples=Math.round(Math.max(0,...outputs.map(o=>lateOf(o.x))));

      // ---- the regions written out
      /** @type {{heads:(string|number)[][],headLines:number[],body:(string|number)[][],lines:number[],out:[number,number,number][]}[]} */
      const regions=Array.from({length:count+1},()=>({heads:[],headLines:[],body:[],lines:[],out:[]}));
      /** @type {Map<number,number>} */ const sent=new Map();
      const bufferOf=(/** @type {number} */ r,/** @type {number} */ at)=>{
        const held=buffers.get(r)?.buf ?? sent.get(r); if (held!=null) return held;
        const buf=nextBuffer++; sent.set(r,buf); regions[level(r)]?.out.push([buf,r,at]); return buf;
      };
      /** @type {Map<number,number>[]} */
      const local=regions.map(()=>new Map());
      const read=new Set();
      const here=(/** @type {number} */ r,/** @type {number} */ l,/** @type {number} */ at)=>{
        if (!moves(r) || (!buffers.has(r) && level(r)===l)) return r;
        read.add(r);
        const loc=local[l], regL=regions[l];
        if (!loc || !regL) return r;
        let id=loc.get(r);
        if (id==null) {
          id=l===count && buffers.has(r) ? r : alloc(); loc.set(r,id);
          regL.heads.push(['KLAST',id,bufferOf(r,at),0]); regL.headLines.push(buffers.get(r)?.line??at);
        }
        return id;
      };
      for (const s of steps) s.ins.forEach((c,i)=>{
        const op=opInfo(c), ins=c.slice(), lineI=s.lines[i] ?? 0;
        for (let j=2;j<=3;j++) if (op?.[j]==='K' && !s.writes.has(argN(c,j))) ins[j]=here(argN(c,j),s.level,lineI);
        regions[s.level]?.body.push(ins); regions[s.level]?.lines.push(lineI);
      });
      const sources=parts.map(p=>[...p.ins.values()].map(x=>{ read.add(x.src); return {buf:x.buf,from:bufferOf(x.src,x.line),line:x.line}; }));
      const ends=writes.map(w=>{ if (moves(w.x)) { read.add(w.x); return {...w,buf:bufferOf(w.x,w.line),after:level(w.x)}; } return {...w,buf:-1,after:0}; });
      const last=outputs.map(o=>({...o,x:here(o.x,count,o.line)}));
      const held=regions.map((_,l)=>[...stores.values()].filter(m=>m.level===l).map(m=>({r:m.r,assigned:m.assigned,
        value:isC(m.value) ? m.value : {...m.value,r:here(m.value.r,l,m.assigned||0)}})));
      /** @type {(string|number)[][]} */ let post=[];
      /** @type {number[]} */ let postLines=[];
      regions.forEach((q,l)=>{
        q.body.unshift(...q.heads); q.lines.unshift(...q.headLines);
        for (const [buf,r,at] of q.out) { q.body.push(['BK',buf,r,0]); q.lines.push(at); }
        if (l===count) for (const o of last) { q.body.push(['BK',o.channel,o.x,0]); q.lines.push(o.line); }
        sink={body:q.body,lines:q.lines};
        const hl=held[l] ?? [];
        shiftHistory(hl);
        if (l===count) ({post,postLines}=blockOutputs(pre,q.body,q.lines,[inL,inR],new Set(hl.flatMap(({value})=>isC(value)?[]:[value.r]))));
        store(hl);
        for (let i=q.body.length-1;i>=0;i--) {
          const qb=q.body[i];
          if (qb && qb[0]==='KLAST' && !q.body.some(c=>[2,3].some(j=>opInfo(c)?.[j]==='K' && c[j]===qb[1]))) { q.body.splice(i,1); q.lines.splice(i,1); }
        }
      });
      // A name the block set and nothing reads needs no filter down (one always stays: every UP has its DOWN)
      const downs=parts.map(p=>{ const kept=p.outs.filter(o=>read.has(o.r)); return kept.length ? kept : p.outs.slice(0,1); });
      let shared=-1; // (x4 and x8 keep their memory in the machine: their registers are named and never touched)
      const memory=(/** @type {FastPart} */ p,/** @type {number} */ size)=>{ line=p.line; return p.rate===2 ? bank(size,'oversample') : shared<0 ? shared=bank(13,'oversample') : shared; };
      const ups=parts.map((p,i)=>{ const srcI=sources[i] ?? []; return (srcI.length ? srcI : [{buf:nextBuffer++,from:0,line:p.line}]).map(x=>({...x,k:memory(p,12)})); });
      const backs=parts.map((p,i)=>(downs[i] ?? []).map(o=>({...o,k:memory(p,13)})));
      const gone=parts.map((p,i)=>new Set(p.outs.filter(o=>!(downs[i] ?? []).includes(o)).map(o=>o.buf)));

      /** all of it in order, in block instructions where a stretch keeps nothing @param {boolean} whole */
      const assemble=whole=>{
        /** @type {(string|number)[][]} */ const code=[];
        /** @type {number[]} */ const from=[];
        const put=(/** @type {(string|number)[][]} */ list,/** @type {number[]} */ at)=>{
          list.forEach((c,i)=>{
            const copy=c.slice();
            const pk=packed.get(c); if (pk) packed.set(copy,pk);
            code.push(copy); from.push(at[i]||0);
          });
        };
        const stretch=(/** @type {(string|number)[][]} */ list,/** @type {number[]} */ at)=>{
          if (!list.length) return;
          const block=whole ? wholeBlocks(list,at,()=>nextBuffer++,moved) : null;
          if (block) put(block.code,block.lines);
          else { put([['SAMPLE',0,0,0]],[0]); put(list,at); put([['END',0,0,0]],[0]); }
        };
        put(pre,preLines);
        for (const t of taps) put([['BK',t.buf,t.d,0],['DTAP',t.buf,t.buf,t.slot]],[t.line,t.line]);
        regions.forEach((q,l)=>{
          stretch(q.body,q.lines);
          for (const w of ends) if (w.after===l) {
            const buf=w.buf<0 ? nextBuffer++ : w.buf;
            if (w.buf<0) put([['BK',buf,w.x,0]],[w.line]);
            put([['DWRITE',w.slot,buf,0]],[w.line]);
          }
          if (l===count) return;
          const p=parts[l]; if (!p) return;
          const imm=Math.log2(p.rate)-1;
          for (const u of ups[l] ?? []) put([['BUP',u.buf,u.from,u.k,imm]],[u.line]);
          put(p.head,p.headLines);
          /** @type {(string|number)[][]} */ const stayBody=[];
          /** @type {number[]} */ const stayLines=[];
          const goneL=gone[l];
          p.body.forEach((bc,i)=>{
            if (!(bc[0]==='BK' && goneL?.has(argN(bc,1)))) { stayBody.push(bc); stayLines.push(p.lines[i] ?? 0); }
          });
          stretch(stayBody,stayLines);
          for (const d of backs[l] ?? []) put([['BDOWN',d.buf,d.buf,d.k,imm]],[d.line]);
        });
        put(post,postLines);
        if (!placeBuffers(code)) return null;
        for (let i=code.length-1;i>=0;i--) {
          const ci=code[i];
          if (ci && ci[0]==='BMOV' && ci[1]===ci[2]) { code.splice(i,1); from.splice(i,1); }
        }
        return {code,from};
      };
      const made=assemble(true) || assemble(false);
      if (!made) throw bad(lineOf(parts[0]?.s.line ?? 1),'Too many signals cross in and out of the faster lines. The DSP-88 has '+MC.NBUF+' buffers. Set fewer names inside.');
      /** @type {[number,number][]} */ const loops=[];
      made.code.forEach((c,i)=>{
        if (c[0]==='SAMPLE') loops.push([i,i]);
        else if (c[0]==='END') { const top=loops[loops.length-1]; if (top) top[1]=i; }
      });
      return program(made.code,made.from,assignRegisters(made.code,made.from,loops,free.slice(),at),samples);
    }
  }

  /**
   * The lines of an effect that has parts at a higher rate or state of its own in functions and repeats, as plain SPL
   * (74.1, 74.2): each place that keeps something keeps it in a map, found by where the line is and which pass it is on.
   * No name is lowered by the compiler first, so the script checks how it places them.
   * @param {S88EffectRead} r @param {(s: string) => string} timed @param {boolean} clock @param {(row: string) => void} plain
   * a line at the top, as every effect's @param {string[]} out
   */
  function owningScript(r,timed,clock,plain,out) {
    const helpers=new Set(r.defs.flatMap(s=>s.match(/^\s*def\s+(\w+)/)?.slice(1) || []));
    /** @type {FastPart[]} */ const rParts=r.parts;
    let place=0, partAt=0;
    /** @typedef {{kind:string,me:string,cx:string,own:Map<string,string>,free:Set<string>,done?:(() => void) | undefined}} Scope */
    /** @param {string} s @param {(code: string) => string} f its code, never what is in quotes */
    const code=(s,f)=>s.split('"').map((x,i)=>i%2?x:f(x)).join('"');
    /** @param {string[]} rows @param {Scope} root */
    const write=(rows,root)=>{
      /** @type {Scope[]} */ const open=[root];
      for (const row of rows) {
        const t=code(row,x=>x.includes('#')?x:x).replace(/#.*$/,'').trim(), now=open[open.length-1];
        if (!t || !now) continue;
        const names=new Map(open.flatMap(s=>[...s.own]));
        const say=(/** @type {string} */ s)=>timed(code(s,x=>x.replace(/\b([A-Za-z_]\w*)\b(\s*\(\s*(\))?)?/g,(_all,name,call,close)=>{
          if (call) return helpers.has(name) ? name+'('+now.cx+', kid_('+now.me+', !c'+(++place)+'!)'+(close?')':', ') : (names.get(name)||name)+call;
          const mapped=names.get(name);
          if (mapped!==undefined) return mapped;
          return now.free.has(name) ? now.cx+'.'+name : name;
        })).replace(/!(\w+)!/g,'"$1"'));
        if (ENDS.test(t)) {
          if (now.done) now.done(); else out.push('end');
          open.pop();
          continue;
        }
        const own=/^(state|line)\s+(\w+)\s*=\s*(.+)$/i.exec(t);
        if (own && own[1] && own[2] && own[3]) {
          const at=now.me+'.'+own[2];
          out.push('if not has('+now.me+', "'+own[2]+'")', at+' = '+(own[1].toLowerCase()==='line' ? 'line_('+say(own[3])+', '+now.cx+'.sr)' : say(own[3])), 'end');
          now.own.set(own[2],at);
          continue;
        }
        const def=/^def\s+(\w+)\s*\(([^)]*)\)/.exec(t);
        if (def && def[1] && def[2]!=null) {
          const inputs=def[2].split(',').map(x=>x.trim()).filter(Boolean);
          out.push('def '+def[1]+'('+['cx_','me_',...inputs].join(', ')+')');
          if (clock) out.push('let clock_ = cx_.clock','let end_ = cx_.end','let block_ = cx_.block');
          open.push({kind:'def',me:'me_',cx:'cx_',own:new Map(),free:new Set(Object.keys(READS).filter(n=>!inputs.includes(n)))});
          continue;
        }
        const partMatch=/^oversample\s+(\d)/.exec(t);
        if (partMatch && partMatch[1]) {
          const p=rParts[partAt++], k='z'+(++place), rate=+partMatch[1], me='me'+k+'_', cx='cx'+k+'_', sent=p?.back||[];
          const kept=p?.names||[];
          for (const {n,b,still} of kept) {
            out.push('let keep'+k+n+' = '+n);
            if (!still) out.push('let up'+k+n+' = up_(cell_('+now.me+', "u'+k+n+'", 39, 0), 0, hb_, ['+(b?'bit_('+n+')':n)+'], '+rate+')');
          }
          for (const {n} of sent) out.push('let dn'+k+n+' = []');
          out.push('let '+me+' = kid_('+now.me+', "'+k+'")','for t'+k+' in 0..'+rate,'let '+cx+' = ctx_('+now.cx+', '+rate+', t'+k+')');
          for (const {n,b,still} of kept) out.push(n+' = '+(still?'keep'+k+n:'up'+k+n+'[t'+k+']'+(b?' > 0.5':'')));
          open.push({kind:'part',me,cx,own:new Map(),free:new Set(['sr']),done:()=>{
            for (const {n,b} of sent) out.push('push(dn'+k+n+', '+(b?'bit_('+n+')':n)+')');
            out.push('end');
            for (const {n} of kept) if (!sent.some(x=>x.n===n) && !(p?.set||[]).includes(n)) out.push(n+' = keep'+k+n);
            for (const {n,b} of sent) out.push(n+' = down_(cell_('+now.me+', "d'+k+n+'", 39, 0), 0, hb_, dn'+k+n+', '+rate+')[0]'+(b?' > 0.5':''));
          }});
          continue;
        }
        const loop=/^repeat\s+(.+)$/.exec(t) || COUNTS.exec(t);
        if (loop && loop[1]) {
          const k='r'+(++place), pass=loop[2]?loop[1]:'i'+k, me='me'+k+'_';
          // (a stereo loop's channel, written out before: its lines count as the top's)
          if (loop[1]==='1' && !loop[2] && open.every(s=>s.kind==='top')) { out.push('repeat 1'); open.push({...now,own:new Map(),done:undefined}); continue; }
          out.push('for '+pass+' in '+(loop[2] && loop[3]?say(loop[2])+'..'+say(loop[3]):'0..'+say(loop[1])),'let '+me+' = kid_('+now.me+', "'+k+'_" + '+pass+')');
          open.push({kind:'repeat',me,cx:now.cx,own:new Map(),free:now.free});
          continue;
        }
        if (OPENS.test(t)) { out.push(say(t)); open.push({...now,kind:now.kind==='top'?'if':now.kind,own:new Map(),done:undefined}); continue; }
        if (now.kind==='top') { plain(say(row)); continue; }
        const keep=(/** @type {number} */ n)=>'cell_('+now.me+', "k'+(++place)+'", '+n+', 0), 0, ', n=now.cx+'.n, ', sr=now.cx+'.sr, ';
        out.push(say(t).replace(/^(let\s+\w+\s*=\s*)(\w+)\s*\(/,(full,prefix,name)=>{
          if (name==='peakHold' || name==='follow') return prefix+name+'_('+keep(1)+sr;
          if (name==='phaseFrom') return prefix+'phaseFrom_('+keep(1)+n+sr;
          if (name==='phaseStep' || name==='phaseHz') return prefix+'advance_('+keep(1)+(name==='phaseStep'?'1':now.cx+'.sr')+', 1, '+n;
          if (name==='noise') return prefix+'noise_('+keep(1)+n;
          if (name==='lag') return prefix+'lag_('+keep(1);
          if (name==='sampleHold') return prefix+'hold_('+keep(2);
          if (sweeps.includes(name)) return prefix+'sweep_('+keep(2)+sr+sweeps.indexOf(name)+', ';
          if (gatedFilters.has(name)) return prefix+'gated_('+keep(2)+sr+'"'+gatedFilters.get(name)+'", ';
          return filters.has(name) ? prefix+'filter_('+keep(2)+sr+'"'+name+'", ' : full;
        }));
      }
    };
    return write;
  }
  const OWNING = `
def kid_(m, key)
  if not has(m, key)
    m[key] = {}
  end
  return m[key]
end
def cell_(m, key, n, start)
  if not has(m, key)
    m[key] = list(n, start)
  end
  return m[key]
end
def bit_(x)
  if x
    return 1
  end
  return 0
end
def ctx_(cx, rate, t)
  return {n: cx.n * rate + t, sr: cx.sr * rate, bpm: cx.bpm, pos: cx.pos, clock: cx.clock, end: cx.end, block: cx.block}
end
def up_(s, i, c, xs, rate)
  let ys = []
  for x in xs
    push(ys, half_(s, i, c, 0, x))
    push(ys, half_(s, i + 6, c, 1, x))
  end
  if rate > 2
    return up_(s, i + 13, c, ys, rate / 2)
  end
  return ys
end
def down_(s, i, c, xs, rate)
  let ys = []
  for j in 0..len(xs) / 2
    push(ys, (half_(s, i, c, 0, xs[2 * j]) + half_(s, i + 6, c, 1, s[i + 12])) / 2)
    s[i + 12] = xs[2 * j + 1]
  end
  if rate > 2
    return down_(s, i + 13, c, ys, rate / 2)
  end
  return ys
end`;

  /**
   * The block as a plain SPL script over a list of samples: what the program is held to. A run says the left
   * samples, then the right, each a list. knobs 0 to 100 (as an insert's), sr, bpm, pos in sixteenths.
   * @param {S88EffectRead} r @param {ArrayLike<number>} inL @param {ArrayLike<number>} inR @param {{ knobs?: number[], sr?: number, bpm?: number, pos?: number, running?: boolean, note?: number, gate?: number, vel?: number, side?: ArrayLike<number> }} [o]
   */
  function reference(r, inL, inR, o = {}) {
    const quick=(r.prog.code||[]).reduce((most,c)=>c[0]==='BUP' && !(argN(c,4)>2) ? Math.max(most,1+(argN(c,4)||0)) : most,0), owns=r.owns;
    const interval=Math.min(typeof r.prog.automation==='number'?r.prog.automation:MC.CHUNK,MC.CHUNK>>quick);
    if (r.prog.code?.some(c=>c[0]==='VBANK')) throw Error('Test vector banks on DSP-88. Plain SPL has no band registers.');
    const sr = o.sr || 48000, num = (/** @type {number} */ x) => String(x), f32 = Math.fround;
    // Plain SPL functions have local scope. Thread the sample position
    // through helpers in the reference script when it uses the song clock.
    const blockTiming=[...r.main,...r.defs].some(s=>/\b(beatCycle|blockPhase|tickHz)\s*\(/.test(s));
    const clock=blockTiming || r.prog.code?.some(c=>c[0]==='BCLOCK');
    const helpers=new Set(owns ? [] : r.defs.flatMap(s=>s.match(/^\s*def\s+(\w+)/)?.slice(1) || []));
    const knobAt=(/** @type {number} */ i)=>f32(f32(Math.min(100,Math.max(0,o.knobs?.[i]??r.prog.defaults?.[i]??50)))/100);
    const timed=(/** @type {string} */ s)=>{
      s=s.replace(/\bscaled\s*\(\s*(\w+)\s*\)/g,(match,name)=>{
        const i=r.knobs.indexOf(name), c=r.face.controls[i];
        if (!c) return match;
        const t=knobAt(i);
        const n=c.scale==='exp' && c.high/c.low<=2**1000 ? c.low*2**(t*Math.log2(c.high/c.low)) :
          c.scale==='switch'?+(t>=0.5):window.S88Spl.controlNumber(c,t);
        return '('+num(n)+')';
      });
      return !clock?s:s.replace(/\b(\w+)\s*\(\s*(\)?)/g,
      (match,name,close)=>{
        const context=helpers.has(name) ? (blockTiming?'clock_, end_, block_':'clock_') :
          (name==='beatPhase'||name==='songPhase')?'clock_':name==='tickHz'?'block_':name==='beatCycle'||name==='blockPhase'?'end_':'';
        return context?name+'('+context+(close?')':', '):match;
      });
    };
    const out = (owns ? [] : r.defs.map(timed)).concat([
      'def softLimit(value)', '  let x = clamp(value, -3, 3)', '  let q = x * x',
      '  return (q + 27) * x / (9 * q + 27)', 'end',
      'def roundAway(x)', '  return sign(x) * floor(abs(x) + 0.5)', 'end',
      'def nextSeed(s)', '  if s < 0 or s >= 4294967296', '    return 1013904223', '  end',
      '  return (floor(s) * 1664525 + 1013904223) % 4294967296', 'end',
      'def seedNoise(s)', '  if s < 0 or s >= 4294967296', '    return 0', '  end',
      '  return (floor(s) + 2147483648) % 4294967296 / 2147483648 - 1', 'end',
      'def sinTurns(x)', '  return sin(6.283185307179586 * x)', 'end',
      'def cosTurns(x)', '  return cos(6.283185307179586 * x)', 'end',
      'def exp2(x)', '  return pow(2, clamp(x, -1000, 1000))', 'end',
      'def toDb(x)', '  return 20 * log(max(abs(x), pow(10, -30))) / log(10)', 'end',
      'def fromDb(x)', '  return pow(2, clamp(x * 0.05 * log2(10), -1000, 1000))', 'end',
      'def prewarp(hz)', '  return tan(3.141592653589793 * clamp(hz / '+num(sr)+', 0, 0.45))', 'end',
      'def tap(ln, secs)', '  return tapSamples(ln, secs * ln.sr)', 'end',
      'def tapSamples(ln, samples)', '  let n = len(ln.b)', '  let d = clamp(samples, 1, n - 2)', '  let i = floor(d)', '  let a = ln.b[(ln.w - i) % n]',
      '  return a + (ln.b[(ln.w - i - 1) % n] - a) * (d - i)', 'end',
      'def delaySamples(ln, signal, samples)', '  return feedbackDelay(ln, signal, samples, 0, 0)', 'end',
      'def feedbackDelay(ln, signal, samples, feedback, damping)',
      '  let n = len(ln.b)', '  let d = clamp(samples, 1, n - 2)', '  let i = floor(d)',
      '  let a = ln.b[(ln.w - i) % n]', '  let b = ln.b[(ln.w - i - 1) % n]',
      '  let delayed = float32(a + float32(float32(b - a) * float32(d - i)))',
      '  ln.z = ln.z + (delayed - ln.z) * (1 - clamp(damping, 0, 1))',
      '  write(ln, float32(signal + clamp(feedback, -1, 1) * ln.z))', '  return delayed', 'end',
      'def cubicTap(ln, samples)', '  let n = len(ln.b)', '  let d = clamp(samples, 3, n - 2)',
      '  let back = ceil(d)', '  let f = float32(back - d)', '  let i = ln.w - back',
      '  let a = ln.b[(i-1) % n]', '  let b = ln.b[i % n]', '  let c = ln.b[(i+1) % n]', '  let e = ln.b[(i+2) % n]',
      '  let c1 = 0.5 * float32(c-a)', '  let c2 = float32(float32(float32(a-float32(2.5*b))+2*c)-0.5*e)',
      '  let c3 = float32(0.5*float32(e-a)+float32(1.5*float32(b-c)))',
      '  return float32(float32(float32(float32(float32(float32(c3*f)+c2)*f)+c1)*f)+b)', 'end',
      'def blockTap(ln, samples)', '  let length = len(ln.b)', '  let d = clamp(samples, 1, length - 2)',
      '  let i = floor(d)', '  let offset = ln.count % '+interval,
      '  let a = ln.b[(ln.w - i) % length]', '  let b = ln.b[(ln.w - i - 1) % length]',
      '  if i <= offset', '    a = ln.old[offset - i]', '  end',
      '  if i < offset', '    b = ln.old[offset - i - 1]', '  end',
      '  return float32(a + float32(float32(b - a) * float32(d - i)))', 'end',
      'def write(ln, x)', '  ln.old[ln.count % '+interval+'] = ln.b[ln.w]', '  ln.count = ln.count + 1', '  ln.b[ln.w] = x', '  ln.w = (ln.w + 1) % len(ln.b)', 'end',
      'let sr = ' + num(sr), 'let bpm = ' + num(o.bpm || 120), 'let origin_ = ' + num(o.pos ?? 0), 'let trackNote = ' + num(o.note ?? -1),
      'let trackGate = ' + num(o.gate ?? 0), 'let trackVelocity = ' + num(o.vel ?? 0)]);
    if (r.prog.code?.some(c=>c[0]==='BSIN')) out.push(
      'def fastSinTurns(turns)', '  let x = turns - floor(turns)', '  let direction = 1',
      '  if x >= 0.5', '    x = x - 0.5', '    direction = -1', '  end',
      '  let y = x * 2', '  let t = y * (1 - y)', '  return direction * 16 * t / (5 - 4 * t)', 'end');
    if (r.prog.code?.some(c=>c[0]==='BSAT')) out.push(
      'def cubicSat(value)', '  let x = clamp(float32(value), -1.5, 1.5)',
      '  return float32(x - float32(float32(float32(x * x) * x) * float32(4 / 27)))', 'end');
    // Feedback can magnify one rounding difference. Model BTANH's
    // single-precision polynomial independently of the preview machine.
    if (owns || r.prog.code?.some(c=>c[0]==='BTANH')) out.push(`
def saturate(value)
  let x = float32(value)
  if abs(x) > float32(4.97)
    return sign(x)
  end
  let q = float32(x * x)
  let top = float32(17325 + float32(q * float32(378 + q)))
  let bottom = float32(62370 + float32(q * float32(3150 + float32(q * 28))))
  return float32(float32(x * float32(135135 + float32(q * top))) / float32(135135 + float32(q * bottom)))
end`);
    // Independent SPL model of the chip's two half-band paths. Each
    // channel owns 25 samples per rate change plus one previous fold input.
    const shapes=r.main.filter(s=>/^\s*(softClip|waveFold)\s*\(/.test(s)).length;
    if (shapes || owns) out.push('let paths_ = list('+152*shapes+', 0)', 'let hb_ = '+JSON.stringify(MC.halfBand), `
def half_(s, base, coeff, phase, x)
  for j in 0..3
    let i = base + j * 2
    let y = coeff[phase + j * 2] * (x - s[i + 1]) + s[i]
    s[i] = x
    s[i + 1] = y
    x = y
  end
  return x
end
def area_(x)
  let t = ((x + 1) / 4) % 1
  if t < 0.5
    return 4 * (2 * t * t - t)
  end
  return 4 * (3 * t - 2 * t * t - 1)
end
def shape_(s, i, coeff, kind, x, gain, bias, rate)
  if rate > 1
    let even = shape_(s, i + 25, coeff, kind, half_(s, i, coeff, 0, x), gain, bias, rate / 2)
    let odd = shape_(s, i + 25, coeff, kind, half_(s, i + 6, coeff, 1, x), gain, bias, rate / 2)
    let result = (half_(s, i + 12, coeff, 0, even) + half_(s, i + 18, coeff, 1, s[i + 24])) / 2
    s[i + 24] = odd
    return result
  end
  let v = x * gain + bias
  if kind == "softClip"
    return saturate(v) - saturate(bias)
  end
  let last = s[i]
  s[i] = v
  if abs(v - last) > 0.000001
    return (area_(v) - area_(last)) / (v - last)
  end
  return 1 - abs(((v + last) / 2 + 1) % 4 - 2)
end`);
    // Reference filters run as plain SPL, with separate histories for
    // every stage and channel. The chip rounds each stage to float.
    const sweepCount=r.prog.code?.filter(c=>c[0]==='BSVF').length || 0;
    if (sweepCount || owns) out.push('let svf_ = list('+2*sweepCount+', 0)',`
def sweep_(z, i, sr, mode, x, hz, resonance)
  let w = clamp(hz, sr * 0.0001, sr * 0.45) * (3.141592653589793 / sr)
  let g = w * (15 - w * w) / (15 - 6 * w * w)
  let k = 2 - 1.9 * clamp(resonance, 0, 1)
  let a = 1 / (1 + g * (g + k))
  let b = g * a
  let band = a * z[i] + b * (x - z[i + 1])
  let low = z[i + 1] + b * z[i] + g * b * (x - z[i + 1])
  z[i] = 2 * band - z[i]
  z[i + 1] = 2 * low - z[i + 1]
  let high = x - k * band - low
  if mode == 0
    return low
  end
  if mode == 1
    return band
  end
  if mode == 2
    return high
  end
  return low + high
end`);
    const stages=r.prog.code?.filter(c=>c[0]==='BQ' || c[0]==='BQGATE').length || 0;
    if (stages || owns) out.push(
      'let history_ = list('+2*stages+', 0)',
      'def gated_(z, i, sr, kind, gate, x, hz, q)',
      '  if not gate', '    return x', '  end',
      '  return filter_(z, i, sr, kind, x, hz, q)', 'end',
      'def filter_(z, i, sr, kind, x, hz, q)',
      '  let w = 6.283185307179586 * clamp(hz, 10, sr * 0.45) / sr',
      '  let c = cos(w)',
      '  let alpha = sin(w) / (2 * clamp(q, 0.1, 128))',
      '  let norm = 1 + alpha',
      '  let a1 = -2 * c / norm',
      '  let a2 = (1 - alpha) / norm',
      '  let b0 = (1 - c) / 2 / norm',
      '  let b1 = 2 * b0',
      '  let b2 = b0',
      '  if kind == "highpass"', '    b0 = (1 + c) / 2 / norm', '    b1 = -2 * b0', '    b2 = b0', '  end',
      '  if kind == "bandpass"', '    b0 = alpha / norm', '    b1 = 0', '    b2 = -b0', '  end',
      '  if kind == "allpass"', '    b0 = a2', '    b1 = a1', '    b2 = 1', '  end',
      '  let y = b0 * x + z[i]',
      '  z[i] = b1 * x - a1 * y + z[i + 1]',
      '  z[i + 1] = b2 * x - a2 * y',
      '  return y', 'end');
    if (blockTiming) out.push(
      'def blockPhase(end_, beats)', '  let cycles_ = end_ / (4 * max(beats, 0.0625))', '  return cycles_ - floor(cycles_)', 'end',
      'def beatCycle(end_, beats)', '  return floor(end_ / (4 * max(beats, 0.0625)))', 'end',
      'def tickHz(block_, rate)', '  let step_ = max(0, rate) * '+num(interval/sr),
      '  return min(1, floor((block_ + 1) * step_) - floor(block_ * step_))', 'end');
    if (clock) out.push('def beatPhase(clock_, beats)', '  let cycles_ = clock_ / (4 * max(beats, 0.0625))',
      '  return cycles_ - floor(cycles_)', 'end');
    if (clock) out.push('def songPhase(clock_, beats)', '  if clock_ < 0 or '+(o.running===false?1:0),
      '    return -1', '  end', '  return beatPhase(clock_, beats)', 'end');
    r.knobs.forEach((k,i)=>out.push('let '+k+' = '+num(knobAt(i))));
    for (const [n, s] of r.lines) out.push('let ' + n + ' = {b: list(' + (Math.max(Math.floor(s * sr), MC.CHUNK) + 4) + ', 0), old: list('+interval+', 0), count: 0, w: 0, z: 0, sr: sr}');
    for (const [i, [n, rows]] of r.drawings.entries()) {
      const tbl = r.prog.tables?.[i];
      if (!tbl) continue;
      const data = Array.isArray(tbl) ? tbl : tbl.data, w = data.length / rows;
      out.push('let ' + n + ' = [' + Array.from({ length: rows }, (_, k) => '[' + data.slice(k * w, k * w + w).map(x => num(Number(x))).join(', ') + ']').join(', ') + ']');
    }
    if (r.drawings.length) out.push('def drawn(rows, k, turns)', '  let row = rows[k]', '  let x = (turns - floor(turns)) * len(row)',
      '  let i = floor(x)', '  return row[i] + (row[(i + 1) % len(row)] - row[i]) * (x - i)', 'end');
    for (const [n, v] of r.states) out.push('let ' + n + ' = ' + num(v));
    const phases=r.main.filter(s=>/^\s*let\s+\w+\s*=\s*(phaseStep|phaseHz|phaseFrom|blockPhaseHz|syncPhase)\s*\(/.test(s)).length;
    if (phases || owns) out.push('let phases_ = list('+phases+', 0)',
      'def advance_(p, i, divisor, chunk, n, rate)',
      '  if n % chunk == 0', '    let step = max(0, rate / divisor)',
      '    if chunk == 1', '      step = min(step, 1)', '    end',
      '    let x = p[i] + step * chunk', '    p[i] = x - floor(x)', '  end', '  return p[i]', 'end');
    if (phases || owns) out.push('def phaseFrom_(p, i, n, sr, rate, start)',
      '  if n == 0', '    p[i] = start - floor(start)', '  end',
      '  return advance_(p, i, sr, 1, n, rate)', 'end');
    if (phases) out.push('def sync_(p, i, n, sr, bpm, pos, beats, hz)',
      '  let step = bpm * (1 / sr) * (1 / 15)', '  let length = 4 * max(beats, 0.0625)',
      '  let inc = step / length', '  if beats <= 0', '    inc = clamp(hz / sr, 0, 1)',
      '  else', '    if n % '+interval+' == 0', '    let base = (pos + n * (bpm / (15 * sr))) / length - inc',
      '    p[i] = base - floor(base)', '    end', '  end', '  let x = p[i] + inc', '  p[i] = x - floor(x)', '  return p[i]', 'end');
    const noiseOps=r.prog.code?.filter(c=>c[0]==='BNOISE') || [];
    const shared=r.main.filter(s=>/^\s*let\s+\w+\s*=\s*noiseBlock\s*\(/.test(s)).length;
    // Shared noise calls run before the sample loop, in declaration order.
    const streams=noiseOps.slice(0,shared).map(c=>c[2]);
    let stream=0;
    if (shared) out.push('let blockSeeds_ = list('+shared+', 0)', 'let draws_ = list('+shared*interval+', 0)',
      'def draw_(s, data, i, lane, n, count, initial)', '  let start = lane * '+interval,
      '  let offset = n % '+interval, '  if offset == 0', '    if n == 0 and i == lane', '      s[i] = initial', '    end',
      '    for j in 0..min('+interval+', count - n)', '      data[start + j] = noise_(s, i, 1, initial)',
      '    end', '  end', '  return data[start + offset]', 'end');
    out.push('def stepMask(marks, position)', '  let i = floor(position) % len(marks)',
      '  if slice(marks, i, i + 1) == "x"', '    return 1', '  end', '  return 0', 'end');
    const heldNoise=r.prog.code?.filter(c=>c[0]==='BDRIFT').length || 0;
    const noises=noiseOps.length+heldNoise;
    if (heldNoise) out.push('let countdown_ = list('+noises+', 0)',
      'def noiseHz_(s, ticks, i, n, sr, initial, rate)', '  if ticks[i] <= 0',
      '    noise_(s, i, n, initial)', '    ticks[i] = sr / rate', '  end',
      '  ticks[i] = ticks[i] - 1', '  return floor(s[i] / 256) / 8388608 - 1', 'end');
    if (noises || owns) out.push('let seeds_ = list('+noises+', 0)',
      'def noise_(s, i, n, initial)', '  if n == 0', '    s[i] = initial', '  end',
      '  s[i] = (s[i] * 1664525 + 1013904223) % 4294967296', '  return floor(s[i] / 256) / 8388608 - 1', 'end');
    const glides=r.prog.code?.filter(c=>c[0]==='BGLIDE').length || 0;
    // The reference script renders one block with fixed controls.
    if (r.prog.code?.some(c=>c[0]==='BSLIDE')) out.push('def slideKnob(value)', '  return value', 'end');
    if (glides) out.push('let glides_ = list('+glides+', -1)',
      'def glide_(g, i, target, amount)', '  let goal = max(target, 0)',
      '  if g[i] < 0', '    g[i] = goal', '  end',
      '  g[i] = g[i] + (goal - g[i]) * amount', '  return g[i]', 'end');
    const lags=r.prog.code?.filter(c=>c[0]==='BLAG').length || 0;
    if (lags || owns) out.push('let lags_ = list('+lags+', 0)',
      'def lag_(s, i, x, amount)', '  s[i] = s[i] + (x - s[i]) * amount', '  return s[i]', 'end');
    const holds=r.prog.code?.filter(c=>c[0]==='BSH').length || 0;
    if (holds || owns) out.push('let held_ = list('+2*holds+', 0)',
      'def hold_(h, i, x, trigger)', '  let on = trigger', '  if type(trigger) == "num"', '    on = trigger > 0.5', '  end',
      '  if on and not h[i+1]', '    h[i] = x', '  end', '  h[i+1] = on', '  return h[i]', 'end');
    const envelopes=r.prog.code?.filter(c=>c[0]==='BENV').length || 0;
    if (envelopes || owns) out.push('let env_ = list('+envelopes+', 0)',
      'def peakHold_(e, i, sr, x, ms)', '  if x > e[i]', '    e[i] = x', '  else',
      '    e[i] = e[i] * exp(-1 / (max(ms, 0.000001) * 0.001 * sr))', '  end', '  return e[i]', 'end',
      'def follow_(e, i, sr, x, up, down)', '  let ms = down', '  if x > e[i]', '    ms = up', '  end',
      '  e[i] = e[i] + (x - e[i]) * (1 - exp(-1 / (max(ms, 0.000001) * 0.001 * sr)))', '  return e[i]', 'end');
    const late=MC.lateOf(r.prog);
    if (owns) out.push(...OWNING.trim().split('\n'),'def line_(secs, rate)',
      '  return {b: list(max(floor(secs * rate), '+MC.CHUNK+') + 4, 0), old: list('+interval+', 0), count: 0, w: 0, z: 0, sr: rate}','end','let own_ = {}');
    if (late.k>=0) out.push('let lookMs_ = '+(r.knobs[late.k] ?? '0')+' * '+num(late.hi-late.lo)+' + '+num(late.lo),
      'let lag_ = round(lookMs_ * 0.001 * sr)', 'let pastL_ = list(lag_, 0)', 'let pastR_ = list(lag_, 0)');
    const side = MC.readsSide(r.prog);
    if (side) out.push('let hasInputB = ' + !!o.side,
      'let in_b_ = [' + Array.from(inL, (_, i) => num(f32(o.side?.[i] ?? 0))).join(', ') + ']');
    out.push('let in_l_ = [' + Array.from(inL, x => num(f32(x))).join(', ') + ']', 'let in_r_ = [' + Array.from(inR, x => num(f32(x))).join(', ') + ']',
      'let out_l_ = []', 'let out_r_ = []', 'for left in in_l_ as n_', '  let right = in_r_[n_]');
    if (side) out.push('  let inputB = in_b_[n_]');
    if (owns || r.main.some(line=>/\bpos\b/.test(line)))
      out.push('  let pos = origin_ + (n_ - n_ % '+interval+') * (bpm / (15 * sr))');
    if (clock) out.push('  let offset_ = n_ % '+interval, '  let clock_ = origin_ + (n_ - offset_) * (bpm / (15 * sr)) + offset_ * (bpm / (15 * sr))');
    if (blockTiming) out.push('  let block_ = floor(n_ / '+interval+')',
      '  let end_ = origin_ + (min(len(in_l_), (block_ + 1) * '+interval+') - 1) * (bpm / (15 * sr))');
    let history=0, glideIndex=0, noiseIndex=0, lagIndex=0, phaseIndex=0, holdIndex=0, sweep=0, path=0, mono=false, delayed=false, envelope=0;
    const plain=(/** @type {string} */ call)=>{
      const m=call.match(/^\s*(\w+)\s*\((.*)$/);
      const m1=m?.[1];
      if (m1==='mono') {
        mono=true;
        out.push('  left = (left + right) * 0.5', '  right = left');
      } else if (m1 && shapers.includes(m1)) {
        for (const channel of mono?['left']:IO) {
          out.push('  '+channel+' = shape_(paths_, '+path+', hb_, "'+m1+'", '+channel+', '+(m?.[2] ?? ''));
          path+=76;
        }
        if (mono) out.push('  right = left');
      } else if (m1 && filters.has(m1)) {
        for (const channel of mono?['left']:IO) {
          out.push('  '+channel+' = filter_(history_, '+history+', sr, "'+m1+'", '+channel+', '+(m?.[2] ?? ''));
          history+=2;
        }
        if (mono) out.push('  right = left');
      } else {
        if (late.k>=0 && call.trim() && !call.trim().startsWith('#') && !delayed) {
          out.push('  let delayedLeft = pastL_[n_ % lag_]', '  let delayedRight = pastR_[n_ % lag_]',
            '  pastL_[n_ % lag_] = left', '  pastR_[n_ % lag_] = right');
          delayed=true;
        }
        out.push('  '+call.replace(/^(\s*let\s+\w+\s*=\s*)(\w+)\s*\(/, (full,prefix,name)=>{
          if (name==='peakHold' || name==='follow') return prefix+name+'_(env_, '+(envelope++)+', sr, ';
          if (name==='phaseFrom') return prefix+'phaseFrom_(phases_, '+(phaseIndex++)+', n_, sr, ';
          if (name==='syncPhase') return prefix+'sync_(phases_, '+(phaseIndex++)+', n_, sr, bpm, origin_, ';
          if (Object.hasOwn(phaseCalls,name))
            return prefix+'advance_(phases_, '+(phaseIndex++)+', '+(name==='phaseStep'?1:sr)+', '+(name==='blockPhaseHz'?interval:1)+', n_, ';
          if (name==='noiseBlock') {
            const lane=stream++;
            return prefix+'draw_(blockSeeds_, draws_, '+streams.indexOf(streams[lane])+', '+lane+', n_, len(in_l_), ';
          }
          if (name==='noiseHz') return prefix+'noiseHz_(seeds_, countdown_, '+(noiseIndex++)+', n_, sr, ';
          if (name==='noise') return prefix+'noise_(seeds_, '+(noiseIndex++)+', n_, ';
          if (name==='glide') return prefix+'glide_(glides_, '+(glideIndex++)+', ';
          if (name==='lag') return prefix+'lag_(lags_, '+(lagIndex++)+', ';
          if (name==='sampleHold') return prefix+'hold_(held_, '+(2*holdIndex++)+', ';
          if (sweeps.includes(name)) {
            sweep+=2;
            return prefix+'sweep_(svf_, '+(sweep-2)+', sr, '+sweeps.indexOf(name)+', ';
          }
          if (gatedFilters.has(name)) {
            history+=2;
            return prefix+'gated_(history_, '+(history-2)+', sr, "'+gatedFilters.get(name)+'", ';
          }
          if (!filters.has(name)) return full;
          history+=2;
          return prefix+'filter_(history_, '+(history-2)+', sr, "'+name+'", ';
        }));
      }
    };
    if (owns) {
      out.push('let cx_ = {n: n_, sr: sr, bpm: bpm, pos: pos'+(clock?', clock: clock_':', clock: 0')+(blockTiming?', end: end_, block: block_':', end: 0, block: 0')+'}');
      const write=owningScript(r,timed,!!clock,plain,out), at=out.splice(0);
      // (its functions first: their places are found as the lines that call them are written)
      write(r.defs,{kind:'top',me:'own_',cx:'cx_',own:new Map(),free:new Set()});
      out.push(...at);
      write(r.main,{kind:'top',me:'own_',cx:'cx_',own:new Map(),free:new Set()});
    } else for (const l of r.main) plain(timed(l));
    out.push('  push(out_l_, left)', '  push(out_r_, right)', 'end', 'say out_l_', 'say out_r_');
    return out.join('\n') + '\n';
  }

  // ---------------------------------------------------------------- the picture, measured (docs/PICTURES.md)
  // probe(r, knobs, kind, o) runs the effect's own compiled program offline on the test signal for its picture and
  // returns what the picture draws. Never drawn per effect: an effect a person writes gets a true picture, and it
  // changes as they edit. Pure and deterministic; cached by the program and the knobs (the 64 used last kept); bounded
  // by the program's cost (PROBE_WORK instruction-samples at most), so a costly or runaway effect is measured short,
  // never hangs.
  //   taps      a click in: level against time in beats, a tap where the level peaks ([{t, level, tone}]), and env, the
  //             level along the window (128 points); tone 1 a click as bright as it went in, toward 0 darker. 16 kHz
  //             where the program's cost allows the whole window, else 8 kHz; a tap on the window's end kept
  //   response  a click in, its spectrum: 64 gains in dB at log-spaced frequencies (hz), each the loudest the spectrum
  //             is across its band (a comb's lowest tooth, the pitch, stands where it is, not between the samples)
  //   transfer  a ramp in, -1 to 1: 65 points out against in (x, y). An effect that remembers level (a compressor: at
  //             its defaults, a quiet tone comes out quieter just after a loud one than alone; remembers()) is measured
  //             instead by steady tones stepping up in level: 31 points of the level out against the level in, in dB
  //             (scale 'db', x and y from -60 dB), where its threshold and ratio show
  //   cycle     a steady tone in: the gain over one period (128 points; left and right apart), the period in beats
  //             found by autocorrelation of the gain, or given (o.period), or from a width handle counted in beats or Hz;
  //             the period read is the last whole one, after the effect has started to sound
  //   field     a centred noise in (every frequency, so no one delay's comb leans it): the left and right levels, the
  //             pan (-1 left to 1 right) and the width (0 the sides alike, 0.5 unrelated, 1 opposite)
  // o.peek: the picture kept for these knobs, or null, never measured (a page measures at most once a frame)
  // o.draft: a quarter of the work (taps at 8 kHz), for a page that measures again while a handle is dragged, so a
  // frame never waits on the whole measure; the whole one taken when the drag lets go (a first probe takes up to about
  // 100 ms, a draft about a quarter of that)
  const PROBE_WORK = 4e6;
  /** @typedef {{ beats: number, taps: { t: number, level: number, tone: number }[], env: number[], short: boolean }
   * | { hz: number[], db: number[], short: boolean }
   * | { x: number[], y: number[], scale?: 'db', short: boolean }
   * | { base: number, came: number, db: number[], short: boolean }
   * | { beats: number, gain: number[], left: number[], right: number[], flat: boolean, short: boolean }
   * | { left: number, right: number, pan: number, width: number, short: boolean }} ProbeMeasure */
  /** @typedef {{ kind: PictureKind, sr: number, bpm: number, ok: boolean, short: boolean } & ProbeMeasure} ProbeResult */
  /** @type {WeakMap<object, Map<string, ProbeResult>>} */ const probed = new WeakMap();
  /** @type {WeakMap<object, { ok: boolean, cost: number, memory?: boolean }>} */ const verified = new WeakMap();
  /** @param {S88EffectRead | MicroProg} r @param {ArrayLike<number> | null | undefined} knobs 0..100 each, in knob order @param {PictureKind} kind
   * @param {{ bpm?: number, sr?: number, beats?: number, period?: number, draft?: boolean, peek?: boolean, mix?: number }} [o] @returns {ProbeResult | null} */
  function probe(r, knobs, kind, o = {}) {
    const prog = 'prog' in r ? r.prog : r, face = 'face' in r ? r.face : null;
    const measure = MEASURE[kind];
    if (!measure) throw new Error('A picture is taps, response, transfer, cycle, field or harmonics.');
    let v = verified.get(prog); if (!v) { const w = MC.verify(prog); v = { ok: w.ok, cost: w.cost || 0 }; verified.set(prog, v); }
    const bpm = Math.min(1000, Math.max(1, +(o.bpm || 0) || 120)), beats = Math.min(16, Math.max(1, +(o.beats || 0) || 4));
    const most = v.ok ? Math.max(256, Math.floor(PROBE_WORK / (o.draft ? 4 : 1) / Math.max(16, v.cost))) : 0;
    // (taps: twice the rate, so a tone up to 8 kHz shows, where the whole window still fits the work)
    const sr0 = kind === 'taps' && !o.draft && (beats + 0.25) * 60 * 16000 / bpm <= most ? 16000 : (SR_OF[kind] ?? 8000);
    const sr = Math.round(Math.min(96000, Math.max(2000, +(o.sr || 0) || sr0)));
    const k = Array.from({ length: MC.NKNOB }, (_, i) => {
      const kv = knobs?.[i], dv = prog.defaults?.[i];
      const x = kv != null ? +kv : dv != null ? +dv : 50;
      return Math.min(100, Math.max(0, Number.isFinite(x) ? x : 50));
    });
    const period = periodOf(face, k, bpm, o.period);
    const mix = Math.min(1, Math.max(0, o.mix == null ? 1 : +o.mix / 100)), late = mix < 1 ? MC.lateSamples(prog, k, sr) : 0; // (o.mix: how much of it is heard over what came in)
    const key = [kind, bpm, sr, beats, period, mix, o.draft ? 'draft' : '', k.join(',')].join('|');
    let memo = probed.get(prog); if (!memo) { memo = new Map(); probed.set(prog, memo); }
    const hit = memo.get(key); if (hit) { memo.delete(key); memo.set(key, hit); return hit; } // (used last: kept longest)
    if (o.peek) return null; // (o.peek: what is kept, or null; nothing measured)
    const spb = 60 * sr / bpm, inc = bpm / (15 * sr);
    /** the program run on a signal, both sides, from the song's start @param {Float32Array} inL @param {Float32Array} [inR] */
    const render = (inL, inR = inL) => {
      const n = Math.min(inL.length, most), L = new Float32Array(n), R = new Float32Array(n);
      if (!n) return { L, R };
      const m = MC.machine(prog, sr);
      for (let i = 0; i < n; i += 1024) {
        const e = Math.min(n, i + 1024), out = m.run(inL.subarray(i, e), inR.subarray(i, e), k, bpm, inc * i, inc);
        for (let j = i; j < e; ++j) {
          const a = out.L[j - i] ?? 0, b = out.R[j - i] ?? 0;
          L[j] = Number.isFinite(a) ? Math.max(-1e3, Math.min(1e3, a)) : 0;
          R[j] = Number.isFinite(b) ? Math.max(-1e3, Math.min(1e3, b)) : 0;
        }
      }
      if (mix < 1) for (let i = 0; i < n; ++i) { L[i] = (L[i] ?? 0) * mix + (inL[i - late] || 0) * (1 - mix); R[i] = (R[i] ?? 0) * mix + (inR[i - late] || 0) * (1 - mix); }
      return { L, R };
    };
    // (a transfer's axes, linear or in dB, chosen once an effect, at its defaults: they stay put while a knob moves)
    if (kind === 'transfer' && v.memory == null) v.memory = v.ok && remembers(prog, sr, bpm, most);
    /** @type {ProbeResult} */
    const data = Object.assign({ kind, sr, bpm, ok: v.ok, short: false }, measure({ render, sr, spb, beats, period, most, lag: MC.lateSamples(prog, k, sr), memory: !!v.memory }));
    if (memo.size >= 64) { const oldest = memo.keys().next().value; if (oldest !== undefined) memo.delete(oldest); } // (the one used longest ago)
    memo.set(key, data);
    return data;
  }
  /** whether an effect remembers level (a compressor, a limiter): at its defaults, a quiet tone (-40 dB) comes out
   * quieter just after a loud one (0 dB) than heard alone. Its own tone only is read (a DC blocker's settling is not
   * level kept) @param {MicroProg} prog @param {number} sr @param {number} bpm @param {number} most */
  function remembers(prog, sr, bpm, most) {
    const k = Array.from({ length: MC.NKNOB }, (_, i) => { const dv = prog.defaults?.[i]; return dv != null ? Math.min(100, Math.max(0, +dv)) : 50; });
    const lag = MC.lateSamples(prog, k, sr), seg = Math.round(0.03 * sr), w = 2 * Math.PI / 16, inc = bpm / (15 * sr);
    /** the tone's level out over a quiet stretch's start, 2 to 12 ms in, after a first stretch at level a @param {number} a */
    const quiet = a => {
      const n = Math.min(most, 2 * seg + lag), x = new Float32Array(n);
      for (let i = 0; i < n; ++i) x[i] = (i < seg ? a : 0.01) * Math.sin(w * i);
      const m = MC.machine(prog, sr), L = new Float32Array(n);
      for (let i = 0; i < n; i += 1024) { const e = Math.min(n, i + 1024), out = m.run(x.subarray(i, e), x.subarray(i, e), k, bpm, inc * i, inc); for (let j = i; j < e; ++j) L[j] = ((out.L[j - i] ?? 0) + (out.R[j - i] ?? 0)) / 2; }
      let re = 0, im = 0; const a0 = seg + Math.round(0.002 * sr) + lag, a1 = Math.min(n, seg + Math.round(0.012 * sr) + lag);
      for (let i = a0; i < a1; ++i) { const li = L[i] ?? 0, v = Number.isFinite(li) ? li : 0; re += v * Math.cos(w * i); im += v * Math.sin(w * i); }
      return Math.hypot(re, im);
    };
    const alone = quiet(0.01), after = quiet(1);
    return alone > 1e-9 && after < alone * Math.pow(10, -3 / 20); // (3 dB quieter, or more)
  }
  /** @type {Partial<Record<PictureKind, number>>} */ const SR_OF = { taps: 8000, response: 32000, transfer: 16000, cycle: 4000, field: 8000, harmonics: 44100 };
  /** a cycle's period in beats: given, else a width handle's control in beats or Hz, else 0 (found from the gain)
   * @param {EffectFace | null} face @param {number[]} k @param {number} bpm @param {number} [given] */
  function periodOf(face, k, bpm, given) {
    if (given != null && +given > 0) return +given;
    const h = face && face.picture && face.picture.kind === 'cycle' ? face.picture.handles.find(q => q.role === 'width') : null, c = h && face ? face.controls[h.k] : null;
    if (!h || !c) return 0;
    const v = window.S88Spl.controlNumber(c, (k[h.k] ?? 50) / 100);
    return /^beats?$/i.test(c.unit) && v > 0 ? v : c.unit === 'Hz' && v > 0 ? bpm / 60 / v : 0;
  }
  /** @param {Float32Array} L @param {Float32Array} R @param {number} a @param {number} b the mean square of both sides over [a, b) */
  const power = (L, R, a, b) => { let s = 0; for (let i = Math.max(0, a); i < Math.min(b, L.length); ++i) { const li = L[i] ?? 0, ri = R[i] ?? 0; s += li * li + ri * ri; } return s / 2; };
  /** @typedef {{ render: (inL: Float32Array, inR?: Float32Array) => { L: Float32Array, R: Float32Array }, sr: number, spb: number, beats: number, period: number, most: number, lag: number, memory: boolean }} ProbeRun */
  /** a complex FFT in place, radix 2 (re and im a power of two long) @param {Float64Array} re @param {Float64Array} im */
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; ++i) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i] ?? 0; re[i] = re[j] ?? 0; re[j] = t; t = im[i] ?? 0; im[i] = im[j] ?? 0; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let j = 0; j < len / 2; ++j) {
          const u = i + j, v = u + len / 2, rv = re[v] ?? 0, iv = im[v] ?? 0, ru = re[u] ?? 0, iu = im[u] ?? 0;
          const tr = rv * cr - iv * ci, ti = rv * ci + iv * cr;
          re[v] = ru - tr; im[v] = iu - ti; re[u] = ru + tr; im[u] = iu + ti;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }
  /** a noise, the same every time (a centred signal of every frequency) @param {number} n @param {number} a its peak */
  const noise = (n, a) => { const x = new Float32Array(n); let s = 0x2545f491; for (let i = 0; i < n; ++i) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; x[i] = a * (s / 2147483648 - 1); } return x; };
  /** @type {Partial<Record<PictureKind, (p: ProbeRun) => ProbeMeasure>>} */
  const MEASURE = {
    taps: ({ render, spb, beats }) => {
      // (a quarter beat past the window: a tap on its very end, as a delay of the whole window, still peaks inside)
      const A = 0.5, W = Math.round(beats * spb), N = Math.round((beats + 0.25) * spb), x = new Float32Array(N); x[0] = A;
      const { L, R } = render(x), hop = Math.max(1, Math.round(spb / 32)), n = Math.floor(L.length / hop) + 1;
      // frames a 32nd of a beat, each round its own beat place
      const E = Array.from({ length: n }, (_, j) => power(L, R, Math.round(j * hop - hop / 2), Math.round(j * hop + hop / 2)));
      const lv = (/** @type {number} */ e) => Math.sqrt(e) / A;
      /** @type {{ t: number, level: number, tone: number }[]} */ const taps = [];
      let low = Infinity;
      for (let j = 0; j < n && taps.length < 32; ++j) {
        const ej = E[j] ?? 0;
        low = Math.min(low, ej);
        if (!(ej > (j ? (E[j - 1] ?? 0) : 0) && ej >= (j + 1 < n ? (E[j + 1] ?? 0) : 0))) continue;
        const a = Math.round((j - 1.5) * hop), b = Math.round((j + 1.5) * hop), e3 = power(L, R, a, b);
        if (lv(e3) < 0.003 || (taps.length && ej < 4 * low)) continue;
        let at = 0, d = 0;
        for (let i = Math.max(1, a); i < Math.min(b, L.length); ++i) {
          const li = L[i] ?? 0, ri = R[i] ?? 0, lp = L[i - 1] ?? 0, rp = R[i - 1] ?? 0;
          const w = li * li + ri * ri; at += w * i; d += ((li - lp) ** 2 + (ri - rp) ** 2) / 2;
        }
        if (a <= 0) { const l0 = L[0] ?? 0, r0 = R[0] ?? 0; d += (l0 * l0 + r0 * r0) / 2; }
        const t = at / Math.max(1e-30, 2 * e3) / spb;
        if (t <= beats + 1 / 16) taps.push({ t, level: Math.min(4, lv(e3)), tone: Math.min(1, Math.max(0, d / Math.max(1e-30, 2 * e3))) });
        low = Infinity;
      }
      const nw = Math.min(n, Math.floor(W / hop) + 1); // (the level along the window itself)
      const env = Array.from({ length: 128 }, (_, i) => { let m = 0; for (let j = Math.floor(i * nw / 128); j < Math.max(Math.floor(i * nw / 128) + 1, Math.floor((i + 1) * nw / 128)); ++j) m = Math.max(m, lv(E[Math.min(nw - 1, j)] ?? 0)); return Math.min(4, m); });
      return { beats: Math.min(L.length, W) / spb, taps, env, short: L.length < W };
    },
    response: ({ render, sr }) => {
      const A = 0.25, N = 4096, F = 16384, x = new Float32Array(N); x[0] = A;
      const { L, R } = render(x), top = Math.min(20000, sr * 0.45);
      const hz = Array.from({ length: 64 }, (_, i) => 20 * Math.pow(top / 20, i / 63));
      const re = new Float64Array(F), im = new Float64Array(F);
      for (let i = 0; i < L.length; ++i) re[i] = ((L[i] ?? 0) + (R[i] ?? 0)) / 2;
      fft(re, im);
      const bin = (/** @type {number} */ f) => f * F / sr, mag = (/** @type {number} */ b) => Math.hypot(re[b] ?? 0, im[b] ?? 0);
      // (each frequency the loudest its band holds, from halfway to the one below to halfway to the one above)
      const db = hz.map((f, i) => {
        const lo = i ? Math.sqrt((hz[i - 1] ?? f) * f) : f, hi = i < 63 ? Math.sqrt((hz[i + 1] ?? f) * f) : f;
        let m = mag(Math.min(F / 2, Math.round(bin(f))));
        for (let b = Math.ceil(bin(lo)); b <= Math.min(F / 2, Math.floor(bin(hi))); ++b) m = Math.max(m, mag(b));
        return Math.max(-96, Math.min(48, 20 * Math.log10(Math.max(1e-6, m / A))));
      });
      return { hz, db, short: L.length < N };
    },
    transfer: ({ render, sr, lag, memory }) => {
      if (!memory) {
        // (up and down again: a filter in the effect lags a little, one way and then the other)
        const pre = 256, ramp = 2048, both = 2 * ramp, N = pre + both + lag + 64, x = new Float32Array(N);
        for (let i = 0; i < N; ++i) x[i] = i < pre ? -0.5 + 0.5 * Math.cos(Math.PI * i / pre) : Math.max(-1, 1 - 2 * Math.abs(i - pre - ramp + 0.5) / (ramp - 0.5));
        const { L, R } = render(x), sum = new Float64Array(65), cnt = new Float64Array(65);
        for (let i = pre; i < pre + both && i + lag < L.length; ++i) { const b = Math.round(((x[i] ?? 0) + 1) * 32); sum[b] = (sum[b] ?? 0) + ((L[i + lag] ?? 0) + (R[i + lag] ?? 0)) / 2; cnt[b] = (cnt[b] ?? 0) + 1; }
        const xs = Array.from({ length: 65 }, (_, i) => -1 + i / 32), y = xs.map((_, i) => { const ci = cnt[i] ?? 0; return ci ? (sum[i] ?? 0) / ci : 0; });
        for (let i = 1; i < 65; ++i) if (!cnt[i]) y[i] = y[i - 1] ?? 0; // (cut short: the last point measured held)
        return { x: xs, y, short: L.length < pre + both + lag };
      }
      // a level-against-level curve, in dB: steady tones (a sixteenth of the rate) stepping up 2 dB at a time from -60 dB,
      // each held 30 ms and read over its last half
      const steps = 31, hold = Math.round(0.03 * sr), M = steps * hold + lag + 64, s = new Float32Array(M), w = 2 * Math.PI / 16;
      for (let i = 0; i < M; ++i) s[i] = Math.pow(10, (-60 + 2 * Math.min(steps - 1, Math.floor(i / hold))) / 20) * Math.sin(w * i);
      const { L, R } = render(s), dbx = Array.from({ length: steps }, (_, i) => -60 + 2 * i);
      const dby = dbx.map((_, j) => { let e = 0, c = 0; for (let i = j * hold + (hold >> 1) + lag; i < (j + 1) * hold + lag && i < L.length; ++i) { const li = L[i] ?? 0, ri = R[i] ?? 0; e += (li * li + ri * ri) / 2; ++c; }
        return c ? Math.max(-96, Math.min(48, 10 * Math.log10(Math.max(1e-12, 2 * e / c)))) : NaN; });
      for (let i = 0; i < steps; ++i) if (Number.isNaN(dby[i])) dby[i] = i ? (dby[i - 1] ?? -96) : -96;
      return { x: dbx, y: dby, scale: 'db', short: L.length < steps * hold + lag };
    },
    // one low note in at half the full level, ten whole turns of it: how loud each of its harmonics comes out, in dB
    harmonics: ({ render, sr, lag }) => {
      const N = 4096, TURNS = 10, A = 0.5, settle = 2048 + lag, x = new Float32Array(settle + N), w = 2 * Math.PI * TURNS / N;
      for (let i = 0; i < x.length; ++i) x[i] = A * Math.sin(w * i);
      const { L, R } = render(x), re = new Float64Array(N), im = new Float64Array(N);
      for (let i = 0; i < N; ++i) re[i] = ((L[settle + i] || 0) + (R[settle + i] || 0)) / 2;
      fft(re, im);
      const count = Math.floor(Math.min(20000, sr * 0.45) * N / sr / TURNS);
      const db = Array.from({ length: count }, (_, i) => Math.max(-120, 20 * Math.log10(Math.hypot(re[(i + 1) * TURNS] ?? 0, im[(i + 1) * TURNS] ?? 0) * 2 / N + 1e-9)));
      return { base: TURNS * sr / N, came: 20 * Math.log10(A), db, short: L.length < x.length };
    },
    cycle: ({ render, sr, spb, period, most }) => {
      const hz = 200, fr = Math.round(sr / hz); // (a frame a period of the tone)
      /** @param {number} beats */
      const gains = beats => {
        const N = Math.round(beats * spb), x = new Float32Array(N);
        for (let i = 0; i < N; ++i) x[i] = 0.5 * Math.sin(2 * Math.PI * hz * i / sr);
        const { L, R } = render(x), n = Math.floor(L.length / fr), rin = 0.5 / Math.SQRT2;
        const gl = new Float64Array(n), gr = new Float64Array(n);
        for (let j = 0; j < n; ++j) { let a = 0, b = 0; for (let i = j * fr; i < (j + 1) * fr; ++i) { const li = L[i] ?? 0, ri = R[i] ?? 0; a += li * li; b += ri * ri; } gl[j] = Math.sqrt(a / fr) / rin; gr[j] = Math.sqrt(b / fr) / rin; }
        return { gl, gr, n };
      };
      // (a given period: three of it, so one whole period follows the effect's start; at most 16 beats)
      const want = period > 0 ? Math.min(16, Math.max(1, 3 * period)) : 8;
      let g = gains(want), P = period > 0 ? period * spb / fr : found(g);
      if (!P && period <= 0 && most > 4 * spb) { g = gains(16); P = found(g); }
      const flat = !P; if (!P) P = Math.min(g.n, spb / fr); // (no movement found: a beat of it, flat)
      // the last whole period, in phase with the song, that starts once the effect sounds (a delay is silent at first)
      let loud = 0; for (let j = 0; j < g.n; ++j) loud = Math.max(loud, (g.gl[j] ?? 0) + (g.gr[j] ?? 0));
      const woke = Math.max(0, g.gl.findIndex((v, j) => v + (g.gr[j] ?? 0) > 0.1 * loud));
      let start = Math.max(0, Math.floor((g.n - P) / P) * P);
      if (start < woke) start = g.n - P >= woke ? g.n - P : woke; // (none whole in phase after it: the last period; a run too short for one: from the start of the sound)
      /** @param {Float64Array} s */
      const one = s => Array.from({ length: 128 }, (_, i) => { const q = Math.min(g.n - 1, start + i * P / 128), a = Math.floor(q), f = q - a, sa = s[a] ?? 0; return a + 1 < g.n ? sa * (1 - f) + (s[a + 1] ?? 0) * f : sa; });
      const left = one(g.gl), right = one(g.gr);
      return { beats: P * fr / spb, gain: left.map((v, i) => (v + (right[i] ?? 0)) / 2), left, right, flat, short: g.n * fr < want * spb - fr };
    },
    field: ({ render, sr }) => {
      const S = Math.round(0.05 * sr), W = Math.round(0.04 * sr), N = S + W, x = noise(N, 0.5);
      const { L, R } = render(x);
      let ll = 0, rr = 0, lr = 0, xx = 0;
      for (let i = S; i < Math.min(N, L.length); ++i) { const li = L[i] ?? 0, ri = R[i] ?? 0, xi = x[i] ?? 0; ll += li * li; rr += ri * ri; lr += li * ri; xx += xi * xi; }
      const left = Math.sqrt(ll / Math.max(1e-30, xx)), right = Math.sqrt(rr / Math.max(1e-30, xx));
      const corr = ll > 1e-12 && rr > 1e-12 ? lr / Math.sqrt(ll * rr) : 1;
      return { left, right, pan: left + right > 1e-6 ? (right - left) / (right + left) : 0, width: Math.min(1, Math.max(0, (1 - corr) / 2)), short: L.length < N };
    },
  };
  /** the period of a gain that moves, in frames, by its autocorrelation (0: none found) @param {{ gl: Float64Array, gr: Float64Array, n: number }} g */
  function found(g) {
    let most = 0; // (the longest of the sides' and their sum's: a pan's sum turns twice a trip)
    for (const s of [g.gl, g.gr, g.gl.map((v, i) => v + (g.gr[i] ?? 0))]) {
      let best = 0;
      const n = g.n, m = s.reduce((a, b) => a + b, 0) / Math.max(1, n), d = s.map(v => v - m), vv = d.reduce((a, b) => a + b * b, 0) / Math.max(1, n);
      if (!(vv > 1e-6)) continue;
      const ac = (/** @type {number} */ q) => { let a = 0; for (let i = 0; i + q < n; ++i) a += (d[i] ?? 0) * (d[i + q] ?? 0); return a / (n - q) / vv; };
      let dipped = false, prev = 1;
      for (let q = 2; q <= 0.6 * n; ++q) {
        const r = ac(q);
        if (r < 0) dipped = true;
        if (dipped && r > 0.5 && r >= prev && r >= ac(q + 1)) { const a = ac(q - 1), c = ac(q + 1), den = a - 2 * r + c; best = q + (den < 0 ? 0.5 * (a - c) / den : 0); break; }
        prev = r;
      }
      most = Math.max(most, best);
    }
    return most;
  }

  /** a script's first effect block read (its lines found as SPL finds them), or an Error at its line @param {string} src @param {boolean} [alone] @param {{ lib?: (n: string) => string | null }} [opts] */
  function from(src,alone=false,opts) {
    const ls = String(src).split('\n'), i = ls.findIndex(l => /^\s*effect\s+\S/.test(l));
    const headLine = i >= 0 ? ls[i] : undefined;
    if (i < 0 || headLine === undefined) throw bad(0, 'There is no effect');
    const m = /^\s*effect\s+(?:"([^"]*)"|([A-Za-z_][A-Za-z0-9_]*))\s*(#.*)?$/.exec(headLine);
    const effName = m ? (m[1] != null ? m[1] : m[2]) : undefined;
    if (!m || effName == null) throw bad(i + 1, 'It is written effect "NAME"');
    // Collect any top-level `use "lib" [as alias]` lines before the effect block
    /** @type {{ path: string, alias: string | null, line: number }[]} */ const headerImports = [];
    for (let k = 0; k < i; ++k) {
      const um = /^\s*use\s+"([^"]+)"(?:\s+as\s+([A-Za-z_][A-Za-z0-9_]*))?\s*(?:#.*)?$/.exec(ls[k] ?? '');
      if (um && um[1]) headerImports.push({ path: um[1], alias: um[2] || null, line: k + 1 });
    }
    /** @type {{ line: number, text: string }[]} */ const lines = []; let depth = 0, n = i + 1;
    for (; n < ls.length; ++n) {
      const ln = ls[n] ?? '';
      const ends = ENDS.test(ln);
      if (ends && depth === 0) break;
      if (ends) --depth; else if (OPENS.test(ln)) ++depth;
      lines.push({ line: n + 1, text: ln });
    }
    if (n >= ls.length) throw bad(i + 1, 'This effect has no end');
    if (alone && ls.some((s,k)=>(k<i || k>n) && !/^\s*(?:#|$|use\s+")/.test(s))) throw bad(i+1,'Preview one effect on its own.');
    let a = i; while (a > 0 && /^\s*#/.test(ls[a - 1] ?? '')) --a; // (the comments just above it, as SPL keeps them)
    return read(effName, lines, i + 1, ls.slice(a, n + 1).map(l => l.replace(/\s+$/, '')).join('\n'), { lib: opts?.lib, imports: headerImports });
  }

  /** @type {Omit<S88EffectApi, 'probe'>} */
  const effectApi = { signatures, validControl, panelControl, FNS, READS, read, from, reference, sheet, PICTURES, DRAWN, ROLES, FAMILIES, LIVE, ssaOptimize, setLibResolver: (/** @type {((n: string) => string | null) | null} */ fn) => { libResolver = fn; } };
  Reflect.set(window, 'S88Effect', Object.assign(effectApi, { probe }));
  // SPL's block: effect NAME ... end, its body SPL
  if (window.S88Spl && window.S88Spl.block) window.S88Spl.block('effect', {
    nests: true,
    vocabulary: () => ({ names: IO.concat(SIDE, TRACK, LOOK, Object.keys(READS)), funcs: Object.keys(FNS).concat(chipOps),
      words: ['about', 'knob', 'line', 'state', 'drawing', 'faceplate', 'meter', 'signal', 'scope', 'picture', 'beside', 'handle', ...PICTURES, ...DRAWN, ...ROLES, 'native', 'family', ...FAMILIES, 'main', 'live', ...LIVE, 'listen', 'preset', 'input', 'optional', 'lookahead', 'automation', 'control', 'mark', 'cube', 'switch', 'group', 'let', 'if', 'else', 'repeat', 'for', 'in', 'stereo', 'def', 'return', 'oversample', 'end'] }),
    read: (/** @type {SplTok[]} */ head, /** @type {{ line: number, text: string }[]} */ lines, /** @type {number} */ line, /** @type {string} */ text, /** @type {{ path: string, alias: string | null, line: number }[] | undefined} */ imports) => {
      const h0 = head[0];
      if (head.length !== 1 || !h0 || (h0.t === 'id' && h0.v.includes('.'))) throw bad(line, 'It is written effect "NAME"');
      return { lib: 'effects', calls: [['effect_build', read(String(h0.v ?? ''), lines, line, text, imports ? { imports } : undefined).prog]] };
    },
  });
})();

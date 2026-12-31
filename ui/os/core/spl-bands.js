// DSP-88 vector operations for SPL effects. A named bank is immutable.
// The allocator recycles its vector register only after its last reader.
'use strict';
/**
 * @param {{emit:(op:string,d:number,a?:number,b?:number,imm?:number)=>number,
 * alloc:()=>number, bank:(size:number,name:string)=>number,
 * constant:(value:number)=>number, init:number[], fail:(message:string)=>Error}} ctx
 */
function splBandCompiler({emit,alloc,bank,constant,init,fail}) {
  const MC=window.S88Micro;
  /** @typedef {{id:number,count:number,config:number,mode:number,pan?:number}} Bands
   * @typedef {{k:'var',n:string}} BandVarExpr
   * @typedef {{k:'call',f:string,args:BandExpr[]}} BandCallExpr
   * @typedef {BandVarExpr | BandCallExpr | {k:string}} BandExpr */
  /** @type {Map<string,Bands>} */ const names=new Map();
  let mixed=false;
  const vectorOps=['bands','keyBands','rotateBands','bandLevels','multiplyBands'];
  /** @param {BandExpr | undefined} arg */
  function lookup(arg) {
    const v=arg?.k==='var' && 'n' in arg && names.get(arg.n);
    if (!v) throw fail('Use the name of an earlier band bank.');
    return v;
  }
  /** @param {BandCallExpr} call @param {number} count */
  function arity(call,count) {
    if (call.args.length!==count) throw fail(call.f+' takes '+count+' arguments.');
  }
  // B2 holds the analysis signal. B3..B5 are scratch until VMIX.
  /** @param {BandExpr | undefined} fallback @param {(e:BandExpr)=>number} scalar */
  function carrier(fallback,scalar) {
    if (!fallback || fallback.k!=='call' || !('f' in fallback) || !['levelled','sawPair'].includes(fallback.f))
      throw fail('Choose a fallback for Input B. Try levelled(50, 0.01, 0.08) or sawPair(45, 1.0046, 0.4, 0.09).');
    arity(fallback,fallback.f==='levelled'?3:4);
    const [a,b,c,d]=fallback.args.map(scalar);
    if (a===undefined || b===undefined || c===undefined) throw fail('Invalid fallback arguments.');
    if (fallback.f==='levelled') {
      const env=bank(3,'levelled');
      emit('KDIV',env+1,constant(1000),a);
      emit('KDIV',env+1,env+1,4);
      emit('KMOV',env+2,env+1);
      emit('BABS',3,2);
      emit('BENV',3,3,env,0);
      emit('BADDK',3,3,b);
      emit('BDIV',3,2,3);
      emit('BMULK',3,3,c);
    } else {
      if (d===undefined) throw fail('Invalid sawPair arguments.');
      const note=emit('KNOTE',alloc(),0,0,2);
      emit('KIFNEG',note,a);
      const semis=emit('KADDI',alloc(),note,0,-69);
      const octaves=emit('KMULI',alloc(),semis,0,1/12);
      const ratio=emit('KFN',alloc(),octaves,0,1);
      const v1=bank(5,'sawPair'), v2=bank(5,'sawPair');
      emit('KMULI',v1+3,ratio,0,440);
      emit('KMUL',v2+3,ratio,emit('KMULI',alloc(),b,0,440));
      emit('BSET',5,0,0,0);
      /** @type {[number, number][]} */
      const pairs=[[3,v1],[4,v2]];
      for (const [out,v] of pairs) emit('BVCO',out,5,v,5*(16+256+4096));
      emit('BADD',3,3,4);
      const seed=bank(1,'noise');
      init[seed]=0x5eed;
      emit('BNOISE',4,seed);
      emit('BMULK',4,4,c);
      emit('BADD',3,3,4);
      emit('BMULK',3,3,d);
    }
    emit('BSIDE',4,0,0,1);
    emit('BSIDE',5,0,0,0);
    emit('BSEL',3,5,3,4);
  }
  /** @param {string} name @param {BandCallExpr} e @param {(e:BandExpr)=>number} scalar @param {(e:BandExpr)=>number} literal */
  function define(name,e,scalar,literal) {
    if (mixed) throw fail('Define the band banks before mixBands.');
    const id=names.size, args=e.args;
    if (e.f==='bands') {
      arity(e,5);
      const a0=args[0], a4=args[4];
      if (!a0 || !a4) throw fail('bands takes 5 arguments.');
      const count=literal(a0), stages=literal(a4);
      if (!Number.isInteger(count) || count<1 || count>MC.NLANE || ![1,2].includes(stages))
        throw fail('Use bands(count, lowHz, highHz, Q, stages) with 1 to 32 bands and 1 or 2 stages.');
      const config=bank(3,'bands'), mode=count+64*(stages-1);
      for (let i=0;i<3;i++) { const ai=args[i+1]; if (ai) emit('KMOV',config+i,scalar(ai)); }
      if (!id) { emit('BADD',2,0,1); emit('BMULI',2,2,0,0.5); }
      emit('VBANK',id,2,config,mode);
      names.set(name,{id,count,config,mode});
      return;
    }
    arity(e,e.f==='bandLevels'?3:2);
    const {id:source,count,config,mode}=lookup(args[0]);
    if (e.f==='keyBands') {
      carrier(args[1],scalar);
      emit('VBANK',id,3,config,mode);
    } else if (e.f==='rotateBands') {
      const a1=args[1]; if (!a1) throw fail('rotateBands takes 2 arguments.');
      emit('VROT',id,source,scalar(a1));
    } else if (e.f==='bandLevels') {
      const env=bank(2,'bandLevels');
      for (let i=0;i<2;i++) {
        const ai=args[i+1]; if (!ai) throw fail('bandLevels takes 3 arguments.');
        const ms=scalar(ai);
        const seconds=emit('KMULI',alloc(),ms,0,0.001);
        const samples=emit('KMUL',alloc(),seconds,4);
        emit('KDIV',env+i,constant(1),emit('KMAX',alloc(),samples,constant(1)));
      }
      emit('VENV',id,source,env);
    } else {
      const other=lookup(args[1]);
      if (other.count!==count) throw fail('Multiply banks with the same number of bands.');
      emit('VMUL',id,source,other.id);
    }
    names.set(name,{id,count,config,mode});
  }
  /** @param {BandCallExpr} e @param {(e:BandExpr)=>number} scalar @param {number} filter */
  function mix(e,scalar,filter) {
    if (mixed) throw fail('Use mixBands once.');
    if (![3,5].includes(e.args.length)) throw fail('Use mixBands(bank, mix, gain) or add a high-pass frequency and level.');
    const v=lookup(e.args[0]);
    const [amount,gain,hz,level]=e.args.slice(1).map(scalar);
    if (amount===undefined || gain===undefined) throw fail('Use mixBands(bank, mix, gain).');
    emit('VMIX',3,v.id,v.pan??bank(v.count,'mixBands'),1);
    const wet=emit('KMUL',alloc(),amount,gain);
    const dry=emit('KSUB',alloc(),constant(1),amount);
    if (hz!=null && level!=null) {
      emit('QHP',filter,hz,0,0.7);
      emit('BQ',5,2,filter,0);
      emit('BMULK',5,5,emit('KMUL',alloc(),amount,level));
    }
    for (const ch of [0,1]) {
      emit('BMULK',3+ch,3+ch,wet);
      if (hz!=null) emit('BADD',3+ch,3+ch,5);
      emit('BMULK',ch,ch,dry);
      emit('BADD',ch,ch,3+ch);
    }
    mixed=true;
  }
  /** @param {(number|string)[][]} code @param {number[]} lines @param {(at:number,msg:string)=>Error} bad */
  function finish(code,lines,bad) {
    if (!names.size) return;
    if (!mixed) throw fail('Send a bank to the output with mixBands(bank, mix, gain).');
    /** @type {Map<string | number, number>} */
    const last=new Map();
    /** @type {Map<string | number, number>} */
    const slots=new Map();
    const free=Array.from({length:MC.NVEC},(_,i)=>MC.NVEC-1-i);
    const sources=(/** @type {string|number} */ op)=>op==='VMUL'?[2,3]:op==='VBANK'?[]:[2];
    code.forEach((c,i)=>{
      const op=c[0];
      if (op!==undefined && String(op).startsWith('V')) for (const k of sources(op)) { const src=c[k]; if (src!==undefined) last.set(src,i); }
    });
    code.forEach((c,i)=>{
      const op=c[0];
      if (op===undefined || !String(op).startsWith('V')) return;
      /** @type {Set<number>} */
      const dying=new Set();
      for (const k of sources(op)) {
        const src=c[k]; if (src===undefined) continue;
        const sl=slots.get(src);
        if (sl!==undefined) {
          if (last.get(src)===i) dying.add(sl);
          c[k]=sl;
        }
      }
      // Rotation cannot read and write the same physical register.
      if (op!=='VROT') free.push(...dying);
      if (op!=='VMIX') {
        const slot=free.pop();
        if (slot==null) throw bad(lines[i]??0,'DSP-88 holds four live banks. Combine two before opening another.');
        const dst=c[1];
        if (dst!==undefined) {
          slots.set(dst,slot);
          if (!last.has(dst)) free.push(slot);
        }
        c[1]=slot;
      }
      if (op==='VROT') free.push(...dying);
    });
  }
  return {define,lookup,mix,finish,vectorOps,get mixed(){return mixed;}};
}
window.S88SplBands=splBandCompiler;

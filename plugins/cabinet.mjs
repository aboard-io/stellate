// A panel adds control instructions, never sound generators. Registers can
// move, so carry each generator's initial state along in signal order.
/** @typedef {[string,number,number,number,number]} Instruction */
/** @param {BakeSong} song */
function wave(song) {
  const rack=song.micro[0];
  if(!rack) throw Error('Missing cabinet');
  /** @type {{init:number[],code:Instruction[]}} */
  const program=Reflect.get(rack,'wave');
  return program;
}

/** @param {Instruction[]} code */
function generators(code) {
  return code.flatMap(([op,,a,b])=>op==='BNOISE' || op==='BDRIFT'?
    [{op,at:op==='BNOISE'?a:b}]:[]);
}

/** @param {BakeSong} original @param {BakeSong} song @param {BakePanel[]} knobs */
export function cabinet(original,song,knobs) {
  const before=wave(original), live=wave(song);
  const source=generators(before.code), target=generators(live.code);
  if(source.length!==target.length) throw Error('Cabinet generators changed');
  for(const [i,to] of target.entries()) {
    const from=source[i];
    if(!from || from.op!==to.op) throw Error('Cabinet order changed');
    live.init[to.at]=Number(before.init[from.at]);
  }

  // Read the live input as displacement from home. This reproduces the
  // original constant exactly, even for a logarithmic dial whose inverse
  // cannot be represented as a normalized float. K128..139 are rack inputs.
  const rack=Reflect.get(song.tracks[0].patch,'rack');
  for(const p of knobs) {
    const input=128+p.slot;
    const index=live.code.findIndex(([op,,a,b])=>
      (op==='KMULI' && a===input) || (op==='KPOW' && b===input));
    const first=live.code[index], second=live.code[index+1];
    const log=first?.[0]==='KPOW';
    if(!first || !second || second[0]!== (log?'KMULI':'KADDI') ||
       second[1]!==first[1] || second[2]!==first[1]) throw Error('Cannot bind '+p.key);
    const dest=first[1], value=p.value/(p.scale||1);
    const start=log?Math.log(value/second[4])/Math.log(p.max/p.min):(value-second[4])/first[4];
    rack[p.slot]=start*100;
    const home=Math.fround(Math.fround(rack[p.slot])/100);
    live.code.splice(index,0,['KADDI',dest,input,0,-home]);
    if(log) first[3]=dest;
    else first[2]=dest;
    second[4]=value;
  }
}

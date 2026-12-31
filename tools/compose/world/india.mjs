// Cents here are choices for these two performances. The scale degree
// names and ascending/descending vocabularies come from the theory shelf.
// The tonic, major third and fifth are held near the ratios 1, 5/4, 3/2.
/** @param {(t: number, s: number, d: number, l: number, v?: number) => void} note @param {number} track @param {number} bar @param {[number | null, number, number?][]} phrase @param {number} force @param {number} [gate] */
function play(note,track,bar,phrase,force,gate=.94){
  let s=0;
  for(const [d,l,accent=0] of phrase){
    if(d!==null) note(track,bar*16+s,d,l*gate,force+accent+(s%4===0?5:0));
    s+=l;
  }
  if(s>16)throw Error('Phrase exceeds bar '+bar);
}

const yaman={
  id:'yaman', title:'First Lamps', scale:'north-india/yaman', tonic:60,
  bpm:90, bars:16, cents:[0,204,386,590,702,884,1088],
  parts:[['Sitar',74,-8],['Sarangi',60,17],['Harmonium',37,-18],['World kit',65,4]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    // Low Ni rising past Sa to Re and Ga, echoed by the bow. The final
    // turn is repeated three times and lands on Sa with the low drum.
    /** @type {[number, [number | null, number, number?][]][]} */
    const lines=[
      [0,[[-1,3],[1,2],[2,7,9],[1,1],[2,3]]],
      [0,[[3,2],[2,4],[1,2],[-1,2],[0,5]]],
      [1,[[null,1],[-1,3],[1,3],[2,6],[3,2],[2,1]]],
      [1,[[4,4],[3,2],[2,2],[1,3],[0,4]]],
      [0,[[-1,2],[1,1],[2,4],[3,1],[5,3],[4,1],[3,2],[2,2]]],
      [0,[[3,1],[4,1],[5,2],[6,4],[5,2],[4,2],[3,1],[2,3]]],
      [1,[[2,3],[3,1],[5,3],[6,1],[7,5],[6,2]]],
      [0,[[6,1],[7,1],[8,2],[7,3],[6,1],[5,2],[4,1],[3,1],[2,4]]],
      [1,[[7,4],[6,2],[5,2],[4,3],[3,1],[2,4]]],
      [0,[[2,1],[3,1],[5,2],[6,1],[7,1],[8,2],[9,4,7],[8,1],[7,3]]],
      [0,[[6,1],[8,1],[7,2],[6,1],[5,1],[4,2],[3,1],[5,1],[4,2],[3,1],[2,3]]],
      [1,[[3,2],[2,3],[1,1],[2,2],[1,3],[-1,2],[0,3]]],
      [0,[[-1,1],[1,1],[2,2],[3,1],[5,1],[6,2],[5,1],[4,1],[3,1],[2,1],[1,1],[2,3]]],
      [1,[[4,4],[3,3],[2,3]]],
      [0,[[2,1],[1,1],[-1,2],[2,1],[1,1],[-1,2],[2,1],[1,1],[-1,2],[0,4,13]]],
      [1,[[0,12,-6]]]
    ];
    for(const [b,[track,phrase]] of lines.entries()){
      play(note,track,b,phrase,b<4?78:b<9?84:91,track ? .99 : .94);
      note(2,b*16,-7,b===15?12:15.8,61);
      if(b%2===0)note(2,b*16+3,-3,11.8,52);
      if(track===1)note(0,b*16+12,-3,3.8,59);
      if(b<4||b===15)continue;
      // Four groups of four beats, with a lighter third group.
      for(let i=0;i<4;i++){
        const at=b*16+i*4;
        if(b%4!==2&&(i!==3||b%4===3))drum(3,at,7,i?77:93);
        drum(3,at,6,i===0?97:77);
        if((i+b)%3===0)drum(3,at+2,6,52);
        if(b%4===3&&i===3)drum(3,at+3,6,66);
      }
    }
    note(0,240,0,13,95);
    drum(3,240,7,104);
  }
};

const hamsadhwani={
  id:'hamsadhwani', title:'Wingbeats', scale:'south-india/hamsadhwani', tonic:62,
  bpm:116,bars:16,cents:[0,204,386,702,1088],
  parts:[['Flute',68,-12],['Violin',68,14],['Mridangam kit',66,0]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    // Eight beats over two bars. Flute calls, violin answers, then both
    // converge in octaves on a threefold cadence.
    /** @type {[number | null, number, number?][][]} */
    /** @type {[number | null, number][]} */
    const motif = [[4,1],[3,1],[2,1],[1,2]];
    /** @type {[number | null, number, number?][][]} */
    const lines=[
      [[0,2],[1,1],[2,3],[1,1],[2,1],[3,2],[4,2],[5,4]],
      [[4,1],[5,1],[4,2],[3,3],[2,1],[1,2],[2,1],[1,1],[0,4]],
      [[0,2],[1,1],[2,3],[1,1],[2,1],[3,3],[4,1],[5,4]],
      [[6,2],[5,2],[4,1],[3,1],[2,2],[3,1],[2,1],[1,2],[0,3]],
      [[3,2],[4,2],[5,1],[6,1],[5,2],[4,1],[3,1],[4,2],[5,3]],
      [[6,1],[7,2],[6,1],[5,2],[4,2],[3,2],[4,1],[3,1],[2,4]],
      [[2,1],[3,1],[4,2],[5,1],[6,1],[7,2],[6,1],[5,1],[4,2],[5,4]],
      [[4,2],[3,1],[2,1],[3,2],[2,1],[1,1],[0,4]],
      [[0,1],[1,1],[2,1],[1,1],[2,1],[3,1],[4,1],[3,1],[4,1],[5,1],[6,1],[5,1],[7,4]],
      [[7,1],[6,1],[5,1],[6,1],[5,1],[4,1],[3,1],[4,1],[3,1],[2,1],[1,1],[2,1],[0,4]],
      [[1,2],[2,2],[3,1],[4,1],[5,2],[6,2],[7,2],[8,4]],
      [[7,1],[6,1],[5,2],[4,1],[3,1],[2,2],[1,1],[2,1],[1,2],[0,4]],
      [[0,2],[1,1],[2,3],[1,1],[2,1],[3,2],[4,2],[5,4]],
      [[6,2],[7,2],[6,1],[5,1],[4,2],[3,2],[4,2],[5,4]],
      [[null,1],...motif,...motif,...motif],
      [[0,12,14]]
    ];
    for(const [b,phrase] of lines.entries()){
      const t=[0,0,1,1,0,1,0,1,0,1,0,1,0,0,0,0][b] ?? 0;
      play(note,t,b,phrase,85+b%3*3,t ? .98 : .89);
      if(b>=12)play(note,1,b,phrase.map(([d=null,l=1])=>[d===null?null:d-5,l]),78);
      else if(b>=4)note(1-t,b*16,b%2?3:0,6,59);
      const pattern=b%2?[[0,7],[2,3],[4,1],[7,6],[8,0],[10,4],[12,2],[14,3],[15,6]]:
        [[0,0],[3,6],[4,1],[6,3],[8,5],[10,4],[12,0],[14,1]];
      for(const [s = 0, pad = 0] of pattern){
        if(b===15&&s>0)continue;
        drum(2,16*b+s,pad,s===0?106:s%4===0?88:65);
      }
    }
  }
};

export default [yaman,hamsadhwani];

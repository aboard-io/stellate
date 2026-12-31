// New studies using contemporary ensemble colours and illustrative intervals.
// Each hand on the gyil gets its own editable part.
const wood={
  id:'gyil',title:'Between Two Hands',scale:'west-africa/gyil',tonic:58,bpm:114,bars:16,
  cents:[0,218,485,709,967],
  parts:[['Left hand',75,-24,10,'Gyil, model'],['Right hand',57,24,10,'Gyil, model'],['World kit',61,0]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    for(let b=0;b<16;b++){
      const a=16*b,shift=[0,1,0,-1][b%4] ?? 0;
      const lower=[0,-2,0,-1,-3,0,-2], upper=[3,4,5,3,2,1,3];
      if(b===15){
        for(const [s = 0, d = 0] of [[0,5],[2,4],[3,3],[5,2],[7,1],[10,0]]){
          note(1,a+s,d,1.6,85);note(0,a+s,d-5,2.4,91);
        }
        drum(2,a+10,5,98);
        break;
      }
      [0,3,5,7,10,12,14].forEach((s,j)=>{
        const lowD = lower[j] ?? 0;
        note(0,a+s,lowD+shift,1.75,j%2?75:95);
        if(b>=4&&b<12&&j%3===0)note(0,a+s+.06,lowD+shift+5,1,64);
      });
      if(b!==0&&b!==8)[1,2,4,6,9,11,15].forEach((s,j)=>{
        const d=(upper[(j+(b>=8?2:0))%7] ?? 0)+shift;
        note(1,a+s+.08,d,.92,j===3?94:76);
      });
      if(b>=3){
        for(const s of [0,6,10])drum(2,a+s,5,s?81:107);
        if(b%4===3)for(const s of [12,13,15])drum(2,a+s,5,75);
      }
    }
  }
};
const bati={
  id:'bati',title:'After the Rain',scale:'ethiopia/bati',tonic:60,bpm:95,bars:14,
  cents:[0,386,498,702,1088],
  parts:[['Tenor sax',64,7],['Electric grand',55,-21],['Finger bass',65,0],['World kit',57,15]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    const arcs=[[0,1,2,3,2,1],[3,4,5,4,3,1],[3,5,6,5,4,3],[2,3,2,1,-1,0]];
    for(let b=0;b<14;b++){
      const a=16*b, root=[0,-2,-3,-2][b%4] ?? 0,end=b===13;
      const phrase=arcs[end?3:b%4] ?? [];
      if(b!==6&&b!==7)phrase.forEach((d,j)=>{
        const times=[0,2.6,3.4,5,9.6,11];
        const tAt = times[j] ?? 0;
        note(0,a+tAt,d,(times[j+1]??15.3)-tAt-.1,[87,62,71,98,83,86][j]);
      });
      else phrase.forEach((d,j)=>note(1,a+([0,2,3,6,9,11][j] ?? 0),d+5,1.7,86));
      for(const s of end?[0,11]:[0,6.6,12]){
        const low=end?0:root;
        for(const d of [low,low+3])note(1,a+s,d,2.3,67);
        note(2,a+s,low-10+(s===6.6?3:0),s===0?4:2,90);
      }
      if(b>0&&!end){
        for(const s of [0,6.6,10])drum(3,a+s,0,92);
        for(const s of [4,12])drum(3,a+s,1,81);
        for(const s of [2.6,6.6,10.6,14.6])drum(3,a+s,3,55);
      }
    }
  }
};
export default [wood,bati];

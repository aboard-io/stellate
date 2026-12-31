// Two original miniatures. The shelf gives example tunings. Individual
// bronze ensembles have their own intervals. Each octave here has five keys.
const java = {
  id:'java', title:'Lanterns on the Water', scale:'java/slendro-manyura',
  tonic:60, bpm:88, bars:16,
  parts:[['Saron',73,-10],['Saron',52,27],['Kenong',64,10],
    ['Gong ageng',69,0],['Kendang',57,-24]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void }} w */
  write({note}){
    // Four slow arcs. Each low punctuation anticipates the landing of the
    // high line. Clear the last few strokes for the gong to ring alone.
    const spine=[
      [1,2,1,0],[1,3,2,1],[2,3,5,3],[2,1,0,-1],
      [0,1,3,4],[5,6,5,4],[3,5,3,2],[3,2,0,1],
      [1,2,1,3],[4,3,5,6],[5,4,2,3],[1,2,1,0],
      [1,2,1,0],[1,3,2,1],[3,2,0,1],[0,-1,null,null]
    ];
    note(3,0,-6,13,75);
    for(const [b,row] of spine.entries()){
      const t=16*b;
      row.forEach((d,i)=>{
        if(d===null)return;
        const at=t+4*i;
        note(0,at,d,b===15&&i===1?9:3.6,[78,70,74,89][i]);
        const next=row[i+1]??spine[b+1]?.[0] ?? null;
        if(b>=2&&b<14&&next!==null){
          // The upper player doubles the pulse, then parts from it.
          if(b>=5&&b<12)note(1,at+.06,d+5,1.5,60+(i%2)*7);
          if(b>=5||i%2===0)
            note(1,at+2,d+5+Math.sign(next-d),1.7,i===3?73:54);
        }
      });
      if(b%2===1)note(2,t+(b===15?4:12),(row[b===15?1:3] ?? 0)-5,4,85);
      if(b%4===3)note(3,t+(b===15?4:12),-6,Math.min(12,256-t-(b===15?4:12)),96);
      if(b===0||b===15)continue;
      const hands=b%4===2?[0,5,8,10,14,15]:b%4===3?[2,6,9,12]:[2,8,14];
      hands.forEach((s,i)=>note(4,t+s,[0,1,3,2][i%4] ?? 0,.85,s===12?98:i%2?66:77));
    }
  }
};

const bali = {
  id:'bali', title:'Two Sparks', scale:'bali/selisir',
  tonic:62, bpm:132, bars:20,
  parts:[['Saron',62,-34],['Saron',61,34],['Saron',68,-4],
    ['Kenong',59,23],['Gong ageng',65,0],['Kendang',64,-17]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void }} w */
  write({note}){
    // Contrasting interlocks, a sudden stop and a return with hands exchanged.
    const cells=[
      [0,1,2,1,0,2,3,2,1,2,3,4,3,2,1,0],
      [3,4,3,2,3,4,5,4,3,2,3,4,5,4,3,2],
      [5,4,5,6,7,5,6,4,5,4,3,4,2,3,1,2],
      [0,2,1,3,2,4,3,5,4,2,3,1,0,1,2,3]
    ];
    const order=[0,0,1,3,0,1,2,3,2,1,2,0,1,0,3,2,0,2,1,0];
    for(const [b,id] of order.entries()){
      const t=b*16, cell=cells[id] ?? [], hush=b===12||b===13;
      const stop=b===11?9:b===19?1:16;
      if(b%4===0||b===19)note(4,t,-7,12,b===12?60:101);
      for(let j=0;j<stop;j++){
        const d=cell[j] ?? 0,strong=j%4===0;
        if(strong){
          note(2,t+j,d-5,b===19?12:3.25,hush?63:92);
          if(j===8||b===19)note(3,t+j,d-5,3.9,83);
        }
        if(hush){
          if(j%4===2)note(1,t+j,d+5,1.8,52);
          continue;
        }
        const hand=(j+(b>=14?1:0)+(j>=8&&id===2?1:0))%2;
        if(b>0||j%2===0)note(hand,t+j,d+5,b===19?11:.78,strong?95:j%2?69:77);
        if(b===19||(b===11&&j===8))note(1-hand,t+j,d,stop===1?11:1,103);
        if([0,3,6,8,12,14].includes(j)||b%4===3&&j===15)
          note(5,t+j,strong?0:j===15?3:1,.7,strong?100:69);
      }
    }
  }
};

export default [java,bali];

import required from '../required.cjs';
const { events } = required;
// A new setting of the opening turn and chorus of layali-bayati.cjs.
// The tenor sings one vowel. Leave gaps for the reeds and the horn.
export default [{
  id:'rai',title:'Night Bus to Oran',scale:'arab/bayati',tonic:50,bpm:112,bars:40,
  form:[['The call',4],['Verse',8],['Lift',4],['Refrain',8],['Break',4],['Last dance',8],['Home',4]],
  parts:[['Tenor',59,0,15,'Tenor, sung'],['Accordion',57,-18],['Trumpet',50,21,12],
    ['Oud',65,-12,6],['Qanun',52,22,9],['Bass',63,0,0,'Ladder bass'],
    ['World kit',68,9],['Club kit',69,0,0,'Club machine kit'],['Violin',50,-23,14]],
  /** @param {StudyWriter} writer */
  write({note,drum}){
    // [sixteenth, scale degree, length]. Resolve the neutral second by ear.
    /** @type {[number,number,number][][]} */
    const verse=[
      [[0,0,1.7],[2,2,2.3],[4.55,3,3.4],[9,4,.65],[9.8,3,1.5],[12,2,1.3],[14,3,1.7]],
      [[0,2,1.7],[2,1,2.1],[4.2,2,.65],[5,1,.7],[6,0,4.2]],
      [[.4,3,1.2],[2,4,3.7],[6,5,.85],[7,4,2.3],[10,3,4.4]],
      [[0,2,2.4],[3,1,2.7],[6,0,3.8]]
    ];
    /** @type {[number,number,number][][]} */
    const hook=[
      [[0,3,2.5],[3,3,.8],[4,4,1.6],[6,5,.8],[7,4,2.7],[10,3,1.7],[13,2,.85],[14,3,1.8]],
      [[0,2,1.7],[2,1,1.7],[4,2,.75],[5,1,.8],[6,0,4.7]],
      [[0,3,2.4],[3,3,.8],[4,4,1.8],[6,5,.83],[7,6,2.7],[10,5,.8],[11,4,.8],[12,3,3.4]],
      [[0,4,1.55],[2,3,1.8],[4,2,2.5],[7,1,2.7],[10,0,4.6]]
    ];
    for(let b=0;b<40;b++){
      const a=b*16,j=b%4,chorus=b>=16&&b<24||b>=28&&b<36, lift=b>=12&&b<16;
      const intro=b<4, air=b>=24&&b<28, end=b>=36;
      const line=required((chorus||lift||end?hook:verse)[j]);
      const hit=(/** @type {number} */ i,/** @type {number} */ s,/** @type {number} */ d,/** @type {number} */ l,/** @type {number} */ v)=>note(i,a+s,d,l,v);
      if(b===0||b===1||air&&j<2||end&&j<2){
        for(const [s,d,l] of line)hit(b===0||b===24?3:1,s,d+(b===0?0:7),l,90);
      }else{
        line.forEach(([s,d,l],i)=>{
          const turn=(b===22||b===34)&&s===7;
          if(turn){
            hit(0,s,14,1.3,105);hit(0,s+1.4,13,1,92);
          }else hit(0,s,d+(chorus||lift||b>=36?7:0),l,(chorus?103:90)+(i%3===0?6:0)-(l<1?17:0));
          if(chorus&&b>=28&&i%2===0)hit(1,s+.08,d+7,l*.8,76);
        });
      }
      // Answers pick up the last syllable and turn it back on itself.
      if(j===1||!chorus&&j===3&&b!==39){
        [0,2,3,2,1].forEach((d,i)=>hit(b<6||air?1:2,10.8+i,d+7,i===4?1.1:.78,82+i*3));
      }
      if(b===39){hit(3,10,0,5,90);hit(4,10,7,5,84);continue;}
      if(b===0)continue;
      if(!air&&!end){
        const root=required(chorus?[3,0,-1,0][j]:[0,0,-1,0][j]);
        if(!intro)for(const [s,d,l,v] of events([[0,root-7,2.5,108],[3,root,1,73],[6,root-7,1.4,93],[8,root-7,2.6,101],[11,root,1.4,88],[14,root-7,1.25,82]])){
          if(b===15&&s>=8)break;
          hit(5,s,d,l,v);
        }
        for(const s of [2,6,10,14]){
          if(b===15&&s>6)break;
          hit(3,s,root+(s===6?4:0),1.25,s===6?86:76);
          if(!intro&&!lift&&b<28)hit(1,s,root+7,.95,62);
        }
        if(lift||chorus){
          hit(8,.2,root+7,6.5,77);
          if(j!==3)hit(8,8,root+11,5.75,75);
        }
      }
      if(b===3||b===15||b===27||b===35){
        [4,5,4,3,2,1].forEach((d,i)=>hit(4,10+i,7+d,.84,92-i*2));
      }else if(!intro&&j===0) [7,9,10,9].forEach((d,i)=>hit(4,11+i,d,.76,74));
      if(b===1||b===24||b===38)continue;
      /** @type {[number,number,number][]} */
      const hand=[[0,0,107],[3,1,80],[6,1,94],[8,0,96],[10,3,63],[11,1,80],[14,1,90],[15,3,58]];
      for(const [s,p,v] of hand)if(b!==15||s<10)drum(6,a+s,p,v);
      if(end||intro||air&&j<3)continue;
      const club=(/** @type {number} */ s,/** @type {number} */ p,/** @type {number} */ v)=>drum(7,a+s,p,v);
      if(b===15||b===27){
        for(let s=0;s<14;s+=s<8?2:1)club(s,1,57+s*4);
        continue;
      }
      for(const s of chorus?[0,4,8,12]:[0,6,8,11])club(s,0,chorus?118:99);
      for(const s of [4,12])club(s,2,chorus?105:84);
      for(let s=2;s<16;s+=4)club(s,chorus?4:3,s===10?85:70);
      if(b===16||b===28)club(0,7,77);
    }
  }
}];

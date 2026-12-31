import required from '../required.cjs';
const { events } = required;
// A little D Hijaz dance. Degrees from D, time in sixteenths.
export default [{
  id:'hijaz',title:'Lanterns at the Port',scale:'arab/hijaz',tonic:62,bpm:104,bars:24,
  form:[['Qanun',4],['Dance',8],['Above the harbour',4],['Return',8]],
  parts:[['Qanun',65,13,9],['Oud',73,-14,6],['Violin',62,-3,12],['World kit',63,0]],
  /** @param {StudyWriter} writer */
  write({note,drum}){
    /** @type {[number,number,number][][]} */
    const call=[
      [[0,0,4],[4,1,1.8],[6,2,3.4],[10,3,1.6],[12,2,2],[14,1,1.5]],
      [[0,0,2.5],[3,-1,.8],[4,0,4.8],[11,1,1],[12,2,1.5],[14,3,1.5]],
      [[0,4,3.4],[4,5,.85],[5,4,1.6],[7,3,3.7],[11,2,.8],[12,3,3]],
      [[0,2,2.7],[3,3,.75],[4,2,1.6],[6,1,2.8],[10,0,5]]
    ];
    /** @type {[number,number,number][][]} */
    const answer=[
      [[0,3,2.4],[3,4,.8],[4,5,2],[6,4,1.8],[8,3,4.3],[13,2,.8],[14,3,1.6]],
      [[0,4,5.2],[6,3,1],[7,2,2.4],[10,1,1.6],[12,2,3.2]],
      [[0,3,3],[3,2,.7],[4,1,3],[7,0,1],[8,-1,2.8],[11,0,.9],[12,1,3.4]],
      [[0,2,3],[3,1,.8],[4,0,5.8],[12,-1,1.5],[14,0,1.8]]
    ];
    /** @type {[number,number,number][][]} */
    const lift=[
      [[0,4,5],[6,5,1.6],[8,6,2.6],[11,7,4.7]],
      [[0,7,3.6],[4,8,1.6],[6,7,1.6],[8,6,2.7],[11,5,.8],[12,4,3]],
      [[0,5,3],[3,4,.8],[4,3,3.7],[8,4,5.6]],
      [[0,3,1.6],[2,2,3.4],[6,1,1.8],[8,0,3.1]]
    ];
    for(let b=0;b<24;b++){
      const a=16*b,j=b%4,last=b===23;
      const lead=b<8||b>=20?0:2;
      const line=required((b<8||b>=20?call:b>=12&&b<16?lift:answer)[j]);
      for(const [s,d,l] of line){
        const v=l<1?68:s===0?99:s%4?82:92;
        note(lead,a+s,d,l*.96,v);
        if(lead===0&&l>3&&b!==0&&!last){
          note(0,a+s+1.45,d,.64,67);
          note(0,a+s+2.24,d,.76,76);
        }
        if(b>=16&&!last&&l>=2.5)note(2-lead,a+s+.12,d,l*.76,lead?71:78);
      }
      if(b===1||b===3||b>=4){
        const bass=j===2?-4:-7;
        /** @type {[number,number][]} */
        const plucks=b<4||last?[[0,-7],[10,-7]]:b===15?[[0,-4],[8,-7]]:
          [[0,bass],[3,-3],[6,bass],[8,j===1?-4:bass],[11,-3],[14,j===3?-6:-4]];
        for(const [s,d] of plucks)note(1,a+s,d,s%4?1.45:2.85,s%4?72:97);
      }
      if(b===3||b===15)for(const s of [12,13.5,14,15])drum(3,a+s,s===14?1:3,65+(s-12)*8);
      if(b<4||b===15)continue;
      if(last){note(2,a+10,0,4.7,81);drum(3,a+10,0,109);continue;}
      for(const [s,p,v] of events([[0,0,111],[2,1,81],[6,1,97],[8,0,104],[12,1,105]])){
        if(b<12||b>=16||s%4===0)drum(3,a+s,p,v);
      }
      if(b>=8&&b!==14)for(const s of [3.1,5,9.08,11,14,15])drum(3,a+s,3,s===14?75:53);
      if(lead===2&&b<16){
        const [s,d]=required(line.at(-1));
        if(s<=12)for(const [i,h] of [d,d+1,d].entries())note(0,a+13+i,h,.85,72+i*4);
      }
    }
  }
}];

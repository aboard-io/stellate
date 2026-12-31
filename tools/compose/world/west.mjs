// Original studies. The shelf supplies the pitches unless a study specifies
// an interpretive cents table. All phrase coordinates are sixteenths.
const iran={
  id:'iran',title:'Threads of Copper',scale:'iran/chahargah',tonic:60,bpm:81,bars:12,
  parts:[['Santur',67,-16],['Ney',67,15],['Violin',55,9],['World kit',50,-8]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    const cells=[
      [0,1,2,1,0], [0,2,3,2,1], [3,4,3,2,1], [2,1,0,-1,0],
      [3,4,5,4,3], [4,5,6,7,6], [7,6,5,4,5], [4,3,2,1,0],
      [0,1,2,3,4], [5,4,5,6,7], [6,5,4,3,2], [3,2,1,-1,0]
    ];
    cells.forEach((line,b)=>{
      const a=16*b;
      const times=b%2?[0,2,4,7,9]:[0,3.5,4,8,10];
      line.forEach((d,j)=>{
        const tAt=times[j] ?? 0, at=a+tAt,len=(times[j+1]??15)-tAt;
        const lead=b<2?0:b<6?1:b<8?2:b<11?0:1;
        note(lead,at,d,len*.93,[94,67,89,74,90][j]);
        if(lead!==0 && (j===0||j===4))note(0,at,d-7,2.6,82);
        if(lead===0&&len>=3)for(let k=1;k<len-1;k++)note(0,at+k,d,.7,61+k*3);
      });
      if(b>=4&&b<=10){
        drum(3,a,0,94);drum(3,a+6,1,82);drum(3,a+11,1,64);
        if(b%2)drum(3,a+14,0,72);
      }
      if(b>=8&&b<=10)note(2,a, b===9?4:0,10,70);
      if(b===11)note(0,a+9.2,0,6,80);
    });
  }
};
const turkey={
  id:'turkey',title:'Ferry to Kadikoy',scale:'turkey/ussak',tonic:57,bpm:119,bars:18,
  form:[['Departure',9],['Arrival',9]],meter:'turkey/aksak',parts:[['Saz',69,-14],['Kaval',66,13],['Oud',63,-6],['World kit',66,6]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    const calls=[[3,2,3,4,3,2,1,0],[0,1,2,3,4,3,2,1],[3,4,5,6,5,4,3,2],[1,2,1,0,-1,1,0,0]];
    for(let b=0;b<16;b++){
      const at=18*b, end=b===15;
      const melody=calls[b%4] ?? [],lead=(b>=4&&b<8)||b>=12?1:0;
      melody.forEach((d,j)=>{
        const s=[0,2,3,4,8,10,12,16][j] ?? 0;
        if(end&&j===7)return;
        note(lead,at+s,d+(lead?7:0),end&&j===6?5.7:[1.7,.83,.84,3.3,1.75,1.5,3.5,1.5][j] ?? 1,j%2?77:94);
        if(b>=8&&j%3===0)note(1-lead,at+s+.1,d+(lead?0:7),1.5,71);
      });
      if(b===0)continue;
      for(const s of [0,4,8,12,16]){
        if(end&&s>12)continue;
        note(2,at+s,s===0||s===8||end?-7:-3,2.1,s===0?97:75);
        drum(3,at+s,s%8?1:0,s===0?107:86);
      }
      if(b>=4&&!end)for(const s of [2,6,10,14,17])drum(3,at+s,3,61);
    }
  }
};
const arab={
  id:'arab',title:'Last Courtyard',scale:'arab/saba',tonic:62,bpm:94,bars:14,
  parts:[['Oud',75,-13],['Qanun',60,12],['Violin',62,5],['World kit',58,0]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    const lines=[[0,1,2,3,2,1],[2,3,2,1,0,-1],[1,2,3,4,3,2],[2,1,0,-1,1,0],
      [2,3,4,5,4,3],[4,5,6,5,4,3],[5,4,3,2,3,2],[2,3,2,1,-1,0]];
    for(let b=0;b<14;b++){
      const a=b*16,voice=b<3?0:b<8?2:b<12?1:0, last=b===13;
      const ds=lines[last?3:b===12?0:b%8] ?? [],ts=b%2?[0,2,3,5,7,10]:[0,3,4,8,9,12];
      ds.forEach((d,j)=>{
        const tAt=ts[j] ?? 0, l=(ts[j+1]??15.7)-tAt;
        note(voice,a+tAt,d-(voice===0?7:0),l*.93,j%2?78:93);
        if(voice===1&&l>=3)note(1,a+tAt+1,d,.82,68);
      });
      if(voice!==0)for(const s of [0,6,10])note(0,a+s,(s===6?2:0)-7,2.7,82);
      if(b>0&&b<8)for(const s of [13.2,14,14.8])note(1,a+s,(ds[5] ?? 0)+(s===14?1:0),.65,65);
      if(b>1&&b<12)for(const [s = 0, p = 0, v = 80] of [[0,0,110],[2,1,85],[6,1,94],[8,0,106],[12,1,84],[15,3,62]])drum(3,a+s,p,v);
      if(last)note(1,a+10,0,5.7,83);
    }
  }
};
export default [iran,turkey,arab];

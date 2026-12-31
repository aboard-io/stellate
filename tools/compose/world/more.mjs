// Original melodies. Every turn is written in degrees of the selected
// mode, so a composer can change its pitch centre without retuning a part.
/** @param {(t: number, s: number, d: number, l: number, v?: number) => void} note @param {number} t @param {number} at @param {number[]} degrees @param {number[]} gaps @param {number} vel */
function line(note,t,at,degrees,gaps,vel){
  degrees.forEach((d,i)=>{
    const gap=gaps[i] ?? 1;
    const accent=i===0?5:gap<=1?-15:i%2?-4:0;
    note(t,at,d,gap*(gap>3?.94:.86),vel+accent);
    at+=gap;
  });
}

const segah={
  id:'segah',title:'The Copper Mirror',scale:'iran/segah',tonic:62,
  bpm:78,bars:12,
  parts:[['Santur',67,-18],['Ney',67,12],['Oud',66,7],['World kit',55,0]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    // Tuck a neighbour inside a held tone. The ney lengthens the answer
    // while the hammer repeats the note that the breath leaves behind.
    /** @type {[number, number[], number[]][]} */
    const phrases=[
      [0,[0,1,0,-1,0,1,2],[3,1,3,1,2,1,4]],
      [0,[2,3,2,1,2,1,0],[2,1,2,1,1,2,6]],
      [1,[-1,0,1,2,1],[1,3,2,6,2]],
      [1,[2,1,0,-1,0],[2,2,2,1,7]],
      [0,[2,3,4,3,2,1,2,3,2],[2,1,3,1,2,1,1,1,3]],
      [1,[2,3,4,5,4,3],[1,2,3,3,1,5]],
      [1,[4,5,6,7,6,5,4],[2,2,1,5,1,1,3]],
      [0,[5,4,3,4,3,2,1,2],[1,1,3,1,1,3,2,3]],
      [1,[2,3,2,1,2],[3,1,2,2,7]],
      [0,[2,1,0,-1,0,1,2,1,0],[1,1,2,2,2,1,2,1,3]],
      [1,[-1,0,1,2,1],[1,2,1,7,4]],
      [1,[2,1,0,-1,0],[1,2,2,1,8]]
    ];
    phrases.forEach(([voice,degrees,gaps],b)=>{
      const a=16*b;
      line(note,voice,a,degrees,gaps,b<4?79:b<9?91:76);
      if(voice===1){
        const end=degrees.at(-1) ?? 0;
        for(const [s = 0, v = 60] of [[12,72],[12.8,55],[13.6,64],[14.4,49]])
          note(0,a+s,end,.7,v);
      }
      if(b>=2)note(2,a,b>=4&&b<=8?-5:-7,5,84);
      if(b>=4&&b<10){
        for(const s of [0,6,10])drum(3,a+s,s===0?0:1,s===0?97:78);
        note(2,a+6,-4,2,65);
        note(2,a+10,-5,2.5,77);
      }
      if(b===11)note(2,a+6,-7,8,79);
    });
  }
};

const korea={
  id:'korea',title:'Ink on Snow',scale:'korea/gyemyeonjo',tonic:60,
  meter:'korea/gutgeori',bpm:92,bars:12,cents:[0,316,498,702,1018],
  // The two minor thirds are just-intonation choices for this study.
  parts:[['Gayageum',71,-15],['Haegeum',59,11],['Janggu kit',52,-3]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    // Eight cycles of four groups of three eighths. Move the resting
    // note from the fourth to the tonic as the texture thins.
    /** @type {[number[], number[]][]} */
    const calls=[
      [[3,2,0],[3,3,5]], [[0,1,2,3,2],[3,1,3,1,3]],
      [[2,3,4,3,2],[4,1,2,1,4]], [[4,5,4,3],[2,4,2,3]],
      [[5,6,5,4,3,2],[2,1,2,1,2,3]], [[2,3,2,0],[3,1,2,5]],
      [[4,3,2,1,0],[2,1,3,1,5]], [[3,2,1,0],[2,4,2,4]]
    ];
    calls.forEach(([d,l],b)=>{
      const a=24*b;
      const t=b>=2&&b<=4?1:0;
      line(note,t,a,d,l,85);
      if(b===7){
        note(1,a+12,0,10,72);
        note(0,a+12.15,-5,9,91);
        return;
      }
      const answer=b<3?[3,2,0]:b<6?[4,3,2,3,2]:[2,1,0];
      line(note,1-t,a+12,answer,answer.length===3?[2,3,6]:[1,1,3,1,5],75);
      if(b===0)return;
      if(t)note(0,a,-3,5,78);
      for(const s of [0,6,12,18]){
        drum(2,a+s,0,s===0?91:68);
        if(!s)drum(2,a,1,78);
        if(s%12===0){
          drum(2,a+s+4,3,51);
          drum(2,a+s+5,1,69);
        }else if(b>=2&&b<6){
          for(let j=0;j<4;j++)drum(2,a+s+2+j*.5,j?3:1,71-7*j);
        }
      }
    });
  }
};

const bhairav={
  id:'bhairav',title:'Before the Bells',scale:'north-india/bhairav',tonic:60,
  meter:'north-india/ektal',bpm:80,bars:12,
  // Illustrative ratios above Sa include 16/15, 5/4, 3/2 and 8/5.
  cents:[0,112,386,498,702,814,1088],
  parts:[['Sarangi',63,-7],['Sitar',70,17],['Harmonium',36,-15],['Tabla kit',61,4]],
  /** @param {{ note: (t: number, s: number, d: number, l: number, v?: number) => void, drum: (t: number, s: number, p: number, v?: number) => void }} w */
  write({note,drum}){
    /** @type {[number[], number[]][]} */
    const lines=[
      [[0,1,0],[5,3,3]], [[-1,0,1,2],[1,2,6,3]],
      [[2,3,1,0],[2,2,5,3]], [[1,0,-1,0],[3,2,1,5]],
      [[2,3,5,4],[2,2,6,2]], [[5,6,5,4],[5,1,2,3]],
      [[3,4,5,6,7],[2,1,4,1,4]], [[6,5,4,3],[1,5,3,2]],
      [[7,8,7,6,5],[2,3,1,1,5]], [[5,4,3,2,3],[3,2,3,1,2]],
      [[2,3,1,0],[2,2,6,2]], [[-1,0,1,2,3],[1,1,4,2,3]],
      [[5,4,3,2,3,1],[3,1,1,2,1,4]], [[3,1,0,3,1,0],[1,2,3,1,2,3]],
      [[3,1,0],[1,2,9]], [[0],[10]]
    ];
    lines.forEach(([ds,ls],i)=>{
      const a=i*12,t=[4,5,9,11,13,14].includes(i)?1:0;
      line(note,t,a,ds,ls,i<4?75:i===15?65:89);
      if(i%2===0){
        note(2,a,-7,23,74);
        note(2,a+1.5,-3,20,55);
      }
      if(!t&&i%2===0)note(1,a,-7,7,67);
    });
    // GE, TIN and their replies. Leave the first cycle unaccompanied.
    for(let c=1;c<4;c++){
      const a=c*48;
      for(const [s = 0, p = 0] of [[0,4],[0,0],[4,4],[4,0],[8,7],[10,0],[12,3],[13,6],[14,2],[15,3],
        [16,5],[20,1],[24,2],[28,4],[32,7],[34,0],[36,3],[37,6],[38,2],[39,3],[40,4],[40,0],[44,1]]){
        if(c===3&&s>26)continue;
        drum(3,a+s,p,s===0?104:s%4===0?82:62);
      }
    }
    drum(3,170,7,105);
  }
};

export default [segah,korea,bhairav];

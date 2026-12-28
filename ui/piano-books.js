// Built-in two-staff MIDI repertoire. Numbers are the 1725 notebook's entry
// numbers, independent of the BWV catalogue and of the files' order on disk.
(function(root){
'use strict';
const notebook=[],hanon=[];
function add(no,file,title,bwv){
  notebook.push([file,no+'. '+title,'Anna Magdalena Bach · 1725 · BWV '+bwv]);
}
for(const [no,id,key,dance] of [[1,827,'A minor','Minuet'],[2,830,'E minor','Tempo di Gavotta']]){
  ['Prelude','Allemande','Courante','Sarabande',dance,'Gigue'].forEach((movement,i)=>
    add(no,'BWV-'+id+(i?'-'+i:''),'Partita in '+key+' · '+movement,id));
}
add(3,'anna-magdalena-03','Minuet in F','Anh. 113');
add(4,'anna-magdalena-04','Minuet in G · Petzold','Anh. 114');
add(5,'anna-magdalena-05','Minuet in G minor · Petzold','Anh. 115');
add(7,'anna-magdalena-07','Minuet in G','Anh. 116');
add(8,'BWV-117b','Polonaise in F · second version','Anh. 117b');
add(9,'BWV-118','Minuet in B♭','Anh. 118');
add(10,'BWV-119','Polonaise in G minor','Anh. 119');
add(11,'BWV-691','Wer nur den lieben Gott lässt walten','691');
add(12,'BWV-510','Gib dich zufrieden · F','510');
add(13,'BWV-511','Gib dich zufrieden · G minor','511');
add(13,'BWV-512','Gib dich zufrieden · E minor','512');
add(14,'BWV-120','Minuet in A minor','Anh. 120');
add(15,'BWV-121','Minuet in C minor','Anh. 121');
add(16,'Anh-122','March in D · C. P. E. Bach','Anh. 122');
add(17,'Anh-123','Polonaise in G minor · C. P. E. Bach','Anh. 123');
add(18,'Anh-124','March in G · C. P. E. Bach','Anh. 124');
add(19,'Anh-125','Polonaise in G minor · C. P. E. Bach','Anh. 125');
add(20,'anna-magdalena-20a','So oft ich meine Tobackspfeife · D minor','515');
add(22,'anna-magdalena-22','Musette in D','Anh. 126');
add(23,'BWV-127','March in E♭','Anh. 127');
add(24,'BWV-128','Polonaise in D minor','Anh. 128');
add(25,'Bach-508','Bist du bei mir · melody and bass','508');
add(26,'Bach-988','Aria · Goldberg Variations','988');
add(29,'Bach-846','Prelude in C · complete WTC version','846');
add(30,'Bach-812-1','French Suite in D minor · Allemande','812');
add(30,'Bach-812-2','French Suite in D minor · Courante','812');
add(30,'Bach-812-3','French Suite in D minor · Sarabande','812');
add(30,'Bach-812-4','French Suite in D minor · Minuets I & II','812');
add(30,'Bach-812-6','French Suite in D minor · Gigue','812');
add(31,'Bach-813-1','French Suite in C minor · Allemande','813');
add(31,'Bach-813-2','French Suite in C minor · Courante','813');
add(31,'Bach-813-3','French Suite in C minor · Sarabande','813');
add(32,'Anh-131','Piece in F','Anh. 131');
add(33,'BWV-516','Warum betrübst du dich','516');
add(34,'Bach-82-2','Ich habe genug · voice and bass','82/2');
add(34,'Bach-82-3','Schlummert ein · voice and bass','82/3');
add(36,'Anh-132','Minuet in D minor','Anh. 132');
add(39,'Bach-299','Dir, dir, Jehova, will ich singen · chorale','299');
for(let i=1;i<=60;i++)hanon.push(['Hanon-'+String(i).padStart(2,'0'),'Exercise '+i,'C. L. Hanon · The Virtuoso Pianist · Part '+(i<=20?'I':i<=43?'II':'III')]);

const path=file=>'notebook/midi/'+file+'.mid';
async function load(file){
  const response=await fetch(path(file));
  if(!response.ok)throw Error(S88L10n.t('ui-piano-books-this-midi-file-is-unavailable-error'));
  const music=root.S88MidiFile.read(new Uint8Array(await response.arrayBuffer()));
  // Signature changes divide the longer drills into individually selectable
  // passages. The download always contains the complete written exercise.
  const triplets=file==='Hanon-44';
  const grid=triplets?3:8;
  const opening=music.meters[0],next=music.meters.find(m=>m.t>0);
  const upbeat=next&&next.t===opening.num*4/opening.den&&next.t<next.num*4/next.den;
  const initial=upbeat?next:opening;

  // The input clock is always in quarter notes. Preserve eighth-note
  // signatures and give pickups space before the first full measure.
  const pickup=upbeat?next.t:{'Bach-299':1,'Bach-812-1':.25,'Bach-812-2':.5,'Anh-122':1,'Anh-131':1,'BWV-127':1,'BWV-120':1,'BWV-511':.5,'BWV-512':.5,'BWV-691':1.5,'BWV-830-2':1.25,'BWV-830-4':2}[file];
  if(music.parts.length!==2)throw Error(S88L10n.t('ui-piano-books-this-score-needs-two-piano-parts-error'));
  const changes=file.startsWith('Hanon-')?[...music.meters,...music.keys]:[];
  const starts=[...new Set([0,...changes.map(m=>m.t)])].sort((a,b)=>a-b);
  const sections=starts.map((start,index)=>{
    const stop=starts[index+1]??Infinity;
    const {num,den}=music.meters.findLast(m=>m.t<=start&&m.t>initial.t)||initial;
    const beats=num*4/den,pad=pickup?beats-pickup:0;
    const fifths=music.keys.findLast(m=>m.t<=start)?.fifths||0;
    const parts=music.parts.map(part=>part.notes.filter(n=>n.t>=start&&n.t<stop).map(({t,d,n})=>{
      const at=(t-start+pad)*grid,s=Math.round(at);
      return {n,s:s*4/grid,l:Math.max(1,Math.round(at+d*grid)-s)*4/grid};
    }));
    if(parts.some(p=>!p.length))throw Error(S88L10n.t('ui-piano-books-missing-piano-part-in-this-passage-error'));
    const end=Math.max(...parts.flat().map(n=>n.s+n.l));
    const meter=num+'/'+den;
    const signature=['C♭','G♭','D♭','A♭','E♭','B♭','F','C','G','D','A','E','B','F♯','C♯'][7+fifths];
    return {parts,beats,meter,bars:Math.ceil(end/(beats*4)),key:(fifths*7+120)%12,
      bpm:Math.round(music.tempos[0]?.bpm||60),fine:!triplets,triplets,
      label:(index+1)+'. '+signature+' · '+meter};
  });
  return {sections};
}
root.S88PianoBooks={notebook,hanon,path,load};
})(window);

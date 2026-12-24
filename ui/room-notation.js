// Isolated notation drills. Use the Score engraver and the Learn preview instrument.
// Only built-in symbols go to the engraver. A quiz never reads or edits the song.
(function(root) {
'use strict';
const {h} = root.S88Plain;
const alphabet = 'CDEFGAB';
function pitch(step,bass=false) {
  // Diatonic steps above middle C. Bass landmarks use negative offsets.
  const index = (step+14)%7, letter = alphabet[index], octave = Math.floor(step/7);
  const abc = octave>0 ? letter.toLowerCase() : letter+','.repeat(-octave);
  const pos = step+(bass?10:-2);
  const place = pos===-2?'the short line below the staff':pos===-1?'just below the staff':
    pos===10?'the short line above the staff':pos===9?'just above the staff':
    (pos%2?'space ':'line ')+(1+Math.floor(pos/2))+' from the bottom';
  return {abc:abc+'2',bass,answer:letter,midi:[60+12*octave+[0,2,4,5,7,9,11][index]],
    desc:'Note position · '+place,why:(step===0?'Middle C':letter)+' sits '+(place.startsWith('space')?'in ':place.startsWith('just')?'':'on ')+place+'.',label:letter+(4+octave)};
}
const notes = (steps,bass)=>steps.map(n=>pitch(n,bass));
const durations = [
  ['8','4 beats','An open oval without a stem is a whole note.','A whole rest hangs below the fourth line.'],
  ['4','2 beats','An open oval with a stem is a half note.','A half rest sits on the middle line.'],
  ['2','1 beat','A filled oval with a stem is a quarter note.','The crooked stroke is a quarter rest.'],
  ['','½ beat','One flag makes this an eighth note.','One hook marks an eighth rest.']
];
const rhythm = rest=>durations.map(([len,answer,n,r],i)=>({
  abc:(rest?'z':'B')+len,answer,why:rest?r:n,desc:(rest?
    ['A block hanging from a line','A block sitting on a line','A crooked stroke','A stroke with one hook']:
    ['Open oval','Open oval with stem','Filled oval with stem','Filled oval with one flag'])[i],
  ...(!rest && {midi:[71],ms:[2400,1200,600,300][i]})
}));
const lessons = [
  {title:'One line, one space',link:10,
    text:'The five lines are a staff. The curl on the left is a treble clef. Find the oval part of the note. The bottom line runs through E. Move into the gap above it for F. The next line is G.',
    ask:'Which letter is this?',cards:notes([2,3,4])},
  {title:'The treble staff',link:10,
    text:'Move up one letter for every line or space. After G, start again at A. Read the spaces from the bottom up to spell FACE. The lines are E G B D F. Numbers after letters show the octave, so E5 is higher than E4.',
    ask:'Name this treble note.',cards:notes([2,3,4,5,6,7,8,9,10])},
  {title:'Find middle C',link:10,
    text:'A short extra line is called a ledger line. Middle C sits on the first ledger line below the treble staff. D fits between that line and the bottom line. Look at the oval even when the stem points down.',
    ask:'Which note do you see?',cards:notes([0,1,2,3,4,5,6])},
  {title:'Read the bass clef',link:10,
    text:'The bass clef shows lower pitches. Its two dots surround the F line. From the bottom, the lines are G B D F A and the spaces are A C E G. Middle C now sits above the staff.',
    ask:'Name this bass note.',cards:notes([-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0],true)},
  {title:'How long is a note?',link:11,
    text:'Here a quarter note gets one beat. Look at the oval, the vertical stem and any curved flag. Adding a flag halves the length. Press Hear and count at a steady pace of 100 beats per minute.',
    ask:'How long does this note last?',cards:rhythm(false)},
  {title:'Count the silence',link:13,
    text:'A rest is a measured silence. Keep counting when the sound stops. In these 4/4 examples, a whole rest fills four beats. Picture a whole rest hanging like a hammock and a half rest sitting like a hat.',
    ask:'How long is this rest in 4/4?',cards:rhythm(true)},
  {title:'Beats in a bar',link:12,
    text:'These stacked numbers are a time signature. The bottom 4 means a quarter note gets one beat. The top number tells you how many beats fill a bar. Count aloud and lean on ONE each time.',
    ask:'How many quarter notes fill a bar?',cards:[2,3,4,5].map(n=>({
      meter:n+'/4',abc:'x2',answer:String(n),desc:n+' above 4',why:'The upper '+n+' counts the beats. The lower 4 makes each one a quarter note.'}))},
  {title:'Sharps, flats and naturals',link:20,
    text:'Read the letter first. A sharp ♯ raises it by one piano key, a flat ♭ lowers it by one key and a natural ♮ cancels the alteration. Include the black keys when counting.',
    ask:'Which pitch is written?',cards:[['F',65],['B',71]].flatMap(([letter,midi])=>
      [['^','♯',1,'raises'],['_','♭',-1,'lowers'],['=','♮',0,'restores']].map(([abc,sign,delta,verb])=>({
        abc:abc+letter+'2',answer:letter+sign,midi:[midi+delta],desc:sign+' at '+(letter==='F'?'the first space':'the middle line'),
        why:letter+' is '+(letter==='F'?'in the first space':'on the middle line')+'. The '+sign+' '+verb+' it'+(delta?' by a half step.':' to its natural pitch.')})))},
  {title:'Notes stacked together',link:40,
    text:'Notes stacked vertically sound together. Read from bottom to top. These three-note chords are triads. Each skips a letter twice. Find the bottom letter, then check the other two.',
    ask:'Which letters sound together?',cards:[['CEG',[60,64,67]],['DFA',[62,65,69]],['EGB',[64,67,71]],['FAc',[65,69,72]],['GBd',[67,71,74]]].map(([abc,midi])=>{
      const answer = abc.toUpperCase().split('').join(' · ');
      return {abc:'['+abc+']2',answer,midi,desc:'Three stacked notes starting at '+pitch(alphabet.indexOf(abc[0])).desc.toLowerCase(),
        why:'Read upward from '+abc[0]+' in skips. You get '+answer+'.'};
    })}
];
function shuffled(list) {
  const out=list.slice();
  for(let i=out.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
function staff(card) {
  const text=['%%scale 1.8','%%stretchlast 1','X:1','M:'+(card.meter||'none'),'L:1/8',
    'K:C clef='+(card.bass?'bass':'treble'),card.abc].join('\n');
  const box=h('div',{class:'nt-paper',role:'img','aria-label':(card.bass?'Bass':'Treble')+' clef. '+card.desc});
  box.innerHTML=root.S88Abc.renderAbc2Svg(text,{width:320}).svg;
  return box;
}
const mixed=lessons.length;
const title=n=>lessons[n]?.title || 'Mixed quiz';
const key=n=>'notation:'+n;
const button=(text,k,go,primary=false)=>h('button',{class:'pl-b'+(primary?' go':''),type:'button','data-k':k,onclick:go},text);

root.S88Notation=function(el,g,{steps,progress,keep,reading,voice}){
  const P=progress(), state=P.notation ||= {at:0,rounds:{},best:{}};
  let i=state.at, example=0, hint=false;
  const open=n=>{i=state.at=n; example=0; hint=false; keep(); draw();};
  const hear=c=>{
    voice.stop();
    if(g.playing()) g.play();
    for(const n of c.midi) voice.playNote(voice.melodicTrack(),n,c.ms || 800,85);
  };
  function begin(){
    const pick=j=>shuffled(lessons[j].cards.map((_,k)=>[j,k]));
    const queue=i===mixed?shuffled(lessons.map((_,j)=>pick(j)[0])):pick(i);
    state.rounds[i]={queue,total:queue.length,missed:[],score:0,review:false};
    hint=false;keep();draw('answer0');
  }
  function draw(focus){
    voice.stop();
    const r=state.rounds[i], pair=r?.queue[0], lesson=lessons[pair?pair[0]:i];
    const card=lesson?.cards[pair?pair[1]:example], answered=r?.answer!=null;
    const correct=answered && r.answer===card.answer;
    const nav=h('div',{class:'rbar'},h('h2',null,'Read music'),button('Piano sight-reading','sight',()=>g.enter('learn:sight')),
      steps(mixed+1,i,title,n=>P.done[key(n)],open),h('span',{class:'sp'}),voice.picker());
    const main=h('div',{class:'nt-main'}), side=h('section',{class:'rcard nt-guide'}),
      work=h('section',{class:'rcard nt-work'});
    main.append(side,work);
    const best=state.best[i];
    side.append(h('small',null,i===mixed?'Final quiz':'Lesson '+(i+1)+' of '+mixed),h('h2',null,title(i)));
    if(best) side.append(h('b',null,'Best first try · '+best));
    if(!r){
      side.append(h('p',null,lesson?.text || 'Try one question from each lesson, in a new order. Look for the clef first, then read the symbol.'),
        h('p',{class:'soft'},'Your first answer counts. You’ll try missed cards again before you finish.'));
      if(lesson)side.append(reading('More on musictheory.net','https://www.musictheory.net/lessons/'+lesson.link));
      if(card){
        work.append(h('h3',null,'Explore the symbols'),staff(card),
          h('div',{class:'nt-picks'},lesson.cards.map((c,j)=>{
            const b=button(c.label && lesson.cards.length>7?c.label:c.answer,'example'+j,()=>{example=j;draw('example'+j);if(c.midi)hear(c);});
            b.setAttribute('aria-pressed',String(example===j));
            b.setAttribute('aria-label',c.answer+', example '+(j+1));
            return b;
          })),h('p',{role:'status'},card.why));
      }else work.append(h('h3',null,'Nine questions'),h('p',null,'Choose a topic to revisit it or start the mixed quiz.'),
        h('div',{class:'nt-picks'},lessons.map((l,j)=>button(l.title,'topic'+j,()=>open(j)))));
      work.append(h('div',{class:'lacts'},card?.midi && button('Hear','hear',()=>hear(card)),
        button('Start quiz · '+(lesson?.cards.length||mixed),'start',begin,true)));
    }else if(!pair){
      side.append(h('p',null,'You answered every card correctly'+(r.score===r.total?' on the first try.':' after review.')));
      work.append(h('h3',null,r.score+' of '+r.total+' right on the first try'),
        h('p',null,r.score===r.total?'Try the next challenge or practise again in a new order.':'You worked through '+(r.total-r.score)+' missed cards. Try a fresh shuffle whenever you like.'),
        h('div',{class:'lacts'},button('Review lesson','study',study),button('Try again','again',begin),
          i<mixed?button(i===mixed-1?'Mixed quiz':'Next lesson','next',()=>open(i+1),true):
            button('Build a chord','chords',()=>g.enter('learn:theory'),true)));
    }else {
      side.append(h('p',null,r.review?'Review · '+r.queue.length+' left':'Question '+(1+r.total-r.queue.length)+' of '+r.total),
        h('p',{class:'soft'},r.score+' right on the first try'),
        button(hint?'Hide lesson':'Review lesson','study',study),hint && h('p',null,lesson.text));
      work.append(h('h3',null,lesson.ask),staff(card));
      if(!r.options){
        const alternatives=[...new Set(lesson.cards.map(c=>c.answer))].filter(a=>a!==card.answer);
        r.options=shuffled([card.answer,...shuffled(alternatives).slice(0,3)]);
        keep();
      }
      work.append(h('div',{class:'nt-picks'},r.options.map((a,j)=>{
        const b=button(a,'answer'+j,()=>{
          if(answered)return;
          r.answer=a;
          if(a===card.answer && !r.review)r.score++;
          keep();draw('continue');
        });
        if(answered){
          b.disabled=true;
          if(a===card.answer)b.classList.add('nt-right');
          else if(a===r.answer)b.classList.add('nt-wrong');
        }
        return b;
      })));
      const message=answered?(correct?'Correct. ':'You chose '+r.answer+'. It’s '+card.answer+'. ')+card.why:
        hint?'Use the guide to check the symbol.':'Choose one answer. Take your time.';
      work.append(h('p',{role:'status',class:correct?'said ok':'said'},message),
        h('div',{class:'lacts'},card.midi && button('Hear','hear',()=>hear(card)),
          !answered && button(hint?'Hide hint':'Hint','hint',()=>{hint=!hint;draw('hint');}),
          answered && button(r.queue.length>1?'Continue':r.missed.length||!correct?'Review misses':'See results','continue',advance,true)));
    }
    function study(){
      if(!pair){delete state.rounds[i];open(i);return;}
      hint=!hint;draw('study');
    }
    function advance(){
      if(!correct)r.missed.push(pair);
      r.queue.shift();delete r.options;delete r.answer;hint=false;
      if(!r.queue.length){
        if(r.missed.length){r.review=true;r.queue=shuffled(r.missed);r.missed=[];}
        else{
          P.done[key(i)]=true;
          if(!best || r.score>parseInt(best,10))state.best[i]=r.score+' / '+r.total;
        }
      }
      keep(); draw(r.queue.length?'answer0':'next');
    }
    el.replaceChildren(nav,main);
    if(focus) el.querySelector('[data-k="'+focus+'"]')?.focus({preventScroll:true});
    const selected=nav.querySelector('[aria-current=step]');
    if(selected)selected.parentElement.parentElement.scrollLeft=selected.offsetLeft-nav.clientWidth/3;
  }
  draw();
  return {paint(){},close(){voice.close();}};
};
})(window);

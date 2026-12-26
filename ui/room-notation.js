// Isolated notation drills. Use the Score engraver and the Learn preview instrument.
// Only built-in symbols go to the engraver. A quiz never reads or edits the song.
(function(root) {
'use strict';
const msg = window.S88L10n.t;
const {h} = root.S88Plain;
const alphabet = 'CDEFGAB';
function pitch(step,bass=false) {
  // Diatonic steps above middle C. Bass landmarks use negative offsets.
  const index = (step+14)%7, letter = alphabet[index], octave = Math.floor(step/7);
  const abc = octave>0 ? letter.toLowerCase() : letter+','.repeat(-octave);
  const pos = step+(bass?10:-2);
  const where = pos === -2 ? 'below-line' : pos === -1 ? 'below' : pos === 10 ? 'above-line'
    : pos === 9 ? 'above' : pos % 2 ? 'space' : 'line';
  const indexFromBottom = 1 + Math.floor(pos / 2);
  const place = msg('notation-place', { where, index: indexFromBottom });
  const note = step === 0 ? msg('notation-middle-c') : letter;
  return {
    abc: abc + '2', bass, answer: letter, midi: [60 + 12 * octave + [0, 2, 4, 5, 7, 9, 11][index]],
    desc: msg('notation-note-position', { place }),
    why: msg('notation-explain-place', { note, where, index: indexFromBottom }),
    label: letter + (4 + octave)
  };
}
const notes = (steps,bass)=>steps.map(n=>pitch(n,bass));
const durations = window.S88L10n.table(() => ([
  ['8',msg('count-beats', { count: 4 }),msg('notation-an-open-oval-without-a-stem'),msg('notation-a-whole-rest-hangs-below-the')],
  ['4',msg('count-beats', { count: 2 }),msg('notation-an-open-oval-with-a-stem'),msg('notation-a-half-rest-sits-on-the')],
  ['2',msg('count-beats', { count: 1 }),msg('notation-a-filled-oval-with-a-stem'),msg('notation-the-crooked-stroke-is-a-quarter')],
  ['',msg('notation-half-a-beat'),msg('notation-one-flag-makes-this-an-eighth'),msg('notation-one-hook-marks-an-eighth-rest')]
]));
const rhythm = rest=>durations.map(([len,answer,n,r],i)=>({
  abc:(rest?'z':'B')+len,answer,why:rest?r:n,desc:(rest?
    [msg('notation-a-block-hanging-from-a-line'),msg('notation-a-block-sitting-on-a-line'),msg('notation-a-crooked-stroke'),msg('notation-a-stroke-with-one-hook')]:
    [msg('notation-open-oval'),msg('notation-open-oval-with-stem'),msg('notation-filled-oval-with-stem'),msg('notation-filled-oval-with-one-flag')])[i],
  ...(!rest && {midi:[71],ms:[2400,1200,600,300][i]})
}));
const lessons = window.S88L10n.table(() => [
  {get title() { return msg('notation-one-line-one-space'); },link:10,
    get text() { return msg('notation-the-five-lines-are-a-staff'); },
    get ask() { return msg('notation-which-letter-is-this'); },cards:notes([2,3,4])},
  {get title() { return msg('notation-the-treble-staff'); },link:10,
    get text() { return msg('notation-move-up-one-letter-for-every'); },
    get ask() { return msg('notation-name-this-treble-note'); },cards:notes([2,3,4,5,6,7,8,9,10])},
  {get title() { return msg('notation-find-middle-c'); },link:10,
    get text() { return msg('notation-a-short-extra-line-is-called'); },
    get ask() { return msg('notation-which-note-do-you-see'); },cards:notes([0,1,2,3,4,5,6])},
  {get title() { return msg('notation-read-the-bass-clef'); },link:10,
    get text() { return msg('notation-the-bass-clef-shows-lower-pitches'); },
    get ask() { return msg('notation-name-this-bass-note'); },cards:notes([-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0],true)},
  {get title() { return msg('notation-how-long-is-a-note'); },link:11,
    get text() { return msg('notation-here-a-quarter-note-gets-one'); },
    get ask() { return msg('notation-how-long-does-this-note-last'); },cards:rhythm(false)},
  {get title() { return msg('notation-count-the-silence'); },link:13,
    get text() { return msg('notation-a-rest-is-a-measured-silence'); },
    get ask() { return msg('notation-how-long-is-this-rest-in'); },cards:rhythm(true)},
  {get title() { return msg('notation-beats-in-a-bar'); },link:12,
    get text() { return msg('notation-these-stacked-numbers-are-a-time'); },
    get ask() { return msg('notation-how-many-quarter-notes-fill-a'); },cards:[2,3,4,5].map(n=>({
      meter:n+'/4',abc:'x2',answer:String(n),desc:msg('notation-number-above-4', { beats: n }),why:msg('notation-time-signature', { beats: n })}))},
  {get title() { return msg('notation-sharps-flats-and-naturals'); },link:20,
    get text() { return msg('notation-read-the-letter-first-a-sharp'); },
    get ask() { return msg('notation-which-pitch-is-written'); },cards:[['F',65],['B',71]].flatMap(([letter,midi])=>
      [['^','♯',1,'raises'],['_','♭',-1,'lowers'],['=','♮',0,'restores']].map(([abc,sign,delta,verb])=>({
        abc:abc+letter+'2',answer:letter+sign,midi:[midi+delta],desc:msg('notation-sign', { sign, note: letter }),
        why:msg('notation-accidental', { note: letter, sign, verb })})))},
  {get title() { return msg('notation-notes-stacked-together'); },link:40,
    get text() { return msg('notation-notes-stacked-vertically-sound-together-read'); },
    get ask() { return msg('notation-which-letters-sound-together'); },cards:[['CEG',[60,64,67]],['DFA',[62,65,69]],['EGB',[64,67,71]],['FAc',[65,69,72]],['GBd',[67,71,74]]].map(([abc,midi])=>{
      const answer = abc.toUpperCase().split('').join(' · ');
      return {abc:'['+abc+']2',answer,midi,desc:msg('notation-three-stacked-notes-starting-at', { value: pitch(alphabet.indexOf(abc[0])).desc.toLowerCase() }),
        why:msg('notation-read-chord', { root: abc[0], answer })};
    })}
]);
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
  const box=h('div',{class:'nt-paper',role:'img','aria-label':msg('notation-clef', { clef: card.bass ? 'bass' : 'treble', description: card.desc })});
  box.innerHTML=root.S88Abc.renderAbc2Svg(text,{width:320}).svg;
  return box;
}
const mixed=lessons.length;
const title=n=>lessons[n]?.title || msg('notation-mixed-quiz');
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
    const nav=h('div',{class:'rbar'},window.S88Rooms.title(msg('notation-read-music')),button(msg('notation-piano-sight-reading'),'sight',()=>g.enter('learn:sight')),
      steps(mixed+1,i,title,n=>P.done[key(n)],open),h('span',{class:'sp'}),voice.picker());
    const main=h('div',{class:'nt-main'}), side=h('section',{class:'rcard nt-guide'}),
      work=h('section',{class:'rcard nt-work'});
    main.append(side,work);
    const best=state.best[i];
    side.append(h('small',null,i===mixed?msg('notation-final-quiz'):msg('notation-lesson-of', { index: (i+1), mixed })),h('h2',null,title(i)));
    if(best) side.append(h('b',null,msg('notation-best-first-try', { best })));
    if(!r){
      side.append(h('p',null,lesson?.text || msg('notation-try-one-question-from-each-lesson')),
        h('p',{class:'soft'},msg('notation-your-first-answer-counts-you-ll')));
      if(lesson)side.append(reading(msg('notation-more-on-musictheory-net'),'https://www.musictheory.net/lessons/'+lesson.link));
      if(card){
        work.append(h('h3',null,msg('notation-explore-the-symbols')),staff(card),
          h('div',{class:'nt-picks'},lesson.cards.map((c,j)=>{
            const b=button(c.label && lesson.cards.length>7?c.label:c.answer,'example'+j,()=>{example=j;draw('example'+j);if(c.midi)hear(c);});
            b.setAttribute('aria-pressed',String(example===j));
            b.setAttribute('aria-label',msg('notation-example', { value: c.answer, index: (j+1) }));
            return b;
          })),h('p',{role:'status'},card.why));
      }else work.append(h('h3',null,msg('notation-nine-questions')),h('p',null,msg('notation-choose-a-topic-to-revisit-it')),
        h('div',{class:'nt-picks'},lessons.map((l,j)=>button(l.title,'topic'+j,()=>open(j)))));
      work.append(h('div',{class:'lacts'},card?.midi && button(msg('notation-hear'),'hear',()=>hear(card)),
        button(msg('notation-start-quiz', { count: (lesson?.cards.length||mixed) }),'start',begin,true)));
    }else if(!pair){
      side.append(h('p',null,msg('notation-perfect', { first: r.score === r.total ? 'yes' : 'no' })));
      work.append(h('h3',null,msg('notation-quiz-result', { right: r.score, count: r.total })),
        h('p',null,r.score===r.total?msg('notation-try-the-next-challenge-or-practise'):msg('notation-you-worked-through-missed-cards-try', { value: (r.total-r.score) })),
        h('div',{class:'lacts'},button(msg('notation-review-lesson'),'study',study),button(msg('notation-try-again'),'again',begin),
          i<mixed?button(i===mixed-1?msg('notation-mixed-quiz'):msg('notation-next-lesson'),'next',()=>open(i+1),true):
            button(msg('notation-build-a-chord'),'chords',()=>g.enter('learn:theory'),true)));
    }else {
      side.append(h('p',null,r.review?msg('notation-review-left', { count: r.queue.length }):msg('notation-question-of', { count: (1+r.total-r.queue.length), value: r.total })),
        h('p',{class:'soft'},msg('notation-right-on-the-first-try', { value: r.score })),
        button(hint?msg('notation-hide-lesson'):msg('notation-review-lesson'),'study',study),hint && h('p',null,lesson.text));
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
      const message = answered ? (correct
        ? msg('notation-correct', { why: card.why })
        : msg('notation-reveal', { chosen: r.answer, answer: card.answer, why: card.why })) :
        hint?msg('notation-use-the-guide-to-check-the'):msg('notation-choose-one-answer-take-your-time');
      work.append(h('p',{role:'status',class:correct?'said ok':'said'},message),
        h('div',{class:'lacts'},card.midi && button(msg('notation-hear'),'hear',()=>hear(card)),
          !answered && button(hint?msg('notation-hide-hint'):msg('notation-hint'),'hint',()=>{hint=!hint;draw('hint');}),
          answered && button(r.queue.length>1?msg('notation-continue'):r.missed.length||!correct?msg('notation-review-misses'):msg('notation-see-results'),'continue',advance,true)));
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
  root.S88Rooms.stand({ view: () => String(i + 1), go: v => { if (+v >= 1 && +v <= mixed + 1 && +v !== i + 1) open(v - 1); } });
  return {paint(){},close(){voice.close();}};
};
})(window);

// Piano practice. Read existing two-hand library scores in a private SPL host.
// Do not execute song.put on the editor or play the reference part.
(function(root){
'use strict';
const {h}=root.S88Plain, Abc=root.S88Abc, name=n=>root.S88.noteName(n);
const originals=[
  ['bach-menuet-g','Minuet in G · Petzold','Anna Magdalena Bach’s notebook · BWV Anh. 114'],
  ['bach-prelude-c','Prelude in C · J. S. Bach','The Well-Tempered Clavier · BWV 846'],
  ['bach-invention-8','Invention No. 8 · J. S. Bach','F major · BWV 779']
];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function midi(n){
  if(typeof n==='number')return n;
  const [,letter,sign,oct]=/^([A-G])([#b]?)(-?\d+)$/.exec(n);
  return (+oct+1)*12+'C D EF G A B'.indexOf(letter)+(sign==='#'?1:sign==='b'?-1:0);
}
async function load(index){
  const response=await fetch('spl/scores/'+originals[index][0]+'.spl');
  if(!response.ok)throw Error('This score is unavailable.');
  let song;
  const r=await root.S88Spl.run(await response.text(),{
    has:id=>id==='song.put', check:()=>true,exec:(id,args)=>{song=args.value;return true;}
  });
  if(!r.ok||!song)throw Error('Cannot read this score.');
  const parts=[[],[]],beats=song.meter.num;
  let offset=0,end=0;
  for(const section of song.sections){
    const scene=song.scenes.find(s=>s.id===section.scene);
    song.tracks.forEach((t,j)=>{
      const p=t.patterns[scene.pats[j]];
      if(!p)return;
      for(const [step,n,l=1] of p.notes){
        const s=offset+step;
        parts[j].push({s,n:midi(n),l});
        end=Math.max(end,s+l);
      }
    });
    offset+=section.bars*16;
  }
  return {parts,beats,key:song.key,bpm:song.bpm,bars:Math.ceil(end/(beats*4))};
}
const button=(text,key,click)=>h('button',{class:'pl-b','data-k':key,type:'button',onclick:click},text);
const field=(label,input)=>h('label',null,label,input);
const pick=(key,items,onchange)=>h('select',{class:'pl-pick','data-k':key,onchange},items.map((x,j)=>h('option',{value:String(j)},x)));
const number=(key,min,max,value,onchange)=>h('input',{class:'pl-pick',type:'number',min,max,value,'data-k':key,
  onchange:e=>{const t=e.target;t.value=clamp(Math.round(+t.value||min),min,max);onchange();}});
const timing=ms=>Math.abs(ms)<25?'On time':Math.round(Math.abs(ms))+' ms '+(ms<0?'early':'late');

root.S88Sight=function(el,g,voice,route='sight'){
  const books=root.S88PianoBooks, groups=[originals,books.notebook,books.hanon];
  let library=originals;
  const {clock,exercise,windows}=root.S88SightTiming, time=clock();
  if(!Abc.onStyle){const css=h('style');document.head.append(css);Abc.onStyle=s=>{css.textContent+=s;};}
  const prefs='s88.sight.1';
  let saved={};try{saved=JSON.parse(localStorage.getItem(prefs))||{};}catch{}
  const starter=route==='sight' && new URLSearchParams(location.search).get('practice')==='minuet';
  if(starter)Object.assign(saved,{book:0,piece:0,hands:0,bpm:20,tolerance:1});
  let score,task,access,port,frame,closed=false,loading=0,run='idle',at=0,total=0,looping=false;
  let handNotes=[],marks=[],beatWidth=0,passes=0,snapshot=0;
  const page=h('div',{class:'sight'}),source=h('div',{class:'soft'}),guide=h('div',{class:'sr-guide'}),
    info=h('div',{class:'sr-info',role:'status'}),feedback=h('strong',{class:'sr-feedback'}),
    report=h('div',{class:'sr-report'}),position=h('strong'),count=h('b'),piano=h('div',{class:'sr-piano'}),
    ribbon=h('div',{class:'sr-ribbon'}),sign=h('div',{class:'sr-sign'}),gate=h('div',{class:'sr-gate'}),
    viewport=h('div',{class:'sr-view'},ribbon,gate,sign);
  const book=pick('book',['Piano favourites','Anna Magdalena Bach · 1725','Hanon · The Virtuoso Pianist'],()=>{chooseBook();changeScore();});
  book.setAttribute('aria-label','Collection');
  book.value=String(route==='notebook'?1:route==='hanon'?2:clamp(saved.book||0,0,2));
  const piece=pick('piece',[],changeScore);
  piece.setAttribute('aria-label','Piece');
  let passages=[];
  const passage=pick('passage',[],openPassage);
  passage.setAttribute('aria-label','Practice passage');
  const download=h('a',{class:'study-link'},'Save MIDI ↓');
  function chooseBook(){
    library=groups[+book.value];
    piece.replaceChildren(...library.map((entry,index)=>h('option',{value:String(index)},entry[1])));
    const preferred=saved.last?.[book.value];
    const index=preferred?library.findIndex(x=>x[0]===preferred):-1;
    piece.value=String(starter&&library===originals?0:index>=0?index:library===books.notebook?library.findIndex(e=>e[0]==='anna-magdalena-04'):library===originals?clamp(saved.piece||0,0,2):0);
  }
  const hands=pick('hands',['Right hand','Left hand','Both hands'],prepare);
  const tolerance=pick('tolerance',['Standard','Generous','Precise'],()=>{save();showWindow();});
  const mode=()=>['normal','wide','close'][+tolerance.value];
  const bpm=number('bpm',1,300,saved.bpm||48,tempo);
  let rate=+bpm.value;
  const from=number('from',1,1,1,()=>{if(+to.value<+from.value)to.value=from.value;prepare();});
  const to=number('to',1,1,1,()=>{if(+from.value>+to.value)from.value=to.value;prepare();});
  const offset=number('offset',-500,500,saved.offset||0,save);
  const speed=button('At tempo','tempo',()=>{bpm.value=score.bpm;tempo();});
  const play=button('Start','play',toggle),again=button('Restart','restart',()=>{reset();toggle();});
  const firstKey=button('Start on first note','first-key',()=>{
    if(run==='waiting'){reset();return;}
    if(g.playing())g.play();
    reset();run='waiting';firstKey.textContent='Cancel';
    feedback.textContent='Play '+name(task.targets[0].n)+' to start';
  });
  const loop=h('input',{type:'checkbox',onchange:e=>{looping=e.target.checked;}});
  const monitor=h('input',{type:'checkbox',checked:true,onchange:()=>voice.stop()});
  const connect=button('Connect MIDI','connect',connectMidi),inputs=h('select',{class:'pl-pick','aria-label':'MIDI input',hidden:true,onchange:selectPort});
  const controls=(...items)=>h('div',{class:'sr-controls'},items);
  chooseBook();
  hands.value=String(saved.hands||0);tolerance.value=String(saved.tolerance||0);
  page.append(controls(h('h2',null,'Piano sight-reading'),book,piece,passage,download),controls(hands,connect,inputs,
      button('Read music','notation',()=>g.enter('learn:notation'))),
    source,info,
    controls(play,firstKey,again,field('BPM',bpm),speed,field('Bars',from),field('to',to),
      button('All bars','all',()=>{if(!score)return;from.value=1;to.value=score.bars;prepare();}),field('Repeat',loop)),
    h('div',{class:'sr-strip'},position,feedback,count),viewport,report,
    controls(field('Timing',tolerance),guide,field('Piano sound',monitor)),
    piano,
    h('details',null,h('summary',null,'How to practise and adjust MIDI timing'),
      h('p',null,'Connect a USB MIDI keyboard or tap the piano below. Choose a hand and a few bars. Play each note as its centre crosses the blue line. Green means matched, gold means missed. A chord turns green once you play all its keys. Only the attack counts. Holding a note does not play it again.'),
      h('p',null,'The shaded strip is the timing allowance. Generous gives you more room. At very slow tempos the count-in takes at most four seconds. Change speed even while playing. Repeat gives you a fresh count-in after each pass.'),
      field('Input delay (ms)',offset),h('p',null,'Leave at zero to start. If a device consistently delivers notes late, enter its delay here. Positive values move those events earlier. Turn off Piano sound if your keyboard already makes sound.')));
  el.append(page);
  function save(){
    saved.last||={};saved.last[book.value]=library[+piece.value][0];
    try{localStorage.setItem(prefs,JSON.stringify({book:+book.value,last:saved.last,piece:+piece.value,hands:+hands.value,bpm:+bpm.value,offset:+offset.value,tolerance:+tolerance.value}));}catch{}
  }
  function tempo(){
    rate=+bpm.value;
    if(run==='playing'){
      const now=performance.now();
      if(time.at(now).beat<0)time.start(now,rate,score.beats);
      else time.change(now,rate);
    }
    showWindow();save();
  }
  function showWindow(){
    const {early,late}=windows(rate,mode());
    guide.textContent='Up to '+Math.round(early)+' ms early · '+Math.round(late)+' ms late';
    const px=beatWidth*rate/60000;
    gate.style.setProperty('--left',late*px+'px');gate.style.setProperty('--right',early*px+'px');
  }
  async function changeScore(){
    const id=++loading;
    passage.style.display='none';passages=[];
    stop();score=null;play.disabled=firstKey.disabled=again.disabled=speed.disabled=true;
    report.replaceChildren();source.textContent='Opening the score…';ribbon.replaceChildren();sign.replaceChildren();
    try{
      const entry=library[+piece.value],isMidi=library!==originals;
      download.hidden=!isMidi;
      if(isMidi){download.href=books.path(entry[0]);download.download=entry[0]+'.mid';}
      const data=isMidi?await books.load(entry[0]):await load(+piece.value);
      if(closed||id!==loading)return;
      passages=data.sections||[data];
      passage.replaceChildren(...passages.map((part,i)=>h('option',{value:String(i)},part.label||'')));
      passage.style.display=passages.length>1?'':'none';
      openPassage();
    }catch(e){if(!closed&&id===loading)source.textContent=e.message;}
  }
  function openPassage(){
    score=passages[+passage.value];
    if(!score)return;
    const midi=library!==originals;
    source.textContent=library[+piece.value][2]+' · '+(score.meter||score.beats+'/4')+' · '+score.bars+' bars'+(midi?' · Quarter-note BPM':'')+(passages.length>1?' · Passage '+(+passage.value+1)+' of '+passages.length:'');
    if(library===books.hanon&&+piece.value>=20)source.append(' · ',h('a',{href:'notebook/SOURCES.md',target:'_blank',rel:'noopener'},'Schirmer 1900 · RANOTE / Opuslin · CC BY 4.0'));
    speed.textContent='At tempo · '+score.bpm;
    from.max=to.max=score.bars;from.value=1;to.value=Math.min(4,score.bars);
    prepare();
  }
  function prepare(){
    if(!score)return;
    stop();save();passes=0;report.textContent='';
    const len=score.beats*4,base=(+from.value-1)*len;
    total=(+to.value-from.value+1)*score.beats;
    const parts=(+hands.value===2?[0,1]:[+hands.value]).map(j=>({
      clef:j?'bass':'treble',notes:score.parts[j].filter(n=>n.s>=base&&n.s<base+total*4).map(n=>({...n,s:score.triplets?Math.round((n.s-base)*.75)/.75:n.s-base}))
    }));
    handNotes=parts.flatMap(p=>p.notes);
    play.disabled=firstKey.disabled=again.disabled=speed.disabled=!handNotes.length;
    if(!handNotes.length){feedback.textContent='No notes here. Select more bars.';ribbon.replaceChildren();return;}
    drawScore(parts,len);keyboard();showWindow();reset();
  }
  function drawScore(parts,len){
    const resolution=score.triplets ? 0.75 : score.fine ? 2 : 1,scale=viewport.clientWidth<650?1.3:1.65;
    const width=len*(parts.some(p=>p.notes.some(n=>!Number.isInteger(n.s)))?30:20);
    const opts={evenGrid:true,triplets:score.triplets,fine:score.fine,key:score.key,barSteps:len*resolution,scale,dynamics:false};
    const rows=parts.map(part=>{
      const sig=Abc.engraveLine([{...part,notes:[]}],{...opts,meter:(score.meter||score.beats+'/4')});
      const bars=[],keysAt=new Map();
      for(const note of part.notes){
        const step=Math.round(note.s*resolution);
        if(!keysAt.has(step))keysAt.set(step,[]);
        keysAt.get(step).push(note.n);
      }
      for(let s=0;s<total*4;s+=len){
        const notes=part.notes.filter(n=>n.s>=s&&n.s<s+len).map(n=>({...n,s:Math.round(n.s*resolution),l:Math.round(n.l*resolution)}));
        bars.push(Abc.engraveLine([{clef:part.clef,notes}],{...opts,start:s*resolution,steps:len*resolution,barWidth:16*width/(len*resolution)}));
      }
      return {sig,bars,part,keysAt};
    });
    const sw=Math.ceil(Math.max(...rows.map(r=>r.sig.sigWidth)));
    beatWidth=width*scale/score.beats;
    sign.replaceChildren();ribbon.replaceChildren();marks=[];
    viewport.style.setProperty('--sig',sw+'px');
    for(const {sig,bars,part,keysAt} of rows){
      const top=Math.max(54,...bars.map(b=>b.staves[0]/scale+6));
      const height=top+Math.max(20,...bars.map(b=>(b.height-b.staves[0])/scale+5));
      const row=h('div',{class:'sr-row'});
      const clef=h('div',{html:sig.cut(sig.staves[0]/scale-top,height,sw/scale).sig});
      clef.style.setProperty('--staff',(top-24)*scale+'px');
      clef.style.setProperty('--gap',6*scale+'px');
      sign.append(clef);
      bars.forEach((bar,j)=>{
        const cell=h('div',{class:'sr-bar',html:bar.cut(bar.staves[0]/scale-top,height).svg});
        if(part===parts[0])cell.append(h('small',null,String(j+Number(from.value))));
        for(const e of cell.querySelectorAll('.score-note')){
          const s=+e.dataset.s0/resolution;
          const keys=keysAt.get(+e.dataset.s0)||[];
          // abc2svg packs equal-length chord heads into a single SVG text.
          // Split its x/y lists so each physical key can light independently.
          const glyphs=[];
          if(keys.length>1){
            keys.sort((a,b)=>a-b);
            for(const text of e.querySelectorAll('text')){
              const letters=Array.from(text.textContent);
              const xs=text.getAttribute('x')?.split(','),ys=text.getAttribute('y')?.split(',');
              if(letters.length!==keys.length || ys?.length!==keys.length || !xs)continue;
              for(const [j,letter] of letters.entries()){
                const head=text.cloneNode(false);head.textContent=letter;
                head.setAttribute('x',xs[j]||xs[0]);head.setAttribute('y',ys[j]);
                text.before(head);glyphs.push(head);
              }
              text.remove();break;
            }
          }
          e.dataset.keys=keys.join(',');
          if(keys.length)marks.push({e,s,keys,glyphs});
        }
        row.append(cell);
      });
      ribbon.append(row);
    }
  }
  function stop(){
    cancelAnimationFrame(frame);run='idle';play.textContent='Start';firstKey.textContent='Start on first note';voice.stop();
  }
  function reset(){
    stop();task=exercise(handNotes,mode());at=0;snapshot=0;
    const byNote=new Map(task.targets.map(t=>[t.s+'-'+t.n,t]));
    marks.forEach(m=>{
      m.notes=m.keys.map(n=>byNote.get(m.s+'-'+n));m.state='';m.e.removeAttribute('data-state');
      m.heads=m.glyphs.map((head,i)=>[head,m.notes[i]]);
      for(const head of m.glyphs)head.classList.remove('sr-hit');
    });
    feedback.textContent='Play when the note meets the line';
    paint(0);
  }
  function pause(){
    if(run!=='playing')return;
    const now=performance.now();at=time.at(now).beat;time.change(now,0);
    cancelAnimationFrame(frame);run='paused';play.textContent='Resume';voice.stop();
  }
  function toggle(){
    if(run==='playing')return pause();
    if(g.playing())g.play();
    if(run==='paused')time.change(performance.now(),rate);
    else{reset();time.start(performance.now(),+bpm.value,score.beats);feedback.textContent='Get ready';}
    run='playing';play.textContent='Pause';tick();
  }
  function paint(beat){
    const bar=Math.floor(beat/score.beats),within=beat-bar*score.beats;
    // The engraver insets each downbeat by 0.6 grid steps. Each quarter
    // spans four sixteenths or eight thirty-seconds in every meter.
    const x=(beat+.6/(score.triplets?3:score.fine?8:4))*beatWidth;
    ribbon.style.transform='translate3d('+(-x)+'px,0,0)';
    const {early,late}=windows(rate,mode()),bms=60000/rate;
    const label=beat<0?'In '+(-beat*bms/1000).toFixed(1)+' s':'Bar '+Math.min(+to.value,+from.value+bar)+' · beat '+(1+Math.floor(within));
    if(position.textContent!==label)position.textContent=label;

    for(const m of marks){
      const ms=run==='playing'?time.distance(m.s/4,beat):(beat-m.s/4)*bms,all=m.notes.every(t=>t.delta!=null);
      const state=all?'hit':ms>late?'miss':m.notes.some(t=>t.delta!=null)?'part':ms>=-early?'now':'';
      if(state!==m.state){m.e.dataset.state=state;m.state=state;}
      for(const [head,t] of m.heads)if(t.delta!=null && !head.classList.contains('sr-hit'))head.classList.add('sr-hit');
    }
    if(beat>=0&&feedback.textContent==='Get ready')feedback.textContent='Play now';
    if(run==='playing')position.style.setProperty('--pulse',String(1-(within%1)));
    const tally=task.tally();
    const text=tally.hits+' / '+tally.total+' notes · '+tally.extra+' extra';
    if(count.textContent!==text)count.textContent=text;
  }
  function tick(){
    const now=performance.now();
    at=time.at(now).beat;paint(at);
    // Let queued events arrive before grading the very last note.
    const tail=task.targets.at(-1).beat+windows(rate,mode()).late*rate/60000;
    if(at>=Math.max(total,tail) && !snapshot)snapshot=now;
    if(snapshot && now-snapshot>Math.max(120,+offset.value+80)){
      stop();
      const {hits,extra,total:n,median}=task.result();
      passes++;
      report.textContent='Pass '+passes+' · '+hits+' matched · '+(n-hits)+' missed · '+extra+' extra'+
        (median==null?'':' · Median timing · '+timing(median));
      const misses=new Map();
      for(const t of task.targets)if(t.delta==null){
        const bar=+from.value+Math.floor(t.beat/score.beats);
        misses.set(bar,(misses.get(bar)||0)+1);
      }
      if(misses.size && +from.value!==+to.value){
        const [bar]=[...misses].sort((a,b)=>b[1]-a[1])[0];
        report.append(' ',button('Practise bar '+bar,'retry',()=>{
          from.value=to.value=bar;prepare();
        }));
      }
      feedback.textContent='Pass complete';
      if(looping)toggle();
      return;
    }
    frame=requestAnimationFrame(tick);
  }
  const keys=new Map();
  function press(n,velocity,ms){
    const key=keys.get(n);
    key?.classList.add('down');
    if(monitor.checked)voice.playNote(voice.melodicTrack(),n,12000,velocity);
    if(run==='waiting'){
      const first=task.targets[0];
      if(!task.targets.some(t=>t.s===first.s&&t.n===n)){
        feedback.textContent=name(n)+' · Try '+name(first.n)+' to start';return;
      }
      time.start(ms-first.beat*60000/rate,rate,0);
      run='playing';play.textContent='Pause';firstKey.textContent='Start on first note';tick();
    }
    if(run!=='playing'){feedback.textContent=name(n);return;}
    const event=time.at(ms);
    if(!event.bpm)return;
    const match=task.press(n,event.beat,event.bpm,mode(),time.distance);
    feedback.textContent=name(n)+' · '+(match.reason||timing(match.delta));
    feedback.dataset.good=String(!!match.target);
    paint(at);
  }
  function release(n){
    keys.get(n)?.classList.remove('down');
    voice.releaseNote?.(voice.melodicTrack(),n);
  }
  function keyboard(){
    keys.clear();piano.replaceChildren();
    const pitches=handNotes.map(t=>t.n);
    const low=Math.floor(Math.min(...pitches)/12)*12,high=Math.floor(Math.max(...pitches)/12)*12+11;
    for(let n=low;n<=high;n++){
      const black=[1,3,6,8,10].includes(n%12);
      const k=h('button',{type:'button',class:black?'black':'white','aria-label':name(n),title:name(n)},n%12===0?name(n):'');
      k.onpointerdown=e=>{e.preventDefault();k.setPointerCapture(e.pointerId);press(n,88,e.timeStamp);};
      k.onlostpointercapture=e=>{release(n);};
      k.onclick=e=>{if(e.detail===0){press(n,88,e.timeStamp);setTimeout(()=>release(n),400);}};
      keys.set(n,k);piano.append(k);
    }
  }
  function message(e){
    const [status,n,v]=e.data,kind=status&240;
    if(kind===144&&v)press(n,v,(e.timeStamp>0?e.timeStamp:performance.now())-(+offset.value||0));
    else if(kind===128||kind===144)release(n);
  }
  function disconnect(){
    if(!port)return;
    port.removeEventListener('midimessage',message);
    root.S88MidiIO?.practiceInputs.delete(port.id);
    port=null;voice.stop();keys.forEach(k=>k.classList.remove('down'));
  }
  function selectPort(){
    disconnect();
    port=access.inputs.get(inputs.value);
    if(!port){info.textContent='No MIDI keyboard found. Plug one in or use the piano below.';return;}
    root.S88MidiIO?.practiceInputs.add(port.id);
    port.addEventListener('midimessage',message);
    info.textContent='Listening to '+(port.name||'MIDI keyboard');
  }
  function devices(){
    const list=[...access.inputs.values()].filter(x=>x.state!=='disconnected');
    inputs.replaceChildren(...list.map(p=>h('option',{value:p.id},p.name||'Keyboard')));
    inputs.hidden=list.length<2;
    if(port&&list.includes(port)){inputs.value=port.id;return;}
    if(port)pause();
    // Many stage keyboards expose a second port for transport controls.
    const piano=list.find(p=>/\bMIDI\b/i.test(p.name)&&!/\bDAW\b/i.test(p.name))
      || list.find(p=>!/\bDAW\b/i.test(p.name));
    if(piano)inputs.value=piano.id;
    selectPort();
  }
  async function connectMidi(){
    if(access){devices();return;}
    if(!navigator.requestMIDIAccess){info.textContent='Web MIDI unavailable. Use Chrome or Edge over HTTPS, or play the piano below.';return;}
    connect.disabled=true;
    try{
      access=await navigator.requestMIDIAccess();
      if(closed)return;
      access.addEventListener('statechange',devices);devices();connect.textContent='Check MIDI';
    }catch{info.textContent='MIDI access was unavailable. Allow MIDI in site settings or use the piano below.';}
    finally{connect.disabled=false;}
  }
  function visible(){if(document.hidden){if(run==='waiting')reset();else pause();}}
  document.addEventListener('visibilitychange',visible);
  changeScore();
  return {paint(){},close(){closed=true;stop();disconnect();access?.removeEventListener('statechange',devices);
    document.removeEventListener('visibilitychange',visible);voice.close();}};
};
})(window);

// DOM primitives shared by SPL mountNode and interactive editors.
(() => {
'use strict';
const icons = {
  sound:'M2 12h3l3-8 4 16 4-13 3 5h3', links:'M6 5h12M6 19h12M6 5l12 14M5 3v4M19 17v4',
  env:'M2 20 7 4l5 8h6l4 8', filter:'M2 8h9q4-8 6 2l4 10', cube:'M12 2 3 7v10l9 5 9-5V7L12 2m-9 5 9 5 9-5m-9 5v10',
  loop:'M7 7h10a5 5 0 0 1 5 5v1M17 17H7a5 5 0 0 1-5-5v-1M10 4 7 7l3 3m4 4 3 3-3 3',
  rewind:'M5 4v16M19 5 8 12l11 7Z', energy:'M2 17 8 8l5 6 8-11M2 21h20',
  learn:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  play:'M6 4v16l13-8Z',
  stop:'M5 5h14v14H5Z', plus:'M12 4v16M4 12h16', compact:'M3 4h18M3 20h18M8 9l4 4 4-4',
  copy:'M8 8h12v13H8ZM15 5V3H3v13h2', trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  edit:'M4 20l1-5L17 3l4 4L9 19ZM14 6l4 4', steps:'M2 19h6v-5h6V9h7V4',
  undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8', redo:'M15 5l6 6-6 6m6-6H10q-7 0-7 8',
  video:'M3 5h13v14H3ZM16 10l5-3v10l-5-3', library:'M4 4v16M9 4v16M14 5l5 15',
  perform:'M3 5h18v14H3ZM9 5v14M15 5v14M6 5v7M12 5v7',
  tools:'M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6h4V4ZM13 14v6h4v-6Z',
  shuffle:'M3 6h4l10 12h4m-3-3 3 3-3 3M3 18h4l3-4m4-4 3-4h4m-3-3 3 3-3 3',
};
function icon(parent, key) {
  if (!Object.hasOwn(icons,key)) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','ds-icon');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path = document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d', icons[key]);
  svg.append(path); parent.prepend(svg);
}
function lfoActive(patch,index){
  const src=[2,3,12,13][index];
  return !!src && patch?.lfo?.[index]?.depth!==0 && !!patch?.mod?.some(
    r=>r?.amt && r.dst && r.dst!=='OFF' && (r.src===src || r.via===src)
  ) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
window.S88Studio = {icon,lfoActive};
})();

(() => {
'use strict';
const DS=window.S88Studio;
function dialog(name,label){
  const d=document.createElement('dialog');
  d.className='studio-dialog '+name;
  d.setAttribute('aria-label',label);
  d.onclose=()=>d.remove();
  document.body.append(d);
  return d;
}
DS.fullVideo=(gone)=>{
  if(document.querySelector('.video-screen'))return;
  const d=document.createElement('div');
  d.className='studio-dialog video-screen';
  d.setAttribute('role','dialog');
  d.setAttribute('aria-label','Full screen video');
  const previous=document.activeElement;
  document.body.append(d);
  d.innerHTML='<canvas id="video-full-output" width="1536" height="864"></canvas><button class="btn">Exit full screen</button>';
  const exit=d.querySelector('button');
  const close=()=>{
    if(document.fullscreenElement===d)document.exitFullscreen().catch(()=>{});
    if(!d.isConnected)return;
    d.remove();
    previous?.focus();
    gone?.();
  };
  exit.onclick=close;d.close=close;
  d.onkeydown=e=>{
    if(e.key==='Escape')close();
    if(e.key==='Tab')e.preventDefault();
  };
  d.onfullscreenchange=()=>{if(!document.fullscreenElement)close();};
  exit.focus();
  // Embedded hosts may deny native fullscreen. CSS still fills the viewport.
  d.requestFullscreen?.().catch(()=>{});
};
DS.learn=({room,genre,stop})=>{
  const d=dialog('learn-panel','Learn');
  d.innerHTML=`<header><button type="button" class="btn" data-back>‹ Lessons</button>
    <h2>Learn</h2><button class="btn" data-close>Close</button></header>
    <section class="lesson-list"></section>`;
  const list=d.querySelector('.lesson-list'),back=d.querySelector('[data-back]');
  const title=d.querySelector('h2');
  let frame;
  function leave(){
    if(frame){
      const child=frame.contentWindow;
      if(child?.S88State?.U.room.id)child.S88C.exec('room.leave');
      frame.remove();frame=null;
    }
    title.textContent='Learn';
    list.hidden=false;back.hidden=true;
    d.classList.remove('in-lesson');
  }
  function open(kind,id,name){
    stop();
    const query=new URLSearchParams({[kind]:id});
    const band=id==='genres'||id==='genre-ears';
    if(band&&genre)query.set('genre',genre);
    title.textContent=band&&genre?name+' · '+genre:name;
    list.hidden=true;back.hidden=false;
    d.classList.add('in-lesson');
    frame=document.createElement('iframe');
    frame.title=name;
    frame.src='machine.html?'+query;
    d.append(frame);
  }
  const groups=[
    ['Guided practice','room',[
      ['fux','Fux','Write a second voice and check each interval.'],
      ['genres','Genre coach','Build a section from drums to melody.'],
      ['genre-ears','Genre ears','Listen to the band one part at a time.'],
      ['ear','Ear training','Identify pitches, intervals and chords.'],
      ['harmony-lab','Harmony Lab','Explore keys and chord relationships.'],
      ['form','Song form','Explore how sections fit together.']
    ]],
    ['Sound design','room',[
      ['east-coast','East Coast','Shape a sound with filters and envelopes.'],
      ['west-coast','West Coast','Build a voice with a modular patch.'],
      ['acid-line','Acid line','Try slides and accents on a sequencer.']
    ]],
    ['Courses','course',[
      ['counterpoint','Counterpoint'],['harmony','Harmony'],['bass','Bass'],['drums','Drums']
    ]]
  ];
  for(const [heading,kind,items] of groups){
    const h=document.createElement('h3');h.textContent=heading;list.append(h);
    for(const [id,name,detail] of items){
      const button=document.createElement('button');
      button.type='button';button.textContent=name;
      button.dataset.lesson=kind+'-'+id;
      if(detail){
        const hint=document.createElement('span');hint.textContent=detail;button.append(hint);
      }
      button.onclick=()=>open(kind,id,name);
      list.append(button);
    }
  }
  back.hidden=true;
  back.onclick=()=>{leave();list.querySelector('button').focus();};
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.onclose=()=>{leave();d.remove();};
  d.addEventListener('keydown',e=>e.stopPropagation());
  d.showModal();
  if(room)d.querySelector('[data-lesson="room-'+room+'"]').click();
};
DS.energy=({song,bars,track,apply,studies,genres,guideSeed,arrange,plan:planLanes,dynamics,transition,profiles=[],selectedProfile,draft,creator,composerGenre,composerCurve,curves,formOf,sectionLevels,genreDefault,audition,coach})=>{
  const d=dialog('energy-editor','Draw energy');
  d.innerHTML=`<header><h2>Energy</h2><select aria-label="Energy mode"><option value="composer">Genre composer</option><option value="score">Adapt a score</option><option value="mix">Automate mix</option></select>
    <select aria-label="Tracks"><option value="-1">All tracks</option></select>
    <button class="btn" data-cancel>Cancel</button></header>
    <section class="energy-source">
      <label>Source score<select aria-label="Score"></select></label>
      <label>Genre style<select aria-label="Genre"></select></label>
      <label>Seed<input type="number" min="1" max="9000" aria-label="Genre seed"></label>
      <button class="btn" data-new>New seed</button>
    </section>
    <section class="composer-settings">
      <select aria-label="Composer genre"></select>
      <div class="curve-choices" role="group" aria-label="Energy shape"></div>
    </section>
    <p></p>
    <div class="energy-graph">
    <button role="slider" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" data-entry="keys"></button>
    <button role="slider" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" data-entry="drums"></button>
    <canvas tabindex="0" role="slider" aria-label="Energy by bar" aria-valuemin="0" aria-valuemax="100"></canvas></div>
    <div class="energy-caption"><output class="energy-cast"></output><button class="btn" data-creator>Genre Lab</button></div>
    <footer><label><input type="checkbox" value="level" checked> Level</label>
    <label><input type="checkbox" value="cutoff" checked> Filter</label>
    <label><input type="checkbox" value="sendA"> Send A</label>
    <button class="btn" data-defaults>Reset entries</button>
    <button class="btn" data-reset>Flatten</button>
    <button class="btn" data-coach>Genre coach</button>
    <button class="btn primary" data-apply>Apply</button></footer>
    <small role="status"></small>`;
  const mode=d.querySelector('[aria-label="Energy mode"]'),select=d.querySelector('[aria-label="Tracks"]');
  const genre=d.querySelector('[aria-label="Genre"]'),score=d.querySelector('[aria-label="Score"]');
  const canvas=d.querySelector('canvas'), g=canvas.getContext('2d');
  song.tracks.forEach((tr,i)=>select.add(new Option(tr.name||'Track '+(i+1),i)));
  select.value=String(track);
  const seed=d.querySelector('input[type=number]');
  const custom=new Map(profiles.map(p=>['custom/'+p.id,p]));
  const saved=song.band?.energyProfile;
  let projectGenre=saved?'custom/'+saved.id:song.band?.genre;
  if(saved?.bpm && JSON.stringify(custom.get(projectGenre))!==JSON.stringify(saved)){
    projectGenre='project/'+saved.id;
    custom.set(projectGenre,saved);
  }
  if(custom.size){
    const group=document.createElement('optgroup');
    group.label='Genre Lab';
    for(const [key,p] of custom)group.append(new Option(key.startsWith("project/")?"Project · "+p.name:p.name,key));
    genre.append(group);
  }
  for(const row of genres.slice().sort((a,b)=>a.name.localeCompare(b.name)))genre.add(new Option(row.name,row.name));
  score.add(new Option('Choose score…',''));
  const source=()=>studies[score.selectedIndex-1];
  for(const row of studies)score.add(new Option(row.title,row.name));
  genre.value=genres.some(g=>g.name===song.band?.genre)?song.band.genre:'SYNTHWAVE';
  const previous=selectedProfile?'custom/'+selectedProfile:projectGenre;
  if(custom.has(previous))genre.value=previous;
  if(draft?.score)score.value=draft.score;
  if(!selectedProfile && draft?.genre)genre.value=custom.has(draft.genre)?draft.genre:draft.base;
  if(!genre.value)genre.selectedIndex=0;
  const profile=()=>custom.get(genre.value);
  const composing=()=>mode.value==='composer';
  const style=d.querySelector('[aria-label="Composer genre"]');
  for(const option of genre.options)if(!custom.has(option.value))style.add(new Option(option.text,option.value));
  style.value=composerGenre||song.band?.genre||'SYNTHWAVE';
  if(!style.value)style.selectedIndex=0;
  const resolution=512;
  let choice,priorChoice,layout;
  for(const name of curves||[]){
    const button=document.createElement('button');
    button.className='btn';
    button.dataset.shape=name;
    button.textContent=name[0]+name.slice(1).toLowerCase();
    const glyph=document.createElementNS('http://www.w3.org/2000/svg','svg');
    glyph.setAttribute('viewBox','0 0 40 18');
    glyph.setAttribute('aria-hidden','true');
    const line=document.createElementNS(glyph.namespaceURI,'path');
    line.setAttribute('d',({AUTO:'M2 14H10V8H18V12H26V3H38',RISE:'M2 15L38 3',
      FALL:'M2 3L38 15',ARC:'M2 15Q20 -10 38 15',WAVE:'M2 14L11 3L20 14L29 3L38 14',FLAT:'M2 9H38'})[name]);
    glyph.append(line);button.prepend(glyph);
    button.onclick=()=>setShape(name);
    d.querySelector('.curve-choices').append(button);
  }
  let session=null;
  const playhead=document.createElement('span');
  playhead.style.cssText='position:absolute;top:0;bottom:0;width:2px;background:#d35529;pointer-events:none';
  playhead.hidden=true;
  canvas.parentElement.append(playhead);
  function stopPreview(){
    session?.abort();
    session=null;
    playhead.hidden=true;
    if(composing()){
      submit.textContent='Play';
      d.querySelector('small').textContent='Ready';
    }
  }
  function setShape(shape){
    stopPreview();
    choice=Array.isArray(shape)?'Freehand':shape||'AUTO';
    layout=formOf(style.value,guideSeed(style.value),null,shape);
    cursor=0;
    bars=Array.isArray(shape)?shape.length-1:resolution;
    values=Array.isArray(shape)?shape.slice():Array.from({length:bars+1},(_,i)=>{
      const bar=i/bars*(layout?.total||0);
      const sec=layout?.secs.find(s=>s.start+s.bars>bar)||layout?.secs.at(-1);
      return (sec?.level??50)/100;
    });
    paint();
  }
  style.onchange=()=>setShape(composerCurve(style.value)||genreDefault(style.value));
  if(selectedProfile||draft||song.band?.energy)mode.value='score';
  if(!studies.length||!genre.value){mode.value='mix';mode.disabled=true;}
  const edits=new Map(draft?.edits);
  if(!draft && song.band?.energyEntries)edits.set(projectGenre,song.band.energyEntries);
  if(selectedProfile)edits.delete(genre.value);
  const syncSeed=()=>{
    seed.value=genre.value===projectGenre && song.band?.energy && song.band.seed || guideSeed(genre.value);
  };
  genre.onchange=syncSeed;
  if(genre.value)syncSeed();
  if(draft?.seed)seed.value=draft.seed;
  d.querySelector('[data-creator]').onclick=()=>{
    creator({score:score.value,genre:genre.value,seed:+seed.value,line:values.slice(),base:preview?.base||profile()?.base||genre.value,
      profile:profile(),edits:[...edits],keys:source()?Math.round(preview.threshold*100):profile()?.keys??45,drums:source()?Math.round(preview.drumEntry*100):profile()?.drums??65});
    d.close();
  };
  d.querySelector('[data-new]').onclick=()=>{seed.value=1+((+seed.value+Math.floor(Math.random()*8999))%9000);};
  const mixBars=bars;
  let sections=song.sections;
  const submit=d.querySelector('[data-apply]');
  const arranging=()=>mode.value==='score';
  const coachButton=d.querySelector('[data-coach]');
  coachButton.onclick=()=>{stopPreview();coach(style.value);};
  function configure(){
    coachButton.hidden=!composing();
    const active=arranging();
    const study=source();
    d.querySelector('.energy-source').hidden=!active;
    canvas.parentElement.classList.toggle('with-entries',active && !!study);
    select.hidden=active||composing();
    d.querySelector('.composer-settings').hidden=!composing();
    d.querySelector('[data-cancel]').textContent=composing()?'Close':'Cancel';
    d.querySelector('[data-reset]').hidden=composing();
    for(const label of d.querySelectorAll('footer label'))label.hidden=active||composing();
    d.querySelector('p').textContent=active?'Draw the energy line. Drag the side tabs to set when instruments join.':'Draw higher to lift the sound or lower to soften it.';
    submit.textContent=active?'Arrange score':'Apply';
    if(active && !study)d.querySelector('p').textContent='Choose a score for the notes and rhythm. Genre sets the instruments, feel and effects.';
    sections=active && study?study.order.map(name=>({name,bars:study.parts[name].bars})):song.sections;
    bars=active?sections.reduce((n,s)=>n+s.bars,0):mixBars;
    if(composing()){
      bars=values?values.length-1:resolution;sections=[];
      submit.textContent='Play';
      d.querySelector('p').textContent='Draw across sections · Gold marks the average energy';
    }
    const prior=values;
    if(prior)values=Array.from({length:bars+1},(_,i)=>prior[Math.round(i*(prior.length-1)/bars)]);
    cursor=0;
  }
  // Changing mode must never resample the score through a shorter mix.
  const lines=new Map();
  let currentLine=mode.value;
  function switchLine(){
    stopPreview();
    lines.set(currentLine,values);
    currentLine=mode.value==='mix'?'mix/'+select.value:mode.value;
    values=lines.get(currentLine);
    configure();
    if(!values)load();
  }
  mode.onchange=switchLine;
  score.onchange=configure;
  let cursor=0,last=null,backup,values;
  const tracks=()=>+select.value<0?song.tracks.map((_,i)=>i):[+select.value];
  function plan(){
    const targets=Array.from(d.querySelectorAll(':checked:not(option)'),n=>n.value);
    return planLanes(values,tracks(),targets);
  }
  const defaults=d.querySelector('[data-defaults]');
  const handles=[...d.querySelectorAll('[data-entry]')];
  let previewKey,preview;
  function changeEntry(handle,value){
    edits.set(genre.value,{...edits.get(genre.value),[handle.dataset.entry]:Math.max(0,Math.min(100,Math.round(value)))});
    paint();
  }
  defaults.onclick=()=>{edits.delete(genre.value);paint();};
  for(const handle of handles){
    let drag;
    handle.onfocus=handle.onblur=()=>requestAnimationFrame(()=>{if(d.open)paint();});
    handle.onpointerdown=e=>{
      if(drag||e.button!==0)return;
      handle.setPointerCapture(e.pointerId);
      drag={y:e.clientY,value:+handle.getAttribute('aria-valuenow'),prior:edits.get(genre.value)};
      paint();
    };
    handle.onpointermove=e=>{
      if(drag&&handle.hasPointerCapture(e.pointerId))
        changeEntry(handle,drag.value+(drag.y-e.clientY)*100/(canvas.clientHeight-36));
    };
    handle.onpointercancel=()=>{
      if(!drag)return;
      if(drag.prior)edits.set(genre.value,drag.prior);
      else edits.delete(genre.value);
    };
    handle.onlostpointercapture=()=>{drag=null;paint();};
    handle.onkeydown=e=>{
      const step=e.shiftKey?10:1;
      const delta={ArrowUp:step,ArrowRight:step,ArrowDown:-step,ArrowLeft:-step,Home:-100,End:100}[e.key];
      if(delta===undefined)return;
      e.preventDefault();
      changeEntry(handle,+handle.getAttribute('aria-valuenow')+delta);
    };
  }
  function paint(){
    const w=canvas.clientWidth,h=canvas.clientHeight,r=window.devicePixelRatio||1;
    canvas.width=w*r;canvas.height=h*r;g.scale(r,r);
    const x=i=>i*w/bars,y=v=>18+(1-v)*(h-36);
    g.fillStyle='#edf6f6';g.fillRect(0,0,w,h);
    const cast=d.querySelector('.energy-cast');
    cast.parentElement.hidden=!arranging();
    const entries=edits.get(genre.value);
    const adapting=arranging() && !!source();
    defaults.hidden=!adapting;
    defaults.disabled=!entries;
    for(const handle of handles)handle.hidden=!adapting;
    if(adapting){
      const key=[score.value,genre.value,seed.value,entries?.keys,entries?.drums].join('/');
      if(key!==previewKey){
        preview=dynamics(source(),genre.value,+seed.value,profile(),entries);
        previewKey=key;
      }
    }
    if(arranging() && !adapting){preview=null;cast.textContent='Draw a curve now or choose a score to see the parts.';}
    if(adapting){
      const split=preview.drums?-2:-1;
      const voices=preview.sounds.slice(0,split).join(' + ');
      const bands=[{at:preview.threshold,name:preview.sounds.at(split),color:'#f0b54c33'}];
      if(preview.drums)bands.push({at:preview.drumEntry,name:preview.sounds.at(-1),color:'#eb795341'});
      handles[1].hidden=!preview.drums;
      bands.forEach(({at,name},i)=>{
        const handle=handles[i],pct=Math.round(at*100);
        handle.style.top=y(at)+'px';
        handle.setAttribute('aria-label',name+' entry');
        handle.setAttribute('aria-valuenow',pct);
        handle.title='Drag to set when '+name+' joins';
        handle.textContent=handle.matches(':active,:focus-visible')?pct:'≡';
      });
      for(const band of bands){
        g.fillStyle=band.color;g.fillRect(0,0,w,y(band.at));
        g.fillStyle='#76592755';g.fillRect(0,y(band.at),w,1);
      }
      cast.textContent=voices+' · Left adds '+bands[0].name+(preview.drums?' · Right adds '+bands[1].name:'');
      preview.bands=bands;
    }
    if(composing()){
      for(const button of d.querySelectorAll('[data-shape]'))
        button.setAttribute('aria-pressed',button.dataset.shape===choice);
      const spans=layout?.secs||[];
      const levels=choice==='Freehand'?sectionLevels(values,spans):spans.map(s=>s.level);
      g.fillStyle='#c9ddde';
      for(let j=1;j<8;j++)g.fillRect(0,y(j/8),w,1);
      for(let j=1;j<layout?.total;j++)g.fillRect(w*j/layout.total,18,1,h-36);
      g.font='700 11px system-ui';
      spans.forEach((s,i)=>{
        const left=w*s.start/layout.total,width=w*s.bars/layout.total;
        g.fillStyle=i%2?'#314d55':'#45636a';g.fillRect(left,0,width,18);
        g.fillStyle='#89a9ad';g.fillRect(left,0,1,h);
        g.fillStyle='#f9ffff';
        const label=s.role;
        if(width>15)g.fillText(g.measureText(label).width+6<width?label:label[0],left+4,13);
        g.fillStyle='#405762';
        if(width>22)g.fillText(String(s.start+1),left+4,h-4);
        g.fillStyle='#b67520';
        g.fillRect(left+1,y(levels[i]/100)-1,Math.max(1,width-2),3);
      });
      submit.disabled=!layout;
      if(!session)d.querySelector('small').textContent=layout?style.value+' · '+choice+' · Preview here · Your project stays intact':'This genre has no editable section map.';
      canvas.setAttribute('aria-label','Composer energy by section');
    }else canvas.setAttribute('aria-label','Energy by bar');
    let bar=0;
    g.font='600 12px system-ui';
    for(const [i,s] of sections.entries()){
      const len=(s.bars||4)*(s.repeat||1);
      g.fillStyle='#c6d9de';g.fillRect(x(bar),0,1,h);
      if(x(len)>22){g.fillStyle='#405762';g.fillText(s.name||String(i+1),x(bar)+5,15);}
      if(adapting && i+1<sections.length){
        const cue=transition(values[bar],values[bar+len],preview,+seed.value);
        if(cue){
          const up=cue.mode==='BUILD';
          g.fillStyle=up?'#005849':'#773b60';
          const label=x(len)>66?(up?'↑ Build':'↓ Echo'):(up?'↑':'↓');
          g.fillText(label,x(bar+len)-g.measureText(label).width-3,h-5);
        }
      }
      bar+=len;
    }
    g.fillStyle='#78929a';g.fillRect(0,y(.5),w,1);
    g.beginPath();values.forEach((v,i)=>g.lineTo(x(i),y(v)));
    g.lineWidth=3;g.strokeStyle='#006963';g.stroke();
    g.lineTo(w,composing()?h-18:h);g.lineTo(0,composing()?h-18:h);g.closePath();g.fillStyle='#0aaa9636';g.fill();
    g.beginPath();g.arc(x(cursor),y(values[cursor]),5,0,2*Math.PI);g.fillStyle='#073d40';g.fill();
    const pct=Math.round(values[cursor]*100);
    canvas.setAttribute('aria-valuenow',pct);
    const layers=adapting?preview.bands.filter(b=>values[cursor]>=b.at).map(b=>b.name):[];
    const extra=layers.length?', add '+layers.join(' and '):'';
    canvas.setAttribute('aria-valuetext',(cursor===bars?'End':'Bar '+(cursor+1))+', '+pct+' percent'+extra);
    if(composing()){
      const sec=layout?.secs.find(s=>s.start+s.bars>cursor/bars*layout.total)||layout?.secs.at(-1);
      canvas.setAttribute('aria-valuetext',(sec?.role||style.value)+', '+pct+' percent');
      return;
    }
    if(arranging()){
      const study=source();
      if(!study){
        submit.disabled=true;
        d.querySelector('small').textContent='To change the current project’s sound, select Automate mix.';
        return;
      }
      submit.disabled=!seed.value||!seed.checkValidity();
      d.querySelector('small').textContent='Adaptation · '+study.author+' · '+study.edition+' · Opens as an undoable project change.';
      return;
    }
    const n=plan().written.length;
    d.querySelector('[data-apply]').disabled=!n;
    d.querySelector('small').textContent=n+' energy lanes · Existing manual lanes and inactive filters are skipped.';
  }
  function load(){
    if(composing()){setShape(composerCurve(style.value)||genreDefault(style.value));return;}
    if(arranging()){
      const line=draft?.line||song.band?.energy;
      values=Array.from({length:bars+1},(_,i)=>line?.[Math.round(i*(line.length-1)/bars)]??.5);
      paint();return;
    }
    const old=song.automation?.find(l=>l.id==='energy-'+tracks()[0]+'-level');
    const level=song.tracks[tracks()[0]].level??80;
    values=Array.from({length:bars+1},(_,i)=>old?.points[i]?.bar===i?
      Math.max(0,Math.min(1,.5+(old.points[i].val*100-level)/34)):.5);
    paint();
  }
  function draw(e){
    const box=canvas.getBoundingClientRect();
    const px=e.clientX-box.left;
    cursor=px<4?0:px>box.width-4?bars:Math.round(bars*px/box.width);
    const p={x:cursor,y:1-(e.clientY-box.top-18)/(box.height-36)};
    window.S88Control.stroke(values,last||p,p);
    if(composing())choice='Freehand';
    last=p;paint();
  }
  canvas.onpointerdown=e=>{
    if(last||e.button!==0||composing()&&!layout)return;
    stopPreview();
    priorChoice=choice;backup=values.slice();canvas.setPointerCapture(e.pointerId);draw(e);
  };
  canvas.onpointermove=e=>{if(last&&canvas.hasPointerCapture(e.pointerId))draw(e);};
  canvas.onlostpointercapture=()=>{last=null;};
  canvas.onpointercancel=()=>{choice=priorChoice;values=backup;last=null;paint();};
  canvas.onkeydown=e=>{
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    if(composing()&&layout){
      const index=layout.secs.findIndex(s=>cursor/bars*layout.total<s.start+s.bars);
      const i=index<0?layout.secs.length-1:index;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        const sec=layout.secs[Math.min(layout.secs.length-1,Math.max(0,i+(e.key==='ArrowRight'?1:-1)))];
        cursor=Math.round((sec.start+sec.bars/2)*bars/layout.total);
      }else{
        stopPreview();
        const sec=layout.secs[i],step=(e.shiftKey?.01:.05)*(e.key==='ArrowUp'?1:-1);
        for(let k=0;k<=bars;k++){
          const bar=k/bars*layout.total;
          if(bar>=sec.start&&(bar<sec.start+sec.bars||k===bars))values[k]=Math.max(0,Math.min(1,values[k]+step));
        }
        choice='Freehand';
      }
      paint();return;
    }
    cursor=Math.min(bars,Math.max(0,cursor+(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0)));
    values[cursor]=Math.min(1,Math.max(0,values[cursor]+(e.key==='ArrowUp'?.05:e.key==='ArrowDown'?-.05:0)));
    paint();
  };
  d.onchange=paint;
  d.querySelector('[data-new]').addEventListener('click',paint);
  seed.oninput=paint;
  select.onchange=switchLine;
  d.querySelector('[data-cancel]').onclick=()=>d.close();
  d.querySelector('[data-reset]').onclick=()=>{values.fill(.5);paint();};
  d.addEventListener('close',stopPreview);
  submit.onclick=async()=>{
    if(composing()){
      if(session){stopPreview();return;}
      const curve=choice==='Freehand'?values.slice():choice;
      const controller=session=new AbortController();
      const {signal}=controller;
      const status=d.querySelector('small');
      submit.textContent='Stop';
      status.textContent='Preparing '+style.value+'…';
      const finish=()=>{
        if(signal.aborted)return;
        const failed=playhead.hidden;
        stopPreview();
        status.textContent=failed?'Preview unavailable. Press Play to retry.':'Ready';
      };
      try{
        await audition(style.value,curve,signal,steps=>{
          if(signal.aborted)return;
          if(playhead.hidden){
            composerCurve(style.value,curve);
            status.textContent=style.value+' · Playing';
          }
          playhead.hidden=false;
          playhead.style.left=100*(steps/16/layout.total%1)+'%';
        },finish);
      }catch(error){console.error(error);finish();}
      return;
    }
    if(arranging())arrange(score.value,genre.value,+seed.value,values,profile(),edits.get(genre.value));
    else apply(plan());
    d.close();
  };
  const current=song.band?.energy && studies.find(s=>s.title===song.band.study?.title);
  if(current&&!draft)score.value=current.name;
  if(mode.value==='mix')currentLine='mix/'+select.value;
  configure();d.showModal();load();
  const observer=new ResizeObserver(paint);
  observer.observe(canvas);
  d.addEventListener('close',()=>observer.disconnect());
};
})();

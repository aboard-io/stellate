// One phone instrument. The grid reads the active pattern and sends the same
// commands as Notes. Handing off to the workstation keeps the live document.
window.studioReady=(async () => {
  const {S88K:K,S88Chords:H,S88:M, S88C:C, S88Doc:Doc, S88App:A, S88Edits:E, S88Ops:O} = window;
  const styled=K.studioStyles();
  const status=document.getElementById('studio-progress');
  status.textContent='Loading drum kit and voices';
  await Promise.all([M.ready, styled, window.S88L.presetsReady('kits')]);
  Doc.load(A.INIT.song());
  if (window.S88Boot.failed().length) throw Error('Studio startup failed');

  const cards=A.editorStudios.filter(c=>c.tools);
  const params=new URLSearchParams(location.search), route=document.body.dataset.studio;
  const direct=cards.find(c=>c.id===route);
  const slug=direct?(params.get('from')||'acid'):route;
  const preview=slug==='preview' && window.frameElement?.dataset.source;
  if (!preview && !A.splStudios.includes(slug)) throw Error('Unknown studio');
  const src=preview || await window.S88L.fetchText('spl/studios/'+slug+'.spl');
  if (!src || !window.S88Spl.parse(src).uses?.includes('studio')) throw Error('Missing studio definition');
  const spec=await A.readStudio(src,window.S88G.iconSizes);
  const key = 'stellate.'+slug+'.draft', positionKey = key+'.position';
  let draft, storage = !preview;
  if (storage) try { draft = JSON.parse(localStorage.getItem(key)); } catch { storage = false; }
  const tracks=spec.parts.map(part=>part.track), voices=tracks.filter(t=>t!==0);
  const first=tracks[0];
  const initialSteps=track=>spec.parts.find(part=>part.track===track)?.steps??16;
  const padDefaults=Array(8).fill(0);
  for (const {pad,steps} of spec.pads) padDefaults[pad]=steps??0;
  const hasPadDefaults=padDefaults.some(Boolean);
  const barsFor=(track,len)=>Math.ceil(len*(M._internal.DIV_STEPS[M.song.tracks[track].div??1]||1)/16);
  const initialBars=()=>Math.max(barsFor(0,Math.max(...padDefaults)),...tracks.map(t=>barsFor(t,initialSteps(t))));
  function emptyPart(name,track) {
    const p=E.newPattern(name,initialSteps(track));
    if (!track && hasPadDefaults) p.padSteps=padDefaults.slice();
    return p;
  }
  let banks;
  async function loadSounds(song) {
    const sounds=song ? tracks.flatMap(i=>i?[song.tracks[i].patch]:song.tracks[i].kit) :
      [...window.S88L.loadPresets('kits').find(k=>k.name===spec.kit).kit,voices.length && window.S88L.loadPresets('patches').find(p=>p.name===spec.voice).patch];
    if (!sounds.some(p=>p?.ops?.some(o=>['SAMPLE','TABLE','GRAIN','VECTOR'].includes(o.type)))) return;
    status.textContent='Loading waveforms';
    await (banks ??= window.S88Web.loadStudioBanks());
  }
  async function install(song) {
    await loadSounds(song);
    if (song) A.setSong(song,spec.title);
    else {
      await C.exec('song.init', {}, {confirmed:true});
      C.exec('file.rename',{value:spec.title});
      A.selectTrack(0);
      await C.exec('preset.load',{for:'kit',name:spec.kit});
      Doc.dispatch([O.set(['progs',0,'chords'],[]),O.set(['prog'],{text:'',bars:2})]);
    }
    for (const t of voices) {
      if (song && song.tracks[t].mode===1) continue;
      A.selectTrack(t);
      C.exec('track.mode',{v:1});
      await C.exec('preset.load',{for:'patch',name:spec.voice});
      C.exec('track.follow',{t,value:0});
      // Earlier Acid drafts shared the unused third track across sections.
      if (song) {
        const patterns=M.song.scenes.map(sc=>E.newPattern(sc.name,initialSteps(t)));
        Doc.dispatch([O.set(['tracks',t,'patterns'],patterns),
          ...patterns.map((_,i)=>O.set(['scenes',i,'pats',t],i))]);
      }
    }
    if (!song) {
      const ops=tracks.flatMap(t=>{
        const p=M.song.scenes[0].pats[t], len=initialSteps(t);
        return M.song.tracks[t].patterns[p].len===len?[]:E.setPatternLength(M.song,t,p,len);
      });
      const bars=initialBars();
      if (bars>M.song.sections[0].bars) ops.push(O.set(['sections',0,'bars'],bars));
      if (hasPadDefaults) ops.push(O.set(['tracks',0,'patterns',M.song.scenes[0].pats[0],'padSteps'],padDefaults.slice()));
      if (ops.length) Doc.dispatch(ops);
    }
    Doc.clearHistory();
  }
  await install(draft);
  const surface=K.studio(slug,spec.title,()=>dirty=true,()=>{held=null;if(!record) Doc.seal();},spec.stepLengths);
  const {btn,row,text,grid,bar,picker,keyboard}=surface;
  let selected=M.song.sections[0].scene,t=first,s=0,pad=spec.pads[0].pad,oct=3,expanded=true;
  let lesson=null,tool='hit',panel='',chord=0,record=false,dirty=true,resetting=false,saving=false;
  let held,message='',files=[],source=null,lastPosition,saveTimer,noticeTimer;
  function notice(value) {
    message=value;
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>{
      if (message===value) {message='';dirty=true;}
    },3000);
    dirty=true;
  }
  // A scene may occur more than once. Keep the position as well as its
  // identity so a repeat can be launched, removed or moved on its own.
  let slot=0;
  const index=()=>M.song.sections[slot]?.scene===selected?slot:Math.max(0,M.song.sections.findIndex(x=>x.scene===selected));
  const partLabel=(track=t)=>spec.parts.find(o=>o.track===track).label;
  let sourceTrack=t, savedParts=false, readId=0;
  const current=()=>E.sceneOf(M.song,index());
  // Keep the last pitch of a silent step in the draft UI, never in the score.
  const rests=new Map();
  const restKey=i=>[selected,t,current().pats[t],i].join('/');
  const pattern=()=>M.song.tracks[t].patterns[current().pats[t]];
  const sounding=()=>{
    if(!A.playing()) return -1;
    const reported=M.status?.section;
    if(reported>=0 && M.song.sections[reported]?.scene===M.song.scenes[A.playingScene()]?.id) return reported;
    if(M.transport?.mode==='SONG') {
      const at=A.sectionAtBar((M.transport.posSteps||0)/16);
      if(at>=0 && M.song.sections[at].scene===M.song.scenes[A.playingScene()]?.id) return at;
    }
    return A.sectionOfScene(A.playingScene());
  };
  const cursor=()=>sounding()===index()?A.playStep(t):null;
  const elapsed=(track,pat,step)=>step==null?null:(M.trackState?.[track]?.pass||0)*pat.len+step;
  if (draft) try {
    const pos=JSON.parse(localStorage.getItem(positionKey));
    if (pos && M.song.sections.some(x=>x.scene===pos.selected)) {
      selected=pos.selected;slot=pos.slot??0;
      t=tracks.includes(pos.t)?pos.t:pos.bass===false?0:first;
      expanded=pos.expanded??!pos.arranging;
      if (spec.pads.some(x=>x.pad===pos.pad)) pad=pos.pad;
      if (Array.isArray(pos.rests)) for (const entry of pos.rests) {
        if (Array.isArray(entry) && typeof entry[0]==='string' && Number.isInteger(entry[1]) && entry[1]>=24 && entry[1]<=84)
          rests.set(entry[0],entry[1]);
      }
      if (Number.isInteger(pos.s)&&pos.s>=0&&pos.s<pattern().len) s=pos.s;
    }
  } catch {}
  const build=document.documentElement.dataset.build;
  let updateReady=false, reopening=false;
  if (window.top===window && build && build!=='dev' && 'serviceWorker' in navigator) {
    const workers=navigator.serviceWorker;
    // Only a newly activated worker can replace an untouched launch.
    // A stale controller replying to the first probe must never roll it back.
    const initial=workers.controller;
    let untouched=true;
    const interacted=()=>{untouched=false;};
    for (const event of ['pointerdown','keydown','click','wheel','touchstart'])
      window.addEventListener(event,interacted,{capture:true,once:true,passive:true});
    const identify=()=>workers.controller?.postMessage('stellate.build');
    workers.addEventListener('message',e=>{
      if (e.source!==workers.controller || e.data?.type!=='stellate.build') return;
      const available=e.data.version!==build;
      if (available && workers.controller!==initial && untouched && !reopening &&
          performance.now()<45000 && !document.hidden && !A.playing() && !record && !saving &&
          !resetting && !Doc.canUndo() && storage) {
        // Nothing to save. Let the new build read the latest draft, even
        // if another tab has changed it since this page opened.
        reopening=true;
        location.reload();
        return;
      }
      if (available && !updateReady && !message) notice('Update ready in Files');
      updateReady=available;
      dirty=true;
    });
    workers.addEventListener('controllerchange',identify);
    identify();
    // A home-screen app can resume the same document for days.
    document.addEventListener('visibilitychange',()=>{
      if (document.hidden) return;
      identify();
      workers.getRegistration().then(reg=>reg?.update()).catch(()=>{});
    });
  }
  function updateStudio() {
    if (!updateReady || A.playing() || record || saving || resetting) return;
    persist();
    if (!storage) return notice('Draft unavailable. Use Save first.');
    remember();
    location.reload();
  }
  function pin() {
    A.selectTrack(t);
    A.U.page='notes';
    A.U.roll.editCell={k:index(),t,p:current().pats[t],existing:true};
  }
  function focusSection() {
    slot=index();selected=current().id;
    A.U.arrange.at=index();
    if (!A.playing()) Doc.dispatch(E.sceneNow(M.song,E.sceneIndex(M.song,selected)),{history:false,label:'FOCUS'});
    pin();
    dirty=true;
  }
  function persist() {
    clearTimeout(saveTimer);
    if (storage && !resetting && !reopening) try { localStorage.setItem(key,JSON.stringify(M.song)); } catch { storage=false; }
  }
  function changed(why) {
    if (why==='engine'||resetting) return;
    dirty=true;
    message='';
    clearTimeout(saveTimer);
    saveTimer=setTimeout(persist,150);
  }
  window.addEventListener('pagehide',persist);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) persist();});
  function remember() {
    if (lesson) return;
    const pos=JSON.stringify({selected,slot:index(),t,s,pad,expanded,rests:[...rests]});
    if (!storage||pos===lastPosition) return;
    try { localStorage.setItem(positionKey,pos); lastPosition=pos; } catch {}
  }
  function disarm() { held=null; record=false; Doc.seal(); }
  function loop() {
    M.start();
    if (!A.playing()) { focusSection(); C.exec('transport.loop'); }
    else A.transport({type:'LAUNCH_SCENE',i:E.sceneIndex(M.song,selected),k:-1});
    pin();
  }
  // Navigate within the song without cueing another scene or ending a take.
  function showSections() {
    if (panel==='files') message='';
    panel=''; surface.closePicker();
    if (!record) expanded=false;
    surface.reveal('section'+index());
  }
  // The selected scene is local to the studio. Keep it with the edit so
  // undoing a deletion can find the original, even in the middle of a song.
  const sectionEdits=new WeakMap();
  function editSections(ops,label,after) {
    const before=index();
    if (!Doc.dispatch(ops,{label})) return false;
    sectionEdits.set(Doc.history.at(-1),{before,after});
    slot=after;selected=M.song.sections[slot].scene;
    panel=''; surface.closePicker();
    surface.reveal('section'+index());
    focusSection();
    disarm();
    return true;
  }
  function historyStep(redo) {
    disarm();
    const edit=sectionEdits.get((redo?Doc.future:Doc.history).at(-1));
    if (redo) A.redo(); else A.undo();
    if (edit) {
      slot=redo?edit.after:edit.before;
      selected=M.song.sections[slot].scene;
      panel=''; surface.closePicker();
      surface.reveal('section'+index());
    }
    focusSection();
  }
  function select(i,keepPart=false) {
    disarm();
    const same=i===index();
    selected=M.song.sections[i].scene;slot=i;
    if (!keepPart) expanded=false;
    panel=''; surface.closePicker();
    focusSection();
    if (A.playing()&&!same) C.exec('section.launch',{k:i});
    surface.reveal('section'+i);
    pin();
  }
  const sceneRoom = () => E.sceneRoom(M.song) &&
    tracks.every(t=>M.song.tracks[t].patterns.length<E.PATTERNS_MAX);
  const room=()=>M.song.sections.length<512 && sceneRoom();
  function insertPart(source,k,unlink=false,localLane=null) {
    if (!sceneRoom() || (!unlink && M.song.sections.length>=512)) return;
    const song = M.song, at = unlink?k:index()+1;
    const scene = O.clone(E.sceneOf(song,index()));
    scene.id = E.newSceneId(song);
    let number = song.scenes.length+1;
    while (song.scenes.some(x=>x.name===spec.title+' '+number)) number++;
    scene.name = spec.title+' '+number;
    const ops = tracks.map(t=>{
      const p = !source || (t===2 && source.tracks[t].mode!==1) ? emptyPart(scene.name,t) :
        O.clone(source.tracks[t].patterns[E.sceneOf(source,k).pats[t]]);
      scene.pats[t] = song.tracks[t].patterns.length;
      p.name = scene.name;
      // Unlinking from a parameter must leave its next drag local too.
      if (localLane && t===localLane.track) p.lanes.push(localLane.lane);
      return O.insert(['tracks',t,'patterns'],scene.pats[t],p);
    });
    ops.push(O.insert(['scenes'],song.scenes.length,scene));
    if (unlink) ops.push(O.set(['sections',k,'scene'],scene.id));
    else ops.push(...E.addSection(song,at,scene.id,source?source.sections[k].bars:Math.max(initialBars(),song.sections[k].bars)));
    if (!editSections(ops,unlink?'UNLINK PATTERNS':'ADD SECTION',at)) message='Could not edit section';
  }
  function repeatSection(from) {
    const at=index()+1, source=M.song.sections[from];
    if(!source || M.song.sections.length>=512) return;
    editSections(E.addSection(M.song,at,source.scene,source.bars),'REPEAT SECTION',at);
  }
  function remove() {
    // Release the private patterns too. Undo restores all tracks and the
    // scene together, even when it came before later patterns on disk.
    const song = M.song, scene = E.sceneOf(song,index()), ops = [];
    const k=index(), next=Math.min(k,song.sections.length-2);
    if (E.sceneSections(song,k).length>1) {
      editSections(E.removeSection(song,k),'REMOVE REPEAT',next);
      return;
    }
    for (const t of tracks) {
      if (!song.scenes.some(x=>x!==scene && x.pats[t]===scene.pats[t]))
        ops.push(...E.deletePattern(song,t,scene.pats[t]));
    }
    ops.push(...E.deleteScene(song,E.sceneIndex(song,scene.id)));
    if (next>=0 && !editSections(ops,'REMOVE SECTION',next)) message='Could not remove section';
  };

  // SPL chooses the controls. The same destination table as Notes
  // supplies the name and native range for each seven-bit lane.
  const takes=new Map((spec.sliders||[]).filter(o=>o.record).map(({key})=>{
    const dest=M.destOf(A.destFor('patch.value',{key}).id);
    return [key,dest];
  }));
  const recordedIds=new Set([...takes.values()].map(d=>d.id));
  const recordLabel=spec.recordLabel||'Record moves';
  const laneFor=key=>pattern().lanes.find(l=>l.dst===takes.get(key).id);
  function takeStep(lane,step) {
    if (!lane) return step;
    const pos=M.laneIndex(lane,step,M.trackState?.[t]?.pass||0,pattern().len);
    return pos<0?null:pos;
  }
  function write(key,value) {
    const pos=cursor();
    if (!record || pos==null || pos>=pattern().len) return;
    const p=current().pats[t], path=['tracks',t,'patterns',p,'lanes'];
    const lane=laneFor(key), j=lane?pattern().lanes.indexOf(lane):pattern().lanes.length;
    const step=takeStep(lane,pos);
    if (step==null) return;
    const {min,max,id}=takes.get(key);
    value=Math.round((value-min)*127/(max-min));
    if (lane?.vals[step]===value) return;
    const vals=lane?lane.vals.slice():Array(pattern().len).fill(-1);
    vals[step]=value;
    const op=lane?O.set([...path,j,'vals'],vals):O.insert(path,j,{
      dst:id,shape:'GLIDE',intensity:100,on:1,play:'LOOP',vals});
    Doc.dispatch([op],{merge:'studio.take',label:'RECORD MOVES'});
  }
  function erase() {
    disarm();
    const path=['tracks',t,'patterns',current().pats[t],'lanes'];
    Doc.dispatch(pattern().lanes.flatMap((l,j)=>recordedIds.has(l.dst)?[O.remove(path,j)]:[]).reverse(),{label:'CLEAR MOVES'});
  }
  async function save() {
    saving=true;
    try { notice((await window.S88L.saveSongCopy())+' in Files'); }
    catch { notice('Save failed. Try again.'); }
    finally { saving=false; dirty=true; }
  }
  async function browse(partsOnly=false) {
    if (!partsOnly) surface.root.scrollTop=0;
    else surface.reveal('copyPart');
    const id=++readId, view=partsOnly?'sources':'files';
    panel=view; savedParts=partsOnly;
    source=null; files=[]; message='Opening Files';
    try {
      const family=new RegExp('^'+spec.title+'( [0-9]+)*$');
      const list=await window.S88L.api('listSongs');
      if (id!==readId || panel!==view) return;
      files=list.filter(x=>family.test(x.name)).sort((a,b)=>b.modified-a.modified);
      message=files.length?'Choose a saved copy':'No saved copies yet';
    } catch { if (id===readId && panel===view) message='Could not read Files'; }
    dirty=true;
  }
  async function inspect(item) {
    const id=++readId, view=panel;
    message='Reading '+item.name;
    try {
      const disk=await window.S88PNG.importSong(window.S88PNG.fromB64(item.png));
      if (id!==readId || panel!==view) return;
      const song=JSON.parse(disk.json);
      const legacy=spec.title==='ACID' && song.tracks[0].kit[0].name==='CLUB KICK';
      const active=legacy && song.tracks[2].mode!==1?tracks.filter(t=>t!==2):tracks;
      if (disk.samples.length || song.media?.length || window.S88Schema.validate(song).length ||
          song.tracks[0].mode!==3 || !song.sections.length ||
          (!legacy && song.tracks[0].kit[0].name!==spec.firstPad) ||
          active.some(t=>new Set(song.scenes.map(sc=>sc.pats[t])).size!==song.scenes.length ||
            t && (song.tracks[t].mode!==1 || song.tracks[t].patch.name!==spec.voice)) ||
          song.tracks.some((tr,i)=>!active.includes(i)&&tr.patterns.some(p=>p.notes.length)))
        throw Error('Open in Files');
      source=song; message=item.name+' / '+song.bpm+' BPM';
      if (panel==='sources') showSource(song);
    } catch { if (id===readId && panel===view) message='Try '+item.name+' in the full editor'; }
    dirty=true;
  }
  async function reset(song) {
    if (!await surface.ask('Replace draft? Copies stay in Files.')) return;
    disarm();
    surface.root.inert=resetting=true;
    try {
      C.exec('transport.stop');
      document.body.append(status);
      await install(song);
      rests.clear();
      selected=M.song.sections[0].scene;slot=0;
      t=first; tool='hit'; pad=spec.pads[0].pad; s=chord=0; expanded=true;
      panel='';surface.closePicker(); surface.root.scrollTop=0;
      focusSection();
    } finally { status.remove(); surface.root.inert=resetting=false; }
    changed();
  }
  const standalone=window.top===window && !preview;
  function studios() {
    panel=panel==='studios'?'':'studios';
    surface.closePicker();
    message='';
    if (panel) surface.root.scrollTop=0;
    else surface.reveal('section'+index());
  }
  let card,toolName,loading=false;
  function partButton(id,track,label,click,on,extra={}) {
    const muted=!!M.song.tracks[track].mute;
    const side=btn('mute'+track,'',()=>C.exec('track.mute',{t:track}),muted,false,
      {icon:'mixMute',col:'rec',tip:(muted?'Unmute ':'Mute ')+partLabel(track)});
    return btn(id,label,click,on,false,{font:'small',side,...extra});
  }
  function choosePart(track) {
    disarm(); t=track; expanded=true; pin();
    surface.closePicker();
  }
  async function openTools(info) {
    if (record || resetting || loading) return;
    panel='tools'; card=info; toolName=info.tools[0].name;
    surface.closePicker(); surface.root.scrollTop=0;
    loading=dirty=true;
    try {
      await A.loadStudioTools();
      toolName=info.tools.find(({name})=>A.studioOn({name,t}))?.name||toolName;
    } catch {
      if (panel==='tools') {panel='studios';notice('Could not load tools. Try again.');}
    } finally {loading=false;dirty=true;}
  }
  function tools() {
    if (loading) return text('Loading the chip controls...');
    const family=A.STUDIOS.find(c=>c.id===card.id);
    row([btn('pattern','Pattern',()=>{panel='';expanded=true;surface.reveal('part'+t);},null,false,{icon:'left'}),
      btn('toolMenu',card.title,studios,true,false,{icon:card.icon,iconSize:24}),
      btn('toolFull','Editor',()=>full(card.id),null,A.playing()||saving,{icon:'right',tip:'Stop to open a copy in the full editor'})],40);
    row(spec.parts.map(({track,label})=>partButton('toolPart'+track,track,label,()=>choosePart(track),t===track)));
    text(partLabel()+' / All sections');
    if (card.tools.length>1) grid(card.tools.map(({name},i)=>{
      const active=A.studioOn({name,t});
      return btn('toolChoice'+i,name,()=>{toolName=name;},name===toolName,false,
        {font:'small',icon:active?'check':null,tip:name+(active?', on this track':'')});
    }),2);
    const f=family.tools.find(o=>o.name===toolName);
    if (!f) return text('Unknown tool in '+card.title+'.');
    const args={t,name:toolName}, slot=A.studioSlot(args);
    const list=A.inserts(M.song.tracks[t]);
    if (slot<0) {
      text(card.tools.length===1?toolName+' / '+f.tip:f.tip);
      const ready=C.can('studio.put',args);
      row([btn('toolAdd','Add '+toolName,()=>{C.exec('studio.put',args);pin();},null,!ready,{icon:'plus',primary:true})],40);
      if (!ready) text(C.whyNot('studio.put',args));
      playSurface();
    } else {
      const insert=list[slot],enabled=insert.on!==0;
      row([btn('toolBypass',enabled?'On':'Bypassed',()=>C.exec('insert.bypass',{t,slot}),enabled,false,{icon:'power'}),
        btn('toolRemove','Remove',()=>C.exec('studio.put',args),null,false,{icon:'trash'})]);
      const knobs=window.S88D.insertParams(insert,M.song);
      const guide=A.studioGuide({t,slot});
      const tape=A.tapeDuration({t,slot});
      if (tape!==null) {
        const name=n=>n?A.durationName(n):'Free ms';
        surface.duration('tapeLength','Loop',tape,{
          values:A.tapeLengths(),name,
          help:'One turn passes four heads. Choose Free ms to set the time by hand.'
        },value=>{
          const args={t,slot,value};
          if (!C.exec('insert.duration',args)) notice(C.whyNot('insert.duration',args));
        },!enabled);
        if (tape) text(tape*15/M.song.bpm>6.4?'Tape limit reached. Choose a shorter loop.':
          'Four echoes per turn. Length follows the song tempo.');
      }
      if (guide?.choices.length) {
        text(guide.hint);
        row(guide.choices.map(({label,click,on,disabled,tip},i)=>btn('compare'+i,label,click,on,disabled,{tip})));
      }
      const slider=k=>{
        const {label,min=0,max=100,def}=knobs[k];
        const binding=C.bind('insert.param',{t,slot,k},{label,min,max,def});
        const control=guide?.face?.controls[k];
        if (control?.unit) {
          binding.fmt=v=>A.faceValue(control,v,max);
          binding.valueText=binding.fmt(binding.get());
        }
        row([{id:'toolKnob'+k,...binding,selected:k===guide?.k && enabled}],42);
      };
      // Keep the SPL comparison, its knob and the instrument together.
      if (knobs[guide?.k]) slider(guide.k);
      playSurface();
      knobs.forEach((_,k)=>{if(k!==guide?.k && !(tape && k===0)) slider(k);});
    }
    if (list.length) {
      text('Signal order / '+list.length+' of 3 slots');
      list.forEach((x,i)=>{
        const name=x.type==='USER'?M.song.micro?.[x.prog]?.name:x.type;
        const guide=x.type==='USER'?A.studioToolInfo(M.song.micro?.[x.prog]):null,group=cards.find(c=>c.id===guide?.id);
        row([btn('toolSlot'+i,(i+1)+'  '+name,()=>{
          card=group; toolName=guide.name;
          surface.root.scrollTop=0;
        },i===slot,!group,{font:'small',icon:guide?.icon}),
        btn('slotPower'+i,'',()=>C.exec('insert.bypass',{t,slot:i}),x.on!==0,false,{icon:'power',width:44,tip:'Bypass '+name})]);
      });
    }
  }
  function playSurface() {
    text(M.song.tracks[t].mute?'Unmute '+partLabel()+' to hear it.':card.play);
    if (!t) {
      const pat=pattern();
      playPads(pat,elapsed(t,pat,cursor()));
      return;
    }
    // A release belongs to the track that received the press, even if a
    // second finger has since changed parts. No steps are written here.
    const track=t;
    piano(undefined,n=>{M.start(); A.notesParts.audition(n);},n=>{
      M.start();
      M.liveNoteOn(track,n,100);
      return ()=>M.liveNoteOff(track,n);
    });
  }
  function studioPicker() {
    const busy=A.playing() || record || saving || resetting;
    const ready=!busy && storage;
    text(!storage?'Draft unavailable. Use Save before leaving.':saving?'Wait for Save to finish.':
      busy?'Stop to switch songs. Track tools stay available.':'Each loop app keeps its draft. Switching clears Undo.');
    const apps=A.splStudios.map(id=>({id,...A.splMetadata['studios/'+id]}));
    const buttons=items=>grid(items.map(({id,title,icon,about})=>{
      const current=id===slug;
      return btn('studio-'+id,title,()=>{
        if (current) return studios();
        if (!ready) return;
        persist();
        if (!storage) return notice('Draft unavailable. Use Save first.');
        remember();
        location.assign('?studio='+id+(id==='loss'?'&from='+slug:''));
      },current,!current && !ready,{icon,iconSize:24,tip:title+(current?', current':'')+'. '+about});
    }),2,44);
    const loss=A.editorStudios.find(c=>c.id==='loss');
    buttons(apps);
    text('Loss / Record loops from a copy of this song');
    buttons([loss]);
    text(record?'End the take to edit effects.':'Shape '+partLabel()+' while the song plays');
    grid(cards.map(info=>btn('studio-'+info.id,info.title,()=>openTools(info),null,record||resetting||loading,
      {icon:info.icon,iconSize:24,tip:info.title+'. '+info.about})),2,44);
    text('Tap the selected studio to return to your song.');
  }
  async function full(studio) {
    const arranging=!expanded; persist();
    const dialog=window.frameElement?.closest('dialog.studio-preview');
    if (dialog) {
      if (!await surface.ask('Replace the editor song? Undo restores it.')) return;
      const {S88App:app,S88V:screen,S88C:commands}=window.parent;
      const k=index();
      app.setSong(JSON.stringify(M.song));
      screen.U.arrange.at=k;
      if (!arranging) commands.exec('cell.editNotes',{k,t});
      else commands.exec('go.arrange');
      if (screen.U.lo.on) screen.lo.go(arranging?'arrange':'notes');
      dialog.close();
      return;
    }
    try {
      sessionStorage.setItem('stellate.handoff',JSON.stringify({song:M.song,k:index(),t,arranging,studio}));
      location.assign('?fromStudio');
    } catch { message='Use Save to keep edits'; }

  };
  // Use the draft itself as the exercise. Only explicit taps change the
  // song, through the same kit and section edits as the regular view.
  const goal=()=>spec.guide.steps[lesson.step];
  function startLesson() {
    if (!room() && spec.guide.steps.some(step=>step.goal==='copy')) return notice('No room for another section');
    if (M.song.tracks[0].mute) return notice('Unmute '+partLabel(0)+' first');
    const available=spec.pads.find(p=>!A.padOff(M.song.tracks[0],p.pad));
    if (!available) return notice('Unmute a drum first');
    lesson={step:0,original:index(),copy:null,heard:new Set(),waiting:null,touched:false,track:t,tool,pad,s};
    if (A.padOff(M.song.tracks[0],pad)) pad=available.pad;
    choosePart(0); tool='hit'; panel=''; message='';
    surface.root.scrollTop=0;
  }
  function endLesson() {
    t=lesson.track; tool=lesson.tool; pad=lesson.pad; s=lesson.s; pin();
    lesson=null;
    showSections();
  }
  function hearSection(k) {
    M.start();
    A.transport({type:'SECTION',k,i:E.sceneIndex(M.song,M.song.sections[k].scene),audition:true});
  }
  const lessonLinked=()=>lesson.copy!==null &&
    M.song.sections[lesson.original].scene===M.song.sections[lesson.copy].scene;
  const patternAt=i=>M.song.tracks[0].patterns[E.sceneOf(M.song,i).pats[0]];
  // A.playStep filters out patterns other than the edited copy. The
  // comparison and its progress check both need the sounding pattern.
  const lessonClock=i=>sounding()===i && M.playSteps?.[0]>=0 &&
    M.status?.cur?.[0]===E.sceneOf(M.song,i).pats[0]?elapsed(0,patternAt(i),M.playSteps[0]):null;
  function lessonHeader() {
    const {original,copy,heard,waiting,step}=lesson;
    const {goal:action,ask,done,miss,linked,late}=goal();
    const track=M.song.tracks[0];
    const hits=i=>{
      const p=patternAt(i);
      return new Map(p.notes.filter(n=>n.s<E.padLength(p,n.n) && !A.padOff(track,n.n)).map(n=>[n.n+'/'+n.s,n]));
    };
    let hint=lesson.touched && miss?miss:ask;
    const span=i=>A.loopSpan(M.song.sections[i],track.div,patternAt(i).len).steps;
    if (action==='hit') {
      const notes=hits(original), end=span(original);
      lesson.ready=[...notes.values()].some(n=>n.s<end);
      if (notes.size && !lesson.ready) hint=late||ask;
    }
    if (action==='copy') {
      lesson.ready=copy!==null && !lessonLinked();
      if (lessonLinked()) hint=linked||ask;
    }
    if (action==='vary') {
      const a=hits(original),b=hits(copy);
      const delta=[...a,...b].filter(([key])=>a.has(key)!==b.has(key)).map(([,n])=>n);
      const first=delta.sort((x,y)=>x.s-y.s)[0];
      lesson.ready=!!first && first.s<Math.min(span(original),span(copy));
      lesson.change=lesson.ready?first:null;
      lesson.added=first && b.has(first.n+'/'+first.s);
      if (first && !lesson.ready) hint=late||ask;
    }
    if (action==='compare') {
      if (waiting!==null && (lessonClock(waiting)??-1)>=lesson.change.s) {
        heard.add(waiting); lesson.waiting=null;
      }
      lesson.ready=heard.size===2;
    }
    const success=action==='vary'?(lesson.added?goal().added:goal().removed)??done:done;
    lesson.feedback=(lesson.ready?success:hint).replaceAll('{original}',String(original+1))
      .replaceAll('{copy}',String((copy??original+1)+1)).replaceAll('{end}',String(span(original)));
    if (lesson.change) {
      const drum=spec.pads.find(o=>o.pad===lesson.change.n);
      lesson.drum=drum?padLabel(drum):'Drum';
      lesson.feedback=lesson.feedback.replaceAll('{step}',String(lesson.change.s+1))
        .replaceAll('{drum}',()=>lesson.drum);
    }
    surface.lessonProgress(spec.guide.title,step,spec.guide.steps.length,lesson.ready,lesson.feedback);
    row([btn('lessonExit','Sections',endLesson,null,false,{icon:'left'}),
      btn('play',A.playing()?'Stop':'Play',()=>{
        if (A.playing()) {lesson.waiting=null; C.exec('transport.stop');}
        else hearSection(index());
      },A.playing(),false,{icon:A.playing()?'stop':'play'})]);
    const last=step+1===spec.guide.steps.length;
    surface.lessonFooter(lesson.feedback,lesson.ready,last,()=>{
      if (!lesson.ready||last) return endLesson();
      lesson.step++;lesson.touched=false;lesson.waiting=null;
      surface.root.scrollTop=0;
    });
  }
  function lessonBody() {
    const {original,copy,heard}=lesson;
    const action=goal().goal;
    if (action==='hit'||action==='vary') {
      text('Section '+(index()+1)+' / '+partLabel());
      const pat=pattern(), tick=elapsed(t,pat,cursor()), current=playPads(pat,tick);
      if (current.off) text('This drum is silent. Choose another pad.');
      else {
        text(current.label+' / '+E.padLength(pat,pad)+' steps');
        stepGrid(E.padLength(pat,pad),tick,stepNotes(pat));
      }
    } else {
      const listen=action==='compare';
      for (const i of [original,copy]) {
        if (i===null) continue;
        const active=sounding()===i;
        const state=lesson.waiting===i?(active?'Listening':'Queued'):heard.has(i)?'Played':active?'Playing':'';
        surface.section('hear'+i,(i===original?'Original':lessonLinked()?'Repeat':'Copy')+' '+(i+1),()=>{
          lesson.waiting=i; hearSection(i);
        },active,score(M.song,i,active),active?M.playSteps:null,null,!listen,
          listen?state||'Tap to play':M.song.sections[i].bars+(M.song.sections[i].bars===1?' bar':' bars'));
        if (listen) {
          const pat=patternAt(i);
          surface.lessonRhythm('hear'+i,lesson.drum,lesson.change,pat,E.padLength(pat,lesson.change.n),lessonClock(i));
        }
      }
      if (!listen && copy===null) {
        const add=repeat=>{
          if (lesson.copy!==null) return;
          if (repeat) repeatSection(original);
          else insertPart(M.song,original);
          if (index()!==original) lesson.copy=index();
        };
        const choices=[btn('copy','Copy section',()=>add(false),null,false,{icon:'dup',primary:true})];
        if (goal().linked) choices.push(btn('repeatSection','Repeat',()=>add(true),null,false,{icon:'link'}));
        row(choices,44);
      } else if (lessonLinked()) {
        row([btn('unlinkPatterns','Unlink',()=>insertPart(M.song,copy,true),null,false,{icon:'dup'})],44);
      }
    }
  }
  function transport() {
    if (lesson) return lessonHeader();
    const playing=A.playing(), looping=A.chart().state==='LOOPING SCENE';
    row([btn('play','',()=>{
      M.start(); disarm();
      if (playing) C.exec('transport.stop'); else C.exec('section.launch',{k:index()});
      pin();
    },playing,false,{icon:playing?'stop':'play',tip:playing?'Stop':'Play',iconSize:24,primary:true,width:46}),
    btn('loop','',()=>{
      disarm();
      if (looping) C.exec('transport.play'); else loop();
    },looping,false,{icon:'loop',iconSize:24,width:42,tip:looping?'Continue through the song':'Repeat the selected section'}),
    bar('tempo','BPM','song.bpm'),
    btn('undo','',()=>historyStep(false),null,!Doc.canUndo(),{icon:'undo',iconSize:24,tip:'Undo',width:37}),
    btn('redo','',()=>historyStep(true),null,!Doc.canRedo(),{icon:'redo',iconSize:24,tip:'Redo',width:37}),
    btn('song',String(index()+1),showSections,null,false,{icon:'pSong',width:52,tip:'Back to section '+(index()+1)})],36);
  }
  function fileBar() {
    const looping=A.chart().state==='LOOPING SCENE';
    row([...(standalone?[btn('studios',spec.title,studios,panel==='studios',false,
      {icon:A.splMetadata['studios/'+slug].icon,iconSize:24,tip:'Studios, '+spec.title})]:[]),
      btn('save','Save',save,null,saving,{icon:'save',iconSize:24,tip:saving?'Saving':'Save'}),
      btn('open','Files',()=>{
        if (panel==='files') {panel='';message='';surface.reveal('section'+index());}
        else browse();
      },panel==='files',false,updateReady?{icon:'down',tip:'Files, update ready'}:{icon:'folder',iconSize:24})],34);
    const now=sounding();
    const editing=(record?'Rec ':'Edit ')+(index()+1)+' of '+M.song.sections.length+(expanded?' / '+partLabel():'');
    const position=now<0?E.songBars(M.song)+' bars':
      (looping?'Loop ':'Playing ')+(now+1);
    text(message||(panel==='tools'?[card.title,spec.title+' / '+partLabel(),position]:
      [spec.title,editing,position]).join('    '),'amber');
  }
  function chordScope(song,p) {
    if (song.sections.length===1 && song.progs.length===1) return;
    const users=song.progs.map(()=>[]);
    song.sections.forEach((_,i)=>{
      const prog=A.progOfScene(song,E.sceneOf(song,i));
      users[song.progs.indexOf(prog)].push(i+1);
    });
    const k=E.sceneIndex(song,selected), linked=E.sceneSections(song,index());
    const shared=users[p].length>linked.length;
    const scope=list=>list.length===1?'Section '+list[0]:'Sections '+list.join(', ');
    text('Chord edits affect '+scope(users[p])+'.');
    if (linked.length>1) text('Unlink the patterns first to change just this section.');
    if (shared && linked.length===1) {
      const full=song.progs.length>=64;
      row([btn('splitChords','Separate chords for section '+(index()+1),()=>{
        const copy=A.copyProg(song,p);
        surface.closePicker();
        Doc.dispatch([O.insert(['progs'],song.progs.length,copy),O.set(['scenes',k,'prog'],copy.id)],
          {label:'SEPARATE CHORDS'});
      },null,full,{icon:'dup',tip:'Give section '+(index()+1)+' its own copy of the chords'})]);
      if (full) text('This song has 64 chord sequences. Remove one in the full editor.');
    }
    if (song.progs.length>1) {
      const open=surface.picked('chordSource');
      row([btn('chordSource','Use chords from',()=>surface.togglePicker('chordSource'),open)]);
      if (open) {
        text('Choose a section to share edits. Unused chords stay here.');
        song.progs.forEach((seq,i)=>{
          if (i===p) return;
          const owner=users[i].length?scope(users[i]):'Unused '+(i+1);
          const names=seq.chords.slice(0,4).map(c=>H.name(c,song)).join(' ')||'Empty';
          row([btn('linkChords'+i,owner+' / '+names+(seq.chords.length>4?' ...':''),()=>{
            surface.closePicker();
            C.exec('scene.prog',{k,p:i});
            chord=0;
          })]);
        });
      }
    }
  }
  const keyLabel=()=>H.rootNames(M.song)[M.song.key]+' '+M.song.scale;
  function chordChoices(song,p,chords) {
    const args={p,i:chords.length-1}, open=surface.picked('addChord'), all=surface.picked('allRoots');
    const add=choice=>{
      surface.closePicker();
      chord=chords.length;
      M.start();
      C.exec('chord.add',{...args,chord:choice});
    };
    row([btn('addChord','Add chord',()=>open||all?surface.closePicker():surface.togglePicker('addChord'),
      open||all,!C.can('chord.add',args),{icon:'plus',help:'Choose a chord in '+keyLabel()})]);
    if (!open && !all) return;
    const palette=A.chordPalette(song), triads=palette.filter(o=>o.inKey);
    if (open && triads.length) {
      text('In '+keyLabel()+' / tap to add and hear');
      const choices=triads.map(({label,chord,hint,tip},i)=>
        btn('addChord'+i,label,()=>add(chord),null,false,{detail:hint,tip}));
      choices.push(btn('allRoots','All roots',()=>surface.togglePicker('allRoots'),null,false,{icon:'piano',font:'small'}));
      grid(choices,4,38);
    } else {
      text('Choose any root. Change Quality below the keys.');
      grid(palette.filter(o=>!o.inKey).map(({chord,tip},i)=>btn('anyRoot'+i,chord.root,()=>add(chord),null,false,{tip})),6,38);
      if (triads.length) row([btn('inKey','In '+keyLabel(),()=>surface.togglePicker('addChord'),null,false,{icon:'left'})]);
    }
  }
  function qualityPicker(c,p,i,song,{scale,detail}) {
    const open=surface.picked('quality');
    const label='Quality   '+H.qualityName(c.q);
    row([btn('quality',label,()=>surface.togglePicker('quality'),open,false,
      {detail,tip:label+', '+detail})],40);
    if (!open) return;
    const inside=[],borrowed=[];
    for (const [value,option] of A.chordQualities(song,c).entries()) {
      const {label:q,name,tip,hint:notes,outside}=option;
      const choices=outside?borrowed:inside;
      choices.push(btn('quality'+value,name,()=>{
        surface.closePicker();
        M.start();
        C.exec('chord.q',{p,i,value});
        surface.reveal('chordKeyboard');
      },q===c.q,false,{detail:notes,tip}));
    }
    if (inside.length) {text('In '+scale);grid(inside,2,40);}
    if (borrowed.length) {text('Uses notes outside '+scale);grid(borrowed,2,40);}
  }
  function harmony() {
    const song=M.song, prog=A.progOfScene(song,current()), p=song.progs.indexOf(prog);
    const tonics=M.NOTE_NAMES.map((_,key)=>H.rootNames({key,scale:song.scale})[key]);
    surface.pickers([
      {id:'key',label:'Key  '+tonics[song.key],values:tonics,chosen:song.key,n:6,
        set:value=>C.exec('song.key',{value}),options:{icon:'piano',width:101,help:'Set the key for all sections'}},
      {id:'scale',label:'Scale  '+song.scale,values:M.SCALE_NAMES,chosen:M.SCALE_NAMES.indexOf(song.scale),n:2,
        set:i=>C.exec('song.scale',{value:M.SCALE_NAMES[i]}),options:{help:'Set the scale for all sections'}}
    ]);
    text('Follow chords / all sections');
    surface.pickers(spec.parts.filter(o=>o.track).map(({track,label})=>{
      const follow=song.tracks[track].follow;
      return {id:'follow'+track,label:label+' / '+follow,values:A.FOLLOWS,chosen:A.FOLLOWS.indexOf(follow),n:2,
        set:value=>C.exec('track.follow',{t:track,value}),options:{font:'small',help:'How '+label+' follows the chords'}};
    }));
    chordScope(song,p);
    const chords=prog.chords;
    chord=Math.max(0,Math.min(chord,chords.length-1));
    const playing=A.playingChord(p), live=chords[playing];
    if (live) text('Playing '+(playing+1)+' / Editing '+(chord+1));
    grid(chords.map((c,i)=>btn('chord'+i,(c.root||c.deg)+' '+c.q,()=>{chord=i;surface.closePicker();},i===chord,false,
      playing===i?{icon:'play',tip:H.name(c,song)+', playing'}:{})),4);
    chordChoices(song,p,chords);
    const c=chords[chord],i=chord;
    if (!c) return;
    const fit=A.chordFit(song,c), {tones}=fit;
    text(live?'Green follows playback. Tap amber to hear your chord.':'Tap amber to hear the chord. Tap another root to move it.');
    surface.chordKeyboard(tones,pc=>{
      M.start(); surface.closePicker();
      A.pressChordKey(p,i,pc);
    },live?M.chordKeys(live,song):[]);
    qualityPicker(c,p,i,song,fit);
    row([{id:'beats',label:'Beats',min:1,max:64,get:()=>c.beats,set:value=>C.exec('chord.beats',{p,i,value})},btn('deleteChord','Remove chord',()=>C.exec('chord.remove',{p,i}),null,false,{icon:'trash'})]);
  }
  let envIndex=0;
  function sketchControl(b,key,label,dest,lane,pos,sections) {
    const pat=pattern(), p=current().pats[t], len=lane?.vals.length||pat.len;
    const path=['tracks',t,'patterns',p,'lanes'], j=lane?pat.lanes.indexOf(lane):pat.lanes.length;
    const points=Array(len).fill(-1);
    if (lane) for (const i of E.laneHandles(lane)) points[i]=lane.vals[i];
    const reset=()=>{
      if (laneFor(key)) C.exec('lane.remove',{j});
      else b.set(b.def);
    };
    const sketch=(points,steps)=>E.sketchLane({dst:dest.id,vals:[],...(steps?{steps}:{})},points);
    const put=next=>{
      if(!next.some(v=>v>=0)) return reset();
      if(t!==path[1] || current().pats[t]!==p) return;
      const edited=sketch(next,lane?.steps);
      const op=laneFor(key)?O.set([...path,j],edited):O.insert(path,j,edited);
      Doc.dispatch([op],{merge:'sketch.'+key,label:'SHAPE '+label.toUpperCase()});
    };
    const id=key+'Scope', linked=sections.length>1, local=sectionNames(sections);
    const where=lane?local:'Part default';
    const flat=length=>{
      const initial=Array(length).fill(-1);
      initial[0]=Math.round((b.get()-dest.min)*127/(dest.max-dest.min));
      return initial;
    };
    const actions=[];
    if (!lane) actions.push(btn(id+'Set','Set for '+local,()=>{
      put(flat(len));surface.closePicker();
    },null,false,{icon:'plus',font:'small'}));
    if (linked) actions.push(btn(id+'Unlink','Unlink '+(index()+1),()=>{
      insertPart(M.song,index(),true,lane?null:{track:t,lane:sketch(flat(len))});
      surface.reveal(id);
    },null,!sceneRoom(),{icon:'dup',width:108,help:'Give this section independent patterns on every part. Chords stay shared.'}));
    const target={
      button:btn(id,where,()=>surface.togglePicker(id),surface.picked(id),false,
        {icon:lane?'scene':'pSong',font:'small',tip:label+' / '+where+'. Choose where to edit.'}),
      hint:linked?'Unlink to edit just section '+(index()+1)+'. This separates all parts.':
        lane?'Reset removes this curve and restores the part setting.':'The default applies wherever this part has no curve.',
      actions,resetTip:lane?'Remove '+label+' moves in '+local:'Reset the '+label+' default for this part'
    };
    surface.sketch(b,{target,steps:len,points,put,position:pos==null?null:takeStep(lane,pos),
      math:A.notesParts,scope:[t,p,key,len].join('.'),name:label,parent:partLabel(),reset,
      resize:value=>{
        const length=value||pat.len;
        if (lane) {
          if (!growSection(len,length,()=>E.setLaneLength(M.song,t,p,j,value)))
            C.exec('lane.length',{j,value});
          return;
        }
        const created=sketch(flat(length),value);
        const insert=()=>[O.insert(path,j,created)];
        if (!growSection(len,length,insert)) Doc.dispatch(insert(),{label:'SET '+label.toUpperCase()+' LENGTH'});
      }
    });
  }
  function sectionNames(sections) {
    if (sections.length===1) return 'Section '+(sections[0]+1);
    const list=sections.map(k=>k+1).join(', ');
    return list.length<=10?'Sections '+list:sections.length+' linked';
  }
  function toneControls() {
    const recorded=pattern().lanes.some(l=>recordedIds.has(l.dst));
    const sections=E.sceneSections(M.song,index()), section=sectionNames(sections), pos=cursor();
    text(record?(pos==null?'Waiting for '+section:'Recording '+section+' / move a slider'):
      takes.size?'Double tap to add or remove a point. Drag to shape.':partLabel()+' / '+spec.group,record?'amber':'white');
    if (takes.size) row([btn('record',record?'End take':recordLabel,()=>{
      if (record) return disarm();
      Doc.seal(); record=true;
      if (A.chart().state!=='LOOPING SCENE'||sounding()!==index()) loop();
    },record,false,{col:'rec',icon:record?'stop':'rec',help:'Loop this section and capture slider moves for '+partLabel()+' in '+section}),btn('erase','Clear take',erase,null,!recorded,{icon:'eraser',help:'Remove the recorded moves for this part in '+section})]);
    for (const {key,label} of spec.sliders) {
      const local=takes.get(key), lane=local && laneFor(key);
      const scoped=local && (record || lane);
      const b=bar(key,scoped?label+' / '+section:label,'patch.value',{key});
      b.help+=' on '+partLabel()+(scoped?' in '+section:' in sections without a curve');
      if (lane) {
        const step=pos==null?s%lane.vals.length:takeStep(lane,pos)??0, values=A.notesParts.heldVals(lane.vals), base=b.get;
        b.take=lane; b.position=step; b.math=A.notesParts;
        b.get=()=>values[step]==null?base():Math.round(local.min+(local.max-local.min)*values[step]/127);
        b.valueText=b.get()+', step '+(step+1)+', recorded';
        b.locked=!record;
        b.set=()=>notice('Drag a handle or double tap to add one');
      }
      if (record && local) {
        // A stationary finger also writes a step, even at the base value.
        b.recording=true;
        b.set=v=>{held={key,v};write(key,v);};
      }
      if(local && !record) sketchControl(b,key,label,local,lane,pos,sections);
      else row([b],local?52:36);
    }
    if (spec.envelopes?.length) {
      const patch=M.song.tracks[t].patch;
      row(spec.envelopes.map(({target,label},i)=>btn('env-'+target,label,()=>envIndex=i,i===envIndex,false,
        {icon:target==='filter'?'fx:FILTER':'pSound',help:target==='filter'?'Shape the filter sweep on each note':'Shape the volume of each note'})));
      const {target}=spec.envelopes[envIndex], filter=target==='filter';
      const e=filter?patch.menv:patch.ops[0]?.env;
      if (e && !e.pts?.length) surface.envelope(target,filter?'menv':'op',e);
      else text('Open Sound in the full editor to edit this envelope.');
    }
  }
  async function resizePart(value) {
    const pat=pattern();
    if (value===pat.len) { surface.closePicker(); return; }
    disarm();
    if (value<pat.len && (pat.lanes.some(l=>!l.steps&&l.vals.slice(value).some(v=>v>=0)) ||
        pat.subs?.some(u=>u.s+u.len>value))) {
      if (!await surface.ask('Trim moves or SUBs past step '+value+'? Undo restores them.','Trim')) return;
      if (pattern()!==pat) return;
    }
    surface.closePicker();
    resizeLoop(value,pat.len,false);
    s=Math.min(s,pattern().len-1);
  }
  // Extend only this appearance of a section. Undo restores both clocks together.
  function growSection(previous,length,edit) {
    const k=index(), bars=barsFor(t,length);
    if (length<=previous || bars<=M.song.sections[k].bars) return false;
    Doc.dispatch([...edit(),O.set(['sections',k,'bars'],bars)],{label:'LENGTHEN LOOP AND SECTION'});
    notice('Section '+(k+1)+' now lasts '+bars+' bars');
    return true;
  }
  function resizeLoop(value,previous,drum) {
    const p=current().pats[t];
    if (growSection(previous,value||pattern().len,()=>drum?
      E.setPadLength(M.song,t,p,pad,value):E.setPatternLength(M.song,t,p,value))) return;
    if (drum) C.exec('drum.length',{pad,value});
    else C.exec('pattern.len',{value});
  }
  const padLabel=o=>o.pad===7&&M.song.tracks[0].kit[7].name==='CLUB RIDE'?'Ride':o.label;
  // Match the engine's launch clock, including a kit that has wrapped since the last drum hit.
  function clockRows() {
    const playing=sounding()===index(), rows=[];
    for (const {track,label} of spec.parts) {
      const tr=M.song.tracks[track], pat=tr.patterns[current().pats[track]];
      const step=playing?A.playStep(track):null, pass=M.trackState?.[track]?.pass||0;
      const unit=M._internal.DIV_STEPS[tr.div??1]||1;
      const open=(target,drum)=>{
        expanded=true;
        disarm();
        t=track; panel=''; pin();
        if (drum!=null) pad=drum;
        surface.closePicker();
        surface.togglePicker(target==='partSteps'?'lengths':target);
        surface.reveal(target);
      };
      rows.push({id:'cyclePart'+track,label,track,unit,len:pat.len,step,click:()=>open('partSteps')});
      if (!track) {
        const canEdit=spec.tools.some(o=>o.action==='length');
        for (const drum of spec.pads) {
          const len=pat.padSteps?.[drum.pad];
          if (!len) continue;
          rows.push({id:'cyclePad'+drum.pad,label:padLabel(drum),parent:label,track,unit,len,
            step:step==null?null:elapsed(track,pat,step)%len,
            click:()=>open(canEdit?'drumLength':'partSteps',drum.pad)});
        }
      } else for (const {key,label:name} of spec.sliders) {
        const dest=takes.get(key);
        const lane=dest && pat.lanes.find(l=>l.dst===dest.id);
        if (!lane?.steps || lane.on===0) continue;
        const at=step==null?-1:M.laneIndex(lane,step,pass,pat.len);
        rows.push({id:'cycle'+track+'-'+key,label:name,parent:label,track,unit,len:lane.steps,play:lane.play,
          step:at<0?null:at,click:()=>open(key+'Steps')});
      }
    }
    return rows;
  }
  function cycleFit() {
    const k=index(), cycle=A.sectionCycle(M.song,k,tracks);
    if (cycle) {
      const section=M.song.sections[k], span=section.bars*(section.repeat||1);
      text(cycle.period>99999?'These loops need over 99,999 bars to meet.':
        'Together every '+cycle.period+' bars. Section '+(k+1)+' lasts '+span+(span===1?' bar.':' bars.'));
      if (cycle.bars>256) text('Use Loop to keep going past the section end.');
      else if (!cycle.aligned) row([btn('fitLoops',cycle.label,()=>C.exec('section.bars',{k,bars:cycle.bars}),
        null,false,{tip:cycle.tip,icon:'steps'})]);
      else text('All loops finish together at the section end.');
    }
  }
  function sectionLength(k,part) {
    if (!surface.sectionLength(k+1,part.bars,spec.sectionBars,bars=>C.exec('section.bars',{k,bars}))) return;
    text('Amber shows the last partial loop. Tap a row to edit its length.');
    surface.loopRows(clockRows().map(clock=>({
      ...clock,...A.loopSpan(part,M.song.tracks[clock.track].div,clock.len,clock.play)
    })));
    cycleFit();
  }
  function partLength() {
    const len=pattern().len, open=surface.picked('lengths');
    const {min,max}=C.range('pattern.len',{});
    row([btn('fewerSteps','-',()=>resizePart(len-1),null,len<=min,{width:42,tip:'One fewer step'}),
      btn('partSteps',partLabel()+' / '+len+(len===1?' step':' steps'),()=>surface.togglePicker('lengths'),open,false,{icon:'steps'}),
      btn('moreSteps','+',()=>resizePart(len+1),null,len>=max,{width:42,tip:'One more step'}),
      btn('solo','Solo',()=>C.exec('track.solo',{t}),!!M.song.tracks[t].solo,false,
        {width:65,icon:'mixSolo',help:'Listen to '+partLabel()+' alone. Tap again to hear the mix.'})],38);
    if (open) {
      text('Section '+(index()+1)+' / '+partLabel()+'. Use - or + for 1 to '+max+' steps.');
      surface.stepChoices('lengthSteps',len,resizePart);
      cycleFit();
      text('Shorter loops hide notes. Lengthen to hear them again.');
      const clocks=clockRows();
      if (clocks.length>1) {
        text(spec.hints.cycles||'Watch each loop restart. Tap a row to edit.');
        surface.loopRows(clocks);
      }
    }
  }
  function liveChord() {
    const p=M.status?.chordProg??-1;
    return M.song.progs[p]?.chords[A.playingChord(p)];
  }
  function piano(selectedNote,press,hold) {
    const live=liveChord();
    if (hold) row([2,3,4,5,6].map(o=>btn('oct'+o,'Oct '+(o-1),()=>oct=o,oct===o)));
    keyboard(t,oct*12,selectedNote,press,live?M.chordKeys(live,M.song):[],hold);
  }
  function playPads(pat,tick) {
    const pads=spec.pads.map(o=>{
      const mix=A.padMix(M.song.tracks[t],o.pad);
      return {...o,...mix,label:padLabel(o),length:E.padLength(pat,o.pad),
        icon:mix.icon || o.icon || A.drumFace(M.song.tracks[t],o.pad).icon};
    });
    const current=pads.find(o=>o.pad===pad);
    surface.drumPads(pads,pad,pat.notes,tick,value=>{
      pad=value;
      M.start();
      C.exec('drum.pad',{pad,tap:true});
    });
    return current;
  }
  function stepNotes(pat) {
    const notes=[];
    for (const n of pat.notes) if (t || n.n===pad) notes[n.s]??=n;
    return i=>notes[i];
  }
  function stepGrid(len,tick,noteAt) {
    const pos=tick==null?null:tick%len;
    surface.steps({len,noteAt,padLabel:t?'':padLabel(spec.pads.find(o=>o.pad===pad)),
      selected:t||tool==='velocity'?s:-1,pos,onlyHits:!t&&tool!=='hit',press:i=>{
        if (!t) {
          if (lesson) lesson.touched=true;
          s=i;
          if (tool!=='velocity') C.exec('drum.'+tool,{s,pad});
          return;
        }
        const note=noteAt(i), id=restKey(i);
        if (note && s===i) {
          rests.set(id,note.n);
          C.exec('step.gate',{s:i});
        } else if (!note) {
          if (rests.has(id)) {
            C.exec('step.pitch',{s:i,n:rests.get(id)});
            rests.delete(id);
          }
          else C.exec('step.gate',{s:i});
        }
        s=i;
      }});
  }
  function editor() {
    const pat=pattern(), len=t?pat.len:E.padLength(pat,pad);
    s=Math.min(s,len-1);
    const tick=elapsed(t,pat,cursor());
    partLength();
    let mixHint='';
    if (!t) {
      const current=playPads(pat,tick);
      const mix=[],edit=[];
      for (const {action,label,icon} of spec.tools) {
        if (action==='length') {
          surface.loopLength({id:'drumLength',name:current.label,unit:label,steps:len,linked:!pat.padSteps?.[pad],
            link:'Kit',parent:partLabel(),initial:current.steps,set:value=>resizeLoop(value,len,true)});
        } else if (action==='mute'||action==='solo') {
          const name=label+' '+current.label;
          mix.push(btn('tool-'+action,name,()=>C.exec('pad.'+action,{t,pad}),current[action],false,{
            icon:icon || (action==='mute'?'mixMute':'mixSolo'),tip:name+' across all sections',font:'small'
          }));
        } else edit.push(btn('tool-'+action,label,()=>tool=action,tool===action,false,{icon:icon || C.iconOf('drum.'+action,{pad,s})}));
      }
      if (mix.length) row(mix);
      row(edit);
      if (current.off) mixHint=current.mute?current.label+' is muted across all sections.':'Another drum is soloed. '+current.label+' is silent.';
    }
    const noteAt=stepNotes(pat);
    const note=noteAt(s);
    const drumHint=tool==='accent'?'Tap a hit to give it extra weight.':tool==='velocity'?'Select a hit, then adjust its strength.':spec.hints.drums;
    text(!t?mixHint||drumHint:note?spec.hints.note:spec.hints.bass);
    stepGrid(len,tick,noteAt);
    if (!t&&tool==='velocity') {
      if (note) row([{id:'velocity',label:'Step '+(s+1)+'   Velocity',min:1,max:127,get:()=>note.v,
        set:v=>{
          const i=pattern().notes.findIndex(n=>n.s===s&&n.n===pad);
          if (i>=0) C.exec('drum.velocity',{i,v});
        }}],44);
      else text('Choose a lit step to edit its velocity.','amber');
    }
    if (t) {
      row(spec.switches.map(({action,label,icon})=>btn(action,label,()=>C.exec('step.'+action,{s}),
        !!({slide:note?.g,accent:note?.a,tie:note?.l>1}[action]),!note,{icon:icon || C.iconOf('step.'+action,{s}),help:C.tipOf('step.'+action,{s})})));
      const live=liveChord();
      text('Step '+(s+1)+' / '+(note?H.noteName(note.n,M.song):'Rest')+'     '+keyLabel()+(live?' / green '+H.name(live,M.song):' / blue marks the scale'));
      piano(note?.n,n=>{
        rests.delete(restKey(s));
        C.exec('step.pitch',{s,n});
        if (!A.playing()) {M.start(); A.notesParts.audition(n);}
      });
      toneControls();
    }
    if (!t&&spec.timing?.length) {
      text('Song swing / 50% straight, 66% shuffle');
      for (const {key,label} of spec.timing) row([bar(key,label,'song.'+key)],42);
    }
    text(partLabel()+' mix / all sections');
    row([bar('level','Level','track.level',{t})]);
    for (const {slot,label} of spec.sends) row([bar('send'+slot,label,'track.send',{t,k:slot})]);
  }
  function transitions(k) {
    const tr=M.song.sections[k].transition, {modes,lengths}=A.transitionChoices(k);
    const button=(id,o)=>btn(id,o.label,()=>{
      C.exec(o.cmd,o.args);
      surface.closePicker();
      surface.reveal('transition');
    },o.on,false,{icon:o.icon,tip:o.tip?o.label+' / '+o.tip:o.label});
    if (tr) {
      const {where,hear,span}=A.transitionWindow(k);
      text('All parts / Section '+(k+1)+' / '+where);
      const tip=modes.find(o=>o.on)?.tip;
      if (!span) {
        row([btn('extendEnding','Add one bar',()=>C.exec('section.bars',{k,bars:2}),null,false,{icon:'plus'})]);
      } else {
        if (tip) text(tip);
        row([btn('hearEnding','Listen from bar '+(hear.args.bar+1),()=>{
          M.start(); disarm(); C.exec(hear.cmd,hear.args); pin();
        },null,false,{icon:hear.icon,tip:hear.tip,primary:true})]);
        for (const control of A.transitionControls(k)) {
          row([{...control,disabled:control.min===control.max}],38);
        }
        grid(lengths.map((o,i)=>button('length'+i,o)),3);
      }
    } else text('Choose a transition for all parts in section '+(k+1)+'.');
    grid(modes.map((o,i)=>button('tx'+i,o)),2);
  }
  function mangles() {
    const D=window.S88D, list=pattern().mangles;
    const field=t?'bassMangles':'drumMangles';
    text(partLabel()+' / Section '+(index()+1)+' only');
    if (!list.length) text('Change playback. Keep the steps you entered.');
    list.forEach((m,i)=>{
      const active=A.U.roll.mangle===i;
      const label=spec[field]?.find(o=>o.type===m.type)?.label || m.type;
      const tip=D.mangleDef(m.type)?.tip;
      const detail=(m.on?'':'Off / ')+(label.toUpperCase()===m.type?'':m.type+' / ')+(tip||'');
      row([btn('mg'+i,label,()=>C.exec('mangle.select',{i}),active,false,{icon:surface.mangleIcon(m.type),tip:label+' / '+detail}),
        ...['bypass','left','right','remove'].map((op,j)=>btn(op+i,'',()=>C.exec('mangle.'+op,{i}),
          j===0&&!!m.on,j===1&&!i||j===2&&i===list.length-1,{width:36,icon:['power','left','right','trash'][j],tip:op+' '+label}))]);
      if (!active) return;
      if (detail) text(detail);
      for (const [k,label,kind,a,b,def] of D.mangleParams(M.song,m)) {
        const get=()=>m.p?.[k]??def,set=value=>C.exec('mangle.param',{i,k,value}),id='param'+k;
        if (kind==='n') row([{id,label,get,set,min:a,max:b}]);
        else if (kind==='o') {
          const opts=D.optsOf(a);
          picker(id,label+'   '+opts[get()],opts,get(),set,2);
        }
      }
    });
    row([btn('addMangle','Add mangle',()=>surface.togglePicker('add'),surface.picked('add'),list.length>=A.notesParts.mmax({}))]);
    if (!surface.picked('add')) return;
    const choices=new Set(A.studioControls[field].allowed);
    const button=(type,label)=>{
      const tip=C.tipOf('mangle.add',{type});
      return btn('add-'+type,label,()=>{
        C.exec('mangle.add',{type});
        surface.closePicker();
        surface.reveal('mg'+A.U.roll.mangle);
      },false,false,{icon:surface.mangleIcon(type),tip:label+' / '+tip});
    };
    if (spec[field]) {
      grid(spec[field].map(({type,label})=>{
        choices.delete(type);
        return button(type,label);
      }),2);
      if (choices.size) text('More for '+partLabel());
    }
    grid([...choices].map(type=>button(type,type)),2);
  }
  function fileList() {
    row([btn('fresh','New draft',()=>reset(),null,false,{icon:'plus',help:'Start over. Saved copies stay in Files.'})]);
    if (updateReady) {
      const busy=A.playing() || record || saving || resetting;
      text(!storage?'Use Save before reopening the app.':saving?'Wait for Save to finish.':
        busy?'Stop playback before updating.':'Your draft will reopen. Undo history ends.');
      row([btn('update','Update and reopen',updateStudio,null,busy || !storage,{icon:'down',primary:true})]);
    }
    if (build && build!=='dev') text('Build '+build.slice(0,8));
    if (!source) savedLoops();
    else {
      row([btn('replace','Open as draft',()=>reset(source)),btn('back','Back',()=>browse())]);
      if (expanded) row([btn('filePart','Copy into '+partLabel(),()=>showSource(source),null,false,{icon:'dup'})]);
      text('Insert after section '+(index()+1)+' with current sounds');
      source.sections.forEach((part,i)=>surface.section('import'+i,'Add '+(i+1)+' / '+part.bars+' bars',()=>{
        insertPart(source,i);panel='';
      },false,score(source,i),null,undefined,!room()));
    }
  }
  // Copy the pattern into the destination's private slot. Track sound,
  // effects, bar count and the transition belong to the destination.
  const hasEdits=(p,track)=>p.len!==initialSteps(track)||(!track && padDefaults.some((n,i)=>n!==(p.padSteps?.[i]||0)))||p.notes.length||p.lanes.length||p.mangles.length||p.subs?.length;
  function savedLoops() {
    grid(files.map((f,i)=>btn('file'+i,f.name,()=>inspect(f))),2);
  }
  // Older Acid saves have only one 303. Never offer their unused poly track.
  const compatible=song=>spec.parts.filter(({track})=>t?song.tracks[track]?.mode===1:track===0);
  function showSource(song) {
    disarm(); surface.closePicker();
    panel='sources'; savedParts=song!==M.song;
    const parts=compatible(song).filter(p=>savedParts || song.sections.length>1 || p.track!==t);
    const usable=parts.filter(({track})=>song.sections.some((_,i)=>{
      const p=song.tracks[track].patterns[E.sceneOf(song,i).pats[track]];
      return p!==pattern() && hasEdits(p,track);
    }));
    const choices=usable.length?usable:parts;
    sourceTrack=(choices.find(p=>p.track===t) || choices[0]).track;
    surface.reveal('copyPart');
  }
  async function copyPattern(incoming,i) {
    const to=current().pats[t], dst=pattern();
    if (incoming===dst || !hasEdits(incoming,sourceTrack)) return;
    if (hasEdits(dst,t) && !await surface.ask('Replace '+partLabel()+' in section '+(index()+1)+'? Undo restores it.')) return;
    const copy=O.clone(incoming);
    copy.name=dst.name;
    const ok=Doc.dispatch([O.set(['tracks',t,'patterns',to],copy)],{label:'COPY PART'});
    notice(ok?partLabel(sourceTrack)+' / '+(i+1)+' copied to '+partLabel()+' / '+(index()+1):'Could not copy this part');
    panel='';
    surface.reveal('part'+t);
    dirty=true;
  }
  const canCopyLocal=()=>M.song.sections.length>1 || (t!==0 && voices.length>1);
  function patternSources() {
    const local=canCopyLocal();
    text('Into '+partLabel()+' / Section '+(index()+1));
    row([btn('localParts','This song',()=>{readId++;message='';showSource(M.song);},!savedParts,!local),
      btn('savedParts','Saved loops',()=>browse(true),savedParts,false,{icon:'open'})]);
    if (savedParts && !source) { savedLoops(); return; }
    const song=savedParts?source:M.song;
    if (savedParts) text('From '+song.name+' / Keep current sounds and tempo');
    const choices=compatible(song);
    if (choices.length>1) row(choices.map(({track,label})=>btn('source'+track,'From '+label,()=>{
      sourceTrack=track; surface.reveal('copyPart');
    },track===sourceTrack,!savedParts && song.sections.length===1 && track===t)));
    song.sections.forEach((_,i)=>{
      const p=song.tracks[sourceTrack].patterns[E.sceneOf(song,i).pats[sourceTrack]];
      if (!savedParts && sourceTrack===t && i===index()) return;
      const preview=miniature(p,sourceTrack), count=p.notes.filter(n=>n.s<(sourceTrack?p.len:E.padLength(p,n.n))).length;
      const detail=hasEdits(p,sourceTrack)?[p.len+' steps',count+' '+(t?'note':'hit')+(count===1?'':'s'),
        p.lanes.length?'moves':'',p.mangles.length?'mangles':''].filter(Boolean).join(' / '):'Empty';
      surface.section('from'+i,'Section '+(i+1),()=>copyPattern(p,i),false,[preview],null,undefined,!hasEdits(p,sourceTrack),detail);
    });
  }
  function miniature(p,track) {
    return {track,notes:p.notes,len:E.gridLength(p,!track),partLength:p.len,padSteps:track?undefined:p.padSteps};
  }
  function score(song,i,live) {
    const {pats}=E.sceneOf(song,i);
    return tracks.map(track=>{
      const pat=song.tracks[track].patterns[pats[track]], part=miniature(pat,track);
      if (live && part.padSteps) part.tick=elapsed(track,pat,A.playStep(track));
      return part;
    });
  }
  function sectionControls() {
    if (lesson || panel==='tools') return;
    const k=index(), full=!room();
    surface.sectionBar(M.song.sections.length,k,sounding(),
      i=>i===k?showSections():select(i,true),
      btn('blank','Add section',()=>insertPart(null,k),null,full,
        {icon:'plus',primary:true,tip:'Add an empty section after section '+(k+1)}),
      btn('copy','Copy section',()=>insertPart(M.song,k),null,full,
        {icon:'dup',tip:'Copy section '+(k+1)+' with independent patterns'}),
      btn('repeatSection','Repeat',()=>M.song.sections.length===1?repeatSection(k):surface.togglePicker('repeatSection'),
        surface.picked('repeatSection'),M.song.sections.length>=512,{icon:'link',tip:'Repeat an existing section here with linked patterns'}));
    if(surface.picked('repeatSection')) {
      text('Repeat after '+(k+1)+'. Edits change every linked section.');
      grid(M.song.sections.map((part,i)=>btn('repeatFrom'+i,String(i+1),()=>repeatSection(i),i===k,false,
        {tip:'Repeat section '+(i+1)+' after '+(k+1)})),6);
    }
    const uses=E.sceneSections(M.song,k);
    if(uses.length>1) {
      const others=uses.filter(i=>i!==k).map(i=>i+1);
      const linked=others.length>4?others.length+' other sections':'section'+(others.length===1?' ':'s ')+others.join(', ');
      row([btn('unlinkPatterns','Unlink from '+linked,()=>insertPart(M.song,k,true),null,!sceneRoom(),
        {icon:'dup',font:'small',help:'Give section '+(k+1)+' its own patterns. Chords stay shared.'})]);
    }
  }
  function song() {
    if (lesson) return lessonBody();
    const parts=M.song.sections,k=index(), playing=sounding();
    fileBar();
    if(panel==='studios') return studioPicker();
    if(panel==='tools') return tools();
    if(panel==='files') {fileList();return;}
    if (voices.length) row([btn('harmony',keyLabel()+'   /   Chords',()=>{panel=panel==='harmony'?'':'harmony';surface.closePicker();},panel==='harmony',false,{icon:'piano'})]);
    if(panel==='harmony') harmony();
    if (!expanded) text(parts.length===1?spec.hints.start:spec.hints.song);
    let start=1;
    const firstUse=new Map();
    parts.forEach((part,i)=>{
      const active=i===k;
      const bars=part.bars*(part.repeat||1);
      const range=bars===1?'Bar '+start:'Bars '+start+' - '+(start+bars-1);
      const tr=part.transition, name=tr?.title || tr?.mode;
      const timing=tr && A.transitionWindow(i,start-1);
      const marker=timing && {label:name+' / '+timing.where,from:(timing.first-start+1)/bars,span:timing.span/bars};
      if (!firstUse.has(part.scene)) firstUse.set(part.scene,i);
      const first=firstUse.get(part.scene);
      surface.section('section'+i,'Section '+(i+1)+(first<i?' = '+(first+1):''),()=>select(i),active,
        score(M.song,i,playing===i),playing===i?M.playSteps:null,marker,false,range,parts.length===1);
      start+=bars;
      if (!active) return;
      sectionControls();
      if (spec.guide && !expanded && !panel) row([btn('lesson','Learn / '+spec.guide.title,startLesson,null,record||saving||resetting,{icon:'studyMap'})],38);
      if (!room()) text(parts.length>=512?'The song has 512 sections.':'Patterns full. Repeat a section with the link button.');
      const partLen=track=>M.song.tracks[track].patterns[current().pats[track]].len;
      const lengths=tracks.some(track=>partLen(track)!==16);
      row(spec.parts.map(({track,label})=>partButton('part'+track,track,lengths?label+' '+partLen(track):label,()=>{
        disarm(); expanded=t!==track||!expanded||panel==='tx'; t=track; panel='';surface.closePicker();pin();
      },expanded&&t===track,{icon:lengths?null:track?'piano':'mDRUMS',
        tip:label+', '+partLen(track)+' steps'})));
      if (expanded) {
        const actions=[btn('mangles','Mangles '+pattern().mangles.length,()=>{panel=panel==='mg'?'':'mg';surface.closePicker();},panel==='mg',false,{icon:'pMangle',font:'small',help:'Transform this pattern as it plays. The steps stay editable.'}),
          btn('transition','Transition',()=>{panel='tx';expanded=false;disarm();surface.closePicker();surface.reveal('transition');},false,false,{icon:'shCurve',font:'small',help:'Place an effect on all parts of this section'})];
        actions.unshift(btn('copyPart','Copy from',()=>{
          readId++; disarm(); surface.closePicker(); message='';
          if (panel==='sources') panel='';
          else if (canCopyLocal()) showSource(M.song);
          else browse(true);
        },panel==='sources',false,{icon:'dup',font:'small',tip:'Copy into '+partLabel()+' in section '+(index()+1)}));
        row(actions);
        if(panel==='sources') patternSources();
        if(panel==='mg') mangles();
        editor();
      } else {
        row([btn('transition','Transition   /   '+(name||'None'),()=>{panel=panel==='tx'?'':'tx';surface.reveal('transition');},panel==='tx')]);
        if (panel==='tx') transitions(k);
      }
      sectionLength(k,part);
      if (parts.length>1) row([btn('earlier','Earlier',()=>editSections(E.moveSection(M.song,k,k-1),'MOVE SECTION',k-1),null,!k,{icon:'left'}),
        btn('later','Later',()=>editSections(E.moveSection(M.song,k,k+1),'MOVE SECTION',k+1),null,k===parts.length-1,{icon:'right'}),
        btn('remove','Remove',remove,null,false,{icon:'trash'})]);
    });
    text(storage?'Draft on this device':preview?'Preview / Save to keep':'Use Save to keep edits');
    row([btn('full','Full editor',full,null,false,{icon:'right'})]);
  }
  let last,wasTools=false;
  function tick() {
    // The oscillator bank can sound without notes. Match the editor's
    // audition boundary while keeping live playback continuous.
    if (wasTools && panel!=='tools' && !A.playing()) M.allOff();
    wasTools=panel==='tools';
    const now=[A.playing(),sounding(),M.playSteps,M.status?.playPass,M.status?.chordProg,M.status?.chordIndex,M.status?.heldNotes?.[t],A.chart().state].join('/');
    if (last!==now) {
      last=now; dirty=true;
      if (held) write(held.key,held.v);
    }
    if (dirty) { dirty=false; surface.draw(transport,song); remember(); }
    requestAnimationFrame(tick);
  }
  surface.mount();
  if (index()>0) surface.reveal('section'+index());
  focusSection();
  Doc.listeners.push(changed);
  const requested=direct || cards.find(c=>c.id===params.get('tools'));
  if (standalone && requested) await openTools(requested);
  persist(); tick();
})().finally(() => document.body.classList.remove('studio-loading'));

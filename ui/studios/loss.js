// A private copy of a loop studio draft. Captures live in the audio engine,
// so Save uses the editor's song disk including its comparison recordings.
window.studioReady=(async()=>{
  const {S88K:K,S88:M,S88App:A,S88C:C,S88Doc:Doc,S88L:L}=window;
  const meta=A.editorStudios.find(c=>c.id==='loss');
  const hints=Object.fromEntries(meta.tabs.map(t=>[t.id,t.hint]));
  const from=new URLSearchParams(location.search).get('from');
  await Promise.all([M.ready,K.studioStyles(),L.presetsReady('kits')]);
  Doc.load(A.INIT.song());
  let dirty=true,k=0,tab='sends',message='',source='',busy=false,files=[],changed=false,slot=0,tools=false;
  // A loop's inserts use the desk's insert commands. Fetch them in the background.
  A.loadStudioTools().then(()=>{tools=true;dirty=true;}).catch(()=>{});
  const surface=K.studio('loss',meta.title,()=>dirty=true,()=>Doc.seal());
  const {row,btn,text,grid}=surface;
  const decks=[0,1,2,3];
  // Only the original has a stable waveform while copies are running.
  // Fetch a small envelope once per take, never the PCM or a disk snapshot.
  const waves=[];
  function original(k,l) {
    if (!l.media || !['PLAY','STOP'].includes(l.state)) {
      waves[k]=null;
      return;
    }
    if (waves[k]?.media!==l.media) {
      const entry=waves[k]={media:l.media};
      // Stored takes and the live device can have different sample rates.
      M.audioPeaks(l.media,0,0x7fffffff,300).then(data=>{
        if (waves[k]!==entry || data?.length!==600) return;
        const peak=Math.max(Math.max(...data),-Math.min(...data));
        entry.data=data.map(v=>v/Math.max(.125,peak));
        entry.quiet=peak===0;
        dirty=true;
      }).catch(()=>{}); // The timing ruler works without a preview.
    }
    return waves[k];
  }
  const capturing=()=>decks.some(i=>['REC','DUB','ARMED'].includes(A.loopOf(i).state));
  const running=()=>A.playing() || capturing() || decks.some(i=>A.loopOf(i).state==='PLAY');
  function show(name) {
    tab=name; message=''; surface.closePicker(); surface.root.scrollTop=0; dirty=true;
  }
  let banks;
  async function install(song,label) {
    const sounds=song.tracks.flatMap(t=>t.mode===3?t.kit:[t.patch]);
    if (sounds.some(p=>p?.ops?.some(o=>['SAMPLE','TABLE','GRAIN','VECTOR'].includes(o.type))))
      await (banks??=window.S88Web.loadStudioBanks());
    A.setSong(song,'LOSS');
    waves.length=0;
    Doc.clearHistory();
    source=label; changed=false; k=0;
    show('sends');
  }
  async function loadDraft(id) {
    if (!A.splStudios.includes(id)) return;
    const song=JSON.parse(localStorage.getItem('stellate.'+id+'.draft'));
    if (!song) throw Error('Missing draft');
    const spec=await A.readStudio(await L.fetchText('spl/studios/'+id+'.spl'));
    for (const part of spec.parts) song.tracks[part.track].name=part.label;
    if (song.loops?.length || window.S88Schema.validate(song).length) throw Error('Invalid draft');
    await install(song,spec.title);
  }
  async function openFile(file) {
    const disk=await window.S88PNG.importSong(window.S88PNG.fromB64(file.png));
    const song=JSON.parse(disk.json),media=song.media||[];
    delete song.media;
    if (disk.samples.length || window.S88Schema.validate(song).length) throw Error('Invalid song');
    const map=await M.audioIn(media);
    if (L.mediaOf(song).some(id=>!map[id])) throw Error('Missing loop audio');
    L.remapMedia(song,map);
    await install(song,file.name);
  }
  async function replace(load) {
    if (busy || running()) return;
    if (changed && !await surface.ask('Discard unsaved changes?','Discard')) return;
    busy=true; message='Opening'; dirty=true;
    try {await load();}
    catch {message='Could not open. Try the full editor.';}
    finally {busy=false; dirty=true;}
  }
  async function browse() {
    show('files');
    try { files=(await L.api('listSongs')).filter(f=>/^LOSS( \d+)*$/.test(f.name)).sort((a,b)=>b.modified-a.modified); }
    catch {message='Could not read Files';}
    dirty=true;
  }
  async function save() {
    if (busy || !source || capturing()) return;
    busy=true; message='Saving audio'; dirty=true;
    try {
      const name=await L.saveSongCopy();
      message=name+' saved in Files'; changed=running();
      if (tab==='files') {await browse();message=name+' saved in Files';}
    } catch {message='Save failed. Stop loops and retry.';}
    finally {busy=false; dirty=true;}
  }
  async function leave(id) {
    if (busy || running()) return;
    if (!changed || await surface.ask('Leave without saving this copy?','Leave')) {
      changed=false; location.assign('?studio='+id);
    }
  }
  function command(id,label,cmd,args={k},icon) {
    return btn(id,label,()=>{M.start();
      if (cmd==='loop.stop' && M.song.loss?.[args.k]?.solo) C.exec('loss.listen',{k:args.k,key:'solo'});
      C.exec(cmd,args);message='';changed=true;},null,busy||!C.can(cmd,args),
      {icon,tip:C.tipOf(cmd,args),font:'small'});
  }
  function header() {
    row([btn('files','Files',()=>tab==='files'&&source?show('sends'):browse(),tab==='files',busy,{icon:meta.icon}),
      btn('play',running()?'Stop':'Play',()=>{
        M.start();message='';
        if (running()) {C.exec('loss.stopAll'); C.exec('transport.stop');}
        else C.exec('section.launch',{k:0});
      },running(),!source||busy,{icon:running()?'stop':'play',primary:true,tip:running()?'Stop song and all loops':'Play song'}),
      btn('save','Save',save,null,busy||!source||capturing(),{icon:'save'})]);
    text(message||('Loss / '+(source||'Choose a source')+(changed?' / Unsaved':'')),'amber');
    if (!source || tab==='files') return;
    row(decks.map(i=>{
      const l=A.loopOf(i);
      return btn('deck'+i,(i+1)+' '+A.loopWord(l),()=>{k=i;show('sends');},i===k,busy,{
        font:'small',progress:l.frames?A.loopProgress(i):null,recordingLoop:l.state==='REC',
        tip:'Loop '+(i+1)+', '+A.loopWord(l)+', '+A.durationName(l.steps||M.song.loss?.[i]?.length||16)
      });
    }),32);
    row(meta.tabs.map(({id,label})=>btn(id,label,
      ()=>show(id),tab===id,busy)),30);
  }
  function library() {
    const locked=busy||running();
    if (running()) text('Stop playback before opening another song.');
    text('Loss records a loop from your tracks and copies it through tape or another machine.');
    text('Choose a draft to start. Your original stays untouched.');
    for (const id of A.splStudios) {
      const {title,icon}=A.splMetadata['studios/'+id];
      let available=false;
      try {available=!!localStorage.getItem('stellate.'+id+'.draft');} catch {}
      row([btn('draft-'+id,title+' draft',()=>replace(()=>loadDraft(id)),null,locked||!available,{icon}),
        btn('go-'+id,'Go to '+title,()=>leave(id),null,locked)]);
    }
    text(files.length?'Saved experiments':'No saved experiments yet.');
    grid(files.map((file,i)=>btn('file'+i,file.name,()=>replace(()=>openFile(file)),null,locked)),2);
  }
  // Up to three inserts on the loop, run on every copy. A slot more adds one. None takes one off.
  function inserts() {
    if (!tools) return text('Loading inserts...');
    const D=window.S88D,a={loss:k},list=A.insList(M.song,a),types=D.INSERTS.slice(1,9); // (the desk's first eight)
    slot=Math.min(slot,Math.max(0,list.length-1));
    text('Inserts change each copy, so their sound builds pass by pass.','g12');
    surface.pickers(list.concat(list.length<3?[null]:[]).map((it,i)=>({id:'insert'+i,
      label:it?(i+1)+' '+it.type:'Add insert',values:['None',...types],chosen:it?types.indexOf(it.type)+1:0,n:3,
      options:{icon:'down',tip:it?'Insert '+(i+1)+' / '+it.type:'Add an insert to loop '+(k+1)},
      set:v=>{
        const freeze=!M.song.loss?.[k]?.copy;
        if (!v) {if (it) C.exec('insert.remove',{...a,slot:i});}
        else if (it) C.exec('insert.type',{...a,slot:i,value:D.INSERTS.indexOf(types[v-1])});
        else C.exec('insert.add',{...a,type:types[v-1]});
        slot=i; changed=true;
        if (!it && v && !i && freeze) message='Recopy is on so each pass runs through the insert.';
      }})));
    const it=list[slot];
    if (!it) return;
    const knobs=D.insertParams(it,M.song).slice(0,4).map((q,p)=>{
      const b=C.bind('insert.param',{...a,slot,k:p},{label:q.label,min:q.min??0,max:q.max??100,def:q.def});
      return {id:'insertKnob'+p,...b,valueText:b.fmt?b.fmt(b.get()):String(b.get())};
    });
    grid(knobs,2,33);
  }
  function controls(items) {
    surface.optionBank(items.map(item=>({...item,id:'set-'+item.key,...A.lossOption(k,item,true)})));
  }
  function body() {
    if (busy) return;
    if (!source || tab==='files') return library();
    const l=A.loopOf(k),r=M.song.loss?.[k]||{},connected=!!r.on;
    const machine=A.lossMachine(k), feeds=M.song.tracks.filter(tr=>tr.lossSends?.[k]);
    const blend=feeds.length>0;
    const input=blend?feeds.map(tr=>tr.name).join(' + '):'No tracks';
    const length=A.durationName(l.steps||r.length||16);
    const wave=original(k,l);
    const tape=r.medium===1;
    const take=l.state==='PLAY'||l.state==='STOP';
    text(input+'  >  '+machine.title+'  /  '+length+(tape?' at '+(r.playback??100)+'%':''),'g12');
    surface.lossMonitor(l,r,machine,k+1,length,tab==='motion',A.loopProgress(k),wave?.data);
    const cycle=A.playing() && A.loopCycle();
    if (cycle) surface.loopCount(cycle);
    if (l.passFull) text('No space for more copies.');
    {
      const stopped=l.state==='STOP';
      const capture=together=>{
        if (together ? !A.lossGroup() : !M.song.loss?.[k]?.on) return;
        M.start();
        // An armed internal loop starts the engine at sample zero itself.
        if (!A.playing()) {
          M.transport.mode='SONG';
          M.flush(); M.call('locate',0);
        }
        message=''; changed=true;
        if (together) C.exec('loss.capture');
        else C.exec('loop.rec',{k});
      };
      const group=tab==='sends' && A.lossGroup();
      const transport=l.state==='EMPTY'?btn('capture',group?'Capture '+(k+1):'Capture',()=>capture(false),null,!blend||!connected||!C.can('loop.rec',{k}),{icon:'rec',help:A.playing()?'Record the selected tracks into this loop':'Start playback and record '+length}):
        l.state==='ARMED'?command('returnStop','Cancel','loop.stop',{k},'stop'):
        stopped?command('returnPlay','Play loop','loop.play',{k},'play'):command('returnStop','Stop loop','loop.stop',{k},'stop');
      row([transport,
        btn('solo','Solo loop',()=>{
          M.start();
          if (!r.solo && r.monitor) C.exec('loss.listen',{k,key:'monitor'});
          C.exec('loss.listen',{k,key:'solo'});
        },!!r.solo,!connected||!r.solo&&(!take||!!wave?.quiet),{icon:'mixSolo',help:'Play this recording without the song'}),
        btn('clear','',async()=>{const i=k;if(await surface.ask('Erase loop '+(i+1)+' and its copies?','Erase')) {
          if (M.song.loss?.[i]?.solo) C.exec('loss.listen',{k:i,key:'solo'});
          changed=true;C.exec('loop.clear',{k:i});
        }},
          null,!C.can('loop.clear',{k}),{width:40,icon:'trash',tip:'Erase loop'})],32);
      if (connected || M.song.loss?.some(x=>x?.on)) {
        const dry=C.bind('loss.dry',{},{label:'Song volume'});
        const level=C.bind('loop.level',{k},{label:'Loop '+(k+1)+' volume'});
        row([{id:'songVolume',...dry,fmt:v=>v+'%'},
          {id:'level',...level,disabled:!connected,fmt:v=>v+'%',set:v=>{level.set(v);changed=true;message='';}}],40);
      }
      if (wave?.quiet) text('Silent take. Erase it, raise a send on a playing track and capture again.','amber');
      else if (take) {
        const aging=tape && r.copy===2 && !r.listen && !r.monitor && !r.bypass && !stopped;
        if ((tape || !r.medium) && (tab!=='machine' || !aging)) row([aging?
          btn('freeze','Freeze pass',()=>C.exec('loss.set',{k,key:'copy',value:0})):
          command('age','Age tape','loss.age',{k},'studioTape'),
          ...(tab==='machine'?[]:[btn('compare',r.listen===1?'Hear latest':'Hear original',()=>C.exec('loss.set',{k,key:'listen',value:r.listen===1?0:1}),null,!!r.monitor||!l.generation)])]);
        text(l.pend==='PLAY'?'Playback starts on the next grid line.':stopped?'Stopped. Solo loop plays this take alone.':
          r.bypass?'Loop muted':r.monitor?'Hearing the live input':
          (r.solo?'Solo':M.song.loss?.some(x=>x?.solo&&x.on&&!x.bypass)?'Another loop soloed':M.song.lossDry===0?'Loops only':'Song + loop')+' / '+(r.listen===1||!l.generation?'Original':r.listen===2||r.listen===3?'First copy':'Latest copy')+
          (r.copy===2?' / Recopying':''),'g12');
      }
      if (group && (group.mask & (1<<k))) row([btn('captureGroup','Capture '+group.names+' on '+group.grid,
        ()=>capture(true),null,false,{icon:'rec',tip:group.tip,help:group.tip})],32);
    }
    if (tab==='sends') {
      const written=feeds.some(tr=>tr.patterns.some(p=>p.notes.length));
      text(l.state==='ARMED'?'Waiting for the next '+(!l.armBar && r.grid===4?'beat.':'bar.'):
        l.state==='REC'?'Recording '+length+'. Playback starts at the end of the red bar.':
        wave?.quiet?'Watch the Input meter before recording.':
        l.frames?'Open Machine to change the sound of each pass.':
        !blend?hints.sends:!written?'These tracks are empty. Choose a draft with notes in Files.':
        !A.playing()?'Tap Capture to start the song and record '+length+'.':
        'Capture starts on the next '+(r.grid===4?'beat.':'bar.'));
      text('Tracks feeding loop '+(k+1),'g12');
      M.song.tracks.forEach((tr,t)=>{
        if (!tr.patterns.some(p=>p.notes.length) && !tr.lossSends?.[k] && (t>2 || t>0 && tr.mode!==1)) return;
        row([{id:'send'+t,...C.bind('loss.send',{k,t},{label:tr.name})}],34);
      });
      const duration=C.bind('loss.length',{k,tracks:1},{label:'Sixteenths'});
      surface.duration('duration',l.steps?'Next':'Record',duration.get(),{
        start:{...command('grid',r.grid===4?'On beat':'On bar','loss.grid',{k,tracks:1}),width:89},
        values:A.durationSteps,name:A.durationName,fine:{...duration,id:'length'},
        help:'Choose how long to record. On beat or On bar sets when recording begins.'
      },duration.set,duration.disabled);
      if (!connected) return;
      row(['monitor','bypass'].map((key,i)=>btn(key,['Hear input','Mute loop'][i],
        ()=>C.exec('loss.listen',{k,key}),!!r[key],false,{help:C.tipOf('loss.listen',{k,key})})));
    } else if (tab==='machine') {
      controls(A.lossPanels.machines);
      if (tape) controls(A.lossControls(k).filter(o=>o.key==='playback'||o.key==='speed'));
      text(l.state==='ARMED'?'Waiting for the next '+(!l.armBar && r.grid===4?'beat.':'bar.'):
        l.state==='REC'?'Recording '+length+'. Playback follows automatically.':
        !l.frames?(!blend?'Raise a send in Tracks to choose what to record.':'Tap Capture to record '+length+'.'):
        l.state==='STOP'?'Press Play loop to hear this recording.':
        !r.solo&&M.song.loss.some(x=>x?.on&&x.solo&&!x.bypass)?'Another loop is soloed. Tap Solo loop to hear this one too.':
        r.bypass?'Loop muted. Turn off Mute loop in Tracks.':
        !l.level?'Loop volume is zero. Raise it in Tracks.':
        r.monitor?'You hear the input. Turn off Hear input in Tracks.':
        r.listen===1?'You hear the original. Choose Latest to hear the copies.':
        (r.listen===2||r.listen===3)&&l.generation?'First holds the first copy. Choose Latest to follow each pass.':
        !r.copy?'Freeze holds this pass. Choose Recopy to hear each change.':
        r.copy===1&&l.generation?'This loop already has a copy. Choose Recopy for more passes.':
        !r.medium&&!r.hz&&(r.bits??16)===16&&!r.target?'Native at 16 bits makes an exact copy. Try Rate at 12 kHz.':
        r.copy===1?'Once makes a single copy. Recopy feeds each pass back in.':
        machine.listenFor);
      controls(A.lossControls(k).filter(o=>!tape || (o.key!=='playback' && o.key!=='speed')));
      inserts();
      if (l.generation) row([btn('reset','Discard copies',async()=>{
        const i=k;
        if (await surface.ask('Keep only the original recording on loop '+(i+1)+'?','Discard')) {
          C.exec('loss.reset',{k:i}); changed=true;
        }
      },null,false,{icon:'undo'})]);
    } else {
      text(hints.motion);
      controls(A.lossPanels.motion);
      row([command('phase','Restart LFO','loss.phase')]);
    }
  }
  try {
    if (from) await loadDraft(from);
    if (!source) await browse();
  } catch {
    await browse(); message='Could not open draft';
  }
  Doc.listeners.push(why=>{if(why!=='engine'){changed=true;message='';}dirty=true;});
  surface.mount();
  let last,history;
  window.addEventListener('beforeunload',e=>{if(changed||busy){e.preventDefault();e.returnValue=true;}});

  function tick() {
    A.followEngine();
    const copies=M.looper.loops.map(l=>l.generation||0).join('/');
    if (history!==copies && running()) {changed=true;message='';}
    history=copies;
    const loop=A.loopOf(k);
    const state=[A.playing(),copies,...M.looper.loops.flatMap((l,i)=>[l.state,l.pend,l.steps,l.media,Math.floor(A.loopProgress(i)*300),l.level,l.passFull]),
      Math.ceil(K.meterLevel(loop.inputPeak)*24),Math.ceil(K.meterLevel(loop.copyPeak)*24),
      tab==='motion'?Math.floor((loop.lfoPhase||0)*124):0].join('/');
    if (state!==last) {last=state;dirty=true;}
    if (dirty) {dirty=false;surface.draw(header,body);}
    requestAnimationFrame(tick);
  }
  tick();
})().finally(()=>document.body.classList.remove('studio-loading'));

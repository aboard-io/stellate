// A private copy of a loop studio draft. Captures live in the audio engine,
// so Save uses the editor's song disk including its comparison recordings.
window.studioReady=(async()=>{
  const {S88K:K,S88:M,S88App:A,S88C:C,S88Doc:Doc,S88L:L}=window;
  const meta=A.editorStudios.find(c=>c.id==='loss');
  const hints=Object.fromEntries(meta.tabs.map(t=>[t.id,t.hint]));
  const from=new URLSearchParams(location.search).get('from');
  await Promise.all([M.ready,K.studioStyles(),L.presetsReady('kits')]);
  Doc.load(A.INIT.song());
  let dirty=true,k=0,tab='sends',message='',source='',busy=false,files=[],changed=false;
  const surface=K.studio('loss',meta.title,()=>dirty=true,()=>Doc.seal());
  const {row,btn,text,grid,picker}=surface;
  const decks=[0,1,2,3];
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
    return btn(id,label,()=>{M.start();C.exec(cmd,args);message='';changed=true;},null,busy||!C.can(cmd,args),
      {icon,tip:C.tipOf(cmd,args),font:'small'});
  }
  function header() {
    row([btn('files','Files',()=>tab==='files'&&source?show('sends'):browse(),tab==='files',busy,{icon:meta.icon}),
      btn('play',running()?'Stop':'Play',()=>{
        M.start();message='';
        if (running()) {C.exec('loss.stopAll'); C.exec('transport.stop');}
        else C.exec('section.launch',{k:0});
      },running(),!source||busy,{icon:running()?'stop':'play',primary:true}),
      btn('save','Save',save,null,busy||!source||capturing(),{icon:'save'})]);
    text(message||('Loss / '+(source||'Choose a source')+(changed?' / Unsaved':'')),'amber');
    if (!source || tab==='files') return;
    row(decks.map(i=>{
      const l=A.loopOf(i);
      return btn('deck'+i,(i+1)+' '+A.loopWord(l),()=>{k=i;show('sends');},i===k,busy,{
        font:'small',progress:l.frames?l.pos:null,recordingLoop:l.state==='REC',
        tip:'Loop '+(i+1)+', '+A.loopWord(l)+', '+(l.steps||M.song.loss?.[i]?.length||16)+' steps'
      });
    }),40);
    row(meta.tabs.map(({id,label})=>btn(id,label,
      ()=>show(id),tab===id,busy||id!=='sends'&&!M.song.loss?.[k]?.on)));
  }
  function library() {
    const locked=busy||running();
    if (running()) text('Stop playback before opening another song.');
    text('Open a copy of a draft. Save here to keep the audio.');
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
  function control(item) {
    const {key,values,options,label,initial,tip}=item;
    const choice=values.indexOf(M.song.loss[k][key]??initial), id='set-'+key;
    picker(id,label+' / '+(options[choice]??'Custom'),options,choice,
      i=>C.exec('loss.set',{k,key,value:values[i]}),options.some(s=>s.length>9)?2:3);
    if (surface.picked(id)) text(tip);
  }
  function body() {
    if (busy) return;
    if (!source || tab==='files') return library();
    const l=A.loopOf(k),r=M.song.loss?.[k],connected=!!r?.on;
    const machine=A.lossMachine(k), blend=M.song.tracks.some(tr=>tr.lossSends?.[k]);
    text(machine.title+' / '+(l.steps?A.loopLen(l):'Empty')+(l.passFull?' / No space for copies':' / Copy '+(l.generation||0)));
    if (connected) {
      row([btn('capture','Capture',()=>{
        if (!M.song.loss?.[k]?.on) return;
        M.start(); message=''; changed=true; C.exec('loop.rec',{k});
      },null,!blend||!A.playing()||!C.can('loop.rec',{k}),{icon:'rec',font:'small'}),
        command('returnPlay','Play','loop.play',{k},'play'),command('returnStop','Stop','loop.stop',{k},'stop'),
        btn('clear','',async()=>{const i=k;if(await surface.ask('Erase loop '+(i+1)+' and its copies?','Erase')) {changed=true;C.exec('loop.clear',{k:i});}},
          null,!C.can('loop.clear',{k}),{width:40,icon:'trash',tip:'Erase loop'})]);
    }
    if (tab==='sends' || !connected) {
      const written=M.song.tracks.some(tr=>tr.lossSends?.[k] && tr.patterns.some(p=>p.notes.length));
      text(blend&&!written?'The tracks you selected are empty. Use Files to choose another draft.':!blend?hints.sends:!A.playing()?'Play the song, then tap Capture.':
        l.state==='EMPTY'?'Capture starts on the next '+(r.grid===4?'beat.':'bar.'):hints.machine);
      M.song.tracks.forEach((tr,t)=>{
        if (!tr.patterns.some(p=>p.notes.length) && !tr.lossSends?.[k] && (t>2 || t>0 && tr.mode!==1)) return;
        row([{id:'send'+t,...C.bind('loss.send',{k,t},{label:tr.name})}],42);
      });
      if (!connected) return;
      row([command('grid',r.grid===4?'Beat':'Bar','loss.grid'),
        {id:'length',...C.bind('loss.length',{k},{label:'Steps'}),width:205}],42);
      const level=C.bind('loop.level',{k},{label:'Return'});
      row([{id:'level',...level,set:v=>{level.set(v);changed=true;message='';}}],42);
      row(['monitor','solo','bypass'].map((key,i)=>btn(key,['Input','Solo','Mute'][i],
        ()=>C.exec('loss.listen',{k,key}),!!r[key])));
    } else if (tab==='machine') {
      A.lossPanels.machines.forEach(control);
      text(machine.hint);
      A.lossControls(k).forEach(control);
      row([command('reset','Return to original','loss.reset',{k},'undo')]);
    } else {
      text(hints.motion);
      A.lossPanels.motion.forEach(control);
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
    const copies=M.looper.loops.map(l=>l.generation||0).join('/');
    if (history!==copies && running()) {changed=true;message='';}
    history=copies;
    const state=[A.playing(),copies,...M.looper.loops.flatMap(l=>[l.state,l.pend,l.steps,Math.floor(l.pos*68),l.level,l.passFull])].join('/');
    if (state!==last) {last=state;dirty=true;}
    if (dirty) {dirty=false;surface.draw(header,body,()=>{});}
    requestAnimationFrame(tick);
  }
  tick();
})().finally(()=>document.body.classList.remove('studio-loading'));

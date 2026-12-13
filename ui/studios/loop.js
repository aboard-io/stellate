// One phone instrument. The grid reads the active pattern and sends the same
// commands as Notes. Handing off to the workstation keeps the live document.
(async () => {
  const {S88:M, S88V:V, S88C:C, S88Doc:Doc, S88App:A, S88Edits:E, S88Ops:O} = window;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'studios/loop.css';
  const styled = new Promise((resolve,reject) => { css.onload = resolve; css.onerror = reject; });
  document.head.append(css);
  await Promise.all([V.ready, styled]);
  if (window.S88Boot.failed().length || location.hash) return;

  const slug=document.body.dataset.studio;
  const preview=slug==='preview' && window.frameElement?.dataset.source;
  if (!preview && !A.splStudios.includes(slug)) return;
  const src=preview || await window.S88L.fetchText('spl/studios/'+slug+'.spl');
  if (!src || !window.S88Spl.parse(src).uses?.includes('studio')) return;
  const spec=await A.readStudio(src);
  const key = 'stellate.'+slug+'.draft', positionKey = key+'.position';
  let draft, storage = !preview;
  if (storage) try { draft = JSON.parse(localStorage.getItem(key)); } catch { storage = false; }
  async function empty() {
    await C.exec('song.init', {}, {confirmed:true});
    C.exec('file.rename',{value:spec.title});
    V.selectTrack(0);
    await C.exec('preset.load', {for:'kit', name:spec.kit});
    V.selectTrack(1);
    C.exec('track.mode',{v:1});
    await C.exec('preset.load', {for:'patch', name:spec.voice});
  }
  if (draft) A.setSong(draft);
  else await empty();
  V.selectTrack(1);
  Doc.clearHistory();
  const root = document.createElement('main');
  root.id = slug;
  root.className = 'loop-studio';
  root.innerHTML = `
    <header><div><small>STELLATE 88</small><h1></h1></div>
      <button id="undo" aria-label="Undo">↶</button><button id="redo" aria-label="Redo">↷</button>
      <button id="save">Save</button></header>
    <div class="deck">
      <button id="play">▶ Play</button>
      <button id="slower" aria-label="Slower">−</button><strong id="tempo"></strong><button id="faster" aria-label="Faster">+</button>
    </div>
    <nav aria-label="Instrument"></nav>
    <div id="sectionBar" hidden><div id="scope" role="status"></div><button id="switchMode"></button></div>
    <div id="grid" role="group" aria-label="Sixteen steps"></div>
    <section id="line">
      <div class="row"><small id="step"></small><button id="down" aria-label="Lower one semitone">−</button>
        <strong id="pitch"></strong><button id="up" aria-label="Raise one semitone">+</button></div>
      <div class="row" id="switches"></div>
    </section>
    <section id="kit" hidden><div class="row"></div></section>
    <article>
      <div class="row"><small>Song</small><small id="total"></small><button id="open">Saved loops</button></div>
      <div id="parts" aria-label="Sections"></div>
      <div class="row"><button id="shorter" aria-label="One bar shorter">−</button><strong id="bars"></strong><button id="longer" aria-label="One bar longer">+</button></div>
      <div class="row"><button id="earlier">Earlier</button><button id="later">Later</button><button id="remove">Remove</button></div>
      <div class="row"><button id="copy">Copy</button><button id="edit">Edit loop</button></div>
    </article>
    <div id="filter" role="group" aria-labelledby="filter-scope">
      <small id="filter-scope"></small>
    </div>
    <dialog id="saved"><div class="row"><small>Saved loops</small><button id="close">Close</button></div><div id="copies"></div></dialog>
    <p id="hint"></p>
    <footer><button id="fresh">New</button><span role="status" id="status"></span><button id="full">Full editor ↗</button></footer>`;
  const $ = id => root.querySelector('#'+id);
  root.querySelector('h1').textContent=spec.title;
  root.querySelector('#filter-scope').textContent=spec.group+' · Whole song';
  for (const {view,label} of spec.tabs) {
    const button=document.createElement('button');
    button.id=view;
    button.textContent=label;
    root.querySelector('nav').append(button);
  }
  for (const {pad,label} of spec.pads) {
    const button=document.createElement('button');
    button.dataset.pad=pad;
    button.textContent=label;
    root.querySelector('#kit .row').append(button);
  }
  for (const {action,label} of spec.switches) {
    const button=document.createElement('button');
    button.id=action;
    button.textContent=label;
    $('switches').append(button);
  }
  for (const {key,label} of spec.sliders) {
    const row=document.createElement('label'), input=document.createElement('input'), out=document.createElement('output');
    input.type='range';
    input.id=key;
    out.setAttribute('for',key);
    row.append(label,input,out);
    $('filter').append(row);
  }
  const press = (el,on) => el.setAttribute('aria-pressed', String(!!on));
  let bass = true, pad = spec.pads[0].pad, s = 0, adjusting = false;
  const pads = [...root.querySelectorAll('[data-pad]')];
  // The song page selects a section, the grid edits just its two patterns.
  // Playback can advance the engine's current track while this selection stays put.
  let arranging = false, selected = M.song.scenes[M.song.curScene || 0]?.id;
  // The playhead and the editor can be in different scenes. Keep the
  // editor's place local to this draft, out of saved songs and undo.
  if (draft) {
    try {
      const pos = JSON.parse(localStorage.getItem(positionKey));
      if (pos && M.song.sections.some(part=>part.scene===pos.selected)) {
        selected = pos.selected;
        arranging = pos.arranging===true;
        bass = pos.bass!==false;
        if (pads.some(b=>+b.dataset.pad===pos.pad)) pad = pos.pad;
        if (Number.isInteger(pos.s) && pos.s>=0 && pos.s<16) s = pos.s;
      }
    } catch { /* A missing position must not prevent opening the draft. */ }
  }
  let lastPosition;
  function rememberPosition() {
    if (resetting || !storage) return;
    const position = JSON.stringify({selected,arranging,bass,pad,s});
    if (position===lastPosition) return;
    try {
      localStorage.setItem(positionKey,position);
      lastPosition = position;
    } catch { /* The song takes priority when space is tight. */ }
  }
  const index = () => Math.max(0,M.song.sections.findIndex(x => x.scene===selected));
  // Pin the same edit target as Arrange → Edit Notes without navigating
  // the browser to #notes, which would bypass Acid on the next reload.
  function pinGrid() {
    const k = index(), t = bass?1:0;
    V.selectTrack(t);
    V.U.page = 'notes';
    V.U.roll.editCell = {k,t,p:E.sceneOf(M.song,k).pats[t],existing:true};
  }
  function focusSection() {
    const k = index(), scene = E.sceneOf(M.song,k);
    selected = scene.id;
    V.U.arrange.at = k;
    // The playhead owns the sounding pattern while a section is playing.
    if (!A.playing()) Doc.dispatch(E.sceneNow(M.song,E.sceneIndex(M.song,selected)),{history:false,label:'FOCUS'});
    if (arranging) V.selectTrack(1); // Song controls always address the bass, even from Drums.
    else pinGrid();
  }
  function view(song) {
    if (song && A.chart().state==='LOOPING SCENE') C.exec('transport.play');
    arranging = song;
    root.classList.toggle('arranging',song);
    focusSection();
    render();
    root.scrollTop = 0;
  }
  $('song').onclick = () => { if (!arranging) view(true); };
  $('edit').onclick = () => view(false);
  // Scale the whole list together so a transposed copy moves vertically.
  function loopPreviews(song) {
    let low = Infinity, high = -Infinity;
    const loops = song.sections.map((_,k) => {
      const pats = E.sceneOf(song,k).pats;
      const [drums,bass] = [0,1].map(t => song.tracks[t].patterns[pats[t]].notes);
      for (const note of bass) {
        low = Math.min(low,note.n);
        high = Math.max(high,note.n);
      }
      return {bass,drums};
    });
    const pitch = n => 10 - (n-(high+low)/2)*14/Math.max(12,high-low);
    return loops.map(({bass,drums}) => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('class','marks');
      svg.setAttribute('viewBox','0 0 160 34');
      svg.setAttribute('preserveAspectRatio','none');
      svg.setAttribute('role','img');
      const ordered = bass.slice().sort((a,b)=>a.s-b.s);
      const pitches = ordered.map(n=>M.noteName(n.n));
      svg.setAttribute('aria-label','Bass: '+(pitches.join(', ') || 'silent')+'. Drum hits: '+drums.length);
      function path(name,d) {
        if (!d) return;
        const el = document.createElementNS(svg.namespaceURI,'path');
        el.setAttribute('class',name);
        el.setAttribute('d',d);
        svg.append(el);
      }
      path('beats','M0 0h39v34H0z M80 0h39v34H80z');
      path('divider','M0 20H160');
      let notes='', accents='', slides='', ties='', hits='';
      ordered.forEach((n,i) => {
        const x = n.s*10+1, y = pitch(n.n);
        const line = 'M'+x+' '+y+'h8';
        const end = Math.min(n.s+n.l,ordered[i+1]?.s ?? 16);
        if (end>n.s+1) ties += 'M'+(x+8)+' '+y+'H'+(end*10-1);
        if (n.a) accents += line;
        else notes += line;
        const prev = ordered[i-1];
        if (n.g && prev?.s===n.s-1) slides += 'M'+(x-6)+' '+pitch(prev.n)+'L'+(x+4)+' '+y;
      });
      for (const n of drums) {
        const slot = spec.pads.findIndex(p=>p.pad===n.n);
        const lane = slot<0 ? 22 : 32-slot*(10/spec.pads.length);
        hits += 'M'+(n.s*10+1)+' '+lane+'h8';
      }
      path('slides',slides);
      path('ties',ties);
      path('notes',notes);
      path('accents',accents);
      path('hits',hits);
      path('cursor','M5 0V34');
      return svg;
    });
  }
  function revealPart(i) {
    const list = $('parts'), row = list.children[i];
    if (!row) return;
    const dy = row.getBoundingClientRect().top-list.getBoundingClientRect().top;
    if (dy<0 || dy+row.offsetHeight>list.clientHeight) list.scrollTop += dy;
  }
  function drawSong() {
    const song = M.song, k = index(), bars = song.sections[k].bars;
    $('bars').textContent = bars+(bars===1?' bar':' bars');
    $('shorter').disabled = bars<=1;
    $('longer').disabled = bars>=256;
    $('earlier').disabled = !k;
    $('later').disabled = k===song.sections.length-1;
    $('remove').disabled = song.sections.length===1;
    $('copy').disabled = !room();
    $('parts').replaceChildren();
    const previews = loopPreviews(song);
    let start = 1;
    song.sections.forEach((part,i) => {
      const b = document.createElement('button');
      b.innerHTML = '<strong></strong><small></small>';
      b.firstChild.textContent = String(i+1).padStart(2,'0');
      b.lastChild.textContent = part.bars===1?'Bar '+start:'Bars '+start+'–'+(start+part.bars-1);
      start += part.bars;
      b.append(previews[i]);
      press(b,i===k);
      b.onclick = () => {
        selected = part.scene;
        focusSection();
        if (A.playing()) C.exec('section.launch',{k:i});
        render();
      };
      $('parts').append(b);
    });
    $('total').textContent = (start-1)+(start===2?' bar':' bars');
    revealPart(k);
    $('hint').textContent = room() ? spec.hints.song :
      'No room for another pattern. Save a copy before starting a new draft.';
  }
  const room = () => E.sceneRoom(M.song) && M.song.sections.length<512 &&
    [0,1].every(t=>M.song.tracks[t].patterns.length<E.PATTERNS_MAX);
  function insertPart(source,k) {
    if (!room()) return;
    const song = M.song, at = index()+1;
    const scene = O.clone(E.sceneOf(song,index()));
    scene.id = E.newSceneId(song);
    let number = song.scenes.length+1;
    while (song.scenes.some(x=>x.name===spec.title+' '+number)) number++;
    scene.name = spec.title+' '+number;
    const ops = [0,1].map(t=>{
      const p = O.clone(source.tracks[t].patterns[E.sceneOf(source,k).pats[t]]);
      scene.pats[t] = song.tracks[t].patterns.length;
      p.name = scene.name;
      return O.insert(['tracks',t,'patterns'],scene.pats[t],p);
    });
    ops.push(O.insert(['scenes'],song.scenes.length,scene),...E.addSection(song,at,scene.id,source.sections[k].bars));
    if (!Doc.dispatch(ops,{label:'ADD SECTION'})) {
      $('status').textContent = 'Could not add section';
      return;
    }
    selected = scene.id;
    focusSection();
    render();
  }
  $('copy').onclick = () => insertPart(M.song,index());
  for (const d of [-1,1]) {
    $(d<0?'shorter':'longer').onclick = () => {
      const k = index();
      C.exec('section.bars',{k,bars:M.song.sections[k].bars+d});
    };
    $(d<0?'earlier':'later').onclick = () => {
      C.exec('section.move',{k:index(),to:index()+d});
    };
  }
  $('remove').onclick = () => {
    // Release the private patterns too. Undo restores both tracks and the
    // scene together, even when it came before later patterns on disk.
    const song = M.song, scene = E.sceneOf(song,index()), ops = [];
    for (const t of [0,1]) {
      if (!song.scenes.some(x=>x!==scene && x.pats[t]===scene.pats[t]))
        ops.push(...E.deletePattern(song,t,scene.pats[t]));
    }
    ops.push(...E.deleteScene(song,E.sceneIndex(song,scene.id)));
    const k = index();
    if (!Doc.dispatch(ops,{label:'REMOVE SECTION'})) return;
    selected = M.song.sections[Math.min(k,M.song.sections.length-1)].scene;
    focusSection();
    render();
  };

  // Read only the saved document. Do not install samples or media while browsing.
  const saved = $('saved');
  $('close').onclick = () => saved.close();
  $('open').onclick = async () => {
    const list = $('copies');
    saved.showModal();
    list.textContent = 'Looking in Files…';
    try {
      const family = new RegExp('^'+spec.title+'( \\d+)*$');
      const items = (await window.S88L.api('listSongs')).filter(x=>family.test(x.name));
      list.textContent = items.length?'':'Save a loop first. Your copies will appear here.';
      for (const item of items.sort((a,b)=>b.modified-a.modified)) {
        const b = document.createElement('button');
        b.textContent = item.name;
        b.onclick = async () => {
          b.disabled = true;
          try {
            const disk = await window.S88PNG.importSong(window.S88PNG.fromB64(item.png));
            const song = JSON.parse(disk.json);
            if (disk.samples.length || song.media?.length || window.S88Schema.validate(song).length ||
                song.tracks[0].mode!==3 || song.tracks[1].mode!==1 || song.tracks[1].patch.name!==spec.voice ||
                [0,1].some(t=>new Set(song.sections.map((_,i)=>E.sceneOf(song,i).pats[t])).size!==song.sections.length) ||
                song.tracks[0].kit[0].name!==spec.firstPad || !song.sections.length ||
                new Set(song.sections.map(x=>x.scene)).size!==song.sections.length ||
                !song.sections.every((_,i)=>[0,1].every(t=>song.tracks[t].patterns[E.sceneOf(song,i).pats[t]].len===16)))
              throw new Error('Open in Files');
            if (!saved.open || !b.isConnected) return;
            list.textContent = item.name+' · '+song.bpm+' BPM';
            const open = document.createElement('button');
            open.textContent = 'Open as draft';
            open.onclick = () => {
              if (!confirm('Replace this draft with '+item.name+'? Saved copies will stay in Files.')) return;
              saved.close();
              reset(song);
            };
            list.append(open);
            if (room()) {
              const tip = document.createElement('p');
              tip.textContent = 'Or add notes after section '+(index()+1)+' using the current tempo and sound.';
              list.append(tip);
              const previews = loopPreviews(song);
              song.sections.forEach((part,i)=>{
                const add = document.createElement('button');
                add.textContent = '+ Section '+(i+1)+' · '+part.bars+' bars';
                add.append(previews[i]);
                add.onclick = () => { saved.close(); insertPart(song,i); };
                list.append(add);
              });
            }
          } catch { b.textContent = 'Try '+item.name+' in the full editor'; }
        };
        list.append(b);
      }
    } catch { list.textContent = 'Could not read Files. Try again.'; }
  };
  const steps = Array.from({length:16}, (_,i) => {
    const b = document.createElement('button');
    b.innerHTML = '<small>'+String(i+1).padStart(2,'0')+'</small><b></b><i></i>';
    b.onclick = () => {
      if (!bass) C.exec('drum.hit',{s:i,pad});
      else {
        const toggle = s===i || !noteAt(i);
        s = i;
        if (toggle) C.exec('step.gate',{s});
      }
      render();
    };
    $('grid').append(b);
    return b;
  });
  const noteAt = i => C.ctx().pat.notes.find(n => n.s===i && (bass || n.n===pad));
  function drawFilter() {
    for (const {key} of spec.sliders) {
      const input = $(key), {min,max} = C.range('patch.value',{key});
      input.min = min;
      input.max = max;
      input.value = C.getValue('patch.value',{key});
      input.nextElementSibling.value = input.value;
    }
  }
  function showPlay() {
    const loop = !arranging && M.song.sections.length>1;
    $('play').textContent = A.playing() ? '■ Stop' : loop ? '▶ Loop' : '▶ Play';
    press($('play'),A.playing());
  }
  function showScope() {
    const count = M.song.sections.length, k = index();
    $('sectionBar').hidden = count<2;
    if (count<2) return;
    const other = sounding>=0 && sounding!==k ? '\nPlaying '+(sounding+1) : '';
    $('scope').textContent = 'Editing section '+(k+1)+' of '+count+other;
    $('switchMode').textContent = A.chart().state==='PLAYING' ? 'Loop '+(k+1) : 'Play song';
  }
  function render() {
    $('undo').disabled = !Doc.canUndo();
    $('redo').disabled = !Doc.canRedo();
    $('tempo').textContent = M.song.bpm+' BPM';
    $('filter').hidden = !arranging && !bass;
    if (!$('filter').hidden) drawFilter();
    // Keep the playing row and scroll position intact during a filter sweep.
    if (adjusting) return;
    rememberPosition();
    showPlay();
    press($('song'),arranging);
    press($('bass'),!arranging && bass);
    press($('drums'),!arranging && !bass);
    if (arranging) return drawSong();
    showScope();
    $('line').hidden = !bass;
    $('kit').hidden = bass;
    const drum = pads.find(b => +b.dataset.pad===pad).textContent;
    pads.forEach(b => press(b,+b.dataset.pad===pad));
    steps.forEach((b,i) => {
      const n = noteAt(i);
      const name = n ? (bass ? M.noteName(n.n) : drum) : 'Rest';
      const flags = n && bass ? [n.g && 'Slide',n.a && 'Accent',n.l>1 && 'Tie'].filter(Boolean) : [];
      b.querySelector('b').textContent = n ? (bass ? name : '●') : '·';
      b.querySelector('i').textContent = flags.map(f => ({Slide:'↗',Accent:'>',Tie:'–'})[f]).join('');
      b.setAttribute('aria-label',['Step '+(i+1),name,...flags].join(', '));
      press(b,n);
      b.classList.toggle('selected',bass && i===s);
    });
    const n = noteAt(s);
    $('hint').textContent = !bass ? spec.hints.drums : n ? spec.hints.note : spec.hints.bass;
    if (!bass) return;
    $('step').textContent = 'Step '+(s+1);
    $('pitch').textContent = n ? M.noteName(n.n) : 'Rest';
    $('down').disabled = !n || n.n<=24;
    $('up').disabled = !n || n.n>=84;
    const flags={slide:n?.g,accent:n?.a,tie:n?.l>1};
    for (const {action:id} of spec.switches) {
      $(id).disabled = !n;
      press($(id),flags[id]);
    }
  }
  for (const id of ['bass','drums']) $(id).onclick = () => {
    bass = id==='bass';
    if (arranging) return view(false);
    pinGrid();
    render();
  };
  pads.forEach(b => b.onclick = () => { pad = +b.dataset.pad; render(); });
  for (const {action:id} of spec.switches) $(id).onclick = () => C.exec('step.'+id,{s});
  for (const {key} of spec.sliders) {
    $(key).oninput = e => {
      adjusting = true;
      try { C.exec('patch.value',{key,value:+e.target.value}); }
      finally { adjusting = false; }
    };
    $(key).onchange = () => Doc.seal();
  }
  for (const d of [-1,1]) {
    $(d<0?'down':'up').onclick = () => C.exec('step.pitch',{s,n:noteAt(s).n+d});
    $(d<0?'slower':'faster').onclick = () => C.exec('song.bpm',{value:M.song.bpm+d});
  }
  for (const id of ['undo','redo']) $(id).onclick = () => {
    V[id]();
    focusSection();
    render();
  };
  $('switchMode').onclick = () => {
    if (!M.started()) M.start();
    if (!A.playing()) C.exec('section.launch',{k:index()});
    else if (A.chart().state==='LOOPING SCENE') C.exec('transport.play');
    else {
      // Launch the edited scene on its own at the next bar. The selected
      // pattern can be several sections behind the one currently sounding.
      A.transport({type:'LAUNCH_SCENE',i:E.sceneIndex(M.song,selected),k:-1});
    }
    pinGrid();
    showScope();
  };
  $('play').onclick = () => {
    if (!M.started()) M.start();
    if (A.playing()) C.exec('transport.stop');
    else if (arranging) C.exec('section.launch',{k:index()});
    else {
      focusSection();
      C.exec('transport.loop');
      pinGrid();
    }
  };
  let playing, cursor, sounding;
  function clock() {
    if (!root.isConnected) return;
    if (playing!==A.playing()) {
      playing = A.playing();
      showPlay();
    }
    if (arranging) {
      const position = Math.floor(M.transport.posSteps || 0);
      const current = playing ? A.sectionOfScene(A.playingScene()) : -1;
      const rows = $('parts').children;
      const last = $('parts').querySelector('.playing');
      if (last!==(rows[current] || null)) {
        last?.classList.remove('playing');
        rows[current]?.classList.add('playing');
        revealPart(current);
      }
      if (rows[current]) {
        const marker = rows[current].querySelector('.cursor');
        const x = (position%16)*10;
        if (marker.style.translate!==x+'px') marker.style.translate = x+'px';
      }
    }
    if (!arranging) {
      const current = playing ? A.sectionOfScene(A.playingScene()) : -1;
      if (sounding!==current) {
        sounding = current;
        showScope();
      }
    }
    const pos = A.playStep(bass?1:0);
    if (pos!==cursor) {
      steps[cursor]?.classList.remove('playing');
      cursor = pos;
      steps[cursor]?.classList.add('playing');
    }
    requestAnimationFrame(clock);
  }
  let resetting = false;
  function changed(why) {
    if (resetting || why==='engine') return;
    // An external file dropped on the window belongs in the full editor.
    if (why==='load') { $('full').click(); return; }
    if (storage) {
      try { localStorage.setItem(key,JSON.stringify(M.song)); } catch { storage = false; }
    }
    $('status').textContent = storage ? 'Draft on this device' : preview ? 'Preview · Save to keep' : 'Use Save to keep edits';
    render();
  }
  $('save').onclick = async () => {
    $('save').disabled = true;
    try {
      const name = await window.S88L.saveSongCopy();
      $('status').textContent = name+' in Files';
    } catch { $('status').textContent = 'Save failed. Try again.'; }
    finally { $('save').disabled = false; }
  };
  $('fresh').onclick = async () => {
    if (!confirm('Clear this draft? Copies in Files will stay.')) return;
    await reset();
  };
  async function reset(song) {
    root.inert = resetting = true;
    try {
      C.exec('transport.stop');
      if (song) A.setSong(song,spec.title);
      else await empty();
      V.selectTrack(1);
      selected = M.song.sections[0].scene;
      bass = true;
      pad = spec.pads[0].pad; s = 0;
      view(false);
      Doc.clearHistory();
    } finally { root.inert = resetting = false; }
    changed();
  }
  $('full').onclick = () => {
    const dialog=window.frameElement?.closest('dialog.studio-preview');
    if (dialog) {
      if (!confirm('Open '+spec.title+' in the full editor? This replaces the song behind the studio. Undo brings it back.')) return;
      const {S88App:app,S88V:screen,S88C:commands}=window.parent;
      const k=index(), t=bass?1:0;
      app.setSong(JSON.stringify(M.song));
      screen.U.arrange.at=k;
      if (!arranging) commands.exec('cell.editNotes',{k,t});
      else commands.exec('go.arrange');
      if (screen.U.lo.on) screen.lo.go(arranging?'arrange':'notes');
      dialog.close();
      return;
    }
    Doc.listeners.splice(Doc.listeners.indexOf(changed),1);
    document.body.classList.remove('studio');
    root.remove();
    window.S88BootScreen.input();
    if (arranging) {
      C.exec('go.arrange');
      if (V.U.lo.on) V.lo.go('arrange');
    } else {
      C.exec('go.notes');
      if (V.U.lo.on) V.lo.go('notes');
    }
  };
  window.addEventListener('hashchange', () => { if (root.isConnected) $('full').click(); }, {once:true});
  root.classList.toggle('arranging',arranging);
  focusSection();
  Doc.listeners.push(changed);
  root.addEventListener('keydown',e => e.stopPropagation());
  document.body.append(root);
  document.body.classList.add('studio');
  changed();
  clock();
})().catch(console.error).finally(() => document.body.classList.remove('studio-loading'));

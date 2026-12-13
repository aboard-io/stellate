// One phone instrument. The grid reads the active pattern and sends the same
// commands as Notes. Handing off to the workstation keeps the live document.
(async () => {
  const {S88:M, S88V:V, S88C:C, S88Doc:Doc, S88App:A, S88Edits:E, S88Ops:O} = window;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'studios/acid.css';
  const styled = new Promise((resolve,reject) => { css.onload = resolve; css.onerror = reject; });
  document.head.append(css);
  await Promise.all([V.ready, styled]);
  if (window.S88Boot.failed().length || location.hash) return;

  const key = 'stellate.acid.draft';
  let draft, storage = true;
  try { draft = JSON.parse(localStorage.getItem(key)); } catch { storage = false; }
  async function empty() {
    await C.exec('song.init', {}, {confirmed:true});
    C.exec('file.rename',{value:'ACID'});
    V.selectTrack(0);
    await C.exec('preset.load', {for:'kit', name:'CLUB'});
    V.selectTrack(1);
    C.exec('track.mode',{v:1});
    await C.exec('preset.load', {for:'patch', name:'ACID BOX'});
  }
  if (draft) A.setSong(draft);
  else await empty();
  V.selectTrack(1);
  Doc.clearHistory();
  const root = document.createElement('main');
  root.id = 'acid';
  root.innerHTML = `
    <header><div><small>STELLATE 88</small><h1>ACID</h1></div>
      <button id="undo" aria-label="Undo">↶</button><button id="redo" aria-label="Redo">↷</button>
      <button id="save">Save</button></header>
    <div class="deck">
      <button id="play">▶ Play</button>
      <button id="slower" aria-label="Slower">−</button><strong id="tempo"></strong><button id="faster" aria-label="Faster">+</button>
    </div>
    <nav aria-label="Instrument"><button id="bass">Bass</button><button id="drums">Drums</button><button id="song">Song</button></nav>
    <div id="scope" role="status"></div>
    <div id="grid" role="group" aria-label="Sixteen steps"></div>
    <section id="line">
      <div class="row"><small id="step"></small><button id="down" aria-label="Lower one semitone">−</button>
        <strong id="pitch"></strong><button id="up" aria-label="Raise one semitone">+</button></div>
      <div class="row"><button id="slide">Slide</button><button id="accent">Accent</button><button id="tie">Tie</button></div>
    </section>
    <section id="kit" hidden><div class="row"><button data-pad="0">Kick</button><button data-pad="2">Clap</button><button data-pad="3">Hat</button></div></section>
    <article>
      <div class="row"><small>Song</small><small id="total"></small><button id="open">Saved loops</button></div>
      <div id="parts" aria-label="Sections"></div>
      <div class="row"><button id="shorter" aria-label="One bar shorter">−</button><strong id="bars"></strong><button id="longer" aria-label="One bar longer">+</button></div>
      <div class="row"><button id="earlier">Earlier</button><button id="later">Later</button><button id="remove">Remove</button></div>
      <div class="row"><button id="copy">Copy</button><button id="edit">Edit loop</button></div>
    </article>
    <div id="filter" role="group" aria-labelledby="filter-scope">
      <small id="filter-scope">Bass filter · Whole song</small>
      <label>Cutoff<input type="range" id="cut"><output for="cut"></output></label>
      <label>Resonance<input type="range" id="res"><output for="res"></output></label>
    </div>
    <dialog id="saved"><div class="row"><small>Saved loops</small><button id="close">Close</button></div><div id="copies"></div></dialog>
    <p id="hint"></p>
    <footer><button id="fresh">New</button><span role="status" id="status"></span><button id="full">Full editor ↗</button></footer>`;
  const $ = id => root.querySelector('#'+id);
  const press = (el,on) => el.setAttribute('aria-pressed', String(!!on));
  let bass = true, pad = 0, s = 0, adjusting = false;
  const pads = [...root.querySelectorAll('[data-pad]')];
  // The song page selects a section, the grid edits just its two patterns.
  // Playback can advance the engine's current track while this selection stays put.
  let arranging = false, selected = M.song.scenes[M.song.curScene || 0].id;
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
    Doc.dispatch(E.sceneNow(M.song,E.sceneIndex(M.song,selected)),{history:false,label:'FOCUS'});
    if (arranging) V.selectTrack(1); // Song controls always address the bass, even from Drums.
    else pinGrid();
  }
  function view(song) {
    C.exec('transport.stop');
    arranging = song;
    root.classList.toggle('arranging',song);
    focusSection();
    render();
    root.scrollTop = 0;
  }
  $('song').onclick = () => view(true);
  $('edit').onclick = () => view(false);
  const stepMarks = (song,k,t) => {
    const pattern = song.tracks[t].patterns[E.sceneOf(song,k).pats[t]];
    const row = document.createElement('div');
    row.className = 'marks';
    row.setAttribute('aria-hidden','true');
    const hits = new Set(pattern.notes.map(n=>n.s));
    for (let i=0;i<16;i++) {
      const mark = document.createElement('i');
      if (hits.has(i)) mark.className = 'lit';
      row.append(mark);
    }
    return row;
  };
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
    let start = 1;
    song.sections.forEach((part,i) => {
      const b = document.createElement('button'), marks = document.createElement('div');
      b.innerHTML = '<strong></strong><small></small>';
      b.firstChild.textContent = String(i+1).padStart(2,'0');
      b.lastChild.textContent = part.bars===1?'Bar '+start:'Bars '+start+'–'+(start+part.bars-1);
      start += part.bars;
      marks.append(stepMarks(song,i,1),stepMarks(song,i,0));
      b.append(marks);
      press(b,i===k);
      b.onclick = () => {
        C.exec('transport.stop');
        selected = part.scene;
        focusSection();
        drawSong();
      };
      $('parts').append(b);
    });
    $('total').textContent = (start-1)+(start===2?' bar':' bars');
    revealPart(k);
    $('hint').textContent = room() ? 'Play starts at the selected section. Copy makes a new loop you can edit separately.' :
      'No room for another pattern. Save a copy before starting a new draft.';
  }
  const room = () => E.sceneRoom(M.song) && M.song.sections.length<512 &&
    [0,1].every(t=>M.song.tracks[t].patterns.length<E.PATTERNS_MAX);
  function insertPart(source,k) {
    if (!room()) return;
    C.exec('transport.stop');
    const song = M.song, at = index()+1;
    const scene = O.clone(E.sceneOf(song,index()));
    scene.id = E.newSceneId(song);
    let number = song.scenes.length+1;
    while (song.scenes.some(x=>x.name==='ACID '+number)) number++;
    scene.name = 'ACID '+number;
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
  }
  $('copy').onclick = () => insertPart(M.song,index());
  for (const d of [-1,1]) {
    $(d<0?'shorter':'longer').onclick = () => {
      const k = index();
      C.exec('section.bars',{k,bars:M.song.sections[k].bars+d});
    };
    $(d<0?'earlier':'later').onclick = () => {
      C.exec('transport.stop');
      C.exec('section.move',{k:index(),to:index()+d});
    };
  }
  $('remove').onclick = () => {
    C.exec('transport.stop');
    // Release the private patterns too. Undo restores both tracks and the
    // scene together, even when it came before later patterns on disk.
    const song = M.song, scene = E.sceneOf(song,index()), ops = [];
    for (const t of [0,1]) {
      if (!song.scenes.some(x=>x!==scene && x.pats[t]===scene.pats[t]))
        ops.push(...E.deletePattern(song,t,scene.pats[t]));
    }
    ops.push(...E.deleteScene(song,E.sceneIndex(song,scene.id)));
    Doc.dispatch(ops,{label:'REMOVE SECTION'});
    focusSection();
  };

  // Read only the saved document. Do not install samples or media while browsing.
  const saved = $('saved');
  $('close').onclick = () => saved.close();
  $('open').onclick = async () => {
    const list = $('copies');
    saved.showModal();
    list.textContent = 'Looking in Files…';
    try {
      const items = (await window.S88L.api('listSongs')).filter(x=>/^ACID( \d+)*$/.test(x.name));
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
                song.tracks[0].mode!==3 || song.tracks[1].mode!==1 || song.tracks[1].patch.name!=='ACID BOX' ||
                [0,1].some(t=>new Set(song.sections.map((_,i)=>E.sceneOf(song,i).pats[t])).size!==song.sections.length) ||
                song.tracks[0].kit[0].name!=='CLUB KICK' || !song.sections.length ||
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
              song.sections.forEach((part,i)=>{
                const add = document.createElement('button');
                add.textContent = '+ Section '+(i+1)+' · '+part.bars+' bars';
                add.append(stepMarks(song,i,1),stepMarks(song,i,0));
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
    for (const key of ['cut','res']) {
      const input = $(key), {min,max} = C.range('patch.value',{key});
      input.min = min;
      input.max = max;
      input.value = C.getValue('patch.value',{key});
      input.nextElementSibling.value = input.value;
    }
  }
  function render() {
    $('undo').disabled = !Doc.canUndo();
    $('redo').disabled = !Doc.canRedo();
    $('tempo').textContent = M.song.bpm+' BPM';
    $('filter').hidden = !arranging && !bass;
    if (!$('filter').hidden) drawFilter();
    // Keep the playing row and scroll position intact during a filter sweep.
    if (adjusting) return;
    if (arranging) return drawSong();
    const count = M.song.sections.length;
    $('scope').textContent = count>1 ? 'Editing section '+(index()+1)+' of '+count : '';
    press($('bass'),bass);
    press($('drums'),!bass);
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
    $('hint').textContent = !bass ? 'Choose a drum. Tap steps to add or remove hits.' :
      n ? 'Tap the selected step again to rest. Slide glides into this note.' :
      'Tap a step to add a note. Each row lasts one beat.';
    if (!bass) return;
    $('step').textContent = 'Step '+(s+1);
    $('pitch').textContent = n ? M.noteName(n.n) : 'Rest';
    $('down').disabled = !n || n.n<=24;
    $('up').disabled = !n || n.n>=84;
    for (const [id,on] of [['slide',n?.g],['accent',n?.a],['tie',n?.l>1]]) {
      $(id).disabled = !n;
      press($(id),on);
    }
  }
  for (const id of ['bass','drums']) $(id).onclick = () => {
    bass = id==='bass';
    pinGrid();
    render();
  };
  pads.forEach(b => b.onclick = () => { pad = +b.dataset.pad; render(); });
  for (const id of ['slide','accent','tie']) $(id).onclick = () => C.exec('step.'+id,{s});
  for (const key of ['cut','res']) {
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
    if (arranging) C.exec('transport.stop');
    V[id]();
    focusSection();
    render();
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
  let playing, cursor;
  function clock() {
    if (!root.isConnected) return;
    if (playing!==A.playing()) {
      playing = A.playing();
      $('play').textContent = playing ? '■ Stop' : '▶ Play';
      press($('play'),playing);
    }
    if (arranging) {
      const current = playing ? A.sectionAtBar((M.transport.posSteps || 0)/16) : -1;
      const rows = $('parts').children;
      const last = $('parts').querySelector('.playing');
      if (last!==(rows[current] || null)) {
        last?.classList.remove('playing');
        rows[current]?.classList.add('playing');
        revealPart(current);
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
    $('status').textContent = storage ? 'Draft on this device' : 'Use Save to keep edits';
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
      if (song) A.setSong(song,'ACID');
      else await empty();
      V.selectTrack(1);
      selected = M.song.sections[0].scene;
      bass = true;
      pad = s = 0;
      view(false);
      Doc.clearHistory();
    } finally { root.inert = resetting = false; }
    changed();
  }
  $('full').onclick = () => {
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
  focusSection();
  Doc.listeners.push(changed);
  root.addEventListener('keydown',e => e.stopPropagation());
  document.body.append(root);
  document.body.classList.add('studio');
  changed();
  clock();
})().catch(console.error).finally(() => document.body.classList.remove('acid-loading'));

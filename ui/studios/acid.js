// One phone instrument. The grid reads the active pattern and sends the same
// commands as Notes. Handing off to the workstation keeps the live document.
(async () => {
  const {S88:M, S88V:V, S88C:C, S88Doc:Doc, S88App:A} = window;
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
    <nav aria-label="Instrument"><button id="bass">Bass</button><button id="drums">Drums</button></nav>
    <div id="grid" role="group" aria-label="Sixteen steps"></div>
    <section id="line">
      <div class="row"><small id="step"></small><button id="down" aria-label="Lower one semitone">−</button>
        <strong id="pitch"></strong><button id="up" aria-label="Raise one semitone">+</button></div>
      <div class="row"><button id="slide">Slide</button><button id="accent">Accent</button><button id="tie">Tie</button></div>
      <label>Cutoff<input type="range" id="cut"><output for="cut"></output></label>
      <label>Resonance<input type="range" id="res"><output for="res"></output></label>
    </section>
    <section id="kit" hidden><div class="row"><button data-pad="0">Kick</button><button data-pad="2">Clap</button><button data-pad="3">Hat</button></div></section>
    <p id="hint"></p>
    <footer><button id="fresh">New</button><span role="status" id="status"></span><button id="full">Full editor ↗</button></footer>`;
  const $ = id => root.querySelector('#'+id);
  const press = (el,on) => el.setAttribute('aria-pressed', String(!!on));
  let bass = true, pad = 0, s = 0;
  const pads = [...root.querySelectorAll('[data-pad]')];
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
  function render() {
    $('undo').disabled = !Doc.canUndo();
    $('redo').disabled = !Doc.canRedo();
    $('tempo').textContent = M.song.bpm+' BPM';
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
    for (const key of ['cut','res']) {
      const input = $(key), {min,max} = C.range('patch.value',{key});
      input.min = min;
      input.max = max;
      input.value = C.getValue('patch.value',{key});
      input.nextElementSibling.value = input.value;
    }
  }
  for (const id of ['bass','drums']) $(id).onclick = () => {
    bass = id==='bass';
    V.selectTrack(bass?1:0);
    render();
  };
  pads.forEach(b => b.onclick = () => { pad = +b.dataset.pad; render(); });
  for (const id of ['slide','accent','tie']) $(id).onclick = () => C.exec('step.'+id,{s});
  for (const key of ['cut','res']) {
    $(key).oninput = e => C.exec('patch.value',{key,value:+e.target.value});
    $(key).onchange = () => Doc.seal();
  }
  for (const d of [-1,1]) {
    $(d<0?'down':'up').onclick = () => C.exec('step.pitch',{s,n:noteAt(s).n+d});
    $(d<0?'slower':'faster').onclick = () => C.exec('song.bpm',{value:M.song.bpm+d});
  }
  $('undo').onclick = () => V.undo();
  $('redo').onclick = () => V.redo();
  $('play').onclick = () => {
    if (!M.started()) M.start();
    C.exec(A.playing()?'transport.stop':'transport.loop');
  };
  let playing, cursor;
  function clock() {
    if (!root.isConnected) return;
    if (playing!==A.playing()) {
      playing = A.playing();
      $('play').textContent = playing ? '■ Stop' : '▶ Play';
      press($('play'),playing);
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
    if (resetting) return;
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
    root.inert = resetting = true;
    try {
      C.exec('transport.stop');
      await empty();
      bass = true;
      pad = s = 0;
      Doc.clearHistory();
    } finally { root.inert = resetting = false; }
    changed();
  };
  $('full').onclick = () => {
    Doc.listeners.splice(Doc.listeners.indexOf(changed),1);
    document.body.classList.remove('studio');
    root.remove();
    window.S88BootScreen.input();
    C.exec('go.notes');
    if (V.U.lo.on) V.lo.go('notes');
  };
  window.addEventListener('hashchange', () => { if (root.isConnected) $('full').click(); }, {once:true});
  Doc.listeners.push(changed);
  root.addEventListener('keydown',e => e.stopPropagation());
  document.body.append(root);
  document.body.classList.add('studio');
  changed();
  clock();
})().catch(console.error).finally(() => document.body.classList.remove('acid-loading'));

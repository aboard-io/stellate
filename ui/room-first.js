// A first composition. Each genre keeps a separate draft of the learner's choices.
// The preview and the handoff to Notes use the very same Stellate song.
(function (root) {
'use strict';
const msg = window.S88L10n.t;
const styles = {
  house: { get name() { return msg('first-house'); }, bpm: 124, get feel() { return msg('first-a-steady-pulse-with-room-for'); } }, // (a lesson of its own: ui/room-house.js)
  minuet: { get name() { return msg('first-minuet'); }, bpm: 90, lead: 'Oboe', bass: 'Cello', keys: 'Harpsichord', triple: true,
    get feel() { return msg('first-a-court-dance-with-a-strong'); }, get rhythm() { return msg('first-count-one-two-three-choose-a'); } },
  soul: { get name() { return msg('first-soul'); }, bpm: 82, lead: 'Alto sax', bass: 'Finger bass', keys: 'Tine piano', kit: 'Room kit, model',
    get feel() { return msg('first-a-relaxed-groove-with-a-singing'); }, get rhythm() { return msg('first-try-the-snare-on-beats-two'); } },
  folk: { get name() { return msg('first-acoustic-folk'); }, bpm: 104, lead: 'Recorder', bass: 'Upright bass', keys: 'Steel guitar', kit: 'Hand drum kit, model',
    get feel() { return msg('first-a-clear-hummable-tune-with-light'); }, get rhythm() { return msg('first-tap-the-low-drum-where-you'); } }
};
const range = n => Array.from({length:n}, (_,i) => i);
const letters = 'CDEFGAB';
const pitches = [0,2,4,5,7,9,11];
const part = () => ({ melody: {}, chords: {}, bass: {}, hits: {}, accents: {} });
const blank = () => ({ at: 0, a: part(), b: null, returnA: false, name: '' });
const button = (text, key, action, selected, disabled) => root.S88Plain.h('button', {
  type:'button', class:'pl-b', 'data-k':key, 'aria-pressed':selected == null ? null : String(selected), disabled:disabled || null, onclick:action
}, text);
function songFor(g, style, draft, order, mute) {
  const s = g.blankSong(), lib = root.S88L, len = style.triple ? 12 : 16;
  s.bpm = style.bpm; s.meter = { num:len / 4, den:4 };
  s.name = draft.name.trim() || msg('first-my-song-in', { style: style.name.toLocaleLowerCase(root.S88L10n.lang()) });
  const parts = order.includes(1) ? [draft.a,draft.b] : [draft.a];
  const chords = Object.entries(draft.a.chords).map(([at,n]) => ({
    deg:root.S88Learn.ROMAN_NUMS[n], q:[1,2,5].includes(n)?'MIN':'MAJ', inv:0, beats:+at?1:len/4-1
  }));
  if (chords.length) Object.assign(s.progs[0],{chords,home:{...chords[0]}});
  const tones = [null,style.bass,style.keys,style.lead];
  const rows = style.triple ? [1,2,3] : [0,1,2,3];
  s.tracks = rows.map(j => {
    const t = s.tracks[j];
    t.name = ['Drums','Bass','Chords','Melody'][j]; t.follow = 'OFF';
    if (j) t.patch = lib.patchFrom(lib.presetNamed('patches', tones[j] + ', model'));
    else t.kit = structuredClone(lib.presetNamed('kits',style.kit).kit);
    t.patterns = parts.map((d,k) => {
      const notes = [];
      const add = (at,n,l,v) => notes.push({ s:2*at, n, l, v });
      if (j === 0) for (const key of Object.keys(d.hits)) {
        const [pad,at] = key.split('-').map(Number); add(at,pad,1,96);
      }
      if (j === 1 && mute !== 'bass') for (const [at,n] of Object.entries(d.bass)) add(at,36+pitches[n],2,93);
      if (j === 2 && mute !== 'chords') for (const [at,degree] of Object.entries(d.chords)) {
        const end = +at === 0 ? len/2-2 : len/2;
        for (const n of root.S88Learn.diatonicChordMidis(degree,0)) add(at,n,(end-at)*2,65);
      }
      if (j === 3) for (const [at,n] of Object.entries(d.melody)) add(at,72+pitches[n],2,d.accents[at] ? 120 : 86);
      return { ...t.patterns[0], name:k ? 'B':'A', len, notes };
    });
    return t;
  });
  s.scenes = parts.map((_,i) => ({...s.scenes[0],id:'s'+(i+1),name:i?'B':'A',color:i?'BLUE':'GREEN',pats:rows.map(()=>i)}));
  // (four bars of the metre each, three of four beats being four of three: A and B are a song of eight)
  s.sections = order.map(i=>({scene:s.scenes[i].id,bars:style.triple?3:4}));
  // (each part sounds as it was made here, and follows the chords from then on)
  return s.tracks.reduce((q,t,j)=>t.mode===3 ? q : root.S88Ops.applyAll(q,root.S88Lock.keeps(q,j)||[]),s);
}
root.S88First = function (el,g,reading) {
  const {h} = root.S88Plain, storage = 's88.first.v1', player = root.S88Audition.player();
  let store = {}, pulse, turn = 0, playing = '', closed = false, error = '', history = [], house = null;
  let lent = null, since = 0, hearIt = () => {}, takeBack = () => {};   // (the bar over everything, while a style is written)
  try { store = JSON.parse(localStorage.getItem(storage)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(storage, JSON.stringify(store)); } catch { error = msg('first-the-draft-is-not-kept'); } };
  const stop = () => { ++turn; clearInterval(pulse); playing = ''; since = 0; player.stop(); };
  const stage = h('div',{class:'first-stage'}); el.append(stage);
  function choose(id) {
    stop(); history = []; store.id = id;
    if (id === 'house') store.house = store.house?.v === 2 ? store.house : null;
    else if (id) store[id] ||= blank();
    save(); draw();
  }
  function draw() {
    if (closed) return;
    if (store.id === 'house') {
      stage.hidden = true;
      house ||= root.S88HousePage(el, g, { draft: store.house, keep: d => { store.house = d; save(); }, leave: () => { house = null; stage.hidden = false; choose(null); } });
      return;
    }
    const id = store.id, style = styles[id], d = store[id];
    lent?.end();
    lent = null;
    if (!style) {
      stage.replaceChildren(h('section',{class:'rcard first-intro'},window.S88Rooms.title(msg('first-write-my-first-song')),
        h('p',null,msg('first-start-with-a-single-note-you')),
        h('div',{class:'first-styles'},Object.entries(styles).map(([key,s])=>
          h('button',{type:'button','data-k':'genre-'+key,onclick:()=>choose(key)},
            h('strong',null,s.name), h('small',null,msg('first-meter', { tempo: s.bpm, meter: (s.triple?'3/4':'4/4') })), h('span',null,s.feel),
            h('b',null,store[key]&&(key!=='house'||store[key].v===2)?msg('first-continue-step', { value: (store[key].at+1) }):msg('first-start')))))));
      return;
    }
    const count = style.triple ? 6 : 8, split = count-2, i = d.at, b = i === 7, target = b ? d.b : d.a;
    const filled = x => Object.keys(x).length;
    const lessons = [
      [msg('first-one-note'), msg('first-a-note-has-a-pitch-how', { value: style.lead.toLowerCase() }), msg('first-your-first-pitch'), msg('first-choose-a-note'), 'make-melodies/make-melodies'],
      [msg('first-find-the-beat'), msg('first-a-beat-is-a-steady-pulse', { value: count/2 }), msg('first-one-pitch-different-timing'), msg('first-use-at-least-three-spaces-tap'), 'make-beats/make-beats'],
      [msg('first-make-a-melody'), msg('first-a-melody-is-the-line-you'), msg('first-pitch-and-rhythm-together'), msg('first-use-three-notes-and-at-least'), 'make-melodies/make-melodies'],
      [msg('first-now-we-need-chords'), msg('first-a-chord-is-a-group-of'), msg('first-put-a-chord-under-the-melody'), msg('first-choose-one-chord-for-the-opening'), 'advanced-topics/diatonic-triads'],
      [msg('first-change-the-harmony'), msg('first-keep-the-melody-pick-a-different'), msg('first-a-new-colour-at-the-end'), msg('first-choose-a-different-chord-for-the'), 'advanced-topics/voicings'],
      [msg('first-what-does-the-bass-do'), msg('first-the-bass-is-the-low-line'), msg('first-listen-from-the-bottom-up'), msg('first-place-at-least-two-bass-notes'), 'make-basslines/make-basslines'],
      [style.triple?msg('first-shape-the-dance'):msg('first-give-it-a-groove'), style.rhythm, style.triple?msg('first-accent-a-melody-note'):msg('first-add-a-pulse-of-your-own'), style.triple?msg('first-tap-a-note-to-make-it'):msg('first-place-at-least-one-hit-leave'), 'make-beats/make-beats'],
      [msg('first-turn-a-loop-into-sections'), msg('first-a-pattern-is-a-bit-of', { bars: 4 }), msg('first-write-an-answer'), msg('first-change-at-least-one-note-in'), 'song-structure/song-structure'],
      [msg('first-decide-how-to-end'), msg('first-listen-to-a-followed-by-b'), msg('first-your-arrangement'), msg('first-the-editor-opens-a-new-song'), 'song-structure/song-structure']
    ];
    const [title,body,task,hint,url] = lessons[i];
    const ready = [d.a.melody[0]!=null,filled(d.a.melody)>=3,filled(d.a.melody)>=3 && new Set(Object.values(d.a.melody)).size>1,
      d.a.chords[0]!=null,d.a.chords[split]!=null && d.a.chords[split]!==d.a.chords[0],filled(d.a.bass)>=2,
      style.triple?filled(d.a.accents):filled(d.a.hits),d.b && filled(d.b.melody) && JSON.stringify(d.b.melody)!==JSON.stringify(d.a.melody),true][i];
    const order = i < 7 || !d.b ? [0] : d.returnA ? [0,1,0] : [0,1];
    // (what plays goes on round and round while it is changed, and into the next step)
    const change = f => { lent?.wrote(); history.push(structuredClone(d)); f(); error = ''; save(); draw(); follow(); };
    const follow = () => { if (playing) player.change(current(playing === 'all' ? '' : playing)); };
    const move = delta => { stop(); d.at += delta; history = []; save(); draw(); stage.scrollTop = 0; };
    hearIt = () => hear(playing === 'all' ? '' : playing);
    takeBack = () => { stop(); store[id] = history.pop(); save(); draw(); };
    lent = g.lendBar?.({
      bpm: style.bpm, metre: { num: count / 2, den: 4 },
      playing: () => !!playing, play: () => hearIt(),
      steps: () => (playing && since ? (performance.now() - since) * style.bpm / 15000 : 0),
      canUndo: () => history.length > 0, undo: () => takeBack(),
    });
    async function hear(mute = '') {
      const name = mute || 'all', again = playing === name;
      stop(); if (again) return draw();
      const token = turn, song = current(mute);
      if (g.playing()) g.play();
      playing = name; error = ''; draw();
      try {
        const ok = await player.play(token,song);
        if (turn !== token) return;
        if (!ok) throw Error();
        const start = since = performance.now();
        pulse = setInterval(()=>{
          const tick = Math.floor((performance.now()-start)*song.bpm/30000);
          const board = stage.querySelector('.first-grid'), bars = order.length*(style.triple?24:32);
          const section = order[Math.floor(tick%bars/(style.triple?24:32))];
          for (const row of stage.querySelectorAll('.first-row')) {
            const active = !b || row===board?.firstChild || (section===0)===(row.firstChild.textContent==='A' && row.children[1].tagName==='SPAN');
            for (const [index,cell] of Array.from(row.children).entries())
              cell.classList.toggle('sounding',active && index===1+tick%count);
          }
        },50);
      } catch { if (token === turn) { stop(); error = msg('first-no-preview'); draw(); } }
    }
    /** the song as far as this step has got, without the layer that is taken away */
    function current(mute) {
      const preview = structuredClone(d);
      // Moving back a step lets the learner hear just the layers studied so far.
      if (i===0) preview.a.melody = {0:d.a.melody[0]};
      if (i<3) preview.a.chords = {};
      if (i===3) delete preview.a.chords[split];
      if (i<5) preview.a.bass = {};
      if (i<6) { preview.a.hits = {}; preview.a.accents = {}; }
      return songFor(g,style,preview,order,mute);
    }
    function feedback() {
      if (!ready) return hint;
      const tune = Object.values(d.a.melody);
      if (i===0) return msg('first-you-chose', { note: letters[tune[0]] });
      if (i===1) return msg('first-you-used-spaces', { count: tune.length });
      if (i===2) return msg('first-try-humming-your-line-without-pressing');
      if (i===3 || i===4) {
        const at = i===3?0:split, n = d.a.chords[at], pitch = Object.entries(d.a.melody).find(([t])=>+t>=at && (i===4 || +t<split))?.[1];
        if (pitch==null) return msg('first-a-gap-in-the-tune-lets');
        return msg('first-chord-and-tune', { chord: chordName(n), note: letters[pitch], shared: [0,2,4].includes((pitch-n+7)%7) ? 'yes' : 'no' });
      }
      if (i===5) {
        const [at,n]=Object.entries(d.a.bass)[0], m=d.a.melody[at];
        return m==null ? msg('first-bass-in-a-gap', { note: letters[n] }) : msg('first-bass-under', { note: letters[n], tune: letters[m] });
      }
      if (i===7) return msg('first-listen-for-the-change-between-a');
      return hint;
    }
    const taps = range(count);
    const toggle = (obj,key,n) => { if (obj[key] === n) delete obj[key]; else obj[key] = n; };
    const row = (label,cells) => h('div',{class:'first-row'},h('b',null,label),cells);
    const grid = h('div',{class:'first-grid',style:{'--slots':count}});
    const notesRow = (label,notes) => row(label,taps.map(j=>h('span',null,letters[notes[j]] || '·')));
    const chordName = n => root.S88Learn.diatonicChordName(n,0);
    const pitch = (label,j,n,notes) => {
      const btn = button(letters[n],label+'-'+j+'-'+n,()=>change(()=>{
        toggle(notes,j,n); if (notes===target.melody && notes[j]==null) delete target.accents[j];
      }),notes[j]===n);
      btn.setAttribute('aria-label', msg('first-beat', { label, note: letters[n], half: j % 2 ? 'yes' : 'no', beat: (1+Math.floor(j/2)) }));
      return btn;
    };
    if (i === 0) {
      grid.append(h('div',{class:'first-notes'},range(7).reverse().map(n=>button(letters[n], 'note-'+n,()=>{change(()=>{d.a.melody[0]=n;}); if (!playing) hear();},d.a.melody[0]===n))));
    } else if (b && !d.b) {
      grid.append(button(msg('first-copy-a-to-b'),'copy',()=>change(()=>{d.b=structuredClone(d.a);})));
    } else if (i === 8) {
      grid.append(h('div',{class:'first-order'},order.map(n=>h('strong',null,n?'B':'A'))),
        button(d.returnA?msg('first-end-on-b'):msg('first-bring-a-back'),'return',()=>change(()=>{d.returnA=!d.returnA;})),
        h('label',null,msg('first-song-name'),h('input',{class:'pl-pick',value:d.name,placeholder:msg('first-my-song'),maxlength:40,oninput:e=>{d.name=e.target.value;save();}})));
    } else {
      grid.append(row(b?'B':msg('first-beat-row'),taps.map(j=>h('b',null,j%2?'&':j/2+1))));
      if (b) grid.append(notesRow('A',d.a.melody),button(msg('first-copy-a-again'),'recopy',()=>change(()=>{d.b=structuredClone(d.a);})));
      if (i === 1) grid.append(row(msg('first-play'),taps.map(j=> pitch(msg('first-repeat'),j,target.melody[0] ?? Object.values(target.melody)[0] ?? 0,target.melody))));
      else if (i === 2 || b || i === 5) {
        if (i === 5) grid.append(notesRow(msg('first-tune'),target.melody),row(msg('first-root'),taps.map(j=>h('span',null,letters[target.chords[j<split?0:split]]))));
        const label=i===5?msg('first-bass'):msg('first-tune');
        for (const n of range(7).reverse()) grid.append(row(letters[n],taps.map(j=>pitch(label,j,n,i===5?target.bass:target.melody))));
      } else if (i===3 || i===4) {
        grid.append(notesRow(msg('first-tune'),target.melody));
        const at = i===3 ? 0 : split;
        if (i===4) grid.append(h('p',null,msg('first-opening-chord', { value: chordName(target.chords[0]) })));
        grid.append(h('div',{class:'first-chords'},range(6).map(n=>button([h('strong',null,chordName(n)),h('small',null,[0,2,4].map(x=>letters[(n+x)%7]).join(' · '))],
          'chord-'+n,()=>{change(()=>{target.chords[at]=n;}); if (!playing) hear();},target.chords[at]===n))));
      } else if (style.triple) grid.append(row(msg('first-accent'),taps.map(j=>button(letters[target.melody[j]]||'–','accent-'+j,()=>change(()=>toggle(target.accents,j,true)),!!target.accents[j],target.melody[j]==null))));
      else {
        grid.append(notesRow(msg('first-tune'),target.melody),notesRow(msg('first-bass'),target.bass));
        for (const pad of [0,1,3]) {
          const name = root.S88L.presetNamed('kits',style.kit).kit[pad].name.toLowerCase().split(' ').pop();
          grid.append(row(name,taps.map(j=>{ const key=pad+'-'+j, btn=button(target.hits[key]?'●':'·','hit-'+key,()=>change(()=>toggle(target.hits,key,true)),!!target.hits[key]);btn.setAttribute('aria-label',msg('first-position', { name, index: (j+1) }));return btn; })));
        }
      }
    }
    const top = h('div',{class:'first-top'},button(msg('first-styles'),'styles',()=>choose(null)),h('b',null,msg('first-style-line', { name: style.name, bpm: style.bpm, beats: count/2 })),h('span',null,msg('first-step-of', { index: (i+1), count: lessons.length })));
    const intro = h('section',{class:'rcard ask'},h('h2',null,title),h('p',null,body),
      h('p',{class:'soft'},[style.lead,style.keys,style.bass,style.kit?.split(',')[0]].filter(Boolean).join(' · ')),
      reading(msg('first-explore-this-idea-on-ableton'),'https://learningmusic.ableton.com/'+url));
    const mute = i===3 || i===4 ? 'chords' : i===5 ? 'bass' : '';
    const controls = h('div',{class:'first-controls'},
      button(playing==='all'?msg('first-stop'):i>=7 && d.b?msg('first-hear-order', { order: order.map(x=>x?'B':'A').join(' · ') }):msg('first-hear'),'hear',()=>hear(),playing==='all',!filled(d.a.melody)),
      mute && button(playing===mute?msg('first-stop'):msg('first-without', { mute }),'compare',()=>hear(mute),playing===mute),
      i===8 && button(msg('first-start-fresh'),'fresh',()=>change(()=>{store[id]=blank();})),
      button(msg('first-take-back'),'undo',takeBack,null,!history.length));
    const next = button(i===8?msg('first-open-in-notes'):msg('first-next'),'next',()=>{
      if(i!==8) return move(1);
      stop(); const s=songFor(g,style,d,order); g.leave(); if(!g.openSong(s,s.name)) return;
      Object.assign(g.U,{t:s.tracks.length-1,tab:'notes',shut:false});g.paint();
    },null,!ready);
    next.classList.add('go');
    const work=h('section',{class:'rcard first-work'},h('h3',null,task),controls,grid,
      h('p',{role:'status'},error||feedback()),h('div',{class:'first-controls'},button(msg('first-back'),'back',()=>move(-1),null,!i),next));
    const focus = stage.contains(document.activeElement) && document.activeElement.dataset.k;
    stage.replaceChildren(top,h('div',{class:'first-layout'},intro,work));
    if (focus) stage.querySelector('[data-k="'+focus+'"]')?.focus({preventScroll:true});
  }
  draw();
  // the address says the style and the step, and goes no further than has been written
  root.S88Rooms.stand({
    view: () => styles[store.id] ? store.id + '.' + ((store[store.id]?.at || 0) + 1) : '',
    go(v) {
      const [id, step] = v.split('.'), k = Math.round(+step) - 1;
      if (!styles[id]) return;
      if (id !== store.id) { house?.close(); house = null; stage.hidden = false; choose(id); }
      if (house) return house.go(k);
      const d = store[id];
      if (k >= 0 && k < d.at) { d.at = k; save(); draw(); }
    },
  });
  return {paint() {},close(){closed=true;stop();lent?.end();player.end();house?.close();}};
};
})(window);

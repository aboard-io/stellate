// A first composition. Each genre keeps a separate draft of the learner's choices.
// The preview and the handoff to Notes use the very same Stellate song.
(function (root) {
'use strict';
const styles = {
  house: { name: 'House', bpm: 124, lead: 'Marimba', bass: 'Picked bass', keys: 'Tine piano', kit: 'Club kit',
    feel: 'A steady pulse with room for a bouncing bass.', rhythm: 'Try the numbered beats for a regular kick. Put a hat between two kicks and notice the lift.' },
  minuet: { name: 'Minuet', bpm: 90, lead: 'Oboe', bass: 'Cello', keys: 'Harpsichord', triple: true,
    feel: 'A court dance with a strong first step and two lighter steps.', rhythm: 'Count ONE, two, three. Choose a note to lean on. Can you feel the first step without any drums?' },
  soul: { name: 'Soul', bpm: 82, lead: 'Alto sax', bass: 'Finger bass', keys: 'Tine piano', kit: 'Room kit, model',
    feel: 'A relaxed groove with a singing top line.', rhythm: 'Try the snare on beats two and four. Let the kick answer a gap in the bass.' },
  folk: { name: 'Acoustic folk', bpm: 104, lead: 'Recorder', bass: 'Upright bass', keys: 'Steel guitar', kit: 'Hand drum kit, model',
    feel: 'A clear, hummable tune with light hand percussion.', rhythm: 'Tap the low drum where you would stamp a foot. Add a lighter sound where you would clap.' }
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
  s.name = draft.name.trim() || 'My ' + style.name.toLowerCase() + ' song';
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
  s.sections = order.map(i=>({scene:s.scenes[i].id,bars:style.triple?3:2}));
  return s;
}
root.S88First = function (el,g,reading) {
  const {h} = root.S88Plain, storage = 's88.first.v1', player = root.S88Audition.player();
  let store = {}, timer, pulse, turn = 0, playing = '', closed = false, error = '', history = [];
  try { store = JSON.parse(localStorage.getItem(storage)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(storage, JSON.stringify(store)); } catch { error = 'This draft can only stay open for this session.'; } };
  const stop = () => { ++turn; clearTimeout(timer); clearInterval(pulse); playing = ''; player.stop(); };
  const stage = h('div',{class:'first-stage'}); el.append(stage);
  function choose(id) {
    stop(); history = []; store.id = id;
    if (id) store[id] ||= blank();
    save(); draw();
  }
  function draw() {
    if (closed) return;
    const id = store.id, style = styles[id], d = store[id];
    if (!style) {
      stage.replaceChildren(h('section',{class:'rcard first-intro'},h('h2',null,'Write my first song'),
        h('p',null,'Start with a single note. You write every note. The style sets the instruments and speed in beats per minute (bpm). Each style keeps a separate draft in this browser.'),
        h('div',{class:'first-styles'},Object.entries(styles).map(([key,s])=>
          h('button',{type:'button','data-k':'genre-'+key,onclick:()=>choose(key)},
            h('strong',null,s.name), h('small',null,s.bpm+' bpm · '+(s.triple?'3/4':'4/4')), h('span',null,s.feel),
            h('b',null,store[key]?'Continue step '+(store[key].at+1)+' →':'Start →'))))));
      return;
    }
    const count = style.triple ? 6 : 8, split = count-2, i = d.at, b = i === 7, target = b ? d.b : d.a;
    const filled = x => Object.keys(x).length;
    const lessons = [
      ['One note', 'A note has a pitch (how high or low) and a length (how long it lasts). Tap a letter to hear it on the '+style.lead.toLowerCase()+'. Try another until you like it.', 'Your first pitch', 'Choose a note.', 'make-melodies/make-melodies'],
      ['Find the beat', 'A beat is a steady pulse. A bar groups '+count/2+' beats. Read left to right. Each & is halfway to the next beat. Tap at least two more places for your note. An empty space is a rest.', 'One pitch, different timing', 'Use at least three spaces. Tap again to erase.', 'make-beats/make-beats'],
      ['Make a melody', 'A melody is the line you could sing back. Each column is a moment in time. Tap a higher or lower row in the same column to move a note. These seven letters belong to C major. Try a neighbour, then a leap. Which feels more like you?', 'Pitch and rhythm together', 'Use three notes and at least two different pitches.', 'make-melodies/make-melodies'],
      ['Now we need chords', 'A chord is a group of notes heard together. A triad has three. Start on any letter in C D E F G A B and take every other letter, wrapping around. That’s how we built the choices below. If it shares a letter with your first melody note, listen for how the two fit.', 'Put a chord under the melody', 'Choose one chord for the opening.', 'advanced-topics/diatonic-triads'],
      ['Change the harmony', 'Keep the melody. Pick a different chord for the last beat. A small m means minor. The middle note sits a little closer to the bottom note than in a major chord. Listen with and without chords. What changed about the same melody?', 'A new colour at the end', 'Choose a different chord for the last beat.', 'advanced-topics/voicings'],
      ['What does the bass do?', 'The bass is the low line. It can anchor a chord or move against the melody. Try the root, the letter that names the chord. Then put another low note where the melody rests or changes direction.', 'Listen from the bottom up', 'Place at least two bass notes. Compare with and without bass.', 'make-basslines/make-basslines'],
      [style.triple?'Shape the dance':'Give it a groove', style.rhythm, style.triple?'Accent a melody note':'Add a pulse of your own', style.triple?'Tap a note to make it stronger.':'Place at least one hit. Leave space to hear your bass.', 'make-beats/make-beats'],
      ['Turn a loop into sections', 'A pattern is a bit of music for one instrument. Your patterns play together for '+(style.triple?'four':'two')+' bars to make section A. Copy your first section, A, to B. Give B a different melody ending. The other players keep going so we can hear what changed.', 'Write an answer', 'Change at least one note in B and keep a melody.', 'song-structure/song-structure'],
      ['Decide how to end', 'Listen to A followed by B. Try bringing A back. Does it feel like coming home, or do you prefer to leave the question open? Name your piece, then open it in Notes to keep writing.', 'Your arrangement', 'The editor opens a new song. Undo brings your previous song back.', 'song-structure/song-structure']
    ];
    const [title,body,task,hint,url] = lessons[i];
    const ready = [d.a.melody[0]!=null,filled(d.a.melody)>=3,filled(d.a.melody)>=3 && new Set(Object.values(d.a.melody)).size>1,
      d.a.chords[0]!=null,d.a.chords[split]!=null && d.a.chords[split]!==d.a.chords[0],filled(d.a.bass)>=2,
      style.triple?filled(d.a.accents):filled(d.a.hits),d.b && filled(d.b.melody) && JSON.stringify(d.b.melody)!==JSON.stringify(d.a.melody),true][i];
    const order = i < 7 || !d.b ? [0] : d.returnA ? [0,1,0] : [0,1];
    const change = f => { stop(); history.push(structuredClone(d)); f(); error = ''; save(); draw(); };
    const move = delta => { stop(); d.at += delta; history = []; save(); draw(); stage.scrollTop = 0; };
    async function hear(mute = '') {
      const name = mute || 'all', again = playing === name;
      stop(); if (again) return draw();
      const token = turn, preview = structuredClone(d);
      // Moving back a step lets the learner hear just the layers studied so far.
      if (i===0) preview.a.melody = {0:d.a.melody[0]};
      if (i<3) preview.a.chords = {};
      if (i===3) delete preview.a.chords[split];
      if (i<5) preview.a.bass = {};
      if (i<6) { preview.a.hits = {}; preview.a.accents = {}; }
      const song = songFor(g,style,preview,order,mute);
      if (g.playing()) g.play();
      playing = name; error = ''; draw();
      try {
        const ok = await player.play(token,song);
        if (turn !== token) return;
        if (!ok) throw Error();
        const seconds = i===0 ? 0.95 : song.sections.reduce((sum,s)=>sum+s.bars,0)*240/song.bpm;
        const start = performance.now();
        pulse = setInterval(()=>{
          const tick = Math.floor((performance.now()-start)*song.bpm/30000);
          const section = order[Math.floor(tick/(style.triple?24:16))];
          for (const row of stage.querySelectorAll('.first-row')) {
            const active = !b || row===grid.firstChild || (section===0)===(row.firstChild.textContent==='A' && row.children[1].tagName==='SPAN');
            for (const [index,cell] of Array.from(row.children).entries())
              cell.classList.toggle('sounding',active && index===1+tick%count);
          }
        },50);
        timer = setTimeout(()=>{stop();draw();},seconds*1000);
      } catch { if (token === turn) { stop(); error = 'Preview unavailable. Your choices are saved.'; draw(); } }
    }
    function feedback() {
      if (!ready) return hint;
      const tune = Object.values(d.a.melody);
      if (i===0) return 'You chose '+letters[tune[0]]+'. Try another letter or keep this one and find its rhythm.';
      if (i===1) return 'You used '+tune.length+' spaces. Tap a lit space to leave a rest. Can you clap your rhythm?';
      if (i===2) return 'Try humming your line without pressing Hear. Which note do you remember best?';
      if (i===3 || i===4) {
        const at = i===3?0:split, n = d.a.chords[at], pitch = Object.entries(d.a.melody).find(([t])=>+t>=at && (i===4 || +t<split))?.[1];
        if (pitch==null) return 'A gap in the tune lets you hear the chord on its own. Try another chord.';
        return 'The '+chordName(n)+' chord '+([0,2,4].includes((pitch-n+7)%7)?'shares '+letters[pitch]+' with your tune.':'leaves '+letters[pitch]+' outside the chord. Can you hear the tension?')+' Try Without chords.';
      }
      if (i===5) {
        const [at,n]=Object.entries(d.a.bass)[0], m=d.a.melody[at];
        return 'Your bass begins on '+letters[n]+(m==null?' in a gap in the melody.':' under '+letters[m]+' in the melody.')+' Compare with and without bass.';
      }
      if (i===7) return 'Listen for the change between A and B. Try a smaller change or a bigger one.';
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
      btn.setAttribute('aria-label', label+' '+letters[n]+' on '+(j%2?'the & after ':'beat ')+(1+Math.floor(j/2)));
      return btn;
    };
    if (i === 0) {
      grid.append(h('div',{class:'first-notes'},range(7).reverse().map(n=>button(letters[n], 'note-'+n,()=>{change(()=>{d.a.melody[0]=n;}); hear();},d.a.melody[0]===n))));
    } else if (b && !d.b) {
      grid.append(button('Copy A to B','copy',()=>change(()=>{d.b=structuredClone(d.a);})));
    } else if (i === 8) {
      grid.append(h('div',{class:'first-order'},order.map(n=>h('strong',null,n?'B':'A'))),
        button(d.returnA?'End on B':'Bring A back','return',()=>change(()=>{d.returnA=!d.returnA;})),
        h('label',null,'Song name ',h('input',{class:'pl-pick',value:d.name,placeholder:'My song',maxlength:40,oninput:e=>{d.name=e.target.value;save();}})));
    } else {
      grid.append(row(b?'B':'Beat',taps.map(j=>h('b',null,j%2?'&':j/2+1))));
      if (b) grid.append(notesRow('A',d.a.melody),button('Copy A again','recopy',()=>change(()=>{d.b=structuredClone(d.a);})));
      if (i === 1) grid.append(row('Play',taps.map(j=> pitch('Repeat',j,target.melody[0] ?? Object.values(target.melody)[0] ?? 0,target.melody))));
      else if (i === 2 || b || i === 5) {
        if (i === 5) grid.append(notesRow('Tune',target.melody),row('Root',taps.map(j=>h('span',null,letters[target.chords[j<split?0:split]]))));
        const label=i===5?'Bass':'Tune';
        for (const n of range(7).reverse()) grid.append(row(letters[n],taps.map(j=>pitch(label,j,n,i===5?target.bass:target.melody))));
      } else if (i===3 || i===4) {
        grid.append(notesRow('Tune',target.melody));
        const at = i===3 ? 0 : split;
        if (i===4) grid.append(h('p',null,'Opening chord · '+chordName(target.chords[0])));
        grid.append(h('div',{class:'first-chords'},range(6).map(n=>button([h('strong',null,chordName(n)),h('small',null,[0,2,4].map(x=>letters[(n+x)%7]).join(' · '))],
          'chord-'+n,()=>{change(()=>{target.chords[at]=n;});hear();},target.chords[at]===n))));
      } else if (style.triple) grid.append(row('Accent',taps.map(j=>button(letters[target.melody[j]]||'–','accent-'+j,()=>change(()=>toggle(target.accents,j,true)),!!target.accents[j],target.melody[j]==null))));
      else {
        grid.append(notesRow('Tune',target.melody),notesRow('Bass',target.bass));
        for (const pad of [0,1,3]) {
          const name = root.S88L.presetNamed('kits',style.kit).kit[pad].name.toLowerCase().split(' ').pop();
          grid.append(row(name,taps.map(j=>{ const key=pad+'-'+j, btn=button(target.hits[key]?'●':'·','hit-'+key,()=>change(()=>toggle(target.hits,key,true)),!!target.hits[key]);btn.setAttribute('aria-label',name+' position '+(j+1));return btn; })));
        }
      }
    }
    const top = h('div',{class:'first-top'},button('‹ Styles','styles',()=>choose(null)),h('b',null,style.name+' · '+style.bpm+' bpm · '+count/2+'/4'),h('span',null,'Step '+(i+1)+' of '+lessons.length));
    const intro = h('section',{class:'rcard ask'},h('h2',null,title),h('p',null,body),
      h('p',{class:'soft'},[style.lead,style.keys,style.bass,style.kit?.split(',')[0]].filter(Boolean).join(' · ')),
      reading('Explore this idea on Ableton','https://learningmusic.ableton.com/'+url));
    const mute = i===3 || i===4 ? 'chords' : i===5 ? 'bass' : '';
    const controls = h('div',{class:'first-controls'},
      button(playing==='all'?'Stop':i>=7 && d.b?'Hear '+order.map(x=>x?'B':'A').join(' · '):'Hear','hear',()=>hear(),playing==='all',!filled(d.a.melody)),
      mute && button(playing===mute?'Stop':'Without '+mute,'compare',()=>hear(mute),playing===mute),
      i===8 && button('Start fresh','fresh',()=>change(()=>{store[id]=blank();})),
      button('Take back','undo',()=>{stop(); store[id]=history.pop(); save(); draw();},null,!history.length));
    const next = button(i===8?'Open in Notes':'Next →','next',()=>{
      if(i!==8) return move(1);
      stop(); const s=songFor(g,style,d,order); g.leave(); if(!g.openSong(s,s.name)) return;
      Object.assign(g.U,{t:s.tracks.length-1,tab:'notes',shut:false});g.paint();
    },null,!ready);
    next.classList.add('go');
    const work=h('section',{class:'rcard first-work'},h('h3',null,task),controls,grid,
      h('p',{role:'status'},error||feedback()),h('div',{class:'first-controls'},button('Back','back',()=>move(-1),null,!i),next));
    const focus = stage.contains(document.activeElement) && document.activeElement.dataset.k;
    stage.replaceChildren(top,h('div',{class:'first-layout'},intro,work));
    if (focus) stage.querySelector('[data-k="'+focus+'"]')?.focus({preventScroll:true});
  }
  draw();
  return {paint() {},close(){closed=true;stop();player.end();}};
};
})(window);

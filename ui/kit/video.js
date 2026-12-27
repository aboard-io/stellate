// The video: what can be done to its scenes (act), each a command (film.* in ui/os/app/film.js, section.* where the film follows the
// music) and one step of the song's own undo. The engine draws (video-engine.js),
// the small pictures are ui/kit/video-pictures.js, and ui/daw-rows.js lends the song, the settings and the clock (host).
(function (root) {
'use strict';
const K = root.S88Kit, P = root.S88VideoPictures, VE = () => root.S88VideoEngine;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), copy = v => JSON.parse(JSON.stringify(v));
/** @type {any} */ let H = null; // {ui, runtime, project, save, render, paint, playing, song, Doc, O, load}
let rev = 1, last = null;

const scenes = () => (H ? H.project().scenes : []);
const sel = () => clamp(Math.floor(H.ui.vid_sel_scene || 0), 0, Math.max(0, scenes().length - 1));
const scene = () => scenes()[sel()];
const thing = id => scene().objects.find(o => o.id === (id || H.ui.vid_sel_obj));
const barsOf = sc => Math.max(1, sc.bars || 4);

// Standalone films keep a free strip. Linked films use the ordinary music
// edits, including the distinction between repeating and copying a section.
const linked = () => !!H.song() && root.S88App.film.linked(H.song());
function changed() { rev++; H.render(); H.paint(); setTimeout(() => P.refresh(), 0); }
/** a command for the film, one step of undo. at: the scene chosen after */
function run(id, a, label, at) {
  const chose = [H.ui.vid_sel_scene, H.ui.vid_sel_obj, H.ui.vid_part], args = { ...a };
  if (at != null) { H.ui.vid_sel_scene = at; H.ui.vid_sel_obj = ''; H.ui.vid_part = ''; }
  const ok = root.S88C.exec(id, args, { label }) !== false;
  if (!ok) [H.ui.vid_sel_scene, H.ui.vid_sel_obj, H.ui.vid_part] = chose;
  H.project(); H.save(); changed();
  return ok;
}
/** a thing as the command finds it: its name in the song, or its place when the song has not named it */
function ref(id, i = sel()) {
  const shot = (linked() || H.song().film) && root.S88App.film.shotAt(H.song(), i);
  return shot && !(shot.objects || []).some(o => o.id === id) ? scenes()[i].objects.findIndex(o => o.id === id) : id;
}
function onDoc(why, ops) {
  if (why === 'engine' || (ops.length && ops.every(o => o.path?.length && !['film', 'scenes', 'sections', 'automation', 'name', 'bpm'].includes(o.path[0])))) return;
  const s = H.song();
  if (!s) return;
  // (the film is worked out from the song, so whatever changes the song may change it: ui/os/app/film-make.js)
  H.runtime.proj = VE().filmProject(s) || VE().createDefaultProject();
  if (why === 'load' || ops.some(o => !o.path?.length)) {
    H.ui.vid_sel_scene = 0; H.ui.vid_sel_obj = ''; rev++;
    return;
  }
  if (why === 'undo' || why === 'redo') {
    H.ui.vid_sel_scene = sel(); if (!thing()) H.ui.vid_sel_obj = '';
    H.save(); changed();
  }
}
/** the strip of a film that follows the music is the arrangement: its sections are what is copied, moved and stretched */
function arrange(action, a = {}) {
  const s = H.song(), k = a.scene ?? sel(), sec = s.sections[k];
  if (!sec) return;
  switch (action) {
    case 'repeat': run('section.ghost', { k }, 'REPEAT SECTION', k + 1); break;
    case 'copy': run('section.copy', { k }, 'COPY SECTION', k + 1); break;
    case 'remove': if (s.sections.length > 1) run('section.remove', { k }, 'REMOVE SECTION', Math.min(k, s.sections.length - 2)); break;
    case 'move': run('section.move', { k, to: k + a.dir }, 'MOVE SECTION', k + a.dir); break;
    case 'bars': run('section.bars', { k, bars: clamp(Math.round(a.bars != null ? a.bars / (sec.repeat || 1) : sec.bars + a.delta), 1, 256) }, 'SECTION LENGTH'); break;
  }
}
/** a thing put in the scene chosen, and chosen */
function add(label, o) { if (!run('film.put', { i: sel(), thing: o }, label)) return false; const l = scene().objects; H.ui.vid_sel_obj = l[l.length - 1].id; H.ui.vid_part = ''; return true; }

// ---- what is chosen
function pick(i, id, part) {
  H.ui.vid_sel_scene = clamp(i, 0, scenes().length - 1); H.ui.vid_sel_obj = id || ''; H.ui.vid_part = part || '';
  H.runtime.previewTrans = null; rev++; H.render(); H.paint();
}
function play(i) { // show the change into scene i
  const sc = scenes()[i], bpm = (H.song() && H.song().bpm) || 120;
  H.runtime.previewTrans = { active: true, scene: i, startMs: performance.now(), durMs: clamp((sc.trans.beats || 2) * 60000 / Math.max(40, bpm), 650, 3200), progress: 0, hold: false };
}

const DO = {
  video_school() {
    add('NEW SCHOOL', VE().makeObject('TORUS3D', 0, { name:'New School', color:'#ffd16b', react:'OFF', style:'NEON',
      patch:[{track:0, signal:'FALL', port:'SCALE', amount:55}, {track:0, signal:'LFO', port:'TURN', amount:25}] }));
  },
  video_link() { if (H.song().sections.length) run('film.link', {}, 'FOLLOW MUSIC SCENES', 0); },
  /** another look for the whole film; the same one, or none: other pictures in it */
  video_look(a) { run('film.look', a.look ? { look: a.look } : {}, 'ANOTHER LOOK'); },
  video_shape(a) { run('film.shape', { shape: a.shape }, 'SHAPE'); },
  video_words(a) { run('film.words', a.end != null ? { end: a.end } : { title: a.title }, 'WORDS'); },
  video_repeat() { if (linked()) arrange('repeat'); },
  video_reset() { if (linked()) run('film.reset', { i: sel() }, 'AS IT WAS MADE'); },
  video_open(a) { H.ui.zoom_row = 'video'; H.ui.raw_drawer = ''; H.load(); pick(a.scene ?? sel(), '', a.part); },
  video_pick(a) { pick(a.scene, a.id, a.part); },
  video_scene_add() { const i = sel(), on = linked(); if (run('film.add', { i, ...(on ? {} : { scene: VE().makeScene(scenes().length) }) }, on ? 'ADD SECTION' : 'ADD SCENE', i + 1)) K.announce('Scene added'); },
  video_scene_copy(a) { if (linked()) return arrange('copy', a); const i = a.scene ?? sel(); run('film.duplicate', { i }, 'COPY SCENE', i + 1); },
  video_scene_remove(a) { if (linked()) return arrange('remove', a); if (scenes().length < 2) return; const i = a.scene ?? sel(); if (run('film.remove', { i }, 'REMOVE SCENE', Math.min(sel(), scenes().length - 2))) K.announce('Scene removed'); },
  video_scene_bars(a) { if (linked()) return arrange('bars', a); const i = a.scene ?? sel(); run('film.set', { i, set: { bars: clamp(a.bars != null ? a.bars : barsOf(scenes()[i]) + a.delta, 1, 32) } }, 'SCENE LENGTH'); },
  video_scene_move(a) { const i = a.scene ?? sel(), to = i + a.dir; if (!scenes()[to]) return; if (linked()) return arrange('move', a); run('film.move', { i, to }, 'MOVE SCENE', to); },
  video_scene_set(a) { run('film.set', { i: a.scene ?? sel(), set: { [a.field]: a.value } }, a.label || 'SCENE'); },
  video_layer(a) { run('film.layer', { i: sel(), layer: a.layer }, 'LAYER'); },
  video_add(a) { // (from the picker)
    H.load(); const o = P.make(a.id); add('ADD ' + String(a.id).split(':')[0], o);
    DO.video_dialog({}); K.announce(o.name + ' added');
  },
  video_swap(a) { // another thing in its place: where it stands and its colour stay
    const o = thing(); if (!o) return DO.video_dialog({});
    run('film.thingSwap', { i: sel(), id: ref(o.id), thing: P.make(a.id) }, 'CHANGE THING');
    DO.video_dialog({});
  },
  video_change(a) { // (from the picker) how the chosen scene comes in
    const i = sel(); DO.video_dialog({});
    run('film.change', { i, set: { mode: a.mode } }, 'CHANGE TO ' + P.changeName(a.mode).toUpperCase());
    if (!K.reduced() && H.ui.zoom_row === 'video') play(i);
  },
  video_dialog(a) { if (a.scene != null) H.ui.vid_sel_scene = clamp(a.scene, 0, scenes().length - 1); H.ui.vid_dialog = a.open || ''; if (a.open) H.load(); H.render(); },
  video_thing_show(a) { const o = thing(a.id); if (o) run('film.thingShow', { i: sel(), id: ref(o.id) }, 'SHOW OR HIDE'); },
  video_thing_copy(a) { const o = thing(a.id); if (!o) return; const at = scene().objects.indexOf(o); if (run('film.thingDuplicate', { i: sel(), id: ref(o.id) }, 'COPY THING')) H.ui.vid_sel_obj = scene().objects[at + 1].id; },
  video_thing_remove(a) { const o = thing(a.id); if (!o) return; const at = scene().objects.indexOf(o); if (!run('film.thingRemove', { i: sel(), id: ref(o.id) }, 'REMOVE THING')) return; const l = scene().objects; H.ui.vid_sel_obj = l.length ? l[Math.min(at, l.length - 1)].id : ''; H.focus = 'thing:' + H.ui.vid_sel_obj; K.announce('Removed'); },
  video_thing_order(a) { const o = thing(a.id); if (o) run('film.thingOrder', { i: sel(), id: ref(o.id), dir: a.dir }, a.dir > 0 ? 'FORWARD' : 'BACK'); },
  video_thing_set(a) { const o = thing(a.id); if (o) run('film.thingSet', { i: sel(), id: ref(o.id), set: { [a.field]: a.value } }, a.label || 'THING'); },
  video_follow() { H.ui.vid_sync_playhead = H.ui.vid_sync_playhead === false; rev++; H.render(); H.paint(); },
};
function act(a) { const f = DO[a.do]; if (f) f(a); return !!f; }

/** a picture from another page (the Visual Lab), into the scene chosen */
function addPhoto(url, name, turn) {
  const o = VE().makeObject('PHOTO', 2, { photo: url, name: String(name || 'Picture').slice(0, 28) }); o.start.scale = 85; o.end.scale = 92; o.start.rot = o.end.rot = turn || 0; add('ADD PICTURE', o);
  H.ui.zoom_row = 'video'; H.render();
}

/** the words sung at a bar: the line, the next, and which word */
function lyrics(s, barFloat) {
  const empty = { hasLyrics: false, curLine: '', nextLine: '', activeWordIdx: 0, curWord: '' };
  if (!s || !Array.isArray(s.tracks) || !Array.isArray(s.sections) || !s.sections.length) return empty;
  const sceneMap = new Map();
  for (const sc of (s.scenes || [])) sceneMap.set(sc.id, sc);

  // Collect chronological lyric events: { bar, word }
  const events = [];
  let cursorBar = 0;
  for (const sec of s.sections) {
    const sc = sceneMap.get(sec.scene);
    const rep = Math.max(1, sec.repeat || 1);
    const bars = Math.max(1, sec.bars || 4);
    for (let r = 0; r < rep; r++) {
      if (sc && Array.isArray(sc.pats)) {
        for (let ti = 0; ti < s.tracks.length; ti++) {
          const tr = s.tracks[ti];
          if (!tr || !Array.isArray(tr.patterns)) continue;
          const pi = sc.pats[ti];
          const pat = (pi != null && pi >= 0) ? tr.patterns[pi] : null;
          if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) continue;
          const patLen = Math.max(1, pat.len || 16);
          const hasWords = pat.notes.some(n => n && typeof n.w === 'string' && n.w.trim());
          if (!hasWords) continue;
          for (let b = 0; b < bars; b++) {
            const pBarOff = (b * 16) % patLen;
            for (const n of pat.notes) {
              if (!n || typeof n.w !== 'string' || !n.w.trim()) continue;
              const ns = (n.s | 0);
              if (ns >= pBarOff && ns < pBarOff + 16) {
                events.push({ bar: cursorBar + b + ((ns - pBarOff) / 16), word: n.w.trim() });
              }
            }
          }
        }
      }
      cursorBar += bars;
    }
  }
  if (!events.length) return empty;
  events.sort((a, b) => a.bar - b.bar);
  // (what is sung in pieces, be- hind, is read as one word)
  for (let i = events.length - 1; i > 0; --i) if (/\p{L}-$/u.test(events[i - 1].word) && events[i].bar - events[i - 1].bar < 2) { events[i - 1].word = events[i - 1].word.slice(0, -1) + events[i].word; events.splice(i, 1); }

  // Group into readable display lines (up to 6 words or gap > 1.5 bars)
  const lines = [];
  for (const ev of events) {
    const last = lines[lines.length - 1];
    if (!last || last.words.length >= 6 || (ev.bar - last.endBar) > 1.5) {
      lines.push({ startBar: ev.bar, endBar: ev.bar, words: [ev] });
    } else {
      last.words.push(ev);
      last.endBar = ev.bar;
    }
  }
  const totalBars = Math.max(1, cursorBar);
  const bf = ((Number(barFloat) || 0) % totalBars + totalBars) % totalBars;
  // (a line is there a little before it is sung, and gone a bar after it: nothing stands over a part where nobody sings)
  let lineIdx = lines.findIndex(l => bf >= l.startBar - 0.5 && bf < l.endBar + 1);
  for (let i = lineIdx; i >= 0 && i < lines.length && bf >= lines[i].startBar - 0.1; i++) lineIdx = i;
  const cur = lines[lineIdx];
  if (!cur) return { ...empty, hasLyrics: true };
  const nxt = lines[lineIdx + 1] && lines[lineIdx + 1].startBar - cur.endBar < 2 ? lines[lineIdx + 1] : null;
  let activeWordIdx = 0;
  for (let wi = 0; wi < cur.words.length; wi++) {
    if (bf >= cur.words[wi].bar - 0.08) activeWordIdx = wi;
  }
  // (words shown one by one: those too quick to read alone are shown together)
  const least = 0.45 * (s.bpm || 120) / 240, until = (/** @type {number} */ i) => cur.words[i + 1] ? cur.words[i + 1].bar : nxt ? nxt.startBar : cur.endBar + 1;
  let from = 0, group = '';
  for (let i = 0; i < cur.words.length; i++) if (until(i) - cur.words[from].bar >= least || i === cur.words.length - 1) { if (activeWordIdx <= i) { group = cur.words.slice(from, i + 1).map(w => w.word).join(' '); break; } from = i + 1; }
  return {
    hasLyrics: true,
    group,
    curLine: cur.words.map(w => w.word).join(' '),
    nextLine: (nxt && nxt !== cur) ? nxt.words.map(w => w.word).join(' ') : '',
    activeWordIdx,
    curWord: (cur.words[activeWordIdx] && cur.words[activeWordIdx].word) || '',
  };
}

root.S88Video = {
  lyrics,
  /** another video in this one's place, as one step of undo; follow: fitted to the music */
  replace(label, next, follow) { run(follow || linked() ? 'film.link' : 'film.load', { film: copy(next) }, label, 0); },
  host(o) { H = o; P.host({ scenes, playing: () => H.playing(), at: sel }); H.Doc.listeners.push(onDoc); },
  wipe(i, mode, beats, amount = 1) {
    if (i < 1 || !scenes()[i]) return;
    run('film.change', { i, set: { mode, beats, amount, rev:false } }, 'GLITCH WIPE');
  },
  keepClip(i, clip) {
    H.ui.vid_sel_scene = i;
    add('KEEP VIDEO CLIP', clip);
  },
  /** some settings of a thing at once, in the scene chosen */
  set(id, set, label) { return run('film.thingSet', { i: sel(), id: ref(id), set }, label); },
  project: () => H.project(), act, addPhoto, play,
  /** what the SPL screens are told: rev changes with anything that is drawn from it */
  context() { const p = H.project(); if (p !== last) { last = p; rev++; setTimeout(() => P.refresh(), 0); } return { rev, scenes: p.scenes.map(s => ({ name: s.name, bars: barsOf(s) })), thing: thing() ? P.idOf(thing()) : '', mode: scenes().length ? scene().trans.mode : 'CUT' }; },
  /** the address of what is on the page, and back */
  at() { const o = thing(), i = scene().objects.indexOf(o), base = ['video', sel() + 1]; return H.ui.vid_part === 'change' ? [...base, 'change'] : o ? [...base, 'thing', i + 1] : base; },
  go(a, b, c) { const i = clamp((Number(a) || 1) - 1, 0, scenes().length - 1), o = b === 'thing' && scenes()[i].objects[Number(c) - 1]; H.ui.vid_sel_scene = i; H.ui.vid_sel_obj = o ? o.id : ''; H.ui.vid_part = b === 'change' && i > 0 ? 'change' : ''; rev++; H.load(); },
};
})(typeof window !== 'undefined' ? window : globalThis);

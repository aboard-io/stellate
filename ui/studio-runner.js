// STELLATE 88 — Universal Interactive SPL Studio Runner
// Evaluates and mounts real interactive flat minimal-design interfaces for all
// 51 ui/spl/studios/*.spl rooms (loop, sdk, rack, dsp, dj, dnb, tape, melody,
// mix, cube, genres, and study scripts).
(function (root) {
'use strict';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];
const DEFAULT_GENRES = [
  {
    id: 'house', name: 'HOUSE', bpm: 124, swing: 52, key: 9, scale: 'MINOR',
    feel: 'Four on the floor with off-beat hats and warm chords',
    pulse: '4/4 four-on-the-floor',
    rules: {
      drums: 'Kick on 1, 2, 3, 4 · clap on 2 & 4 · open hat on off-beats',
      bass: 'Syncopated octave bounce hugging the kick',
      chords: 'Warm minor 7th stabs on syncopated 16ths',
      lead: 'Sparse vocal chop or bright organ hook',
    },
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14],
    bass: [[0, 45], [3, 45], [6, 52], [10, 48], [14, 50]],
    chords: [[0, [57, 60, 64, 67]], [6, [55, 59, 62, 65]], [10, [53, 57, 60, 64]]],
  },
  {
    id: 'acid-house', name: 'ACID HOUSE', bpm: 128, swing: 54, key: 0, scale: 'MINOR',
    feel: 'Resonant 303 bassline twisting over punchy drum machines',
    pulse: '4/4 driving machine pulse',
    rules: {
      drums: 'Heavy kick every beat · crisp clap on 2 & 4 · tight 16th hats',
      bass: 'Accent & slide mono line with sweeping diode cutoff',
      chords: 'Minimal drone pad or single suspended stab',
      lead: 'Filter resonance becomes the melody',
    },
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 7, 10, 14, 15],
    bass: [[0, 36], [2, 36], [3, 48], [6, 39], [8, 36], [10, 43], [11, 46], [14, 51]],
    chords: [[0, [48, 55, 63]]],
  },
  {
    id: 'boom-bap', name: 'BOOM BAP', bpm: 92, swing: 62, key: 2, scale: 'MINOR',
    feel: 'Swung golden-era break with dusty minor jazz chords',
    pulse: '4/4 heavy swung backbeat',
    rules: {
      drums: 'Kicks on 1 and syncopated 2-and/3-and · heavy snare on 2 & 4',
      bass: 'Deep warm root-fifth bounce with ghost pickups',
      chords: 'Chopped tine EP/piano minor 9th hits',
      lead: 'Short flute/brass phrase answering the snare',
    },
    kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14],
    bass: [[0, 38], [7, 45], [10, 41], [14, 43]],
    chords: [[0, [50, 53, 57, 60]], [8, [48, 51, 55, 58]]],
  },
  {
    id: 'dub', name: 'DUB REGGAE', bpm: 78, swing: 56, key: 7, scale: 'MINOR',
    feel: 'One-drop space, skank chords, and long tape echo throws',
    pulse: '4/4 spacious one-drop',
    rules: {
      drums: 'Kick and rim drop together on beat 3 · loose hats',
      bass: 'Hypnotic melodic sub-bass leading the bar',
      chords: 'Sharp off-beat skank on beats 2 & 4 into echo',
      lead: 'Muted horn stabs drenched in spring reverb',
    },
    kick: [8], snare: [8], hat: [0, 2, 4, 6, 8, 10, 12, 14],
    bass: [[0, 43], [3, 46], [6, 43], [10, 48], [12, 46], [14, 43]],
    chords: [[4, [55, 58, 62]], [12, [53, 56, 60]]],
  },
  {
    id: 'dnb', name: 'DRUM & BASS', bpm: 172, swing: 50, key: 5, scale: 'MINOR',
    feel: 'Rapid chopped breakbeat riding over a deep rolling sub',
    pulse: '172 BPM two-step break',
    rules: {
      drums: 'Kick on 1 and 3-and · sharp snare on 2 & 4 with ghosts',
      bass: 'Long sustained sub-bass & moving reese mid layer',
      chords: 'Floating pads with wide stereo space',
      lead: 'Minimal stabbing brass or vocal echoes',
    },
    kick: [0, 10], snare: [4, 12, 7, 15], hat: [0, 2, 4, 6, 8, 10, 12, 14],
    bass: [[0, 41], [8, 41], [12, 44]],
    chords: [[0, [53, 56, 60, 63]]],
  },
  {
    id: 'electro', name: 'ELECTRO', bpm: 126, swing: 50, key: 4, scale: 'MINOR',
    feel: 'Syncopated 808 rhythms with icy machine arpeggios',
    pulse: '4/4 broken syncopated grid',
    rules: {
      drums: 'Classic broken kick (1, 2-and, 4-e) · snappy clap on 2 & 4',
      bass: 'Punchy FM/saw robotic octave riffs',
      chords: 'Cold minor triads with gated shimmer',
      lead: 'Fast 16th square arpeggios',
    },
    kick: [0, 6, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14, 15],
    bass: [[0, 40], [3, 40], [6, 47], [10, 43], [12, 45]],
    chords: [[0, [52, 55, 59]], [8, [55, 59, 62]]],
  },
];

const DEFAULT_FORM = [
  { name: 'INTRO', bars: 4 },
  { name: 'VERSE', bars: 8 },
  { name: 'CHORUS', bars: 8 },
  { name: 'BREAK', bars: 4 },
];

const DEFAULT_RACKS_STYLES = {
  'west-200': 'west', 'west-coast': 'west', 'cabinet': 'west',
  'east-coast': 'east', 'acid-line': 'acid',
};

// ============================================================================
// PURE HELPERS & CACHES
// ============================================================================
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function midiToHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function midiName(m) {
  const n = Math.round(Number(m) || 60);
  return NOTE_NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
}

function parseHeaders(src) {
  const s = String(src || '');
  const get = key => {
    const m = s.match(new RegExp('^\\s*#\\s*@' + key + '\\s+(.+)$', 'm'));
    return m ? m[1].trim() : '';
  };
  return { title: get('title'), about: get('about'), icon: get('icon') };
}

function sanitizeId(id) {
  return String(id || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

function makeFallbackGenre() {
  const g = DEFAULT_GENRES[0];
  return {
    id: g.id, name: g.name, about: g.feel, origin: 'Chicago, 1980s',
    bpm: g.bpm, bpmRange: [118, 130], swing: g.swing, swingPercent: g.swing,
    meter: '44', key: g.key, scale: g.scale, scales: ['MINOR', 'DORIAN'],
    chant: '', feel: g.feel, feelWords: 'four on the floor',
    pulse: { starts: [0, 4, 8, 12], beats: 4, beat: 4, steps: 16, grid: 'x...x...x...x...' },
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' },
    bass: 'x..x..x...x...x.',
    chords: ['i', 'VI', 'III', 'VII'],
    harmony: { chords: ['i', 'VI', 'III', 'VII'], rate: 1, mode: 'MINOR' },
    lead: 'x...x.x.x...x...',
    theme: '',
    bars: 4,
    voices: ['BOOM', 'BASS', 'KEYS', 'LEAD'],
    parts: { drums: true, bass: true, chords: true, lead: true },
    rules: g.rules,
  };
}

function makeMockSong() {
  return {
    name: 'STUDIO',
    bpm: 120,
    key: 0,
    scale: 'MAJOR',
    swing: 50,
    tracks: Array.from({ length: 8 }, (_, i) => ({
      name: 'TRACK ' + (i + 1),
      level: 80,
      pan: 0,
      mode: i === 0 ? 3 : 0,
      muted: false,
      patterns: [{ name: 'A', len: 16, notes: [], lanes: [] }],
      inserts: [],
      sends: [0, 0, 0],
      patch: { filter: { cutoff: 64, res: 24, env: 48, drive: 18 } },
    })),
    sections: [{ name: 'A', bars: 4 }],
    scenes: [],
    progs: [],
    micro: [],
    fx: [],
  };
}

function classifyStudioKind(id, vars, commands, src) {
  const cleanId = sanitizeId(id);
  const studio = vars && vars.get ? vars.get('studio') : null;
  const room = vars && vars.get ? vars.get('room') : null;
  const dspCmd = (commands || []).find(c => c.id === 'design.dsp');
  if (dspCmd || /^tool-/.test(cleanId)) return 'dsp';
  if (studio && typeof studio === 'object' && (studio.kind === 'loop' || Array.isArray(studio.parts))) return 'loop';
  if (cleanId === 'genre-ears' || cleanId === 'genres') return 'genres';
  if (room && typeof room === 'object') {
    const sf = String(room.surface || '').toLowerCase();
    if (sf === 'sdk') return 'sdk';
    if (sf === 'rack') return 'rack';
    if (sf === 'dj') return 'dj';
    if (sf === 'dnb') return 'dnb';
    if (sf === 'tape') return 'tape';
    if (sf === 'melody') return 'melody';
    if (sf === 'mix') return 'mix';
    if (sf === 'cube') return 'cube';
    if (sf === 'genres' || sf === 'genre-ears' || sf === 'listen') return 'genres';
  }
  const s = String(src || '');
  if (s.includes('use "studios"') || (commands || []).some(c => c.id === 'track.rename' || c.id === 'note.add' || c.id === 'design.tool')) {
    return 'study';
  }
  if (s.includes('surface: "sdk"')) return 'sdk';
  if (s.includes('surface: "rack"')) return 'rack';
  if (s.includes('kind: "loop"')) return 'loop';
  if (s.includes('surface: "dj"')) return 'dj';
  if (s.includes('surface: "dnb"')) return 'dnb';
  if (s.includes('surface: "tape"')) return 'tape';
  if (s.includes('surface: "melody"')) return 'melody';
  if (s.includes('surface: "mix"')) return 'mix';
  if (s.includes('surface: "cube"')) return 'cube';
  if (s.includes('design.dsp')) return 'dsp';
  return 'study';
}

function extractStudyTracks(commands) {
  const tracks = [];
  let cur = 0;
  const ensure = idx => {
    const i = clamp(Number(idx) || 0, 0, 15);
    while (tracks.length <= i) {
      tracks.push({ index: tracks.length, name: 'TRACK ' + (tracks.length + 1), level: 80, voice: '', preset: '', tools: [], notes: [], len: 64, muted: false });
    }
    return tracks[i];
  };
  for (const c of (commands || [])) {
    const a = c.args || {};
    if (c.id === 'track.select' && a.t != null) {
      cur = clamp(Number(a.t) || 0, 0, 15);
      ensure(cur);
    } else if (c.id === 'track.rename') {
      ensure(a.t != null ? a.t : cur).name = String(a.value || ('TRACK ' + (cur + 1)));
    } else if (c.id === 'track.level') {
      ensure(a.t != null ? a.t : cur).level = clamp(Number(a.value) || 80, 0, 100);
    } else if (c.id === 'design.tool') {
      const tr = ensure(cur);
      if (a.name) tr.tools.push({ name: String(a.name), values: Array.isArray(a.values) ? a.values : [] });
    } else if (c.id === 'track.fx.add' || c.id === 'fx.add') {
      const tr = ensure(a.t != null ? a.t : cur);
      if (a.type || a.name) tr.tools.push({ name: String(a.type || a.name), values: [] });
    } else if (c.id === 'note.add' && Array.isArray(a.notes)) {
      const tr = ensure(a.t != null ? a.t : cur);
      for (const n of a.notes) tr.notes.push(n);
    } else if (c.id === 'pattern.len' && a.value != null) {
      ensure(a.t != null ? a.t : cur).len = Number(a.value) || 64;
    } else if (c.id === 'track.mode') {
      ensure(a.t != null ? a.t : cur).voice = String(a.value || '');
    } else if (c.id === 'instrument.load' || c.id === 'preset.load') {
      ensure(a.t != null ? a.t : cur).preset = String(a.name || a.value || '');
    }
  }
  return tracks;
}

// Parse any studio .spl source in a dry-run SPL sandbox.
async function parseStudioSource(id, src, libLoader, splEngine) {
  const cleanId = sanitizeId(id);
  const headers = parseHeaders(src);
  const engine = splEngine || root.S88Spl;
  const commands = [];
  const vars = new Map();
  let parseError = '';

  const mockSong = makeMockSong();
  const isGenreRoom = /\buse\s+"genre-room"|\buse\s+"genre-ears"/.test(String(src || ''));
  if (isGenreRoom) {
    vars.set('genre', makeFallbackGenre());
    vars.set('form', DEFAULT_FORM);
  }

  // Provide minimal fallback library stubs if caller lacks a loader.
  const loadLib = async name => {
    if (typeof libLoader === 'function') {
      const txt = await libLoader(name);
      if (txt != null) return txt;
    }
    return '';
  };

  if (engine && typeof engine.run === 'function' && src) {
    const sess = { vars, defs: Object.create(null), loaded: new Set(), rng: 88 };
    const defaultTools = {
      'TAPE LOOP': { knobs: ['LENGTH', 'FEEDBACK', 'TONE', 'MIX'] },
      'WOW AND FLUTTER': { knobs: ['WOW', 'FLUTTER', 'WRATE', 'FRATE'] },
      'GENERATION LOSS': { knobs: ['TOP', 'DRIVE', 'HISS', 'LOSS'] },
      'GRAIN CLOUD': { knobs: ['SIZE', 'DENSITY', 'SCATTER', 'MIX'] },
      'ECHO CHAMBER': { knobs: ['SIZE', 'DAMPING', 'TONE', 'DISTANCE'] },
      'PLATE': { knobs: ['SIZE', 'DAMPING', 'TONE', 'MIX'] },
      'OCTAVE FILTERS': { knobs: ['BAND', 'RES', 'DRIVE', 'MIX'] },
      'OSCILLATOR BANK': { knobs: ['LEVEL', 'TUNE', 'SAW', 'NOISE'] },
      'RING MODULATOR': { knobs: ['FREQ', 'SHAPE', 'TONE', 'MIX'] },
      'WOBBULATOR': { knobs: ['RATE', 'DEPTH', 'SHAPE', 'MIX'] },
    };
    const hereState = { track: 0, pattern: 0, page: 'studio', section: 0, bar: 0, tools: defaultTools };
    const dryHost = {
      song: () => mockSong,
      here: () => hereState,
      has: () => true,
      check: () => true,
      whyNot: () => '',
      exec: (cmdId, args) => {
        const cleanArgs = args && typeof args === 'object' ? args : {};
        commands.push({ id: cmdId, args: cleanArgs });
        if (cmdId === 'song.init') {
          const fresh = makeMockSong();
          Object.assign(mockSong, fresh);
          hereState.track = 0; hereState.pattern = 0;
        } else if (cmdId === 'song.bpm' && cleanArgs.value != null) {
          mockSong.bpm = Number(cleanArgs.value) || 120;
        } else if (cmdId === 'song.name' && cleanArgs.value != null) {
          mockSong.name = String(cleanArgs.value);
        } else if (cmdId === 'track.select' && cleanArgs.t != null) {
          hereState.track = clamp(Number(cleanArgs.t) || 0, 0, Math.max(0, mockSong.tracks.length - 1));
        } else if (cmdId === 'track.remove') {
          const idx = cleanArgs.t != null ? Number(cleanArgs.t) : hereState.track;
          if (mockSong.tracks.length > 0 && idx >= 0 && idx < mockSong.tracks.length) {
            mockSong.tracks.splice(idx, 1);
            hereState.track = clamp(hereState.track, 0, Math.max(0, mockSong.tracks.length - 1));
          }
        } else if (cmdId === 'track.add') {
          mockSong.tracks.push({ name: 'TRACK ' + (mockSong.tracks.length + 1), level: 80, pan: 0, mode: 0, muted: false, patterns: [{ name: 'A', len: 16, notes: [], lanes: [] }], inserts: [], sends: [0, 0, 0], patch: { filter: { cutoff: 64, res: 24, env: 48, drive: 18 } } });
        } else if (cmdId === 'track.rename' && cleanArgs.t != null) {
          const ti = Number(cleanArgs.t) || 0;
          if (mockSong.tracks[ti]) mockSong.tracks[ti].name = String(cleanArgs.value || '');
        } else if (cmdId === 'track.level' && cleanArgs.t != null) {
          const ti = Number(cleanArgs.t) || 0;
          if (mockSong.tracks[ti]) mockSong.tracks[ti].level = Number(cleanArgs.value) || 80;
        } else if (cmdId === 'pattern.len' && cleanArgs.value != null) {
          const tr = mockSong.tracks[hereState.track];
          if (tr && tr.patterns[hereState.pattern]) tr.patterns[hereState.pattern].len = Number(cleanArgs.value) || 16;
        } else if (cmdId === 'lane.add') {
          const tr = mockSong.tracks[hereState.track];
          if (tr && tr.patterns[hereState.pattern]) {
            if (!Array.isArray(tr.patterns[hereState.pattern].lanes)) tr.patterns[hereState.pattern].lanes = [];
            tr.patterns[hereState.pattern].lanes.push({ dst: String(cleanArgs.dst || ''), vals: [] });
          }
        } else if (cmdId === 'design.dsp') {
          const tool = {
            name: String(cleanArgs.name || headers.title || cleanId.toUpperCase()),
            knobs: Array.isArray(cleanArgs.knobs) ? cleanArgs.knobs.map(String) : ['A', 'B', 'C', 'D'],
            defaults: Array.isArray(cleanArgs.defaults) ? cleanArgs.defaults.map(Number) : [50, 50, 50, 50],
            nodes: Array.isArray(cleanArgs.nodes) ? cleanArgs.nodes : [],
            wires: Array.isArray(cleanArgs.wires) ? cleanArgs.wires : [],
            about: String(cleanArgs.about || headers.about || ''),
          };
          mockSong.micro.push(tool);
          return mockSong.micro.length - 1;
        }
        return 0;
      },
      lib: loadLib,
    };
    try {
      const res = await engine.run(src, dryHost, sess);
      if (!res.ok) parseError = 'Line ' + res.line + ': ' + res.error;
    } catch (err) {
      parseError = String(err && err.message ? err.message : err);
    }
  }

  const kind = classifyStudioKind(cleanId, vars, commands, src);
  const studioObj = vars.get('studio');
  const roomObj = vars.get('room');
  const dspCmd = commands.find(c => c.id === 'design.dsp');

  let data = {};
  if (kind === 'loop') data = studioObj || { title: headers.title || cleanId.toUpperCase(), parts: [], pads: [], sliders: [], start: [] };
  else if (kind === 'dsp') {
    const a = dspCmd ? dspCmd.args : {};
    data = {
      name: String(a.name || headers.title || cleanId.toUpperCase()),
      knobs: Array.isArray(a.knobs) ? a.knobs.map(String) : ['A', 'B', 'C', 'D'],
      defaults: Array.isArray(a.defaults) ? a.defaults.map(Number) : [50, 50, 50, 50],
      nodes: Array.isArray(a.nodes) ? a.nodes : [],
      wires: Array.isArray(a.wires) ? a.wires : [],
      about: String(a.about || headers.about || ''),
    };
  } else if (kind === 'study') {
    const tracks = extractStudyTracks(commands);
    // Regex-extract high-level helpers (`tool(t, "NAME", [...])`, `keyboard(...)`, `score(...)`, `sweep(...)`)
    // in case a study library executed inside a sub-scope.
    const toolCalls = [];
    const s = String(src || '');
    let m;
    const reTool = /\btool\s*\(\s*(\d+)\s*,\s*"([^"]+)"\s*,\s*(\[[^\]]*\])/g;
    while ((m = reTool.exec(s)) !== null) {
      let vals = [];
      try { vals = JSON.parse(m[3]); } catch (_) {}
      toolCalls.push({ track: Number(m[1]), name: m[2], values: vals });
    }
    const reKb = /\bkeyboard\s*\(\s*(\d+)\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"/g;
    const kbCalls = [];
    while ((m = reKb.exec(s)) !== null) {
      kbCalls.push({ track: Number(m[1]), mode: m[2], preset: m[3] });
    }
    const reScore = /\bscore\s*\(\s*"([^"]+)"\s*,\s*(\d+)\s*,\s*(\[\s*\[[\s\S]*?\]\s*\])/g;
    const scoreCalls = [];
    while ((m = reScore.exec(s)) !== null) {
      let notes = [];
      try { notes = JSON.parse(m[3]); } catch (_) {}
      scoreCalls.push({ name: m[1], len: Number(m[2]), notes });
    }
    data = {
      name: mockSong.name !== 'STUDIO' ? mockSong.name : (headers.title || cleanId.toUpperCase()),
      bpm: mockSong.bpm || 120,
      tracks,
      toolCalls,
      kbCalls,
      scoreCalls,
    };
  } else {
    data = roomObj || { title: headers.title || cleanId.toUpperCase(), lesson: [] };
  }

  const title = String(
    (data && (data.title || data.name)) || headers.title || cleanId.replace(/-/g, ' ').toUpperCase()
  );
  const about = String(
    (data && data.about) || headers.about || ('Interactive ' + kind.toUpperCase() + ' studio room.')
  );

  return { id: cleanId, title, about, kind, data, commands, src: String(src || ''), error: parseError };
}

// ============================================================================
// RUNTIME AUDIO / TIMER / DRAG LIFECYCLE
// ============================================================================
const runtime = {
  ctx: null,
  timers: [],
  raf: 0,
  activeCleanup: [],
  specCache: new Map(),
  libCache: new Map(),
  activeKey: '',
  activeSpec: null,
};

function getAudioCtx() {
  const AC = root.AudioContext || root.webkitAudioContext;
  if (!AC) return null;
  if (!runtime.ctx) runtime.ctx = new AC();
  if (runtime.ctx.state === 'suspended') runtime.ctx.resume().catch(() => {});
  return runtime.ctx;
}

function stopAll() {
  if (runtime.raf) { cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  for (const id of runtime.timers) { clearInterval(id); clearTimeout(id); }
  runtime.timers = [];
  for (const fn of runtime.activeCleanup) {
    try { fn(); } catch (_) {}
  }
  runtime.activeCleanup = [];
  if (root.S88DragLock && root.S88DragLock.releaseAll) root.S88DragLock.releaseAll();
}

function playSynthTone(midi, opts) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const o = opts || {};
  const now = ctx.currentTime;
  const dur = o.dur || 0.22;
  const osc = ctx.createOscillator();
  osc.type = o.type || 'sawtooth';
  osc.frequency.setValueAtTime(midiToHz(midi), now);
  if (o.slideFrom != null) {
    osc.frequency.setValueAtTime(midiToHz(o.slideFrom), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, midiToHz(midi)), now + 0.065);
  }
  const flt = ctx.createBiquadFilter();
  flt.type = o.fltType || 'lowpass';
  const cut = o.cutoff != null ? o.cutoff : 1800;
  const envAmt = o.envAmt != null ? o.envAmt : cut * 1.4;
  flt.Q.value = o.res != null ? o.res : 3;
  flt.frequency.setValueAtTime(clamp(cut + envAmt, 60, 14000), now);
  flt.frequency.exponentialRampToValueAtTime(clamp(cut, 60, 12000), now + Math.max(0.05, o.decay || 0.18));

  const g = ctx.createGain();
  const vol = clamp(o.gain != null ? o.gain : 0.18, 0.01, 0.5);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(vol, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(flt);
  flt.connect(g);
  if (o.pan != null && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(o.pan, -1, 1);
    g.connect(p);
    p.connect(ctx.destination);
  } else {
    g.connect(ctx.destination);
  }
  osc.start(now);
  osc.stop(now + dur + 0.03);
}

function playDrumHit(pad, gain = 0.28) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const p = Number(pad) || 0;
  if (p === 0) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(145, now);
    o.frequency.exponentialRampToValueAtTime(44, now + 0.14);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.25);
  } else if (p === 1 || p === 2) {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.16), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = p === 2 ? 1750 : 1200; f.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.value = gain * 0.8;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start(now);
  } else {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * (p === 4 ? 0.18 : 0.055)), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, p === 4 ? 1.8 : 2.6);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = p === 5 ? 900 : p === 7 ? 3200 : 6200;
    const g = ctx.createGain(); g.gain.value = gain * 0.48;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start(now);
  }
}

function bindDrag(el, onMove, onStart, onEnd) {
  let active = false;
  let token = 0;
  const finish = () => {
    if (!active) return;
    active = false;
    if (token && root.S88DragLock) root.S88DragLock.release(token);
    token = 0;
    if (onEnd) onEnd();
  };
  el.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    active = true;
    if (root.S88DragLock) token = root.S88DragLock.acquire();
    try { el.setPointerCapture(ev.pointerId); } catch (_) {}
    if (onStart) onStart(ev);
    if (onMove) onMove(ev);
  });
  el.addEventListener('pointermove', ev => { if (active && onMove) onMove(ev); });
  el.addEventListener('pointerup', finish);
  el.addEventListener('pointercancel', finish);
  el.addEventListener('lostpointercapture', finish);
}

function bindParamBar(bar, onVal) {
  bindDrag(bar, ev => {
    const r = bar.getBoundingClientRect();
    const norm = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
    onVal(norm);
  });
}

function makeParamRow(label, norm, valText, attr) {
  const pct = Math.round(clamp(norm, 0, 1) * 100);
  return `
    <div class="sr-param-row">
      <span class="sr-param-lbl">${esc(label)}</span>
      <div class="sr-param-bar" ${attr}><div class="sr-param-fill" style="width:${pct}%"></div></div>
      <span class="sr-param-val">${esc(valText)}</span>
    </div>`;
}

function renderChrome(spec, bodyHtml) {
  return `
    <div class="sr-wrap">
      <div class="sr-head">
        <button type="button" class="p-btn" data-sr-act="back">← ALL STUDIOS</button>
        <div class="sr-head-meta">
          <div class="sr-head-title-row">
            <span class="sr-kind-badge">${esc(spec.kind.toUpperCase())}</span>
            <span class="sr-head-title">${esc(spec.title)}</span>
          </div>
          <div class="sr-head-about">${esc(spec.about)}</div>
        </div>
        <button type="button" class="p-btn" data-sr-act="view_spl">VIEW SPL</button>
      </div>
      ${spec.error ? `<div class="sr-warn">Note: ${esc(spec.error)} — interactive fallback active.</div>` : ''}
      <div class="sr-body">${bodyHtml}</div>
    </div>`;
}

function wireChrome(container, spec, host, roomPath) {
  container.querySelectorAll('[data-sr-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-sr-act');
      if (act === 'back') {
        stopAll();
        if (host && host.setApp) host.setApp('gallery');
      } else if (act === 'view_spl') {
        stopAll();
        if (host && host.openInIde) host.openInIde(roomPath || ('spl/studios/' + spec.id + '.spl'), spec.title, 'studios');
      }
    });
  });
}

// ============================================================================
// 1. LOOP STUDIO (acid, pulse)
// ============================================================================
function renderLoopStudio(container, spec, host, roomPath) {
  const d = spec.data || {};
  const parts = Array.isArray(d.parts) && d.parts.length ? d.parts : [{ track: 0, label: 'DRUMS' }];
  const pads = Array.isArray(d.pads) && d.pads.length ? d.pads : [
    { pad: 0, label: 'Kick' }, { pad: 1, label: 'Snare' }, { pad: 2, label: 'Clap' }, { pad: 3, label: 'Hat' },
  ];
  const sliders = Array.isArray(d.sliders) && d.sliders.length ? d.sliders : [];
  const sends = Array.isArray(d.sends) ? d.sends : [];
  const stepsList = (d.guide && Array.isArray(d.guide.steps)) ? d.guide.steps : [];

  const st = {
    playing: false,
    step: -1,
    activePart: 0,
    activePad: 0,
    bpm: spec.id === 'acid' ? 128 : 122,
    swing: 52,
    params: { cut: 0.48, res: 0.65, fenv: 0.58, drive: 0.32, send0: 0.25, send2: 0.22 },
    drumSteps: {},
    bassNotes: {},
    bassFlags: {},
    coachIdx: 0,
    selStep: 0,
  };

  // Seed starter pattern from studio.start
  for (const sp of (d.start || [])) {
    const tr = Number(sp.track) || 0;
    if (tr === 0) {
      for (const n of (sp.notes || [])) {
        const sIdx = Number(n[0]) | 0;
        const pIdx = Number(n[1]) | 0;
        if (!st.drumSteps[pIdx]) st.drumSteps[pIdx] = new Array(16).fill(false);
        if (sIdx >= 0 && sIdx < 16) st.drumSteps[pIdx][sIdx] = true;
      }
    } else {
      st.bassNotes[tr] = new Array(16).fill(0);
      st.bassFlags[tr] = Array.from({ length: 16 }, () => ({ accent: false, slide: false, tie: false }));
      for (const n of (sp.notes || [])) {
        const sIdx = Number(n[0]) | 0;
        if (sIdx >= 0 && sIdx < 16) {
          st.bassNotes[tr][sIdx] = Number(n[1]) || 36;
          if (n[2] === 'accent') st.bassFlags[tr][sIdx].accent = true;
          if (n[2] === 'slide') st.bassFlags[tr][sIdx].slide = true;
        }
      }
    }
  }
  const hasAnyBass = parts.some(p => Number(p.track) > 0 && st.bassNotes[p.track]);
  if (!hasAnyBass) {
    for (const p of parts) {
      if (Number(p.track) > 0) {
        st.bassNotes[p.track] = new Array(16).fill(0);
        st.bassFlags[p.track] = Array.from({ length: 16 }, () => ({ accent: false, slide: false, tie: false }));
      }
    }
  }
  for (const p of parts) {
    if (Number(p.track) > 0 && !st.bassNotes[p.track]) {
      st.bassNotes[p.track] = new Array(16).fill(0);
      st.bassFlags[p.track] = Array.from({ length: 16 }, () => ({ accent: false, slide: false, tie: false }));
    }
  }

  let tickTimer = 0;
  function stopSeq() {
    st.playing = false;
    st.step = -1;
    if (tickTimer) { clearInterval(tickTimer); tickTimer = 0; }
  }
  runtime.activeCleanup.push(stopSeq);

  function startSeq() {
    stopSeq();
    st.playing = true;
    const ms = Math.round((60000 / st.bpm) / 4);
    let lastFreq = 36;
    const tick = () => {
      st.step = (st.step + 1) % 16;
      // Drums
      for (const pad of pads) {
        const arr = st.drumSteps[pad.pad];
        if (arr && arr[st.step]) playDrumHit(pad.pad, 0.25);
      }
      // Bass parts
      for (const p of parts) {
        const tr = Number(p.track);
        if (tr === 0) continue;
        const notes = st.bassNotes[tr];
        const flags = st.bassFlags[tr];
        if (notes && notes[st.step] > 0) {
          const midi = notes[st.step] + (tr === 2 ? 12 : 0);
          const fl = flags[st.step] || {};
          const baseCut = 180 + Math.pow(st.params.cut, 2) * 5200;
          playSynthTone(midi, {
            type: 'sawtooth',
            dur: fl.tie ? 0.36 : 0.17,
            cutoff: fl.accent ? baseCut * 1.45 : baseCut,
            envAmt: baseCut * st.params.fenv * (fl.accent ? 2.6 : 1.5),
            res: 1 + st.params.res * 16,
            decay: 0.14 + st.params.fenv * 0.2,
            gain: fl.accent ? 0.24 : 0.16,
            slideFrom: fl.slide ? lastFreq : null,
          });
          lastFreq = midi;
        }
      }
      // Highlight step
      container.querySelectorAll('[data-lp-cell]').forEach(el => {
        el.classList.toggle('is-play', Number(el.getAttribute('data-lp-cell')) === st.step);
      });
    };
    tick();
    tickTimer = setInterval(tick, ms);
    runtime.timers.push(tickTimer);
  }

  function applyMangle(kind, isDrum) {
    const p = parts[st.activePart];
    const tr = Number(p.track);
    if (isDrum) {
      const arr = st.drumSteps[st.activePad] ||= new Array(16).fill(false);
      if (kind === 'ROLL') { for (let i = 12; i < 16; i++) arr[i] = true; }
      else if (kind === 'THIN') { for (let i = 0; i < 16; i++) if (arr[i] && i % 4 !== 0) arr[i] = false; }
      else if (kind === 'HUMANIZE' || kind === 'VELOCITY') { arr[st.activePad % 16] = !arr[st.activePad % 16]; }
    } else {
      const notes = st.bassNotes[tr];
      const flags = st.bassFlags[tr];
      if (!notes) return;
      if (kind === 'SLIDE') { for (let i = 1; i < 16; i++) if (notes[i] && notes[i - 1]) flags[i].slide = !flags[i].slide; }
      else if (kind === 'OCTAVE') { for (let i = 0; i < 16; i++) if (notes[i]) notes[i] = notes[i] >= 48 ? notes[i] - 12 : notes[i] + 12; }
      else if (kind === 'THIN') { for (let i = 0; i < 16; i++) if (notes[i] && i % 4 === 3) notes[i] = 0; }
      else if (kind === 'ECHO') { for (let i = 0; i < 13; i++) if (notes[i] && !notes[i + 3]) notes[i + 3] = notes[i]; }
    }
    paint();
  }

  function commitToSong() {
    const p = parts[st.activePart];
    const tr = Number(p.track);
    const out = [];
    if (tr === 0) {
      for (const pad of pads) {
        const arr = st.drumSteps[pad.pad] || [];
        for (let i = 0; i < 16; i++) if (arr[i]) out.push({ s: i, n: pad.pad, l: 1, v: 108 });
      }
    } else {
      const notes = st.bassNotes[tr] || [];
      const flags = st.bassFlags[tr] || [];
      for (let i = 0; i < 16; i++) {
        if (notes[i]) out.push({ s: i, n: notes[i], l: flags[i].tie ? 2 : 1, v: flags[i].accent ? 124 : 96 });
      }
    }
    if (host && host.commitNotes) host.commitNotes(spec.title + ' ' + p.label, out, 16);
  }

  function paint() {
    const curPart = parts[st.activePart];
    const isDrum = Number(curPart.track) === 0;
    const tr = Number(curPart.track);
    const partTabs = parts.map((p, i) =>
      `<button type="button" class="p-btn ${i === st.activePart ? 'active t-amber' : ''}" data-lp-part="${i}">${esc(p.label)}</button>`
    ).join('');

    let gridHtml = '';
    if (isDrum) {
      const padStrip = pads.map(pd =>
        `<button type="button" class="p-btn ${pd.pad === st.activePad ? 'active t-red' : ''}" data-lp-pad="${pd.pad}">${esc(pd.label)}</button>`
      ).join('');
      const rows = pads.map(pd => {
        const arr = st.drumSteps[pd.pad] || [];
        const cells = Array.from({ length: 16 }, (_, i) => {
          const on = !!arr[i];
          const beat = i % 4 === 0 ? ' is-beat' : '';
          return `<button type="button" class="sr-step${on ? ' is-on' : ''}${beat}${st.step === i ? ' is-play' : ''}" data-lp-dstep="${pd.pad}:${i}" data-lp-cell="${i}">${i + 1}</button>`;
        }).join('');
        return `<div class="sr-seq-row"><span class="sr-seq-lbl">${esc(pd.label)}</span><div class="sr-seq-cells">${cells}</div></div>`;
      }).join('');
      const mangles = (d.drumMangles || []).map(m =>
        `<button type="button" class="p-btn" data-lp-mangle="${esc(m.type)}" data-lp-md="1">${esc(m.label)}</button>`
      ).join('');
      gridHtml = `
        <div class="raw-cluster">${padStrip}</div>
        <div class="sr-seq">${rows}</div>
        <div class="raw-cluster">${mangles}</div>`;
    } else {
      const notes = st.bassNotes[tr] || new Array(16).fill(0);
      const flags = st.bassFlags[tr] || Array.from({ length: 16 }, () => ({}));
      const cells = Array.from({ length: 16 }, (_, i) => {
        const n = notes[i];
        const fl = flags[i] || {};
        const lbl = n ? midiName(n) : '—';
        const tag = (fl.accent ? 'A' : '') + (fl.slide ? 'S' : '') + (fl.tie ? 'T' : '');
        return `<button type="button" class="sr-step sr-step-tall${n ? ' is-on' : ''}${i === st.selStep ? ' is-sel' : ''}${i % 4 === 0 ? ' is-beat' : ''}${st.step === i ? ' is-play' : ''}" data-lp-bstep="${i}" data-lp-cell="${i}">
          <span class="sr-step-num">${i + 1}</span>
          <span class="sr-step-note">${esc(lbl)}</span>
          ${tag ? `<span class="sr-step-tag">${tag}</span>` : ''}
        </button>`;
      }).join('');
      const keys = [36, 38, 39, 41, 43, 45, 46, 48, 50, 51, 53, 55];
      const curNote = notes[st.selStep] || 0;
      const curFl = flags[st.selStep] || {};
      const keyBtns = keys.map(m =>
        `<button type="button" class="p-btn ${curNote === m ? 'active t-amber' : (m % 12 === 0 ? 't-blue' : '')}" data-lp-key="${m}">${midiName(m)}</button>`
      ).join('');
      const mangles = (d.bassMangles || []).map(m =>
        `<button type="button" class="p-btn" data-lp-mangle="${esc(m.type)}" data-lp-md="0">${esc(m.label)}</button>`
      ).join('');
      gridHtml = `
        <div class="sr-seq-cells sr-seq-16">${cells}</div>
        <div class="raw-cluster">
          <button type="button" class="p-btn ${curFl.accent ? 'active t-red' : ''}" data-lp-flag="accent">ACCENT</button>
          <button type="button" class="p-btn ${curFl.slide ? 'active t-cyan' : ''}" data-lp-flag="slide">SLIDE</button>
          <button type="button" class="p-btn ${curFl.tie ? 'active t-violet' : ''}" data-lp-flag="tie">TIE</button>
          <button type="button" class="p-btn" data-lp-key="0">REST</button>
          ${mangles}
        </div>
        <div class="raw-cluster">${keyBtns}</div>`;
    }

    const sliderBars = sliders.map(sl => {
      const k = sl.key;
      const v = st.params[k] != null ? st.params[k] : 0.5;
      return makeParamRow(sl.label, v, Math.round(v * 100) + '%', `data-lp-param="${esc(k)}"`);
    }).join('');
    const sendBars = sends.map(sd => {
      const k = 'send' + sd.slot;
      const v = st.params[k] != null ? st.params[k] : 0.25;
      return makeParamRow(sd.label, v, Math.round(v * 100) + '%', `data-lp-param="${esc(k)}"`);
    }).join('');

    const curCoach = stepsList[st.coachIdx];
    const coachHtml = curCoach ? `
      <div class="sr-coach">
        <span class="sr-kind-badge">GUIDE ${st.coachIdx + 1}/${stepsList.length}</span>
        <span class="sr-coach-txt">${esc(curCoach.ask || curCoach.done || '')}</span>
        <button type="button" class="p-btn" data-lp-coach="-1">PREV</button>
        <button type="button" class="p-btn t-amber" data-lp-coach="1">NEXT</button>
      </div>` : '';

    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-lp-act="play">${st.playing ? 'STOP' : 'PLAY'}</button>
        <div class="raw-cluster">${partTabs}</div>
        <button type="button" class="p-btn t-blue" data-lp-act="commit">COMMIT TO TIMELINE</button>
      </div>
      <div class="raw-card">${gridHtml}</div>
      <div class="sr-two-col">
        <div class="raw-card">
          <div class="raw-card-title">${esc(d.group || 'FILTER & DRIVE')}</div>
          ${sliderBars || makeParamRow('BPM', (st.bpm - 70) / 110, st.bpm + ' BPM', 'data-lp-bpm="1"')}
        </div>
        <div class="raw-card">
          <div class="raw-card-title">TEMPO & SENDS</div>
          ${makeParamRow('TEMPO', (st.bpm - 70) / 110, st.bpm + ' BPM', 'data-lp-bpm="1"')}
          ${makeParamRow('SWING', (st.swing - 50) / 20, st.swing + '%', 'data-lp-swing="1"')}
          ${sendBars}
        </div>
      </div>
      ${coachHtml}`;

    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-lp-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-lp-act');
      if (a === 'play') { if (st.playing) stopSeq(); else startSeq(); paint(); }
      else if (a === 'commit') commitToSong();
    }));
    container.querySelectorAll('[data-lp-part]').forEach(b => b.addEventListener('click', () => {
      st.activePart = Number(b.getAttribute('data-lp-part'));
      paint();
    }));
    container.querySelectorAll('[data-lp-pad]').forEach(b => b.addEventListener('click', () => {
      st.activePad = Number(b.getAttribute('data-lp-pad'));
      playDrumHit(st.activePad, 0.28);
      paint();
    }));
    container.querySelectorAll('[data-lp-dstep]').forEach(b => b.addEventListener('click', () => {
      const [pd, si] = b.getAttribute('data-lp-dstep').split(':').map(Number);
      if (!st.drumSteps[pd]) st.drumSteps[pd] = new Array(16).fill(false);
      st.drumSteps[pd][si] = !st.drumSteps[pd][si];
      if (st.drumSteps[pd][si]) playDrumHit(pd, 0.24);
      paint();
    }));
    container.querySelectorAll('[data-lp-bstep]').forEach(b => b.addEventListener('click', () => {
      const si = Number(b.getAttribute('data-lp-bstep'));
      st.selStep = si;
      const curTr = Number(parts[st.activePart].track);
      if (!st.bassNotes[curTr][si]) st.bassNotes[curTr][si] = 36;
      playSynthTone(st.bassNotes[curTr][si] + (curTr === 2 ? 12 : 0), { dur: 0.16, cutoff: 400 + st.params.cut * 2400 });
      paint();
    }));
    container.querySelectorAll('[data-lp-key]').forEach(b => b.addEventListener('click', () => {
      const m = Number(b.getAttribute('data-lp-key'));
      const curTr = Number(parts[st.activePart].track);
      st.bassNotes[curTr][st.selStep] = m;
      if (m > 0) playSynthTone(m + (curTr === 2 ? 12 : 0), { dur: 0.18, cutoff: 400 + st.params.cut * 2400 });
      paint();
    }));
    container.querySelectorAll('[data-lp-flag]').forEach(b => b.addEventListener('click', () => {
      const fl = b.getAttribute('data-lp-flag');
      const curTr = Number(parts[st.activePart].track);
      if (!st.bassFlags[curTr][st.selStep]) st.bassFlags[curTr][st.selStep] = {};
      st.bassFlags[curTr][st.selStep][fl] = !st.bassFlags[curTr][st.selStep][fl];
      paint();
    }));
    container.querySelectorAll('[data-lp-mangle]').forEach(b => b.addEventListener('click', () => {
      applyMangle(b.getAttribute('data-lp-mangle'), b.getAttribute('data-lp-md') === '1');
    }));
    container.querySelectorAll('[data-lp-param]').forEach(bar => {
      const k = bar.getAttribute('data-lp-param');
      bindParamBar(bar, norm => {
        st.params[k] = norm;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = Math.round(norm * 100) + '%';
        if (host && host.setTrackParam && (k === 'cut' || k === 'res' || k === 'drive')) {
          host.setTrackParam(Number(parts[st.activePart].track), k === 'cut' ? 'cutoff' : k, norm);
        }
      });
    });
    container.querySelectorAll('[data-lp-bpm]').forEach(bar => bindParamBar(bar, norm => {
      st.bpm = Math.round(70 + norm * 110);
      bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
      bar.parentElement.querySelector('.sr-param-val').textContent = st.bpm + ' BPM';
      if (st.playing) startSeq();
    }));
    container.querySelectorAll('[data-lp-swing]').forEach(bar => bindParamBar(bar, norm => {
      st.swing = Math.round(50 + norm * 20);
      bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
      bar.parentElement.querySelector('.sr-param-val').textContent = st.swing + '%';
    }));
    container.querySelectorAll('[data-lp-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-lp-coach')), 0, Math.max(0, stepsList.length - 1));
      paint();
    }));
  }

  paint();
}

// ============================================================================
// 2. SDK STUDIO (dub-cartridge, perform-desk, synth-drop-lab, etc.)
// ============================================================================
function renderSdkStudio(container, spec, host, roomPath) {
  const room = spec.data || {};
  const lesson = Array.isArray(room.lesson) ? room.lesson : [];
  const songNow = (host && host.getSong) ? host.getSong() : makeMockSong();

  const st = {
    state: Object.assign({}, room.state || {}),
    params: { cutoff: 0.55, send: 0.45, drive: 0.25, res: 0.35, level: 0.8 },
    autoPts: (() => {
      const a0 = (room.automation && room.automation[0] && room.automation[0].points) || [];
      if (a0.length) return a0.map(p => ({ x: clamp((Number(p.bar != null ? p.bar : p.t) || 0) / 16, 0, 1), y: clamp(Number(p.val != null ? p.val : (p.value != null ? p.value : p.v)) || 0.5, 0, 1) }));
      return [{ x: 0, y: 0.35 }, { x: 0.5, y: 0.82 }, { x: 1, y: 0.45 }];
    })(),
    played: false,
    coachIdx: 0,
    playing: false,
  };

  let beatTimer = 0;
  function stopJam() {
    st.playing = false;
    if (beatTimer) { clearInterval(beatTimer); beatTimer = 0; }
  }
  runtime.activeCleanup.push(stopJam);

  function interp(str) {
    return String(str == null ? '' : str)
      .replace(/\{state\.([a-zA-Z0-9_]+)\}/g, (_, k) => String(st.state[k] != null ? st.state[k] : ''))
      .replace(/\{song\}/g, String((songNow && songNow.name) || 'SONG'))
      .replace(/\{bpm\}/g, String((songNow && songNow.bpm) || 120))
      .replace(/\{track\}/g, 'TRK ' + ((Number(room.track) || 0) + 1));
  }

  function toneClass(col) {
    if (col === 'amber') return 't-amber';
    if (col === 'play' || col === 'mG') return 't-green';
    if (col === 'rec') return 't-red';
    if (col === 'mB') return 't-blue';
    if (col === 'mP') return 't-violet';
    return '';
  }

  const actionsMap = new Map();
  let actSeq = 0;
  function regAct(act) {
    const id = 'a' + (++actSeq);
    actionsMap.set(id, act);
    return id;
  }

  function runSdkAction(act) {
    if (!act || typeof act !== 'object') return;
    const op = act.do || act.kind;
    if (op === 'all') {
      const list = Array.isArray(act.actions) ? act.actions : (Array.isArray(act.items) ? act.items : []);
      list.forEach(runSdkAction);
      return;
    }
    if (op === 'set' && act.key != null) {
      st.state[act.key] = act.value;
    } else if (op === 'toggle' && act.key != null) {
      st.state[act.key] = !st.state[act.key];
    } else if (op === 'cycle' && act.key != null && Array.isArray(act.values) && act.values.length) {
      const idx = act.values.indexOf(st.state[act.key]);
      st.state[act.key] = act.values[(idx + 1) % act.values.length];
    } else if ((op === 'chord' || op === 'chord_set') && Array.isArray(act.notes)) {
      st.played = true;
      act.notes.forEach(m => {
        if (host && host.playNote) host.playNote(Number(act.track) || 1, Number(m), 420);
        else playSynthTone(Number(m), { dur: 0.45, cutoff: 300 + st.params.cutoff * 3600 });
      });
    } else if (op === 'note') {
      const m = Number(act.midi != null ? act.midi : act.note);
      if (!Number.isNaN(m)) {
        st.played = true;
        if (host && host.playNote) host.playNote(Number(act.track) || 1, m, 260);
        else playSynthTone(m, { dur: 0.28, cutoff: 300 + st.params.cutoff * 3600 });
      }
    } else if (op === 'param' && act.target) {
      const pName = String(act.target.param || 'cutoff');
      const v = clamp(Number(act.value) || 0.5, 0, 1);
      st.params[pName] = v;
      if (host && host.setTrackParam) host.setTrackParam(Number(act.target.track) || 0, pName, v);
    } else if (op === 'write_auto') {
      const bx = clamp((Number(act.bar) || 4) / 16, 0, 1);
      const vy = clamp(Number(act.value) || 0.8, 0, 1);
      st.autoPts.push({ x: bx, y: vy });
      st.autoPts.sort((a, b) => a.x - b.x);
    } else if (op === 'write_chord' || op === 'chord_move' || op === 'transpose') {
      st.played = true;
      playSynthTone(op === 'transpose' ? 60 + (Number(act.semis) || 0) : 60, { dur: 0.3, cutoff: 1400 });
    }
  }

  function checkLessonStep(step) {
    if (!step || !step.check) return false;
    const ch = step.check;
    if (ch.played && st.played) return true;
    if (ch.auto_points && st.autoPts.length >= Number(ch.auto_points)) return true;
    if (ch.param && st.params[ch.param] != null && st.params[ch.param] >= Number(ch.min || 0)) return true;
    return false;
  }

  function renderNode(node) {
    if (!node || typeof node !== 'object') return '';
    const k = node.kind;
    if (k === 'split_h' || k === 'split_v') {
      const items = Array.isArray(node.items) ? node.items : [];
      const ws = Array.isArray(node.weights) ? node.weights : items.map(() => 1);
      const dir = k === 'split_h' ? 'row' : 'column';
      const inner = items.map((ch, i) => `<div class="sr-sdk-cell" style="flex:${Math.max(0.5, Number(ws[i]) || 1)}">${renderNode(ch)}</div>`).join('');
      return `<div class="sr-sdk-split is-${dir}">${inner}</div>`;
    }
    if (k === 'panel') {
      return `<div class="raw-card sr-sdk-panel"><div class="raw-card-title">${esc(interp(node.title || 'PANEL'))}</div>${renderNode(node.body)}</div>`;
    }
    if (k === 'tabs') {
      const items = Array.isArray(node.items) ? node.items : [];
      return items.map(it => `<div class="raw-card"><div class="raw-card-title">${esc(it.label || 'TAB')}</div>${renderNode(it.body)}</div>`).join('');
    }
    if (k === 'jam_bar') {
      return `<div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-sdk-jam="play">${st.playing ? 'STOP' : 'PLAY'}</button>
        <span class="sr-kind-badge">${esc(songNow.bpm || 120)} BPM</span>
        <span class="sr-mono">${esc(interp('{song} · {track}'))}</span>
        <button type="button" class="p-btn t-amber" data-sdk-jam="drop">DROP</button>
        <button type="button" class="p-btn t-blue" data-sdk-jam="swell">SWELL</button>
      </div>`;
    }
    if (k === 'canvas' || k === 'canvas_view') {
      const shapes = Array.isArray(node.shapes) ? node.shapes : (Array.isArray(node.items) ? node.items : []);
      const els = shapes.map(it => {
        const ik = it.shape || it.kind;
        if (ik === 'text' || ik === 'draw_text') {
          return `<div class="sr-cv-txt" style="left:${(it.x || 0) * 100}%;top:${(it.y || 0) * 100}%">${esc(interp(it.text || ''))}</div>`;
        }
        if (ik === 'ring' || ik === 'draw_ring') {
          return `<div class="sr-cv-ring" style="left:${(it.x || 0.5) * 100}%;top:${(it.y || 0.5) * 100}%;width:${(it.r || 0.15) * 180}px;height:${(it.r || 0.15) * 180}px"></div>`;
        }
        if (ik === 'rect' || ik === 'pad_rect' || ik === 'toggle' || ik === 'pad_toggle' || ik === 'circle' || ik === 'pad_circle' || ik === 'tri' || ik === 'pad_tri') {
          const aid = regAct(it.on_tap || it.action || it.act);
          const isToggle = ik === 'toggle' || ik === 'pad_toggle';
          const isToggled = isToggle && it.key && !!st.state[it.key];
          const w = (it.w || (it.r ? it.r * 2 : 0.2)) * 100;
          const h = (it.h || (it.r ? it.r * 2 : 0.16)) * 100;
          const left = (ik === 'circle' || ik === 'pad_circle') ? ((it.x || 0.5) - (it.r || 0.08)) * 100 : (it.x || 0) * 100;
          const top = (ik === 'circle' || ik === 'pad_circle') ? ((it.y || 0.5) - (it.r || 0.08)) * 100 : (it.y || 0) * 100;
          return `<button type="button" class="p-btn sr-cv-pad ${toneClass(it.color)}${isToggled ? ' active' : ''}" data-sdk-act="${aid}" data-sdk-toggle="${isToggle ? esc(it.key || '') : ''}" style="left:${left}%;top:${top}%;width:${w}%;height:${h}%">${esc(interp(it.label || 'PAD'))}</button>`;
        }
        if (ik === 'dot' || ik === 'drag_dot') {
          const xt = it.x_target || it.x || {};
          const yt = it.y_target || it.y || {};
          const xp = Math.round((st.params[xt.param || 'cutoff'] != null ? st.params[xt.param || 'cutoff'] : 0.5) * 100);
          const yp = Math.round((1 - (st.params[yt.param || 'send'] != null ? st.params[yt.param || 'send'] : 0.5)) * 100);
          return `<div class="sr-cv-xy" data-sdk-xy-x="${esc(xt.param || 'cutoff')}" data-sdk-xy-y="${esc(yt.param || 'send')}" title="Drag ${esc(it.label || 'ORB')}">
            <div class="sr-cv-orb" style="left:${xp}%;top:${yp}%">${esc(it.label || 'ORB')}</div>
          </div>`;
        }
        if (ik === 'scope' || ik === 'poly' || ik === 'orbit' || ik === 'pendulum' || ik === 'bounce') {
          return `<div class="sr-cv-txt" style="left:${(it.x || 0.1) * 100}%;top:${(it.y || 0.7) * 100}%">${esc(interp(it.label || ik.toUpperCase()))}</div>`;
        }
        return '';
      }).join('');
      return `<div class="sr-canvas-view">${els}</div>`;
    }
    if (k === 'xy_pad') {
      const xp = Math.round((st.params[(node.x && node.x.param) || 'cutoff'] || 0.5) * 100);
      const yp = Math.round((1 - (st.params[(node.y && node.y.param) || 'send'] || 0.5)) * 100);
      return `<div class="sr-xy-pad" data-sdk-xy-x="${esc((node.x && node.x.param) || 'cutoff')}" data-sdk-xy-y="${esc((node.y && node.y.param) || 'send')}">
        <div class="sr-xy-cross-x" style="left:${xp}%"></div>
        <div class="sr-xy-cross-y" style="top:${yp}%"></div>
        <div class="sr-xy-dot" style="left:${xp}%;top:${yp}%"></div>
        <span class="sr-xy-lbl">${esc((node.x && node.x.label) || 'X')} ${xp}% / ${esc((node.y && node.y.label) || 'Y')} ${100 - yp}%</span>
      </div>`;
    }
    if (k === 'auto_lane') {
      const pts = st.autoPts;
      const poly = pts.map(p => `${Math.round(p.x * 360)},${Math.round((1 - p.y) * 90 + 10)}`).join(' ');
      const dots = pts.map((p, i) => `<circle class="sr-auto-dot" data-sdk-ap="${i}" cx="${Math.round(p.x * 360)}" cy="${Math.round((1 - p.y) * 90 + 10)}" r="7"></circle>`).join('');
      return `<div class="sr-auto-wrap">
        <svg viewBox="0 0 360 110" class="sr-auto-svg" data-sdk-auto="1">
          <polyline points="${poly}" class="sr-auto-line"></polyline>
          ${dots}
        </svg>
        <div class="sr-auto-hint">Click to add point · Drag handles · ${pts.length} pts</div>
      </div>`;
    }
    if (k === 'song_form') {
      const secs = (songNow && songNow.sections && songNow.sections.length) ? songNow.sections : DEFAULT_FORM;
      return `<div class="raw-cluster">${secs.map(s => `<span class="sr-sec-chip">${esc(s.name || 'SEC')} · ${s.bars || 4}B</span>`).join('')}</div>`;
    }
    if (k === 'mixer') {
      const trs = Array.isArray(node.tracks) ? node.tracks : [0, 1, 2, 3];
      return `<div class="sr-mini-mixer">${trs.map(ti => {
        const tr = (songNow && songNow.tracks && songNow.tracks[ti]) || { name: 'TRK ' + (ti + 1), level: 80 };
        const lv = (tr.level != null ? tr.level : 80) / 100;
        return `<div class="sr-mix-col">
          <span class="sr-mix-lbl">${esc(tr.name || ('T' + (ti + 1)))}</span>
          <div class="sr-mix-track" data-sdk-mix="${ti}"><div class="sr-mix-fill" style="height:${Math.round(lv * 100)}%"></div></div>
          <span class="sr-mix-val">${Math.round(lv * 100)}</span>
        </div>`;
      }).join('')}</div>`;
    }
    if (k === 'keyboard') {
      const oct = Number(node.oct) || 4;
      const tr = Number(node.track) || 1;
      const notes = [0, 2, 4, 5, 7, 9, 11, 12];
      return `<div class="raw-cluster">${notes.map(semi => {
        const m = oct * 12 + semi;
        return `<button type="button" class="p-btn sr-key-btn" data-sdk-note="${tr}:${m}">${midiName(m)}</button>`;
      }).join('')}</div>`;
    }
    if (k === 'chip_macros' || k === 'knobs') {
      return `${makeParamRow('CUTOFF', st.params.cutoff, Math.round(st.params.cutoff * 100) + '%', 'data-sdk-param="cutoff"')}
        ${makeParamRow('RESONANCE', st.params.res, Math.round(st.params.res * 100) + '%', 'data-sdk-param="res"')}
        ${makeParamRow('SPACE', st.params.send, Math.round(st.params.send * 100) + '%', 'data-sdk-param="send"')}
        ${makeParamRow('DRIVE', st.params.drive, Math.round(st.params.drive * 100) + '%', 'data-sdk-param="drive"')}`;
    }
    if (k === 'note_editor') {
      return `<div class="sr-mono">TRACK ${Number(node.track) + 1} · Tap keys or use XY pad to audition notes.</div>`;
    }
    return `<div class="sr-mono">${esc(k || 'WIDGET')}</div>`;
  }

  function paint() {
    actionsMap.clear();
    actSeq = 0;
    const layoutHtml = renderNode(room.layout || { kind: 'panel', title: spec.title, body: { kind: 'chip_macros' } });
    const step = lesson[st.coachIdx];
    const done = checkLessonStep(step);
    const coachHtml = step ? `
      <div class="sr-coach${done ? ' is-done' : ''}">
        <span class="sr-kind-badge">${done ? 'DONE' : `STEP ${st.coachIdx + 1}/${lesson.length}`}</span>
        <span class="sr-coach-txt"><strong>${esc(step.goal || step.title || '')}</strong> — ${esc(step.ask || step.hint || '')}</span>
        <button type="button" class="p-btn" data-sdk-coach="-1">PREV</button>
        <button type="button" class="p-btn t-amber" data-sdk-coach="1">NEXT</button>
      </div>` : '';

    container.innerHTML = renderChrome(spec, layoutHtml + coachHtml);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-sdk-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const act = actionsMap.get(btn.getAttribute('data-sdk-act'));
        const tk = btn.getAttribute('data-sdk-toggle');
        if (tk) st.state[tk] = !st.state[tk];
        runSdkAction(act);
        paint();
      });
    });
    container.querySelectorAll('[data-sdk-jam]').forEach(btn => {
      btn.addEventListener('click', () => {
        const a = btn.getAttribute('data-sdk-jam');
        if (a === 'play') {
          if (st.playing) stopJam();
          else {
            st.playing = true;
            beatTimer = setInterval(() => {
              playDrumHit(0, 0.16);
              playSynthTone(48, { dur: 0.18, cutoff: 300 + st.params.cutoff * 3600 });
            }, Math.round(60000 / ((songNow && songNow.bpm) || 120)));
            runtime.timers.push(beatTimer);
          }
        } else if (a === 'drop') {
          st.params.cutoff = 0.94;
          st.autoPts = [{ x: 0, y: 0.25 }, { x: 0.5, y: 0.95 }, { x: 0.55, y: 0.4 }, { x: 1, y: 0.88 }];
          st.played = true;
        } else if (a === 'swell') {
          st.params.cutoff = 0.78;
          st.autoPts = [{ x: 0, y: 0.15 }, { x: 0.65, y: 0.85 }, { x: 1, y: 0.3 }];
        }
        paint();
      });
    });
    container.querySelectorAll('[data-sdk-note]').forEach(btn => btn.addEventListener('click', () => {
      const [tr, m] = btn.getAttribute('data-sdk-note').split(':').map(Number);
      st.played = true;
      if (host && host.playNote) host.playNote(tr, m, 260);
      else playSynthTone(m, { dur: 0.28, cutoff: 300 + st.params.cutoff * 3600 });
      paint();
    }));
    container.querySelectorAll('[data-sdk-param]').forEach(bar => {
      const pk = bar.getAttribute('data-sdk-param');
      bindParamBar(bar, norm => {
        st.params[pk] = norm;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = Math.round(norm * 100) + '%';
        if (host && host.setTrackParam) host.setTrackParam(Number(room.track) || 0, pk, norm);
      });
    });
    container.querySelectorAll('[data-sdk-xy-x]').forEach(pad => {
      const px = pad.getAttribute('data-sdk-xy-x');
      const py = pad.getAttribute('data-sdk-xy-y');
      bindDrag(pad, ev => {
        const r = pad.getBoundingClientRect();
        const nx = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
        const ny = clamp(1 - (ev.clientY - r.top) / Math.max(1, r.height), 0, 1);
        st.params[px] = nx;
        st.params[py] = ny;
        const orb = pad.querySelector('.sr-cv-orb, .sr-xy-dot');
        if (orb) { orb.style.left = (nx * 100) + '%'; orb.style.top = ((1 - ny) * 100) + '%'; }
        const cx = pad.querySelector('.sr-xy-cross-x'); if (cx) cx.style.left = (nx * 100) + '%';
        const cy = pad.querySelector('.sr-xy-cross-y'); if (cy) cy.style.top = ((1 - ny) * 100) + '%';
        if (host && host.setTrackParam) {
          host.setTrackParam(Number(room.track) || 0, px, nx);
          host.setTrackParam(Number(room.track) || 0, py, ny);
        }
      }, null, () => paint());
    });
    container.querySelectorAll('[data-sdk-auto]').forEach(svg => {
      let dragIdx = -1;
      bindDrag(svg, ev => {
        const r = svg.getBoundingClientRect();
        const x = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
        const y = clamp(1 - (ev.clientY - r.top - 10) / Math.max(1, r.height - 20), 0, 1);
        if (dragIdx >= 0 && st.autoPts[dragIdx]) {
          st.autoPts[dragIdx].x = x;
          st.autoPts[dragIdx].y = y;
        }
      }, ev => {
        const target = ev.target;
        if (target && target.getAttribute && target.getAttribute('data-sdk-ap') != null) {
          dragIdx = Number(target.getAttribute('data-sdk-ap'));
        } else {
          const r = svg.getBoundingClientRect();
          const x = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
          const y = clamp(1 - (ev.clientY - r.top - 10) / Math.max(1, r.height - 20), 0, 1);
          st.autoPts.push({ x, y });
          st.autoPts.sort((a, b) => a.x - b.x);
          dragIdx = st.autoPts.findIndex(p => p.x === x && p.y === y);
        }
      }, () => { st.autoPts.sort((a, b) => a.x - b.x); dragIdx = -1; paint(); });
    });
    container.querySelectorAll('[data-sdk-mix]').forEach(trEl => {
      const ti = Number(trEl.getAttribute('data-sdk-mix'));
      bindDrag(trEl, ev => {
        const r = trEl.getBoundingClientRect();
        const ny = clamp(1 - (ev.clientY - r.top) / Math.max(1, r.height), 0, 1);
        trEl.querySelector('.sr-mix-fill').style.height = Math.round(ny * 100) + '%';
        trEl.parentElement.querySelector('.sr-mix-val').textContent = Math.round(ny * 100);
        if (host && host.setTrackParam) host.setTrackParam(ti, 'level', ny);
      });
    });
    container.querySelectorAll('[data-sdk-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-sdk-coach')), 0, Math.max(0, lesson.length - 1));
      paint();
    }));
  }

  paint();
}

// ============================================================================
// 3. MODULAR RACK STUDIO (all 10 surface: "rack" studios)
// ============================================================================
function renderRackStudio(container, spec, host, roomPath) {
  const room = spec.data || {};
  const knobsDef = Array.isArray(room.knobs) && room.knobs.length ? room.knobs : [
    { module: 'OSC 1', knob: 'TUNE', label: 'Tuning', min: 0.5, max: 2 },
    { module: 'FILTER', knob: 'CUTOFF', label: 'Cutoff', min: 0.1, max: 1 },
    { module: 'FILTER', knob: 'RES', label: 'Resonance', min: 0, max: 0.95 },
    { module: 'AMP', knob: 'DECAY', label: 'Decay', min: 40, max: 1200 },
  ];
  const lesson = Array.isArray(room.lesson) ? room.lesson : [];

  // Collect all unique module names and jacks mentioned in start/lesson/knobs
  const modulesMap = new Map();
  const addMod = (name, jack, dir) => {
    if (!name) return;
    if (!modulesMap.has(name)) modulesMap.set(name, { name, ins: [], outs: [] });
    const m = modulesMap.get(name);
    if (jack) {
      const list = dir === 'out' ? m.outs : m.ins;
      if (!list.includes(jack)) list.push(jack);
    }
  };
  const splitJack = full => {
    const s = String(full || '').trim();
    // Prefer matching an already-known module name prefix (e.g. "292 GATES 1")
    const known = Array.from(modulesMap.keys()).sort((a, b) => b.length - a.length);
    for (const mName of known) {
      if (s.startsWith(mName + ' ')) {
        return { mod: mName, jack: s.slice(mName.length + 1) };
      }
    }
    const m = s.match(/^(.+?)\s+((?:IN|OUT|CV|FINAL|PITCH|FM|TIMBRE|PULSE|ROW|FLUCT|QUANT(?:ISED|IZED)?|PEAK|GATE|TRIG)(?:\s+\S+)?)$/i);
    if (m) return { mod: m[1].trim(), jack: m[2].trim() };
    const parts = s.split(/\s+/);
    if (parts.length <= 2) return { mod: parts[0] || 'MOD', jack: parts.slice(1).join(' ') || 'PORT' };
    return { mod: parts.slice(0, -1).join(' '), jack: parts[parts.length - 1] };
  };

  for (const k of knobsDef) addMod(k.module || 'VOICE');
  const allActs = [...(room.start || [])];
  for (const l of lesson) {
    if (Array.isArray(l.show)) allActs.push(...l.show);
    if (l.check && l.check.from && l.check.to) {
      allActs.push({ do: 'patch', from: l.check.from, to: l.check.to });
    }
  }
  const cables = [];
  for (const a of allActs) {
    if (a.do === 'patch' && a.from && a.to) {
      const f = splitJack(a.from), t = splitJack(a.to);
      addMod(f.mod, f.jack, 'out');
      addMod(t.mod, t.jack, 'in');
    } else if (a.do === 'unpatch' && a.to) {
      const t = splitJack(a.to);
      addMod(t.mod, t.jack, 'in');
    } else if (a.do === 'knob' && a.module) {
      addMod(a.module);
    }
  }
  const modules = Array.from(modulesMap.values());
  if (!modules.length) modules.push({ name: 'OSC', ins: ['PITCH'], outs: ['OUT'] }, { name: 'FILTER', ins: ['IN'], outs: ['OUT'] });

  const knobVals = {};
  for (const k of knobsDef) {
    const key = (k.module || '') + '|' + (k.knob || k.label || '');
    const lo = Number(k.min != null ? k.min : 0);
    const hi = Number(k.max != null ? k.max : 1);
    knobVals[key] = (lo + hi) / 2;
  }
  for (const a of (room.start || [])) {
    if (a.do === 'knob' && a.module) {
      knobVals[a.module + '|' + a.knob] = Number(a.value);
    }
  }

  const st = {
    selectedOut: '',
    cables,
    coachIdx: 0,
    playing: false,
    theme: DEFAULT_RACKS_STYLES[spec.id] || 'east',
  };

  let rackTimer = 0;
  function stopRack() {
    st.playing = false;
    if (rackTimer) { clearInterval(rackTimer); rackTimer = 0; }
  }
  runtime.activeCleanup.push(stopRack);

  function startRack() {
    stopRack();
    st.playing = true;
    const seq = [45, 45, 48, 52, 45, 50, 48, 43];
    let idx = 0;
    const playStep = () => {
      const kList = Object.values(knobVals);
      const cutNorm = clamp((kList[0] || 0.5) > 1 ? 0.5 : (kList[0] || 0.5), 0.1, 1);
      const resNorm = clamp(Number(kList[1]) || 0.4, 0, 0.95);
      const cableBoost = Math.min(1, st.cables.length / 4);
      playSynthTone(seq[idx % seq.length], {
        type: st.theme === 'west' ? 'triangle' : 'sawtooth',
        dur: 0.24,
        cutoff: 220 + cutNorm * 2800 + cableBoost * 900,
        res: 1 + resNorm * 12,
        gain: 0.18 + cableBoost * 0.08,
      });
      idx++;
    };
    playStep();
    rackTimer = setInterval(playStep, Math.round(60000 / (Number(room.tempo) || 120) / 2));
    runtime.timers.push(rackTimer);
  }

  function applyAct(a) {
    if (!a) return;
    if (a.do === 'patch' && a.from && a.to) {
      const exists = st.cables.some(c => c.to === a.to);
      if (exists) st.cables = st.cables.filter(c => c.to !== a.to);
      st.cables.push({ from: a.from, to: a.to });
    } else if (a.do === 'unpatch' && a.to) {
      st.cables = st.cables.filter(c => c.to !== a.to);
    } else if (a.do === 'knob' && a.module) {
      knobVals[a.module + '|' + a.knob] = Number(a.value);
    }
  }

  function checkRackStep(step) {
    if (!step || !step.check) return false;
    const ch = step.check;
    if (ch.from && ch.to) return st.cables.some(c => c.from === ch.from && c.to === ch.to);
    if (ch.module && ch.knob) {
      const v = knobVals[ch.module + '|' + ch.knob];
      if (ch.dir === 'above' || ch.above != null) return v >= Number(ch.value != null ? ch.value : ch.above);
      if (ch.dir === 'below' || ch.below != null) return v <= Number(ch.value != null ? ch.value : ch.below);
    }
    return false;
  }

  function paint() {
    const cableColors = ['#FF4B4B', '#FFB800', '#1D5BFF', '#00A859', '#A78BFA', '#38BDF8'];
    const modCards = modules.map(m => {
      const outs = m.outs.map(j => {
        const full = m.name + ' ' + j;
        const active = st.selectedOut === full;
        return `<button type="button" class="sr-jack is-out${active ? ' is-sel' : ''}" data-rk-out="${esc(full)}">OUT · ${esc(j)}</button>`;
      }).join('');
      const ins = m.ins.map(j => {
        const full = m.name + ' ' + j;
        const ci = st.cables.findIndex(c => c.to === full);
        const col = ci >= 0 ? cableColors[ci % cableColors.length] : '';
        return `<button type="button" class="sr-jack is-in${ci >= 0 ? ' is-patched' : ''}" style="${col ? 'border-color:' + col : ''}" data-rk-in="${esc(full)}">IN · ${esc(j)}</button>`;
      }).join('');
      return `<div class="sr-mod-card">
        <div class="sr-mod-title">${esc(m.name)}</div>
        ${outs || ins ? `<div class="sr-mod-jacks">${outs}${ins}</div>` : '<div class="sr-mono">PANEL</div>'}
      </div>`;
    }).join('');

    const cableList = st.cables.length
      ? st.cables.map((c, i) => `<button type="button" class="sr-cable-chip" style="border-left:6px solid ${cableColors[i % cableColors.length]}" data-rk-rm="${i}">${esc(c.from)} → ${esc(c.to)} ×</button>`).join('')
      : '<span class="sr-mono">No patch cables connected. Click OUT then IN (or click SHOW ME below).</span>';

    const knobRows = knobsDef.map((k, idx) => {
      const key = (k.module || '') + '|' + (k.knob || k.label || '');
      const lo = Number(k.min != null ? k.min : 0);
      const hi = Number(k.max != null ? k.max : 1);
      const v = knobVals[key] != null ? knobVals[key] : lo;
      const norm = clamp((v - lo) / Math.max(0.0001, hi - lo), 0, 1);
      const txt = Number(v).toFixed(hi >= 20 ? 0 : 2);
      return makeParamRow(k.label || k.knob, norm, txt, `data-rk-knob="${idx}"`);
    }).join('');

    const step = lesson[st.coachIdx];
    const done = checkRackStep(step);
    const coachHtml = step ? `
      <div class="sr-coach${done ? ' is-done' : ''}">
        <span class="sr-kind-badge">${done ? 'DONE' : `STEP ${st.coachIdx + 1}/${lesson.length}`}</span>
        <span class="sr-coach-txt"><strong>${esc(step.goal || step.title || '')}</strong> — ${esc(step.ask || '')}</span>
        <button type="button" class="p-btn t-cyan" data-rk-act="show">SHOW ME</button>
        <button type="button" class="p-btn" data-rk-coach="-1">PREV</button>
        <button type="button" class="p-btn t-amber" data-rk-coach="1">NEXT</button>
      </div>` : '';

    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-rk-act="play">${st.playing ? 'STOP PATCH' : 'PLAY PATCH'}</button>
        <button type="button" class="p-btn t-blue" data-rk-act="apply">APPLY TO TRACK</button>
        <span class="sr-mono">${st.selectedOut ? 'PATCHING FROM: ' + esc(st.selectedOut) + ' → click an IN jack' : st.cables.length + ' cable(s) patched'}</span>
      </div>
      <div class="sr-rack-grid">${modCards}</div>
      <div class="raw-card">
        <div class="raw-card-title">ACTIVE PATCH CABLES</div>
        <div class="raw-cluster">${cableList}</div>
      </div>
      <div class="raw-card">
        <div class="raw-card-title">FACEPLATE CONTROLS</div>
        ${knobRows}
      </div>
      ${coachHtml}`;

    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-rk-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-rk-act');
      if (a === 'play') { if (st.playing) stopRack(); else startRack(); paint(); }
      else if (a === 'show' && step && Array.isArray(step.show)) {
        step.show.forEach(applyAct);
        playSynthTone(52, { dur: 0.3, cutoff: 1400 });
        paint();
      } else if (a === 'apply') {
        const vals = knobsDef.map(k => {
          const v = knobVals[(k.module || '') + '|' + (k.knob || k.label || '')] || 0;
          return clamp((v - (k.min || 0)) / Math.max(0.001, (k.max || 1) - (k.min || 0)), 0, 1);
        });
        if (host && host.setTrackFilter) host.setTrackFilter(Math.round((vals[0] || 0.5) * 100), Math.round((vals[1] || 0.3) * 100), 30, spec.title);
      }
    }));
    container.querySelectorAll('[data-rk-out]').forEach(b => b.addEventListener('click', () => {
      const full = b.getAttribute('data-rk-out');
      st.selectedOut = st.selectedOut === full ? '' : full;
      paint();
    }));
    container.querySelectorAll('[data-rk-in]').forEach(b => b.addEventListener('click', () => {
      const to = b.getAttribute('data-rk-in');
      if (st.selectedOut) {
        st.cables = st.cables.filter(c => c.to !== to);
        st.cables.push({ from: st.selectedOut, to });
        st.selectedOut = '';
        playSynthTone(57, { dur: 0.22, cutoff: 1600 });
      } else {
        st.cables = st.cables.filter(c => c.to !== to);
      }
      paint();
    }));
    container.querySelectorAll('[data-rk-rm]').forEach(b => b.addEventListener('click', () => {
      st.cables.splice(Number(b.getAttribute('data-rk-rm')), 1);
      paint();
    }));
    container.querySelectorAll('[data-rk-knob]').forEach(bar => {
      const k = knobsDef[Number(bar.getAttribute('data-rk-knob'))];
      if (!k) return;
      const key = (k.module || '') + '|' + (k.knob || k.label || '');
      const lo = Number(k.min != null ? k.min : 0);
      const hi = Number(k.max != null ? k.max : 1);
      bindParamBar(bar, norm => {
        const val = lo + norm * (hi - lo);
        knobVals[key] = val;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = Number(val).toFixed(hi >= 20 ? 0 : 2);
      });
    });
    container.querySelectorAll('[data-rk-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-rk-coach')), 0, Math.max(0, lesson.length - 1));
      paint();
    }));
  }

  paint();
}

// ============================================================================
// 4. DSP TOOL STUDIO (all 10 tool-*.spl)
// ============================================================================
function renderDspToolStudio(container, spec, host, roomPath) {
  const d = spec.data || {};
  const knobs = Array.isArray(d.knobs) && d.knobs.length ? d.knobs : ['P1', 'P2', 'P3', 'P4'];
  const vals = knobs.map((_, i) => clamp((Number((d.defaults || [])[i]) || 50) / 100, 0, 1));
  const nodes = Array.isArray(d.nodes) ? d.nodes : [];
  const wires = Array.isArray(d.wires) ? d.wires : [];

  const st = { playing: false, timer: 0 };
  function stopAudition() {
    st.playing = false;
    if (st.timer) { clearInterval(st.timer); st.timer = 0; }
  }
  runtime.activeCleanup.push(stopAudition);

  function startAudition() {
    stopAudition();
    st.playing = true;
    const playPulse = () => {
      const freq = 140 + vals[0] * 180;
      const cut = 280 + vals[2] * 4200;
      playSynthTone(48 + Math.round(vals[0] * 12), {
        type: 'sawtooth',
        dur: 0.25 + vals[1] * 0.45,
        cutoff: cut,
        res: 1 + vals[3] * 10,
        gain: 0.16,
      });
      if (freq > 0 && vals[1] > 0.35) {
        setTimeout(() => {
          if (st.playing) playSynthTone(55, { type: 'triangle', dur: 0.2, cutoff: cut * 0.7, gain: 0.08 * vals[3] });
        }, 180);
      }
    };
    playPulse();
    st.timer = setInterval(playPulse, 700);
    runtime.timers.push(st.timer);
  }

  function renderDiagram() {
    const pos = new Map();
    let maxX = 760, maxY = 260;
    for (const n of nodes) {
      const x = Number(n[2]) || 20, y = Number(n[3]) || 20;
      pos.set(String(n[0]), { x, y, type: String(n[1] || 'NODE') });
      if (x + 100 > maxX) maxX = x + 120;
      if (y + 60 > maxY) maxY = y + 80;
    }
    const wireEls = wires.map(w => {
      const a = pos.get(String(w[0])), b = pos.get(String(w[2]));
      if (!a || !b) return '';
      const x1 = a.x + 84, y1 = a.y + 20, x2 = b.x, y2 = b.y + 20;
      const mx = (x1 + x2) / 2;
      return `<path class="sr-dsp-wire${st.playing ? ' is-live' : ''}" d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}"></path>`;
    }).join('');
    const nodeEls = nodes.map(n => {
      const id = String(n[0]), ty = String(n[1] || 'NODE');
      const x = Number(n[2]) || 20, y = Number(n[3]) || 20;
      const fill = ty === 'IN' || ty === 'OUT' ? '#FFB800' : (ty === 'KNOB' ? '#38BDF8' : '#F4F1EA');
      return `<g transform="translate(${x},${y})">
        <rect width="84" height="40" fill="${fill}" stroke="#111" stroke-width="2"></rect>
        <text x="42" y="18" text-anchor="middle" class="sr-dsp-ty">${esc(ty)}</text>
        <text x="42" y="32" text-anchor="middle" class="sr-dsp-id">${esc(id)}</text>
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 ${maxX} ${maxY}" class="sr-dsp-svg">${wireEls}${nodeEls}</svg>`;
  }

  function paint() {
    const knobBars = knobs.map((k, i) => makeParamRow(k, vals[i], Math.round(vals[i] * 100) + '%', `data-dsp-k="${i}"`)).join('');
    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-dsp-act="play">${st.playing ? 'STOP AUDITION' : 'AUDITION LIVE'}</button>
        <button type="button" class="p-btn t-amber" data-dsp-act="install">INSTALL ON TRACK</button>
        <span class="sr-mono">${nodes.length} nodes · ${wires.length} wires</span>
      </div>
      <div class="raw-card">
        <div class="raw-card-title">DSP SIGNAL GRAPH · ${esc(d.name || spec.title)}</div>
        ${renderDiagram()}
      </div>
      <div class="raw-card">
        <div class="raw-card-title">TOOL CONTROLS</div>
        <div class="sr-two-col">${knobBars}</div>
      </div>`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-dsp-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-dsp-act');
      if (a === 'play') { if (st.playing) stopAudition(); else startAudition(); paint(); }
      else if (a === 'install') {
        if (host && host.installDspTool) host.installDspTool(spec.id, spec.id + '.spl', d.name || spec.title);
      }
    }));
    container.querySelectorAll('[data-dsp-k]').forEach(bar => {
      const i = Number(bar.getAttribute('data-dsp-k'));
      bindParamBar(bar, norm => {
        vals[i] = norm;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = Math.round(norm * 100) + '%';
      });
    });
  }

  paint();
}

// ============================================================================
// 5. DJ DUAL-DECK STUDIO (dj.spl)
// ============================================================================
function renderDjStudio(container, spec, host, roomPath) {
  const room = spec.data || {};
  const records = Array.isArray(room.records) ? room.records : ['HOUSE', 'ACID HOUSE'];
  const lesson = Array.isArray(room.lesson) ? room.lesson : [];
  const st = {
    a: { play: true, bpm: 124, pitch: 0, low: 0, phase: 0 },
    b: { play: false, bpm: 126, pitch: 0, low: -24, phase: 0 },
    xf: 0,
    coachIdx: 0,
  };
  let rafId = 0;
  let lastT = 0;
  function tick(ts) {
    if (!lastT) lastT = ts;
    const dt = (ts - lastT) / 1000;
    lastT = ts;
    if (st.a.play) st.a.phase += dt * (st.a.bpm * (1 + st.a.pitch / 100)) / 60;
    if (st.b.play) st.b.phase += dt * (st.b.bpm * (1 + st.b.pitch / 100)) / 60;
    const ga = container.querySelector('[data-dj-pl="a"]');
    const gb = container.querySelector('[data-dj-pl="b"]');
    if (ga) ga.style.transform = `rotate(${(st.a.phase * 90) % 360}deg)`;
    if (gb) gb.style.transform = `rotate(${(st.b.phase * 90) % 360}deg)`;
    rafId = requestAnimationFrame(tick);
    runtime.raf = rafId;
  }
  const audTimer = setInterval(() => {
    const ba = st.a.play && Math.floor(st.a.phase * 2) % 2 === 0;
    const bb = st.b.play && Math.floor(st.b.phase * 2) % 2 === 0;
    const gainA = (1 - st.xf / 100) * 0.16 * (1 + st.a.low / 48);
    const gainB = (st.xf / 100) * 0.16 * (1 + st.b.low / 48);
    if (ba && gainA > 0.01) playDrumHit(0, gainA);
    if (bb && gainB > 0.01) playDrumHit(2, gainB * 0.8);
  }, 240);
  runtime.timers.push(audTimer);
  runtime.activeCleanup.push(() => { if (rafId) cancelAnimationFrame(rafId); clearInterval(audTimer); });

  function paint() {
    const effA = (st.a.bpm * (1 + st.a.pitch / 100)).toFixed(1);
    const effB = (st.b.bpm * (1 + st.b.pitch / 100)).toFixed(1);
    const step = lesson[st.coachIdx];
    const deckCard = (dk, label, rec, d, eff) => `
      <div class="raw-card">
        <div class="raw-card-title">DECK ${label} · ${esc(rec)} · ${eff} BPM</div>
        <div class="sr-dj-platter-wrap">
          <div class="sr-dj-platter" data-dj-pl="${dk}"><div class="sr-dj-needle"></div></div>
          <div class="raw-col">
            <div class="raw-cluster">
              <button type="button" class="p-btn ${d.play ? 'active t-red' : 't-green'}" data-dj-play="${dk}">${d.play ? 'PAUSE ' + label : 'PLAY ' + label}</button>
              <button type="button" class="p-btn" data-dj-nudge="${dk}:-0.15">BACK</button>
              <button type="button" class="p-btn" data-dj-nudge="${dk}:0.15">AHEAD</button>
            </div>
            ${makeParamRow('PITCH', (d.pitch + 6) / 12, (d.pitch >= 0 ? '+' : '') + d.pitch.toFixed(1) + '%', `data-dj-pitch="${dk}"`)}
            ${makeParamRow('LOW EQ', (d.low + 26) / 32, Math.round(d.low) + ' dB', `data-dj-low="${dk}"`)}
          </div>
        </div>
      </div>`;
    const coachHtml = step ? `
      <div class="sr-coach">
        <span class="sr-kind-badge">STEP ${st.coachIdx + 1}/${lesson.length}</span>
        <span class="sr-coach-txt"><strong>${esc(step.goal || '')}</strong> — ${esc(step.ask || '')}</span>
        <button type="button" class="p-btn" data-dj-coach="-1">PREV</button>
        <button type="button" class="p-btn t-amber" data-dj-coach="1">NEXT</button>
      </div>` : '';
    const body = `
      <div class="sr-two-col">
        ${deckCard('a', 'A', records[0] || 'HOUSE', st.a, effA)}
        ${deckCard('b', 'B', records[1] || 'ACID HOUSE', st.b, effB)}
      </div>
      <div class="raw-card">
        <div class="raw-card-title">CROSSFADER (A → B)</div>
        ${makeParamRow('XFADE', st.xf / 100, Math.round(100 - st.xf) + '% A / ' + Math.round(st.xf) + '% B', 'data-dj-xf="1"')}
      </div>
      ${coachHtml}`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-dj-play]').forEach(b => b.addEventListener('click', () => {
      const dk = b.getAttribute('data-dj-play');
      st[dk].play = !st[dk].play;
      paint();
    }));
    container.querySelectorAll('[data-dj-nudge]').forEach(b => b.addEventListener('click', () => {
      const [dk, dv] = b.getAttribute('data-dj-nudge').split(':');
      st[dk].phase += Number(dv);
    }));
    container.querySelectorAll('[data-dj-pitch]').forEach(bar => {
      const dk = bar.getAttribute('data-dj-pitch');
      bindParamBar(bar, norm => {
        st[dk].pitch = norm * 12 - 6;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = (st[dk].pitch >= 0 ? '+' : '') + st[dk].pitch.toFixed(1) + '%';
      });
    });
    container.querySelectorAll('[data-dj-low]').forEach(bar => {
      const dk = bar.getAttribute('data-dj-low');
      bindParamBar(bar, norm => {
        st[dk].low = norm * 32 - 26;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = Math.round(st[dk].low) + ' dB';
      });
    });
    container.querySelectorAll('[data-dj-xf]').forEach(bar => bindParamBar(bar, norm => {
      st.xf = norm * 100;
      bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
      bar.parentElement.querySelector('.sr-param-val').textContent = Math.round(100 - st.xf) + '% A / ' + Math.round(st.xf) + '% B';
    }));
    container.querySelectorAll('[data-dj-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-dj-coach')), 0, Math.max(0, lesson.length - 1));
      paint();
    }));
  }

  paint();
  rafId = requestAnimationFrame(tick);
  runtime.raf = rafId;
}

// ============================================================================
// 6. DRUM & BASS STUDIO (drum-and-bass.spl)
// ============================================================================
function renderDnbStudio(container, spec, host, roomPath) {
  const room = spec.data || {};
  const slices = Array.isArray(room.slices) && room.slices.length ? room.slices : [
    { name: 'A', label: 'Kick', kind: 'kick' }, { name: 'B', label: 'Kick 2', kind: 'kick' },
    { name: 'C', label: 'Snare', kind: 'snare' }, { name: 'D', label: 'Hat', kind: 'hat' },
    { name: 'E', label: 'Ghost', kind: 'ghost' }, { name: 'F', label: 'Open', kind: 'hat' },
    { name: 'G', label: 'Snare 2', kind: 'snare' }, { name: 'H', label: 'Ghost 2', kind: 'ghost' },
  ];
  const lesson = Array.isArray(room.lesson) ? room.lesson : [];
  const st = {
    playing: false,
    step: -1,
    activeSlice: 0,
    mode: 'rolling',
    rolling: ['A', '', 'B', '', 'C', '', 'D', 'E', 'F', '', 'B', '', 'G', '', 'H', ''],
    halftime: ['A', '', '', '', '', '', '', '', 'C', '', '', '', '', '', 'D', ''],
    switchPlan: ['R', 'R', 'R', 'R', 'H', 'H', 'H', 'R'],
    pitch: 0,
    reeseDetune: 0.45,
    reeseCut: 0.5,
    coachIdx: 0,
  };
  let timer = 0;
  function stopBreak() {
    st.playing = false;
    st.step = -1;
    if (timer) { clearInterval(timer); timer = 0; }
  }
  runtime.activeCleanup.push(stopBreak);
  function triggerSlice(code) {
    const sl = slices.find(x => x.name === code);
    if (!sl) return;
    if (sl.kind === 'kick') playDrumHit(0, 0.28);
    else if (sl.kind === 'snare') playDrumHit(1, 0.24);
    else if (sl.kind === 'ghost') playDrumHit(1, 0.1);
    else playDrumHit(3, 0.16);
  }
  function startBreak() {
    stopBreak();
    st.playing = true;
    const ms = Math.round(60000 / (Number(room.tempo) || 172) / 4);
    timer = setInterval(() => {
      st.step = (st.step + 1) % 16;
      const pat = st.mode === 'half' ? st.halftime : st.rolling;
      if (pat[st.step]) triggerSlice(pat[st.step]);
      if (st.step === 0) playSynthTone(29 + Math.round(st.pitch), { dur: 0.85, cutoff: 140 + st.reeseCut * 1200, gain: 0.16 });
      container.querySelectorAll('[data-dnb-cell]').forEach(el => el.classList.toggle('is-play', Number(el.getAttribute('data-dnb-cell')) === st.step));
    }, ms);
    runtime.timers.push(timer);
  }

  function paint() {
    const sliceBtns = slices.map((sl, i) =>
      `<button type="button" class="p-btn ${i === st.activeSlice ? 'active t-amber' : ''}" data-dnb-sl="${i}">${esc(sl.name)} · ${esc(sl.label)}</button>`
    ).join('');
    const pat = st.mode === 'half' ? st.halftime : st.rolling;
    const cells = Array.from({ length: 16 }, (_, i) =>
      `<button type="button" class="sr-step sr-step-tall${pat[i] ? ' is-on' : ''}${i % 4 === 0 ? ' is-beat' : ''}${st.step === i ? ' is-play' : ''}" data-dnb-step="${i}" data-dnb-cell="${i}">
        <span class="sr-step-num">${i + 1}</span>
        <span class="sr-step-note">${esc(pat[i] || '·')}</span>
      </button>`
    ).join('');
    const swBtns = st.switchPlan.map((v, i) =>
      `<button type="button" class="p-btn ${v === 'R' ? 'active t-amber' : 't-blue'}" data-dnb-sw="${i}">${v}</button>`
    ).join('');
    const step = lesson[st.coachIdx];
    const coachHtml = step ? `
      <div class="sr-coach">
        <span class="sr-kind-badge">STEP ${st.coachIdx + 1}/${lesson.length}</span>
        <span class="sr-coach-txt"><strong>${esc(step.goal || '')}</strong> — ${esc(step.ask || '')}</span>
        <button type="button" class="p-btn" data-dnb-coach="-1">PREV</button>
        <button type="button" class="p-btn t-amber" data-dnb-coach="1">NEXT</button>
      </div>` : '';
    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-dnb-act="play">${st.playing ? 'STOP 172' : 'PLAY 172 BPM'}</button>
        <button type="button" class="p-btn ${st.mode === 'rolling' ? 'active t-amber' : ''}" data-dnb-mode="rolling">ROLLING</button>
        <button type="button" class="p-btn ${st.mode === 'half' ? 'active t-blue' : ''}" data-dnb-mode="half">HALF-TIME</button>
        <button type="button" class="p-btn t-green" data-dnb-act="commit">COMMIT TO TIMELINE</button>
      </div>
      <div class="raw-card"><div class="raw-card-title">BREAK SLICES (CLICK TO AUDITION & SELECT)</div><div class="raw-cluster">${sliceBtns}</div></div>
      <div class="raw-card"><div class="raw-card-title">${st.mode === 'half' ? 'HALF-TIME GRID' : 'ROLLING BREAK GRID'}</div><div class="sr-seq-cells sr-seq-16">${cells}</div></div>
      <div class="sr-two-col">
        <div class="raw-card"><div class="raw-card-title">REESE & BREAK</div>
          ${makeParamRow('PITCH', (st.pitch + 6) / 12, (st.pitch >= 0 ? '+' : '') + st.pitch + ' st', 'data-dnb-p="pitch"')}
          ${makeParamRow('DETUNE', st.reeseDetune, Math.round(st.reeseDetune * 100) + '%', 'data-dnb-p="reeseDetune"')}
          ${makeParamRow('CUTOFF', st.reeseCut, Math.round(st.reeseCut * 100) + '%', 'data-dnb-p="reeseCut"')}
        </div>
        <div class="raw-card"><div class="raw-card-title">THE SWITCH (R=ROLLING · H=HALF-TIME)</div><div class="raw-cluster">${swBtns}</div></div>
      </div>
      ${coachHtml}`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-dnb-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-dnb-act');
      if (a === 'play') { if (st.playing) stopBreak(); else startBreak(); paint(); }
      else if (a === 'commit' && host && host.commitNotes) {
        const notes = [];
        pat.forEach((code, i) => { if (code) notes.push({ s: i, n: Math.max(0, slices.findIndex(x => x.name === code)), l: 1, v: 112 }); });
        host.commitNotes('DNB ' + st.mode.toUpperCase(), notes, 16);
      }
    }));
    container.querySelectorAll('[data-dnb-sl]').forEach(b => b.addEventListener('click', () => {
      st.activeSlice = Number(b.getAttribute('data-dnb-sl'));
      triggerSlice(slices[st.activeSlice].name);
      paint();
    }));
    container.querySelectorAll('[data-dnb-step]').forEach(b => b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-dnb-step'));
      const code = slices[st.activeSlice].name;
      pat[i] = pat[i] === code ? '' : code;
      if (pat[i]) triggerSlice(pat[i]);
      paint();
    }));
    container.querySelectorAll('[data-dnb-mode]').forEach(b => b.addEventListener('click', () => {
      st.mode = b.getAttribute('data-dnb-mode');
      paint();
    }));
    container.querySelectorAll('[data-dnb-sw]').forEach(b => b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-dnb-sw'));
      st.switchPlan[i] = st.switchPlan[i] === 'R' ? 'H' : 'R';
      paint();
    }));
    container.querySelectorAll('[data-dnb-p]').forEach(bar => {
      const k = bar.getAttribute('data-dnb-p');
      bindParamBar(bar, norm => {
        if (k === 'pitch') st.pitch = Math.round(norm * 12 - 6);
        else st[k] = norm;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = k === 'pitch' ? ((st.pitch >= 0 ? '+' : '') + st.pitch + ' st') : Math.round(norm * 100) + '%';
      });
    });
    container.querySelectorAll('[data-dnb-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-dnb-coach')), 0, Math.max(0, lesson.length - 1));
      paint();
    }));
  }
  paint();
}

// ============================================================================
// 7. TAPE STUDIO (tape.spl)
// ============================================================================
function renderTapeStudio(container, spec, host, roomPath) {
  const room = spec.data || {};
  const lesson = Array.isArray(room.lesson) ? room.lesson : [];
  const st = {
    playing: true, speed: 1, reverse: false, gap: 0.3, feedback: 0.25, wear: 0.15,
    tool: 'cut', cuts: [0.33, 0.66], loopA: 0.15, loopB: 0.85, pos: 0, second: false, coachIdx: 0,
  };
  let rafId = 0, lastT = 0;
  function tick(ts) {
    if (!lastT) lastT = ts;
    const dt = (ts - lastT) / 1000;
    lastT = ts;
    if (st.playing) {
      const dir = st.reverse ? -1 : 1;
      const span = Math.max(0.08, st.loopB - st.loopA);
      st.pos = st.loopA + (((st.pos - st.loopA) + dir * dt * 0.22 * st.speed) % span + span) % span;
      const ph = container.querySelector('[data-tp-ph="1"]');
      if (ph) ph.style.left = (st.pos * 100) + '%';
      const rl = container.querySelector('[data-tp-reel="l"]');
      const rr = container.querySelector('[data-tp-reel="r"]');
      if (rl) rl.style.transform = `rotate(${st.pos * 720}deg)`;
      if (rr) rr.style.transform = `rotate(${st.pos * 720}deg)`;
    }
    rafId = requestAnimationFrame(tick);
    runtime.raf = rafId;
  }
  runtime.activeCleanup.push(() => { if (rafId) cancelAnimationFrame(rafId); });

  function paint() {
    const step = lesson[st.coachIdx];
    const cutsHtml = st.cuts.map((c, i) => `<div class="sr-tape-cut" style="left:${c * 100}%" data-tp-rm="${i}" title="Remove cut"></div>`).join('');
    const coachHtml = step ? `
      <div class="sr-coach">
        <span class="sr-kind-badge">STEP ${st.coachIdx + 1}/${lesson.length}</span>
        <span class="sr-coach-txt"><strong>${esc(step.goal || '')}</strong> — ${esc(step.ask || '')}</span>
        <button type="button" class="p-btn" data-tp-coach="-1">PREV</button>
        <button type="button" class="p-btn t-amber" data-tp-coach="1">NEXT</button>
      </div>` : '';
    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-tp-act="play">${st.playing ? 'STOP' : 'RUN TAPE'}</button>
        <button type="button" class="p-btn ${st.reverse ? 'active t-amber' : ''}" data-tp-act="rev">REVERSE</button>
        <button type="button" class="p-btn ${st.tool === 'cut' ? 'active t-cyan' : ''}" data-tp-tool="cut">CUT TOOL</button>
        <button type="button" class="p-btn ${st.tool === 'loop' ? 'active t-cyan' : ''}" data-tp-tool="loop">LOOP TOOL</button>
        <button type="button" class="p-btn ${st.second ? 'active t-violet' : ''}" data-tp-act="second">2ND LOOP</button>
        <button type="button" class="p-btn t-blue" data-tp-act="dub">AUDITION</button>
      </div>
      <div class="raw-card">
        <div class="sr-tape-deck">
          <div class="sr-reel" data-tp-reel="l"><span></span></div>
          <div class="sr-tape-strip" data-tp-strip="1">
            <div class="sr-tape-loop" style="left:${st.loopA * 100}%;width:${(st.loopB - st.loopA) * 100}%"></div>
            ${cutsHtml}
            <div class="sr-tape-head" style="left:${clamp(st.pos + st.gap * 0.25, 0, 1) * 100}%">REC</div>
            <div class="sr-tape-ph" data-tp-ph="1" style="left:${st.pos * 100}%"></div>
          </div>
          <div class="sr-reel" data-tp-reel="r"><span></span></div>
        </div>
        ${st.second ? '<div class="sr-mono">2nd drifting loop active (phase offset +37%)</div>' : ''}
      </div>
      <div class="sr-two-col">
        <div class="raw-card">
          ${makeParamRow('SPEED', st.speed / 2, st.speed.toFixed(2) + 'x', 'data-tp-k="speed"')}
          ${makeParamRow('REC GAP', st.gap, Math.round(st.gap * 800) + ' ms', 'data-tp-k="gap"')}
        </div>
        <div class="raw-card">
          ${makeParamRow('FEEDBACK', st.feedback, Math.round(st.feedback * 100) + '%', 'data-tp-k="feedback"')}
          ${makeParamRow('WEAR', st.wear, Math.round(st.wear * 100) + '%', 'data-tp-k="wear"')}
        </div>
      </div>
      ${coachHtml}`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-tp-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-tp-act');
      if (a === 'play') st.playing = !st.playing;
      else if (a === 'rev') st.reverse = !st.reverse;
      else if (a === 'second') st.second = !st.second;
      else if (a === 'dub') {
        playSynthTone(st.reverse ? 60 : 52, { dur: 0.3 / Math.max(0.4, st.speed), cutoff: 600 + (1 - st.wear) * 2600 });
        if (st.feedback > 0.2) setTimeout(() => playSynthTone(52, { dur: 0.24, cutoff: 800, gain: 0.12 * st.feedback }), 120 + st.gap * 400);
      }
      paint();
    }));
    container.querySelectorAll('[data-tp-tool]').forEach(b => b.addEventListener('click', () => {
      st.tool = b.getAttribute('data-tp-tool');
      paint();
    }));
    const strip = container.querySelector('[data-tp-strip]');
    if (strip) {
      strip.addEventListener('click', ev => {
        const r = strip.getBoundingClientRect();
        const x = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0.02, 0.98);
        if (st.tool === 'cut') st.cuts.push(x);
        else { st.loopA = clamp(x - 0.18, 0, 0.78); st.loopB = clamp(st.loopA + 0.36, 0.2, 1); }
        paint();
      });
    }
    container.querySelectorAll('[data-tp-k]').forEach(bar => {
      const k = bar.getAttribute('data-tp-k');
      bindParamBar(bar, norm => {
        if (k === 'speed') st.speed = clamp(norm * 2, 0.25, 2);
        else st[k] = norm;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = k === 'speed' ? st.speed.toFixed(2) + 'x' : (k === 'gap' ? Math.round(st.gap * 800) + ' ms' : Math.round(norm * 100) + '%');
      });
    });
    container.querySelectorAll('[data-tp-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-tp-coach')), 0, Math.max(0, lesson.length - 1));
      paint();
    }));
  }
  paint();
  rafId = requestAnimationFrame(tick);
  runtime.raf = rafId;
}

// ============================================================================
// 8. MELODY STUDIO (melody.spl)
// ============================================================================
function renderMelodyStudio(container, spec, host, roomPath) {
  const room = spec.data || {};
  const lesson = Array.isArray(room.lesson) ? room.lesson : [];
  const rows = [76, 74, 72, 71, 69, 67, 65, 64, 62, 60]; // E5 down to C4 (10 scale rows)
  const BEDS = [
    { name: 'C-F-G-C', chords: [{ num: 'I', name: 'C', root: 48, pcs: [0, 4, 7] }, { num: 'IV', name: 'F', root: 53, pcs: [5, 9, 0] }, { num: 'V', name: 'G', root: 55, pcs: [7, 11, 2] }, { num: 'I', name: 'C', root: 48, pcs: [0, 4, 7] }] },
    { name: 'C-Am-F-G', chords: [{ num: 'I', name: 'C', root: 48, pcs: [0, 4, 7] }, { num: 'vi', name: 'Am', root: 45, pcs: [9, 0, 4] }, { num: 'IV', name: 'F', root: 53, pcs: [5, 9, 0] }, { num: 'V', name: 'G', root: 55, pcs: [7, 11, 2] }] },
    { name: 'Am-F-C-G', chords: [{ num: 'vi', name: 'Am', root: 45, pcs: [9, 0, 4] }, { num: 'IV', name: 'F', root: 53, pcs: [5, 9, 0] }, { num: 'I', name: 'C', root: 48, pcs: [0, 4, 7] }, { num: 'V', name: 'G', root: 55, pcs: [7, 11, 2] }] },
    { name: 'F-G-Em-Am', chords: [{ num: 'IV', name: 'F', root: 53, pcs: [5, 9, 0] }, { num: 'V', name: 'G', root: 55, pcs: [7, 11, 2] }, { num: 'iii', name: 'Em', root: 52, pcs: [4, 7, 11] }, { num: 'vi', name: 'Am', root: 45, pcs: [9, 0, 4] }] },
  ];
  const MOTIF_PRESETS = [
    [{ s: 0, n: 64, l: 2 }, { s: 2, n: 67, l: 2 }, { s: 4, n: 64, l: 4 }],
    [{ s: 0, n: 60, l: 2 }, { s: 2, n: 64, l: 2 }, { s: 4, n: 67, l: 2 }, { s: 6, n: 69, l: 2 }],
    [{ s: 0, n: 67, l: 3 }, { s: 3, n: 65, l: 1 }, { s: 4, n: 64, l: 4 }],
    [{ s: 0, n: 60, l: 1 }, { s: 1, n: 62, l: 1 }, { s: 2, n: 64, l: 2 }, { s: 4, n: 67, l: 4 }],
  ];
  const st = {
    playing: false, minor: false, bars: 4, half: 0, step: -1, coachIdx: 0,
    bedIdx: 0, rollIdx: 0, noteLen: 2,
    notes: [
      { s: 0, n: 64, l: 2 }, { s: 2, n: 67, l: 2 }, { s: 4, n: 64, l: 4 },
      { s: 8, n: 65, l: 2 }, { s: 10, n: 69, l: 2 }, { s: 12, n: 65, l: 4 },
      { s: 16, n: 67, l: 2 }, { s: 18, n: 71, l: 2 }, { s: 20, n: 74, l: 2 }, { s: 22, n: 71, l: 2 },
      { s: 24, n: 67, l: 2 }, { s: 26, n: 64, l: 2 }, { s: 28, n: 60, l: 4 },
    ],
  };
  let timer = 0;
  function stopMel() { st.playing = false; st.step = -1; if (timer) { clearInterval(timer); timer = 0; } }
  runtime.activeCleanup.push(stopMel);
  const adjPitch = m => st.minor && (m % 12 === 4 || m % 12 === 9) ? m - 1 : m;
  function startMel() {
    stopMel();
    st.playing = true;
    const total = st.bars * 8;
    timer = setInterval(() => {
      st.step = (st.step + 1) % total;
      const bed = BEDS[st.bedIdx];
      const hit = st.notes.find(q => q.s === st.step);
      if (hit) playSynthTone(adjPitch(hit.n), { type: 'triangle', dur: 0.2 * (hit.l || 1), cutoff: 2600, gain: 0.22 });
      if (st.step % 8 === 0) {
        const ch = bed.chords[Math.floor(st.step / 8) % 4];
        playSynthTone(ch.root, { type: 'sine', dur: 0.72, cutoff: 900, gain: 0.14 });
      }
      const ph = container.querySelector('[data-mel-ph="1"]');
      if (ph) {
        const s0 = st.half * 32;
        if (st.step >= s0 && st.step < s0 + 32) ph.setAttribute('x1', String(48 + (st.step - s0) * 22)), ph.setAttribute('x2', String(48 + (st.step - s0) * 22)), ph.setAttribute('opacity', '1');
        else ph.setAttribute('opacity', '0');
      }
    }, Math.round(60000 / (Number(room.tempo) || 90) / 2));
    runtime.timers.push(timer);
  }
  function paint() {
    const bed = BEDS[st.bedIdx];
    const s0 = st.half * 32;
    const cols = 32;
    const cw = 22;
    const rh = 24;
    const lw = 48;
    const topY = 26;
    const svgW = lw + cols * cw + 8;
    const svgH = topY + rows.length * rh + 12;
    const rowOf = m => rows.indexOf(m);

    let bg = '';
    // Per-bar chord header + chord-tone row shading
    for (let b = 0; b < 4; b++) {
      const ch = bed.chords[b % 4];
      const bx = lw + b * 8 * cw;
      const numStr = String(st.half * 4 + b + 1);
      bg += `<text x="${bx + 4}" y="15" font-family="monospace" font-size="10" fill="#888">${numStr}</text>`;
      bg += `<text x="${bx + 20}" y="15" font-family="monospace" font-size="11" font-weight="900" fill="#FFF">${esc(ch.num + ' ' + ch.name)}</text>`;
      rows.forEach((m, ri) => {
        const pc = adjPitch(m) % 12;
        const isCt = ch.pcs.includes(pc);
        const ry = topY + ri * rh;
        for (let k = 0; k < 8; k++) {
          const fill = isCt ? (k % 2 ? '#23384F' : '#1E3145') : (k % 2 ? '#11151B' : '#151A22');
          bg += `<rect x="${bx + k * cw + 1}" y="${ry + 1}" width="${cw - 2}" height="${rh - 2}" fill="${fill}"></rect>`;
        }
      });
      bg += `<line x1="${bx}" y1="${topY - 4}" x2="${bx}" y2="${topY + rows.length * rh}" stroke="#999" stroke-width="2"></line>`;
      bg += `<line x1="${bx + 4 * cw}" y1="${topY}" x2="${bx + 4 * cw}" y2="${topY + rows.length * rh}" stroke="#555" stroke-width="1"></line>`;
    }
    bg += `<line x1="${lw + cols * cw}" y1="${topY - 4}" x2="${lw + cols * cw}" y2="${topY + rows.length * rh}" stroke="#999" stroke-width="2"></line>`;
    // Left pitch labels + amber root line
    rows.forEach((m, ri) => {
      const ry = topY + ri * rh;
      const isHome = m === 60 || m === 72;
      bg += `<text x="${lw - 8}" y="${ry + rh / 2 + 4}" text-anchor="end" font-family="monospace" font-size="11" font-weight="${isHome ? '900' : '700'}" fill="${isHome ? '#FFB800' : '#CCC'}">${midiName(adjPitch(m))}</text>`;
      if (m === 60) bg += `<line x1="${lw}" y1="${ry + rh - 1}" x2="${lw + cols * cw}" y2="${ry + rh - 1}" stroke="#FFB800" stroke-width="2"></line>`;
    });

    // Amber MOTIF bracket over bar 1 + green dashed motif ghost in bar 2
    const bar1Notes = st.notes.filter(q => q.s >= 0 && q.s < 8);
    if (st.half === 0 && bar1Notes.length) {
      bg += `<line x1="${lw + 6}" y1="${topY - 5}" x2="${lw + 8 * cw - 6}" y2="${topY - 5}" stroke="#FFB800" stroke-width="2.5"></line>`;
      bg += `<text x="${lw + 8 * cw - 6}" y="15" text-anchor="end" font-family="monospace" font-size="10" font-weight="900" fill="#FFB800">MOTIF</text>`;
      for (const q of bar1Notes) {
        const ri = rowOf(q.n);
        if (ri < 0) continue;
        bg += `<rect x="${lw + (q.s + 8) * cw + 2}" y="${topY + ri * rh + 2}" width="${Math.max(cw - 4, (q.l || 1) * cw - 4)}" height="${rh - 4}" fill="none" stroke="#00A859" stroke-width="1.8" stroke-dasharray="4 2"></rect>`;
      }
    }

    // Visible notes, contour line, peak frame & strong-beat chord-tone dots
    const vis = st.notes.filter(q => q.s >= s0 && q.s < s0 + cols).sort((a, b) => a.s - b.s);
    const contourPts = [];
    let peak = null;
    for (const q of vis) {
      if (rowOf(q.n) < 0) continue;
      if (!peak || q.n > peak.n) peak = q;
      contourPts.push(`${(lw + (q.s - s0) * cw + cw * 0.5).toFixed(1)},${(topY + rowOf(q.n) * rh + rh * 0.5).toFixed(1)}`);
    }
    const contourSvg = contourPts.length > 1 ? `<polyline points="${contourPts.join(' ')}" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="2" pointer-events="none"></polyline>` : '';
    let noteEls = '';
    for (const q of vis) {
      const ri = rowOf(q.n);
      if (ri < 0) continue;
      const nx = lw + (q.s - s0) * cw + 2;
      const nw = Math.max(cw - 4, Math.min(q.l || 1, s0 + cols - q.s) * cw - 4);
      const ny = topY + ri * rh + 2;
      const isMotifBar = Math.floor(q.s / 8) === 0;
      const ch = bed.chords[Math.floor(q.s / 8) % 4];
      const strong = (q.s % 4) === 0;
      const onChord = ch.pcs.includes(adjPitch(q.n) % 12);
      noteEls += `<rect x="${nx}" y="${ny}" width="${nw}" height="${rh - 4}" fill="${isMotifBar ? '#FFB800' : '#F4F1EA'}" stroke="#111" stroke-width="1.5"></rect>`;
      if (strong) noteEls += `<circle cx="${nx + 8}" cy="${ny + (rh - 4) / 2}" r="3.5" fill="${onChord ? '#00E676' : '#FF4B4B'}" stroke="#111" stroke-width="1"></circle>`;
    }
    let peakSvg = '';
    if (peak && rowOf(peak.n) >= 0) {
      const px = lw + (peak.s - s0) * cw;
      const py = topY + rowOf(peak.n) * rh;
      peakSvg = `<rect x="${px}" y="${py}" width="${Math.max(cw, (peak.l || 1) * cw)}" height="${rh}" fill="none" stroke="#00E676" stroke-width="2"></rect><text x="${px + 2}" y="${py - 3}" font-family="monospace" font-size="9" font-weight="900" fill="#00E676">PEAK</text>`;
    }

    const step = lesson[st.coachIdx];
    const coachHtml = step ? `
      <div class="sr-coach">
        <span class="sr-kind-badge">STEP ${st.coachIdx + 1}/${lesson.length}</span>
        <span class="sr-coach-txt"><strong>${esc(step.goal || '')}</strong> — ${esc(step.ask || '')}</span>
        <button type="button" class="p-btn" data-mel-coach="-1">PREV</button>
        <button type="button" class="p-btn t-amber" data-mel-coach="1">NEXT</button>
      </div>` : '';
    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-mel-act="play">${st.playing ? 'STOP' : 'PLAY'}</button>
        <button type="button" class="p-btn t-amber" data-mel-act="roll">ROLL A MOTIF</button>
        <button type="button" class="p-btn" data-mel-act="bed">BED: ${esc(bed.name)}</button>
        <button type="button" class="p-btn ${st.minor ? 'active t-violet' : ''}" data-mel-act="minor">${st.minor ? 'C MINOR' : 'C MAJOR'}</button>
        <button type="button" class="p-btn" data-mel-act="copy">COPY 1–4 → 5–8</button>
        ${st.bars > 4 ? `<button type="button" class="p-btn ${st.half === 0 ? 'active t-blue' : ''}" data-mel-half="0">1–4</button><button type="button" class="p-btn ${st.half === 1 ? 'active t-blue' : ''}" data-mel-half="1">5–8</button>` : ''}
        <button type="button" class="p-btn t-red" data-mel-act="clear">CLEAR</button>
        <button type="button" class="p-btn t-blue" data-mel-act="commit">COMMIT</button>
      </div>
      <div class="raw-card">
        <div class="mb-grid-scroll">
          <svg viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" class="mb-svg" data-mel-svg="1" style="background:#0F141A">
            ${bg}
            ${contourSvg}
            ${noteEls}
            ${peakSvg}
            <line data-mel-ph="1" x1="${lw}" y1="${topY}" x2="${lw}" y2="${topY + rows.length * rh}" stroke="#FFF" stroke-width="2" opacity="0"></line>
          </svg>
        </div>
        <div class="mb-hint">Click to add/remove · Drag horizontally to hold note longer · Amber = Bar 1 Motif · Green dashed = Motif guide · Green/Red dot = chord tone check</div>
      </div>
      ${coachHtml}`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-mel-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-mel-act');
      if (a === 'play') { if (st.playing) stopMel(); else startMel(); paint(); }
      else if (a === 'minor') { st.minor = !st.minor; paint(); }
      else if (a === 'bed') { st.bedIdx = (st.bedIdx + 1) % BEDS.length; paint(); }
      else if (a === 'roll') {
        const m = MOTIF_PRESETS[st.rollIdx % MOTIF_PRESETS.length];
        st.rollIdx++;
        st.notes = st.notes.filter(q => q.s >= 8).concat(m.map(x => ({ s: x.s, n: x.n, l: x.l })));
        playSynthTone(adjPitch(m[0].n), { type: 'triangle', dur: 0.25, cutoff: 2600 });
        paint();
      } else if (a === 'copy') {
        const first4 = st.notes.filter(q => q.s < 32).map(q => ({ s: q.s + 32, n: q.n, l: q.l }));
        st.notes = st.notes.filter(q => q.s < 32).concat(first4);
        st.bars = 8;
        paint();
      } else if (a === 'clear') { st.notes = []; paint(); }
      else if (a === 'commit' && host && host.commitNotes) {
        host.commitNotes('MELODY', st.notes.map(q => ({ s: q.s * 2, n: adjPitch(q.n), l: q.l * 2, v: 102 })), st.bars * 16);
      }
    }));
    container.querySelectorAll('[data-mel-half]').forEach(b => b.addEventListener('click', () => { st.half = Number(b.getAttribute('data-mel-half')); paint(); }));
    container.querySelectorAll('[data-mel-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-mel-coach')), 0, Math.max(0, lesson.length - 1));
      paint();
    }));

    const svg = container.querySelector('[data-mel-svg]');
    if (svg) {
      let startCell = null;
      const cellOf = ev => {
        const r = svg.getBoundingClientRect();
        const sx = ((ev.clientX - r.left) / Math.max(1, r.width)) * svgW;
        const sy = ((ev.clientY - r.top) / Math.max(1, r.height)) * svgH;
        const c = clamp(Math.floor((sx - lw) / cw), 0, cols - 1);
        const ri = clamp(Math.floor((sy - topY) / rh), 0, rows.length - 1);
        return { s: s0 + c, n: rows[ri] };
      };
      bindDrag(svg, () => {}, ev => {
        const c = cellOf(ev);
        const hitIdx = st.notes.findIndex(q => q.n === c.n && c.s >= q.s && c.s < q.s + (q.l || 1));
        if (hitIdx >= 0) {
          st.notes.splice(hitIdx, 1);
          startCell = null;
          paint();
        } else {
          startCell = c;
          playSynthTone(adjPitch(c.n), { type: 'triangle', dur: 0.2, cutoff: 2600 });
        }
      }, ev => {
        if (!startCell) return;
        const len = st.noteLen;
        st.notes = st.notes.filter(q => !(q.s >= startCell.s && q.s < startCell.s + len && q.n === startCell.n));
        st.notes.push({ s: startCell.s, n: startCell.n, l: len });
        startCell = null;
        paint();
      });
    }
  }
  paint();
}

// ============================================================================
// 9. MIX STUDIO (mix.spl)
// ============================================================================
function renderMixStudio(container, spec, host, roomPath) {
  const room = spec.data || {};
  const lesson = Array.isArray(room.lesson) ? room.lesson : [];
  const channels = [
    { name: 'DRUMS', level: 0, pan: 0, send: 0.1, col: '#FF4B4B' },
    { name: 'BASS', level: 0, pan: 0, send: 0.05, col: '#FFB800' },
    { name: 'KEYS', level: 0, pan: 0, send: 0.25, col: '#00A859' },
    { name: 'LEAD', level: 0, pan: 0, send: 0.15, col: '#1D5BFF' },
  ];
  const st = { playing: false, coachIdx: 0 };
  let timer = 0, step = 0;
  function stopMix() { st.playing = false; if (timer) { clearInterval(timer); timer = 0; } }
  runtime.activeCleanup.push(stopMix);
  function startMix() {
    stopMix();
    st.playing = true;
    timer = setInterval(() => {
      if (step % 4 === 0) playDrumHit(0, 0.28 * channels[0].level);
      if (step % 8 === 4) playDrumHit(1, 0.24 * channels[0].level);
      if (step % 4 === 2) playDrumHit(3, 0.16 * channels[0].level);
      if (step % 4 === 0) playSynthTone(45, { dur: 0.2, cutoff: 600, gain: 0.22 * channels[1].level, pan: channels[1].pan });
      if (step % 8 === 0) [57, 60, 64].forEach(m => playSynthTone(m, { type: 'triangle', dur: 0.4, cutoff: 1400, gain: 0.12 * channels[2].level, pan: channels[2].pan }));
      if (step % 2 === 0) playSynthTone([69, 72, 76, 74][step % 4], { type: 'sawtooth', dur: 0.18, cutoff: 2600, gain: 0.14 * channels[3].level, pan: channels[3].pan });
      step = (step + 1) % 16;
    }, 125);
    runtime.timers.push(timer);
  }
  function paint() {
    const strips = channels.map((ch, i) => `
      <div class="raw-card sr-mix-strip">
        <div class="raw-card-title" style="border-bottom:4px solid ${ch.col}">${esc(ch.name)}</div>
        <div class="sr-mix-track sr-mix-tall" data-mx-lvl="${i}"><div class="sr-mix-fill" style="height:${Math.round(ch.level * 100)}%;background:${ch.col}"></div></div>
        <div class="sr-mix-val">${Math.round(ch.level * 100)}</div>
        ${makeParamRow('PAN', (ch.pan + 1) / 2, Math.round(ch.pan * 100), `data-mx-pan="${i}"`)}
        ${makeParamRow('REV', ch.send, Math.round(ch.send * 100) + '%', `data-mx-snd="${i}"`)}
      </div>`).join('');
    const step = lesson[st.coachIdx];
    const coachHtml = step ? `
      <div class="sr-coach">
        <span class="sr-kind-badge">STEP ${st.coachIdx + 1}/${lesson.length}</span>
        <span class="sr-coach-txt"><strong>${esc(step.goal || '')}</strong> — ${esc(step.ask || '')}</span>
        <button type="button" class="p-btn t-cyan" data-mx-act="auto">SUGGEST LEVEL</button>
        <button type="button" class="p-btn" data-mx-coach="-1">PREV</button>
        <button type="button" class="p-btn t-amber" data-mx-coach="1">NEXT</button>
      </div>` : '';
    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-mx-act="play">${st.playing ? 'STOP BAND' : 'PLAY BAND'}</button>
        <button type="button" class="p-btn t-blue" data-mx-act="apply">APPLY TO SONG</button>
      </div>
      <div class="sr-four-col">${strips}</div>
      ${coachHtml}`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-mx-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-mx-act');
      if (a === 'play') { if (st.playing) stopMix(); else startMix(); paint(); }
      else if (a === 'auto') {
        channels[0].level = 0.8; channels[1].level = 0.7; channels[2].level = 0.5; channels[2].pan = -0.5; channels[3].level = 0.78; channels[3].send = 0.4;
        paint();
      } else if (a === 'apply' && host && host.setTrackMix) {
        channels.forEach((c, i) => host.setTrackMix(i, Math.round(c.pan * 100), Math.round(c.level * 100)));
      }
    }));
    container.querySelectorAll('[data-mx-lvl]').forEach(el => {
      const i = Number(el.getAttribute('data-mx-lvl'));
      bindDrag(el, ev => {
        const r = el.getBoundingClientRect();
        channels[i].level = clamp(1 - (ev.clientY - r.top) / Math.max(1, r.height), 0, 1);
        el.querySelector('.sr-mix-fill').style.height = Math.round(channels[i].level * 100) + '%';
        el.parentElement.querySelector('.sr-mix-val').textContent = Math.round(channels[i].level * 100);
      });
    });
    container.querySelectorAll('[data-mx-pan]').forEach(bar => {
      const i = Number(bar.getAttribute('data-mx-pan'));
      bindParamBar(bar, norm => {
        channels[i].pan = norm * 2 - 1;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = Math.round(channels[i].pan * 100);
      });
    });
    container.querySelectorAll('[data-mx-snd]').forEach(bar => {
      const i = Number(bar.getAttribute('data-mx-snd'));
      bindParamBar(bar, norm => {
        channels[i].send = norm;
        bar.querySelector('.sr-param-fill').style.width = Math.round(norm * 100) + '%';
        bar.parentElement.querySelector('.sr-param-val').textContent = Math.round(norm * 100) + '%';
      });
    });
    container.querySelectorAll('[data-mx-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-mx-coach')), 0, Math.max(0, lesson.length - 1));
      paint();
    }));
  }
  paint();
}

// ============================================================================
// 10. CUBE STUDIO (cubes.spl)
// ============================================================================
function renderCubeStudio(container, spec, host, roomPath) {
  const room = spec.data || {};
  const lesson = Array.isArray(room.lesson) ? room.lesson : [];
  const st = { x: 0.35, y: 0.45, z: 0.3, wrapX: false, stepped: false, walk: ['C'], hits: 5, coachIdx: 0 };

  function auditionCube() {
    const type = st.x > 0.66 ? 'sawtooth' : (st.x > 0.33 ? 'triangle' : 'sine');
    const midi = 57 + Math.round(st.y * 12);
    playSynthTone(midi, { type, dur: 0.25, cutoff: 400 + st.z * 3200, gain: 0.2 });
  }

  function paint() {
    const px = 60 + st.x * 160 + st.z * 50;
    const py = 50 + st.y * 120 - st.z * 25;
    const step = lesson[st.coachIdx];
    const coachHtml = step ? `
      <div class="sr-coach">
        <span class="sr-kind-badge">STEP ${st.coachIdx + 1}/${lesson.length}</span>
        <span class="sr-coach-txt"><strong>${esc(step.goal || '')}</strong> — ${esc(step.ask || '')}</span>
        <button type="button" class="p-btn" data-cb-coach="-1">PREV</button>
        <button type="button" class="p-btn t-amber" data-cb-coach="1">NEXT</button>
      </div>` : '';
    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.wrapX ? 'active t-cyan' : ''}" data-cb-act="wrap">WRAP X</button>
        <button type="button" class="p-btn ${st.stepped ? 'active t-amber' : ''}" data-cb-act="step">${st.stepped ? 'STEP MODE' : 'MIX MODE'}</button>
        <button type="button" class="p-btn" data-cb-act="walk:P">WALK P</button>
        <button type="button" class="p-btn" data-cb-act="walk:L">WALK L</button>
        <button type="button" class="p-btn" data-cb-act="walk:R">WALK R</button>
        <button type="button" class="p-btn" data-cb-act="walk:V">WALK V</button>
        <button type="button" class="p-btn" data-cb-act="hit:-1">− HITS</button>
        <button type="button" class="p-btn t-green" data-cb-act="hit:1">+ HITS (${st.hits})</button>
      </div>
      <div class="sr-two-col">
        <div class="raw-card">
          <div class="raw-card-title">3D MORPH CUBE (DRAG POINT)</div>
          <svg viewBox="0 0 320 220" class="sr-cube-svg" data-cb-svg="1">
            <rect x="60" y="50" width="160" height="120" fill="none" stroke="#111" stroke-width="2"></rect>
            <rect x="110" y="25" width="160" height="120" fill="none" stroke="#111" stroke-width="2" stroke-dasharray="4 3"></rect>
            <line x1="60" y1="50" x2="110" y2="25" stroke="#111" stroke-width="2"></line>
            <line x1="220" y1="50" x2="270" y2="25" stroke="#111" stroke-width="2"></line>
            <line x1="60" y1="170" x2="110" y2="145" stroke="#111" stroke-width="2"></line>
            <line x1="220" y1="170" x2="270" y2="145" stroke="#111" stroke-width="2"></line>
            <circle cx="${px}" cy="${py}" r="10" fill="#FFB800" stroke="#111" stroke-width="2"></circle>
          </svg>
        </div>
        <div class="raw-card">
          <div class="raw-card-title">AXES & CHORD WALK</div>
          ${makeParamRow('X · WAVE', st.x, Math.round(st.x * 100) + '%', 'data-cb-ax="x"')}
          ${makeParamRow('Y · PITCH', st.y, Math.round(st.y * 100) + '%', 'data-cb-ax="y"')}
          ${makeParamRow('Z · BRIGHT', st.z, Math.round(st.z * 100) + '%', 'data-cb-ax="z"')}
          <div class="sr-mono">WALK: ${esc(st.walk.join(' → '))}</div>
        </div>
      </div>
      ${coachHtml}`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    const svg = container.querySelector('[data-cb-svg]');
    if (svg) bindDrag(svg, ev => {
      const r = svg.getBoundingClientRect();
      st.x = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
      st.y = clamp((ev.clientY - r.top) / Math.max(1, r.height), 0, 1);
      auditionCube();
    }, null, () => paint());
    container.querySelectorAll('[data-cb-ax]').forEach(bar => {
      const ax = bar.getAttribute('data-cb-ax');
      bindParamBar(bar, norm => { st[ax] = st.stepped ? Math.round(norm * 3) / 3 : norm; auditionCube(); paint(); });
    });
    container.querySelectorAll('[data-cb-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-cb-act');
      if (a === 'wrap') st.wrapX = !st.wrapX;
      else if (a === 'step') st.stepped = !st.stepped;
      else if (a.startsWith('walk:')) {
        const mv = a.slice(5);
        const map = { P: 'Cm', L: 'Em', R: 'Am', V: 'G' };
        st.walk.push(map[mv] || 'C');
        auditionCube();
      } else if (a.startsWith('hit:')) st.hits = clamp(st.hits + Number(a.slice(4)), 1, 16);
      paint();
    }));
    container.querySelectorAll('[data-cb-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-cb-coach')), 0, Math.max(0, lesson.length - 1));
      paint();
    }));
  }
  paint();
}

// ============================================================================
// 11. GENRES & GENRE EARS STUDIO (genres.spl, genre-ears.spl)
// ============================================================================
function renderGenresStudio(container, spec, host, roomPath) {
  const isEar = spec.id === 'genre-ears';
  const st = {
    genreIdx: 0,
    playing: false,
    mute: { drums: false, bass: false, chords: false },
    quizTarget: Math.floor(Math.random() * DEFAULT_GENRES.length),
    quizMsg: '',
    score: 0,
  };
  let timer = 0, step = 0;
  function stopBand() { st.playing = false; if (timer) { clearInterval(timer); timer = 0; } }
  runtime.activeCleanup.push(stopBand);
  function startBand(g) {
    stopBand();
    st.playing = true;
    timer = setInterval(() => {
      if (!st.mute.drums) {
        if (g.kick.includes(step)) playDrumHit(0, 0.28);
        if (g.snare.includes(step)) playDrumHit(1, 0.22);
        if (g.hat.includes(step)) playDrumHit(3, 0.14);
      }
      if (!st.mute.bass) {
        const b = g.bass.find(x => x[0] === step);
        if (b) playSynthTone(b[1], { dur: 0.2, cutoff: 700, gain: 0.22 });
      }
      if (!st.mute.chords) {
        const ch = g.chords.find(x => x[0] === step);
        if (ch) ch[1].forEach(m => playSynthTone(m, { type: 'triangle', dur: 0.35, cutoff: 1500, gain: 0.1 }));
      }
      step = (step + 1) % 16;
    }, Math.round(60000 / g.bpm / 4));
    runtime.timers.push(timer);
  }
  function paint() {
    const g = DEFAULT_GENRES[st.genreIdx];
    const genreBtns = DEFAULT_GENRES.map((x, i) =>
      `<button type="button" class="p-btn ${i === st.genreIdx ? 'active t-amber' : ''}" data-gn-sel="${i}">${esc(x.name)} · ${x.bpm}</button>`
    ).join('');
    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-gn-act="play">${st.playing ? 'STOP BAND' : (isEar ? 'PLAY MYSTERY GROOVE' : 'PLAY ' + g.name)}</button>
        <button type="button" class="p-btn ${st.mute.drums ? 't-red' : 'active t-green'}" data-gn-mute="drums">DRUMS</button>
        <button type="button" class="p-btn ${st.mute.bass ? 't-red' : 'active t-green'}" data-gn-mute="bass">BASS</button>
        <button type="button" class="p-btn ${st.mute.chords ? 't-red' : 'active t-green'}" data-gn-mute="chords">CHORDS</button>
        ${isEar ? `<span class="sr-kind-badge">SCORE: ${st.score}</span>` : ''}
      </div>
      <div class="raw-card">
        <div class="raw-card-title">${isEar ? 'GUESS THE GENRE' : 'PICK A GENRE'}</div>
        <div class="raw-cluster">${genreBtns}</div>
        ${st.quizMsg ? `<div class="sr-coach-txt">${esc(st.quizMsg)}</div>` : ''}
      </div>
      <div class="sr-two-col">
        <div class="raw-card"><div class="raw-card-title">${esc(g.name)} · ${g.bpm} BPM · SWING ${g.swing}%</div><div class="sr-mono">${esc(g.feel)}</div></div>
        <div class="raw-card"><div class="raw-card-title">ARRANGEMENT RULES</div>
          <div class="sr-mono">DRUMS: ${esc(g.rules.drums)}</div>
          <div class="sr-mono">BASS: ${esc(g.rules.bass)}</div>
          <div class="sr-mono">CHORDS: ${esc(g.rules.chords)}</div>
        </div>
      </div>`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-gn-act]').forEach(b => b.addEventListener('click', () => {
      if (st.playing) stopBand();
      else startBand(isEar ? DEFAULT_GENRES[st.quizTarget] : g);
      paint();
    }));
    container.querySelectorAll('[data-gn-sel]').forEach(b => b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-gn-sel'));
      if (isEar) {
        if (i === st.quizTarget) {
          st.score++;
          st.quizMsg = 'CORRECT — ' + DEFAULT_GENRES[i].name + '! Playing a new mystery groove.';
          st.quizTarget = Math.floor(Math.random() * DEFAULT_GENRES.length);
          if (st.playing) startBand(DEFAULT_GENRES[st.quizTarget]);
        } else {
          st.quizMsg = 'Not ' + DEFAULT_GENRES[i].name + ' — listen to the tempo and kick placement.';
        }
      } else {
        st.genreIdx = i;
        if (st.playing) startBand(DEFAULT_GENRES[i]);
      }
      paint();
    }));
    container.querySelectorAll('[data-gn-mute]').forEach(b => b.addEventListener('click', () => {
      const k = b.getAttribute('data-gn-mute');
      st.mute[k] = !st.mute[k];
      paint();
    }));
  }
  paint();
}

// ============================================================================
// 12. STUDY STUDIO (grain-keys, grain-study, oscillator-study, splice-study, tape-study)
// ============================================================================
function renderStudyStudio(container, spec, host, roomPath) {
  const d = spec.data || {};
  const tracks = Array.isArray(d.tracks) && d.tracks.length ? d.tracks : [{ index: 0, name: spec.title, level: 80, tools: [], notes: [] }];
  const tools = Array.isArray(d.toolCalls) ? d.toolCalls : [];
  const kbs = Array.isArray(d.kbCalls) ? d.kbCalls : [];
  const scores = Array.isArray(d.scoreCalls) ? d.scoreCalls : [];
  const st = { status: '', playing: false };
  let timer = 0;
  function stopStudy() { st.playing = false; if (timer) { clearInterval(timer); timer = 0; } }
  runtime.activeCleanup.push(stopStudy);

  function startStudy() {
    stopStudy();
    st.playing = true;
    const allNotes = scores.flatMap(sc => sc.notes || []);
    let idx = 0;
    timer = setInterval(() => {
      if (allNotes.length) {
        const n = allNotes[idx % allNotes.length];
        playSynthTone(Number(n[1]) || 60, { type: 'triangle', dur: 0.25, cutoff: 2000, gain: 0.16 });
      } else {
        playSynthTone(48 + (idx % 4) * 5, { type: 'sawtooth', dur: 0.25, cutoff: 1400, gain: 0.15 });
      }
      idx++;
    }, Math.round(60000 / Math.max(60, Number(d.bpm) || 96) / 2));
    runtime.timers.push(timer);
  }

  function paint() {
    const trCards = tracks.map(tr => {
      const trTools = tools.filter(t => t.track === tr.index);
      const trKb = kbs.filter(k => k.track === tr.index);
      const sc = scores[tr.index];
      const badges = [
        ...trKb.map(k => `<span class="sr-sec-chip">${esc(k.mode)} · ${esc(k.preset)}</span>`),
        ...trTools.map(t => `<span class="sr-sec-chip">${esc(t.name)}</span>`),
      ].join('');
      return `<div class="raw-card">
        <div class="raw-card-title">${esc(tr.name)} · LVL ${tr.level}</div>
        <div class="raw-cluster">${badges || '<span class="sr-mono">VOICE</span>'}</div>
        ${sc ? `<div class="sr-mono">${esc(sc.name)} · ${sc.notes.length} notes · ${sc.len} steps</div>` : ''}
      </div>`;
    }).join('');
    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn ${st.playing ? 'active t-red' : 't-green'}" data-st-act="play">${st.playing ? 'STOP AUDITION' : 'AUDITION STUDY'}</button>
        <button type="button" class="p-btn t-amber" data-st-act="load">LOAD INTO SONG</button>
        <span class="sr-kind-badge">${d.bpm || 100} BPM</span>
        ${st.status ? `<span class="sr-mono">${esc(st.status)}</span>` : ''}
      </div>
      <div class="sr-two-col">${trCards}</div>`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-st-act]').forEach(b => b.addEventListener('click', async () => {
      const a = b.getAttribute('data-st-act');
      if (a === 'play') { if (st.playing) stopStudy(); else startStudy(); paint(); }
      else if (a === 'load' && host && host.runStudioScript) {
        st.status = 'Running study...';
        paint();
        const res = await host.runStudioScript(spec.src);
        st.status = res && res.ok ? 'Loaded into song!' : ('Note: ' + ((res && res.error) || 'unavailable'));
        paint();
      }
    }));
  }
  paint();
}

// ============================================================================
// PUBLIC MOUNT ENTRYPOINT
// ============================================================================
async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) return null;
  return await res.text();
}

async function defaultLibLoader(name) {
  const clean = String(name || '').replace(/[^a-zA-Z0-9_/-]/g, '');
  if (!clean) return '';
  if (runtime.libCache.has(clean)) return runtime.libCache.get(clean);
  const txt = await fetchText('spl/libraries/' + clean + '.spl').catch(() => null);
  const val = txt != null ? txt : '';
  runtime.libCache.set(clean, val);
  return val;
}

async function mountRoom(container, roomInfo, host) {
  if (!container) return;
  const id = sanitizeId((roomInfo && roomInfo.id) || 'acid');
  const path = (roomInfo && roomInfo.path) || ('spl/studios/' + id + '.spl');
  // (a rack's file: mounted in the rack page with the engine's own sound, ui/rack-studio.js)
  const rack = root.S88RackStudio ? root.S88RackStudio.rackOfRoom(id, path) : '';
  if (rack) { stopAll(); runtime.activeKey = ''; root.S88RackStudio.mountRoom(container, rack, host); return; }
  const title = (roomInfo && roomInfo.title) || id.toUpperCase();
  const key = id + '|' + path;

  // Guard against remounting the exact same studio on unrelated host renders
  if (runtime.activeKey === key && container.querySelector('.sr-wrap')) {
    return;
  }
  stopAll();
  runtime.activeKey = key;

  container.innerHTML = `<div class="sr-wrap"><div class="sr-head"><button type="button" class="p-btn" data-sr-act="back">← ALL STUDIOS</button><div class="sr-head-title">LOADING ${esc(title)}…</div></div></div>`;
  wireChrome(container, { id, title, about: '', kind: 'studio' }, host, path);

  let spec = runtime.specCache.get(key);
  if (!spec) {
    const src = (await fetchText(path).catch(() => null)) || '';
    spec = await parseStudioSource(id, src, defaultLibLoader, root.S88Spl);
    if (!spec.title) spec.title = title;
    runtime.specCache.set(key, spec);
  }
  // Bail if user navigated away while fetching
  if (runtime.activeKey !== key) return;
  runtime.activeSpec = spec;

  if (spec.kind === 'loop') renderLoopStudio(container, spec, host, path);
  else if (spec.kind === 'sdk') renderSdkStudio(container, spec, host, path);
  else if (spec.kind === 'rack') renderRackStudio(container, spec, host, path);
  else if (spec.kind === 'dsp') renderDspToolStudio(container, spec, host, path);
  else if (spec.kind === 'dj') renderDjStudio(container, spec, host, path);
  else if (spec.kind === 'dnb') renderDnbStudio(container, spec, host, path);
  else if (spec.kind === 'tape') renderTapeStudio(container, spec, host, path);
  else if (spec.kind === 'melody') renderMelodyStudio(container, spec, host, path);
  else if (spec.kind === 'mix') renderMixStudio(container, spec, host, path);
  else if (spec.kind === 'cube') renderCubeStudio(container, spec, host, path);
  else if (spec.kind === 'genres') renderGenresStudio(container, spec, host, path);
  else renderStudyStudio(container, spec, host, path);
}

const origStopAll = stopAll;
function publicStopAll() {
  runtime.activeKey = '';
  origStopAll();
}

root.S88StudioRunner = {
  parseStudioSource,
  classifyStudioKind,
  mountRoom,
  stopAll: publicStopAll,
  runtime,
};
})(typeof window !== 'undefined' ? window : globalThis);

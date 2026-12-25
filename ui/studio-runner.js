// STELLATE 88 — Universal Interactive SPL Studio Runner
// Evaluates and mounts real interactive flat minimal-design interfaces for all
// 51 ui/spl/studios/*.spl rooms (loop, sdk, rack, dsp, dj, dnb, tape, melody,
// mix, cube, genres, and study scripts).
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];
const DEFAULT_GENRES = [
  {
    id: 'house', name: 'HOUSE', bpm: 124, swing: 52, key: 9, scale: 'MINOR',
    get feel() { return msg('studio-runner-four-on-the-floor-with-off'); },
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
    get feel() { return msg('studio-runner-resonant-303-bassline-twisting-over-punchy'); },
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
    get feel() { return msg('studio-runner-swung-golden-era-break-with-dusty'); },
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
    get feel() { return msg('studio-runner-one-drop-space-skank-chords-and'); },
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
    get feel() { return msg('studio-runner-rapid-chopped-breakbeat-riding-over-a'); },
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
    get feel() { return msg('studio-runner-syncopated-808-rhythms-with-icy-machine'); },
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
  if (/^\s*use\s+"room"/m.test(s) && room) return 'room';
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
  holder: null, // (who has the page: { container, room, host, title })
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
  /** @type {(() => void) | null} */ let token = null;
  const finish = () => {
    if (!active) return;
    active = false;
    if (token) token(); // (acquire gives back what lets go)
    token = null;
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

// a room's settings as panel knobs (ui/hw-controls.js), each 0 to 1: [key, label, value now]
function knobBank(attr, list) {
  return `<div class="hw-bank">${list.map(([k, label, v, def]) => root.S88HwControls.renderKnobHtml({ skin: 'studio', label, min: 0, max: 100, value: Math.round(v * 100), def: Math.round((def ?? v) * 100), unit: '%', attrs: { [attr]: k } })).join('')}</div>`;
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
      .replace(/\{track\}/g, String(((songNow.tracks || [])[Number(room.track) || 0] || {}).name || 'Track ' + ((Number(room.track) || 0) + 1)))
      .replace(/\{key\}/g, root.S88SdkPanels.keyName(songNow.key || 0)).replace(/\{scale\}/g, String(songNow.scale || 'MAJOR').toLowerCase())
      .replace(/\s*[·|(]?\s*\{(bar|beat|rms|midi)\}\)?/g, ''); // (what only the machine counts as it plays is not made up here)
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
      return items.map(it => [it, renderNode(it.body)]).filter(x => x[1]).map(([it, body]) => `<div class="raw-card"><div class="raw-card-title">${esc(interp(it.label || 'TAB'))}</div>${body}</div>`).join('');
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
          return `<div class="sr-cv-ring" style="left:${(it.x || 0.5) * 100}%;top:${(it.y || 0.5) * 100}%;height:${(it.r || 0.15) * 200}%"></div>`;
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
        <div class="sr-auto-hint">Press to add a point. Drag one to move it.</div>
      </div>`;
    }
    if (root.S88SdkPanels.has(k)) return root.S88SdkPanels.draw(node, k === 'song_form' && !(songNow.sections || []).length ? { sections: DEFAULT_FORM } : songNow);
    if (k === 'mixer') {
      const trs = Array.isArray(node.tracks) ? node.tracks : [0, 1, 2, 3];
      return `<div class="hw-bank">${trs.map(ti => {
        const tr = (songNow && songNow.tracks && songNow.tracks[ti]) || { level: 80 };
        return root.S88HwControls.renderSliderHtml({ skin: 'studio', label: String(tr.name || 'T' + (ti + 1)).slice(0, 8), name: (tr.name || 'Track ' + (ti + 1)) + ' level', value: tr.level ?? 80, def: 80, attrs: { 'data-sdk-mix': ti } });
      }).join('')}</div>`;
    }
    if (k === 'keyboard') {
      const oct = Number(node.oct) || 4;
      const tr = Number(node.track) || 1;
      const notes = [0, 2, 4, 5, 7, 9, 11, 12];
      return `<div class="raw-cluster k-rove" role="toolbar" aria-label="Keys">${notes.map(semi => {
        const m = oct * 12 + semi;
        return `<button type="button" class="p-btn sr-key-btn" data-sdk-note="${tr}:${m}">${midiName(m)}</button>`;
      }).join('')}</div>`;
    }
    if (k === 'chip_macros' || k === 'knobs' || k === 'synth_face') {
      return knobBank('data-sdk-param', [['cutoff', 'CUTOFF', st.params.cutoff], ['res', 'RESONANCE', st.params.res], ['send', 'SPACE', st.params.send], ['drive', 'DRIVE', st.params.drive]]);
    }
    return '';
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
          if (host && host.togglePlay) st.playing = host.togglePlay(); // (on a track: the song made here)
          else if (st.playing) stopJam();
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
    container.querySelectorAll('[data-sdk-chord]').forEach(btn => btn.addEventListener('click', () => {
      st.played = true;
      for (const m of btn.dataset.sdkChord.split(',').map(Number)) if (host && host.playNote) host.playNote(Number(room.track) || 1, m, 420); else playSynthTone(m, { dur: 0.45, cutoff: 1400 });
    }));
    container.querySelectorAll('[data-sdk-note]').forEach(btn => btn.addEventListener('click', () => {
      const [tr, m] = btn.getAttribute('data-sdk-note').split(':').map(Number);
      st.played = true;
      if (host && host.playNote) host.playNote(tr, m, 260);
      else playSynthTone(m, { dur: 0.28, cutoff: 300 + st.params.cutoff * 3600 });
      paint();
    }));
    root.S88HwControls.bindControls(container, (el, v) => {
      if (el.dataset.sdkMix != null) {
        if (host && host.setTrackParam) host.setTrackParam(Number(el.dataset.sdkMix), 'level', v / 100);
        return;
      }
      st.params[el.dataset.sdkParam] = v / 100;
      if (host && host.setTrackParam) host.setTrackParam(Number(room.track) || 0, el.dataset.sdkParam, v / 100);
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
    container.querySelectorAll('[data-sdk-coach]').forEach(b => b.addEventListener('click', () => {
      st.coachIdx = clamp(st.coachIdx + Number(b.getAttribute('data-sdk-coach')), 0, Math.max(0, lesson.length - 1));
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
  const vals = knobs.map((_, i) => clamp(Number((d.defaults || [])[i] ?? 50) / 100, 0, 1)), first = vals.slice();
  const nodes = Array.isArray(d.nodes) ? d.nodes : [];
  const wires = Array.isArray(d.wires) ? d.wires : [];

  const st = { say: '' };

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
      return `<path class="sr-dsp-wire" d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}"></path>`;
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
    const body = `
      <div class="sr-toolbar">
        <button type="button" class="p-btn t-green" data-dsp-act="install" title="Put it in the first free insert of the track you are on">ADD TO TRACK</button>
        <button type="button" class="p-btn" data-dsp-act="hear" title="Put it on the track and play the song">ADD AND PLAY</button>
        <span class="sr-mono" role="status">${esc(st.say)}</span>
        <span class="sr-mono">${nodes.length} nodes · ${wires.length} wires</span>
      </div>
      <div class="raw-card">
        <div class="raw-card-title">DSP SIGNAL GRAPH · ${esc(d.name || spec.title)}</div>
        ${renderDiagram()}
      </div>
      <div class="raw-card">
        <div class="raw-card-title">CONTROLS</div>
        ${knobBank('data-dsp-k', knobs.map((k, i) => [i, k, vals[i], first[i]]))}
      </div>`;
    container.innerHTML = renderChrome(spec, body);
    wireChrome(container, spec, host, roomPath);

    container.querySelectorAll('[data-dsp-act]').forEach(b => b.addEventListener('click', async () => {
      if (!host || !host.installScript) return;
      st.say = 'Building…'; paint();
      const r = await host.installScript(spec.src, d.name || spec.title, b.getAttribute('data-dsp-act') === 'hear', vals.map(v => Math.round(v * 100)));
      if (r && !r.ok) { st.say = r.error; paint(); }
    }));
    root.S88HwControls.bindControls(container, (el, v) => { vals[Number(el.dataset.dspK)] = v / 100; });
  }

  paint();
}

// ============================================================================
// 5. SKETCHES: scripts that build a song (grain-study, tape-study ...)
// ============================================================================
function renderSketch(container, spec, host, source) {
  const st = { say: msg('studio-runner-building-the-song'), song: null };
  const paint = () => {
    const s = st.song;
    container.innerHTML = renderChrome(spec, `
      <div class="sr-toolbar">
        <button type="button" class="p-btn t-green" data-sk="open"${s ? '' : ' disabled'} title="Open it in the timeline. Undo brings your song back">OPEN IN THE TIMELINE</button>
        <span class="sr-mono" role="status">${esc(st.say)}</span>
      </div>
      <div class="sr-two-col">${s ? s.tracks.map(tr => `<div class="raw-card"><div class="raw-card-title">${esc(tr.name)}</div>
        <div class="sr-mono">${esc((tr.patch && tr.patch.name) || tr.sound || '')}</div>
        <div class="raw-cluster">${(tr.inserts || []).filter(x => x && x.type && x.type !== 'OFF').map(x => `<span class="sr-sec-chip">${esc(x.type === 'USER' ? ((s.micro || [])[x.prog] || {}).name : x.type)}</span>`).join('')}</div>
        <div class="sr-mono">${(tr.patterns || []).reduce((n, p) => n + p.notes.length, 0)} notes</div></div>`).join('') : ''}</div>`);
    wireChrome(container, spec, host, '');
    const view = container.querySelector('[data-sr-act="view_spl"]'), open = container.querySelector('[data-sk="open"]');
    if (view) { const v = view.cloneNode(true); view.replaceWith(v); v.addEventListener('click', source); }
    if (open) open.addEventListener('click', () => { if (st.song && host && host.keepSong) host.keepSong(st.song, spec.title); });
  };
  paint();
  root.S88Songs.run(spec.src).then(r => {
    if (runtime.activeSpec !== spec) return;
    if (r.ok) { st.song = r.song; st.say = r.song.tracks.length + ' tracks, ' + r.song.bpm + ' BPM'; } else st.say = (r.line ? 'Line ' + r.line + ': ' : '') + r.error;
    paint();
  });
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

const sentence = s => { const t = String(s || ''); return t && t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t; };
/** One studio is open at a time. The place that had one says so when another place opens one, and can have it back. A window over
 * the page (ui/track-studio.js: host.window) is a place of its own, and is told by host.taken. */
function moved(to) {
  const was = runtime.holder;
  if (!was || was.container === to || !was.container.isConnected) return;
  if (was.host && was.host.taken) was.host.taken();
  const h = root.S88Kit.h;
  was.container.replaceChildren(h('div.sr-wrap.sr-taken', { 'data-key': was.key, role: 'status' }, h('p', null, msg('studio-runner-closed-here',{name:was.title})),
    h('button.p-btn', { type: 'button', onclick: () => { was.container.replaceChildren(); if (was.host && was.host.again) was.host.again(); else mountRoom(was.container, was.room, was.host); } }, msg('studio-runner-open-it-here'))));
}

async function mountRoom(container, roomInfo, host) {
  if (!container) return;
  const id = sanitizeId((roomInfo && roomInfo.id) || 'acid');
  const path = (roomInfo && roomInfo.path) || ('spl/studios/' + id + '.spl');
  // (a rack's file: mounted in the rack page with the engine's own sound, ui/rack-studio.js)
  const rack = root.S88RackStudio ? root.S88RackStudio.rackOfRoom(id, path) : '';
  if (rack) { publicStopAll(); root.S88RackStudio.mountRoom(container, rack, host); return; }
  const title = (roomInfo && roomInfo.title) || id.toUpperCase();
  const edited = (roomInfo && roomInfo.source) || '';
  const key = id + '|' + path + (edited ? '|' + edited : '');

  // Guard against remounting the exact same studio on unrelated host renders
  if (runtime.activeKey === key && container.querySelector('.sr-wrap, .lr, .lp')) {
    return;
  }
  const left = container.querySelector('.sr-taken');
  if (left && left.getAttribute('data-key') === key) return; // (it was opened somewhere else since)
  moved(container);
  stopAll();
  runtime.activeKey = key;
  runtime.holder = { container, room: roomInfo, host, title: sentence(title), key };

  container.innerHTML = `<div class="sr-wrap"><div class="sr-head"><button type="button" class="p-btn" data-sr-act="back">← ALL STUDIOS</button><div class="sr-head-title">LOADING ${esc(title)}…</div></div></div>`;
  wireChrome(container, { id, title, about: '', kind: 'studio' }, host, path);

  let spec = id === 'loss' ? { kind: 'loop', title } : runtime.specCache.get(key); // (Loss has no script: it records the other loops)
  if (!spec) {
    const src = edited || (await fetchText(path).catch(() => null)) || '';
    spec = await parseStudioSource(id, src, defaultLibLoader, root.S88Spl);
    if (!spec.title) spec.title = title;
    if (!edited) runtime.specCache.set(key, spec);
  }
  // Bail if user navigated away while fetching
  if (runtime.activeKey !== key || runtime.holder.container !== container) return;
  runtime.activeSpec = spec;

  const source = () => { stopAll(); if (host && host.openInIde) host.openInIde(path, title, /\/racks\//.test(path) ? 'racks' : 'studios'); };
  if (spec.kind === 'sdk') renderSdkStudio(container, spec, host, path);
  else if (spec.kind === 'dsp') renderDspToolStudio(container, spec, host, path);
  else if (spec.kind === 'study') renderSketch(container, spec, host, source);
  else if (spec.kind === 'loop') { // (Acid, Pulse and Loss: ui/loop-studio.js)
    runtime.activeCleanup.push(root.S88LoopStudio.close);
    return root.S88LoopStudio.mount(container, { id, title, source: edited }, { keep: host && host.keepSong, quiet: host && host.stopPlayback, draft: host && host.draft });
  } else { // (a lesson, ui/lesson-room.js: it opens as shipped)
    if (edited && host && host.toast) host.toast(msg('studio-runner-this-studio-opens-as-shipped-without'));
    runtime.activeCleanup.push(root.S88LessonRoom.close);
    return root.S88LessonRoom.mount(container, { id, title: spec.title, about: spec.about }, { keep: host && host.keepSong, source: host && host.openInIde && source });
  }
}

const origStopAll = stopAll;
/** stop what is open. One in a window over the page stops only for that window: FROM is its container */
function publicStopAll(from) {
  const at = runtime.holder;
  if (at && at.host && at.host.window && at.container.isConnected && from !== at.container) return;
  runtime.activeKey = '';
  runtime.holder = null;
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

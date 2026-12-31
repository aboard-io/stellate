// @handbook dawproject-package
// A `.dawproject` file is a ZIP archive. Read `project.xml` for the arrangement,
// `metadata.xml` for descriptive fields and `audio/` for any embedded recordings.
// Use `exportProject` to write the archive and `importProject` to read it back.
// @endhandbook
(function (root) {
'use strict';

/** @returns {typeof import('./plugins.js')} */
const plugins = () => Reflect.get(globalThis,'S88SetPlugins') || require('./plugins.js');
const getZip = () => root.S88Zip || (typeof require === 'function' ? require('../doc/zip.js') : null);
const getRing = () => root.S88Ring || (typeof require === 'function' ? require('./ring.js') : null);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const bpmIn = b => (root.S88 || require('../../model.js')).bpmIn(b); // (as slow and as fast as a tempo goes: ui/model.js)
const r4 = x => Math.round(x * 1e4) / 1e4;
const r6 = x => Math.round(x * 1e6) / 1e6;
const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3];
const COLORS = ['ORANGE', 'SKY', 'YELLOW', 'GREEN', 'PINK', 'TEAL', 'PURPLE', 'RED'];
const HEX_COLOR = ['#e07a32', '#3d8fd6', '#d4a62a', '#2c9c58', '#d45a8a', '#2f9999', '#7f5cc9', '#cf4436'];

const xmlEsc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const xmlUnesc = s => String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

// ======================================================================= tiny pure-JS XML reader
function parseXml(src) {
  const s = String(src || '').replace(/^\uFEFF/, '');
  let i = 0;
  const skipWs = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  const readName = () => {
    const a = i;
    while (i < s.length && !/[\s\/>=]/.test(s[i])) i++;
    return s.slice(a, i);
  };
  let nodes = 0;
  const parseNode = (depth = 0) => {
    if (depth > 128 || ++nodes > 250000) throw new Error('That project is too complex');
    skipWs();
    while (s[i] === '<' && (s[i + 1] === '?' || s.startsWith('<!--', i) || s.startsWith('<!', i))) {
      if (s[i + 1] === '?') { const e = s.indexOf('?>', i); i = e < 0 ? s.length : e + 2; }
      else if (s.startsWith('<!--', i)) { const e = s.indexOf('-->', i); i = e < 0 ? s.length : e + 3; }
      else { const e = s.indexOf('>', i); i = e < 0 ? s.length : e + 1; }
      skipWs();
    }
    if (s[i] !== '<' || s[i + 1] === '/') return null;
    i++; // '<'
    const tag = readName();
    const attrs = {};
    while (i < s.length) {
      skipWs();
      if (s[i] === '>' || s.startsWith('/>', i)) break;
      const k = readName();
      if (!k) { i++; continue; }
      skipWs();
      let v = '';
      if (s[i] === '=') {
        i++; skipWs();
        const q = s[i];
        if (q === '"' || q === "'") { i++; const e = s.indexOf(q, i); v = xmlUnesc(s.slice(i, e < 0 ? s.length : e)); i = e < 0 ? s.length : e + 1; }
        else { const a = i; while (i < s.length && !/[\s\/>]/.test(s[i])) i++; v = xmlUnesc(s.slice(a, i)); }
      }
      attrs[k] = v;
    }
    if (s.startsWith('/>', i)) { i += 2; return { tag, attrs, children: [], text: '' }; }
    if (s[i] === '>') i++;
    const children = [];
    let text = '';
    while (i < s.length) {
      if (s.startsWith('</', i)) {
        const e = s.indexOf('>', i);
        i = e < 0 ? s.length : e + 1;
        break;
      }
      if (s.startsWith('<![CDATA[', i)) {
        const e = s.indexOf(']]>', i);
        text += s.slice(i + 9, e < 0 ? s.length : e);
        i = e < 0 ? s.length : e + 3;
        continue;
      }
      if (s[i] === '<') {
        if (s.startsWith('<!--', i)) { const e = s.indexOf('-->', i); i = e < 0 ? s.length : e + 3; continue; }
        if (s[i + 1] === '?') { const e = s.indexOf('?>', i); i = e < 0 ? s.length : e + 2; continue; }
        const child = parseNode(depth + 1);
        if (child) children.push(child);
        else break;
      } else {
        const next = s.indexOf('<', i);
        text += xmlUnesc(s.slice(i, next < 0 ? s.length : next));
        i = next < 0 ? s.length : next;
      }
    }
    return { tag, attrs, children, text: text.trim() };
  };
  return parseNode();
}

const child = (n, tag) => n && n.children ? n.children.find(c => c.tag === tag) || null : null;
const kids = (n, tag) => n && n.children ? n.children.filter(c => c.tag === tag) : [];
function attrNum(n, k, d = 0) {
  const raw = n?.attrs[k];
  if (!raw) return d;
  const x = Number(raw);
  if (!Number.isFinite(x) || Math.abs(x) > 1e7)
    throw new Error('Invalid project number for ' + k);
  return x;
}

// ======================================================================= level/pan helpers
// Linear gain <-> Stellate 0..100 fader (0 dB ~ 0.8 linear at level 80)
const levelToLinear = lv => r4(clamp((lv == null ? 80 : lv) / 100, 0, 1.5));
const linearToLevel = g => clamp(Math.round(g * 100 * 10) / 10, 0, 100);
// Pan: Stellate -100..100 <-> DAWproject 0..1 (0.5 center)
const panToUnit = p => r4(clamp((p || 0) / 200 + 0.5, 0, 1));
const unitToPan = u => clamp(Math.round((u - 0.5) * 200), -100, 100);

/** a tempo map of as many points as a song has room for: the least of the changes go first, and the point before one that goes takes
 * the speed that lasts as long as the two did, so what comes after is where it was. tempos: {bar, bpm, to}, in order, given up */
function thinned(tempos, most) {
  while (tempos.length > most) {
    let k = -1, least = Infinity;
    for (let i = 1; i + 1 < tempos.length; ++i) {
      const a = tempos[i - 1], b = tempos[i], long = Math.min(b.bar - a.bar, tempos[i + 1].bar - b.bar), by = Math.abs(b.bpm / a.bpm - 1) * long + (a.to === 'LINE' || b.to === 'LINE' ? 1e3 : 0);
      if (by < least) { least = by; k = i; }
    }
    const a = tempos[k - 1], b = tempos[k], x = b.bar - a.bar, y = tempos[k + 1].bar - b.bar;
    if (x + y > 0 && a.to !== 'LINE' && b.to !== 'LINE') a.bpm = r4((x + y) / (x / a.bpm + y / b.bpm));
    tempos.splice(k, 1);
  }
  return tempos;
}

// ======================================================================= exporter
/** Convert a Stellate 88 song to DAWproject XML documents + optional audio entries.
 * @param {any} song @param {{channels?:Parameters<ReturnType<typeof plugins>['project']>[0][], from?:number, to?:number, audio?:{name:string, bytes:Uint8Array, rate?:number, frames?:number, track?:number, time?:number, duration?:number}[]}} [opts] */
function toXml(song, opts = {}) {
  const Sub = root.S88SubTypes || null;
  const meter = song.meter && typeof song.meter === 'object' ? song.meter : { num: 4, den: 4 };
  const num = clamp(Math.round(meter.num) || 4, 1, 32);
  const den = [1, 2, 4, 8, 16].includes(Math.round(meter.den)) ? Math.round(meter.den) : 4;
  const bpm = bpmIn(song.bpm);
  const beatsPerBar = 4;   // (a bar of the arrangement is sixteen steps in every metre, as the notes and the tempo count it)
  const allSecs = song.sections || [];
  const totalBars = allSecs.reduce((a, x) => a + (x.bars || 4) * (x.repeat || 1), 0);
  const fromBar = opts.from != null ? Math.max(0, Math.floor(opts.from)) : 0;
  const toBar = opts.to != null ? Math.max(fromBar + 1, Math.floor(opts.to)) : Math.max(1, totalBars);
  const title = String(song.name || 'Untitled');
  const tracks = song.tracks || [];
  const audioList = opts.audio || [];
  /** @type {{name:string,data:Uint8Array,store?:boolean}[]} */
  const audioEntries = [];
  let nextId = 1;
  const id = p => p + (nextId++);

  // Build metadata.xml
  const metadataXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<MetaData>
  <Title>${xmlEsc(title)}</Title>
  <Application>STELLATE</Application>
  <Comment>Exported from STELLATE</Comment>
</MetaData>
`;

  const buses = song.buses || [];
  /** @type {string[]} */
  const busIds = buses.map(() => id('ch_bus_'));
  const masterChId = id('ch_master_');
  /** what a track or a bus sends, and where it goes @param {Bus} strip @param {number} index */
  const sendsOf = (strip,index) => {
    const list = busIds.map((_, k) => strip.sends?.[k] || 0).map((v,k) => v > 0 || opts.channels?.[index]?.lanes.has('send'+String.fromCharCode(65+k)) ?
      `\n          <Send id="${id('s_')}" destination="${busIds[k]}" type="${strip.sendPre?.[k] ? 'pre' : 'post'}"><Volume unit="linear" value="${r4(clamp(v / 100, 0, 1.5))}" /></Send>` : '').join('');
    return list ? '\n        <Sends>' + list + '\n        </Sends>' : '';
  };
  const outOf = strip => busIds[(strip.out || 0) - 1] || masterChId;

  /** @type {string[]} */
  const structure = [];
  /** @type {string[]} */
  const lanesXml = [];
  /** @type {string[]} */
  const markersXml = [];

  // Master track
  structure.push(`    <Track id="${id('tr_master_')}" name="Master" contentType="audio">
      <Channel id="${masterChId}" role="master" audioChannels="2" solo="false">
        <Mute value="false" />
        <Pan value="0.5" unit="normalized" />
        <Volume value="${r4(clamp((song.master == null ? 85 : song.master) / 100, 0, 1.5))}" unit="linear" />
      </Channel>
    </Track>`);

  // The buses
  buses.forEach((bus, k) => {
    const fed = tracks.some(t => (t.out || 0) === k + 1) || buses.some(b => (b.out || 0) === k + 1);
    structure.push(`    <Track id="${id('tr_bus_')}" name="${xmlEsc(bus.name || 'Bus ' + (k + 1))}" contentType="audio" color="${HEX_COLOR[Math.max(0, COLORS.indexOf(bus.color))]}">
      <Channel id="${busIds[k]}" role="${fed ? 'submix' : 'effect'}" audioChannels="2" destination="${outOf(bus)}" solo="${bus.solo ? 'true' : 'false'}">
        <Mute value="${bus.mute ? 'true' : 'false'}" />
        <Pan value="${panToUnit(bus.pan)}" unit="normalized" />${sendsOf(bus,tracks.length+k)}
        <Volume value="${levelToLinear(bus.level ?? 100)}" unit="linear" />
      </Channel>
    </Track>`);
  });

  // Song tracks
  tracks.forEach((tr, t) => {
    const trId = id('tr_');
    const chId = id('ch_');
    const isDrums = tr.mode === 3;
    const isAudio = tr.mode === 4;
    const colIdx = Math.max(0, COLORS.indexOf(tr.color || COLORS[t % 8]));
    const color = HEX_COLOR[colIdx >= 0 ? colIdx : (t % 8)];
    const contentType = isAudio ? 'audio' : 'notes';
    const role = 'regular';

    structure.push(`    <Track id="${trId}" name="${xmlEsc(tr.name || ('Track ' + (t + 1)))}" contentType="${contentType}" color="${color}" loaded="true">
      <Channel id="${chId}" role="${role}" audioChannels="2" destination="${outOf(tr)}" solo="${tr.solo ? 'true' : 'false'}">
        <Mute value="${tr.mute ? 'true' : 'false'}" />
        <Pan value="${panToUnit(tr.pan)}" unit="normalized" />${sendsOf(tr,t)}
        <Volume value="${levelToLinear(tr.level)}" unit="linear" />
      </Channel>
    </Track>`);

    // Clips inside arrangement range
    const clipsXml = [], clips = [];   // (clips: the sections', before they are written)
    const D = DIVS[tr.div ?? 1] || 1, { timing, onThird, rounds } = getRing(), plays = timing(song, tr, D);
    let curBar = 0;
    allSecs.forEach((sec, k) => {
      const bars = (sec.bars || 4) * (sec.repeat || 1);
      const s0 = curBar, s1 = curBar + bars;
      curBar = s1;
      if (s1 <= fromBar || s0 >= toBar) return;
      const aBar = Math.max(s0, fromBar), bBar = Math.min(s1, toBar);
      const sc = (song.scenes || []).find(x => x.id === sec.scene);
      if (t === 0 && sc && sc.name) {
        markersXml.push(`        <Marker time="${r6((aBar - fromBar) * beatsPerBar)}" name="${xmlEsc(sc.name)}" color="${HEX_COLOR[k % 8]}" />`);
      }
      const pi = sc && sc.pats ? sc.pats[t] : -1;
      const p = pi != null && pi >= 0 ? (tr.patterns || [])[pi] : null;
      if (!p) return;
      const len = Math.max(1, p.len || 16);
      const secSteps = (s1 - s0) * 16;
      const winStart = aBar * 16, winEnd = bBar * 16;
      const grown = Sub && typeof Sub.grown === 'function' ? Sub.grown(song, t, p, k) : null;
      const notes = [];
      const pushNote = (x, sOff) => {
        if (x.c === 4) return;
        const reps = Math.max(1, x.r || 1);
        for (let q = 0; q < reps; q++) {
          // (in or out by the step it is written on: an early one sounds before the section it belongs to. A roll's last is as long as the rest at least)
          if (s0 * 16 + sOff * D < winStart - 1e-6 || s0 * 16 + sOff * D >= winEnd - 1e-6) continue;
          const long = reps > 1 ? q + 1 < reps ? 0.9 / reps : Math.max(0.9 / reps, (x.l || 1) - q / reps) : x.l || 1;
          const [at, dur] = plays((sOff + (x.o || 0) / 100 + q / reps) * D, long * D, reps > 1 && !onThird((sOff + (x.o || 0) / 100) * D)), absStep = s0 * 16 + at, durSteps = Math.max(0.04, dur);
          const key = isDrums ? (36 + (Math.round(x.n) % 16)) : clamp(Math.round(x.n), 0, 127);
          const vel = r4(clamp(Math.round((x.v == null ? 100 : x.v) * (1 - q * 0.12)), 1, 127) / 127);
          notes.push({ at: absStep / 4, dur: Math.max(0.01, Math.min(durSteps, toBar * 16 - absStep) / 4), key, vel });
        }
      };
      for (const [n, b] of rounds(tr, s0 * 16 / D, len, secSteps / D)) {
        const batch = grown?.at(n) || p.notes || [];
        for (const x of batch) if (x.s < len && b + x.s >= 0 && b + x.s < secSteps / D) pushNote(x, b + x.s);
      }
      if (notes.length) clips.push({ at: aBar * beatsPerBar, len: (bBar - aBar) * beatsPerBar, notes, name: (sc && sc.name) || p.name || ('Clip ' + (k + 1)) });
    });
    for (const c of getRing().on(clips, toBar * beatsPerBar, fromBar * beatsPerBar)) {
      const cDur = r6(c.len), noteXml = c.notes.map(x => `              <Note time="${r6(x.at - c.at)}" duration="${r6(x.dur)}" channel="0" key="${x.key}" vel="${x.vel}" rel="0.5" />`);
      clipsXml.push(`          <Clip time="${r6(c.at - fromBar * beatsPerBar)}" duration="${cDur}" name="${xmlEsc(c.name)}" playStart="0" loopStart="0" loopEnd="${cDur}">
            <Notes>\n${noteXml.join('\n')}\n            </Notes>
          </Clip>`);
    }

    // Free-form clips (tr.free / tr.freeClips)
    const freeList = Array.isArray(tr.freeClips) ? tr.freeClips : Array.isArray(tr.free) ? tr.free : (tr.free && Array.isArray(tr.free.clips) ? tr.free.clips : []);
    for (const fc of freeList) {
      if (!fc || !Array.isArray(fc.notes) || !fc.notes.length) continue;
      const startStep = fc.at != null ? fc.at : (fc.bar || 0) * 16;
      const cTime = r6(Math.max(0, startStep / 4 - fromBar * beatsPerBar));
      const noteXml = fc.notes.map(x => {
        const nt = r6(Math.max(0, (x.s != null ? x.s : (x.t || 0) * 4) / 4));
        const nd = r6(Math.max(0.01, (x.l != null ? x.l : (x.d || 0.25) * 4) / 4));
        const key = isDrums ? (36 + (Math.round(x.n) % 16)) : clamp(Math.round(x.n), 0, 127);
        const vel = r4(clamp(Math.round(x.v == null ? 100 : x.v), 1, 127) / 127);
        return `              <Note time="${nt}" duration="${nd}" channel="0" key="${key}" vel="${vel}" rel="0.5" />`;
      });
      const cDur = r6(fc.len ? fc.len / 4 : Math.max(beatsPerBar, ...fc.notes.map(x => ((x.s != null ? x.s : (x.t || 0) * 4) + (x.l != null ? x.l : (x.d || 0.25) * 4)) / 4)));
      clipsXml.push(`          <Clip time="${cTime}" duration="${cDur}" name="${xmlEsc(fc.name || 'Free Clip')}" playStart="0" loopStart="0" loopEnd="${cDur}">
            <Notes>\n${noteXml.join('\n')}\n            </Notes>
          </Clip>`);
    }

    // Embedded audio references / WAV takes for this track
    for (const a of audioList.filter(x => x.track === t || (isAudio && x.track == null))) {
      const fname = 'audio/' + String(a.name || ('take-' + (t + 1) + '.wav')).replace(/^audio\//, '').replace(/[^A-Za-z0-9._ -]/g, '_');
      const durBeats = r6(a.duration != null ? a.duration : ((a.frames || 48000) / (a.rate || 48000)) * (bpm / 60));
      audioEntries.push({ name: fname, data: a.bytes, store: true });
      clipsXml.push(`          <Clip time="${r6(a.time || 0)}" duration="${durBeats}" name="${xmlEsc(a.name || fname)}" playStart="0">
            <Audio algorithm="raw" channels="2" duration="${(a.frames || 48000)/(a.rate || 48000)}" sampleRate="${a.rate || 48000}">
              <File path="${xmlEsc(fname)}" external="false" />
            </Audio>
          </Clip>`);
    }

    if (clipsXml.length) {
      lanesXml.push(`      <Lanes track="${trId}" id="${id('ln_')}">
        <Clips>\n${clipsXml.join('\n')}\n        </Clips>
      </Lanes>`);
    }
  });

  // Tempo automation points
  /** @type {string[]} */
  const tempoPts = [];
  let slowest = 20, fastest = 300;   // (what the file says its tempo may be)
  const swell = clamp(+(song.swell || 0), -50, 50) / 100, points = (Array.isArray(song.tempo) ? song.tempo : []).map(p => ({ ...p, bar: Math.round(p.bar * 16) / 16 })).sort((a, b) => a.bar - b.bar);
  if (points.length || swell) {
    /** the speed at a bar, coming to it or (after) leaving it, and how it goes on: HOLD, LINE, EARLY or LATE */
    const speed = (bar, after) => {
      const i = points.findIndex(p => after ? p.bar > bar + 1e-9 : p.bar >= bar - 1e-9), a = points[(i < 0 ? points.length : i) - 1], b = i < 0 ? null : points[i];
      if (!a) return { bpm, to: 'HOLD', said: 'HOLD' };   // (before the first point, the song's own)
      const to = b ? a.to || 'HOLD' : 'HOLD', x = b ? (bar - a.bar) / (b.bar - a.bar) : 0, bent = to === 'HOLD' ? 0 : to === 'LATE' ? x * x : to === 'EARLY' ? x * (2 - x) : x;
      return { bpm: b ? a.bpm + (b.bpm - a.bpm) * bent : a.bpm, to, said: a.to || 'HOLD' };
    };
    // a file has steps and straight lines: a bend, or a swell within the bar, goes in as steps, a sixteenth each. Each has the speed
    // that lasts what the engine takes over that sixteenth, so that every one after it is where it is heard (Tempo.cpp's integral).
    // A swell may go faster than a song's own tempo can be said to: it is written so, and the file says how fast it goes
    const GX = [0.046910077030668, 0.23076534494715845, 0.5, 0.7692346550528415, 0.953089922969332], GW = [0.11846344252809454, 0.23931433524968324, 0.28444444444444444, 0.23931433524968324, 0.11846344252809454];
    const lasting = bar => 1 / GX.reduce((t, x, i) => t + GW[i] / speed(bar + x / 16, true).bpm * (1 - swell * Math.sin(2 * Math.PI * (bar + x / 16))), 0);
    const bent = bar => swell || ['LATE', 'EARLY'].includes(speed(bar, true).to), at = new Set([fromBar, toBar, ...points.map(p => p.bar)]);
    for (let s = fromBar * 16; s < toBar * 16; ++s) if (bent(s / 16)) at.add(s / 16).add((s + 1) / 16);
    const write = (bar, value, line) => { slowest = Math.min(slowest, Math.floor(value)); fastest = Math.max(fastest, Math.ceil(value)); tempoPts.push(`          <RealPoint time="${r6((bar - fromBar) * beatsPerBar)}" value="${r6(value)}" interpolation="${line ? 'linear' : 'hold'}" />`); };
    let line = false, bending = false;   // (how the last point goes on)
    for (const bar of [...at].filter(x => x >= fromBar && x <= toBar).sort((a, b) => a - b)) {
      const into = speed(bar, false), away = speed(bar, true), bends = !!bent(bar), slopes = !bends && away.to !== 'HOLD', last = bar >= toBar;
      if (line && (last || bends || Math.abs(into.bpm - away.bpm) > 1e-6)) write(bar, into.bpm, true);   // (a slope needs its far end)
      if (!last && bends) write(bar, lasting(bar), false);
      else if (!last && (bar === fromBar || slopes || line || bending || Math.abs(into.bpm - away.bpm) > 1e-6)) write(bar, away.bpm, slopes || away.said !== 'HOLD');
      line = slopes; bending = bends;
    }
  }
  if (!tempoPts.length) tempoPts.push(`          <RealPoint time="0" value="${r4(bpm)}" interpolation="hold" />`);

  // Structure begins with master, then returns, then the song tracks.
  for (const [i,channel] of (opts.channels || []).entries()) {
    const k = 1 + (i<tracks.length ? buses.length+i : i-tracks.length);
    const xml = String(structure[k]), track = /<Track id="([^"]+)"/.exec(xml)?.[1];
    if (track) structure[k]=plugins().project(channel,track,xml,lanesXml,audioEntries,busIds);
  }
  const tempoId=id('tp_'), meterId=id('ts_');
  const projectXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Project version="1.0">
  <Application name="STELLATE" version="1.0" />
  <Transport>
    <Tempo id="${tempoId}" unit="bpm" value="${r4(bpm)}" min="${slowest}" max="${fastest}" />
    <TimeSignature id="${meterId}" numerator="${num}" denominator="${den}" />
  </Transport>
  <Structure>
${structure.join('\n')}
  </Structure>
  <Arrangement id="${id('arr_')}">
    <Lanes id="${id('lanes_')}" timeUnit="beats">
${lanesXml.join('\n')}
    </Lanes>
${markersXml.length ? '    <Markers>\n' + markersXml.join('\n') + '\n    </Markers>\n' : ''}    <TempoAutomation id="${id('ta_')}" unit="bpm">
      <Target parameter="${tempoId}" />
${tempoPts.join('\n')}
    </TempoAutomation>
    <TimeSignatureAutomation id="${id('tsa_')}">
      <Target parameter="${meterId}" />
      <TimeSignaturePoint time="0" numerator="${num}" denominator="${den}" />
    </TimeSignatureAutomation>
  </Arrangement>
  <Scenes />
</Project>
`;
  return { metadataXml, projectXml, audioEntries, name: title.replace(/[\/\\:*?"<>|]/g, ' ').trim() + '.dawproject' };
}

// Keep the grid alongside the standard arrangement. Other hosts can
// ignore this entry. Only restore strips that survived the conversion.
const gridFile='stellate/grids.json';
/** @param {Song} song */
function gridEntries(song) {
  const M=root.S88 || require('../../model.js');
  /** @type {Array<{ t?: number; g?: number; pad?: number } & LabGrid>} */
  const grids=[];
  /** @param {{ inserts?: Insert[]; joins?: LabJoin[] } | null | undefined} strip @param {{ t?: number; g?: number; pad?: number }} at */
  const save=(strip,at)=>{
    if (strip?.inserts?.length) grids.push({...at,...M.gridOf(strip)});
  };
  save(song.mix,{g:-1});
  song.buses?.forEach((bus,g)=>save(bus,{g}));
  song.tracks?.forEach((track,t)=>{
    save(track,{t});
    track.kit?.forEach((pad,p)=>save(pad?.strip,{t,pad:p}));
  });
  return grids.length ? [{name:gridFile,data:JSON.stringify(grids)}] : [];
}
/** @param {{ tracks?: { name:string, kit?: Track["kit"] }[], mix?: object, buses?: object[] }} song @param {unknown} grids */
function restoreGrids(song,grids) {
  const M=root.S88 || require('../../model.js');
  if (!Array.isArray(grids)) return;
  for (const entry of grids) {
    if (M.gridError(entry)) continue;
    const {t,g,pad,inserts,joins}=entry;
    if (![t,g,pad].every(v=>v==null || Number.isInteger(v))) continue;
    const track=t != null ? song.tracks?.[t] : undefined;
    const strip=g===-1 ? (song.mix ||= {}) : g!=null ? song.buses?.[g] :
      pad==null ? track : track?.kit?.[pad] && (track.kit[pad].strip ||= {});
    // The project carries the grid without its rack instrument. Restored
    // effects belong to the strip and must survive its next instrument.
    if (strip) Object.assign(strip,{inserts:inserts.map((/** @type {Insert} */ x)=>{
      const effect=M.insert(x);
      delete effect.rack;
      return effect;
    }),joins});
  }
}

/** Export a Stellate 88 song as a `.dawproject` ZIP archive (Uint8Array).
 * @param {any} song @param {any} [opts] */
async function exportProject(song, opts = {}) {
  const Z = getZip();
  if (!Z) throw new Error('S88Zip is not loaded');
  const prepared=await plugins().prepare(song,opts);
  const {entries,...result}=archiveParts(song,opts,prepared,Z);
  return {...result,bytes:await Z.writeAsync(entries),entries:entries.map(e=>e.name)};
}

/** Synchronous export with stored ZIP and pre-rendered audio. */
function exportProjectSync(song, opts = {}) {
  const Z=getZip();
  if (!Z) throw new Error('S88Zip is not loaded');
  const {entries,...result}=archiveParts(song,opts,plugins().prepareSync(song,opts),Z);
  return {...result,bytes:Z.write(entries),entries:entries.map(e=>e.name)};
}

/** @param {Song} song @param {{from?:number,to?:number}} opts
 * @param {ReturnType<typeof import('./plugins.js').prepareSync>} prepared @param {NonNullable<ReturnType<typeof getZip>>} Z */
function archiveParts(song,opts,prepared,Z) {
  if (prepared.mode==='native') prepared.left.push('This format leaves instrument and effect choices to the receiving program.');
  const { metadataXml, projectXml, audioEntries, name } = toXml({...song,tempo:prepared.tempo,tracks:prepared.tracks,buses:prepared.buses}, {...opts,...prepared});
  const entries = [
    { name: 'metadata.xml', data: metadataXml },
    { name: 'project.xml', data: projectXml },
    ...gridEntries(song),
    ...audioEntries,
  ];
  // A full unedited export can also recover document-only details (pattern
  // sharing, notation, inactive layers). Never overwrite later host edits.
  if (prepared.mode==='plugins' && !opts.from && (opts.to==null || opts.to===song.sections?.reduce((/** @type {number} */ n,/** @type {Section} */ s)=>n+(s.bars||4)*(s.repeat||1),0)) &&
      song.tracks.every((/** @type {Track} */ tr)=>tr.patch || tr.kit || tr.mode===4)) {
    const data=JSON.stringify({song,xml:Z.crc32(new TextEncoder().encode(projectXml)),
      states:audioEntries.filter((/** @type {{name:string}} */ e)=>e.name.startsWith('plugins/')).map((/** @type {{name:string,data:Uint8Array}} */ e)=>[e.name,Z.crc32(e.data)])});
    if (new TextEncoder().encode(data).length<=32<<20) entries.push({name:'stellate/source.json',data});
    else prepared.left.push('The source song exceeds 32 MiB. Import will use the set and device states.');
  }
  if (prepared.left.length) entries.push({name:'Report.txt',data:prepared.left.join('\n')});
  return { name, left:prepared.left, metadataXml, projectXml, entries };
}

// ======================================================================= importer
function parseProjectXml(projectXml, metadataXml = '') {
  const proj = parseXml(projectXml);
  if (!proj || proj.tag !== 'Project') throw new Error('Invalid DAWproject: missing <Project> root');
  const meta = metadataXml ? parseXml(metadataXml) : null;
  const titleNode = meta ? child(meta, 'Title') : null;
  const name = (titleNode && titleNode.text) || 'Imported';

  const trans = child(proj, 'Transport');
  const tp = trans ? child(trans, 'Tempo') : null;
  const ts = trans ? child(trans, 'TimeSignature') : null;
  const bpm = bpmIn(attrNum(tp, 'value', 120));
  const num = clamp(Math.round(attrNum(ts, 'numerator', 4)), 1, 32);
  const denRaw = Math.round(attrNum(ts, 'denominator', 4));
  const den = [1, 2, 4, 8, 16].includes(denRaw) ? denRaw : 4;
  const beatsPerBar = 4;   // (a bar of the arrangement is sixteen steps in every metre, as the notes and the tempo count it)

  const arr = child(proj, 'Arrangement');
  const rootLanes = arr ? child(arr, 'Lanes') : null;
  const ta = child(arr,'TempoAutomation') || child(rootLanes,'TempoAutomation');
  const tempos = kids(ta, 'RealPoint').map(p => ({
    bar: r4(attrNum(p, 'time', 0) / beatsPerBar),
    bpm: bpmIn(attrNum(p, 'value', bpm)),
    to: p.attrs.interpolation === 'linear' ? 'LINE' : 'HOLD',
  })).sort((a, b) => a.bar - b.bar);

  const markersNode = child(arr,'Markers') || child(rootLanes,'Markers');
  const markers = kids(markersNode, 'Marker').map(m => ({
    time: attrNum(m, 'time', 0),
    name: String(m.attrs.name || 'Section').slice(0, 24),
  })).sort((a, b) => a.time - b.time);

  // Structure: map channel IDs & track IDs
  const struct = child(proj, 'Structure');
  const rawTracks = kids(struct, 'Track');
  const sendChannels = [];
  const regularTracks = [];
  let master=85;
  for (const t of rawTracks) {
    const ch = child(t, 'Channel');
    const role = (ch && ch.attrs.role) || t.attrs.role || 'regular';
    if (role === 'master') {
      master=linearToLevel(attrNum(child(ch,'Volume'),'value',.85));
      continue;
    }
    if ((role === 'effect' || role === 'submix') && sendChannels.length < 16) { sendChannels.push({ track: t, ch }); continue; }
    regularTracks.push({ track: t, ch });
  }
  const sendIndexById = new Map();
  sendChannels.forEach((sc, i) => { if (sc.ch && sc.ch.attrs.id) sendIndexById.set(sc.ch.attrs.id, i); });

  // Collect clips per track ID
  const clipsByTrackId = new Map();
  const walkLanes = node => {
    if (!node) return;
    for (const ln of kids(node, 'Lanes')) {
      const tid = ln.attrs.track;
      if (tid) {
        const list = clipsByTrackId.get(tid) || [];
        const clipsEl = child(ln, 'Clips');
        for (const c of kids(clipsEl, 'Clip')) list.push(c);
        clipsByTrackId.set(tid, list);
      }
      walkLanes(ln);
    }
  };
  walkLanes(rootLanes);

  const sendsIn = el => {
    const sends = sendChannels.map(() => 0), sendPre = sends.slice();
    for (const s of kids(el, 'Send')) {
      const k = sendIndexById.get(s.attrs.destination);
      if (k != null) { sends[k] = clamp(Math.round(attrNum(child(s,'Volume'),'value',attrNum(s, 'volume', 0)) * 100), 0, 100); sendPre[k] = s.attrs.type === 'pre' ? 1 : 0; }
    }
    return { sends, sendPre };
  };
  // Collect all note & audio events, determine song length in bars
  let maxBeat = beatsPerBar * 4;
  const parsedTracks = regularTracks.slice(0, 16).map(({ track, ch }, i) => {
    const tid = track.attrs.id || '';
    const volEl = ch ? child(ch, 'Volume') : null;
    const panEl = ch ? child(ch, 'Pan') : null;
    const muteEl = ch ? child(ch, 'Mute') : null;
    const sendsEl = ch ? child(ch, 'Sends') : null;
    const { sends, sendPre } = sendsIn(sendsEl), out = (sendIndexById.get(ch?.attrs.destination) ?? -1) + 1;
    const rawClips = clipsByTrackId.get(tid) || [];
    const notes = [];
    const audioRefs = [];
    for (const c of rawClips) {
      const cTime = attrNum(c, 'time', 0);
      const cDur = attrNum(c, 'duration', beatsPerBar);
      maxBeat = Math.max(maxBeat, cTime + cDur);
      const notesEl = child(c, 'Notes');
      if (notesEl) {
        for (const n of kids(notesEl, 'Note')) {
          const nt = cTime + attrNum(n, 'time', 0);
          const nd = Math.max(0.05, attrNum(n, 'duration', 0.25));
          const key = clamp(Math.round(attrNum(n, 'key', 60)), 0, 127);
          const vel = clamp(Math.round(attrNum(n, 'vel', 0.8) * 127), 1, 127);
          notes.push({ t: nt, d: nd, n: key, v: vel });
          maxBeat = Math.max(maxBeat, nt + nd);
        }
      }
      const audioEl = child(c, 'Audio');
      if (audioEl) {
        const fileEl = child(audioEl, 'File');
        audioRefs.push({ time: cTime, duration: cDur, path: (fileEl && fileEl.attrs.path) || '', name: c.attrs.name || 'Audio' });
      }
    }
    notes.sort((a, b) => a.t - b.t || a.n - b.n);
    const tName = String(track.attrs.name || ('Track ' + (i + 1))).slice(0, 24);
    const isDrums = /drum|kit|perc/i.test(tName) || (notes.length > 0 && notes.every(x => x.n >= 35 && x.n <= 52) && /bd|sd|kick|snare|hat|drum|perc/i.test(tName));
    return {
      name: tName,
      color: COLORS[i % 8],
      level: linearToLevel(attrNum(volEl, 'value', 0.8)),
      pan: unitToPan(attrNum(panEl, 'value', 0.5)),
      mute: muteEl ? (muteEl.attrs.value === 'true' ? 1 : 0) : 0,
      solo: ch ? (ch.attrs.solo === 'true' ? 1 : 0) : 0,
      sends, sendPre, out,
      contentType: track.attrs.contentType || (audioRefs.length && !notes.length ? 'audio' : 'notes'),
      isDrums,
      notes,
      audioRefs,
    };
  });

  // Partition into scenes/sections using markers (or 4-bar blocks)
  const totalBars = Math.max(1, Math.ceil(maxBeat / beatsPerBar - 1e-6));
  if (totalBars > 4096 || markers.length > 4096) throw new Error('That project is too long');
  const cuts = [0];
  for (const m of markers) {
    const b = Math.round(m.time / beatsPerBar);
    if (b > cuts[cuts.length - 1] && b < totalBars) cuts.push(b);
  }
  cuts.push(totalBars);
  // Ensure no single section exceeds 16 bars (256 steps)
  const win = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    let a = cuts[i];
    const end = cuts[i + 1];
    const mk = markers.find(m => Math.round(m.time / beatsPerBar) === a);
    let idx = 0;
    while (a < end) {
      const b = Math.min(end, a + 16);
      win.push({ a, b, name: mk ? (idx ? mk.name.slice(0, 21) + ' ' + (idx + 1) : mk.name) : ('Bars ' + (a + 1) + '-' + b) });
      a = b; idx++;
    }
  }

  const tracksOut = parsedTracks.map((pt, i) => {
    const pats = [];
    const grid = [];
    for (const w of win) {
      const aBeat = w.a * beatsPerBar, bBeat = w.b * beatsPerBar;
      const len = Math.max(16, Math.round((w.b - w.a) * 16));
      const pNotes = pt.notes
        .filter(n => n.t >= aBeat - 1e-5 && n.t < bBeat - 1e-5)
        .map(n => {
          const st = (n.t - aBeat) * 4;
          const s = clamp(Math.round(st), 0, len - 1);
          const o = Math.round((st - s) * 10000) / 100;
          const pitch = pt.isDrums ? clamp(n.n - 36, 0, 15) : n.n;
          return { s, n: pitch, l: r4(clamp(n.d * 4, 0.05, 256)), v: n.v, ...(o ? { o } : {}) };
        });
      if (!pNotes.length) { grid.push(-1); continue; }
      const idx = pats.length;
      if (idx < 64) { pats.push({ name: w.name.slice(0, 24), len, notes: pNotes }); grid.push(idx); }
      else grid.push(-1);
    }
    return {
      name: pt.name,
      color: pt.color,
      mode: pt.audioRefs.length && !pt.notes.length ? 4 : pt.isDrums ? 3 : 0,
      level: pt.level,
      pan: pt.pan,
      mute: pt.mute,
      solo: pt.solo,
      sends: pt.sends,
      ...(pt.sendPre.some(Boolean) ? { sendPre: pt.sendPre } : {}),
      ...(pt.out ? { out: pt.out } : {}),
      follow: 'OFF',
      div: 1,
      patterns: pats.length ? pats : [{ name: 'A', len: 16, notes: [] }],
      _grid: grid,
      _notesCount: pt.notes.length,
      _audioRefs: pt.audioRefs,
    };
  });

  const scenes = win.map((w, k) => ({
    id: 's' + (k + 1),
    name: w.name.slice(0, 24),
    color: COLORS[k % 8],
    pats: tracksOut.map(t => t._grid[k] == null ? -1 : t._grid[k]),
  }));
  const sections = win.map((w, k) => ({ scene: 's' + (k + 1), bars: Math.max(1, w.b - w.a), repeat: 1 }));
  const audioRefs = tracksOut.flatMap((t, i) => t._audioRefs.map(a => ({ ...a, track: i })));
  const cleanTracks = tracksOut.map(({ _grid, _notesCount, _audioRefs, ...rest }) => rest);

  // a bus named for an effect opens with the Lab that makes it
  const LAB_FOR = /** @type {[RegExp, string][]} */ ([[/VERB|HALL|PLATE|ROOM|GATED/, 'VERBLAB'], [/ECHO|DELAY|PING-PONG/, 'DELAYLAB'],
    [/ENSEMBLE|CHORUS|FLANGER|PHASER|MODLAB/, 'MODLAB'], [/CRUSHER|DRIVE|FUZZ/, 'FUZZLAB']]);
  const buses = sendChannels.map((sc, k) => {
    const title = String(sc.track.attrs.name || 'Bus ' + (k + 1)), lab = LAB_FOR.find(([name]) => name.test(title.toUpperCase()))?.[1], part = tag => sc.ch ? child(sc.ch, tag) : null;
    return {
      name: title.slice(0, 24), level: linearToLevel(attrNum(part('Volume'), 'value', 1)), pan: unitToPan(attrNum(part('Pan'), 'value', 0.5)),
      mute: part('Mute')?.attrs.value === 'true' ? 1 : 0, solo: sc.ch?.attrs.solo === 'true' ? 1 : 0, out: (sendIndexById.get(sc.ch?.attrs.destination) ?? -1) + 1,
      ...sendsIn(part('Sends')), inserts: lab ? [{ ...(root.S88 || require('../../model.js')).insert({ type: lab }), on: 1, mix: 100 }] : [],
    };
  });

  const song = {
    name: name.slice(0, 24),
    master,
    bpm: tempos.length && tempos[0].bar === 0 ? tempos[0].bpm : bpm,
    key: 0,
    scale: 'MAJOR',
    meter: { num, den },
    ...(tempos.length > 1 ? { tempo: thinned(tempos, 256) } : {}),
    v: 5,
    buses,
    tracks: cleanTracks.length ? cleanTracks : [{ name: 'Track 1', color: 'ORANGE', mode: 0, level: 80, pan: 0, sends: [], patterns: [{ name: 'A', len: 16, notes: [] }] }],
    scenes: scenes.length ? scenes : [{ id: 's1', name: 'A', color: 'ORANGE', pats: [0] }],
    sections: sections.length ? sections : [{ scene: 's1', bars: 4, repeat: 1 }],
  };

  const report = {
    name: song.name,
    bars: totalBars,
    sections: sections.length,
    notes: tracksOut.reduce((a, t) => a + t._notesCount, 0),
    parts: tracksOut.map(t => ({ name: t.name, sound: t.mode === 4 ? 'Audio' : t.mode === 3 ? 'Drum kit' : 'Synth', notes: t._notesCount })),
    left: audioRefs.length ? [audioRefs.length + ' audio clip reference(s) found in .dawproject'] : [],
  };
  return { song, report, audioRefs };
}

/** Import a `.dawproject` archive (async, supports deflate-raw & stored ZIPs).
 * @param {Uint8Array|ArrayBuffer} bytes */
async function importProject(bytes) {
  const Z = getZip();
  if (!Z) throw new Error('S88Zip is not loaded');
  const archive = Z.open(bytes);
  const {files} = archive;
  const pBytes = await archive.get('project.xml', 32 << 20);
  if (!pBytes) throw new Error('Not a valid DAWproject archive (missing project.xml)');
  const dec = new TextDecoder();
  const projectXml = dec.decode(pBytes);
  const mBytes = await archive.get('metadata.xml', 1 << 20);
  const metadataXml = mBytes ? dec.decode(mBytes) : '';
  const { song, report, audioRefs } = parseProjectXml(projectXml, metadataXml);
  const saved=await archive.get(gridFile,4<<20);
  if (saved) restoreGrids(song,JSON.parse(dec.decode(saved)));
  const audioFiles = [];
  for (const ref of audioRefs) {
    const b = await archive.get(ref.path);
    if (b) audioFiles.push({ ...ref, bytes: b });
  }
  await plugins().restore(parseXml(projectXml),song,archive.get);
  const schema = root.S88Schema || require('../doc/schema.js');
  const source=await archive.get('stellate/source.json',32<<20);
  if (source) {
    const saved=JSON.parse(dec.decode(source));
    if (saved.xml===Z.crc32(pBytes) &&
        saved.states.every((/** @type {[string,number]} */ [key,crc])=>Z.crc32(files.get(key) || new Uint8Array())===crc && files.has(key))) {
      // Keep the exact source for interchange, including omitted defaults.
      schema.readSong(saved.song);
      return {song:plugins().restoreOwnership(saved.song),report,audioFiles,files};
    }
  }
  plugins().restoreOwnership(song);
  const filled = schema.readSong(song);
  return { song: filled, report, audioFiles, files };
}

const isDawProject = file => /\.dawproject$/i.test((file && file.name) || '') || /dawproject/i.test((file && file.type) || '');

const api = {
  parseXml,
  toXml,
  exportProject,
  exportProjectSync,
  parseProjectXml,
  importProject,
  isDawProject,
};
root.S88DawProject = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

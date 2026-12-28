// The mixer folded round the listening section. All dimensions in cm on the sloping plate.
(function (W) {
'use strict';
const M = W.S88, stands = W.S88Tabletop.stands, mixer = (W.parent || W).S88DawTracks;
const red = '#ef5741', gold = '#ffb443', green = '#52d8a3', milk = '#fff7dd';
const colours = [gold, green, '#d890cc', '#8edee5', red, '#bcb7ef'];
const level = at => mixer.meterOf(mixer.peak(at));
const label = (v, n = 8) => String(v || '').toUpperCase().slice(0, n);
const eq = [
  ['high', 'Hi', red], ['highF', 'Hz', red, M.eqHighHz],
  ['mid2', 'Mid 2', gold], ['mid2F', 'Hz', gold, M.eqMidHz],
  ['mid', 'Mid 1', green], ['midF', 'Hz', green, M.eqMidHz],
  ['low', 'Lo', '#94cde5'], ['lowF', 'Hz', '#94cde5', M.eqLowHz],
  ['midQ', 'Q 1', green, M.eqQ], ['mid2Q', 'Q 2', gold, M.eqQ],
  ['cut', 'Lo cut', milk, M.eqCutHz], ['top', 'Hi cut', milk, M.eqTopHz]
];
const defaults = { ...M.EQ_DEFAULTS(), ...M.EQ_MORE() };
function board(cabinet, wide, pose) {
  const plates = [], controls = [], words = [], bars = [], lamps = [];
  function add(kind, x, z, r, cap, label, command, args, value, def, more) {
    const key = command + JSON.stringify(args);
    controls.push({ kind, x, z, r, cap, label, key, command, args, min: 0,
      max: 100, step: .01, value: value ?? def, def, ...more });
  }
  return { cabinet, wide, pose, plates, controls, words, bars, lamps,
    plate: (...q) => plates.push(q), word: (...q) => words.push(q),
    knob: (...q) => add('knob', ...q),
    button(x, z, r, cap, label, command, args, on, more) {
      add('switch', x, z, r, cap, label, command, args, +!!on, 0,
        { max: 1, names: ['Off', 'On'], ...more });
    },
    fader(x, z, cap, command, args, value, def) {
      add('slider', x, z, .82, cap, 'Level', command, args, value, def,
        { travel: 13, up: mixer.toUp, down: mixer.toLevel, format: mixer.dbText });
    }
  };
}
function tone(p, strip, x, z, space) {
  const { q, cmd, at } = strip;
  for (const [i, [band, name, cap, scale]] of eq.entries()) {
    if (cmd === 'bus' && !['cut', 'low', 'mid', 'midF', 'high'].includes(band)) continue;
    const cut = cmd === 'track' && band === 'cut', args = cut ? at : { ...at, band };
    const format = v => !scale ? +M.eqDb(v).toFixed(1) + ' dB'
      : scale === M.eqQ ? scale(v).toFixed(2) : v || band.endsWith('F') ? Math.round(scale(v)) + ' Hz' : 'Off';
    p.knob(x + (i % 2 ? .93 : -.93), z + (i >> 1) * space, .69, cap,
      name, cmd + (cut ? '.eqCut' : '.eq'), args, q.eq?.[band], defaults[band],
      { max: 127, step: cut || cmd === 'bus' ? 1 : .1, format });
  }
}
function inserts(p, q, at, x, z, width) {
  const list = (q.inserts || []).map((fx,slot) => ({ fx,slot }))
    .filter(({ fx }) => fx && fx.type !== 'OFF');
  const cols = width > 4 ? 4 : 2;
  const depth = Math.max(2, Math.ceil(list.length / cols));
  const r = Math.min(.6, 2.7 / depth);
  list.forEach(({ fx,slot }, i) => {
    const name = fx.type.replace(/LAB$/, ''), args = { ...at,slot };
    const cx = x + width * ((i % cols + .5) / cols - .5);
    const cz = z + (i / cols | 0) * 7 / depth;
    p.button(cx, cz, r, green, name, 'insert.bypass', args, fx.on !== 0,
      { legend:label(name,5) });
    if (depth <= 2) p.knob(cx,cz+1.92,.56,milk,'Mix','insert.mix',args,
      fx.mix,M.insert({ type:fx.type }).mix,{ step:1,unit:'%' });
  });
}
function channel(p, strip, x, i, song, step) {
  const buses = song.buses || [];
  const bus = strip.cmd === 'bus', { cmd, q, at } = strip;
  const number = bus ? 'B' + (at.g + 1) : String(i + 1).padStart(2, '0');
  const hot = () => level(bus ? 'bus' + at.g : String(at.t));
  p.plate(x, -4, 3.93, 32.6, bus ? '#6e7272' : i % 8 < 4 ? '#788087' : '#727980');
  p.plate(x, 23, 3.83, 21.6, bus ? '#535456' : '#5a636b');
  p.plate(x, -26, 3.9, 11.35, '#454a50');
  p.bars.push({ x, z: 0, w: 1.1, h: 13, hot, bridge: true, number },
    { x: x + 1.34, z: 24, w: .34, h: 13, hot });
  const read = bus ? () => W.S88App.U.mix.sel?.g === at.g : () => W.S88App.U.track === at.t;
  p.button(x,32.82,.66,milk,q.name || number,cmd+'.select',at,read(),{
    legend:number+' '+label(q.name),strip:true,action:true,read
  });
  p.fader(x - .2, 24, bus ? gold : milk, cmd + '.level', at, q.level, bus ? 100 : 80);
  p.button(x - 1.22, 14.8, .52, red, 'Mute', cmd + '.mute', at, q.mute);
  p.button(x, 14.8, .52, gold, 'Solo', cmd + '.solo', at, q.solo);
  if (!bus && !q.free && !q.freeze)
    p.button(x + 1.22, 14.8, .52, red, 'Arm', 'io.track.arm', at, q.arm);
  p.knob(x - .93, 11, .8, milk, 'Pan', cmd + '.pan', at, q.pan, 0, { min: -100, step: 1 });
  if (!bus) p.knob(x + .93, 11, .8, milk, 'Width', 'track.width', at, q.width, 100,
    { max: 200, step: 1, unit: '%' });
  else p.knob(x + .93, 11, .8, gold, 'VCA', 'bus.vca', at, q.vca, 100, { max:200 });
  const rows = Math.max(1, Math.ceil(buses.length / 2));
  buses.forEach((b, k) => {
    if (bus && W.S88App.busReaches(song, k, at.g)) return;
    const cx = x + (k % 2 ? .92 : -.92), cz = 7.7 - (k >> 1) * step;
    const cap = /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : colours[k % colours.length], dest = { ...at, k };
    p.knob(cx, cz, .65, cap, b.name || 'Bus '+(k+1), cmd + '.send', dest, q.sends?.[k], 0,
      { legend: 'B' + (k + 1), format: mixer.dbText });
    if (step >= 3.5) p.button(cx, cz - 1.36, .33, gold, 'Pre', cmd + '.sendPre',
      dest, q.sendPre?.[k], { side: true });
  });
  const gap = Math.min(4.3,(26 - (rows-1)*step) / 6);
  tone(p, strip, x, -18.5, gap);
  p.button(x + .94, -29.6, .65, gold, 'EQ', cmd + '.eqOn', at,
    (q.eq || !bus) && q.eq?.on !== 0);
  if (!buses.some((b,k) => !bus || !W.S88App.busReaches(song,k,at.g)))
    p.word('MIX',x-.94,-29.6,.42,1.6);
  else p.knob(x - .94, -29.6, .67, milk, 'Out', cmd + '.out', at, q.out, 0,
    { names: ['Master', ...buses.map(b => b.name)], max: buses.length, step: 1,
      legend: q.out ? 'Out '+q.out : 'Out M' });
  inserts(p, q, at, x, -26, 3.7);
}
function centre(p, s) {
  const q = s.mix || {}, rest = M.MIX_DEFAULTS();
  p.plate(0, -31, 19.6, 1.8, '#363d43');
  p.plate(0, -10, 18.7, 40, '#566066');
  p.plate(0, 22, 4.8, 23, '#737779');
  p.word('DESK', 0, -27.9, 2, 13);
  p.word('STEREO BUS', 0, -24.9, .64, 14);
  inserts(p, q, { g: -1 }, 0, -22, 16);
  tone(p, { q, cmd: 'mix', at: {} }, -6.8, -15, 3.1);
  p.button(-6.8, 5, 1, green, 'EQ', 'mix.eqOn', {}, q.eq?.on !== 0);
  const dials = [['gain','Gain',-24,24], ['width','Width',0,200], ['monoHz','Bass Hz',40,300],
    ['glue','Glue'], ['tape','Tape'], ['ceiling','Ceiling',-12,0]];
  dials.forEach(([key, name, min = 0, max = 100], j) =>
    p.knob(-2.5 + j % 3 * 4.8, -14 + 5 * (j / 3 | 0),
      1.44, colours[j], name, 'mix.' + key, {}, q[key], rest[key], { min, max }));
  ['monoBass','comp','limiter','dither','summing','bus'].forEach((key, j) => {
    const field = key === 'summing' ? 'consoleOn' : key;
    p.button(-2.5 + j % 3 * 4.8, -3 + (j / 3 | 0) * 6, 1, j < 3 ? green : gold,
      ['Bass','Match','Limit','Dither','Sum','Comp'][j], 'mix.' + key, {}, q[field] ?? rest[field]);
  });
  p.fader(0, 24, red, 'song.master', {}, s.master, 85);
  p.word('MASTER', 0, 33, .7, 4);
  for (const v of [0,1]) {
    const read = () => (W.S88App?.U.mix.ab?.cur ?? 1) === v;
    p.button(v ? 3 : -3,7.1,1.08,gold,'AB'[v],'mix.ab',{ v },read(),{ action:true,read });
  }
  p.word('LISTEN', -6, 12, .82, 6);
  p.button(-6, 16, 1.55, gold, 'Mono', 'mix.mono', {}, M.monoMonitor, { read:() => M.monoMonitor });
  p.button(-6, 22, 1.55, green, 'PDC', 'mix.pdc', {}, M.pdc !== false, { read:() => M.pdc !== false });
  p.knob(-6, 29, 2.2, milk, 'Drive', 'mix.summingDrive', {}, q.consoleDrive, 0);
  for (const [j, name] of ['left', 'right'].entries()) {
    const hot = () => level(name);
    p.bars.push({ x: j ? 1.65 : -1.65, z: 24, w: .45, h: 14, hot },
      { x: j ? 4.8 : -4.8, z: 0, needle: true, bridge: true, hot, number: j ? 'R' : 'L' });
  }
  p.word('LUFS', 6, 12, .8, 5);
  for (const [j, name] of ['M','S','I'].entries()) {
    const x = 4 + j * 2;
    p.bars.push({ x, z: 22, w: 1, h: 16,
      hot: () => 1 + (M.status?.mix?.['lufs' + name] ?? -100) / 48 });
    p.word(name, x, 31.5, .7, 1);
  }
}
function panel(s) {
  const buses = s.buses || [], wide = stands.deskWidth(s);
  const p = board('desk', wide, { y: 79, z: 0, roll: .15 });
  const strips = s.tracks.map((q, t) => ({ q, cmd: 'track', at: { t } }))
    .concat(buses.map((q, g) => ({ q, cmd: 'bus', at: { g } }))).slice(0, 48);
  const mid = Math.ceil(strips.length / 2), step = Math.min(4.1, 15.2 / Math.ceil(buses.length / 2));
  p.strips = strips.map((strip, i) => {
    const x = (i - mid) * 4 + (i < mid ? -8 : 12);
    channel(p, strip, x, i, s, step);
    return { x, at: strip.at };
  });
  centre(p, s);
  for (const q of p.controls) {
    const { t,g,slot,k,band } = q.args, field = q.command.split('.')[1];
    const at = t != null ? 'tracks.'+t : g >= 0 ? 'buses.'+g : 'mix';
    q.path = q.command === 'mix.summingDrive' ? 'mix.consoleDrive' :
      q.command === 'song.master' ? 'master' : at + '.' +
      (slot != null ? 'inserts.'+slot+'.'+field : field === 'send' ? 'sends.'+k :
        band ? 'eq.'+band : field === 'eqCut' ? 'eq.cut' : field);
  }
  return p;
}

// The table keeps only the place and socket. Keep a face until its song
// changes. No clock of our own, even for the lights.
const laid = new Map(), focus = new Map();
function look(kind) {
  const machine = kind === 'machine';
  return { front:true, ends:{ in:[],out:[] }, shapes:W.S88ConsoleLook.shapes,
    more:W.S88ConsoleLook.more,
    near(t) {
      if (machine) return { at:[0,91,25],wide:73,high:137,down:12,from:0 };
      const [x,z] = focus.get(t.slot) || [laid.get(t.slot)?.strips?.[0]?.x || 0,23];
      const aim = z => [x,79-Math.sin(.15)*z,Math.cos(.15)*z];
      return { at:aim(Math.min(5,Math.max(-5,z))),wide:40,high:62,from:0,down:76,lean:Math.PI/2-.15,
        phone:{ at:aim(z > 13 ? 23.7 : z),wide:9.4,high:20.2 } };
    },
    draw(P,t) {
      const s = M.song, keep = t.keep || {};
      if (keep.song !== s || keep.insert !== t.insert || !keep.body) {
        const lab = machine && stands.labs(s).find(q => q.insert === t.insert);
        const p = machine ? W.S88RoomMachine.panel(s,lab) : panel(s);
        keep.body = W.S88SynthLook.make(kind,p);
        keep.strips = p.strips;
        keep.song = s; keep.insert = t.insert;
      }
      if (t.slot >= 0) laid.set(t.slot,keep);
      if (!machine) {
        const lanes = W.S88App.playing() && !W.S88Plain.dragging && mixer.played;
        const live = lanes && new Map(lanes());
        for (const q of keep.body.lies.controls) q.live = live ? live.get(q.path) : undefined;
      }
      keep.body.draw(P,t);
    }
  };
}
function under(t,line,touch,unit) {
  const entry = laid.get(t.slot);
  if (!line || !entry || (!t.seq && entry.song !== M.song)) return null;
  const l = entry.body.lies, c = Math.cos(l.roll), s = Math.sin(l.roll);
  const { from:f, dir:d } = line, fall = d[1]*c+d[2]*s;
  if (fall >= -.001) return null;
  const meet = h => {
    const u = (h-(f[1]-l.y)*c-(f[2]-l.z)*s)/fall;
    return [f[0]+u*d[0],(f[2]+u*d[2]-l.z)*c-(f[1]+u*d[1]-l.y)*s,u*Math.hypot(...d)];
  };
  const [x,z,far] = meet(.5), px = unit/far;
  if (far < 0 || Math.abs(x) > l.wide/2) return null;
  if (entry.strips && Math.abs(z) < 35)
    focus.set(t.slot,[Math.abs(x) < 10 ? 0 : Math.sign(x)*4*Math.round(Math.abs(x)/4),
      Math.max(-22,Math.min(23,z))]);
  const size = entry.strips ? 1 : 3;
  if (px*size < (touch ? 13 : 6)) return null;
  let best, least = Infinity;
  for (const q of l.controls) {
    if (entry.bank>=0 && touch) {
      // All keys share the same picking plane, even at knob edges.
      const half = Math.max(2,22/px);
      const dx = Math.abs(x-q.x), dz = Math.abs(z-q.z);
      if (dx>Math.max(half,(q.width || 0)/2) || dz>half) continue;
      const dist = Math.hypot(dx,dz);
      if (dist < least) {
        least = dist;
        best = {part:q,p:q,far,px};
      }
      continue;
    }
    const [a,b] = meet(q.kind === 'knob' ? .18+1.1*q.r : q.travel ? 1 : .5);
    const inset = q.width ? Math.max(0,q.width/2-1.45) : q.strip ? 1.15 : 0;
    const dx = Math.max(0,Math.abs(a-q.x)-inset);
    const dz = Math.max(0,Math.abs(b-q.z)-(q.travel || 0)/2);
    if (q.cell && dx<2 && dz<2) return {part:q,p:q,far,px};
    const dist = q.cell || (t.seq && q.bare) ? Math.max(dx,dz) : Math.hypot(dx,dz);
    if (dist > Math.max(q.r*1.22,(touch ? 22 : 4)/px) || dist >= least) continue;
    least = dist;
    best = { part:q,p:q,far,px };
  }
  return best;
}
W.S88RoomDesk = { laid, look, under, board, panel, level, colours, red, gold, green, milk };
})(window);

// The mixer folded round the listening section. All dimensions in cm on the sloping plate.
(function (W) {
'use strict';
const M = W.S88, stands = W.S88Tabletop.stands, mixer = (W.parent || W).S88DawTracks;
const msg = W.S88L10n?.t || (id => id), units = W.S88Units || {};
const red = '#ef5741', gold = '#ffb443', green = '#52d8a3', milk = '#fff7dd';
const colours = [gold, green, '#d890cc', '#8edee5', red, '#bcb7ef'];
const level = at => mixer.meterOf(mixer.peak(at));
const label = (v, n = Infinity) => String(v || '').toUpperCase().slice(0, n);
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
  const grid=M.gridOf(q);
  const wide=width>4, r=wide?.49:.34;
  // Turn the narrow strip just as the phone does.
  const pos=cell=>{
    const row=Math.floor(cell/5),col=cell%5;
    return [x+width*(wide?(col-2)/5:(row-1)/3),z+(wide?row*2.4:col*1.32)];
  };
  p.links ||= [];
  for (const j of grid.joins) {
    const [a,b]=j.to<0?[x+width*.46,z+(wide?6.7:6.1)]:pos(j.to);
    const [u,v]=j.from>=0?pos(j.from):j.to<0?[x-width*.46,b]:[a-.5,b-.64];
    p.links.push([u,v,a,b]);
  }
  grid.inserts.forEach((fx,slot)=>{
    if (!fx || fx.type==='OFF') return;
    const name=fx.ext?.name || fx.type.replace(/LAB$/,''), args={...at,slot};
    const [cx,cz]=pos(fx.cell);
    p.button(cx,cz,r,green,name,'insert.bypass',args,fx.on!==0,
      {legend:label(name,wide?5:3),gridCell:fx.cell});
    if (wide || grid.inserts.length<=3)
      p.knob(wide?cx+1:cx,wide?cz:cz+.66,r*.78,milk,'Mix','insert.mix',args,
        fx.mix,M.insert({type:fx.type}).mix,{step:1,unit:'%',bare:true});
  });
}
function channel(p, strip, x, i, song, step) {
  const buses = song.buses || [];
  const bus = strip.cmd === 'bus', { cmd, q, at } = strip;
  const number = bus ? 'B' + (at.g + 1) : String(at.t + 1).padStart(2, '0');
  const hot = () => level(bus ? 'bus' + at.g : String(at.t));
  p.plate(x, -4, 3.93, 32.6, bus ? '#6e7272' : i % 8 < 4 ? '#788087' : '#727980');
  p.plate(x, 23, 3.83, 21.6, bus ? '#535456' : '#5a636b');
  p.plate(x, -26, 3.9, 11.35, '#454a50');
  const notes = !bus && (W.S88Edits?.playsInto(song,at.t) ?? q.playsInto) >= 0;
  if (!notes) p.bars.push({ x, z: 0, w: 1.1, h: 13, hot, bridge: true, number },
    { x: x + 1.34, z: 24, w: .34, h: 13, hot });
  const read = bus ? () => W.S88App.U.mix.sel?.g === at.g : () => W.S88App.U.track === at.t;
  p.button(x,32.82,.66,milk,q.name || number,cmd+'.select',at,read(),{
    legend:number+' '+label(q.name),strip:true,action:true,read
  });
  if (!notes) p.fader(x - .2, 24, bus ? gold : milk, cmd + '.level', at, q.level, bus ? 100 : 80);
  p.button(x - 1.32, 14.8, .52, red, 'Mute', cmd + '.mute', at, q.mute);
  p.button(x, 14.8, .52, gold, 'Solo', cmd + '.solo', at, q.solo);
  if (!bus && mixer.records?.(q))
    p.button(x + 1.32, 14.8, .52, red, 'Arm', 'io.track.arm', at, q.arm);
  if (notes) {
    p.word('→ '+(song.tracks[q.playsInto]?.name || ''),x,24,.54,3.5);
    return;
  }
  p.knob(x - .93, 11.7, .72, milk, 'Pan', cmd + '.pan', at, q.pan, 0,
    { min:-100,step:1,format:units.pan });
  p.knob(x + .93, 11.7, .72, bus ? gold : milk, bus ? 'VCA' : 'Width',
    bus ? 'bus.vca' : 'track.width',at,bus ? q.vca : q.width,100,{ max:200,step:1,format:units.percent });
  if (bus) p.knob(x,9.2,.64,red,msg('tree-feedback'),'bus.fbLoop',at,q.fbLoop,0,{ step:1,format:units.percent });
  else {
    p.button(x-.93,9.2,.54,gold,msg('tree-polarity'),'track.phase',at,q.phase);
    if (buses.length) p.knob(x+.93,9.2,.64,gold,'VCA','track.vca',at,q.vca,0,
      { names:[msg('daw-none'),...buses.map(b => b.name)],max:buses.length,step:1 });
  }
  const rows = Math.max(1, Math.ceil(buses.length / 2));
  buses.forEach((b, k) => {
    if (bus && W.S88App.busReaches(song, k, at.g)) return;
    const cx = x + (k % 2 ? .52 : -1.48), cz = 6.85 - (k >> 1) * step;
    const cap = /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : colours[k % colours.length], dest = { ...at, k };
    p.knob(cx, cz, .46, cap, b.name || 'Bus '+(k+1), cmd + '.send', dest, q.sends?.[k], 0,
      { legend: 'B' + (k + 1), format: mixer.dbText });
    p.button(cx+.98,cz,.34,gold,'Pre',cmd+'.sendPre',dest,q.sendPre?.[k]);
  });
  const gap = Math.min(4,(25.6 - (rows-1)*step) / 6);
  tone(p, strip, x, -18.9, gap);
  p.button(x + .94, -29.6, .65, gold, 'EQ', cmd + '.eqOn', at,
    (q.eq || !bus) && q.eq?.on !== 0);
  const names = [msg('daw-master'),...buses.map(b => b.name)];
  const choices = names.map((_,k) => k).filter(k => !k || !bus || !W.S88App.busReaches(song,k-1,at.g));
  if (choices.length === 1) p.word('MIX',x-.94,-29.6,.42,1.6);
  else p.knob(x-.94,-29.6,.67,milk,'Out',cmd+'.out',at,q.out,0,
    { names,choices,max:buses.length,step:1 });
  inserts(p, q, at, x, -26, 3.7);
}
function centre(p, s) {
  const q = s.mix || {}, rest = { ...M.MIX_DEFAULTS(),...M.BUS_DEFAULTS() };
  p.plate(0, -31, 19.6, 1.8, '#363d43');
  p.plate(0, -10, 18.7, 40, '#566066');
  p.plate(0, 22, 4.8, 23, '#737779');
  p.word('DESK', 0, -27.9, 2, 13);
  p.word('STEREO BUS', 0, -24.9, .64, 14);
  inserts(p,q,{ g:-1 },0,-22.95,16);
  tone(p,{ q,cmd:'mix',at:{} },-7.1,-14.4,3.05);
  p.button(-7.1,4.1,.9,green,'EQ','mix.eqOn',{},q.eq?.on !== 0);
  const db = v => units.db(v,{ places:1,sign:true });
  const dials = [
    ['gain','Gain',db,.5],['width','Width'],['monoHz','Bass Hz',units.hz,5],['ceiling','Ceiling',db,.1],
    ['glue','Glue'],['tape','Tape'],['consoleDrive','Drive'],['bits',msg('parts-bits'),units.number,1],
    ['busThr',msg('parts-threshold'),db],['busRatio',msg('parts-ratio'),v => msg('parts-ratio-to-one',{ ratio:v }),.5],
    ['busAtk',msg('parts-attack'),v => units.ms(v,{ upTo:1 }),.1],
    ['busRel',msg('parts-release'),v => v ? units.ms(v) : msg('parts-auto'),50],
    ['busMake',msg('parts-make-up'),db,.5],['busMix',msg('parts-amount')],
    ['busHp',msg('parts-bass-ignored'),v => v ? units.hz(v) : msg('parts-off'),5]
  ];
  dials.forEach(([key,name,format = units.percent,step = 1],j) => {
    const { min,max } = W.S88Schema?.at(['mix',key]) || { min:0,max:100 };
    p.knob(-3.65+j%4*3.7,-14.15+3.82*(j>>2),1.06,colours[j%6],name,
      key === 'consoleDrive' ? 'mix.summingDrive' : 'mix.'+key,{},q[key],rest[key],
      { min,max,step,format,span:3.15 });
  });
  ['monoBass','comp','limiter','dither','summing','bus'].forEach((key,j) => {
    const field = key === 'summing' ? 'consoleOn' : key;
    p.button(-3.65+j%3*3.7,1.2+(j/3|0)*3.4,.78,j < 3 ? green : gold,
      ['Bass','Match','Limit','Dither','Sum','Comp'][j],'mix.'+key,{},q[field] ?? rest[field]);
  });
  p.fader(0, 24, red, 'song.master', {}, s.master, 85);
  p.word('MASTER', 0, 33, .7, 4);
  for (const v of [0,1]) {
    const read = () => (W.S88App?.U.mix.ab?.cur ?? 1) === v;
    p.button(7.45,v ? 4.6 : 1.2,.82,gold,'AB'[v],'mix.ab',{ v },read(),{ action:true,read });
  }
  p.word('LISTEN', -6, 12, .82, 6);
  p.button(-6, 16, 1.55, gold, 'Mono', 'mix.mono', {}, M.monoMonitor, { read:() => M.monoMonitor });
  p.button(-6, 22, 1.55, green, 'PDC', 'mix.pdc', {}, M.pdc !== false, { read:() => M.pdc !== false });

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
function panel(s,bank = 0) {
  const buses = s.buses || [], wide = stands.deskWidth(s);
  const p = board('desk', wide, { y: 79, z: 0, roll: .15 });
  const all = s.tracks.map((q, t) => ({ q, cmd: 'track', at: { t } }))
    .concat(buses.map((q, g) => ({ q, cmd: 'bus', at: { g } })));
  p.bank = bank*48 < all.length ? bank : 0;
  const strips = all.slice(p.bank*48,p.bank*48+48);
  if (all.length > 48) {
    const next = (p.bank+1)%Math.ceil(all.length/48), first = all[next*48];
    p.button(0,8.4,.92,gold,msg('desk-bank',{ n:next+1 }),first.cmd+'.select',first.at,0,
      { span:4,action:true,after:() => { p.bank = next; } });
  }
  const mid = (wide-24)/8, step = Math.min(4.1, 14.4 / Math.ceil(buses.length / 2));
  p.strips = strips.map((strip, i) => {
    const x = (i - mid) * 4 + (i < mid ? -8 : 12);
    const start = p.controls.length, plate = p.plates.length;
    channel(p,strip,x,i,s,step);
    const section = { x,at:strip.at,controls:p.controls.slice(start) };
    for (const face of p.plates.slice(plate)) face.strip = section;
    return section;
  });
  centre(p, s);
  paths(p);
  dim(p,s);
  return p;
}

function dim(p,s) {
  for (const strip of p.strips) {
    const { t,g } = strip.at;
    const muted = g == null ? W.S88App.trackListen?.(s,s.tracks[t]).silent : s.buses[g].mute;
    strip.dim = !!muted;
    for (const q of strip.controls) q.dim = strip.dim;
  }
}
function paths(p) {
  for (const q of p.controls) {
    if (q.read || q.action) continue;
    const { t,g,pad,slot,k,band } = q.args, field = q.command.split('.')[1];
    const at = t != null ? 'tracks.'+t+(pad == null ? '' : '.kit.'+pad+'.strip')
      : g >= 0 ? 'buses.'+g : 'mix';
    const part = { bypass:'on', param:'p.'+k, eqOn:'eq.on', eqCut:'eq.cut',
      send:'sends.'+k, sendPre:'sendPre.'+k, summing:'consoleOn', summingDrive:'consoleDrive',
      track:'arm' }[field] || (band ? 'eq.'+band : field);
    q.path = q.command === 'song.master' ? 'master' : at+'.'+(slot == null ? '' : 'inserts.'+slot+'.')+part;
    q.keys = q.path.split('.');
    if (q.kind === 'switch') q.def = +(field === 'bypass' || field === 'eqOn' && g == null ||
      !!M.MIX_DEFAULTS()[part]);
  }
}

// Only changes to the arrangement of the controls need a new face.
const laid = new Map(), focus = new Map();
// A phone and a desktop can show different strips of the same cabinet.
const decks = new WeakMap();
function deck(room) {
  if (!decks.has(room)) decks.set(room,{laid:new Map(),banks:new Map()});
  return decks.get(room);
}
const entryOf = (t,room) => (room && t.kind==='looper' ? deck(room).laid : laid).get(t.slot);
function layout(s) {
  const row = q => [q.name,mixer.records?.(q),q.playsInto,q.mode,q.inserts?.map(x=>[x?.type,x?.cell,x?.ext?.name]),q.joins?.map(j=>[j.from,j.to])];
  return JSON.stringify([s.tracks.map(row),s.buses?.map(b =>
    [row(b),b.color,b.out,b.sends?.map(Boolean)]),row(s.mix || {}),s.tapeTable?.lines]);
}
let lastSong, labs;
// Cabinets drawn into one list share a single playback snapshot.
const playback = new WeakMap();
function lanes(list) {
  if (!W.S88App.playing() || !mixer.played) return null;
  if (!list) return new Map(mixer.played());
  if (!playback.has(list)) playback.set(list,new Map(mixer.played()));
  return playback.get(list);
}
function refresh(keep,t,machine,live) {
  const s = M.song, changed = keep.song !== s;
  if (lastSong !== s) { lastSong = s; labs = null; }
  const bank = keep.panel?.bank || 0;
  if (changed || keep.refit && !W.S88Plain?.dragging || !machine && keep.bank !== bank || !keep.body || keep.insert !== t.insert) {
    if (machine && t.insert) labs ||= new Map(stands.labs(s).map(l => [l.insert,l]));
    const lab = machine && labs?.get(t.insert);
    // Crossing zero on a bus send can change which returns are legal.
    // Refit those sockets once the finger lets go.
    const holding = !machine && !!keep.body && W.S88Plain?.dragging;
    const key = machine ? lab?.name : holding ? keep.layout : bank+layout(s);
    keep.refit = holding;
    if (!keep.body || keep.insert !== t.insert || key !== keep.layout) {
      const p = machine ? W.S88RoomMachine.panel(s,lab) : panel(s,bank);
      keep.bank = p.bank;
      keep.panel = p;
      keep.body = W.S88SynthLook.make(p.cabinet,p);
      keep.strips = p.strips;
      keep.layout = key;
      keep.insert = t.insert;
      keep.live = false;
    }
    keep.lab = lab;
    keep.song = s;
  }
  const p = keep.panel;
  if (live || keep.live) for (const q of p.controls) q.live = live ? live.get(q.path) : undefined;
  if (machine) {
    if (changed || live || keep.live) p.refresh?.(s,keep.lab.x);
  } else if (changed) {
    dim(p,s);
    for (const q of p.controls) if (q.keys) {
      let v = s;
      for (const key of q.keys) v = v?.[key];
      q.value = v ?? (q.command === 'bus.eqOn' ? +!!s.buses[q.args.g].eq : q.def);
    }
  }
  keep.live = !!live;
}
/** @param {string} kind */
function look(kind) {
  const machine = kind === 'machine', previews = new Map();
  return { front:true, ends:{ in:[],out:[] }, shapes:W.S88ConsoleLook.shapes,
    more:W.S88ConsoleLook.more,
    near(t) {
      const pick = focus.get(t.slot);
      if (machine) {
        const pose = W.S88RoomMachine?.LAB_POSE || { y: 89, z: 0, roll: 0.38 };
        /** @param {number} x @param {number} z */
        const aim = (x, z) => [x, pose.y - Math.sin(pose.roll) * z, pose.z + Math.cos(pose.roll) * z];
        const lean = Math.PI / 2 - pose.roll, down = lean * 180 / Math.PI;
        if (!pick || pick.overview) return {
          at: aim(0, 0), wide: 64, high: 68, lean, down, from: 0,
          phone: { at: aim(0, -10), wide: 56, high: 48, lean, down, from: 0 },
        };
        return { at: aim(pick.x, pick.z), wide: 18, high: 22, lean, down, from: 0 };
      }
      const { x = laid.get(t.slot)?.strips?.[0]?.x || 0,z = 23 } = pick || {};
      /** @param {number} z */
      const aim = z => [x,79-Math.sin(.15)*z,Math.cos(.15)*z];
      const face = { from:0,down:76,lean:Math.PI/2-.15 };
      if (pick?.overview) return { ...face,at:aim(z),wide:26,high:50 };
      if (pick) return { ...face,at:aim(z),wide:5.6,high:11.8 };
      return { ...face,at:aim(5),wide:40,high:62,
        phone:{ at:aim(23.7),wide:12,high:22 } };
    },
    draw(P,t) {
      if (t.slot === -1) {
        if (!machine) return W.S88ConsoleLook.small(P);
        // An unpatched machine on the shelf or in the hand.
        if (Object.hasOwn(M.LABS,t.insert)) {
          if (!previews.has(t.insert)) {
            const lab = { x:M.insert({ type:t.insert }), name:'Room',
              args:{ g:0,slot:0 }, insert:'preview.'+t.insert };
            const p = W.S88RoomMachine.panel(M.song,lab);
            previews.set(t.insert,W.S88SynthLook.make('machine',p));
          }
          return previews.get(t.insert).draw(P,t);
        }
        const insert = t.insert || stands.labs(M.song)[0]?.insert;
        if (insert) t = { ...t,insert };
      }
      const keep = t.keep || {};
      if (!machine && t.slot >= 0) W.S88App.mixBegins?.();
      refresh(keep,t,machine,lanes(P.list));
      keep.kind = kind;
      if (t.slot >= 0) laid.set(t.slot,keep);
      keep.body.draw(P,t);
    }
  };
}
function under(t,line,touch,unit,aim = false,room = null) {
  const entry = entryOf(t,room);
  if (!line || !entry || (!t.seq && entry.song !== M.song)) return null;
  const l = entry.body.lies, c = Math.cos(l.roll), s = Math.sin(l.roll);
  const { from:f, dir:d } = line, fall = d[1]*c+d[2]*s;
  if (fall >= -.001) return null;
  const meet = h => {
    const u = (h-(f[1]-l.y)*c-(f[2]-l.z)*s)/fall;
    return [f[0]+u*d[0],(f[2]+u*d[2]-l.z)*c-(f[1]+u*d[1]-l.y)*s,u*Math.hypot(...d)];
  };
  const [x,z,far] = meet(.5), px = unit/far;
  // Use the same fitted scale for the panel and its floor pedal.
  const height = room?.state.h || Infinity;
  const deckMinimum = touch ? Math.min(9,Math.max(3,(height-72)/65)) : 4;
  if (t.kind==='looper' && d[1]<0 && (z>29 || far<0 || Math.abs(x)>l.wide/2)) {
    const u = (3.3-f[1])/d[1], distance = u*Math.hypot(...d);
    const pad = touch ? 22*distance/unit : 0;
    if (u>0 && Math.abs(f[0]+u*d[0])<=Math.max(7.5,pad) &&
        Math.abs(f[2]+u*d[2]-42)<=Math.max(11,pad)) {
      if (unit/distance + 1e-6 < deckMinimum) return {far:distance,px:unit/distance,zoom:true};
      const q = l.controls.find(q=>q.pedal);
      return {part:q,p:q,far:distance,px:unit/distance};
    }
  }
  if (far < 0 || Math.abs(x) > l.wide/2) return null;
  if (t.kind === 'looper') {
    if (z < -25 || z > 29) return null;
    const pad = touch ? (22+1e-6)/Math.max(deckMinimum,px) : 0;
    let best = null, least = Infinity;
    for (const q of l.controls) {
      const w = q.width/2 || q.r, h = q.r+(q.travel || 0)/2;
      const dx = x-q.x, dz = z-q.z;
      if (Math.abs(dx)>Math.max(pad,w) || Math.abs(dz)>Math.max(pad,h)) continue;
      if (px + 1e-6 < deckMinimum) return {far,px,zoom:true};
      const dist = W.S88RoomHand.score(dx,dz,w,h,px,touch);
      if (dist < least) { least = dist; best = {part:q,p:q,far,px}; }
    }
    return best;
  }
  const desk = !!entry.strips;
  if (Math.abs(z) > (t.seq ? 25 : desk ? 35 : t.kind === 'machine' ? 35 : 73)) return null;
  if (aim) {
    const overview = !focus.get(t.slot)?.overview && px < (desk ? 8 : 3.1);
    return { x:desk && Math.abs(x) > 10 ? 4*Math.round(x/4) : x, z, overview, far };
  }
  // The wooden side cheeks are handles, outside the control plate.
  if (!desk && !t.seq && Math.abs(x)>=30) return null;
  const minimum = t.seq ? 7 : desk ? (touch ? 30 : 8) : (touch ? 11 : 5);
  // Direct control hit-test first: even when not locked or far, a press that begins
  // squarely on a knob/fader/switch moves that control and never drags the room.
  let hitCtrl = null;
  if (t.kind === 'machine' || t.kind === 'glitch') {
    for (const q of l.controls) {
      const [w,h] = q.hit;
      if (Math.abs(x-q.x)<w && Math.abs(z-q.z)<h) { hitCtrl = { part:q,p:q,far,px }; break; }
    }
    if (!hitCtrl && touch && room?.state?.locked && px >= 4.2) {
      let best = null, least = Infinity;
      for (const q of l.controls) {
        const [w,h] = q.hit;
        const dist = W.S88RoomHand.score(x-q.x,z-q.z,w,h,px,true);
        if (dist < least) { least = dist; best = { part:q,p:q,far,px }; }
      }
      hitCtrl = best;
    }
  } else {
    let best, least = Infinity;
    for (const q of l.controls) {
      const [a,b] = entry.bank >= 0 && touch ? [x,z] :
        meet(q.kind === 'knob' ? .18+1.1*q.r : q.travel ? 1 : .5);
      const w = q.cell ? 2 : q.width/2 || (q.strip ? 2.6 : q.r);
      const h = q.cell ? 2 : q.r + (q.travel || 0)/2;
      const dist = W.S88RoomHand.score(a-q.x,b-q.z,w,h,px,touch);
      if (dist >= least) continue;
      least = dist;
      best = { part:q,p:q,far,px };
    }
    hitCtrl = best;
  }
  if (hitCtrl && (px >= minimum || (!touch && px >= 2.2) || (touch && (px >= 8 || (room?.state?.locked && px >= 4.2))))) return hitCtrl;
  if (px < minimum) return { far, px, zoom: true,
    module: t.seq ? null : under(t,line,touch,unit,true) };
  return hitCtrl;
}
W.S88RoomDesk = { laid, deck, entryOf, focus, paths, look, under, board, panel, level, colours, red, gold, green, milk };
})(window);

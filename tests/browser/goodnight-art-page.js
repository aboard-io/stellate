'use strict';
const I = S88GoodnightInk, P = S88GoodnightPoses, F = S88GoodnightFigures;
/** one figure alone on paper: for the sheets of poses */
function figure(who, pose, px, o = {}) {
  const c = document.createElement('canvas'), u = px / 142, d = o.scale || 2, w = o.w || px; c.width = w * d; c.height = px * 1.08 * d; c.style.width = w + 'px';
  const g = c.getContext('2d'); g.fillStyle = '#cfd8b4'; g.fillRect(0, 0, c.width, c.height); g.scale(d * u, d * u); g.translate(w / u / 2, 143);
  const pen = I.pen(g); pen.unit(u); F[who](pen, pose, { dress: o.dress || 0, pinch: true }); return c;
}
function put(c, name) { const f = document.createElement('figure'), t = document.createElement('figcaption'); t.textContent = name; f.append(c, t); document.querySelector('#sheet').append(f); }
function poses(who, px) { for (const [n, p] of Object.entries(P.POSES[who])) put(figure(who, { ...P.REST[who], ...p }, px), n); }
function dress(px) { F.DRESS.forEach((n, i) => put(figure('bert', P.REST.bert, px, { dress: i }), n)); }

// ---------------------------------------------------------------- whole scenes
const idle = () => ({ do: '', since: 0, for: 0, amount: 0 });
/** a scene as the room gives it. tape: a loud place or two that go round, and a worn one */
function scene(o = {}) {
  const lump = (x, at, w) => Math.exp(-(((x - at) / w) ** 2));
  const level = Array.from({ length: 256 }, (_, i) => lump(i % 64, 12, 7) * (1 - i / 330) + lump(i, 150, 5) * 0.8);
  const wear = Array.from({ length: 256 }, (_, i) => 0.9 * lump(i, 205, 22));
  const night = { on: 1, stay: 0, seed: 7, clock: 40, dress: 0, asleep: 0, nell: idle(), bert: idle(), stone: null, heard: 0.7, sent: 0.7, howl: 0, laps: 4, ...o.night };
  return {
    bar: 0, beat: 0, out: 0.5, held: '', chosen: '', tape: { points: [], level, wear, speed: 38 },
    nell: { x: -150, z: 8, turn: 0 }, bert: { x: 150, z: 8, turn: 180 }, pram: { x: -62, z: 95, turn: 15 }, stick: { x: 42, z: 70 },
    pegs: [{ cm: 62, kind: 'RECORD', on: 1, level: 0.3 }, { cm: -8, kind: 'PLAY', on: 1, level: 0.7 }, { cm: -52, kind: 'PLAY', on: 1, level: 0.2 }], ...o, night,
  };
}
/** a trick at a moment, as the engine tells it: whose it is, how far in, how long */
function trick(id, since, long = 32, o = {}) {
  const who = { AWAY: 'nell', WINDING: 'nell', MOTH: 'nell' }[id] || 'bert', night = { ...o.night, [who]: { do: id, since, for: long, amount: 1 } };
  if (id === 'AFTERYOU') night.nell = { ...night.bert };
  const at = Math.min(1, Math.max(0, (since - 5) / 4)), s = scene({ ...o, night });
  if (id === 'NEARER') { s.stick = { x: 42 - 62 * at, z: 80 }; s.night.heard = 0.12; }
  if (id === 'AWAY') s.pram = { ...s.pram, turn: 15 + 165 * Math.min(1, Math.max(0, (since - 6.5) / 2)) };
  if (id === 'BASKET') s.pegs = [...s.pegs, { cm: 20, kind: 'LOSS', on: 1, level: 0 }];
  if (id === 'STEPS') s.night.howl = 440;
  return s;
}
/** as the room reads it from the song that night.use makes: places round the lap, y for near and far */
function song(o = {}) {
  const n = 256, cm = 700, points = Array.from({ length: n }, (_, i) => { const t = i / n; return { x: t < 0.5 ? -161 + t * 644 : 161 - (t - 0.5) * 644, z: 5, cm: t * cm }; }), s = scene(o);
  return { ...s, tape: { ...s.tape, points, length: cm, speed: 76.2 }, nell: { x: -155, y: 0, z: 5, turn: 0 }, bert: { x: 155, y: 0, z: 5, turn: 0 }, pram: { x: -125, y: 40, z: 20, turn: 0 }, stick: { x: 125, y: 40, z: 20 },
    pegs: [[0.0625, 'RECORD'], [0.1875, 'PLAY'], [0.3125, 'PLAY'], [0.094, 'LOSS']].map(([at, kind]) => ({ cm: at * cm, kind, on: 1, level: 0.4 })), ...o.over };
}
/** a picture of a scene. Two frames are drawn before it, so that a walk is seen as a walk */
function picture(of, w, h, seconds = 3, o = {}) {
  const c = document.createElement('canvas'), a = S88GoodnightArt.make(c, o); a.size(w, h, o.scale || 1);
  const f = typeof of === 'function' ? of : () => of;
  if (!o.still) for (let k = o.run || 3; k > 0; --k) a.draw(f(seconds - k / 30), seconds - k / 30);
  a.draw(f(seconds), seconds); c.art = a; return c;
}
const TRICKS = ['NEARER', 'AWAY', 'STEPS', 'AFTERYOU', 'WINDING', 'POLISH', 'MOTH', 'BASKET'];
/** a trick moving: seconds are its sixteenths at 104 to the minute */
const S16 = 60 / 104 / 4;
function strip(id, from, to, n, w, h, long = 32) { for (let i = 0; i < n; ++i) { const s = from + (to - from) * i / (n - 1); put(picture(t => trick(id, t / S16 - 100, long), w, h, (100 + s) * S16), id + ' ' + s.toFixed(1)); } }

// ---------------------------------------------------------------- the contact sheet
const title = t => { const h = document.createElement('h2'); h.textContent = t; h.style.cssText = 'width:100%;margin:10px 4px 2px;font-size:16px'; document.querySelector('#sheet').append(h); };
/** what a scene is called for, and what is asked of the night */
const MOMENTS = {
  'eight: his door is shut, but for an ear': { heard: 0, sent: 0, clock: 0, laps: 0 }, 'the first answer': { heard: 0.8, clock: 12, laps: 1 },
  'nearly in': { heard: 0.1, clock: 90 }, 'half past eleven, thin grass': { clock: 210, laps: 90, dress: 2 },
  'two: a path, and a stone': { clock: 360, laps: 260, dress: 4, stone: 55 }, 'five, and she is asleep': { clock: 540, asleep: 1, dress: 6, laps: 540, stone: 55, heard: 0.2 },
};
const BEGIN = { NEARER: 3.6, AWAY: 3.2, STEPS: 4, AFTERYOU: 6.9, WINDING: 4, POLISH: 7.2, MOTH: 5.5, BASKET: 4.8 };
const HOLD = { NEARER: 14, AWAY: 15, STEPS: 12.4, AFTERYOU: 19.4, WINDING: 18, POLISH: 15, MOTH: 14, BASKET: 13 };
const END = { NEARER: 29.4, AWAY: 28.4, STEPS: 28.6, AFTERYOU: 27.6, WINDING: 30.2, POLISH: 28.6, MOTH: 28.8, BASKET: 28.6 };
const plain = o => scene({ pram: { x: -62, z: 95, turn: o.asleep ? 0 : 15 }, out: o.asleep ? 0.06 : o.heard === 0 ? 0 : 0.5, night: o });
function sheet() {
  document.querySelector('form').hidden = true; document.querySelector('#one').hidden = true;
  title('The evening'); for (const [n, o] of Object.entries(MOMENTS)) put(picture(plain(o), 500, 330, 1.35), n);
  title('What they do: beginning, middle, end');
  for (const id of TRICKS) for (const [n, t] of [['begins', BEGIN[id]], ['holds', HOLD[id]], ['ends', END[id]]]) put(picture(s => trick(id, s / S16 - 100), 500, 330, (100 + t) * S16), id + ' ' + n);
  title('A hand on them, and Stay');
  for (const who of ['nell', 'bert']) put(picture(t => ({ ...scene(), held: who, [who]: { x: (who === 'nell' ? -1 : 1) * (150 - (t - 2.5) * 90), z: 10 } }), 500, 330, 3, { run: 12 }), 'carrying ' + who);
  put(picture(t => scene({ night: { stay: t > 3 ? 1 : 0 } }), 500, 330, 3.8, { run: 30 }), 'Stay: they look at you'); put(picture(scene({ night: { stay: 1 } }), 500, 330), 'Stay: and then politely away');
  title('What Bert has on'); dress(150);
  for (const who of ['nell', 'bert']) { title(who === 'nell' ? 'Nell' : 'Bert'); poses(who, 150); }
  title('Small'); for (const [n, o] of Object.entries(MOMENTS)) put(picture(plain(o), 200, 133, 1.35, { scale: 2 }), n.slice(0, 26)); for (const who of ['nell', 'bert']) put(figure(who, P.REST[who], 64, { w: 64 }), who);
}

// ---------------------------------------------------------------- by hand
const SIZES = { phone: [390, 560], wide: [1300, 640], small: [320, 200], square: [600, 600] };
function hand() {
  const form = document.querySelector('form'), el = {}, add = (name, node) => { const l = document.createElement('label'); l.append(name + ' ', node); form.append(l); el[name] = node; };
  const pick = (name, list) => { const s = document.createElement('select'); for (const v of list) s.append(new Option(v, v)); add(name, s); };
  const slide = (name, max, value, step = 0.1) => { const s = document.createElement('input'); Object.assign(s, { type: 'range', min: 0, max, step, value }); add(name, s); };
  pick('does', ['', ...TRICKS]); slide('since', 32, 14); slide('clock', 540, 40, 1); slide('dress', 6, 0, 1); slide('heard', 1, 0.7, 0.01); pick('held', ['', 'nell', 'bert', 'knocker']); pick('size', Object.keys(SIZES));
  const box = name => { const c = document.createElement('input'); c.type = 'checkbox'; add(name, c); return c; }; box('run').checked = true; box('stay'); box('still');
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Sheet'; b.onclick = sheet; form.append(b);
  const canvas = document.querySelector('#one'), t0 = performance.now(); let art = null, was = '', begun = 0, over = { nell: null, bert: null };
  canvas.onpointerdown = e => { const id = art.at(e.offsetX, e.offsetY); el.held.value = ['nell', 'bert', 'knocker'].includes(id) ? id : ''; canvas.title = String(id); };
  canvas.onpointermove = e => { const w = el.held.value; if (e.buttons && over[w] !== undefined) { const q = art.ground(e.offsetX, e.offsetY); over[w] = { x: q.cm, z: q.z }; } }; canvas.onpointerup = () => { el.held.value = ''; };
  const frame = () => {
    const key = el.size.value + el.still.checked; if (key !== was) { was = key; art = S88GoodnightArt.make(canvas, { still: el.still.checked }); art.size(...SIZES[el.size.value], devicePixelRatio); }
    const s = (performance.now() - t0) / 1000; if (el.run.checked && el.does.value) { begun = (begun + 1 / 60 / S16) % 44; el.since.value = Math.min(32, begun); } else begun = +el.since.value;
    const more = { clock: +el.clock.value, dress: +el.dress.value, heard: +el.heard.value, sent: +el.heard.value, stay: +el.stay.checked, asleep: +(+el.clock.value === 540), laps: +el.clock.value }, on = el.does.value && begun < 32;
    const q = on ? trick(el.does.value, begun, 32, { night: more }) : scene({ night: more }); q.held = el.held.value; for (const w of ['nell', 'bert']) if (over[w]) q[w] = { ...q[w], ...over[w] };
    art.draw(q, s); requestAnimationFrame(frame);
  }; frame();
}
if (location.hash === '#sheet') sheet(); else if (!location.hash) hand();

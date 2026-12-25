// The picture of A very long goodnight (docs/GOODNIGHT.md). It knows no command and no song: it is given a scene and draws it.
// Who does what comes from scene.night; how they do it is ui/goodnight-poses.js, what they look like ui/goodnight-figures.js,
// and where they live ui/goodnight-place.js. This file puts them there, moves what they hold, and says what is under a finger.
//   const art = S88GoodnightArt.make(canvas, { still })     .size(w, h, scale)   .draw(scene, seconds)
//   .where(id) -> { x, y, r } | null    .at(x, y) -> id | null    .ground(x, y) -> { cm, z }    .fit -> a figure's unit in pixels
// Of the scene (the rest is in the contract): turn is 0 to the right, 90 towards us, 180 to the left; how near to us a thing is
// is its y, or its z if it has none. tape.at, 0..1, is how far round its splice is; without it the tape runs by its speed.
//   with tape.points ([{ x }, ...] round the lap) and tape.length: a peg's cm is round the lap, and level and wear are by place,
//   as the points are. The washing line is a ruler for one whole lap.
//   without: a peg's cm is along the hill, and level and wear go along the tape from its splice.
// What eases (a hand let go, the door, a walk to a new place) goes on from the picture before, if that was less than half a
// second ago; after a jump everything is where it is going. So any one moment asked for by itself is always the same.
// Defines window.S88GoodnightArt.
(function (root) {
'use strict';
const I = root.S88GoodnightInk, P = root.S88GoodnightPoses, F = root.S88GoodnightFigures, W = root.S88GoodnightPlace;
const { C, INK, TAU, clamp, mix, hash, smooth, blend, fract } = I;
const TICK = 0.14, SLOT = 44;          // idle business: a tick in seconds, and how many of them one piece of it has
const HEARD = 0.36, GONE = 0.015;      // a reply that is this much of what was sent keeps Bert out; under the second he has gone in
const FINGER = 22;                     // no smaller than this to touch, from the middle out
const NOBODY = { do: '', since: 0, for: 0, amount: 0 };

function make(canvas, opt = {}) {
  const g = canvas.getContext('2d'), pen = I.pen(g), still = !!opt.still, back = document.createElement('canvas');
  let L = W.layout(390, 560), scale = 1, backKey = '', last = null, mem = {}, hits = [], tapePts = [];

  function size(w, h, s = 1) {
    scale = s; L = W.layout(w, h); backKey = ''; last = null;
    canvas.width = Math.round(w * s); canvas.height = Math.round(h * s); canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    me.fit = L.u;
  }
  /** what keeps still is drawn again only when the hour, the path or the stone changes */
  function ground(night) {
    const clock = Math.round((night.clock || 0) / 6) * 6, path = Math.min(8, Math.floor(Math.sqrt((night.laps || 0) / 3))) / 8, stone = night.stone == null ? null : Math.round(night.stone);
    const key = [L.w, L.h, scale, clock, path, stone].join(); if (key === backKey) return;
    backKey = key; back.width = canvas.width; back.height = canvas.height;
    const b = back.getContext('2d'), p = I.pen(b); b.setTransform(scale, 0, 0, scale, 0, 0); p.unit(1); W.background(p, L, { clock, path, stone });
  }

  // ------------------------------------------------------------------ the scene, as the picture wants it
  // Where the two wheels lie along the lap, regardless of the pegs.
  function lap(t) {
    const pts = t.points || [], n = pts.length; if (n < 8 || !(t.length > 0)) return null;
    let a = 0, b = 0; pts.forEach((q, i) => { if (q.x < pts[a].x) a = i; if (q.x > pts[b].x) b = i; }); a /= n; b /= n;
    return { a, b };
  }
  function read(scene) {
    const flat = q => ({ ...q, z: q.y ?? q.z ?? 0 });
    const t = scene.tape || {}, way = lap(t), u = L.u;
    // Use the whole washing line once. Following the path back over
    // the hill would put two different delays in the same place.
    const left = L.x(scene.nell.x) + 16 * u;
    const right = L.x(scene.bert.x) - 16 * u;
    me.pegSpan = Math.max(1, right - left);
    const pegs = (scene.pegs || []).map(q => {
      if (!way) return q;
      const x = left + me.pegSpan * fract(q.cm / t.length);
      return { ...q, cm: L.cm(x) };
    });
    const s = { ...scene, tape: t, pegs, way };
    for (const k of ['nell', 'bert', 'pram', 'stick']) s[k] = flat(scene[k]);
    // (a wheel is where it is; a pram stood on top of Nell is moved off her, or neither would be seen)
    const l = L.x(s.nell.x) + 47 * u, r = L.x(s.bert.x) - 40 * u; if (r - l > 60 * u) { s.pram.x = L.cm(clamp(L.x(s.pram.x), l, r - 20 * u)); s.stick.x = L.cm(clamp(L.x(s.stick.x), l, r)); }
    return s;
  }

  // ------------------------------------------------------------------ what goes on from the picture before
  let dt = 0, cold = true;
  const ease = (name, to, rate) => (mem[name] = cold || mem[name] == null ? to : mix(mem[name], to, 1 - Math.exp(-dt * rate)));
  const walk = (name, to, speed) => (mem[name] = cold || mem[name] == null ? to : mem[name] + clamp(to - mem[name], -speed * dt, speed * dt));
  const since = (name, on) => { if (!on) return (mem[name] = 0); return (mem[name] = cold || mem[name] == null ? 60 : mem[name] + dt); };

  /** feet that walk instead of slide: which is up, and how far on, comes from the ground covered */
  function stride(who, p, x, y, name) {
    const u = L.u, was = mem[name], v = cold || !was || dt <= 0 ? 0 : (x - was[0]) / dt / u, vy = cold || !was || dt <= 0 ? 0 : (y - was[1]) / dt / u;
    const fast = Math.hypot(v, vy), k = ease(name + 'go', clamp(fast / 16), 12), far = who === 'nell' ? 5 : 9;
    const run = mem[name + 'run'] = (cold ? 0 : mem[name + 'run'] || 0) + fast * dt; mem[name] = [x, y]; if (k < 0.03) return { p, v };
    const q = { ...p }, way = Math.sign(v) || 1, wide = Math.abs(v) / (fast || 1);
    for (const [i, f] of [[0, 'fl'], [1, 'fr']]) {
      const c = fract(run / (far * 4) + i * 0.5), on = c < 0.5 ? 1 - c * 4 : c * 4 - 3, up = c < 0.5 ? 0 : Math.sin((c - 0.5) * TAU) * (who === 'nell' ? 3.5 : 6);
      q[f + 'x'] = mix(p[f + 'x'], on * far * way * wide + (i ? 3 : -3), k); q[f + 'y'] = mix(p[f + 'y'], -up, k);
    }
    q.toe = mix(p.toe, way * 0.9, k * wide); q.lean = p.lean + way * k * wide * 0.09; q.dy = p.dy - Math.abs(Math.sin(run / (far * 4) * TAU)) * k * 1.8;
    q.tilt = p.tilt + Math.sin(run / (far * 4) * TAU) * k * (who === 'nell' ? 0.07 : 0.025); q.lx = mix(p.lx, way * 0.6, k * 0.5 * wide); // (Nell rocks; Bert glides, apologetically)
    return { p: q, v };
  }

  // ------------------------------------------------------------------ the two of them
  function act(scene, seconds) {
    const n = scene.night || {}, u = L.u, tick = seconds / TICK, slot = Math.floor(tick / SLOT), t = tick - slot * SLOT, seed = n.seed || 7;
    const part = who => { const d = n[who] || NOBODY; if (!d.do) return null; if (scene.now != null) return { ...d, since: Math.max(0, scene.now - d.since) }; const whole = Number.isInteger(d.since) && scene.beat != null && !still; return { ...d, since: d.since + (whole ? fract(scene.beat * 4) : 0) }; };
    const jobs = { nell: part('nell'), bert: part('bert') }, five = n.asleep ? since('five', true) : since('five', false), stayed = n.stay ? since('stay', true) : since('stay', false);
    // how near he is to being in bed: out here, in the doorway, or indoors with the door shut
    const heard = n.heard || 0, indoors = n.bert && n.bert.in != null ? !!n.bert.in : heard < GONE && (n.sent || 0) < GONE;
    const faint = heard < HEARD * Math.max(n.sent || 0, GONE);
    const stage = five ? 'out' : jobs.bert ? 'job' : indoors ? 'in'
      : !n.stay && faint ? 'gap' : 'out';
    const doorX = L.x(W.DOOR), doorY = L.base + 3.5 * u, homes = { nell: [L.x(scene.nell.x), L.y(scene.nell.z)], bert: [L.x(scene.bert.x), L.y(scene.bert.z)] };
    const bedward = stage === 'gap' || stage === 'in', near = walk('bed', bedward ? 1 : 0, 0.9);
    const pick = who => P.NAMES[who][slot === 0 ? 0 : Math.floor(hash(slot, seed + (who === 'nell' ? 1 : 2)) * 8)], out = {};
    const pegs = scene.pegs || [];
    const play = pegs.filter(q => q.on && q.kind === 'PLAY');
    const lost = pegs.find(q => q.kind === 'LOSS');
    const aim = L.x(lost ? lost.cm : 20), pramX = L.x(scene.pram.x);
    const bx = Math.abs(aim - pramX) < 38 * u ? pramX + 38 * u : aim;
    const by = L.y(20);
    const first = play[0] || pegs[0] || { cm: -20 };
    const second = play[1] || first;
    const pegAt = { nell: first, bert: jobs.bert?.do === 'POLISH' ? first : second };
    const spots = {
      door: [doorX - 2 * u, doorY], pram: [L.x(scene.pram.x) + 54 * u, L.y(scene.pram.z) + u], stick: [L.x(scene.stick.x) + 36 * u, L.y(scene.stick.z) - 2 * u],
      line: [homes.nell[0] + 14 * u, L.y(6)], basket: [bx + 45 * u, by + 1.5 * u],
    };
    // two at the pegs stand one at each side; one alone goes to the side where less is in his way
    const free = x => Math.min(Math.abs(x - L.x(scene.pram.x)) - 14 * u, Math.abs(x - L.x(scene.stick.x)), x - 20 * u, L.w - 20 * u - x);
    const both = (L.x(pegAt.nell.cm) + L.x(pegAt.bert.cm)) / 2, apart = Math.max(40 * u, Math.abs(L.x(pegAt.nell.cm) - L.x(pegAt.bert.cm)) / 2 + 26 * u), polish = L.x(pegAt.bert.cm);
    for (const who of ['nell', 'bert']) {
      const other = who === 'nell' ? 'bert' : 'nell', mine = jobs[who], theirs = jobs[other], held = scene.held === who, rest = P.REST[who], set = P.POSES[who];
      let base = who === 'bert' && near > 0.5 ? { ...rest, ...set.gap } : rest, p, job = mine, name = '';
      const turned = mine && (mine.do === 'BASKET' && free(bx - 45 * u) > free(bx + 45 * u) || mine.do === 'POLISH' && free(polish - 26 * u) > free(polish + 26 * u) + 8 * u); if (turned) base = P.flip(base);
      if (mine) { p = P.trick(who, mine.do, mine.since, mine.for, base, still); if (turned) p = P.flip(p); }
      else if (theirs && P.TRICKS[theirs.do] && P.TRICKS[theirs.do][who] && !(who === 'bert' && stage === 'in')) { job = theirs; p = P.trick(who, theirs.do, theirs.since, theirs.for, base, still); }
      else if (still) p = who === 'nell' ? { ...base, ...set.up } : base;
      else { name = who === 'bert' && stage !== 'out' ? 'gap' : pick(who) + slot; p = P.idle(who, who === 'bert' && stage !== 'out' ? 'gap' : pick(who), t, slot, base, false); }
      // the hour, the hand and the word
      if (n.asleep) p = P.blend(p, { ...rest, ...(who === 'nell' ? set.asleep : five % 9 < 5 ? set.five : set.fiveTip) }, ease('asleep' + who, 1, 3)); else mem['asleep' + who] = 0;
      if (n.stay && !job && !n.asleep) {
        const stay = stayed < 1.6 && !still ? set.stay : set.stayed;
        p = P.blend(p, { ...rest, ...stay }, ease('stay' + who, 1, stayed < 1.6 ? 16 : 3));
      } else mem['stay' + who] = 0;
      const drag = ease('drag' + who, held ? 1 : 0, 14); if (drag > 0.01) p = P.blend(p, { ...rest, ...set.dragged }, drag);
      // where
      const place = job && (P.PLACE[job.do] || {})[who], go = place ? clamp(p.go) : 0; let [x, y] = homes[who];
      x += (scene[who].dx || 0) * L.k;
      y = L.y(scene[who].z + (scene[who].dy || 0));
      if (who === 'bert') { x = mix(x, doorX, smooth(near)); y = mix(y, doorY, smooth(near)); }
      let spot = place !== 'peg' ? spots[place] : mine && mine.do === 'POLISH' ? [polish + (turned ? -26 : 26) * u, L.y(8)] : [both + (who === 'nell' ? -apart : apart), L.y(8)];
      if (turned && place === 'basket') spot = [bx - 45 * u, by + 1.5 * u];
      if (n.asleep) {
        // Nell sleeps against the handle, on the quiet side of the bell.
        const side = Math.cos(scene.pram.turn * TAU / 360) < 0 ? 1 : -1;
        if (who === 'nell' && side > 0) p = P.flip(p);
        const offset = who === 'nell' ? side * 33 : side > 0 ? 84 : 58;
        spot = [L.x(scene.pram.x) + offset * u,
          L.y(scene.pram.z) + (who === 'nell' ? -1.5 : 1) * u];
      }
      const w = n.asleep ? walk('fivewalk' + who, 1, 0.5) : (mem['fivewalk' + who] = 0, go); if (spot) { x = mix(x, spot[0], w); y = mix(y, spot[1], w); }
      x = clamp(x, 22 * u, L.w - 22 * u);
      // one thing cut short by another: what is left over of the old pose dies away in the new one, and nothing jumps
      { const what = [job && job.do, name, near > 0.5, !!turned].join(), m = mem['was' + who]; if (cold || !m || held) mem['rest' + who] = null; else if (m.what !== what) mem['rest' + who] = { p: P.less(m.p, p), x: m.x - x, y: m.y - y };
        const r = mem['rest' + who]; if (r) { const a = Math.exp(-dt * 8), b = Math.exp(-dt * 4); r.p = P.times(r.p, a); r.x *= b; r.y *= b; p = P.plus(p, r.p); x += r.x; y += r.y; }
        mem['was' + who] = { what, p, x, y }; }
      const s = held ? { p, v: cold || !mem[who] || !dt ? 0 : (x - mem[who][0]) / dt / u } : stride(who, p, x, y, who); if (held) mem[who] = [x, y]; p = s.p;
      if (drag > 0.01) { const sway = ease('sway' + who, clamp(s.v / 220, -1, 1), 9); p = { ...p, tilt: p.tilt + sway * 0.16, lean: p.lean + sway * 0.22, flx: p.flx - sway * 13, frx: p.frx - sway * 11, ea: p.ea + sway * 0.35, fa: p.fa - sway * 0.35 }; }
      if (!still && !drag) { const b = Math.sin(seconds * (n.asleep && who === 'nell' ? 1.1 : 1.7) + (who === 'nell' ? 0 : 1.3)); p = { ...p, sq: p.sq + b * 0.5, ea: p.ea + b * 0.02, fa: p.fa + b * 0.02 }; }
      out[who] = { p, x, y, job, mine, go, turned: !!turned, held, home: homes[who] };
    }
    // The brim comes up on the answer, after a moment to find it.
    const tHat = scene.hat;
    if (n.dress === 6 && tHat >= 0 && tHat < 3 && !n.asleep && !n.stay
        && !out.bert.job && !out.bert.held && !still) {
      const reach = smooth(tHat * 2) * smooth((3 - tHat) * 2);
      const tip = smooth((tHat - 0.5) * 2) * smooth((2.5 - tHat) * 2);
      const p = out.bert.p;
      out.bert.tip = tip;
      out.bert.p = P.blend(p, { ...P.REST.bert,
        hlx: -11 - 8 * tip, hly: -76 - 6 * tip, lid: 0.8 * tip,
        tilt: -0.12 * tip, mouth: 0.5 }, reach);
    }
    const b = out.bert, wantDoor = five ? 1 : stage === 'in' ? 0 : stage === 'out' || stage === 'job' ? 1 : 0.46 * (1 - b.p.door * 0.8);
    out.door = ease('door', wantDoor, wantDoor > (mem.door || 0) ? 11 : 5); out.stage = stage; out.basket = [bx, by, !!lost]; out.pegOf = pegAt; out.near = near; out.t = t;
    out.gone = (stage === 'in') && out.door < 0.06; return out;
  }

  // ------------------------------------------------------------------ the tape
  function path(scene, who) {
    const u = L.u, wy = L.base + 5 * u - W.WHEEL * u, R = W.RIM * u, xl = who.nell.home[0] - 25 * u, xr = who.bert.home[0] + 25 * u, top = [];
    // over the hill it lies as tight as a string: the upper hull of the turf and the two wheels
    for (const q of [[xl, wy - R], ...Array.from({ length: 41 }, (_, i) => { const cm = -W.HILL + i * W.HILL / 20; return [L.x(cm), L.hill(cm) - 1.8 * u]; }).filter(q => q[0] > xl && q[0] < xr), [xr, wy - R]]) {
      while (top.length > 1) { const a = top[top.length - 2], b = top[top.length - 1]; if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break; top.pop(); }
      top.push(q);
    }
    const wind = who.nell.job && who.nell.job.do === 'WINDING' ? clamp(who.nell.p.p * 3) : 0, sagTo = 12 * (1 - 0.5 * wind);
    const n = [who.nell.x + 2 * u, who.nell.y - 32 * u], b = [who.bert.x + (who.bert.p.hlx + 2) * u, who.bert.y + who.bert.p.hly * u], low = wy + R;
    const line = x => {
      const t = clamp((x - xl) / (xr - xl)), free = low + 4 * sagTo * u * t * (1 - t); if (!wind) return free;
      const s = clamp((x - n[0]) / (b[0] - n[0])), pull = x < n[0] ? mix(low, n[1], smooth((x - xl) / Math.max(1, n[0] - xl))) : x > b[0] ? mix(b[1], low, smooth((x - b[0]) / Math.max(1, xr - b[0]))) : mix(n[1], b[1], s) + 5 * u * 4 * s * (1 - s) * (1 - who.nell.p.p * 0.8);
      return mix(free, pull, wind);
    };
    // Show where the hand has taken the ribbon off its resting path.
    const grip = scene.tape.grip, cm = scene.tape.pull;
    const bend = (x, y) => {
      if (!grip || !cm) return y;
      const d = Math.hypot(x - grip.x, y - grip.y) / (55 * u);
      return y - Math.min(20 * u, Math.abs(cm) * L.k) * Math.exp(-d * d);
    };
    const pts = top.map(([x, y]) => [x, bend(x, y)]);
    const arc = (x, from) => {
      for (let i = 1; i < 8; ++i) {
        const a = from + Math.PI * i / 8;
        pts.push([x + Math.cos(a) * R, wy + Math.sin(a) * R]);
      }
    };
    const middle = pts.length + 3;
    arc(xr, -Math.PI / 2);
    for (let i = 0; i <= 40; ++i) {
      const x = mix(xr, xl, i / 40);
      pts.push([x, bend(x, line(x))]);
    }
    arc(xl, Math.PI / 2);
    pts.push(pts[0]);
    const run = [0]; for (let i = 1; i < pts.length; ++i) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const long = run[run.length - 1];
    return { pts, run, half: run[middle] / long, long,
      line: x => bend(x, line(x)), xl, xr, wy, wind };
  }
  /** brown ribbon, paler where it is worn, gold as thick as it is loud. Drawn in a few strokes: pieces alike go together */
  function tape(scene, T, at) {
    const t = scene.tape || {}, level = t.level || [], wear = t.wear || [], N = 200, u = L.u, wide = Math.max(4.2, 4.4 * u), step = T.long / N;
    const spots = []; for (let i = 0, k = 0; i <= N; ++i) { const d = i * step; while (k < T.run.length - 2 && T.run[k + 1] < d) ++k; const f = (d - T.run[k]) / ((T.run[k + 1] - T.run[k]) || 1); spots.push([mix(T.pts[k][0], T.pts[k + 1][0], f), mix(T.pts[k][1], T.pts[k + 1][1], f)]); }
    const stroke = (test, color, w) => { let any = false; g.beginPath(); for (let i = 0; i < N; ++i) if (test(i)) { any = true; g.moveTo(spots[i][0], spots[i][1]); g.lineTo(spots[i + 1][0], spots[i + 1][1]); } if (any) { g.strokeStyle = color; g.lineWidth = w; g.stroke(); } };
    // a place in the picture, 0..1 from her wheel over the hill, is a place round the lap; and back
    const w = scene.way, half = T.half, up = w && fract(w.b - w.a);
    const there = d => !w ? d : w.a + (d < half
      ? 1 - d / half * (1 - up) : up * (1 - (d - half) / (1 - half)));
    const back = f => {
      if (!w) return f;
      const v = fract(f - w.a);
      return v < up ? 1 - v / up * (1 - half) : (1 - v) / (1 - up) * half;
    };
    const of = (l, i) => l.length ? l[Math.floor(fract(there((i + 0.5) / N) - (w ? 0 : at)) * l.length) % l.length] || 0 : 0;
    g.lineCap = 'round'; g.lineJoin = 'round'; stroke(() => true, INK, wide + 2 * Math.max(0.9, 0.9 * u)); g.lineCap = 'butt';
    const lv = [], wr = []; for (let i = 0; i < N; ++i) { lv.push(Math.round(clamp(of(level, i)) * 4)); wr.push(Math.round(clamp(of(wear, i)) * 4)); }
    stroke(() => true, C.tape, wide); for (let k = 1; k <= 4; ++k) stroke(i => wr[i] === k, blend(C.tape, C.worn, k / 4), wide);
    for (let k = 1; k <= 4; ++k) stroke(i => lv[i] === k, k > 2 ? '#ffc93f' : C.gold, wide * (0.12 + k * 0.17));
    // marks along it, so that one sees it run, and the splice
    const spot = s => { const d = fract(back(s)) * N, i = Math.min(N - 1, Math.floor(d)); return [mix(spots[i][0], spots[i + 1][0], d - i), mix(spots[i][1], spots[i + 1][1], d - i), Math.atan2(spots[i + 1][1] - spots[i][1], spots[i + 1][0] - spots[i][0])]; };
    const cut = (s, l, w, c) => { const [x, y, a] = spot(s); g.save(); g.translate(x, y); g.rotate(a); g.transform(1, 0, -0.45, 1, 0, 0); g.fillStyle = c; g.fillRect(-l / 2, -w / 2, l, w); g.restore(); };
    for (let i = 1; i < 32; ++i) cut(at + i / 32, 1.1 * u, wide, blend(C.tape, INK, 0.55));
    cut(at, 6 * u, wide + 0.4, C.cream); cut(at, 0.9 * u, wide, INK);
  }

  // ------------------------------------------------------------------ a picture
  function draw(given, seconds) {
    const scene = read(given);
    const n = scene.night || {}, u = L.u, items = [], beat = (scene.bar || 0) * 4 + (scene.beat || 0);
    cold = !last || seconds < last || seconds - last > 0.5; dt = cold ? 0 : seconds - last; last = seconds;
    ground(n); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.setTransform(scale, 0, 0, scale, 0, 0);
    const who = act(scene, seconds), T = path(scene, who), { nell, bert } = who, tp = scene.tape || {}, at = tp.at != null ? tp.at : fract(seconds * (tp.speed || 0) / (tp.length || 700)), put = (x, y, go, sx = 1) => { g.save(); g.translate(x, y); g.scale(u * sx, u); pen.unit(u); go(); g.restore(); };
    tapePts = T.pts; hits = [];
    const hit = (id, x, y, rx, ry = rx, rank = 0) => hits.push({ id, x, y, rx: Math.max(FINGER, rx), ry: Math.max(FINGER, ry), rank });

    // the chimney goes on as chimneys do, and the neighbour's lamp comes on at the loud parts
    const sm = still ? 0.35 : seconds / 11; for (let i = 0; i < 4; ++i) { const t = fract(sm + i / 4), x = L.chimney[0] + (3.8 + Math.sin(t * 5 + i) * 3 * t + t * 9) * u, y = L.chimney[1] - (2 + t * 26) * u; g.globalAlpha = (1 - t) * 0.75 * Math.min(1, t * 8); put(x, y, () => pen.oval(0, 0, 2 + t * 5, 1.8 + t * 3.4, C.cream, { line: 0.9, off: 0, n: 8 })); g.globalAlpha = 1; }
    const lamp = ease('lamp', n.howl > 0 || (scene.out || 0) > 0.85 ? 1 : 0, n.howl > 0 ? 9 : 0.7);
    put(L.cottage[0], L.cottage[1], () => { pen.shape([[-2.6, -6.6], [2.6, -6.6], [2.6, -2], [-2.6, -2]], lamp > 0.25 ? '#ffd24a' : '#6d7c86', { raw: true, line: 0.9, off: 0 }); });
    put(L.x(-16), L.hill(-16) + 35 * u, () => W.clock(pen, n.clock || 0, still ? 0.5 : Math.sin(seconds * 3.2))); hit('clock', L.x(-16), L.hill(-16) + 35 * u, 17 * u);

    // the doors. Hers stands ajar, as she only came out for a moment
    const dx = L.x(W.DOOR), dy = L.base + 4 * u, knock = still ? 0 : ease('knock', scene.held === 'knocker' ? 1 : 0, scene.held === 'knocker' ? 30 : 18);
    put(L.x(-W.DOOR), dy, () => W.door(pen, 0.4), -1);
    const slip = () => put(who.stage === 'in' || who.stage === 'gap' ? dx - 27 * u : dx - 6 * u, who.stage === 'in' || who.stage === 'gap' ? dy + 5 * u : dy - 1 * u, () => { g.scale(0.92, 0.92); F.slipper(pen, who.stage === 'in' || who.stage === 'gap' ? -1 : 1); });
    const leaf = () => { slip(); put(dx, dy, () => W.door(pen, who.door, { knocker: true, knock })); };
    hit('door0', L.x(-W.DOOR), dy - 32 * u, 20 * u, 33 * u, 0.6); hit('door1', dx, dy - 32 * u, 20 * u, 33 * u, 0.6); if (who.door < 0.5) hit('knocker', dx, dy - 42 * u, 8 * u, 8 * u, -0.5);

    // what each holds is put into the hand before the figure is drawn
    const reach = (r, i, x, y, k) => { const f = i ? 'hr' : 'hl'; r.p = { ...r.p, [f + 'x']: mix(r.p[f + 'x'], (x - r.x) / u, k), [f + 'y']: mix(r.p[f + 'y'], (y - r.y) / u, k) }; };
    const pegs = scene.pegs.map(q => {
      const x = clamp(L.x(q.cm), T.xl + 14 * u, T.xr - 14 * u);
      return { ...q, x, y: T.line(x) };
    });
    const mine = r => r.mine?.do || '';
    const target = pegs[scene.pegs.indexOf(who.pegOf.bert)];
    const nudge = mine(bert) === 'AFTERYOU';
    if (target && mine(bert) === 'POLISH') {
      const k = smooth(bert.go * 2 - 1) * (bert.p.lift > 0.3 ? 1 : 0);
      const side = bert.turned ? -1 : 1;
      const hx = bert.turned ? -bert.p.hrx : bert.p.hlx;
      const hy = bert.turned ? bert.p.hry : bert.p.hly;
      reach(bert, bert.turned ? 1 : 0, target.x + side * (25 + hx) * u,
        target.y + (hy + 56) * u, k * bert.p.lift);
    }
    if (target && nudge) {
      const k = clamp(1 - Math.abs(bert.p.hly + 56) / 8) * bert.go;
      if (k > 0) reach(bert, 0, target.x + 5 * u, target.y - 4 * u, k);
    }

    // whoever is acting is not hidden by a pram
    const depth = r => { let y = Math.max(r.y, L.base + 5.2 * u); if (r.mine && r.go > 0.3) for (const q of [scene.pram, scene.stick]) if (Math.abs(L.x(q.x) - r.x) < 42 * u) y = Math.max(y, L.y(q.z) + 0.05); return y; };
    const figure = (id, r) => () => {
      const lift = clamp(-r.p.dy / 12); g.globalAlpha = 0.22; g.fillStyle = '#33401f'; g.beginPath(); g.ellipse(r.x + r.p.dx * u, r.y + 0.6 * u, (id === 'nell' ? 24 : 17) * u * (1 - lift * 0.35), 3.2 * u, 0, 0, TAU); if (!(id === 'bert' && who.near > 0.5)) g.fill(); g.globalAlpha = 1;
      const inDoor = id === 'bert' && who.near > 0.6 && who.stage === 'gap' && !r.held; g.save();
      if (inDoor) { // (in front of the line, or it would cross his face; but behind the door he is holding)
        const e = dx + W.edge(who.door) * u; g.beginPath(); g.rect(0, 0, dx - (W.DW - 1) * u, L.h); g.rect(dx - W.DW * u, dy - W.DH * u, Math.max(0, e - dx + W.DW * u), W.DH * u); g.clip();
      }
      const costume = { dress: n.dress || 0, tip: r.tip, pinch: mine(r) === 'MOTH' };
      put(r.x, r.y, () => F[id](pen, r.p, costume));
      g.restore();
    };
    const ears = () => { // shut. All of him is in, but for the one ear
      if (!who.gone || n.asleep) return; const tw = still ? 0 : Math.max(0, Math.sin(seconds * 2.3)) ** 12 * 0.5 + (scene.held === 'knocker' ? 0.7 : 0), x = dx - (W.DW - 1) * u;
      put(x, dy - 34 * u, () => { const l = []; for (let i = 0; i <= 4; ++i) { const a = -1.05 + tw * 0.5 - (i / 4) * (0.75 - tw); l.push([6 + Math.sin(a) * i * 8.4, -Math.cos(a) * i * 8.4]); } g.save(); g.beginPath(); g.rect(-60, -60, 60 + 0.6, 90); g.clip(); pen.shape(I.tube(l, 6.4, 5.6, 4), '#efe6d6', { raw: true, line: 1.8, seed: 69 }); pen.fill(I.tube(l.slice(1), 3.4, 1.8, 1.2), C.pink); g.restore(); });
    };

    items.push([L.base + 3.9 * u, leaf], [L.base + 5.1 * u, ears]);
    // the wheels, the line, the tape and the pegs
    const turn = at * T.long / (W.RIM * u) * (scene.way ? -1 : 1), lineY = L.base + 5 * u;
    items.push([lineY, () => {
      for (const x of [T.xl, T.xr]) put(x, lineY, () => W.wheel(pen, turn));
      g.strokeStyle = blend(INK, C.bark, 0.3); g.lineWidth = Math.max(1, 0.9 * u); g.beginPath(); for (let i = 0; i <= 30; ++i) { const x = mix(T.xl, T.xr, i / 30), y = T.line(x) - (8 + 2 * Math.sin(i / 30 * Math.PI)) * u; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      tape(scene, T, at);
      pegs.forEach((q, i) => put(q.x, q.y, () => {
        // A sixteenth can be only four pixels on a phone.
        const chosen = scene.chosen === 'peg' + i || (nudge && q === target);
        W.peg(pen, { ...q, chosen });
      }));
    }]);
    pegs.forEach((q, i) => hit('peg' + i, q.x, q.y - 2 * u, 8 * u, 16 * u, -0.25));
    if (!who.gone) items.push([depth(bert), figure('bert', bert)]);
    items.push([depth(nell), figure('nell', nell)]);
    if (T.wind > 0.05) items.push([depth(nell) + 0.1, () => put(nell.x, nell.y, () => { const c = Math.ceil(nell.p.p * 7); for (let i = 0; i < c; ++i) { const o = I.oval(-3 + i * 0.6, -25 + (i % 3), 5 + (i % 4) * 0.9, 9 + (i % 3) * 1.3, 0.5, 16); pen.brush(o, 3.4, { closed: true, seed: i }); pen.brush(o, 1.9, { closed: true, seed: i, ink: i % 3 === 1 ? C.gold : C.tape }); } })]);

    // the pram and its loudspeaker
    const px = L.x(scene.pram.x), py = L.y(scene.pram.z); let bell = [0, 0];
    items.push([py, () => put(px, py, () => { g.globalAlpha = 0.2; pen.dot(0, 0.8, 20, 3, '#33401f'); g.globalAlpha = 1; bell = W.pram(pen, { turn: scene.pram.turn || 0, out: scene.out, beat, still, roll: px / u }); })]);
    { const a = (scene.pram.turn || 0) / 180 * Math.PI; bell = [Math.cos(a) * 25, -35.5 + Math.sin(a) * 5]; hit('pram', px, py - 13 * u, 20 * u, 14 * u); hit('bell', px + bell[0] * u, py + bell[1] * u - 3 * u, 15 * u, 15 * u, -0.1); }
    // the microphone, its twig and its pole. He has the other end when it matters
    const sx = L.x(scene.stick.x), sy = L.y(scene.stick.z), job = mine(bert), holds = n.asleep ? 0 : job === 'NEARER' || job === 'STEPS' ? smooth(bert.go * 1.4 - 0.4) : 0, head = [sx, sy - (37 + 5 * holds * (job === 'NEARER' ? 1 : 0)) * u];
    const lay = [clamp(sx + 48 * u, 0, L.w - 6 * u), sy + 1 * u], hand = [bert.x + bert.p.hlx * u, bert.y + bert.p.hly * u], butt = [mix(lay[0], hand[0] + 9 * u, holds), mix(lay[1], hand[1] + (hand[1] - head[1]) * 0.08, holds)];
    items.push([sy, () => {
      if (holds < 0.6 || job === 'STEPS') put(sx, sy, () => W.mic(pen, {}));
      const mid = [mix(head[0], butt[0], 0.5), mix(head[1], butt[1], 0.5) + (job === 'NEARER' ? -5 * holds * u : 0)]; pen.unit(1); pen.line([butt, mid, head], 3.3 * u, { even: 1 }); pen.line([butt, mid, head], 1.5 * u, { ink: C.wood });
      put(head[0], head[1], () => W.micHead(pen, 0, 0, n.heard || 0));
      if (holds > 0.5) put(hand[0], hand[1], () => pen.oval(0, 0, 4.1, 3.8, '#efe6d6', { line: 1.5, seed: 7 }));
    }]);
    hit('stick', head[0], head[1], 11 * u, 11 * u, -0.1);
    // the wastebasket, only if something is thrown away
    const listening = job === 'BASKET'; if (who.basket[2] || listening) { const [x, y] = who.basket; items.push([y, () => put(x, y, () => W.basket(pen, 0))], [Math.max(y, listening ? depth(bert) : 0) + 0.1, () => put(x, y, () => W.basket(pen, 1))]); }
    // his breath on the peg; her moth
    if (job === 'POLISH' && bert.p.p > 0.02 && bert.p.p < 1.2) { const k = bert.p.p; items.push([depth(bert) + 0.2, () => put(bert.x - (bert.turned ? -27 : 27) * u, bert.y - 60 * u, () => { g.globalAlpha = 0.9 * Math.min(1, k * 1.5); for (const [x, y, r] of [[6, 2, 2.4], [1, 0, 3.6], [-5, -1, 4.6]]) pen.oval(x - k * 3, y, r * k, r * 0.8 * k, C.cream, { line: 1, off: 0, n: 7 }); g.globalAlpha = 1; })]); }
    if (mine(nell) === 'MOTH') {
      const s = P.span('MOTH', nell.mine.since, nell.mine.for);
      const hx = nell.x + (nell.p.hrx + 3) * u, hy = nell.y + (nell.p.hry - 7) * u;
      const c = clamp(s.t / (0.45 * s.n));
      let x = hx, y = hy, f = still ? 1 : Math.sin(seconds * 34);
      if (nell.p.q > 0.02) {
        const k = smooth((s.t - (s.n - 5)) / 4);
        x += Math.sin(k * 9) * 7 * u + k * 12 * u;
        y -= k * 50 * u;
        if (k > 0.98) x = -99;
      } else if (c < 1) {
        x = mix(T.xr - 30 * u, hx, c);
        y = mix(T.line(x) - 9 * u, hy, smooth(c * 4 - 3));
        if (!still) y += Math.sin(s.t * 2.6) * 3 * u * (1 - c);
      } else if (s.t <= 11 || s.t % 3 >= 0.5) f = 0.25;
      items.push([depth(nell) + 0.3, () => put(x, y, () => {
        g.scale(1.3, 1.3);
        W.moth(pen, 0, 0, f);
      })]);
    }
    if (n.asleep) items.push([bert.y + 0.3, () => put(bert.x + bert.p.hrx * u, bert.y + bert.p.hry * u, () => W.lunch(pen, 0, 0))]);

    // the far things first
    items.sort((a, b) => a[0] - b[0]); for (const q of items) q[1]();
    const body = (id, r, tall) => { const x = id === 'bert' && who.gone ? T.xr : r.x, y = id === 'bert' && who.gone ? lineY : r.y; hit(id, x, y - tall / 2 * u, (id === 'nell' ? 24 : 17) * u, tall / 2 * u, 0.1); };
    body('nell', nell, 64); body('bert', bert, 84);
    return who;
  }

  const near = (x, y) => { let d = 1e9; for (let i = 1; i < tapePts.length; ++i) { const a = tapePts[i - 1], b = tapePts[i], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = clamp(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l); d = Math.min(d, Math.hypot(x - mix(a[0], b[0], t), y - mix(a[1], b[1], t))); } return d; };
  const me = {
    fit: L.u, size, draw,
    where(id) {
      if (id === 'sky') return { x: L.w / 2, y: (L.base - L.tall) * 0.42, r: Math.min(L.w * 0.42, (L.base - L.tall) * 0.4) };
      if (id === 'tape') { const q = tapePts[Math.floor(tapePts.length * 0.22)]; return q ? { x: q[0], y: q[1], r: FINGER } : null; }
      const q = hits.find(z => z.id === id); return q ? { x: q.x, y: q.y, r: Math.max(q.rx, q.ry) } : null;
    },
    /** what is under a finger: the one whose middle is nearest, for its size, and the small ones before the large */
    at(x, y) {
      let best = null, low = 9;
      for (const q of hits) { const d = Math.hypot((x - q.x) / q.rx, (y - q.y) / q.ry); if (d <= 1 && d + q.rank < low) { low = d + q.rank; best = q.id; } }
      if (best && low < 1.5) return best; if (near(x, y) <= FINGER) return 'tape'; if (best) return best;
      return y < L.hill(L.cm(x)) - 8 * L.u ? 'sky' : null;
    },
    ground: (x, y) => ({ cm: Math.round(L.cm(x) * 10) / 10, z: L.z(y) }),
  };
  return me;
}
root.S88GoodnightArt = { make };
})(window);

// RIVETER. A place on the line is a fraction of the pattern. The slot number stays
// with a tap when it crosses another one, so its feedback, automation and LFOs follow.
(function (root) {
'use strict';
const taps = Array.from({ length: 16 }, (_, i) => i), base = i => 12 + 6 * i;
const clamp = x => Math.max(0, Math.min(1, x)), pick = (p, n) => Math.round(p * n / 100);
let gesture = 0;
const once = () => 'riveter.' + ++gesture;

// The two directions of the ruler. SongGrid::swayed includes the track's shuffle.
function ruler(p, song = {}, track) {
  const beats = [1, 2, 3, 4, 8, 12, 16][pick(p[0], 6)], grid = pick(p[1], 3);
  const gap = [1 / 16, 1 / 24, 1.5 / 16, 0][grid], mirror = p[3] >= 50;
  const swing = song.swing ?? 50, half = song.swingDiv === 8 ? 2 : 1, shuffle = song.tracks?.[track]?.shuffle || 0;
  const swung = x => {
    const a = x % (half * 2);
    return x + Math.min(a, half * 2 - a) * (swing / 50 - 1);
  };
  const sway = u => {
    if (grid === 1 || !p[2]) return u;
    const x = u * 4 * beats, pair = Math.floor(x / 2) * 2;
    const late = Math.min(shuffle / 200, (swung(pair + 2) - swung(pair + 1)) / 2);
    return u + (swung(x) + late * (1 - Math.abs(x - pair - 1)) - x) * p[2] / (400 * beats);
  };
  const snap = u => gap ? Math.min(1, Math.max(1, Math.round(u / gap)) * gap) : clamp(u);
  const turn = u => mirror ? clamp(1 + gap - u) : u;
  const at = v => sway(turn(snap(v / 100)));
  const time = u => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 20; ++i) { const mid = (lo + hi) / 2; if (sway(mid) < u) lo = mid; else hi = mid; }
    return snap(turn((lo + hi) / 2)) * 100;
  };
  let heard = beats;
  while (heard * 60 / Math.max(1, song.bpm || 120) > 16) heard /= 2;
  return { at, time, beats, heard, grid, gap, sway };
}
function shape(face) {
  const { small, sheet } = face, h = root.S88Plain?.h;
  const line = p => ruler(p, face.song?.(), face.place?.t);
  let lanes, lamps, last, when, key, html;
  function meter(word) {
    const a = face.place, m = root.S88;
    const t = a && (a.t ?? (a.group < 0 ? -1 - m.MAX_GROUPS : -1 - a.group));
    const row = word === 'live' && a && m.status?.mix?.insertNow?.find(r => r[0] === t && r[1] === a.slot && r.length === 127);
    if (row && row !== last) { last = row; when = performance.now(); }
    return row && performance.now() - when < 250 ? row : null;
  }
  const active = p => taps.filter(i => p[base(i) + 1] > 0);
  const pos = (p, k) => k % 6 === 4 ? pick(p[k], 24) / 24 : p[k] / 100;
  const value = (i, lane) => 'Tap ' + (i + 1) + ' · ' + face.value(base(i)) + ' · ' + face.value(base(i) + lane);
  function press(e, lane) {
    if (e.button) return;
    const el = e.currentTarget, r = el.getBoundingClientRect(), z = r.width / el.offsetWidth;
    const p = face.p(), scale = line(p), id = once(), live = active(p);
    const x = m => (m.clientX - r.left) / r.width, y = m => clamp((r.bottom - m.clientY - 12 * z) / (r.height - 24 * z));
    const distance = i => Math.abs(scale.at(p[base(i)]) - x(e)) * r.width;
    const near = live.sort((a, b) => distance(a) - distance(b) || Number(b === face.selected()) - Number(a === face.selected()))[0];
    const add = near == null || distance(near) > (e.pointerType === 'touch' ? 22 : 12);
    const i = add ? taps.find(n => !live.includes(n)) : near;
    if (i == null) return;
    e.preventDefault();
    const k = base(i), put = (q, v) => face.put(k + q, v, id);
    const end = () => { delete el.dataset.read; face.done(); };
    const set = m => {
      if (x(m) < -.02 || x(m) > 1.04 || m.clientY < r.top - 12 || m.clientY > r.bottom + 12) {
        put(1, 0); el.dataset.read = 'Remove tap ' + (i + 1); return;
      }
      put(0, add || Math.abs(m.clientX - e.clientX) > 2 ? scale.time(x(m)) : p[k]);
      if (lane !== 1 && !face.p()[k + 1]) put(1, p[k + 1] || 65);
      put(lane, lane === 4 ? Math.round(y(m) * 24) * 100 / 24 : Math.max(lane === 1 ? 1 : 0, Math.round(y(m) * 100)));
      el.dataset.read = value(i, lane);
    };
    if (!root.S88Hold.start(e, { move: set, end, cancel: end })) return;
    face.choose(i);
    el.focus({ preventScroll: true });
    if (add) {
      for (const q of [2, 3, 4, 5]) put(q, [50, 100, 50, 0][q - 2]);
      set(e);
    }
  }
  function keyed(e, lane) {
    const p = face.p(), i = face.selected(), k = base(i);
    const d = { ArrowUp: 1, ArrowDown: -1, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Delete' || e.key === 'Backspace') face.put(k + 1, 0, once());
    else if (e.key === 'Enter') face.put(k + 1, p[k + 1] ? 0 : 65, once());
    else if (d && /Left|Right/.test(e.key)) {
      const s = line(p), sign = p[3] >= 50 ? -d : d;
      face.put(k, 100 * clamp(p[k] / 100 + sign * (s.gap || .01)), once());
    } else if (d) face.put(k + lane, 100 * clamp(pos(p, k + lane) + d * (lane === 4 ? 1 / 24 : .05)), once());
    else return;
    e.preventDefault(); e.stopPropagation(); face.done();
  }
  const rows = [1, 2, 4];
  function mount(el) {
    if (small) return;
    lanes = rows.map(lane => h('div', { class: 'rv-lane', role: 'slider', tabindex: 0, 'aria-orientation': 'vertical',
      'data-k': 'pic.' + face.id + '.lane' + lane, onpointerdown: e => press(e, lane), onkeydown: e => keyed(e, lane) }));
    lamps = taps.map(() => h('i', { class: 'rv-lit', 'aria-hidden': 'true' }));
    el.append(...lanes); lanes[0].append(...lamps);
  }
  function draw(w, ht, p, scale, sel) {
    const left = small ? 0 : 54, width = w - left - (small ? 3 : 24), x = u => left + u * width;
    const top = small ? 0 : 24, high = ht - top;
    const out = [], text = (a, b, t) => out.push(`<text x="${a}" y="${b}">${t}</text>`);
    if (!small) {
      const count = scale.beats <= 4 ? scale.beats : scale.beats / 4;
      text(0, 16, scale.beats > 4 ? 'Bars' : 'Beats');
      for (let j = 0; j <= count; ++j) text(x(j / count) - 3, 16, j);
      const gap = scale.gap || 1 / 16;
      for (let j = 0; j * gap <= 1; ++j) {
        const a = x(scale.sway(j * gap));
        out.push(`<path class="fs-grid" d="M${a} ${top}v${high}"/>`);
      }
      for (let j = 0; j <= count; ++j) out.push(`<path class="fs-floor" d="M${x(j / count)} ${top}v${high}"/>`);
      lamps.forEach((l, i) => { l.style.left = scale.at(p[base(i)]) * 100 + '%'; });
    }
    const live = active(p).sort((a, b) => Number(a === sel) - Number(b === sel));
    for (const lane of small ? [1] : rows) {
      const y = top + high * (lane === 1 ? 0 : lane === 2 ? .5 : .75), height = small ? ht : high * (lane === 1 ? .5 : .25);
      const v = u => y + (small ? height * (1 - u) : 12 + (height - 24) * (1 - u));
      const floor = v(lane === 1 ? 0 : .5);
      if (!small) {
        const el = lanes[rows.indexOf(lane)], k = base(sel) + lane;
        Object.assign(el.style, { top: y + 'px', height: height + 'px', left: left + 'px', width: width + 'px' });
        el.setAttribute('aria-label', sheet.params[k].label); el.setAttribute('aria-valuenow', p[k]);
        el.setAttribute('aria-valuetext', value(sel, lane));
        el.dataset.song = face.id + '.p.' + k;
        text(0, y + 15, lane === 1 ? '100%' : lane === 2 ? 'Right' : '+12 st');
        text(0, y + height - 8, lane === 1 ? '0%' : lane === 2 ? 'Left' : '−12 st');
        out.push(`<path class="fs-floor" d="M${left} ${floor}h${width}"/>`);
      }
      for (const i of live) {
        const k = base(i), a = x(scale.at(p[k])), b = v(pos(p, k + lane)), chosen = i === sel;
        if (small) { out.push(`<path class="fs-stem" d="M${a} ${floor}V${b}"/>`); continue; }
        out.push(`<g class="rv-tap${chosen ? ' chosen' : ''}"><path d="M${a} ${floor}V${b}"/><circle cx="${a}" cy="${b}" r="${lane === 1 ? 11 : 6}"/>`);
        if (lane === 1) {
          out.push(`<text x="${a}" y="${b + 4}">${i + 1}</text>`);
          if (p[k + 5] >= 50) out.push(`<path class="rv-back" d="M${a - 13} ${b - 4}l-5 4 5 4"/>`);
        }
        out.push('</g>');
      }
    }
    return out.join('');
  }
  function look(w, ht, word) {
    const p = face.p(), s = line(p), sel = face.selected(), row = meter(word);
    const next = JSON.stringify([w, ht, p, sel, s.sway(1 / (4 * s.beats)), s.sway(2 / (4 * s.beats))]);
    if (key !== next) { key = next; html = draw(w, ht, p, s, sel); }
    const live = row && row.slice(3, 111), heard = live && line(live);
    if (!small) lamps.forEach((el, i) => {
      const opacity = row && row[2] > 0 ? clamp(Math.sqrt(row[111 + i] * .05)) : 0;
      if (opacity) el.style.left = heard.at(live[base(i)]) * 100 + '%';
      el.style.opacity = String(opacity);
    });
    const time = s.heard === s.beats ? face.value(0) : face.value(0) + ' ÷ ' + s.beats / s.heard;
    const text = small ? '' : time + ' · ' + active(p).length + '/16 · Press to add · Drag out to remove';
    return { html, at: {}, word: row ? 'live' : 'settings', text };
  }
  return { mount, look, handles: [], kinds: [], hear() {}, reset() { last = null; } };
}

// Thin takes the quieter half out. Fill splits the widest gap, leaving the taps
// as ordinary editable settings. Neither operation changes the slot of a survivor.
function change(p, fill) {
  const q = p.slice(), s = ruler(q), live = taps.filter(i => q[base(i) + 1]);
  if (!fill) {
    const order = live.sort((a, b) => p[base(b) + 1] - p[base(a) + 1]);
    for (const i of order.slice(Math.ceil(order.length / 2))) q[base(i) + 1] = 0;
  } else {
    const times = live.map(i => s.at(p[base(i)]));
    const places = Array.from({ length: s.gap ? Math.ceil(1 / s.gap) : 64 }, (_, j) => (j + 1) * (s.gap || 1 / 64));
    const distance = u => Math.min(u, ...times.map(t => Math.abs(t - u)));
    for (const i of taps.filter(i => !live.includes(i)).slice(0, Math.max(1, live.length))) {
      const u = places.map(t => s.at(100 * t)).sort((a, b) => distance(b) - distance(a))[0];
      if (distance(u) < .0001) break;
      q.splice(base(i), 6, s.time(u), 32, i % 2 ? 70 : 30, 82, 50, 0);
      times.push(u);
    }
  }
  return q;
}
function board({ ctx, sheet, h, control, shown }) {
  const add = k => { const el = control(k); shown.push(el); return el; };
  const select = h('select', { class: 'pl-pick', 'aria-label': 'Tap', onchange: () => ctx.choose(select.selectedIndex) },
    taps.map(i => h('option', null, sheet.params[base(i)].group)));
  const edit = fill => {
    const after = change(ctx.full(), fill);
    ctx.many(after, once()); ctx.host.paint(); ctx.refresh();
  };
  const tool = (text, fn) => h('button', { type: 'button', class: 'pl-b', onclick: fn }, text);
  const bar = h('div', { class: 'rv-tools' }, select, tool('Thin', () => edit(false)), tool('Fill', () => edit(true)));
  const own = h('div', { class: 'rv-set rv-own' });
  const all = h('div', { class: 'rv-set' }, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 'mix'].map(add));
  const keep = shown.length;
  ctx.choose = i => {
    if (i === ctx.selected) return;
    ctx.selected = select.selectedIndex = i;
    shown.splice(keep);
    own.replaceChildren(...[0, 1, 2, 3, 4, 5].map(n => add(base(i) + n)));
    ctx.refresh();
  };
  ctx.choose(0);
  return h('div', { class: 'rv-board' }, bar, own, all);
}
root.S88Riveter = { shape, board, ruler, change };
})(typeof window !== 'undefined' ? window : globalThis);

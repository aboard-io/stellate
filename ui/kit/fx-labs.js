// The shared board inside fx-face. Controls, gestures, taps, comparison and listening
// belong to the ordinary face. This file holds only layout, selection and the preset bank.
(function (W) {
'use strict';
const msg = (key, args) => W.S88L10n.t('labs-' + key, args);
const clamp = x => Math.max(0, Math.min(100, x));
const wave = n => n === 7 ? msg('follower') : n > 4 ? msg('envelope', { n: n - 4 }) : msg('wave', { n });
const sequence = n => Array.from({ length: n }, (_, i) => i);
function order(n, code) {
  const a = sequence(n);
  for (let i = 0; i < n; ++i) {
    const j = i + code % (n - i);
    [a[i], a[j]] = [a[j], a[i]];
    code = Math.floor(code / (n - i));
  }
  return a;
}

// Group by the job of the sound, keeping the original choice numbers in songs.
function groups(kind, pick) {
  const jobs = kind === 'filter' ? {
    cuts: [1,2,3,4,5,22,23,24,25,38,39,40],
    peaks: [6,7,26,27,48,56],
    round: [8,9,10,11,12,41,42,43,44,45,46,47,52,55],
    rough: [13,14,15,16,28,29,30,31,32,49,50,51,53,54],
    talk: [17,18,19,57],
    teeth: [20,21],
    colour: [33,34,35,36,37],
  } : {
    bends: [1,2,3,4,5,6,7,8,9,12,13],
    crush: [10,11,14,28],
    circuits: [15,16,17,18,19,20,21],
    colour: [22,23,24],
    level: [25,26,27],
  };
  return [['', [pick[0]]], ...Object.entries(jobs).map(([name, ids]) => [msg(name), ids.map(i => pick[i])])];
}

function field(ctx, k) {
  const { sheet } = ctx, q = sheet.params[k];
  if (sheet.lab.kind !== 'drive' || !q.id.startsWith('AMOUNT')) return q;
  const part = Math.round(ctx.full()[k-2]*.28);
  if (part >= 22 && part <= 24)
    return { ...q, label: msg('cutoff'), low: 40, high: 19200, scale: 'exp', unit: 'Hz' };
  return q;
}

function board({ h, ctx, sheet, control, shown, status, wider }) {
  const { host } = ctx, { sources, matrix } = sheet.lab;
  const count = (sources - 9) / 7, last = count === 2 ? 1 : 23;
  const btn = (label, action) => h('button', { type: 'button', class: 'pl-b pl-q', onclick: action }, label);
  const pick = (label, items, v, change) => h('select', { class: 'pl-pick', 'aria-label': label,
    onchange: e => change(+e.target.value) }, items.map(([value, s]) => h('option', { value, selected: value === v }, s)));
  const front = h('div', { class: 'lab-front' });
  for (const k of [0, 1, 2, 3, 'mix']) {
    const c = control(k);
    front.append(c); shown.push(c);
  }
  const pane = h('div', { class: 'lab-pane' }), tabs = h('div', { class: 'lab-tabs' });
  const el = h('div', { class: 'lab' }, front, h('div', { class: 'lab-detail' }, tabs, pane));
  let selected = 0, page = 'parts', key = '', local = true, src = 1, dst = 0, via = 0, controls = [];
  const change = action => {
    const p = ctx.full();
    action(p);
    ctx.recall(p);
  };
  ctx.admit = p => {
    if (W.S88.labCost(ctx.x().type, p) <= 1536) return true;
    status(msg('full'));
    return false;
  };
  ctx.recall = (p, extra = {}) => {
    const type = ctx.x().type;
    if (!ctx.admit(p)) return;
    if (ctx.drafts) {
      const draft = ctx.drafts[ctx.drafts.on];
      draft.p = p.slice();
      if (extra.mix != null) draft.mix = extra.mix;
      ctx.drafts.audio.changed();
    } else {
      const args = { type, p };
      if (extra.mix != null) args.mix = extra.mix;
      if (extra.on != null) args.on = extra.on;
      if (host.run('insert.lab', args) === false) return status(msg('full'));
    }
    status(''); key = ''; host.paint(); ctx.refresh();
  };
  const choose = tab => { page = tab; key = ''; show(); };
  ctx.more = more => choose(more ? 'matrix' : 'parts');
  function openMatrix(lab) {
    local = lab;
    if (wider.getAttribute('aria-expanded') !== 'true') wider.click();
    choose('matrix');
    pane.scrollIntoView({ block: 'nearest' });
  }
  el.matrix = openMatrix;
  function show() {
    ctx.selected = selected;
    const p = ctx.full(), seq = order(count, Math.round(p[matrix - 1] * last / 100));
    const trackWires = page === 'matrix' && !local ? sheet.params.slice(0, matrix).flatMap((q, k) =>
      sheet.lab.fields[k][3] ? [] : ctx.moves.routes(k).map(([r,i]) => [k,i,r.src,r.via])) : [];
    const now = [page, selected, local, src, dst, via, trackWires, !!ctx.drafts, ...p.filter((_, k) => sheet.lab.fields[k][3])].join(',');
    if (key !== now) {
      key = now; controls = [];
      const add = k => { const c = control(k); controls.push(c); return c; };
      tabs.replaceChildren();
      const tab = (label, active, go) => {
        const b = btn(label, go); b.setAttribute('aria-pressed', String(active)); tabs.append(b);
      };
      for (const i of seq) {
        const k = 9 + 7 * i, title = W.S88FxShapes.markAt(sheet.params[k], p[k]);
        tab(String.fromCharCode(65 + i) + ' · ' + title, page === 'parts' && i === selected, () => { selected = i; choose('parts'); });
      }
      tab(msg('path'), page === 'path', () => choose('path'));
      pane.replaceChildren();
      pane.classList.toggle('matrix', page === 'matrix');
      if (page === 'path') {
        pane.append(add(4));
        if (p[4] >= (count === 2 ? 100 : 50)) {
          pane.append(add(5));
          if (count === 4 && p[4] >= 75) pane.append(add(7));
          if (count === 4 && p[4] === 100) pane.append(add(8));
        } else if (p[4]) pane.append(add(6));
        for (let k = matrix - 5; k < matrix - 1; ++k) pane.append(add(k));
        pane.append(h('span', null, msg('cost', { n: W.S88.labCost(ctx.x().type, p) })));
      } else if (page === 'parts') {
        const k = 9 + 7 * selected;
        pane.append(add(k));
        if (p[k]) {
          if (p[4] >= (count === 2 ? 100 : 50)) pane.append(add(k + 1));
          const part = Math.round(p[k]*.28);
          const simple = count === 4 && (part === 14 || part >= 22);
          for (const j of simple ? [2, 5, 6] : [2, 3, 4, 5, 6]) pane.append(add(k + j));
        }
        for (const d of [-1, 1]) {
          const i = seq.indexOf(selected), j = i + d;
          if (j < 0 || j >= count) continue;
          pane.append(btn(msg(d < 0 ? 'earlier' : 'later'), () => change(v => {
            [seq[i], seq[j]] = [seq[j], seq[i]];
            v[matrix - 1] = Math.round(100 * sequence(last + 1).find(n => String(order(count, n)) === String(seq)) / last);
          })));
        }
      } else {
        const sourcesList = sequence(7).map(i => [i + 1, wave(i + 1)]);
        const dests = sheet.params.flatMap((q, i) => i >= matrix || sheet.lab.fields[i][3] || (local && i >= sources && i < sources + 18) ? [] :
          [[i, (i >= 9 && i < sources ? String.fromCharCode(65 + Math.floor((i - 9) / 7)) + ' · ' : '') + q.label]]);
        if (!dests.some(([k]) => k === dst)) dst = 0;
        const MV = W.S88Movers, track = MV.ALL.map(n => [n, MV.name(n)]);
        if (!local && !track.some(([k]) => k === src)) src = track[0][0];
        pane.append(btn(msg('track'), () => { local = false; src = MV.LFOS[0]; choose('matrix'); }),
          btn(msg('local'), () => { local = true; src = 1; choose('matrix'); }));
        pane.children[+local].setAttribute('aria-pressed', 'true');
        pane.append(pick(msg('source'), local ? sourcesList : track, src, n => { src = n; choose('matrix'); }),
          pick(msg('destination'), dests, dst, n => { dst = n; choose('matrix'); }));
        if (local) pane.append(pick(msg('via'), [[0, msg('via') + ' · ' + msg('none')], ...sourcesList], via, n => { via = n; }));
        const rows = sequence(32).map(i => matrix + 3 * i);
        const plus = btn(msg('add'), () => {
          if (!local) { ctx.moves.add(dst, src); host.paint(); choose('matrix'); return; }
          const k = rows.find(k => p[k] % 8 === src && p[k + 1] === dst) ?? rows.find(k => !p[k]);
          if (k == null) return status(msg('full'));
          change(v => { if (!v[k]) v[k + 2] = 60; v[k] = src + via * 8; v[k + 1] = dst; });
        });
        plus.disabled = !local && (!!ctx.drafts || !ctx.moves.dest(dst));
        pane.append(plus);
        if (local) {
          for (const k of rows) if (p[k]) {
            const label = wave(p[k] % 8) + ' → ' + (dests.find(d => d[0] === p[k + 1])?.[1] || '—');
            pane.append(h('div', { class: 'lab-wire' }, h('span', null, label + (p[k] > 7 ? ' · ' + msg('via') + ' ' + wave(p[k] >> 3) : '')),
              add(k + 2), btn(msg('remove'), () => change(v => { v[k] = v[k + 1] = 0; v[k + 2] = 50; }))));
          }
          const base = sources + (src <= 4 ? 3 * (src - 1) : 12 + 2 * (src - 5));
          for (let j = 0; j < (src <= 4 ? 3 : 2); j++) pane.append(add(base + j));
        } else for (const [k, i, from, by] of trackWires) {
          const label = dests.find(d => d[0] === k)?.[1], read = () => ctx.moves.routes(k).find(([,n]) => n === i)?.[0].amt ?? 0;
          const depth = W.S88Controls.control({ id: host.id + '.move.' + i, label: msg('depth'), shape: 'slider',
            min: -100, max: 100, def: 25, value: read(), format: v => Math.round(v) + '%',
            set: (v, merge) => ctx.moves.amount(i, Math.round(v), merge), done: host.paint });
          controls.push({ show() { depth.sees(read()); } });
          const viaPick = pick(msg('via'), [[0, msg('via') + ' · ' + msg('none')], ...track], by || 0,
            n => { ctx.moves.via(i, n); choose('matrix'); });
          pane.append(h('div', { class: 'lab-wire' }, h('span', null, MV.name(from) + ' → ' + label),
            depth, btn(msg('remove'), () => { ctx.moves.off(i); choose('matrix'); }), viaPick));
        }
      }
    }
    for (const c of controls) c.show();
  }
  shown.push({ show });
  return el;
}

// A portable SPL data literal. Only a bounded list of numbers is accepted on import.
const encode = x => '# ' + x.type + ' 1\nlet sound = ' + JSON.stringify([x.mix, x.on, ...x.p]) + '\n';
function decode(type, text) {
  const prefix = '# ' + type + ' 1\nlet sound = ';
  if (text.length > 8192 || !text.startsWith(prefix)) throw Error(type);
  const a = JSON.parse(text.slice(prefix.length));
  if (!Array.isArray(a) || a.length !== W.S88.LABS[type].fields.length + 2 ||
      !a.every(v => Number.isFinite(v) && v >= 0 && v <= 100) || ![0, 1].includes(a[1])) throw Error(type);
  return { type, mix: a[0], on: a[1], p: a.slice(2) };
}
function library(ctx, status) {
  const type = ctx.x().type, id = 's88.labs.' + type;
  let entries;
  try { entries = JSON.parse(localStorage.getItem(id) || '[]'); } catch { entries = []; }
  const save = next => {
    try { localStorage.setItem(id, JSON.stringify(next)); status(''); }
    catch { status(msg('failed')); }
  };
  const naming = (value, replacing) => {
    const name = W.prompt(msg(replacing ? 'rename' : 'save'), replacing?.name || '')?.trim().slice(0, 28);
    if (!name || entries.some(e => e.name === name)) return;
    save([...entries.filter(e => e !== replacing), { name, value }]);
  };
  const load = text => {
    try { const value = decode(type, text); ctx.recall(value.p, value); }
    catch { status(msg('failed')); }
  };
  const current = () => encode({ type, p: ctx.full(), mix: ctx.x().mix ?? 100, on: ctx.x().on ?? 1 });
  return [{ label: msg('save'), go: () => naming(current()) },
    { label: msg('export'), go() {
      const a = document.createElement('a');
      a.download = type.toLowerCase() + '.spl'; a.href = URL.createObjectURL(new Blob([current()], { type: 'text/plain' }));
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } },
    { label: msg('import'), go() {
      const file = document.createElement('input'); file.type = 'file'; file.accept = '.spl';
      file.onchange = async () => { const f = file.files[0]; if (f) load(f.size <= 8192 ? await f.text() : ''); };
      file.click();
    } }, ...entries.flatMap(e => [{ label: e.name, go: () => load(e.value) },
      { label: msg('rename') + ' · ' + e.name, go: () => naming(e.value, e) },
      { label: msg('delete') + ' · ' + e.name, go: () => { if (W.confirm(msg('delete-ask'))) save(entries.filter(q => q !== e)); } }]), '-'];
}

// Settings only. For a nonlinear or time-dependent solver show its centres
// instead of claiming an impulse response. Linear cuts use the TPT mapping.
function shape(face) {
  const filter = face.sheet.lab.kind === 'filter', small = face.small;
  let w = 1, h = 1;
  const handles = (filter ? [0, 1, 18, 19] : [0, 2]).map(k => {
    const across = k === 0 || k === 18;
    return { k, role: across ? 'x' : 'y', drag: (dx, dy, v) => clamp(v + (across ? dx / w * (k === 18 ? 59.79 : 100) : -dy / h * (k === 19 ? 50 : 100))) };
  });
  function look(width, height) {
    const p = face.p(), at = {}, a = small ? 2 : 36, b = small ? 2 : 18;
    w = Math.max(1, width - a - b); h = Math.max(1, height - b - (small ? 2 : 30));
    const X = u => a + u * w, Y = v => b + (1 - v) * h;
    const line = (d, c = 'fs-in') => '<path class="' + c + '" d="' + d + '"/>';
    const graph = fn => line(sequence(181).map(i => (i ? 'L' : 'M') + X(i / 180).toFixed(2) + ' ' + Y(clamp(100 * fn(i / 180)) / 100).toFixed(2)).join(' '), 'fs-out');
    const label = (x, y, t) => small ? '' : '<text x="' + x + '" y="' + y + '" text-anchor="middle">' + t + '</text>';
    let html = '';
    for (let i = 0; i <= 4; ++i) html += '<path stroke="#9da6ab" opacity=".25" d="M' + X(i/4) + ' ' + b + 'v' + h + 'M' + a + ' ' + Y(i/4) + 'h' + w + '"/>';
    let text = '';
    const kind = k => Math.round(p[k] * (filter ? .57 : .28));
    if (filter) {
      const sections = [9, 16].map(k => ({
        f: clamp(p[0] + (p[k+2] - 50) / .597947) / 100,
        r: clamp(p[1] + 2 * (p[k+3] - 50)) / 100, kind: kind(k)
      }));
      const simple = !p[4] && sections.every(s => s.kind <= 4);
      const hz = t => Math.tan(Math.PI * 20 * 1000 ** t / 48000);
      html += line('M' + a + ' ' + Y(.8) + 'h' + w);
      if (simple) html += graph(t => {
        let gain = 1;
        for (const s of sections) if (s.kind) {
          const r = hz(t) / hz(s.f), d = 2 - 1.92 * s.r;
          gain *= [1, 1, r*r, r, Math.abs(1-r*r)][s.kind] / Math.hypot(1-r*r, d*r);
        }
        return .8 + Math.log10(Math.max(1e-5, gain)) / 3;
      });
      for (const [i, s] of sections.entries()) if (s.kind) {
        const x = X(s.f), y = Y(s.r);
        html += line('M' + x + ' ' + Y(0) + 'V' + y, 'fs-out thin');
        html += label(x, y - 13, i ? 'B' : 'A');
        at[i ? 'x18' : 'x0'] = [x,y]; at[i ? 'y19' : 'y1'] = [x + (s.f > .8 ? -42 : 42), y];
      }
      html += label(16, b+6, '100%') + label(16, Y(0), '0%') + label(X(0), height-8, '20') +
        label(X(.5), height-8, msg('frequency')) + label(X(.98), height-8, '20k');
    } else {
      const i = face.selected?.() || 0, k = 9 + 7*i;
      const curve = kind(k)-1, db = Math.min(48,p[k+2]*.48+(p[0]*.48-12)*p[k+4]/100), bite = p[2]/50-1;
      text = String.fromCharCode(65+i) + ' · ' + W.S88FxShapes.markAt(face.sheet.params[k],p[k]);
      const lean = Math.min(1,Math.max(-1,p[k+3]/50-1+.45*bite*Math.abs(bite)*p[k+4]/100));
      html += line('M'+a+' '+Y(0)+'L'+X(1)+' '+b);
      const fn = u => .5 + .5 * W.S88Furnace.curve(curve,db,lean,2*u-1);
      if (curve>=0 && curve<13) html += graph(fn);
      const knee = .56 + .39*(1-p[0]/100);
      at.x0 = [X(knee),Y(curve>=0 && curve<13 ? clamp(fn(knee)*100)/100 : .7)];
      at.y2 = [X(.5),Y(p[2]/100)];
      html += label(16, b+6, '+1') + label(16,Y(.5),msg('out')) + label(16,Y(0),'−1') +
        label(a,height-8,'−1') + label(X(.5),height-8,msg('in')) + label(X(1),height-8,'+1');
    }
    return { html, at, word: 'settings', text };
  }
  return { handles, look, kinds: [], hear() {} };
}
W.S88Labs = { field, groups, board, shape, library, encode, decode };
})(window);

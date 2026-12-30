// Arrange uses the same marks as the Map. Keep the music in bars and the type
// and row heights in pixels. Only the horizontal coordinates change with zoom.
import { create } from './lib/atlas/gl.js';

/** @typedef {import('./lib/atlas/index.js').Op} Mark */
/** @typedef {{ from:number, top:number, w:number, h:number, ppb:number }} View */
/** @typedef {{ at:number, long:number, hue:string, cut:boolean, on:boolean,
 * words:[string, number][] }} Harmony */
/** @typedef {{ from:number, to:number, more:boolean, run:boolean, less:number, word:string }} Part */
/** @typedef {{ off:number, cyc:number, hits:{ at:number, l?:number, n?:number }[] }} Cycle */
/** @typedef {{ name:string, kind:string, cycles:(a:number,b:number)=>Iterable<Cycle> }} Figure */
/** @typedef {{ ground:string, line:string, ink:string, soft:string, face:string, white:string,
 * paper:string, black:string, hot:string, tick:string, fine:string, loop:string, selected:string,
 * tape:string, builder:string, machine:string }} Palette */
/** @typedef {(name:string, width:number, size:number)=>string} Fit */

/** @typedef {{ len:number, spans?:object, notes:{s:number,n:number,l?:number,v?:number}[] }} Pattern */
/** @typedef {{ from:number, to:number, p:number, k:number, phase:number,
 * name:string, pat:Pattern }} CellPiece */
/** @typedef {{ from:number, to:number, list:CellPiece[] }} CellView */

/** One copy of each pattern, including its pitch range, even in a long song.
 * @param {Pattern} p @param {number} spb @param {number} pads */
function pattern(p, spb, pads) {
  let low = 127, high = 0, tail = 0;
  for (const q of p.notes) {
    low = Math.min(low, q.n);
    high = Math.max(high, q.n);
    tail = Math.max(tail, q.s + (q.l ?? 1) - p.len);
  }
  if (high - low < 11) {
    const mid = (low + high) / 2;
    low = mid - 6;
    high = mid + 6;
  }
  const notes = p.notes.map(q => ({
    at: q.s / spb, length: (q.l ?? 1) / spb, pitch: pads ? q.n : high - q.n,
    velocity: (q.v ?? 100) / 127
  })).sort((a, b) => a.at - b.at);
  return { notes, period: p.len / spb, tail: tail / spb,
    lines: pads ? Math.max(8, pads) : high - low + 1, repeats: !p.spans };
}

/** @param {CellView | undefined} a @param {CellView | undefined} b */
function meets(a, b) {
  const x = a?.list[0], y = b?.list[0];
  return !!(x && y && a.list.length === 1 && b.list.length === 1 && a.to === b.from &&
    !x.phase && !y.phase && x.p === y.p && x.k !== y.k);
}

/** @param {CellView[]} all @param {number} spb @param {number} pads
 * @param {(first:CellPiece)=>string} title @param {Figure[]} figures */
function track(all, spb, pads, title, figures = []) {
  /** @type {Map<Pattern, ReturnType<typeof pattern>>} */
  const patterns = new Map();
  const clips = all.map((q, i) => {
    const pieces = q.list.map(d => {
      let music = patterns.get(d.pat);
      if (!music) {
        music = pattern(d.pat, spb, pads);
        patterns.set(d.pat, music);
      }
      return { k: d.k, from: d.from / spb, to: d.to / spb, start: (d.from - d.phase) / spb, music };
    });
    const more = meets(all[i - 1], q), run = meets(q, all[i + 1]);
    const name = !more && q.list[0] ? title(q.list[0]) : '';
    return { from: q.from / spb, to: q.to / spb, end: q.to / spb, more, run, name, pieces };
  });
  // Each button still has its own clip. Only the name spans the run.
  let end = 0;
  for (let i = clips.length - 1; i >= 0; --i) {
    const q = clips[i];
    if (!q) continue;
    if (!q.run) end = q.to;
    q.end = end;
  }
  return { clips, pads, spb, drum: pads ? .8 / spb : 0, figures };
}

/** @typedef {ReturnType<typeof track>} Music */
/** @typedef {{ y:number, h:number, music?:Music, color?:string, muted?:boolean,
 * chords?:Harmony[], pad?:{ index:number, skip:boolean[] } }} Row */
/** @typedef {{ bar:number, beat:number }} Meter */

class Picture {
  /** @param {View} view @param {Palette} colors */
  constructor(view, colors) {
    this.v = view;
    this.c = colors;
    /** @type {Mark[]} */
    this.list = [];
  }
  /** @param {number} bar */
  x(bar) { return bar * this.v.ppb - this.v.from; }

  /** @param {number} x @param {number} y @param {number} w @param {number} h
   * @param {string} color @param {number} [a] @param {number} [r]
   * @param {string} [id] @param {number} [line] */
  box(x, y, w, h, color, a = 1, r = 0, id = '', line = 0) {
    if (x >= this.v.w || x + w <= 0 || w <= 0 || y >= this.v.h || y + h <= 0) return;
    this.list.push({ op: 'rect', x, y, w, h, color, a, r, id, line });
  }
  /** @param {number} x @param {number} y @param {number} w @param {string} text
   * @param {number} size @param {string} color @param {number} [a] */
  word(x, y, w, text, size, color, a = 1) {
    if (text && x < this.v.w && x + w > 0 && y >= 0 && y - size < this.v.h)
      this.list.push({ op: 'text', text, x, y, size, weight: 600, color, a, most: w, role: 'note' });
  }
  /** Cut a round box at a straight join. @param {number} x @param {number} y
   * @param {number} w @param {number} h */
  cut(x, y, w, h) { this.list.push({ op: 'clip', x, y, w, h }); }
  done() { this.list.push({ op: 'unclip' }); }

  /** @param {Music['clips'][number]} clip @param {number} drum @param {number} y
   * @param {number} h @param {number} alpha */
  notes(clip, drum, y, h, alpha) {
    const { ppb, w } = this.v;
    for (const d of clip.pieces) {
      const left = this.x(d.from), right = this.x(d.to) - (d.to === clip.to && !clip.run ? 1 : 0);
      if (right <= 0 || left >= w) continue;
      const { period, lines, notes, repeats } = d.music, step = period * ppb;
      if (!(step > 0)) continue;
      const height = h / lines, nh = Math.max(1.6, Math.min(5, height * .8));
      const origin = this.x(d.start);
      // A long note or a minimum-width hit can reach in from an earlier lap.
      const first = Math.max(0, Math.floor((-origin - d.music.tail * ppb - 2.4) / step));
      /** Last stroke of each pitch. Join gaps smaller than half a pixel.
       * @type {Map<number, Extract<Mark, {op:'rect'}>>} */
      const last = new Map();
      for (let i = first; ; ++i) {
        const at = origin + i * step;
        if (at >= Math.min(w, right)) break;
        if (repeats && step >= 6 && at > left + 1 && at < right - 2)
          this.box(Math.round(at), y - 3, 1, h + 6, this.c.white, alpha * .25);
        for (const n of notes) {
          const start = at + n.at * ppb + 1;
          if (start >= right || start >= w) break;
          const length = Math.max(1.4, drum ? Math.min(drum * ppb, 5) : n.length * ppb - 1);
          const x = Math.max(left, start), end = Math.min(right, start + length);
          if (end <= 0 || end <= x) continue;
          const prev = last.get(n.pitch);
          if (prev && x <= prev.x + prev.w + .5) {
            prev.w = Math.max(prev.w, end - prev.x);
            continue;
          }
          const top = y + (n.pitch + .5) * height - nh / 2;
          if (top + nh <= 0 || top >= this.v.h) continue;
          /** @type {Extract<Mark, {op:'rect'}>} */
          const mark = { op: 'rect', x, y: top, w: end - x, h: nh, r: 0,
            color: this.c.white, a: alpha * .475 * (1 + n.velocity), id: 'note' };
          this.list.push(mark);
          last.set(n.pitch, mark);
        }
      }
    }
  }

  /** An expanded drum row uses the same pattern, with height for velocity.
   * @param {Music} music @param {NonNullable<Row['pad']>} pad @param {number} y
   * @param {number} height @param {string} color @param {number} alpha */
  hits(music, pad, y, height, color, alpha) {
    const { from, ppb, w } = this.v, count = music.pads;
    const width = Math.max(1, Math.min(6, ppb / music.spb * .7));
    for (const clip of music.clips) for (const d of clip.pieces) {
      if (pad.skip[d.k] || this.x(d.to) + width <= 0 || this.x(d.from) >= w) continue;
      const { period, notes } = d.music;
      if (!(period > 0)) continue;
      const first = Math.max(0, Math.floor(((from - width) / ppb - d.start) / period));
      for (let i = first; ; ++i) {
        const at = d.start + i * period;
        if (at >= d.to || this.x(at) >= w) break;
        for (const n of notes) {
          if (n.at >= period || at + n.at >= d.to) break;
          if (at + n.at < d.from || ((n.pitch % count) + count) % count !== pad.index) continue;
          const h = (height - 12) * (.3 + .7 * n.velocity);
          this.box(this.x(at + n.at), y + height - 6 - h, width, h, color, alpha, 0, 'hit');
        }
      }
    }
  }

  /** @param {Music} music @param {number} y @param {number} height @param {string} color
   * @param {number} alpha @param {Fit} fit */
  clips(music, y, height, color, alpha, fit) {
    const { ppb, from, w } = this.v, h = height - 5;
    for (const q of music.clips) {
      const x = this.x(q.from), wide = (q.to - q.from) * ppb - (q.run ? 0 : 1);
      if (x >= w) break;
      if (x + wide <= 0 || wide <= 0) continue;
      const a = q.more ? 5 : 0, b = q.run ? 5 : 0;
      if (a || b) this.cut(x, y + 2, wide, h);
      this.box(x - a, y + 2, wide + a + b, h, color, alpha, 5, 'clip');
      if (a || b) this.done();
      this.cut(x, y + 2, wide, 16);
      this.box(x - a, y + 2, wide + a + b, h, this.c.black, .2 * alpha, 5);
      this.done();
      if (q.more) this.box(Math.round(x), y + 18, 1, h - 16, this.c.white, .5 * alpha);
      this.notes(q, music.drum, y + 21, h - 22, alpha);
    }
    for (const q of music.clips) {
      const x = this.x(q.from), width = (q.end - q.from) * ppb - 1;
      if (q.name && x < w && x + width > 0)
        this.word(x + 6, y + 14, width, fit(q.name, width, 11), 11, this.c.white, alpha);
    }
    const unit = ppb / 16, band = Math.floor((height - 6) / Math.min(3, music.figures.length));
    alpha *= music.clips.length ? .42 : .88;
    music.figures.slice(0, 3).forEach((sq, i) => {
      const top = y + 3 + i * band, bh = band - 2, tape = sq.kind === 'tape';
      const fill = tape ? this.c.tape : sq.kind === 'builder' ? this.c.builder : this.c.machine;
      let first = true;
      for (const { off, cyc, hits } of sq.cycles(from / unit, (from + w) / unit)) {
        const x = off * unit - from, width = cyc * unit - 1;
        if (width < 2) continue;
        this.box(x, top, width, bh, fill, alpha, 4);
        for (const hit of hits) {
          if (hit.at >= cyc) continue;
          const length = Math.max(2, Math.min(width - 2, (hit.l || 1) / cyc * width - 1));
          const pitch = Math.max(.15, Math.min(.85, 1 - ((hit.n ?? 60) - 36) / 48));
          this.box(x + hit.at / cyc * width, top + bh * pitch - 1.5,
            tape ? length : Math.max(2.5, Math.min(length, 6)), 3, this.c.white, .88 * alpha);
        }
        if (first) this.word(x + 5, top + bh / 2 + 3, width,
          fit(sq.name, Math.max(20, width - 6), 10), 10, this.c.white, alpha);
        first = false;
      }
    });
  }
}

/** @param {Harmony} q @param {number} width */
const chordWord = (q, width) => q.words.find(([, w]) => w + 6 <= width)?.[0] || '';

/** @param {View} v @param {Palette} c @param {Row[]} rows
 * @param {Meter} meter @param {number[]} starts @param {Fit} fit */
function lanes(v, c, rows, meter, starts, fit) {
  const p = new Picture(v, c), one = v.ppb * meter.bar / 16, beats = meter.bar / meter.beat;
  const by = v.ppb >= 176 ? meter.bar : v.ppb >= 48 ? beats : one >= 8 ? 1 : .25;
  const end = v.from + v.w;
  for (const row of rows) {
    const y = row.y - v.top, h = row.h - 1;
    if (y + h <= 0 || y >= v.h) continue;
    p.box(0, y, v.w, h, c.paper);
    for (let i = Math.floor(v.from / one / 8) * 8 + 4; i * one < end; i += 8)
      p.box(Math.round(i * one) - v.from, y, Math.round(4 * one), h, c.ink, .035);
    if (row.chords) for (const q of row.chords) {
      const x = p.x(q.at), w = q.long * v.ppb, wide = w >= 6 ? w - 1 : w;
      if (x >= v.w || x + wide <= 0) continue;
      const r = w >= 14 ? 3 : 0;
      p.box(x, y + 2, wide, h - 4, c.white, 1, r, 'chord');
      p.box(x, y + 2, wide, h - 4, q.hue, q.on ? 1 : .24, r);
      p.box(x, y + 2, Math.min(r || 1, wide), h - 4, q.hue, r ? 1 : .3, r);
      if (q.cut && w >= 6) p.box(x + w - 4, y + 2, 3, h - 4, c.hot);
    }
    for (let i = Math.floor(v.from / one * by); i / by * one < end; ++i) {
      const a = i % (4 * by) === 0 ? .22 : i % by === 0 ? .12 : i % (by / beats) === 0 ? .07 : .04;
      p.box(Math.round(i / by * one) - v.from, y, 1, h, c.ink, a);
    }
    if (row.chords) {
      for (const at of starts) p.box(Math.round(p.x(at)) - 1, y, 1, h, c.ink, .55);
      for (const q of row.chords) {
        const x = p.x(q.at), w = q.long * v.ppb;
        if (w < 14 || x >= v.w || x + w <= 0) continue;
        const color = q.on ? c.white : q.hue.replace(/[a-f\d]{2}/gi,
          pair => Math.round(parseInt(pair, 16) * .45).toString(16).padStart(2, '0'));
        p.word(x + (q.on && row.h === 45 ? 12 : 6), y + h / 2 + 4, w,
          chordWord(q, w), 12, color);
      }
    }
    if (!row.music) continue;
    const color = row.color || c.ink;
    if (row.pad) p.hits(row.music, row.pad, y, row.h, color, row.muted ? .3 : .9);
    else p.clips(row.music, y, row.h, color, row.muted ? .35 : 1, fit);
  }
  return p.list;
}

/** @typedef {{ flags:Part[], chosen:number, small:boolean, tap:number, one:number,
 * step:number, fine:number, from:number, to:number, on:boolean }} Ruler */
/** @param {View} v @param {Palette} c @param {Ruler} r */
function ruler(v, c, r) {
  const p = new Picture(v, c), x = p.x(r.from), w = Math.max(6, (r.to - r.from) * v.ppb);
  p.box(0, 0, v.w, 18, c.ink, .07);
  p.box(x, 1, w, 16, r.on ? c.loop : c.white, r.on ? 1 : .55, 3, 'loop');
  if (!r.on) p.box(x, 1, w, 16, c.tick, 1, 3, '', 1.5);
  for (const left of [x + 3, x + w - 5])
    p.box(left, 4, 2, 10, r.on ? c.white : c.tick, r.on ? .85 : 1, 1);
  const last = (v.from + v.w) / v.ppb;
  for (let i = Math.floor(v.from / v.ppb / r.fine); i * r.fine < last; ++i)
    p.box(p.x(i * r.fine), 31, 1, 10, c.fine);
  for (let i = Math.floor(v.from / v.ppb / r.step); i * r.step < last; ++i) {
    const at = i * r.step, left = p.x(at);
    p.box(left, 17, 1, 24, c.tick);
    p.word(left + 5, 31, 38, String(Math.round(at / r.one) + 1), 12, c.soft);
  }
  const h = r.small ? r.tap : 24;
  r.flags.forEach((q, k) => {
    const left = p.x(q.from), width = (q.to - q.from) * v.ppb - q.less;
    if (left >= v.w || left + width <= 0 || width <= 0) return;
    const a = q.more ? 3 : 0, b = q.run ? 3 : 0, on = k === r.chosen;
    if (a || b) p.cut(left, 40, width, h);
    p.box(left - a, 40, width + a + b, h, on ? c.selected : c.face, 1, 3, 'part');
    p.box(left - a, 40, width + a + b, h, c.line, 1, 3, '', 1);
    if (a || b) p.done();
    if (q.more) p.box(left, 40 + h - 7, 1, 6, c.tick);
    if (on) p.box(left, 40 + h - 3, width, 3, c.ink);
  });
  for (const q of r.flags)
    if (q.word) p.word(p.x(q.from) + 6, r.small ? 58 : 56, q.word.length * 16, q.word, 12, c.ink);
  return p.list;
}

/** Keep the canvas inside a moving box. Atlas can substitute a plain canvas
 * after context loss without changing the box, its position or its size.
 * @param {HTMLElement} host @param {boolean} plain @param {()=>void} woke */
function mount(host, plain, woke) {
  const canvas = document.createElement('canvas');
  host.append(canvas);
  let again = 0;
  const pen = create(canvas, { plain, woke() {
    again ||= requestAnimationFrame(() => { again = 0; woke(); });
  } });
  return {
    /** @param {View} v @param {Mark[]} list @param {string} ground */
    draw(v, list, ground) {
      host.style.left = v.from + 'px';
      host.style.top = v.top + 'px';
      host.style.width = v.w + 'px';
      host.style.height = v.h + 'px';
      pen.draw(list, v.w, v.h, ground);
    },
    close() {
      if (again) cancelAnimationFrame(again);
      pen.close();
      canvas.width = canvas.height = 0;
      canvas.remove();
    }
  };
}

/** @param {Element} box */
function palette(box) {
  const style = getComputedStyle(box);
  const read = (/** @type {string} */ key) => style.getPropertyValue('--' + key).trim();
  return {
    ground: read('ground'), line: read('line'), ink: read('pl-ink'), white: read('pl-up'),
    soft: read('pl-soft'), face: read('pl-face'), paper: read('pl-paper'), black: read('pl-black'),
    tick: read('pl-tick'), fine: read('pl-fine'), loop: read('pl-loop'), selected: read('pl-part'),
    hot: read('pl-cut'), tape: read('pl-tape'), builder: read('pl-builder'), machine: read('pl-machine')
  };
}

/** A constant size while scrolling and zooming avoids reallocating both
 * drawing buffers at every frame. The ends stop at the ends of the song.
 * @param {number} start @param {number} room @param {number} length
 * @param {number} extra @param {number} [previous] */
function span(start, room, length, extra, previous) {
  const size = Math.min(length, room + 2 * extra);
  const limit = length - size;
  const place = Math.round(Math.min(limit, Math.max(0, start - extra)));
  const at = previous != null && previous <= limit &&
    (previous === 0 || start >= previous + extra / 2) &&
    (previous === limit || start + room <= previous + size - extra / 2) ? previous : place;
  return { at, size };
}

/** @typedef {{ width:number, height:number, room:number, high:number, head:number,
 * rows:Row[], meter:Meter, starts:number[], fit:Fit, colors:Palette, ruler:Ruler,
 * ppb:number, beside:(x:number,w:number)=>void }} Scene */

/** @param {HTMLElement} body @param {HTMLElement} head */
function open(body, head) {
  /** @type {Scene | undefined} */
  let scene;
  /** @type {View | undefined} */
  let visible;
  function paint() {
    if (!scene || !visible) return;
    const { rows, meter, starts, fit, colors } = scene;
    const list = lanes(visible, colors, rows, meter, starts, fit);
    main.draw({ ...visible, top: visible.top + scene.head }, list, colors.ground);
  }
  function top() {
    if (!scene || !visible) return;
    const v = { ...visible, top: 0, h: scene.head - 1 };
    scale.draw(v, ruler(v, scene.colors, scene.ruler), scene.colors.ground);
  }
  const main = mount(body, false, paint), scale = mount(head, true, top);
  /** @param {number} x @param {number} y @param {Scene} [next] */
  function show(x, y, next) {
    if (next) scene = next;
    if (!scene) return;
    const { width, height, room, high, ppb } = scene;
    const across = span(x, room, width, Math.min(72, Math.ceil(room / 4)),
      next ? undefined : visible?.from);
    const down = span(y, high, height, 90, next ? undefined : visible?.top);
    const shifted = next || across.at !== visible?.from;
    if (!shifted && down.at === visible?.top) return;
    visible = { from: across.at, w: across.size, top: down.at, h: down.size, ppb };
    paint();
    if (shifted) {
      top();
      scene.beside(across.at, across.size);
    }
  }
  return {
    show, paint,
    /** @param {{from:number,to:number}} range */
    preview(range) {
      if (scene) Object.assign(scene.ruler, range, { on: true });
      top();
    },
    close() {
      visible = scene = undefined;
      scale.close();
      main.close();
    }
  };
}

/** A hit layer has its last settled width until a hand needs it. The browser
 * has already picked the event target by capture time. Hit the live buttons
 * again after layout and send the press to the one now under the hand.
 * @param {HTMLElement} lane @param {()=>void} finish */
function seating(lane, finish) {
  let timer = 0;
  const stop = () => {
    clearTimeout(timer);
    timer = 0;
    lane.classList.remove('zooming');
  };
  const seat = () => {
    if (!timer) return;
    stop();
    finish();
  };
  const life = new AbortController(), capture = { capture: true, signal: life.signal };
  for (const event of ['keydown', 'focusin', 'dragenter']) window.addEventListener(event, seat, capture);
  /** @type {Element | null} */
  let pressed = null;
  window.addEventListener('pointercancel', () => { pressed = null; }, capture);
  window.addEventListener('pointerdown', e => {
    pressed = null;
    if (!timer) return;
    const inside = e.target instanceof Node && lane.contains(e.target);
    seat();
    if (!inside) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (hit === e.target) return;
    e.stopImmediatePropagation();
    if (!hit || !lane.contains(hit)) return;
    if (!hit.dispatchEvent(new PointerEvent(e.type, e))) e.preventDefault();
    pressed = hit;
  }, capture);
  // A mouse click may now target the common parent of the old and new places.
  for (const kind of ['click', 'contextmenu', 'dblclick']) {
    window.addEventListener(kind, e => {
      if (!(e instanceof MouseEvent) || !pressed || (!e.detail && kind !== 'contextmenu')) return;
      const hit = pressed;
      pressed = null;
      if (hit === e.target || !hit.isConnected || hit !== document.elementFromPoint(e.clientX, e.clientY)) return;
      e.stopImmediatePropagation();
      if (!hit.dispatchEvent(new MouseEvent(kind, e))) e.preventDefault();
    }, capture);
  }
  const seen = new WeakSet();
  return {
    seat, stop,
    wait() {
      if (!timer) lane.classList.add('zooming');
      clearTimeout(timer);
      timer = window.setTimeout(seat, 100);
    },
    /** Measurements by menus, tutorials and keyboard navigation must be live.
     * @param {Element} box */
    watch(box) {
      for (const el of Array.from(box.querySelectorAll('.cell, .chd, .ruler [data-k], .loops, .parts'))) {
        if (seen.has(el)) continue;
        seen.add(el);
        const read = el.getBoundingClientRect.bind(el);
        el.getBoundingClientRect = () => {
          if (!timer) return read();
          const key = el.getAttribute('data-k');
          seat();
          const now = key && !el.isConnected && lane.querySelector(`[data-k="${CSS.escape(key)}"]`);
          return now && now !== el ? now.getBoundingClientRect() : read();
        };
      }
    },
    close() { stop(); life.abort(); }
  };
}

export { track, chordWord, lanes, ruler, palette, span, open, seating };

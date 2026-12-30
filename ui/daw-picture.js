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
  let low = 127, high = 0;
  for (const q of p.notes) {
    low = Math.min(low, q.n);
    high = Math.max(high, q.n);
  }
  if (high - low < 11) {
    const mid = (low + high) / 2;
    low = mid - 6;
    high = mid + 6;
  }
  const lines = pads ? Math.max(8, pads) : high - low + 1;
  /** @type {Map<number, Tone[]>} */
  const pitches = new Map();
  /** @type {Map<number, Tone[]>} */
  const hits = new Map();
  for (const q of [...p.notes].sort((a, b) => a.s - b.s)) {
    if (q.s >= p.len) break;
    const pitch = pads ? q.n : high - q.n;
    const at = q.s / spb, velocity = (q.v ?? 100) / 127;
    if (pitch >= 0 && pitch < lines)
      addTone(pitches, pitch, at, (q.l ?? 1) / spb, velocity);
    if (pads) addTone(hits, ((pitch % pads) + pads) % pads, at, 0, velocity);
  }
  return { pitches, hits, lines, period: p.len / spb, repeats: !p.spans };
}

/** @typedef {{ at:number, length:number, velocity:number }} Tone */
/** Discard covered starts. A longer note can show past a shorter one
 * at the viewport edge. Keep the tallest pad hit.
 * @param {Map<number, Tone[]>} map @param {number} pitch @param {number} at
 * @param {number} length @param {number} velocity */
function addTone(map, pitch, at, length, velocity) {
  let line = map.get(pitch);
  if (!line) map.set(pitch, line = []);
  const last = line.at(-1);
  if (last?.at === at && last.length >= length) {
    if (!length) last.velocity = Math.max(last.velocity, velocity);
  } else line.push({ at, length, velocity });
}

/** @typedef {{ x:number, end:number, velocity:number }} Stroke */
/** @param {Stroke[]} list @param {number} x @param {number} end
 * @param {number} velocity @param {boolean} hit */
function join(list, x, end, velocity, hit) {
  const last = list.at(-1);
  if (last && x <= last.end + .5) {
    last.end = Math.max(last.end, end);
    if (hit) last.velocity = Math.max(last.velocity, velocity);
  } else list.push({ x, end, velocity });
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

  /** A pitch has two partial laps at most. Merge the interior once,
   * then repeat only its separated strokes. A solid line costs one join.
   * @param {Stroke[]} out @param {Tone[]} line @param {number} origin
   * @param {number} step @param {number} left @param {number} right
   * @param {number} fixed @param {boolean} hit */
  strokes(out, line, origin, step, left, right, fixed, hit) {
    const { ppb, w } = this.v;
    const lo = Math.max(0, left), hi = Math.min(w, right);
    // A hit belongs to a piece by its start, even if its ink extends past it.
    const begin = hit ? Math.max(left, -fixed) : lo;
    const first = Math.max(0, Math.floor((begin - origin) / step));
    const last = Math.ceil((hi - origin) / step) - 1;
    const start = origin + first * step, finish = origin + last * step;
    /** @type {Stroke[]} */
    const runs = [];
    // All tails entering from earlier laps overlap at the left edge.
    let earliest = Infinity, far = lo, shade = 0;
    for (const n of line) {
      const x = n.at * ppb, width = fixed || Math.max(1.4, n.length * ppb - 1);
      const end = start - step + x + width;
      if (!hit && first && end > lo) {
        const lap = Math.max(0, Math.floor((lo - origin - x - width) / step) + 1);
        const at = origin + lap * step + x;
        if (at < earliest) shade = n.velocity;
        earliest = Math.min(earliest, at);
        far = Math.max(far, end);
      }
      if (last > first + 1) join(runs, x, x + width, n.velocity, hit);
    }
    if (far > lo) join(out, Math.max(left, earliest), Math.min(right, far), shade, false);
    /** @param {number} base */
    const edge = base => {
      for (const n of line) {
        const x = base + n.at * ppb;
        if (x >= hi - 1e-8) break;
        if (hit && x < left - 1e-8) continue;
        const end = x + (fixed || Math.max(1.4, n.length * ppb - 1));
        if (end > lo) join(out, Math.max(x, left), hit ? end : Math.min(end, right), n.velocity, hit);
      }
    };
    if (first > last) return;
    edge(start);
    if (first === last) return;
    const one = runs[0];
    if (one && runs.length === 1 && one.end + .5 >= one.x + step) {
      const end = finish - step + one.end;
      join(out, start + step + one.x, hit ? end : Math.min(end, right), one.velocity, hit);
    } else {
      for (let i = first + 1; i < last; ++i) {
        const at = origin + i * step;
        for (const r of runs)
          join(out, at + r.x, hit ? at + r.end : Math.min(right, at + r.end), r.velocity, hit);
      }
    }
    edge(finish);
  }

  /** @param {Music['clips'][number]} clip @param {number} drum @param {number} y
   * @param {number} h @param {number} alpha */
  notes(clip, drum, y, h, alpha) {
    const { ppb, w } = this.v;
    const fixed = drum ? Math.max(1.4, Math.min(drum * ppb, 5)) : 0;
    for (const d of clip.pieces) {
      const left = this.x(d.from), right = this.x(d.to) - (d.to === clip.to && !clip.run ? 1 : 0);
      const { period, lines, pitches, repeats } = d.music, step = period * ppb;
      if (right <= Math.max(left, 0) || left >= w || !(step > 0)) continue;
      const height = h / lines, nh = Math.max(1.6, Math.min(5, height * .8));
      const origin = this.x(d.start);
      if (repeats && step >= 6) {
        const first = Math.max(0, Math.floor(-origin / step));
        for (let i = first; ; ++i) {
          const at = origin + i * step;
          if (at >= w || at >= right - 2) break;
          if (at > left + 1) this.box(Math.round(at), y - 3, 1, h + 6, this.c.white, alpha * .25);
        }
      }
      for (const [pitch, line] of pitches) {
        const top = y + (pitch + .5) * height - nh / 2;
        if (top + nh <= 0 || top >= this.v.h) continue;
        /** @type {Stroke[]} */
        const out = [];
        this.strokes(out, line, origin + 1, step, left, right, fixed, false);
        for (const r of out)
          this.box(r.x, top, r.end - r.x, nh, this.c.white, alpha * .475 * (1 + r.velocity), 0, 'note');
      }
    }
  }

  /** An expanded drum row uses the same pattern, with height for velocity.
   * @param {Music} music @param {NonNullable<Row['pad']>} pad @param {number} y
   * @param {number} height @param {string} color @param {number} alpha */
  hits(music, pad, y, height, color, alpha) {
    const { ppb, w } = this.v;
    const width = Math.max(1, Math.min(6, ppb / music.spb * .7));
    /** @type {Stroke[]} */
    const out = [];
    for (const clip of music.clips) for (const d of clip.pieces) {
      const left = this.x(d.from), right = this.x(d.to);
      if (pad.skip[d.k] || right + width <= 0 || left >= w) continue;
      const line = d.music.hits.get(pad.index), step = d.music.period * ppb;
      if (line && step > 0)
        this.strokes(out, line, this.x(d.start), step, left, right, width, true);
    }
    for (const r of out) {
      const h = (height - 12) * (.3 + .7 * r.velocity);
      this.box(r.x, y + height - 6 - h, r.end - r.x, h, color, alpha, 0, 'hit');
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
      if (r) {
        // Both strips share the outside corners and have straight inside edges.
        p.cut(x, y + 2, 3, h - 4);
        p.box(x, y + 2, wide, h - 4, q.hue, 1, r);
        p.done();
        if (q.cut) {
          p.cut(x + wide - 3, y + 2, 3, h - 4);
          p.box(x, y + 2, wide, h - 4, c.hot, 1, r);
          p.done();
        }
      } else {
        p.box(x, y + 2, Math.min(1, wide), h - 4, q.hue, .3);
        if (q.cut && w >= 6) p.box(x + w - 4, y + 2, 3, h - 4, c.hot);
      }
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
    /** @param {View} v @param {Mark[]} list @param {string} ground @param {number} width */
    draw(v, list, ground, width) {
      host.style.left = v.from + 'px';
      host.style.top = v.top + 'px';
      host.style.width = v.w + 'px';
      host.style.height = v.h + 'px';
      // Near fit the song can end inside the margin. Clip the host, so a
      // turn here never resizes the backing store or stretches the picture.
      host.style.setProperty('--sheet-width', width + 'px');
      pen.draw(list, width, v.h, ground);
    },
    forget: pen.forget,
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
  let sheet = 0;
  function paint() {
    if (!scene || !visible) return;
    const { rows, meter, starts, fit, colors } = scene;
    const list = lanes(visible, colors, rows, meter, starts, fit);
    main.draw({ ...visible, top: visible.top + scene.head }, list, colors.ground, sheet);
  }
  function top() {
    if (!scene || !visible) return;
    const v = { ...visible, top: 0, h: scene.head - 1 };
    scale.draw(v, ruler(v, scene.colors, scene.ruler), scene.colors.ground, sheet);
  }
  const main = mount(body, false, paint), scale = mount(head, true, top);
  /** @param {number} x @param {number} y @param {Scene} [next] */
  function show(x, y, next) {
    if (next) scene = next;
    if (!scene) return;
    const { width, height, room, high, ppb } = scene;
    const margin = Math.min(72, Math.ceil(room / 4));
    sheet = room + 2 * margin;
    const across = span(x, room, width, margin,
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
    forget() { main.forget(); scale.forget(); },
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

/** The browser always hits the real controls. Only keyboard stops and
 * labels wait for the end of a zoom, a hand or a measurement.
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
  for (const event of ['pointerdown', 'keydown', 'focusin', 'dragenter', 'contextmenu'])
    window.addEventListener(event, seat, capture);
  // Pinch flushes its last frame on the touch target, before bubbling here.
  for (const event of ['touchend', 'touchcancel'])
    window.addEventListener(event, seat, { signal: life.signal });
  const seen = new WeakSet();
  return {
    seat, stop, signal: life.signal,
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

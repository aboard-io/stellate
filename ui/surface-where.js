// WHERE A PERSON IS IN A PLACE, AS THE END OF ITS ADDRESS (docs/SHELLS.md): #song@17-32,t3 #t1.notes@5-8,c3-c5 #mix@song+
// It says the bars, the pitches or the card that is in view, and no pixels, so that it is the same view in another window.
// The song behind an editor comes after it: #t1.notes@5-8,c3-c5&song@17-32. A place that nobody has moved says nothing. Each view here is { read(), go(text) }. Defines window.S88SurfaceWhere.
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const short = v => String(Math.round(v * 100) / 100);

const SONG = '&song@';
/** an address without its #, as its place, where in it, and where the song is behind it. A song in an address is a place whole */
function split(address) {
  if (/^[sp]=/.test(address)) return { place: address, at: '', song: '' };
  const j = address.indexOf(SONG), own = j < 0 ? address : address.slice(0, j), i = own.indexOf('@');
  return { place: i < 0 ? own : own.slice(0, i), at: i < 0 ? '' : own.slice(i + 1), song: j < 0 ? '' : address.slice(j + SONG.length) };
}
const join = ({ place, at, song }) => place + (at ? '@' + at : '') + (song ? SONG + song : '');

// ---- a range from one to the other, both counted from 1: 5-8 is the four bars from the fifth
const range = (from, to) => short(from + 1) + '-' + short(to);
function ranged(text) {
  const m = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(text || '');
  return m && Number(m[2]) > Number(m[1]) - 1 ? { from: Math.max(0, m[1] - 1), to: Number(m[2]) } : null;
}

// ---- a pitch by its name in small letters, C4 the middle one
const NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];
const pitch = n => NAMES[(n % 12 + 12) % 12] + (Math.floor(n / 12) - 1);
function pitches(text) {
  const m = /^([a-g]b?)(-?\d)-([a-g]b?)(-?\d)$/.exec(text || '');
  if (!m) return null;
  const at = (name, octave) => NAMES.indexOf(name) + 12 * (Number(octave) + 1);
  return NAMES.includes(m[1]) && NAMES.includes(m[3]) ? { low: at(m[1], m[2]), high: at(m[3], m[4]) } : null;
}

/** where on a map the eye is: in parts of the thing under it, and how many windows wide that is. null: it is no such text */
function camera(text) {
  const l = (text || '').split(',').map(Number);
  return /^-?[\d.]+,-?[\d.]+,[\d.e+]+$/.test(text || '') && l.every(Number.isFinite) && l[2] > 0 ? { x: l[0], y: l[1], wide: l[2] } : null;
}
const eye = at => [short3(at.x), short3(at.y), Number(at.wide.toPrecision(3))].join();
const short3 = v => String(Math.round(v * 1000) / 1000);

/** the song in BOX: its bars across, and the first of its sounds that is in view */
const song = (g, box, draw) => ({
  read() {
    const v = box.querySelector('.surface'), lane = v?.querySelector('.track');
    if (!lane || g.U.zoom === 1 && v.scrollLeft < 2 && v.scrollTop < 2) return '';
    const bars = g.bars(), wide = (lane.offsetWidth - 52) / bars, seen = v.clientWidth - v.querySelector('.left').offsetWidth;
    const from = v.scrollLeft / wide, to = Math.min(bars, from + seen / wide);
    const rows = [...v.querySelectorAll('.track')], first = rows.find(r => r.offsetTop + r.offsetHeight / 2 > v.scrollTop + rows[0].offsetTop);
    return range(from, to) + (v.scrollTop > 2 && first ? ',' + (first.dataset.t ? 't' + first.dataset.t : first.dataset.row) : '');
  },
  go(text) {
    const [bars, row] = text.split(','), r = ranged(bars), v = () => box.querySelector('.surface');
    if (!r || !v()) return;
    g.U.zoom = g.zoomFor(box, r.to - r.from);
    g.U.from = r.from;
    draw();
    const s = v(), lane = s.querySelector('.track'), t = /^t(\d+)$/.exec(row || ''), at = row && s.querySelector(t ? `.track[data-t="${t[1]}"]` : `.track[data-row="${CSS.escape(row)}"]`);
    s.scrollTop = at ? at.offsetTop - lane.offsetTop : 0;
  },
});

/** an editor of cards: the first that is in view, and a + when its More is open. An effect that is open is face and its place, faceg1.0 on a group (fx1.0 is a card: the first effect of a track) */
const cards = (g, box, paint) => {
  const scroller = () => box.querySelector('.body, .mxall') || box, Face = root.S88FxFace;
  const all = () => [...box.querySelectorAll('[data-card]')];
  return {
    read() {
      const now = Face.now;
      if (now && box.contains(now.el)) return 'face' + (now.host.at.g != null ? 'g' + now.host.at.g + '.' : '') + (now.host.at.slot || 0);
      const s = scroller(), r = s.getBoundingClientRect(), moved = s.scrollLeft > 4 || s.scrollTop > 4;
      const first = all().find(c => { const q = c.getBoundingClientRect(); return q.right > r.left + 40 && q.bottom > r.top + 40; });
      if (!first) return '';
      const id = first.dataset.card, more = g.U.open.has(id);
      return moved || more ? id + (more ? '+' : '') : '';
    },
    go(text) {
      const fx = /^(?:fx|face(?:g(\d+)\.)?)(\d+)$/.exec(text);
      if (fx) {
        const host = g.fxHost(fx[1] ? { g: Number(fx[1]), slot: Number(fx[2]) } : { t: g.U.t, slot: Number(fx[2]) });
        if (host.get()) Face.open(host);
        return;
      }
      const id = text.replace(/\+$/, '');
      if (id !== text && !g.U.open.has(id)) { g.U.open.add(id); paint(); }
      requestAnimationFrame(() => all().find(c => c.dataset.card === id)?.scrollIntoView({ block: 'start', inline: 'start' }));
    },
  };
};

root.S88SurfaceWhere = { split, join, range, ranged, pitch, pitches, camera, eye, song, cards, clamp };
})(window);

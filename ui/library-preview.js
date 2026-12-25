// Atlas sheets from the page's catalog. The genre index already contains
// the inherited beat and changes, even for scripts that omit them.
(function (root) {
'use strict';
// A small arrangement uses the same spans and palette as the editor.
// Keep the time scale shared by the ruler, patterns and recordings.
function arrangement(s, g, box) {
  const { x, y, w, h, unit, ink, measure, wrap, a } = box;
  const ops = [], size = 11 * unit;
  if (w < 10 || h < 6) return ops;
  function rect(id, x, y, w, h, color, alpha = 1) {
    if (w > 0 && h > 0) ops.push({ op: 'rect', id, x, y, w, h,
      r: Math.min(2, w / 5, h / 5), color, a: a * alpha });
  }
  function label(id, name, x, y, w, h) {
    let lines = wrap(name, w, h);
    // A narrow section still says the start of its name.
    if (!lines.length) {
      let n = name.length - 1;
      while (n > 1 && measure(name.slice(0, n) + '…', 500) * size > w) n--;
      if (n > 1) lines = [name.slice(0, n).trimEnd() + '…'];
    }
    lines.forEach((text, i) => ops.push({
      op: 'text', role: 'line', id, x, y: y + h / 2 +
        size * (.34 + (i - (lines.length - 1) / 2) * 1.2),
      size, weight: 500, text, most: w, color: ink, a
    }));
  }
  const names = s.tracks.map(t => g.nice(t.name));
  const gutter = w >= 250 * unit && h >= (names.length + 1) * size * 1.3
    ? Math.min(w * .26, Math.max(0, ...names.map(n => measure(n, 500))) * size + 10) : 0;
  const start = x + gutter, end = x + w;
  const lengths = s.sections.map(g.secBars);
  const scale = (w - gutter) / Math.max(1, lengths.reduce((n, m) => n + m, 0));
  const labels = lengths.some(bars => bars * scale >= 3 * size);
  const band = Math.min(h * .22, labels ? 3 * size : 6);
  const row = (h - band) / Math.max(1, names.length);
  let left = start;
  const parts = lengths.map((bars, i) => {
    const width = bars * scale, gap = Math.min(2, width * .16);
    const name = g.nice(g.sceneAt(i)?.name) || g.secName(i);
    const id = 'song/p' + i;
    rect(id, left, y, width - gap, band - 1, ink, i % 2 ? .11 : .2);
    if (width >= 2.5 * size) label(id, name, left + 2, y, width - gap - 4, band - 1);
    left += width;
    return { id, x: left - width, width: width - gap };
  });
  s.tracks.forEach((track, t) => {
    const top = y + band + row * t, color = g.color(t), id = 'song/t' + t;
    const gap = Math.min(3, row * .2), high = row - gap;
    rect(id, start, top, end - start, high, color, .14);
    if (gutter) label(id, names[t], x, top, gutter - 6, high);
    const alpha = track.mute ? .4 : 1;
    function clip(from, to) {
      const x0 = Math.max(start, start + from * scale);
      rect(id + ' clip', x0, top, Math.min(end, start + to * scale) - x0, high, color, alpha);
    }
    if (track.free) {
      const ff = root.S88FreeForm, seconds = ff.beatsToSeconds(4, s);
      for (const c of track.freeClips || []) {
        const r = ff.clipSongRange(c, track.timeBase || 'SECONDS', s);
        clip(r.startSec / seconds, (r.startSec + r.durSec) / seconds);
      }
    } else if (track.mode === 4) {
      for (const span of g.clipSpans(t)) clip(span.from, span.to);
    } else parts.forEach((p, i) => {
      if (track.patterns?.[g.patAt(i, t)]?.notes?.length)
        rect(p.id + '/t' + t, p.x, top, p.width, high, color, alpha);
    });
  });
  return ops;
}

function genre(n, data, msg, nice = root.S88Settings?.nice || String) {
  const drum = {
    K: msg('compose-drum-kick'), S: msg('compose-drum-snare'),
    C: msg('compose-drum-clap'), H: msg('compose-drum-hat'),
    O: msg('compose-drum-open-hat'), R: msg('compose-drum-rim'),
    T: msg('compose-drum-tom'), B: msg('compose-drum-bell')
  };
  const scale = {
    ION: msg('daw-chord-major'), AEO: msg('daw-chord-minor'),
    DOR: msg('library-dorian'), PHR: msg('library-phrygian'),
    LYD: msg('library-lydian'), MIX: msg('library-mixolydian'),
    HAR: msg('library-harmonic-minor'), PMAJ: msg('library-major-pentatonic'),
    HIJAZ: msg('compose-mode-hijaz'), SHUR: msg('compose-mode-shur'),
    HOMAYUN: msg('compose-mode-homayun'), PELOG: msg('compose-mode-pelog')
  };
  const { meter, drums, cycles, sounds, mode } = data;
  const rows = Object.entries(drums || {}).filter(([, v]) => typeof v === 'string');
  const length = Math.max(0, ...rows.map(([, v]) => v.length));
  const parts = [];
  if (length) parts.push({
    name: msg('notes-beat'),
    steps: {
      group: /^(6|9|12)8$/.test(meter) ? 6 : 4,
      rows: rows.map(([key, hits]) => [drum[key] || nice(key), Array.from(hits.padEnd(length, '.'),
        c => c === '.' ? 0 : c === 'X' ? 1 : 0.6)])
    }
  });
  else parts.push({ name: msg('notes-beat'), text: msg('library-no-drums') });
  const degrees = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const grid = (cycles || []).map((row, i) => [
    nice(data.cycleNames?.[i]) || String(i + 1), row.map(d => degrees[d] || String(d))
  ]).filter(([, row]) => row.length);
  if (grid.length) parts.push({ name: msg('tabs-chords'), grid });
  const facts = [
    [msg('library-meter'), String(meter).replace(/(\d)$/, '/$1')],
    [msg('app-scale'), scale[mode] || nice(mode)]
  ].filter(([, v]) => v);
  const kits = [], patches = [];
  for (const sound of sounds || []) {
    const list = sound.startsWith('KIT:') ? kits : patches;
    list.push(nice(sound.replace(/^(KIT|PATCH):/, '')));
  }
  if (kits.length) facts.push([msg('browse-kit'), kits.join(', ')]);
  if (patches.length) parts.push({ name: msg('shelves-sounds'), list: patches });
  return { name: n.name, about: n.note, parts, facts };
}

function target(entry, tracks, selected) {
  if (entry?.shelf !== 'sounds') return selected;
  const kit = entry.item?.kind === 'kits' || entry.kept?.kit;
  const fits = tr => tr && (kit ? tr.mode === 3 : tr.mode < 3);
  return fits(tracks[selected]) ? selected : tracks.findIndex(fits);
}

// Only a deliberate press may replace the song. A failed save or a trip
// elsewhere while it is being saved cancels the open.
async function perform(pair, use, page) {
  const { cmd, args } = use ? pair.use : pair.press;
  if (pair.keep) {
    if (await page.keep() === false || !page.active()) return false;
  }
  return page.exec(cmd, args, { confirmed: !!pair.keep });
}

// The editor owns the whole live song. A section can fill the height
// before it is wide enough for Atlas to lock that section on its own.
function gesture(commands, math) {
  const normal = commands.all().get('lock.gesture');
  return { ...normal, does(m, a) {
    const n = !m.isLocked() && m.facing();
    const song = n && n.id.startsWith('song/') && m.scene.of('song');
    if (!song) return normal.does(m, a);
    m.send({ type: 'zoom', ...a, facing: song.id, cover: math.faced(song, m.size) });
  } };
}

const api = { arrangement, genre, target, perform, gesture };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88LibraryPreview = api;
})(globalThis);

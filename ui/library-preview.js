// Atlas sheets from the page's catalog. The genre index already contains
// the inherited beat and changes, even for scripts that omit them.
(function (root) {
'use strict';
function genre(n, data, msg) {
  const { meter, drums, cycles, sounds, mode } = data;
  const rows = Object.entries(drums || {}).filter(([, v]) => typeof v === 'string');
  const length = Math.max(0, ...rows.map(([, v]) => v.length));
  const parts = [];
  if (length) parts.push({
    name: msg('notes-beat'),
    steps: {
      group: /^(6|9|12)8$/.test(meter) ? 6 : 4,
      rows: rows.map(([key, hits]) => [key, Array.from(hits.padEnd(length, '.'),
        c => c === '.' ? 0 : c === 'X' ? 1 : 0.6)])
    }
  });
  else parts.push({ name: msg('notes-beat'), text: msg('library-no-drums') });
  const degrees = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const grid = (cycles || []).map((row, i) => [
    data.cycleNames?.[i] || String(i + 1), row.map(d => degrees[d] || String(d))
  ]).filter(([, row]) => row.length);
  if (grid.length) parts.push({ name: msg('tabs-chords'), grid });
  if (sounds?.length) parts.push({ name: msg('shelves-sounds'), list: sounds });
  return { name: n.name, about: n.note, parts,
    facts: [[msg('app-tempo'), msg('app-bpm', { n: data.bpm })],
      [msg('meter-title'), String(meter).replace(/(\d)$/, '/$1')],
      [msg('app-scale'), mode]].filter(([, v]) => v) };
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

const api = { genre, target, perform, gesture };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88LibraryPreview = api;
})(globalThis);

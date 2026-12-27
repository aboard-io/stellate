// The products together (docs/PRODUCTS.md): SPL is what passes between them. Each product makes something from a script; what
// it made is written as SPL, run again and is the same; and the browser's engine plays it. Then one song holds a track from
// each, and goes through the same. Run it with: node tools/test.mjs together
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium, root, home} from '../browser/site.mjs';
import {whole} from '../browser/room.mjs';

const file = f => readFileSync(root + 'ui/spl/' + f, 'utf8');
// a preset on the second track, playing four notes
const line = name => `song.init\ntrack.select t=1\npreset.load for="patch" name=${JSON.stringify(name)} t=1\nnote.add notes=[{s: 0, n: 48, l: 3}, {s: 4, n: 53, l: 3}, {s: 8, n: 58, l: 3}, {s: 12, n: 63, l: 3}]\n`;
const MADE = {
  composer: 'band.newSong genre="HOUSE"\n',
  rack: file('racks/east.spl'),
  modeler: line('Two birds on one string'),
  voice: line('Lead singer, sung'),
  play: 'piece:four-tracks', // (a STELLATE 85 script makes a piece, not yet a song: the 85's own page turns it into one)
  studio: file('songs/river.spl'),
};

const b = await chromium.launch(), errors = [];
try {
  const p = await b.newPage(); p.on('pageerror', e => errors.push(e.message));
  await p.goto(home()); await whole(p); await p.evaluate(() => window.S88Rooms.need('kernel.js', 'song-runner.js', 'stellate-85.js'));
  const got = await p.evaluate(async made => {
    // an engine of the test's own, so the page's sound is not in it
    if (!window.S88Engine) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 's88engine.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    const SR = 48000, N = 512, m = await window.S88Engine();
    const str = s => { const n = m.lengthBytesUTF8(s) + 1, q = m._malloc(n); m.stringToUTF8(s, q, n); return q; };
    const call = (c, ...a) => { const x = str(c), y = str(JSON.stringify(a)); m._s88_call(x, y); m._free(x); m._free(y); };
    m._s88_init(SR, N);
    // (the files a piece at a time, as the page gives them: whole they do not fit in the engine's memory)
    const bank = async n => ({ json: await (await fetch(n + '.json')).text(), buf: new Uint8Array(await (await fetch(n + '.wav')).arrayBuffer()) });
    const P = window.S88Engine.pieces(m), read = P.open({ lib: await bank('samples'), tables: await bank('tables'), cards: [] }), send = m._s88_call; m._s88_call = (x, y) => P.run(read, () => send(x, y));
    const play = (song, secs) => { call('setSong', JSON.stringify(song)); call('setTransport', 0, 0, 0, 100); call('play'); let e = 0, n = 0, bad = 0;
      for (let t = 0; t < secs * SR; t += N) { m._s88_process(N); for (const at of [m._s88_out_left(), m._s88_out_right()]) for (let i = 0; i < N; i++) { const x = m.HEAPF32[(at >> 2) + i]; if (!Number.isFinite(x)) bad++; else e += x * x; n++; } }
      call('stop'); call('allOff'); return { rms: Math.sqrt(e / n), bad }; };
    const X = window.S88SongSpl, S = window.S88Songs, out = [], songs = {};
    const diff = (a, b, at = '') => { if (a === b) return ''; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return at + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b);
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diff(a[k], b[k], at + '.' + k); if (d) return d; } return ''; };
    // (a console's settings are written as settings, and what was there before them is not: song-spl.js)
    const told = song => { const { mixWas, console: desk, id, ...s } = X.plain(song); return { ...s, tracks: s.tracks.map(({ mixWas, kindWas, ...t }) => t) }; };
    const through = async (name, song) => { const text = X.write(song), again = await S.run(text);
      out.push({ name, tracks: song.tracks.length, ok: again.ok, why: again.ok ? diff(told(song), told(again.song)) : 'line ' + again.line + ': ' + again.error, ...(again.ok ? play(again.song, 6) : {}) }); };
    for (const [name, src] of Object.entries(made)) { const r = src.startsWith('piece:') ? { ok: true, song: window.S88S85.newSong(await window.S88Stellate85.script(src.slice(6)), window.S88Edits) } : await S.run(src); if (!r.ok) { out.push({ name, ok: false, why: 'its script, line ' + r.line + ': ' + r.error }); continue; } songs[name] = r.song; await through(name, r.song); }
    // one song with a track from each; a rack goes with the operators it names
    const all = JSON.parse(JSON.stringify(songs.studio || {}));
    if (all.tracks) { for (const [name, s] of Object.entries(songs)) if (name !== 'studio') { const t = s.tracks.find(t => t.mode !== 3 && t.patterns.some(q => q.notes.length)) || s.tracks.find(t => t.patterns.some(q => q.notes.length));
        if (t && all.tracks.length < 16) { all.tracks.push(Object.assign(JSON.parse(JSON.stringify(t)), { id: 't' + all.tracks.length, name: name.toUpperCase() })); for (const sc of all.scenes || []) if (sc.slots) sc.slots.push(all.tracks.at(-1).patterns[0].id); }
        if (s.micro && s.micro.length) all.micro = [...(all.micro || []), ...s.micro]; }
      await through('all of them in one song', window.S88Schema.migrate(all)); }
    return out;
  }, MADE);
  let bad = 0;
  for (const r of got) { const fine = r.ok && !r.why && !r.bad && r.rms > 1e-4; if (!fine) bad++; console.log((fine ? 'ok   ' : 'FAIL ') + r.name + (r.tracks ? `: ${r.tracks} tracks` : '') + (r.rms != null ? `, level ${r.rms.toFixed(4)}` : '') + (r.why ? ', ' + r.why.slice(0, 300) : '')); }
  assert.deepEqual(errors, []); assert.equal(bad, 0, bad + ' did not come through');
  assert.equal(got.length, Object.keys(MADE).length + 1);
} finally { await b.close(); }

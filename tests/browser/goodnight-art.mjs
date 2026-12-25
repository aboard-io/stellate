// The picture of A very long goodnight (ui/goodnight-art.js) on its own page (goodnight-art.html), with no engine and no song:
// every trick, dress and hour draws at every shape of window without an error, the same moment twice is the same picture, what
// one can take hold of is in view and the size of a thumb, and a frame costs little.
//   node tests/browser/goodnight-art.mjs [folder]      with a folder, the contact sheet and a strip of each trick go there
import assert from 'node:assert/strict';
import { chromium, serve, root } from './site.mjs';
const out = process.argv[2], page = await serve(root) + 'tests/browser/goodnight-art.html', b = await chromium.launch(), errors = [];
const open = async (at, w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400))); await p.goto(page + at); return p; };
try {
  const p = await open('#none', 1300, 700);
  const got = await p.evaluate(() => {
    const wrong = [], ids = ['nell', 'bert', 'pram', 'bell', 'stick', 'peg0', 'peg1', 'tape', 'knocker', 'door0', 'door1', 'clock', 'sky'], shut = scene({ night: { heard: 0, sent: 0 } });
    for (const [w, h] of [[390, 560], [1300, 640], [320, 200], [600, 600], [390, 300]]) {
      const a = S88GoodnightArt.make(document.createElement('canvas')); a.size(w, h, 1); let now = 0; // (each a second on, so that none leans on the last)
      for (const id of TRICKS) for (const t of [0, 3, 9, 16, 27, 31.9, 40]) a.draw(trick(id, t), ++now);
      for (const long of [4, 8, 64]) for (const id of TRICKS) a.draw(trick(id, long / 2, long), ++now);
      a.draw(shut, ++now);
      for (const id of ids) {
        const q = a.where(id); if (!q) { wrong.push(id + ' is nowhere at ' + w); continue; }
        if (q.x < 0 || q.x > w || q.y < 0 || q.y > h) wrong.push(id + ' is out of view at ' + w + ': ' + q.x + ', ' + q.y); if (q.r < 22) wrong.push(id + ' is too small to touch');
        if (h >= 500 && !['nell', 'bert', 'door1', 'pram'].includes(id) && a.at(q.x, q.y) !== id) wrong.push(id + ' is not under its own middle at ' + w + ' but ' + a.at(q.x, q.y));
      }
      const g = a.ground(w * 0.3, h * 0.95); if (!(g.cm < 0 && g.z > 40)) wrong.push('the ground: ' + JSON.stringify(g));
    }
    const same = () => picture(trick('POLISH', 14), 390, 560, 5).toDataURL(); if (same() !== same()) wrong.push('the same moment twice is two pictures');
    // an evening in which everything is cut short by something else: nobody jumps from one place or pose to another
    const e = S88GoodnightArt.make(document.createElement('canvas')); e.size(390, 560, 1); let was = null;
    for (let i = 0; i < 60 * 40; ++i) {
      const t = i / 60, part = Math.floor(t / 2.5), id = part % 2 ? TRICKS[(part >> 1) % 8] : '', heard = [0.8, 0.1, 0.5, 0][Math.floor(t / 5) % 4], long = 20 + part;
      const q = id ? trick(id, (t % 2.5) / S16, long, { night: { heard } }) : scene({ night: { heard, sent: heard } }); q.stick = { x: 42, z: 70 }; q.pram = { x: -62, z: 95, turn: 15 };
      const now = e.draw(q, t); if (was) for (const w of ['nell', 'bert']) for (const f of ['hlx', 'hly', 'hrx', 'hry', 'lean', 'sq']) {
        const d = Math.abs(now[w].p[f] - was[w].p[f]), far = Math.hypot(now[w].x - was[w].x, now[w].y - was[w].y) / e.fit; if (d > 13 || far > 13) { wrong.push(`${w} jumps at ${t.toFixed(2)}: ${f} by ${d.toFixed(1)}, along by ${far.toFixed(1)} (${id})`); break; }
      }
      was = { nell: { ...now.nell }, bert: { ...now.bert } };
    }
    // still: with reduced motion nothing goes on moving while nothing happens
    const c = document.createElement('canvas'), a = S88GoodnightArt.make(c, { still: true }), s = scene({ tape: { level: [], wear: [], speed: 0 } }); a.size(390, 560, 1); a.draw(s, 1); const one = c.toDataURL(); a.draw(s, 1.2); if (one !== c.toDataURL()) wrong.push('still moves');
    // as the room gives it: a peg's place is round the lap, and the line runs from her to him
    {
      const a = picture(song(), 390, 560).art;
      const x = [0, 1, 2].map(k => a.where('peg' + k).x);
      if (!(x[0] < x[1] && x[1] < x[2])) wrong.push('pegs round the lap: ' + x);
      const moved = song();
      moved.pegs[2].cm = moved.tape.length * 0.6;
      a.draw(moved, 5);
      if (a.where('peg2').x <= 195) wrong.push('peg doubled back past half a lap');
      if (a.where('pram').x - a.where('nell').x < 40) wrong.push('the pram is on top of her');
    }
    // no scene from an engine that has not started, or a table with no pegs, stops it
    a.draw({ ...scene(), night: null, tape: null, pegs: [] }, 2);
    return wrong;
  });
  assert.deepEqual(got, []);
  // the cost, on a machine six times slower than this one: a phone of some years ago
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const cost = await p.evaluate(() => {
    const c = document.createElement('canvas'), a = S88GoodnightArt.make(c), l = []; a.size(390, 560, 2); a.draw(trick('AFTERYOU', 1), 1);
    for (let i = 0; i < 150; ++i) { const t = 1 + i / 60, s = trick('AFTERYOU', i / 5), t0 = performance.now(); a.draw(s, t); l.push(performance.now() - t0); }
    l.sort((x, y) => x - y); return { middle: l[75], slow: l[142] };
  });
  console.log('a frame, six times slowed: ' + cost.middle.toFixed(1) + ' ms, one in twenty ' + cost.slow.toFixed(1)); assert(cost.middle < 12, 'a frame takes ' + cost.middle + ' ms');
  await p.close();
  if (out) {
    const s = await open('#sheet', 1530, 900); await s.screenshot({ path: out + '/sheet.png', fullPage: true }); await s.close();
    for (const id of ['NEARER', 'AWAY', 'STEPS', 'AFTERYOU', 'WINDING', 'POLISH', 'MOTH', 'BASKET']) { const q = await open('#none', 1640, 500); await q.evaluate(i => strip(i, 0.5, 31.5, 12, 400, 270), id); await q.screenshot({ path: out + '/strip-' + id + '.png', fullPage: true }); await q.close(); }
  }
  assert.deepEqual(errors, []); console.log('the goodnight picture: every check passed');
} finally { await b.close(); }

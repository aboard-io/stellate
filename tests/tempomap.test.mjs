// The tempo curve on the screen's side (ui/model.js M.tempoMap; docs/STELLATE88.md, "The tempo curve"): the same integral
// as the engine's (tests/s88tempo.cpp plays this curve and finds its pass 443794 samples long), and the film's plan on it.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const box = { console }; box.window = box; box.globalThis = box; vm.createContext(box);
vm.runInContext(readFileSync(new URL('../ui/model.js', import.meta.url), 'utf8'), box);
const M = box.S88, sections = [{ bars: 4 }];
check(M.tempoMap({ bpm: 120, tempo: [], sections }) === null && M.tempoMap({ bpm: 120, swell: 0, sections }) === null, 'no points and no swell: none');
const RIT = { bpm: 120, sections, swell: 22, tempo: [{ bar: 0.5, bpm: 132, to: 'LINE' }, { bar: 2, bpm: 96, to: 'LATE' }, { bar: 3.25, bpm: 61, to: 'EARLY' }, { bar: 3.75, bpm: 143, to: 'HOLD' }] };
const m = M.tempoMap(RIT);
check(Math.round(m.secs * 48000) === 443794, 'the engine\'s curve, as long as the engine plays it (' + Math.round(m.secs * 48000) + ')');
let off = 0; for (let p = 0; p < 200; p += 0.31) off = Math.max(off, Math.abs(m.step(m.at(p)) - p));
check(off < 1e-9, 'the step at a step\'s time is the step (' + off + ')');
const line = M.tempoMap({ bpm: 100, sections, tempo: [{ bar: 1, bpm: 120, to: 'LINE' }, { bar: 3, bpm: 60, to: 'HOLD' }] });
check(Math.abs(line.at(48) - line.at(16) - 15 * 32 / 60 * Math.log(2)) < 1e-12 && line.bpm(8) === 100 && line.bpm(32) === 90 && line.bpm(50) === 60, 'a LINE from 120 to 60: its integral, and the tempo on the way');
const w = M.tempoMap({ bpm: 120, swell: 40, sections });
check(Math.abs(w.at(16) - 2) < 1e-12 && w.at(8) < 0.95 && w.bpm(4) > 190, 'a swell: ahead in the middle, its bar two seconds');
const app = { vid: { of: () => ({}) } }, pc = vm.createContext({ window: { S88Host: {}, S88: {}, S88C: { defs() {} }, S88App: app, S88Edits: {} } });
vm.runInContext(readFileSync(new URL('../ui/os/app/render.js', import.meta.url), 'utf8'), pc);
const p = app.render.plan({ bpm: 120, bars: 4, fps: 30, map: m });
check(p.stopAt === 443794 && Math.abs(p.stepAt(p.frameOfBar(2)) - 32) < 0.4 && p.stepAt(p.frameOfBar(2)) >= 32 - 1e-6, 'the film ends with the song, and bar 3 is on its frame');
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);

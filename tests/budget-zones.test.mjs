// The screen's DSP budget is the engine's (Model.cpp dspLoad), the song's limit and all; a key zone is what the schema says one is;
// and a pattern plays as many mangles as the schema lets it hold.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
globalThis.window = globalThis; const need = createRequire(import.meta.url), text = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
need('../ui/model.js'); const M = globalThis.S88;
const ins = type => ({ type, on: 1 }), dear = Object.keys(M.INS_COST).filter(k => k !== 'OFF' && k !== 'CONVOLVER' && k !== 'MULTIMODE').sort((a, b) => M.INS_COST[b] - M.INS_COST[a])[0];
const track = () => ({ inserts: [ins(dear), ins(dear), ins(dear)] }), tracks = Array.from({ length: 8 }, track);
const free = M.dspLoad({ tracks }), held = M.dspLoad({ tracks, limits: { effects: 1536 } });
assert.equal(free.cap, M.BUDGET.effects); assert.equal(free.bypassed, 0, 'no limit: every insert loads');
assert.equal(held.cap, 1536); assert(held.bypassed > 0 && held.load <= 1536, 'a limit bypasses the last');
assert.equal(M.dspLoad({ tracks: [], groups: [{ inserts: [ins(dear)] }] }).load, M.INS_COST[dear], 'and its inserts are paid for');
const zone = text('ui/spl-ui.js').match(/case 'perf_zone_add'[^]*?z\.push\(\{ (\w+):/)[1], view = text('ui/kit/dialogs.js');
assert.equal(zone, 't'); assert(/zone_track:.*field: 't'/.test(view), 'the zone card writes t');
const most = Number(text('ui/os/doc/schema.js').match(/S\.pattern = .*?mangles: arr\(S\.mangle, 0, (\d+)\)/)[1]), played = Number(text('src/stellate88/Model.h').match(/maxMangles = (\d+)/)[1]);
assert.equal(most, played);
console.log('budget, zones and mangles: ok');

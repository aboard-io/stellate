// The screen's DSP budget is the engine's (Model.cpp dspLoad), groups and all; a key zone is what the schema says one is;
// and a pattern plays as many mangles as the schema lets it hold.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
globalThis.window = globalThis; const need = createRequire(import.meta.url), text = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
need('../ui/model.js'); const M = globalThis.S88;
const ins = type => ({ type, on: 1 }), dear = Object.keys(M.INS_COST).filter(k => k !== 'OFF' && k !== 'CONVOLVER' && k !== 'MULTIMODE').sort((a, b) => M.INS_COST[b] - M.INS_COST[a])[0];
const track = () => ({ inserts: [ins(dear), ins(dear), ins(dear)] }), tracks = Array.from({ length: 8 }, track);
const plain = M.dspLoad({ tracks }), grouped = M.dspLoad({ tracks, groups: [{ inserts: [ins(dear)] }] });
assert.equal(plain.cap, M.DSP_CAPACITY); assert.equal(grouped.cap, 2 * M.DSP_CAPACITY);
assert(plain.bypassed > 0 && grouped.bypassed < plain.bypassed, 'a group brings room');
assert.equal(M.dspLoad({ tracks: [], groups: [{ inserts: [ins(dear)] }] }).load, M.INS_COST[dear], 'and its inserts are paid for');
const zone = text('ui/spl-ui.js').match(/case 'perf_zone_add'[^]*?z\.push\(\{ (\w+):/)[1], view = text('ui/spl/libraries/ui-modals-hub.spl');
assert.equal(zone, 't'); assert(!/field: "track"/.test(view), 'the zone card writes t');
const held = Number(text('ui/os/doc/schema.js').match(/S\.pattern = .*?mangles: arr\(S\.mangle, 0, (\d+)\)/)[1]), played = Number(text('src/stellate88/Model.h').match(/maxMangles = (\d+)/)[1]);
assert.equal(held, played);
console.log('budget, zones and mangles: ok');

// FM6 and FM4's files (docs/STELLATE88.md 70.5): S88Fm reads a six-operator bank and single voice, a four-operator bank
// and single voice with its additional numbers, and writes each back byte for byte; a bad checksum is refused.
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ S88L10n, window: {} });
vm.runInContext(readFileSync(new URL('../ui/os/core/fm.js', import.meta.url), 'utf8'), ctx);
const F = ctx.window.S88Fm;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const same = (a, b) => a.length === b.length && Array.from(a).every((x, i) => x === b[i]);
let seed = 88; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % (n + 1); };
// a voice of random numbers, each in its range, its name letters
const rvoice = (kind, name) => { const v = F.MAX[kind].map(m => rnd(m)); F.setName(kind, v, name); return v; };

for (const kind of ['FM6', 'FM4']) {
  check(F.INIT[kind].length === F.LEN[kind] && F.MAX[kind].length === F.LEN[kind] && F.INIT[kind].every((x, i) => x <= F.MAX[kind][i]), kind + ': INIT and the ranges are ' + F.LEN[kind] + ' numbers, INIT in range');
  check(F.name(kind, F.INIT[kind]) === 'INIT VOICE', kind + ': INIT is called INIT VOICE');
  // a packed voice and back, every number
  let ok = true; for (let t = 0; t < 200; t++) { const v = rvoice(kind, 'T' + t); if (!same(F.unpack[kind](F.pack[kind](v), 0), v)) ok = false; }
  check(ok, kind + ': 200 random voices packed into 128 bytes and back, number for number');
  // a bank: written, read, written again, byte for byte
  const voices = Array.from({ length: 32 }, (_, i) => rvoice(kind, 'VOICE ' + i));
  const bank = F.bank(kind, voices), r = F.parse(bank);
  check(bank.length === 4104 && bank[0] === 0xF0 && bank[3] === (kind === 'FM6' ? 9 : 4) && bank[4103] === 0xF7, kind + ': a bank is 4104 bytes, F0 43 00 ' + bank[3]);
  check(r.errors.length === 0 && r.voices.length === 32 && r.voices.every((x, i) => x.kind === kind && same(x.fm, voices[i])), kind + ': the bank read back is its 32 voices');
  check(r.voices[5].name === 'VOICE 5', kind + ': names read: ' + r.voices[5].name);
  check(same(F.bank(kind, r.voices.map(x => x.fm)), bank), kind + ': the bank read and written again is the same bytes');
  // a single voice
  const one = F.single(kind, voices[3]), r1 = F.parse(one);
  check(r1.errors.length === 0 && r1.voices.length === 1 && same(r1.voices[0].fm, voices[3]) && same(F.single(kind, r1.voices[0].fm), one), kind + ': one voice written, read and written again, byte for byte (' + one.length + ' bytes)');
  // a bad checksum
  const bad = bank.slice(); bad[100] ^= 1; const rb = F.parse(bad);
  check(rb.voices.length === 0 && /checksum/.test(rb.errors[0]), kind + ': a bank with one byte changed is refused (bad checksum)');
}
// the six-operator single voice's header and checksum, as the format has them
const s6 = F.single6(F.INIT.FM6);
check(same(s6.slice(0, 6), [0xF0, 0x43, 0, 0, 1, 0x1B]) && s6.length === 163, 'FM6 one voice: F0 43 00 00 01 1B, 163 bytes');
let sum = 0; for (let i = 6; i < 161; i++) sum += s6[i]; check(((sum + s6[161]) & 127) === 0, 'its checksum makes the data sum to 0 (mod 128)');
// four-operator: the additional numbers come first, named, and pair with the voice after them
const s4 = F.single4(F.INIT.FM4);
check(same(s4.slice(0, 6), [0xF0, 0x43, 0, 0x7E, 0, 0x21]) && String.fromCharCode(...s4.slice(6, 16)) === 'LM  8976AE' && s4.length === 41 + 101, 'FM4 one voice: its additional numbers (F0 43 00 7E 00 21, LM  8976AE), then the voice (F0 43 00 03 00 5D)');
// a file of several messages, and someone else's among them
const mixed = new Uint8Array([0xF0, 0x41, 0x10, 0x42, 0xF7, ...F.single6(rvoice('FM6', 'A')), ...F.single4(rvoice('FM4', 'B'))]);
const rm = F.parse(mixed); check(rm.voices.map(v => v.kind + ':' + v.name).join(' ') === 'FM6:A FM4:B' && rm.errors.length === 0, 'a file of three messages: another maker\'s left, two voices read');
// a bank of real values with an operator FIXED, detuned, keyboard-scaled: its bits where the format puts them
const v = F.INIT.FM6.slice(); const o1 = F.opAt('FM6', 1);
v[o1 + 17] = 1; v[o1 + 18] = 2; v[o1 + 20] = 14; v[o1 + 11] = 3; v[o1 + 12] = 2; v[o1 + 13] = 7; v[134] = 31; v[135] = 7; v[136] = 1;
const p = F.pack.FM6(v);
check(p[5 * 17 + 15] === (2 << 1 | 1) && p[5 * 17 + 12] === (14 << 3 | 7) && p[5 * 17 + 11] === (2 << 2 | 3) && p[110] === 31 && p[111] === (1 << 3 | 7), 'FM6 packed: operator 1 is the sixth block; FIXED, coarse, detune, curves and algorithm where the format puts them');
// a four-operator performance (eight instruments, its name): read, written, the same bytes; with a bank and another
// of the maker's dumps (kept as it came) in one file, the file written again the same
const pd = F.PERF.MAX.map(m => rnd(m)); for (let i = 0; i < 10; i++) pd[F.PERF.NAME + i] = 'PERF ONE  '.charCodeAt(i);
const pm = F.perf4(pd), rp = F.parse(pm);
check(pm.length === 128 && same(pm.slice(0, 6), [0xF0, 0x43, 0, 0x7E, 0, 120]) && String.fromCharCode(...pm.slice(6, 16)) === 'LM  8976PE', 'FM4 performance: F0 43 00 7E 00 78, LM  8976PE, 110 numbers');
check(rp.errors.length === 0 && rp.perfs.length === 1 && rp.perfs[0].name === 'PERF ONE' && same(rp.perfs[0].data, pd) && same(F.perf4(rp.perfs[0].data), pm), 'a performance read and written again, byte for byte');
check(F.inst(pd, 2).VOICE === pd[2 * 12 + 2] && F.inst(pd, 7).LFO === pd[7 * 12 + 10], 'an instrument\'s numbers by name');
const other = (() => { const d = 'LM  8976PM'.split('').map(c => c.charCodeAt(0)).concat(Array.from({ length: 40 }, () => rnd(127))); return [0xF0, 0x43, 0, 0x7E, 0, d.length, ...d, F.checksum(d), 0xF7]; })();
const v4s = Array.from({ length: 32 }, (_, i) => rvoice('FM4', 'V' + i));
const whole = new Uint8Array([...F.bank('FM4', v4s), ...pm, ...other]), rw = F.parse(whole);
check(rw.errors.length === 0 && rw.voices.length === 32 && rw.perfs.length === 1 && rw.kept.length === 1 && same(rw.kept[0], other), 'a bank, a performance and a dump not read here: 32 voices, one performance, one kept');
check(same(F.bankFile('FM4', rw.voices.map(x => x.fm), rw), whole), 'the three written again as one file, byte for byte');
// diagrams: every operator placed, carriers on the bottom row
for (const kind of ['FM6', 'FM4']) {
  let ok = true; F.ALGS[kind].forEach((A, a) => { const c = F.layout(kind, a); for (let i = 1; i <= A.mods.length; i++) if (!c[i]) ok = false; for (const o of A.out) if (c[o].y !== 0) ok = false;
    const seen = new Set(); for (let i = 1; i <= A.mods.length; i++) { const k = c[i].x + ',' + c[i].y; if (seen.has(k)) ok = false; seen.add(k); } });
  check(ok, kind + ': each algorithm\'s diagram places every operator in its own cell, carriers at the bottom');
}
check(F.freq('FM6', F.INIT.FM6, 1) === '1.00' && F.freq('FM4', F.INIT.FM4, 1) === '1.00', 'INIT reads ratio 1.00 on both');
if (failures) { console.log(failures + ' failed'); process.exit(1); }
console.log('all passed');

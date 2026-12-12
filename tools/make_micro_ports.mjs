// The porter: the machine's simple inserts written in the DSP-88's microcode (docs/STELLATE88.md 49.3), each to sound
// as its C++ does (held to it by tests/s88micro.cpp: its level, and how far its samples stray). Writes ui/micro/<name>.json
// for each, and ui/os/core/micro-ported.js (S88Micro.PORTED, which DESIGN opens) from them and ui/micro/echo.json.
//   node tools/make_micro_ports.mjs
// A program is assembled here: registers by name (K8 up, B2..B15 given back when done with), an instruction a call.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const UI = join(dirname(fileURLToPath(import.meta.url)), '..', 'ui');
const P1 = 0, P2 = 1, P3 = 2, P4 = 3, SR = 4, BPM = 5, ISR = 6, POS = 7;
const f32 = Math.fround;

/** an assembler: k(init) a scalar register, b() a block register (free(b) gives it back), op(...) an instruction */
function asm() {
  const code = [], init = [0, 0, 0, 0, 0, 0, 0, 0];
  let nk = 8; const freeB = [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
  const A = {
    code, init,
    k(v = 0) { init[nk] = v; return nk++; },
    run(n, vals = []) { const at = nk; for (let i = 0; i < n; ++i) A.k(vals[i] || 0); return at; }, // (a block's memory: n in a row)
    b() { const r = freeB.pop(); if (r == null) throw new Error('out of block registers'); return r; },
    free(...rs) { for (const r of rs) if (r >= 2 && !freeB.includes(r)) freeB.push(r); freeB.sort((x, y) => y - x); },
    op(name, d = 0, a = 0, b = 0, imm, f) { const c = [name, d, a, b]; if (imm != null || f) c.push(imm || 0); if (f) c.push(1); code.push(c); return d; },
    // scalars
    set(d, v) { return A.op('KSET', d, 0, 0, v); },
    kc(v) { const d = A.k(); A.set(d, v); return d; }, // (a constant, set each chunk: the init is the knobs' place)
    // d = round(K a x (n - 1)): a knob as a list's place, the whole turn over the n choices
    place(a, n) { const d = A.k(); A.op('KMULI', d, a, 0, n - 1); A.op('KADDI', d, d, 0, 0.5); A.op('KFLOOR', d, d); return d; },
    // d = v0, v1, v2 at the places 0, 1, 2 (the parabola through them: exact at each)
    pick3(i, v0, v1, v2) {
      const c = (v2 - 2 * v1 + v0) / 2, b = v1 - v0 - c, d = A.k(), t = A.k();
      A.op('KMULI', d, i, 0, c); A.op('KADDI', d, d, 0, b); A.op('KMUL', d, d, i); A.op('KADDI', d, d, 0, v0); return d;
    },
    // d = the one-pole coefficient for a time of K ms milliseconds: 1 - e^(-1 / (ms x 0.001 x SR))
    coefMs(ms) {
      const d = A.k(), m1 = A.kc(-1);
      A.op('KMULI', d, ms, 0, 0.001); A.op('KMUL', d, d, SR); A.op('KDIV', d, m1, d);
      A.op('KMULI', d, d, 0, Math.LOG2E); A.op('KFN', d, d, 0, 1); A.op('KMULI', d, d, 0, -1); A.op('KADDI', d, d, 0, 1); return d;
    },
    // the song's sixteenths a sample
    inc16() { const d = A.k(); A.op('KMUL', d, BPM, ISR); A.op('KMULI', d, d, 0, 1 / 15); return d; },
    // a phase in time with the song, a cycle every K len sixteenths, offset by K off (or none), its block: the phase at
    // each sample, held to the song's place each chunk
    synced(len, off = -1) {
      const ph = A.k(), inc = A.k(), t = A.k(), i16 = A.inc16();
      A.op('KDIV', inc, i16, len); A.op('KDIV', t, POS, len); if (off >= 0) A.op('KADD', t, t, off);
      A.op('KSUB', t, t, inc); A.op('KFLOOR', ph, t); A.op('KSUB', ph, t, ph);
      const d = A.b(); A.op('BPHASE', d, ph, inc); return d;
    },
    // a block of K a
    bk(a) { const d = A.b(); A.op('BK', d, a); return d; },
    bset(v) { const d = A.b(); A.op('BSET', d, 0, 0, v); return d; },
    // d = the soft clip x (27 + x^2) / (27 + 9 x^2), 1 at 3 and over (the machine's rational tanh), into d
    softClip(d, x) {
      const u = A.b(), n = A.b();
      A.op('BCLIP', d, x, 0, 3); A.op('BMUL', u, d, d); A.op('BADDI', n, u, 0, 27); A.op('BMUL', n, n, d);
      A.op('BMULI', u, u, 0, 9); A.op('BADDI', u, u, 0, 27); A.op('BDIV', d, n, u); A.free(u, n); return d;
    },
    // the same of a scalar
    kSoftClip(x) {
      const c = A.k(), u = A.k(), n = A.k(), d = A.k();
      A.op('KMAX', c, x, A.kc(-3)); A.op('KMIN', c, c, A.kc(3)); A.op('KMUL', u, c, c); A.op('KADDI', n, u, 0, 27); A.op('KMUL', n, n, c);
      A.op('KMULI', u, u, 0, 9); A.op('KADDI', u, u, 0, 27); A.op('KDIV', d, n, u); return d;
    },
    // 2^x of a scalar, a^x
    kexp(d, x, base) { A.op('KMULI', d, x, 0, Math.log2(base)); A.op('KFN', d, d, 0, 1); return d; },
    out(l, r) { A.op('BMOV', 0, l); A.op('BMOV', 1, r); },
  };
  return A;
}

const prog = (name, about, knobs, defaults, build, mc = 2) => {
  const A = asm(), lines = build(A) || [];
  return { mc, name, about, knobs, defaults, lines, init: A.init, code: A.code };
};

const PORTS = [];

// TRANCE GATE: the song's sixteenths (or eighths, or thirty-seconds) on and off; a step open where its bit of the
// pattern (K8, all sixteen open) is set, shut after 72% of it; SWING late on the odd steps; SMOOTH the edges
PORTS.push(prog('TRANCE GATE', 'The TRANCE GATE in microcode: a gate on the song\'s steps, its pattern in K8 (a bit a step). P1 RATE (1/16, 1/8, 1/32), P2 DEPTH, P3 SMOOTH, P4 SWING.',
  ['RATE', 'DEPTH', 'SMOOTH', 'SWING'], [0, 100, 20, 0], A => {
    const pat = A.k(0xFFFF), env = A.run(3, [1]);
    const rate = A.place(P1, 3), step = A.pick3(rate, 1, 2, 0.5), istep = A.k(); A.op('KDIV', istep, A.kc(1), step);
    // the times: SMOOTH from 0.5 ms and 2 ms up
    const ta = A.k(), tr = A.k();
    A.op('KMULI', ta, P3, 0, 12); A.op('KADDI', ta, ta, 0, 0.5); A.op('KMULI', tr, P3, 0, 40); A.op('KADDI', tr, tr, 0, 2);
    A.op('KMOV', env + 1, A.coefMs(ta)); A.op('KMOV', env + 2, A.coefMs(tr));
    const sw = A.k(), isw = A.k(), nd = A.k();
    A.op('KMULI', sw, P4, 0, 0.33); A.op('KMULI', isw, sw, 0, -1); A.op('KADDI', isw, isw, 0, 1); A.op('KDIV', isw, A.kc(1), isw);
    // where the song is at each sample, in steps
    const i16 = A.inc16(), ph = A.k(-1), base = A.k(), r = A.b();
    A.op('KMULI', base, i16, 0, -1); A.op('KMOV', ph, base); A.op('BPHASE', r, ph, i16); A.op('BADDK', r, r, POS); A.op('BMULK', r, r, istep);
    const si = A.b(), fr = A.b(), t = A.b();
    A.op('BFLOOR', si, r); A.op('BSUB', fr, r, si); A.free(r);
    // which of the sixteen, and its bit
    const bit = A.b();
    A.op('BMULI', t, si, 0, 1 / 16); A.op('BFLOOR', t, t); A.op('BMULI', t, t, 0, -16); A.op('BADD', t, t, si); // (0..15)
    A.op('BMULI', t, t, 0, -1); A.op('BFN', t, t, 0, 1); A.op('BMULK', t, t, pat); A.op('BFLOOR', t, t);
    A.op('BMULI', bit, t, 0, 0.5); A.op('BFLOOR', bit, bit); A.op('BMULI', bit, bit, 0, -2); A.op('BADD', bit, bit, t);
    // the odd steps swung: shut until SWING, the rest of the step stretched over what is left
    const odd = A.b();
    A.op('BMULI', odd, si, 0, 0.5); A.op('BFLOOR', odd, odd); A.op('BMULI', odd, odd, 0, -2); A.op('BADD', odd, odd, si); A.free(si);
    const s = A.bk(sw);
    A.op('BGT', t, s, fr); A.op('BAND', t, t, odd);
    const fs = A.b(); A.op('BSUB', fs, fr, s); A.op('BMULK', fs, fs, isw); A.op('BSEL', fr, fs, fr, odd); A.free(fs, odd);
    A.op('BSET', s, 0, 0, 0.72); A.op('BGT', s, fr, s); A.op('BOR', t, t, s); A.free(s, fr);
    A.op('BMULI', t, t, 0, -1); A.op('BADDI', t, t, 0, 1); A.op('BAND', t, t, bit); A.free(bit); // (open)
    // the level: 1 open, 1 - DEPTH shut, smoothed
    A.op('KMULI', nd, P2, 0, -1); A.op('BMULI', t, t, 0, -1); A.op('BADDI', t, t, 0, 1); A.op('BMULK', t, t, nd); A.op('BADDI', t, t, 0, 1);
    A.op('BENV', t, t, env, 0);
    A.op('BMUL', 0, 0, t); A.op('BMUL', 1, 1, t);
  }));

// DRIVE: into the soft clip, BITE an offset (its DC taken back off), TONE a low-pass after, LEVEL
PORTS.push(prog('DRIVE', 'The DRIVE in microcode: a soft clip, BITE its asymmetry, TONE a low-pass after it. P1 DRIVE, P2 TONE, P3 BITE, P4 LEVEL.',
  ['DRIVE', 'TONE', 'BITE', 'LEVEL'], [40, 60, 20, 60], A => {
    const drive = A.k(), bias = A.k(), g = A.k(), hz = A.k();
    A.op('KMULI', drive, P1, 0, 24); A.op('KADDI', drive, drive, 0, 1);
    A.op('KMULI', bias, P3, 0, 0.4);
    const sb = A.kSoftClip(bias), nsb = A.k(); A.op('KMULI', nsb, sb, 0, -1);
    A.op('KFN', g, drive, 0, 6); A.op('KDIV', g, A.kc(1.6), g); A.op('KMUL', g, g, P4); A.op('KMULI', g, g, 0, 1.6); // (1 / sqrt(drive) x 1.6, LEVEL x 1.6)
    A.op('KMULI', hz, P2, 0, 16000); A.op('KADDI', hz, hz, 0, 800); A.op('QLP', 0, hz, 0, 0.7);
    for (const c of [0, 1]) {
      const x = A.b();
      A.op('BMULK', x, c, drive); A.op('BADDK', x, x, bias); A.softClip(x, x); A.op('BADDK', x, x, nsb); A.op('BMULK', x, x, g);
      A.op('BQ', c, x, 0, c); A.free(x);
    }
  }));

// CRUSHER: fewer bits (a step of 2^-1 .. 2^-15), the rate down (a sample held 1 .. 32), DRIVE into the clip first, TONE
PORTS.push(prog('CRUSHER', 'The CRUSHER in microcode: a soft clip, the level rounded to BITS, each sample held over RATE, a low-pass. P1 BITS, P2 RATE, P3 DRIVE, P4 TONE.',
  ['BITS', 'RATE', 'DRIVE', 'TONE'], [50, 30, 20, 70], A => {
    const steps = A.k(), istep = A.k(), every = A.k(), drive = A.k(), hz = A.k(), inc = A.k(), ph = A.k(), lo = A.k(), hi = A.k(), by = A.k();
    const hl = A.run(2), hr = A.run(2);
    A.op('KMULI', steps, P1, 0, -14); A.op('KADDI', steps, steps, 0, 15); A.op('KFN', steps, steps, 0, 1); A.op('KDIV', istep, A.kc(1), steps);
    A.op('KMUL', every, P2, P2); A.op('KMULI', every, every, 0, 31); A.op('KFLOOR', every, every); A.op('KADDI', every, every, 0, 1);
    A.op('KDIV', inc, A.kc(1), every); A.op('KMULI', lo, inc, 0, 0.5); A.op('KMULI', hi, inc, 0, 1.5);
    A.op('KADDI', by, every, 0, -1); A.op('KMULI', by, by, 0, -1); A.op('KADDI', by, by, 0, 1); A.op('KMAX', by, by, A.kc(0)); // (1: every sample, no hold)
    A.op('KMULI', drive, P3, 0, 6); A.op('KADDI', drive, drive, 0, 1);
    A.op('KMULI', hz, P4, 0, 17000); A.op('KADDI', hz, hz, 0, 1000); A.op('QLP', 0, hz, 0, 0.7);
    // the hold's trigger: high for the sample at the start of each RATE's run
    const p = A.b(), t = A.b(), y = A.b(), byb = A.bk(by);
    A.op('BPHASE', p, ph, inc); A.op('BK', t, lo); A.op('BGT', t, p, t); A.op('BK', y, hi); A.op('BGT', y, y, p); A.op('BAND', t, t, y); A.free(p);
    for (const [c, mem] of [[0, hl], [1, hr]]) {
      const x = A.b();
      A.op('BMULK', x, c, drive); A.softClip(x, x); A.op('BMULK', x, x, steps); A.op('BROUND', x, x); A.op('BMULK', x, x, istep);
      A.op('BSH', y, x, mem, t); A.op('BSEL', y, x, y, byb); A.op('BQ', c, y, 0, c); A.free(x);
    }
  }));

// AUTOPAN: the track moved between the sides in time with the song, a sine squared up by SHAPE, PHASE its place in the bar
PORTS.push(prog('AUTOPAN', 'The AUTOPAN in microcode: an equal-power pan on a synced sine, SHAPE squaring it. P1 RATE (4 BARS .. 1/32), P2 DEPTH, P3 SHAPE, P4 PHASE.',
  ['RATE', 'DEPTH', 'SHAPE', 'PHASE'], [57, 70, 0, 0], A => {
    const idx = A.place(P1, 8), len = A.k();
    A.op('KMULI', len, idx, 0, -1); A.op('KADDI', len, len, 0, 6); A.op('KFN', len, len, 0, 1); // (16 x 2^-idx beats: 4 sixteenths each)
    const ph = A.synced(len, P4), s = A.b(), q = A.b();
    A.op('BFN', s, ph, 0, 4); A.op('BMULI', q, s, 0, 6); A.op('BCLIP', q, q, 0, 1); A.op('BSUB', q, q, s); A.op('BMULK', q, q, P3); A.op('BADD', s, s, q);
    A.op('BMULK', s, s, P2); A.op('BADDI', s, s, 0, 1); A.op('BMULI', s, s, 0, 0.125); // ((pan + 1) pi / 4, in turns)
    A.op('BFN', q, s, 0, 5); A.op('BFN', s, s, 0, 4); A.op('BMULI', q, q, 0, Math.SQRT2); A.op('BMULI', s, s, 0, Math.SQRT2);
    A.op('BMUL', 0, 0, q); A.op('BMUL', 1, 1, s); A.free(ph, s, q);
  }));

// FILTER: a resonant state-variable low-pass, its cutoff swept up and down by SWEEP octaves on a synced sine
PORTS.push(prog('FILTER', 'The FILTER in microcode: a resonant state-variable low-pass, swept by a synced sine. P1 CUTOFF, P2 RESONANCE, P3 SWEEP, P4 RATE (4 BARS .. 1/32).',
  ['CUTOFF', 'RESONANCE', 'SWEEP', 'RATE'], [55, 50, 40, 29], A => {
    const sl = A.run(3), sr = A.run(3), base = A.k(), oct = A.k(), idx = A.place(P4, 8), len = A.k(); // (BSVF's states and morph)
    A.kexp(base, P1, 2 ** 8.6); A.op('KMULI', base, base, 0, 40); A.op('KMULI', oct, P3, 0, 4);
    A.op('KMULI', len, idx, 0, -1); A.op('KADDI', len, len, 0, 6); A.op('KFN', len, len, 0, 1);
    const ph = A.synced(len);
    A.op('BFN', ph, ph, 0, 4); A.op('BMULK', ph, ph, oct); A.op('BFN', ph, ph, 0, 1); A.op('BMULK', ph, ph, base);
    const res = A.bk(P2); // (BSVF's resonance 0..1: its damping 2 - 1.9 RESONANCE, as the C++'s; clean, + 2048, as its filter)
    A.op('BSVF', 0, 0, sl, ph + 16 * res + 2048); A.op('BSVF', 1, 1, sr, ph + 16 * res + 2048); A.free(ph, res);
  }));

// COMPRESSOR: feed-forward and linked; the detector half a peak and half a 5 ms mean square, in dB; a 6 dB soft knee;
// the reduction smoothed by ATTACK down and RELEASE back; the makeup what it would take off -18 dBFS
PORTS.push(prog('COMPRESSOR', 'The COMPRESSOR in microcode: a peak and mean-square detector in dB, a soft knee, auto makeup. P1 THRESHOLD, P2 RATIO, P3 ATTACK, P4 RELEASE.',
  ['THRESHOLD', 'RATIO', 'ATTACK', 'RELEASE'], [60, 46, 50, 50], A => {
    const pk = A.run(3), ms = A.run(3), gr = A.run(3), thr = A.k(), sl = A.k(), mk = A.k(), t = A.k(), ta = A.k(), tr = A.k();
    A.op('KMULI', thr, P1, 0, 60); A.op('KADDI', thr, thr, 0, -60);
    A.kexp(sl, P2, 20); A.op('KDIV', sl, A.kc(1), sl); A.op('KADDI', sl, sl, 0, -1); // (1 / ratio - 1)
    A.kexp(ta, P3, 1000); A.op('KMULI', ta, ta, 0, 0.1); A.kexp(tr, P4, 100); A.op('KMULI', tr, tr, 0, 10);
    A.op('KMOV', gr + 2, A.coefMs(ta)); A.op('KMOV', gr + 1, A.coefMs(tr)); // (the reduction falls over ATTACK, comes back over RELEASE)
    const rel = A.coefMs(tr); A.op('KMULI', pk + 2, rel, 0, -1); A.op('KADDI', pk + 2, pk + 2, 0, 1);
    const five = A.kc(5); const mc = A.coefMs(five); A.op('KMOV', ms + 1, mc); A.op('KMOV', ms + 2, mc);
    // the makeup: the gain at -18 dB, turned round
    const o = A.k(), y = A.k(), z = A.kc(0);
    A.op('KSUB', o, A.kc(-18), thr); A.op('KADDI', y, o, 0, 3); A.op('KMAX', y, y, z); A.op('KMIN', y, y, A.kc(6)); A.op('KMUL', y, y, y); A.op('KMULI', y, y, 0, 1 / 12);
    A.op('KADDI', t, o, 0, -3); A.op('KMAX', t, t, z); A.op('KADD', y, y, t); A.op('KMUL', mk, y, sl); A.op('KMULI', mk, mk, 0, -1);
    // the detector
    const x = A.b(), m = A.b();
    A.op('BABS', x, 0); A.op('BABS', m, 1); A.op('BMAX', x, x, m); A.op('BENV', x, x, pk, 1); A.op('BADDI', x, x, 0, 1e-9); A.op('BMUL', x, x, x);
    A.op('BMUL', m, 0, 0); const r2 = A.b(); A.op('BMUL', r2, 1, 1); A.op('BADD', m, m, r2); A.op('BMULI', m, m, 0, 0.5); A.op('BENV', m, m, ms, 0); A.op('BADDI', m, m, 0, 1e-12);
    A.op('BMUL', x, x, m); A.op('BFN', x, x, 0, 0); A.op('BMULI', x, x, 0, 5 / Math.log2(10)); // (5 log10(pk^2 ms))
    // the gain computer: (1/r - 1) (y^2 / 12 + max(o - 3, 0)), y the level over the knee's start, 0 .. 6
    const tb = A.bk(thr); A.op('BSUB', x, x, tb); A.op('BSET', tb, 0, 0, 0);
    A.op('BADDI', m, x, 0, 3); A.op('BMAX', m, m, tb); A.op('BSET', r2, 0, 0, 6); A.op('BMIN', m, m, r2); A.op('BMUL', m, m, m); A.op('BMULI', m, m, 0, 1 / 12);
    A.op('BADDI', x, x, 0, -3); A.op('BMAX', x, x, tb); A.op('BADD', x, x, m); A.op('BMULK', x, x, sl);
    A.op('BENV', x, x, gr, 0); A.op('BADDK', x, x, mk); A.op('BMULI', x, x, 0, 1 / 20 * Math.log2(10)); A.op('BFN', x, x, 0, 1);
    A.op('BMUL', 0, 0, x); A.op('BMUL', 1, 1, x); A.free(x, m, r2, tb);
  }));

// NOISE GATE: a peak follower in dB; open over THRESHOLD, held 15 ms after; opening over ATTACK, closing over RELEASE
// down to RANGE
PORTS.push(prog('NOISE GATE', 'The NOISE GATE in microcode: a peak follower in dB, open over THRESHOLD and held 15 ms, closing as far as RANGE. P1 THRESHOLD, P2 RANGE, P3 ATTACK, P4 RELEASE.',
  ['THRESHOLD', 'RANGE', 'ATTACK', 'RELEASE'], [50, 100, 30, 45], A => {
    const pk = A.run(3), hold = A.run(3), g = A.run(3, [1]), thr = A.k(), fl = A.k(), nfl = A.k(), ta = A.k(), tr = A.k(), t = A.k();
    A.op('KMULI', thr, P1, 0, 80); A.op('KADDI', thr, thr, 0, -80);
    A.op('KMULI', fl, P2, 0, -4); A.kexp(fl, fl, 10); A.op('KMULI', nfl, fl, 0, -1); A.op('KADDI', nfl, nfl, 0, 1); // (10^(-RANGE/20), RANGE 0..80 dB)
    A.kexp(ta, P3, 1000); A.op('KMULI', ta, ta, 0, 0.05); A.kexp(tr, P4, 400); A.op('KMULI', tr, tr, 0, 5);
    A.op('KMOV', g + 1, A.coefMs(ta)); A.op('KMOV', g + 2, A.coefMs(tr));
    A.op('KMUL', t, A.kc(-1 / 0.010), ISR); A.op('KMULI', t, t, 0, Math.LOG2E); A.op('KFN', pk + 2, t, 0, 1); // (e^(-1 / 10 ms))
    A.op('KMUL', t, A.kc(-1 / 0.015), ISR); A.op('KFN', hold + 2, t, 0, 1); // (a half in 15 ms)
    const x = A.b(), y = A.b();
    A.op('BABS', x, 0); A.op('BABS', y, 1); A.op('BMAX', x, x, y); A.op('BENV', x, x, pk, 1); A.op('BADDI', x, x, 0, 1e-9);
    A.op('BFN', x, x, 0, 2); A.op('BMULI', x, x, 0, 20); A.op('BK', y, thr); A.op('BGT', x, x, y); A.op('BENV', x, x, hold, 1);
    A.op('BSET', y, 0, 0, 0.5); A.op('BGT', x, x, y);
    A.op('BMULK', x, x, nfl); A.op('BADDK', x, x, fl); A.op('BENV', x, x, g, 0);
    A.op('BMUL', 0, 0, x); A.op('BMUL', 1, 1, x); A.free(x, y);
  }));

// WAH: a resonant band-pass (with a little of the low) swept 250 Hz .. 3 kHz by POSITION; ENV UP and ENV DOWN move it by
// the track's level (4 ms up, 90 ms down, over 40 dB) as far as RANGE
PORTS.push(prog('WAH', 'The WAH in microcode: a state-variable band-pass swept by POSITION, or by the track\'s level (ENV UP, ENV DOWN) as far as RANGE. P1 MODE, P2 POSITION, P3 RANGE, P4 Q.',
  ['MODE', 'POSITION', 'RANGE', 'Q'], [50, 20, 70, 50], A => {
    const env = A.run(3), fl = A.run(3), fb = A.run(3), fr = A.run(3), fbr = A.run(3);
    const mode = A.place(P1, 3), sgn = A.pick3(mode, 0, 1, -1), amt = A.k(), q = A.k(), kq = A.k();
    A.op('KMUL', amt, sgn, P3);
    A.op('KMOV', env + 1, A.coefMs(A.kc(4))); A.op('KMOV', env + 2, A.coefMs(A.kc(90)));
    A.op('KMULI', q, P4, 0, 9); A.op('KADDI', q, q, 0, 1.5); A.op('KDIV', kq, A.kc(1), q);
    const rk = A.k(); A.op('KMULI', rk, kq, 0, -1 / 1.9); A.op('KADDI', rk, rk, 0, 2 / 1.9); // (BSVF's resonance: its damping 1 / Q is 2 - 1.9 r)
    A.op('KMULI', kq, kq, 0, 2.2);
    const x = A.b(), y = A.b(), z = A.b(), rb = A.bk(rk);
    A.op('BABS', x, 0); A.op('BABS', y, 1); A.op('BMAX', x, x, y); A.op('BENV', x, x, env, 0); A.op('BADDI', x, x, 0, 1e-6);
    A.op('BFN', x, x, 0, 2); A.op('BMULI', x, x, 0, 0.5); A.op('BADDI', x, x, 0, 45 / 40); // ((20 log10 e + 45) / 40)
    A.op('BSET', z, 0, 0, 0); A.op('BMAX', x, x, z); A.op('BSET', y, 0, 0, 1); A.op('BMIN', x, x, y);
    A.op('BMULK', x, x, amt); A.op('BADDK', x, x, P2); A.op('BMAX', x, x, z); A.op('BMIN', x, x, y);
    A.op('BMULI', x, x, 0, Math.log2(12)); A.op('BFN', x, x, 0, 1); A.op('BMULI', x, x, 0, 250); // (250 x 12^pos Hz)
    for (const [c, lo, bp] of [[0, fl, fb], [1, fr, fbr]]) {
      A.op('BSVF', y, c, bp, x + 16 * rb + 256 + 2048); A.op('BMULK', y, y, kq); A.op('BSVF', z, c, lo, x + 16 * rb + 2048); A.op('BMULI', z, z, 0, 0.25); A.op('BADD', c, y, z);
    }
    A.free(x, y, z, rb);
  }));

// TREMOLO: the amp's (a slightly squared sine taking the level down to 1 - DEPTH); HARMONIC, the lows and highs (split at
// 700 Hz) moved against each other; VIBRATO, the pitch (a line swept up to 40 cents). RATE 0.5 .. 12 Hz, or SYNC
PORTS.push(prog('TREMOLO', 'The TREMOLO in microcode: the level on a rounded sine, or the lows against the highs (HARMONIC), or the pitch (VIBRATO); free or synced. P1 MODE, P2 RATE, P3 DEPTH, P4 SYNC (FREE, 4 BARS .. 1/32).',
  ['MODE', 'RATE', 'DEPTH', 'SYNC'], [0, 45, 50, 0], A => {
    const lpl = A.k(), lpr = A.k(), ph = A.k(), mode = A.place(P1, 3), sync = A.place(P4, 9);
    const hz = A.k(), isy = A.k(), len = A.k(), inc = A.k(), t = A.k(), u = A.k(), rate = A.k();
    A.kexp(hz, P2, 24); A.op('KMULI', hz, hz, 0, 0.5);
    A.op('KMIN', isy, sync, A.kc(1)); // (1 synced, 0 free)
    A.op('KMULI', len, sync, 0, -1); A.op('KADDI', len, len, 0, 7); A.op('KFN', len, len, 0, 1); // (4 x 2^(5 - sync) sixteenths)
    const i16 = A.inc16();
    // the phase: free, it runs on; synced, it is put where the song is each chunk
    A.op('KDIV', u, i16, len); A.op('KMUL', t, hz, ISR); A.op('KSUB', u, u, t); A.op('KMUL', u, u, isy); A.op('KADD', inc, t, u);
    A.op('KDIV', t, POS, len); A.op('KSUB', t, t, inc); A.op('KFLOOR', u, t); A.op('KSUB', t, t, u); A.op('KSUB', t, t, ph); A.op('KMUL', t, t, isy); A.op('KADD', ph, ph, t);
    // the vibrato's sweep: 40 cents of DEPTH at its rate
    A.op('KDIV', t, A.kc(1), len); A.op('KMUL', t, t, i16); A.op('KMUL', t, t, SR); A.op('KSUB', t, t, hz); A.op('KMUL', t, t, isy); A.op('KADD', rate, hz, t);
    A.op('KMAX', rate, rate, A.kc(0.3));
    const D = A.k(), dl = A.k(); A.op('KMULI', D, P3, 0, 40 / 1200); A.op('KFN', D, D, 0, 1); A.op('KADDI', D, D, 0, -1); A.op('KMUL', D, D, SR);
    A.op('KMULI', t, rate, 0, 2 * Math.PI); A.op('KDIV', D, D, t); A.op('KMULI', t, SR, 0, 0.006); A.op('KMIN', D, D, t); A.op('KMULI', D, D, 0, 0.5);
    A.op('KMULI', dl, SR, 0, 0.0015); A.op('KADDI', dl, dl, 0, -1); // (read before this sample is written: one less)
    const isH = A.k(), isV = A.k(); A.op('KMOV', isH, mode); A.op('KMIN', isH, isH, A.kc(1)); A.op('KADDI', isV, mode, 0, -1); A.op('KMAX', isV, isV, A.kc(0)); A.op('KSUB', isH, isH, isV);
    const nd = A.k(); A.op('KMULI', nd, P3, 0, -0.5);
    const w = A.b(), gA = A.b(), gB = A.b(), mH = A.bk(isH), mV = A.bk(isV);
    A.op('BPHASE', w, ph, inc); A.op('BFN', w, w, 0, 4);
    A.op('BMULI', gA, w, 0, 1.8); A.op('BTANH', gA, gA); A.op('BMULI', gA, gA, 0, 1 / Math.tanh(1.8)); // (a little squared)
    A.op('BMULI', gB, gA, 0, -1); A.op('BADDI', gB, gB, 0, 1); A.op('BMULK', gB, gB, nd); A.op('BADDI', gB, gB, 0, 1);
    A.op('BADDI', gA, gA, 0, 1); A.op('BMULK', gA, gA, nd); A.op('BADDI', gA, gA, 0, 1);
    A.op('BADDI', w, w, 0, 1); A.op('BMULK', w, w, D); A.op('BADDK', w, w, dl); // (the vibrato's tap, samples back)
    for (const [c, line, lp] of [[0, 0, lpl], [1, 1, lpr]]) {
      const lo = A.b(), y = A.b(), v = A.b();
      A.op('BLAG', lo, c, lp, 1 - Math.exp(-2 * Math.PI * 700 / 48000)); // (the split: a one-pole at 700 Hz (at 48 kHz), the highs the rest)
      A.op('BSUB', v, c, lo); A.op('BMUL', v, v, gB); A.op('BMUL', y, lo, gA); A.op('BADD', y, y, v); // HARMONIC
      A.op('BMUL', lo, c, gA); A.op('BSEL', y, y, lo, mH); // TREMOLO
      A.op('DTAP', v, w, line); A.op('DWRITE', line, c); A.op('BSEL', c, v, y, mV); // VIBRATO
      A.free(lo, y, v);
    }
    A.free(w, gA, gB, mH, mV);
    return [0.02, 0.02];
  }));

// EXCITER: the track over FREQ driven into a soft limit (COLOUR from odd harmonics to even), high-passed again, added
PORTS.push(prog('EXCITER', 'The EXCITER in microcode: the highs over FREQ driven into a soft limit (COLOUR to even harmonics), high-passed and added back by AMOUNT. P1 FREQ, P2 DRIVE, P3 AMOUNT, P4 COLOUR.',
  ['FREQ', 'DRIVE', 'AMOUNT', 'COLOUR'], [40, 40, 40, 30], A => {
    const hz = A.k(), drive = A.k(), amt = A.k(), col = A.k(), ncol = A.k();
    A.kexp(hz, P1, 10); A.op('KMULI', hz, hz, 0, 1000); A.op('QHP', 0, hz, 0, 0.707); A.op('QHP', 1, hz, 0, 0.707);
    A.op('KMULI', drive, P2, 0, 27); A.op('KADDI', drive, drive, 0, 3); A.op('KMULI', amt, P3, 0, 0.3);
    A.op('KMULI', col, P4, 0, 1.5); A.op('KMULI', ncol, P4, 0, -1); A.op('KADDI', ncol, ncol, 0, 1);
    for (const c of [0, 1]) {
      const h = A.b(), s = A.b(), e = A.b();
      A.op('BQ', h, c, 0, c); A.op('BMULK', h, h, drive); A.softClip(s, h); A.op('BMULK', s, s, ncol);
      A.op('BMUL', e, h, h); A.op('BADDI', h, e, 0, 1); A.op('BDIV', e, e, h); A.op('BMULK', e, e, col); A.op('BADD', s, s, e);
      A.op('BQ', s, s, 1, c); A.op('BMULK', s, s, amt); A.op('BADD', c, c, s); A.free(h, s, e);
    }
  }));

// DE-ESSER: the band over FREQ the detector; over THRESHOLD the highs turned down 4:1, at most RANGE (24 dB); LISTEN the
// band alone
PORTS.push(prog('DE-ESSER', 'The DE-ESSER in microcode: the band over FREQ heard; over THRESHOLD it is turned down 4:1, at most RANGE. P1 FREQ, P2 THRESHOLD, P3 RANGE, P4 LISTEN.',
  ['FREQ', 'THRESHOLD', 'RANGE', 'LISTEN'], [40, 45, 50, 0], A => {
    const env = A.run(3), gr = A.run(3), hz = A.k(), thr = A.k(), rng = A.k(), lis = A.place(P4, 2);
    A.kexp(hz, P1, 2.5); A.op('KMULI', hz, hz, 0, 4000); A.op('QHP', 0, hz, 0, 0.707);
    A.op('KMULI', thr, P2, 0, 50); A.op('KADDI', thr, thr, 0, -50); A.op('KMULI', rng, P3, 0, 24);
    A.op('KMOV', env + 1, A.coefMs(A.kc(0.5))); A.op('KMOV', env + 2, A.coefMs(A.kc(60)));
    A.op('KMOV', gr + 1, A.coefMs(A.kc(1))); A.op('KMOV', gr + 2, A.coefMs(A.kc(60)));
    const hl = A.b(), hr = A.b(), x = A.b(), y = A.b();
    A.op('BQ', hl, 0, 0, 0); A.op('BQ', hr, 1, 0, 1);
    A.op('BABS', x, hl); A.op('BABS', y, hr); A.op('BMAX', x, x, y); A.op('BENV', x, x, env, 0); A.op('BADDI', x, x, 0, 1e-9);
    A.op('BFN', x, x, 0, 2); A.op('BMULI', x, x, 0, 20); A.op('BK', y, thr); A.op('BSUB', x, x, y); A.op('BMULI', x, x, 0, 0.75);
    A.op('BSET', y, 0, 0, 0); A.op('BMAX', x, x, y); A.op('BK', y, rng); A.op('BMIN', x, x, y); A.op('BENV', x, x, gr, 0);
    A.op('BMULI', x, x, 0, -0.05); A.op('BFN', x, x, 0, 3); A.op('BMULI', x, x, 0, -1); A.op('BADDI', x, x, 0, 1); // (how much of the band comes off)
    const m = A.bk(lis);
    for (const [c, h] of [[0, hl], [1, hr]]) { A.op('BMUL', y, h, x); A.op('BSUB', y, c, y); A.op('BSEL', c, h, y, m); }
    A.free(hl, hr, x, y, m);
  }));

// RING MOD: the track times a carrier at FREQ (30 Hz .. 3 kHz), DRIFT wobbling it up to a semitone at RATE, SHAPE from a
// sine to nearly a square
PORTS.push(prog('RING MOD', 'The RING MOD in microcode: the track times a carrier at FREQ, DRIFT wobbling it at RATE, SHAPE from a sine toward a square. P1 FREQ, P2 DRIFT, P3 SHAPE, P4 RATE.',
  ['FREQ', 'DRIFT', 'SHAPE', 'RATE'], [40, 0, 0, 38], A => {
    const lfo = A.k(), ph = A.k(), hz = A.k(), r = A.k(), t = A.k(), u = A.k(), k = A.k(), ik = A.k();
    A.kexp(hz, P1, 100); A.op('KMULI', hz, hz, 0, 30);
    A.kexp(r, P4, 40); A.op('KMULI', r, r, 0, 0.1 * 64); A.op('KMUL', r, r, ISR); A.op('KADD', lfo, lfo, r); A.op('KFLOOR', t, lfo); A.op('KSUB', lfo, lfo, t);
    A.op('KFN', t, lfo, 0, 4); A.op('KMUL', t, t, P2); A.op('KMULI', t, t, 0, 1 / 12); A.op('KFN', t, t, 0, 1); A.op('KMUL', t, t, hz); A.op('KMUL', u, t, ISR);
    A.op('KMULI', k, P3, 0, 8); A.op('KADDI', k, k, 0, 1); A.op('KDIV', ik, A.kc(1), A.kSoftClip(k));
    const on = A.k(); A.op('KMULI', on, P3, 0, 1e6); A.op('KMIN', on, on, A.kc(1)); // (SHAPE 0: the sine itself)
    const c = A.b(), s = A.b(), m = A.bk(on);
    A.op('BPHASE', c, ph, u); A.op('BFN', c, c, 0, 4); A.op('BMULK', s, c, k); A.softClip(s, s); A.op('BMULK', s, s, ik); A.op('BSEL', c, s, c, m);
    A.op('BMUL', 0, 0, c); A.op('BMUL', 1, 1, c); A.free(c, s, m);
  }));

// LO-FI: PHONE, RADIO or MEGAPHONE: the track as one through the band (two high-passes, two low-passes, a peak), DRIVE
// into a clip, NOISE a line's hiss and crackle, TONE moving the band half an octave either way
PORTS.push(prog('LO-FI', 'LO-FI in microcode: the track as one through a telephone\'s, a radio\'s or a megaphone\'s band, driven, with a line\'s hiss and crackle. P1 MODE, P2 DRIVE, P3 NOISE, P4 TONE.',
  ['MODE', 'DRIVE', 'NOISE', 'TONE'], [0, 30, 10, 50], A => {
    const n1 = A.k(0x2545F491), n2 = A.k(0x9E3779B9), n3 = A.k(0x6A09E667), crk = A.k();
    const mode = A.place(P1, 3), tone = A.k(), t = A.k(), on = A.k(), lv = A.k(), thr = A.k();
    A.op('KADDI', tone, P4, 0, -0.5); A.op('KFN', tone, tone, 0, 1);
    A.op('KMUL', t, A.pick3(mode, 300, 220, 480), tone); A.op('QHP', 0, t, 0, 0.75);
    A.op('KMUL', t, A.pick3(mode, 3400, 4800, 3000), tone); A.op('QLP', 1, t, 0, 0.75);
    A.op('KMULI', t, tone, 0, 1600); A.op('QBP', 2, t, 0, 1.1);
    const pk = A.pick3(mode, 0, 4, 9); A.op('KMULI', pk, pk, 0, 1 / 20); A.kexp(pk, pk, 10); A.op('KADDI', pk, pk, 0, -1); // (the peak's dB as a gain over 1)
    const mk = A.pick3(mode, 1.4, 1.25, 1.1), pre = A.pick3(mode, 6, 6, 12), post = A.k();
    A.op('KMUL', pre, pre, P2); A.op('KADDI', pre, pre, 0, 1); A.op('KMUL', pre, pre, mk);
    A.op('KMUL', post, mk, mk); A.op('KDIV', post, post, pre);
    A.op('KMULI', on, P3, 0, 1e6); A.op('KMIN', on, on, A.kc(1));
    A.op('KMULI', lv, P3, 0, 1.5); A.op('KADDI', lv, lv, 0, -3.3); A.kexp(lv, lv, 10); A.op('KMUL', lv, lv, on); // (10^((-66 + 30 NOISE) / 20))
    A.op('KMULI', thr, P3, 0, -2 / 2048); A.op('KADDI', thr, thr, 0, 1); // (a crackle now and then: more as NOISE goes up)
    const x = A.b(), y = A.b(), z = A.b();
    A.op('BADD', x, 0, 1); A.op('BMULI', x, x, 0, 0.5);
    A.op('BQ', x, x, 0, 0); A.op('BQ', x, x, 0, 1); A.op('BQ', x, x, 1, 0); A.op('BQ', x, x, 1, 1);
    A.op('BQ', y, x, 2, 0); A.op('BMULK', y, y, pk); A.op('BADD', x, x, y);
    A.op('BMULK', x, x, pre); A.softClip(x, x); A.op('BMULK', x, x, post);
    A.op('BNOISE', y, n1); A.op('BMULK', y, y, lv); A.op('BMULI', y, y, 0, 0.5); A.op('BADD', x, x, y);
    A.op('BNOISE', y, n2); A.op('BK', z, thr); A.op('BGT', y, y, z); A.op('BNOISE', z, n3); A.op('BMUL', y, y, z); A.op('BMULK', y, y, lv); A.op('BMULI', y, y, 0, 20);
    A.op('BLAG', y, y, crk, 0.4); A.op('BADD', 0, x, y); A.op('BMOV', 1, 0);
    A.free(x, y, z);
  }));

// CHOPPER: the song cut into slices; at each, by CHANCE, the slice before (or the one before that) again instead,
// played backwards by REVERSE, an octave down by PITCH DOWN
PORTS.push(prog('CHOPPER', 'The CHOPPER in microcode: at each slice, by CHANCE, a slice just gone again, backwards by REVERSE or an octave down by PITCH DOWN. P1 SLICE (1/32 .. 1/4), P2 CHANCE, P3 REVERSE, P4 PITCH DOWN.',
  ['SLICE', 'CHANCE', 'REVERSE', 'PITCH DOWN'], [33, 40, 25, 15], A => {
    const n = A.k(0x5338), h1 = A.run(2), h2 = A.run(2), h3 = A.run(2), h4 = A.run(2);
    const idx = A.place(P1, 4), len = A.k(), smp = A.k(), i16 = A.inc16(), t = A.k();
    A.op('KADDI', len, idx, 0, -1); A.op('KFN', len, len, 0, 1); // (0.5 .. 4 sixteenths)
    A.op('KDIV', smp, len, i16); A.op('KMULI', t, SR, 0, 1.5); A.op('KMIN', smp, smp, t); // (its samples, as long as the line allows)
    const ph = A.synced(len), trig = A.b(), r = A.b(), x = A.b();
    A.op('BSET', x, 0, 0, 0.5); A.op('BGT', trig, x, ph); // (high in the slice's first half: rises at its start)
    const pick = (mem, p) => { const o = A.b(); A.op('BNOISE', r, n); A.op('BSH', o, r, mem, trig); A.op('BMULI', o, o, 0, 0.5); A.op('BADDI', o, o, 0, 0.5); A.op('BK', x, p); A.op('BGT', o, x, o); return o; };
    const rep = pick(h1, P2), rev = pick(h2, P3), down = pick(h3, P4);
    const two = A.b(); A.op('BNOISE', r, n); A.op('BSH', two, r, h4, trig); A.op('BSET', x, 0, 0, 0); A.op('BGT', two, two, x); A.op('BADDI', two, two, 0, 1); // (1 or 2 slices back)
    // how far back to read: a slice (or two) back, going away at twice the speed backwards, at half the speed an octave down
    const D = A.b(); A.op('BMULK', ph, ph, smp); A.op('BMULK', D, two, smp); // (ph now the place in the slice, in samples)
    A.op('BMULI', x, ph, 0, 0.5); A.op('BADD', x, x, D); A.op('BSEL', x, x, D, down);
    A.op('BMULI', r, ph, 0, 2); A.op('BADD', r, r, D);
    const ns = A.k(); A.op('KMULI', ns, smp, 0, -1); A.op('KADDI', ns, ns, 0, 1); A.op('BADDK', r, r, ns); A.op('BSEL', D, r, x, rev);
    for (const c of [0, 1]) { A.op('DTAP', x, D, c); A.op('DWRITE', c, c); A.op('BSEL', c, x, c, rep); }
    A.free(ph, trig, r, x, rep, rev, down, two, D);
    return [3.1, 3.1];
  }));

// ---------------------------------------------------------------- the factory's own (49.4): effects the machine never had
// Built on the second input (BSIDE: the insert's KEY), the song's clock (BCLOCK) and the band bank (VBANK and the
// vector instructions). Not ports: nothing to hold them to but their sound.
const OWN = [];

// the bank of 16 the VOCODER's (120 Hz .. 7.2 kHz, Q 2.6, two in cascade), its envelopes 1.5 ms up and 25 ms down: the
// track's bands' envelopes in V0; the carrier (the KEY, or the saws at the track's note) through the same bands in V1
function vocoderCore(A, keyOrSelf) {
  const bank = A.run(3, [120, 7200, 2.6]), env = A.run(2), mono = A.b();
  A.op('BADD', mono, 0, 1); A.op('BMULI', mono, mono, 0, 0.5);
  A.op('VBANK', 0, mono, bank, 16 + 64);
  A.op('KDIV', env, A.k(1 / 0.0015), SR); A.op('KDIV', env + 1, A.k(1 / 0.025), SR);
  A.op('VENV', 0, 0, env);
  const has = A.b(), car = A.b();
  A.op('BSIDE', has, 0, 0, 1); A.op('BSIDE', car, 0, 0, 0);
  if (keyOrSelf) A.op('BSEL', car, car, mono, has); // (no KEY: the track itself)
  else {
    // no KEY: two saws a few cents apart at the track's newest note (A2 until one plays), a little noise in them
    const nt = A.k(-1), hz = A.k(), v1 = A.run(5), v2 = A.run(5), z = A.bset(0), s1 = A.b(), s2 = A.b();
    A.op('KNOTE', nt, 0, 0, 2); A.op('KIFNEG', nt, A.k(45));
    A.op('KADDI', hz, nt, 0, -69); A.op('KMULI', hz, hz, 0, 1 / 12); A.op('KFN', hz, hz, 0, 1);
    A.op('KMULI', v1 + 3, hz, 0, 440); A.op('KMULI', v2 + 3, hz, 0, 440 * 1.0046);
    const vimm = 16 * z + 256 * z + 4096 * z;
    A.op('BVCO', s1, z, v1, vimm); A.op('BVCO', s2, z, v2, vimm); A.free(z);
    A.op('BADD', s1, s1, s2); A.op('BNOISE', s2, A.k(0x5EED));
    A.op('BMULI', s2, s2, 0, 0.4); A.op('BADD', s1, s1, s2); A.op('BMULI', s1, s1, 0, 0.09);
    A.op('BSEL', car, car, s1, has); A.free(s1, s2);
  }
  A.free(has);
  A.op('VBANK', 1, car, bank, 16 + 64); A.free(car);
  A.op('VMUL', 1, 1, 0);
  return mono;
}
// the wet (B2, B3, VMIX'd, unscaled) against the dry by MIX, the bank's gain the VOCODER's 42; the track's highs over 5
// kHz let through (the VOCODER's SIBILANCE at 30%) so its consonants are heard
function vocoderOut(A, mono, wl, wr, mix, gain = 42) {
  const wg = A.k(), dg = A.k(), sg = A.k(), sib = A.b();
  A.op('KMULI', wg, mix, 0, gain); A.op('KMULI', dg, mix, 0, -1); A.op('KADDI', dg, dg, 0, 1); A.op('KMULI', sg, mix, 0, 0.3);
  A.op('QHP', 0, A.k(5000), 0, 0.7); A.op('BQ', sib, mono, 0, 0); A.op('BMULK', sib, sib, sg);
  A.op('BMULK', wl, wl, wg); A.op('BMULK', wr, wr, wg); A.op('BADD', wl, wl, sib); A.op('BADD', wr, wr, sib);
  A.op('BMULK', 0, 0, dg); A.op('BMULK', 1, 1, dg); A.op('BADD', 0, 0, wl); A.op('BADD', 1, 1, wr);
  A.free(sib, mono);
}

// CHAOS VOCODER: the track's bands speak through the KEY (or saws at the track's note); each band's place in the stereo
// field wanders on its own logistic map (r 3.5 .. 3.99 by CHAOS, a step at 4 .. 40 Hz, glided; as wide as CHAOS), and every EVERY beats
// (1 .. 16, on the song's downbeat) they all come back to the middle, SNAP the width of the coming-together
OWN.push(prog('CHAOS VOCODER', 'Sixteen bands: the track speaks through its KEY (or saws at its note). Each band wanders the stereo field on a logistic map; every EVERY beats they meet in the middle, on the downbeat. P1 CHAOS, P2 EVERY (1 .. 16 BEATS), P3 SNAP, P4 MIX.',
  ['CHAOS', 'EVERY', 'SNAP', 'MIX'], [60, 75, 30, 100], A => {
    const mono = vocoderCore(A, false);
    // the map: r, how often it steps (a step a chunk at most), the glide, the width
    const r = A.k(), rate = A.k(), acc = A.k(), trig = A.k(), amt = A.k();
    A.op('KMULI', r, P1, 0, 0.49); A.op('KADDI', r, r, 0, 3.5);
    A.op('KMULI', rate, P1, 0, 36); A.op('KADDI', rate, rate, 0, 4); A.op('KMUL', rate, rate, ISR); A.op('KMULI', rate, rate, 0, 64);
    A.op('KADD', acc, acc, rate); A.op('KFLOOR', trig, acc); A.op('KSUB', acc, acc, trig); // (1 the chunk it steps, else 0)
    A.op('KMULI', amt, P1, 0, 0.7); A.op('KADDI', amt, amt, 0, 0.3);
    // the clock: EVERY beats a cycle; how far the song is from its downbeat (0 there, 1 a SNAP away or more), eased
    const clk = A.run(4), ph = A.b(), w = A.k(), t = A.k(), sn = A.k(), w2 = A.k(), wn = A.k(), w2n = A.k();
    A.op('KFN', clk, A.place(P2, 5), 0, 1);
    A.op('BCLOCK', ph, 0, clk, 0); A.op('KLAST', t, ph); A.free(ph);
    A.op('KMULI', w, t, 0, -1); A.op('KADDI', w, w, 0, 1); A.op('KMIN', w, w, t); A.op('KMULI', w, w, 0, 2);
    A.op('KMAX', sn, P3, A.k(0.03)); A.op('KDIV', w, w, sn); A.op('KMIN', w, w, A.k(1));
    A.op('KMULI', t, w, 0, -2); A.op('KADDI', t, t, 0, 3); A.op('KMUL', t, t, w); A.op('KMUL', w, t, w); // (3w^2 - 2w^3)
    A.op('KMUL', w, w, amt); A.op('KMULI', w2, w, 0, 2); A.op('KMULI', wn, w, 0, -1); A.op('KMULI', w2n, w, 0, -2);
    // each band: x its map, p its glide toward x, its pan (2p - 1) x the width (the odd bands' turned over), in the run VMIX reads
    const pan = A.run(16), x = A.run(16, Array.from({ length: 16 }, (_, k) => 0.13 + k * 0.047)), pg = A.run(16, Array(16).fill(0.5)), g = A.k(0.06);
    for (let k = 0; k < 16; ++k) {
      A.op('KMUL', t, x + k, x + k); A.op('KSUB', t, x + k, t); A.op('KMUL', t, t, r); A.op('KSUB', t, t, x + k); A.op('KMUL', t, t, trig); A.op('KADD', x + k, x + k, t);
      A.op('KSUB', t, x + k, pg + k); A.op('KMUL', t, t, g); A.op('KADD', pg + k, pg + k, t);
      if (k & 1) { A.op('KMUL', pan + k, pg + k, w2n); A.op('KADD', pan + k, pan + k, w); } // (the odd bands the other way: the map leans to 1)
      else { A.op('KMUL', pan + k, pg + k, w2); A.op('KADD', pan + k, pan + k, wn); }
    }
    const wl = A.b(), wr = A.b();
    if (wr !== wl - 1 && wr !== wl + 1) throw new Error('VMIX wants a pair');
    const lo = Math.min(wl, wr);
    A.op('VMIX', lo, 1, pan, 1);
    vocoderOut(A, mono, lo, lo + 1, P4);
  }));

// BAND SHUFFLE: the track's sixteen bands' envelopes handed round to other bands every EVERY beats (a new turn of the
// bank each time, never none), on the KEY's bands (or the track's own: its spectrum scrambled); SPREAD the bands out
// left and right in turn
OWN.push(prog('BAND SHUFFLE', 'Sixteen bands: every EVERY beats each band\'s envelope moves to another band, on the KEY (or the track\'s own spectrum). P1 EVERY (1 .. 16 BEATS), P2 RELEASE, P3 SPREAD, P4 MIX.',
  ['EVERY', 'RELEASE', 'SPREAD', 'MIX'], [75, 30, 50, 100], A => {
    const bank = A.run(3, [120, 7200, 2.6]), env = A.run(2), mono = A.b();
    A.op('BADD', mono, 0, 1); A.op('BMULI', mono, mono, 0, 0.5);
    A.op('VBANK', 0, mono, bank, 16 + 64);
    // the turn: the cycle's count times the golden ratio, its fraction over 15 places, 1 .. 15
    const clk = A.run(4), ph = A.b(), sh = A.k();
    A.op('KFN', clk, A.place(P1, 5), 0, 1);
    A.op('BCLOCK', ph, 0, clk, 0); A.free(ph);
    A.op('KMULI', sh, clk + 1, 0, 0.6180339887498949); A.op('KFLOOR', clk + 1, sh); A.op('KSUB', sh, sh, clk + 1);
    A.op('KMULI', sh, sh, 0, 15); A.op('KFLOOR', sh, sh); A.op('KADDI', sh, sh, 0, 1);
    A.op('VROT', 2, 0, sh);
    // the envelopes after the turn (so a band's moves in at its attack, out at its release): RELEASE 8 .. 250 ms
    const rel = A.k(); A.op('KMULI', rel, P2, 0, Math.log2(31)); A.op('KFN', rel, rel, 0, 1); A.op('KMULI', rel, rel, 0, 0.008);
    A.op('KMUL', rel, rel, SR); A.op('KDIV', env + 1, A.k(1), rel); A.op('KDIV', env, A.k(1 / 0.0015), SR);
    A.op('VENV', 2, 2, env);
    const has = A.b(), car = A.b();
    // the carrier: the KEY, or the track itself held to about -22 dB (its level 50 ms up and down: the shuffle then as
    // loud as the track, not as its square)
    const lv = A.run(3, [0, 0, 0]), self = A.b();
    A.op('KDIV', lv + 1, A.k(1 / 0.05), SR); A.op('KMOV', lv + 2, lv + 1);
    A.op('BABS', self, mono); A.op('BENV', self, self, lv, 0); A.op('BADDI', self, self, 0, 0.01); A.op('BDIV', self, mono, self); A.op('BMULI', self, self, 0, 0.08);
    A.op('BSIDE', has, 0, 0, 1); A.op('BSIDE', car, 0, 0, 0); A.op('BSEL', car, car, self, has); A.free(has, self);
    A.op('VBANK', 1, car, bank, 16 + 64); A.free(car);
    A.op('VMUL', 1, 1, 2);
    const pan = A.run(16);
    for (let k = 0; k < 16; ++k) A.op('KMULI', pan + k, P3, 0, k & 1 ? 1 : -1);
    const wl = A.b(), wr = A.b(), lo = Math.min(wl, wr);
    A.op('VMIX', lo, 1, pan, 1);
    vocoderOut(A, mono, lo, lo + 1, P4, 30);
  }));


// ---------------------------------------------------------------- the factory's own, a sample at a time (spec 72)
// Written in SAMPLE ... END (microcode version 4): inside, a block register read before the region writes it is the
// region's own value a sample ago, so a loop with no delay but one sample (a zero-delay filter, a plucked string) is
// written out by hand, an instruction a step.

// ZDF FILTER: the state-variable filter of the trapezoidal integrators, solved a sample at a time (the two integrators'
// states s1, s2 read before they are written: last sample's); low to band to high by MODE, DRIVE into a soft clip first
OWN.push(prog('ZDF FILTER', 'A state-variable filter written a sample at a time, its two integrators solved without delay: it sweeps and rings cleanly. P1 CUTOFF (20 HZ .. 20 KHZ), P2 RESONANCE, P3 MODE (LOW, BAND, HIGH), P4 DRIVE.',
  ['CUTOFF', 'RES', 'MODE', 'DRIVE'], [60, 30, 0, 0], A => {
    const t0 = A.k(), fc = A.k(), w = A.k(), g = A.k(), kd = A.k(), gk = A.k(), h = A.k(), one = A.kc(1);
    A.op('KMULI', t0, P1, 0, Math.log2(1000)); A.op('KFN', t0, t0, 0, 1); A.op('KMULI', fc, t0, 0, 20);
    A.op('KDIV', w, fc, SR); A.op('KMIN', w, w, A.kc(0.45)); A.op('KFN', g, w, 0, 7); // (g = tan(pi fc / SR))
    A.op('KMULI', kd, P2, 0, -1.95); A.op('KADDI', kd, kd, 0, 2); // (the damping: 2 none .. 0.05 ringing)
    A.op('KADD', gk, g, kd); A.op('KMUL', h, g, gk); A.op('KADDI', h, h, 0, 1); A.op('KDIV', h, one, h);
    // DRIVE: 1 .. 8 into the soft clip, its level given back
    const dr = A.k(), comp = A.k();
    A.op('KMULI', dr, P4, 0, 7); A.op('KADDI', dr, dr, 0, 1); A.op('KFN', comp, dr, 0, 6); A.op('KDIV', comp, one, comp);
    for (const c of [0, 1]) { A.op('BMULK', c, c, dr); A.op('BTANH', c, c); }
    // the mode's three gains (the band's times the damping, so its peak is 0 dB)
    const gl = A.k(), gb = A.k(), gh = A.k(), x2 = A.k();
    A.op('KMULI', x2, P3, 0, 2); A.op('KMULI', gl, x2, 0, -1); A.op('KADDI', gl, gl, 0, 1); A.op('KMAX', gl, gl, A.kc(0));
    A.op('KADDI', gh, x2, 0, -1); A.op('KMAX', gh, gh, A.kc(0));
    A.op('KADD', gb, gl, gh); A.op('KMULI', gb, gb, 0, -1); A.op('KADDI', gb, gb, 0, 1); A.op('KMUL', gb, gb, kd);
    const s1 = [A.b(), A.b()], s2 = [A.b(), A.b()], hp = [A.b(), A.b()], bp = [A.b(), A.b()], lp = [A.b(), A.b()], t = A.b();
    A.op('SAMPLE');
    for (const c of [0, 1]) {
      A.op('BMULK', t, s1[c], gk); A.op('BSUB', t, c, t); A.op('BSUB', t, t, s2[c]); A.op('BMULK', hp[c], t, h); // hp = (x - (g + k) s1 - s2) h
      A.op('BMULK', t, hp[c], g); A.op('BADD', bp[c], t, s1[c]); A.op('BADD', s1[c], bp[c], t);                   // bp = g hp + s1; s1 = bp + g hp
      A.op('BMULK', t, bp[c], g); A.op('BADD', lp[c], t, s2[c]); A.op('BADD', s2[c], lp[c], t);                   // lp = g bp + s2; s2 = lp + g bp
    }
    A.op('END');
    for (const c of [0, 1]) {
      A.op('BMULK', c, lp[c], gl); A.op('BMULK', t, bp[c], gb); A.op('BADD', c, c, t); A.op('BMULK', t, hp[c], gh); A.op('BADD', c, c, t); A.op('BMULK', c, c, comp);
    }
  }, 4));

// PLUCKED STRING: the track excites two strings (the right a few cents sharp), each a line read a period back, the two
// last taps averaged (TONE: how much of the older; the averaging's one-sample delay is a register read before it is
// written) and fed back by DECAY. PITCH, or with FOLLOW over half the track's newest note
OWN.push(prog('PLUCKED STRING', 'The track plucks two strings tuned to PITCH (or, with FOLLOW, to the notes it plays): a line a period long, its last two samples averaged and fed back, a sample at a time. P1 PITCH, P2 DECAY, P3 TONE, P4 FOLLOW.',
  ['PITCH', 'DECAY', 'TONE', 'FOLLOW'], [40, 70, 60, 0], A => {
    const base = A.k(), nt = A.k(), has = A.k(), fol = A.k(), pit = A.k(), hz = A.k(), aK = A.k(), bK = A.k(), R = A.k(), og = A.k(), D = [A.k(), A.k()];
    A.op('KMULI', base, P1, 0, 60); A.op('KADDI', base, base, 0, 28); // (MIDI 28 .. 88)
    A.op('KNOTE', nt, 0, 0, 2);
    A.op('KADDI', has, nt, 0, 1); A.op('KMAX', has, has, A.kc(0)); A.op('KMIN', has, has, A.kc(1)); // (1 once the track plays a note)
    A.op('KADDI', fol, P4, 0, 0.5); A.op('KFLOOR', fol, fol); A.op('KMUL', fol, fol, has);
    A.op('KSUB', pit, nt, base); A.op('KMUL', pit, pit, fol); A.op('KADD', pit, pit, base);
    A.op('KADDI', hz, pit, 0, -69); A.op('KMULI', hz, hz, 0, 1 / 12); A.op('KFN', hz, hz, 0, 1); A.op('KMULI', hz, hz, 0, 440);
    // TONE: a, the older tap's share (0.5: the plain average, darkest; 0.05 bright); DECAY: the loop's gain
    A.op('KMULI', aK, P3, 0, -0.45); A.op('KADDI', aK, aK, 0, 0.5); A.op('KMULI', bK, aK, 0, -1); A.op('KADDI', bK, bK, 0, 1);
    A.op('KMULI', R, P2, 0, Math.log2(0.0005 / 0.05)); A.op('KFN', R, R, 0, 1); A.op('KMULI', R, R, 0, -0.05); A.op('KADDI', R, R, 0, 1); // (0.95 .. 0.9995)
    A.op('KMULI', og, R, 0, -1); A.op('KADDI', og, og, 0, 1); A.op('KFN', og, og, 0, 6); A.op('KMULI', og, og, 0, 6); // (out: 6 sqrt(1 - R))
    for (const c of [0, 1]) { // (the period less the averaging's delay; the right 4 cents sharp)
      A.op('KMULI', D[c], hz, 0, c ? Math.pow(2, 4 / 1200) : 1); A.op('KDIV', D[c], SR, D[c]); A.op('KSUB', D[c], D[c], aK); A.op('KMAX', D[c], D[c], A.kc(1));
    }
    // the excitation: the track, its lows (under 40 Hz) left out, each side into its string
    A.op('QHP', 0, A.kc(40), 0, 0.7); A.op('BQ', 0, 0, 0, 0); A.op('BQ', 1, 1, 0, 1);
    const dl = [A.b(), A.b()], tp = [A.b(), A.b()], y = [A.b(), A.b()], t = A.b(), u = A.b();
    for (const c of [0, 1]) A.op('BK', dl[c], D[c]);
    A.op('SAMPLE');
    for (const c of [0, 1]) {
      A.op('DTAP', t, dl[c], c); A.op('BMULK', u, tp[c], aK); A.op('BMOV', tp[c], t); // (tp: read before written, last sample's tap)
      A.op('BMULK', t, t, bK); A.op('BADD', t, t, u); A.op('BMULK', t, t, R); A.op('BADD', y[c], c, t); A.op('DWRITE', c, y[c]);
    }
    A.op('END');
    for (const c of [0, 1]) A.op('BMULK', c, y[c], og);
    return [0.05, 0.05];
  }, 4));

// ---------------------------------------------------------------- the library's, a sample at a time (spec 73)
// cutoff: 20 Hz .. 20 kHz on a knob, g = tan(pi fc / SR) (capped at 0.45 SR)
const gOf = (A, knob) => {
  const t0 = A.k(), fc = A.k(), w = A.k(), g = A.k();
  A.op('KMULI', t0, knob, 0, Math.log2(1000)); A.op('KFN', t0, t0, 0, 1); A.op('KMULI', fc, t0, 0, 20);
  A.op('KDIV', w, fc, SR); A.op('KMIN', w, w, A.kc(0.45)); A.op('KFN', g, w, 0, 7); return g;
};
// a knob from lo to hi exponentially
const kexpRange = (A, knob, lo, hi) => { const d = A.k(); A.op('KMULI', d, knob, 0, Math.log2(hi / lo)); A.op('KFN', d, d, 0, 1); A.op('KMULI', d, d, 0, lo); return d; };
const kline = (A, knob, lo, hi) => { const d = A.k(); A.op('KMULI', d, knob, 0, hi - lo); A.op('KADDI', d, d, 0, lo); return d; };

// OTA FILTER: four transconductance stages in a row, each a one-pole whose input and state go through tanh (every stage
// saturating), the last fed back a sample late by RES; BASS gives back the lows the resonance takes
OWN.push(prog('OTA FILTER', 'Four saturating stages, 24 dB an octave, the last fed back: a sample at a time. P1 CUTOFF, P2 RESONANCE, P3 DRIVE, P4 BASS (the lows resonance takes, given back).',
  ['CUTOFF', 'RES', 'DRIVE', 'BASS'], [60, 40, 20, 0], A => {
    const g = gOf(A, P1), G = A.k(), one = A.kc(1), kr = kline(A, P2, 0, 4.2), dr = kexpRange(A, P3, 1, 8), og = A.k(), t2 = A.k();
    A.op('KADDI', G, g, 0, 1); A.op('KDIV', G, g, G); // (G = g / (1 + g))
    A.op('KMULI', og, P4, 0, 0.6); A.op('KADDI', og, og, 0, 0.4); A.op('KMUL', og, og, kr); A.op('KADDI', og, og, 0, 1); // (1 + k (0.4 + 0.6 BASS)) A.op('KFN', t2, dr, 0, 6); A.op('KDIV', og, og, t2);
    const y = [[A.b(), A.b(), A.b(), A.b()], [A.b(), A.b(), A.b(), A.b()]], t = A.b(), u = A.b(), th = A.b();
    A.op('SAMPLE');
    for (const c of [0, 1]) {
      A.op('BMULK', t, y[c][3], kr); A.op('BSUB', t, c, t); A.op('BMULK', t, t, dr); A.op('BTANH', u, t); // (the input less the last stage, a sample ago)
      for (let i = 0; i < 4; ++i) { A.op('BTANH', th, y[c][i]); A.op('BSUB', t, u, th); A.op('BMULK', t, t, G); A.op('BADD', y[c][i], y[c][i], t); A.op('BMOV', u, th); }
    }
    A.op('END');
    for (const c of [0, 1]) A.op('BMULK', c, y[c][3], og);
  }, 4));

// FUZZ 2X: driven hard into an offset tanh at twice the rate (BUP .. BDOWN, each side in turn), the offset taken out after,
// then the DC and the fizz: BIAS the asymmetry (even harmonics)
OWN.push(prog('FUZZ 2X', 'A hard, offset clip at twice the rate, so it aliases little. P1 FUZZ, P2 TONE, P3 BIAS (asymmetry), P4 LEVEL.',
  ['FUZZ', 'TONE', 'BIAS', 'LEVEL'], [60, 50, 30, 60], A => {
    const gain = kexpRange(A, P1, 1, 200), tone = kexpRange(A, P2, 800, 12800), bias = kline(A, P3, 0, 0.6), lvl = kline(A, P4, 0, 1.2);
    A.op('QHP', 0, A.kc(15), 0, 0.7); A.op('QLP', 1, tone, 0, 0.707);
    const u = A.b(), tb = A.b(), y = [A.b(), A.b()];
    for (const c of [0, 1]) {
      A.op('BUP', u, c, A.run(12));
      A.op('BMULK', u, u, gain); A.op('BADDK', u, u, bias); A.op('BTANH', u, u); A.op('BK', tb, bias); A.op('BTANH', tb, tb); A.op('BSUB', u, u, tb);
      A.op('BDOWN', y[c], u, A.run(13));
    }
    for (const c of [0, 1]) { A.op('BQ', c, y[c], 0, c); A.op('BQ', c, c, 1, c); A.op('BMULK', c, c, lvl); }
  }, 4));

// FOLDER: the wavefolder at twice the rate (BFOLD between BUP and BDOWN), a low-pass after
OWN.push(prog('FOLDER', 'A wavefolder at twice the rate: the louder, the more it folds back on itself. P1 FOLD, P2 BIAS, P3 TONE, P4 LEVEL.',
  ['FOLD', 'BIAS', 'TONE', 'LEVEL'], [40, 50, 70, 60], A => {
    const fold = kline(A, P1, 1, 8), bias = kline(A, P2, -0.5, 0.5), tone = kexpRange(A, P3, 800, 16000), lvl = kline(A, P4, 0, 1.2);
    A.op('QLP', 0, tone, 0, 0.707);
    const u = A.b(), f = A.b(), y = [A.b(), A.b()];
    for (const c of [0, 1]) {
      const st = A.run(2);
      A.op('KMOV', st + 1, bias);
      A.op('BUP', u, c, A.run(12)); A.op('BK', f, fold); A.op('BFOLD', u, u, st, f); A.op('BDOWN', y[c], u, A.run(13));
    }
    for (const c of [0, 1]) { A.op('BQ', c, y[c], 0, c); A.op('BMULK', c, c, lvl); }
  }, 4));

// ZDF LADDER: four trapezoidal one-poles with the feedback solved without delay: y4 = G^4 u + S, u = (x - k S) / (1 + k G^4),
// S the stages' states carried down (each a one-pole's G x + s / (1 + g)); POLES from the second stage (12 dB) to the fourth (24)
OWN.push(prog('ZDF LADDER', 'A four-pole ladder written a sample at a time, its feedback solved without delay: it tracks and rings true. P1 CUTOFF, P2 RESONANCE, P3 DRIVE, P4 POLES (12 TO 24 DB).',
  ['CUTOFF', 'RES', 'DRIVE', 'POLES'], [55, 40, 0, 100], A => {
    const g = gOf(A, P1), G = A.k(), bt = A.k(), G2 = A.k(), G3b = A.k(), G2b = A.k(), Gb = A.k(), den = A.k(), one = A.kc(1);
    A.op('KADDI', bt, g, 0, 1); A.op('KDIV', bt, one, bt); A.op('KMUL', G, g, bt);
    A.op('KMUL', G2, G, G); A.op('KMUL', Gb, G, bt); A.op('KMUL', G2b, G2, bt); A.op('KMUL', G3b, G2b, G);
    const kr = kline(A, P2, 0, 3.98), dr = kexpRange(A, P3, 1, 8), og = A.k(), t2 = A.k(), m4 = A.k(), m2 = A.k();
    A.op('KMUL', den, G2, G2); A.op('KMUL', den, den, kr); A.op('KADDI', den, den, 0, 1); A.op('KDIV', den, one, den);
    A.op('KMULI', og, kr, 0, 0.6); A.op('KADDI', og, og, 0, 1); A.op('KFN', t2, dr, 0, 6); A.op('KDIV', og, og, t2);
    A.op('KMOV', m4, P4); A.op('KMULI', m2, P4, 0, -1); A.op('KADDI', m2, m2, 0, 1);
    const s = [[A.b(), A.b(), A.b(), A.b()], [A.b(), A.b(), A.b(), A.b()]], o = [A.b(), A.b()], t = A.b(), S = A.b(), v = A.b();
    A.op('SAMPLE');
    for (const c of [0, 1]) {
      A.op('BMULK', S, s[c][0], G3b); A.op('BMULK', t, s[c][1], G2b); A.op('BADD', S, S, t); A.op('BMULK', t, s[c][2], Gb); A.op('BADD', S, S, t); A.op('BMULK', t, s[c][3], bt); A.op('BADD', S, S, t);
      A.op('BMULK', v, c, dr); A.op('BTANH', v, v); A.op('BMULK', t, S, kr); A.op('BSUB', v, v, t); A.op('BMULK', v, v, den); // (u, solved)
      for (let i = 0; i < 4; ++i) {
        A.op('BSUB', t, v, s[c][i]); A.op('BMULK', t, t, G); A.op('BADD', v, t, s[c][i]); A.op('BADD', s[c][i], v, t); // (v = (x - s) G + s; s = v + (x - s) G)
        if (i === 1) A.op('BMULK', o[c], v, m2);
      }
      A.op('BMULK', t, v, m4); A.op('BADD', o[c], o[c], t);
    }
    A.op('END');
    for (const c of [0, 1]) A.op('BMULK', c, o[c], og);
  }, 4));

// DIODE WDF: a diode clipper as a wave-digital circuit: the input through a resistor into a capacitor and two diodes back to
// back. The source and the capacitor meet in a parallel adaptor; the diode pair at its root is solved explicitly, its
// reflected wave b = a + 2 sgn(a) (R Is - Vt w(ln(R Is / Vt) + |a| / Vt)), w the omega function (w e^w = e^x) (a cubic and
// x - ln x, then one Newton step). TONE the capacitor (the corner 1 to 15 kHz)
OWN.push(prog('DIODE WDF', 'Two diodes clipping a resistor and capacitor, modelled as a wave-digital circuit a sample at a time. P1 DRIVE, P2 TONE, P3 LEVEL, P4 MIX.',
  ['DRIVE', 'TONE', 'LEVEL', 'MIX'], [50, 60, 70, 100], A => {
    const IS = 2.52e-9, VT = 0.02585, RS = 2200;
    const drive = kexpRange(A, P1, 0.1, 10), fc = kexpRange(A, P2, 1000, 15000), lvl = kline(A, P3, 0, 1.2), one = A.kc(1);
    // Rc = pi Rs fc / SR (the capacitor's port at this rate), Rp their parallel, gs the source's share; L = ln(Rp Is / Vt); RIs
    const Rc = A.k(), Rp = A.k(), gs = A.k(), gc = A.k(), L = A.k(), RIs = A.k(), RIs2 = A.k(), og = A.k(), t2 = A.k();
    A.op('KMULI', Rc, fc, 0, Math.PI * RS); A.op('KDIV', Rc, Rc, SR);
    A.op('KADDI', gs, Rc, 0, RS); A.op('KDIV', gs, Rc, gs); A.op('KMULI', gc, gs, 0, -1); A.op('KADDI', gc, gc, 0, 1);
    A.op('KMULI', Rp, gs, 0, RS); // (Rs Rc / (Rs + Rc))
    A.op('KMULI', RIs, Rp, 0, IS); A.op('KMULI', L, RIs, 0, 1 / VT); A.op('KFN', L, L, 0, 0); A.op('KMULI', L, L, 0, Math.LN2); A.op('KMULI', RIs2, RIs, 0, 2);
    A.op('KMIN', t2, drive, A.kc(0.6)); A.op('KDIV', og, lvl, t2); A.op('KMULI', og, og, 0, 1 / 0.7 * 0.6);
    const b8 = A.bset(8), bm = A.bset(-3.341459552768620), bL = A.b(); A.op('BK', bL, L);
    const ac = [A.b(), A.b()], o = [A.b(), A.b()], b0 = A.b(), x = A.b(), y = A.b(), t = A.b(), u = A.b(), lam = A.b();
    A.op('SAMPLE');
    for (const c of [0, 1]) {
      A.op('BMULK', t, c, drive); A.op('BMULK', t, t, gs); A.op('BMULK', b0, ac[c], gc); A.op('BADD', b0, b0, t); // (b0 = gs Vin + gc b_c, b_c the capacitor's last)
      A.op('BABS', x, b0); A.op('BDIV', lam, b0, x); A.op('BMULI', x, x, 0, 1 / VT); A.op('BADD', x, x, bL);
      // w3: the cubic under 8, x - ln x over, 0 under -3.34; then a Newton step
      A.op('BMULI', y, x, 0, -1.314293149877800e-3); A.op('BADDI', y, y, 0, 4.775931364975583e-2); A.op('BMUL', y, y, x); A.op('BADDI', y, y, 0, 3.631952663804445e-1);
      A.op('BMUL', y, y, x); A.op('BADDI', y, y, 0, 6.313183464296682e-1);
      A.op('BFN', t, x, 0, 0); A.op('BMULI', t, t, 0, Math.LN2); A.op('BSUB', t, x, t);
      A.op('BGT', u, x, b8); A.op('BSEL', y, t, y, u); A.op('BGT', u, x, bm); A.op('BMUL', y, y, u);
      A.op('BSUB', t, x, y); A.op('BMULI', t, t, 0, Math.LOG2E); A.op('BFN', t, t, 0, 1); A.op('BSUB', t, y, t); A.op('BADDI', u, y, 0, 1); A.op('BDIV', t, t, u); A.op('BSUB', y, y, t);
      // the diode's wave back: a0 = b0 + 2 sgn (R Is - Vt w); the capacitor's next = a0 + b0 - b_c; the voltage (a0 + b0) / 2
      A.op('BMULI', y, y, 0, -2 * VT); A.op('BADDK', y, y, RIs2); A.op('BMUL', y, y, lam); A.op('BADD', y, y, b0);
      A.op('BADD', o[c], y, b0); A.op('BSUB', ac[c], o[c], ac[c]); A.op('BMULI', o[c], o[c], 0, 0.5);
    }
    A.op('END');
    for (const c of [0, 1]) { A.op('BMULK', o[c], o[c], og); A.op('BSUB', o[c], o[c], c); A.op('BMULK', o[c], o[c], P4); A.op('BADD', c, c, o[c]); }
  }, 4));

// DIFFUSER: short lines a sample at a time: a damped feedback comb (RING), then three allpasses (DIFFUSE), each side its own
// lengths, SIZE scaling them all
OWN.push(prog('DIFFUSER', 'A short comb and three allpasses on each side, a sample at a time: a metallic ring, a smear, the start of a reverb. P1 SIZE, P2 DIFFUSE, P3 RING, P4 MIX.',
  ['SIZE', 'DIFFUSE', 'RING', 'MIX'], [50, 60, 40, 50], A => {
    const size = kexpRange(A, P1, 0.25, 2), gd = kline(A, P2, 0, 0.75), fb = kline(A, P3, 0, 0.95), dm = A.kc(0.6);
    const ms = [[7.3, 4.1, 2.9, 1.7], [7.9, 4.4, 3.1, 1.9]], D = ms.map(r => r.map(m => { const d = A.k(); A.op('KMULI', d, size, 0, m * 0.001); A.op('KMUL', d, d, SR); A.op('KADDI', d, d, 0, 0.5); A.op('KFLOOR', d, d); return d; })); // (whole samples: an allpass interpolated is not all-pass)
    const zf = [A.b(), A.b()], o = [A.b(), A.b()], dl = A.b(), d = A.b(), w = A.b(), v = A.b(), t = A.b();
    A.op('SAMPLE');
    for (const c of [0, 1]) {
      const L0 = 4 * c;
      A.op('BK', dl, D[c][0]); A.op('DTAP', d, dl, L0); A.op('BSUB', t, d, zf[c]); A.op('BMULK', t, t, dm); A.op('BADD', zf[c], zf[c], t);
      A.op('BMULK', v, zf[c], fb); A.op('BADD', v, v, c); A.op('DWRITE', L0, v);
      for (let k = 1; k < 4; ++k) { // (an allpass: w = v + g d; out d - g w)
        A.op('BK', dl, D[c][k]); A.op('DTAP', d, dl, L0 + k); A.op('BMULK', w, d, gd); A.op('BADD', w, w, v); A.op('DWRITE', L0 + k, w);
        A.op('BMULK', t, w, gd); A.op('BSUB', k === 3 ? o[c] : v, d, t);
      }
    }
    A.op('END');
    for (const c of [0, 1]) { A.op('BSUB', o[c], o[c], c); A.op('BMULK', o[c], o[c], P4); A.op('BADD', c, c, o[c]); }
    return [0.04, 0.03, 0.03, 0.03, 0.04, 0.03, 0.03, 0.03];
  }, 4));

// STIFF STRING: a string from a line tuned to the sample by a first-order allpass (its fraction of a sample), with
// three more allpasses in its loop that delay the highs less than the lows (STIFF: a piano's or a bar's partials sharp), its
// last two samples averaged (TONE) and fed back (DECAY); the track excites it, both sides together
OWN.push(prog('STIFF STRING', 'A string whose partials go sharp as it stiffens, like a piano\'s or a bar\'s: a line, a fractional-delay allpass and three dispersing allpasses, a sample at a time. P1 PITCH, P2 DECAY, P3 STIFF, P4 TONE.',
  ['PITCH', 'DECAY', 'STIFF', 'TONE'], [40, 70, 50, 60], A => {
    const pit = kline(A, P1, 28, 88), hz = A.k(), aK = A.k(), bK = A.k(), R = A.k(), og = A.k(), a = A.k(), disp = A.k(), Dl = A.k(), N = A.k(), fr = A.k(), eta = A.k(), t = A.k(), one = A.kc(1);
    A.op('KADDI', hz, pit, 0, -69); A.op('KMULI', hz, hz, 0, 1 / 12); A.op('KFN', hz, hz, 0, 1); A.op('KMULI', hz, hz, 0, 440);
    A.op('KMULI', aK, P4, 0, -0.45); A.op('KADDI', aK, aK, 0, 0.5); A.op('KMULI', bK, aK, 0, -1); A.op('KADDI', bK, bK, 0, 1);
    A.op('KMULI', R, P2, 0, Math.log2(0.0005 / 0.05)); A.op('KFN', R, R, 0, 1); A.op('KMULI', R, R, 0, -0.05); A.op('KADDI', R, R, 0, 1);
    A.op('KMULI', og, R, 0, -1); A.op('KADDI', og, og, 0, 1); A.op('KFN', og, og, 0, 6); A.op('KMULI', og, og, 0, 6);
    // the allpasses' coefficient (0 .. -0.7), their delay at the bottom 3 (1 - a) / (1 + a); the line what is left, its fraction the first allpass's
    A.op('KMULI', a, P3, 0, -0.7); A.op('KADDI', t, a, 0, 1); A.op('KMULI', disp, a, 0, -3); A.op('KADDI', disp, disp, 0, 3); A.op('KDIV', disp, disp, t);
    A.op('KDIV', Dl, SR, hz); A.op('KSUB', Dl, Dl, disp); A.op('KSUB', Dl, Dl, aK); A.op('KMAX', Dl, Dl, A.kc(2));
    A.op('KADDI', N, Dl, 0, -0.5); A.op('KFLOOR', N, N); A.op('KSUB', fr, Dl, N);
    A.op('KMULI', eta, fr, 0, -1); A.op('KADDI', eta, eta, 0, 1); A.op('KADDI', t, fr, 0, 1); A.op('KDIV', eta, eta, t);
    // the excitation: both sides, the lows out
    A.op('QHP', 0, A.kc(40), 0, 0.7); A.op('BADD', 0, 0, 1); A.op('BMULI', 0, 0, 0, 0.5); A.op('BQ', 0, 0, 0, 0);
    const dl = A.b(), tp = A.b(), v = A.b(), lp = A.b(), u = A.b(), xs = [A.b(), A.b(), A.b(), A.b()], ys = [A.b(), A.b(), A.b(), A.b()];
    A.op('SAMPLE');
    A.op('BK', dl, N); A.op('DTAP', tp, dl, 0);
    for (let i = 0; i < 4; ++i) { // (y = c (x - y') + x'; x' = x: the first the fraction, the rest dispersing)
      const x = i ? ys[i - 1] : tp;
      A.op('BSUB', u, x, ys[i]); A.op('BMULK', u, u, i ? a : eta); A.op('BADD', ys[i], u, xs[i]); A.op('BMOV', xs[i], x);
    }
    A.op('BMULK', u, lp, aK); A.op('BMOV', lp, ys[3]); A.op('BMULK', v, ys[3], bK); A.op('BADD', v, v, u); A.op('BMULK', v, v, R); A.op('BADD', v, v, 0); A.op('DWRITE', 0, v);
    A.op('END');
    A.op('BMULK', 0, v, og); A.op('BMOV', 1, 0);
    return [0.06];
  }, 4));

// SMOOTHER: dynamic smoothing: two one-poles in a row whose cutoff rises with how fast the signal moves (the difference of
// the two, the band), so a slow wander is smoothed hard and a jump followed at once
OWN.push(prog('SMOOTHER', 'A low-pass that opens as the signal moves fast: noise and fizz smoothed, jumps kept. P1 BASE (2 HZ .. 2 KHZ), P2 SENSE, P3 MIX, P4 LEVEL.',
  ['BASE', 'SENSE', 'MIX', 'LEVEL'], [40, 50, 100, 70], A => {
    const fc = kexpRange(A, P1, 2, 2000), g0 = A.k(), sense = kexpRange(A, P2, 1, 1001), lvl = kline(A, P4, 0, 1.4);
    A.op('KMULI', g0, fc, 0, 2 * Math.PI); A.op('KDIV', g0, g0, SR); A.op('KMIN', g0, g0, A.kc(1)); A.op('KADDI', sense, sense, 0, -1);
    const l1 = [A.b(), A.b()], l2 = [A.b(), A.b()], g = A.b(), t = A.b();
    A.op('SAMPLE');
    for (const c of [0, 1]) {
      A.op('BSUB', g, l1[c], l2[c]); A.op('BABS', g, g); A.op('BMULK', g, g, sense); A.op('BADDK', g, g, g0); A.op('BCLIP', g, g, 0, 1);
      A.op('BSUB', t, c, l1[c]); A.op('BMUL', t, t, g); A.op('BADD', l1[c], l1[c], t);
      A.op('BSUB', t, l1[c], l2[c]); A.op('BMUL', t, t, g); A.op('BADD', l2[c], l2[c], t);
    }
    A.op('END');
    for (const c of [0, 1]) { A.op('BSUB', t, l2[c], c); A.op('BMULK', t, t, P3); A.op('BADD', c, c, t); A.op('BMULK', c, c, lvl); }
  }, 4));

// LINE ENHANCER: an adaptive filter (normalised LMS): four taps predict each sample from the four before it and learn from
// their error a sample at a time. What can be predicted (tones) is the prediction; what cannot (noise) is the error. MODE
// from the one to the other
OWN.push(prog('LINE ENHANCER', 'An adaptive filter that learns to predict the track a sample at a time: the tones it can predict, or the noise it cannot. P1 SPEED, P2 MODE (TONES TO NOISE), P3 MIX, P4 LEVEL.',
  ['SPEED', 'MODE', 'MIX', 'LEVEL'], [50, 0, 100, 70], A => {
    const mu = kexpRange(A, P1, 0.002, 0.5), lvl = kline(A, P4, 0, 1.4);
    A.op('BADD', 0, 0, 1); A.op('BMULI', 0, 0, 0, 0.5); // (the two sides as one)
    const xs = [A.b(), A.b(), A.b(), A.b()], ws = [A.b(), A.b(), A.b(), A.b()], p = A.b(), y = A.b(), e = A.b(), t = A.b(), u = A.b();
    A.op('SAMPLE');
    A.op('BMUL', y, ws[0], xs[0]); for (let i = 1; i < 4; ++i) { A.op('BMUL', t, ws[i], xs[i]); A.op('BADD', y, y, t); }
    A.op('BSUB', e, 0, y);
    A.op('BMUL', t, 0, 0); A.op('BSUB', t, t, p); A.op('BMULI', t, t, 0, 0.002); A.op('BADD', p, p, t); // (the power, smoothed)
    A.op('BMULI', t, p, 0, 4); A.op('BADDI', t, t, 0, 1e-4); A.op('BMULK', u, e, mu); A.op('BDIV', t, u, t);
    for (let i = 0; i < 4; ++i) { A.op('BMUL', u, t, xs[i]); A.op('BADD', ws[i], ws[i], u); }
    A.op('BMOV', xs[3], xs[2]); A.op('BMOV', xs[2], xs[1]); A.op('BMOV', xs[1], xs[0]); A.op('BMOV', xs[0], 0);
    A.op('END');
    A.op('BSUB', e, e, y); A.op('BMULK', e, e, P2); A.op('BADD', y, y, e); // (tones to noise)
    A.op('BSUB', y, y, 0); A.op('BMULK', y, y, P3); A.op('BADD', 0, 0, y); A.op('BMULK', 0, 0, lvl); A.op('BMOV', 1, 0);
  }, 4));

// ---------------------------------------------------------------- the library's rest (spec 74)
// LOOK COMP: a look-ahead compressor. The level is read LOOK ahead of what is heard: the louder side's peak (up at once,
// down over RELEASE), its excess over THRESHOLD in octaves of level, times 1 - 1 / RATIO, the gain that asks; its
// reduction eased in over a third of LOOK (and out over RELEASE), so the gain is down before the peak arrives; the track
// played LOOK late through a line, LOOK rounded to a sample, and that delay declared (late: P4, 1.5 to 10 ms) so the
// delay compensation holds the other tracks to meet it (spec 69)
OWN.push(Object.assign(prog('LOOK COMP', 'A compressor that hears ahead: the gain is down before the peak arrives. P1 THRESHOLD (-40 TO 0 DB), P2 RATIO (1 TO 20), P3 RELEASE (10 TO 1000 MS), P4 LOOK (1.5 TO 10 MS: the track\'s latency).',
  ['THRESH', 'RATIO', 'RELEASE', 'LOOK'], [60, 40, 30, 30], A => {
    const thr = kline(A, P1, -40 / 6.020599913, 0), ratio = kexpRange(A, P2, 1, 20), rel = kexpRange(A, P3, 10, 1000), look = kline(A, P4, 1.5, 10);
    const slope = A.k(), one = A.kc(1); A.op('KDIV', slope, one, ratio); A.op('KADDI', slope, slope, 0, -1); // (1 / ratio - 1: the gain's octaves an octave over)
    const nthr = A.k(); A.op('KMULI', nthr, thr, 0, -1);
    const dn = A.k(); A.op('KMULI', dn, rel, 0, 0.001); A.op('KMUL', dn, dn, SR); A.op('KDIV', dn, A.kc(-Math.LOG2E), dn); A.op('KFN', dn, dn, 0, 1); // (a peak's fall a sample)
    const env = A.run(3); A.op('KMOV', env + 2, dn);
    const t3 = A.k(); A.op('KMULI', t3, look, 0, 1 / 3); const att = A.coefMs(t3), rls = A.coefMs(rel);
    const red = A.run(3); A.op('KMOV', red + 1, att); A.op('KMOV', red + 2, rls);
    const dl = A.k(); A.op('KMULI', dl, look, 0, 0.001); A.op('KMUL', dl, dl, SR); A.op('KADDI', dl, dl, 0, 0.5); A.op('KFLOOR', dl, dl); // (LOOK in whole samples, 72 at least: more than a chunk; as late's)
    const s = A.b(), t = A.b(), z = A.bset(1e-6), zero = A.bset(0), d = A.b(), g = A.b();
    A.op('BABS', s, 0); A.op('BABS', t, 1); A.op('BMAX', s, s, t); A.op('BENV', s, s, env, 1); A.op('BMAX', s, s, z);
    A.op('BFN', s, s, 0, 0); A.op('BADDK', s, s, nthr); A.op('BMAX', s, s, zero); A.op('BMULK', s, s, slope); A.op('BFN', s, s, 0, 1); // (the gain asked)
    A.op('BMULI', s, s, 0, -1); A.op('BADDI', s, s, 0, 1); A.op('BENV', s, s, red, 0); A.op('BMULI', g, s, 0, -1); A.op('BADDI', g, g, 0, 1); // (its reduction eased)
    A.op('BK', d, dl);
    for (const c of [0, 1]) { A.op('DTAP', t, d, c); A.op('DWRITE', c, c); A.op('BMUL', c, t, g); }
    return [0.02, 0.02];
  }, 4), { late: { k: 3, lo: 1.5, hi: 10 } }));

// ---------------------------------------------------------------- written out
const fileOf = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const fmt = p => '{' + Object.keys(p).filter(k => k !== 'code').map(k => JSON.stringify(k) + ': ' + JSON.stringify(p[k]).replace(/,/g, ', ')).join(', ') + ', "code": [\n' + p.code.map(c => '  ' + JSON.stringify(c).replace(/,/g, ', ')).join(',\n') + ']}\n';
for (const p of PORTS) {
  while (p.init.length > 8 && p.init[p.init.length - 1] === 0) p.init.pop();
  writeFileSync(join(UI, 'micro', fileOf(p.name) + '.json'), fmt(p));
}
for (const p of OWN) {
  while (p.init.length > 8 && p.init[p.init.length - 1] === 0) p.init.pop();
  writeFileSync(join(UI, 'micro', fileOf(p.name) + '.json'), fmt(p));
}
const read = p => JSON.parse(readFileSync(join(UI, 'micro', fileOf(p.name) + '.json'), 'utf8'));
const all = [JSON.parse(readFileSync(join(UI, 'micro', 'echo.json'), 'utf8'))].concat(PORTS.map(read)), own = OWN.map(read);
const js = `// S88Micro.PORTED: the machine's own effects ported to its microcode (docs/STELLATE88.md section 49), by name. The ECHO is
// held bit for bit to its C++, the inserts (49.3, written by tools/make_micro_ports.mjs) to sound as theirs, by
// tests/s88micro.cpp, which reads each file (ui/micro/<name>.json); this is the same program for the screens, held to the
// file by tests/micro.test.mjs. DESIGN opens one of these where the machine's effect has been ported, and a native block
// (NATIVE) where it has not; and S88Micro.OWN, the factory's own (49.4). Written by tools/make_micro_ports.mjs: do not edit.
'use strict';
(function () {
  const MC = window.S88Micro;
  MC.PORTED = {
${all.map(p => '    ' + JSON.stringify(p.name) + ': ' + JSON.stringify(p) + ',').join('\n')}
  };
  // (49.4) the factory's own: effects the machine never had, on the KEY, the song's clock and the band bank
  MC.OWN = {
${own.map(p => '    ' + JSON.stringify(p.name) + ': ' + JSON.stringify(p) + ',').join('\n')}
  };
})();
`;
writeFileSync(join(UI, 'os', 'core', 'micro-ported.js'), js);
console.log(all.concat(own).map(p => p.name + ' ' + p.code.length).join(', '));

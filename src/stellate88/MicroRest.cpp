// When a program of the microcode may rest: MicroRest.h.
#include "MicroRest.h"
#include "MicroFrame.h"
#include <algorithm>
#include <cstring>
#include <mutex>
#include <string>

namespace s88::mc {
namespace {

// what is known of everything a program keeps, 0 surely zero, else why not
struct State {
    uint8_t b[NBUF] = {}, s[NBUF] = {}, k[NK + NBQ] = {}, v[NVEC] = {}, f[NF] = {}, q[NBQ * 2] = {}, l[NLINE] = {};
    std::vector<uint8_t> own; // (each instruction's own memory)
    bool take(const State& o) { // (either way round: what is not zero in one is not zero)
        bool more = false;
        const auto with = [&](uint8_t* x, const uint8_t* y, size_t n) { for (size_t i = 0; i < n; ++i) if (y[i] & ~x[i]) { x[i] |= y[i]; more = true; } };
        with(b, o.b, sizeof b); with(s, o.s, sizeof s); with(k, o.k, sizeof k); with(v, o.v, sizeof v); with(f, o.f, sizeof f);
        with(q, o.q, sizeof q); with(l, o.l, sizeof l); with(own.data(), o.own.data(), own.size());
        return more;
    }
};

struct Regs { int rd[56], wr[28], nr = 0, nw = 0; };

struct Walk {
    const Prog& p;
    const bool keyHeard;        // the KEY taken as a sound that may be there at any time, else as silence
    std::vector<uint8_t> out;   // each instruction's output, and whether a second pass found it so too
    std::vector<int> region;    // the SAMPLE it is inside, -1 none
    std::vector<uint16_t> wrote; // (by SAMPLE) the block registers its region writes
    bool constant[NK] = {};     // scalar registers nothing writes, and which hold a number over 0
    bool usesKey = false;
    std::vector<Regs> scalars, blocks; // what each instruction reads and writes
    bool written[NK + NBQ] = {};
    std::vector<uint8_t> down;  // it runs at a rate down: some chunks have no sample for it

    Walk(const Prog& prog, bool heard) : p(prog), keyHeard(heard), out(prog.code.size(), 0), region(prog.code.size(), -1), wrote(prog.code.size(), 0), scalars(prog.code.size()), blocks(prog.code.size()), down(prog.code.size(), 0) {
        int at = -1, rd[48], wr[24], nr = 0, nw = 0, brd[8], bwr[2];
        bool slow = false;
        for (size_t i = 0; i < p.code.size(); ++i) {
            const Ins& in = p.code[i];
            if (in.op == BUP || in.op == BDOWN) slow = in.op == BUP && in.imm > 2;
            down[i] = slow;
            scalarAccess(in, rd, nr, wr, nw);
            { Regs& g = scalars[i]; std::copy_n(rd, g.nr = nr, g.rd); std::copy_n(wr, g.nw = nw, g.wr); }
            { Regs& g = blocks[i]; blockAccess(in, g.rd, g.nr, g.wr, g.nw); }
            for (int j = 0; j < nw; ++j) written[wr[j]] = true;
            if (in.op == SAMPLE) { at = int(i); continue; }
            if (in.op == END) { at = -1; continue; }
            region[i] = at;
            if (at >= 0) { blockAccess(in, brd, nr, bwr, nw); for (int j = 0; j < nw; ++j) wrote[size_t(at)] |= uint16_t(1u << bwr[j]); }
        }
        for (int r = 0; r < NK; ++r) constant[r] = !written[r] && !isInput(r) && p.init[r] > 0;
    }

    void step(size_t i, State& t) {
        const Ins& in = p.code[i];
        const OpInfo& o = info(in.op);
        const int rg = region[i], q = o.immMax > 0 ? int(in.imm) : 0;
        const uint16_t mine = rg >= 0 ? wrote[size_t(rg)] : uint16_t(0);
        // what is not zero may be turned by all that is read (a filter by its cutoff), so what turns it is said too. (Not a
        // place in a line: a line that stands still is the same all along)
        uint8_t told = 0;
        if (in.op != DTAP && in.op != DCUBIC) {
            const Regs &g = scalars[i], &h = blocks[i];
            for (int j = 0; j < g.nr; ++j) told |= t.k[g.rd[j]];
            for (int j = 0; j < h.nr; ++j) told |= (mine >> h.rd[j]) & 1 ? t.s[h.rd[j]] : t.b[h.rd[j]];
        }
        const auto all = [&](uint8_t x) { return x ? uint8_t(x | told) : x; };
        const auto B = [&](int r) -> uint8_t { return (mine >> r) & 1 ? t.s[r] : t.b[r]; };
        const auto put = [&](int r, uint8_t x) { x = all(x); if (rg >= 0) t.s[r] = x; else t.b[r] = x; out[i] |= x; };
        const auto K = [&](int r) -> uint8_t& { return t.k[r]; };
        const auto set = [&](uint8_t x) { x = all(x); t.k[in.d] = x; out[i] |= x; };
        const uint8_t a = o.a == K_B ? B(in.a) : o.a == K_K || o.a == K_KW ? K(in.a) : uint8_t(0);
        const uint8_t b = o.b == K_B ? B(in.b) : o.b == K_K || o.b == K_KW ? K(in.b) : uint8_t(0);
        const auto times = [](uint8_t x, uint8_t y) { return uint8_t(x && y ? x | y : 0); };
        const uint8_t im = in.imm != 0 ? W_CONST : 0;
        // a filter of the racks: X goes in, its first N scalars from K b its memory
        const auto filter = [&](uint8_t x, int n) { for (int j = 0; j < n; ++j) x |= K(in.b + j); x = all(x | t.own[i]); for (int j = 0; j < n; ++j) K(in.b + j) = x; t.own[i] = x; return x; };
        switch (in.op) {
        case NOP: case SAMPLE: case END: break;
        // ---- scalars
        case KSET: set(im); break;
        case KMOV: case KFLOOR: case KSIN: set(a); break;
        case KADD: case KSUB: case KMIN: case KMAX: set(a | b); break;
        case KMUL: case KDIV: set(times(a, b)); break; // (KDIV by 0 is 0)
        case KADDI: set(a | im); break;
        case KMULI: set(im ? a : uint8_t(0)); break;
        case KPOW: set(!a && constant[in.b] ? uint8_t(0) : uint8_t(a | b | W_CONST)); break;
        case KIFNEG: set(K(in.d) | a); break;
        case KSEL: set(b ? uint8_t(K(in.d) | a) : K(in.d)); break;
        case KCMP: case BCMP: {
            const uint8_t x = !(a | b) && (in.imm == 0 || in.imm == 3) ? uint8_t(0) : uint8_t(a | b | W_CONST);
            if (in.op == KCMP) set(x); else put(in.d, x);
            break;
        }
        case KLEN: set(W_CONST); break;
        case KLAST: set(down[i] ? uint8_t(a | K(in.d)) : a); break; // (at a rate down, a chunk may have no sample: it keeps the last)
        case KNOTE: set(W_NOTE); break;
        case KFN: case BFN: {
            const int f = int(in.imm);
            const uint8_t x = f == 4 || f == 6 || f == 7 ? a : uint8_t(a | (f >= 8 ? W_NOISE : W_CONST));
            if (in.op == KFN) set(x); else put(in.d, x);
            break;
        }
        case QLP: case QHP: case QAP: case QBP: case QVAR: t.k[NK + in.d] = all(W_CONST); out[i] |= W_CONST; break; // (a design: its filter's memory is t.q)
        // ---- blocks
        case BSET: put(in.d, im); break;
        case BK: case BMOV: case BABS: case BTANH: case BSAT: case BSIN: case BFLOOR: case BROUND: case BCLIP: put(in.d, a); break;
        case BADD: case BSUB: case BMIN: case BMAX: case BADDK: case BOR: case BGT: put(in.d, a | b); break;
        case BMUL: case BMULK: case BDIV: case BAND: put(in.d, times(a, b)); break;
        case BADDI: put(in.d, a | im); break;
        case BMULI: put(in.d, im ? a : uint8_t(0)); break;
        case BSEL: { const uint8_t c = B(q & 15); put(in.d, c ? uint8_t(a | b) : b); break; } // (0 chooses b)
        case BPHASE: { const uint8_t x = K(in.a) | b ? uint8_t(K(in.a) | b | W_CLOCK) : uint8_t(0); K(in.a) = x; put(in.d, x); break; }
        case BGLIDE: K(in.a) = all(K(in.a) | b); put(in.d, K(in.a)); break;
        case BSLIDE: put(in.d, a | b); K(in.a) = b; break;
        case BNOISE: K(in.a) = W_NOISE; put(in.d, W_NOISE); break;
        case BLAG: K(in.b) = all(K(in.b) | a); put(in.d, K(in.b)); break;
        case BQ: case BQGATE: { // (a gate shut lets a through as it is)
            uint8_t& m = t.q[in.b * 2 + (in.op == BQ ? in.imm != 0 : q >> 4)];
            m = all(m | a); put(in.d, m); break;
        }
        case DTAP: case DCUBIC: put(in.d, t.l[in.b]); break;
        case DWRITE: t.l[in.d] |= all(a); out[i] |= t.l[in.d]; break;
        case DLOOP: case BCOMB: { uint8_t& l = t.l[q & 3]; const uint8_t x = all(l | K(in.b) | a); l = K(in.b) = x; put(in.d, x); break; }
        case NATIVE: t.own[i] = W_NATIVE; put(in.d, W_NATIVE); put(in.d + 1, W_NATIVE); break;
        // ---- the racks'
        case BLADDER: case BPOLES: put(in.d, filter(a, 5)); break;
        case BPHASER: put(in.d, filter(a, 13)); break;
        case BRING: put(in.d, filter(a, 4)); break;
        case BDIODE: put(in.d, filter(a, 5)); break;
        case BSVF: put(in.d, filter(a, 2)); break;
        case BCLEAN: t.own[i] = all(t.own[i] | a); put(in.d, t.own[i]); break;
        case BFOLD: { const uint8_t x = all(times(a, B(q & 15)) | K(in.b + 1) | K(in.b)); K(in.b) = x; put(in.d, x); break; } // (a x a level, and a bias)
        case BLPG: { // (its level follows a control; what goes through is the sound)
            K(in.b) |= B(q & 15);
            const uint8_t x = all(a | K(in.b + 1) | K(in.b + 2));
            K(in.b + 1) = K(in.b + 2) = x; put(in.d, x); break;
        }
        case BFUNC: { const uint8_t x = all(a | K(in.b) | K(in.b + 1) | K(in.b + 2) | (q == 1 ? W_CLOCK : 0)); K(in.b) = K(in.b + 1) = K(in.b + 2) = x; put(in.d, x); break; }
        case BSLOPE: { uint8_t x = a | B(q & 15) | K(in.b) | K(in.b + 1) | K(in.b + 2) | K(in.b + 3); if (q & 4096) x |= B((q >> 4) & 15); if (q & 8192) x |= B((q >> 8) & 15); x = all(x); K(in.b) = K(in.b + 1) = K(in.b + 2) = K(in.b + 3) = x; put(in.d, x); break; }
        case BSH: K(in.b + 1) = B(q & 15); K(in.b) = all(K(in.b) | a); put(in.d, K(in.b)); break;
        case BSLEW: K(in.b) = all(K(in.b) | a); put(in.d, K(in.b)); break;
        case BENV: K(in.b) = all(K(in.b) | a); put(in.d, K(in.b)); break;
        case BUP: put(in.d, filter(a, 12)); break;
        case BDOWN: put(in.d, filter(a, 13)); break;
        case BSIDE: usesKey = usesKey || q == 0; put(in.d, q == 1 ? W_CONST : keyHeard ? W_KEY : 0); break;
        case BRECV: put(in.d, 0); break; // (an insert's machine hears nothing there)
        case BSEND: break;
        // ---- vectors
        case VBANK: t.v[in.d] = t.own[i] = all(t.own[i] | a); out[i] |= t.own[i]; break;
        case VENV: t.v[in.d] = t.own[i] = all(t.own[i] | t.v[in.a]); out[i] |= t.own[i]; break;
        case VMUL: t.v[in.d] = all(times(t.v[in.a], t.v[in.b])); out[i] |= t.v[in.d]; break;
        case VROT: t.v[in.d] = all(t.v[in.a]); out[i] |= t.v[in.d]; break;
        case VMIX: put(in.d, t.v[in.a]); if (in.imm != 0) { put(in.d + 1, t.v[in.a]); t.own[i] = W_CONST; } break; // (each lane's last gains)
        case VLANE: put(in.d, t.v[in.a]); break;
        // ---- spectra: silent when what they are made of is, and what they hold
        case FFT: t.f[in.d] = t.own[i] |= a; out[i] |= t.own[i]; break;
        case IFFT: t.own[i] |= t.f[in.a]; put(in.d, t.own[i]); break;
        case FFREEZE: case FBLUR: case FBAND: case FCURVE: case FSHIFT: case FKEEP: case FROBOT: case FVOCODE:
            t.f[in.d] = t.own[i] |= t.f[in.a]; out[i] |= t.own[i]; break;
        case FMORPH: t.f[in.d] = t.own[i] |= t.f[in.a] | t.f[int(in.imm)]; out[i] |= t.own[i]; break;
        case CONV: put(in.d, t.own[i] |= a); break;
        // ---- what goes by itself, and whatever this does not know: never zero, and all it might write with it
        default: {
            const uint8_t w = told | (in.op == BVCO || in.op == BCHASE || in.op == BSTEP || in.op == BRIDE || in.op == BCLOCK ? W_CLOCK : in.op == BDRIFT ? W_NOISE : W_CONST);
            int rd[48], wr[24], nr = 0, nw = 0;
            scalarAccess(in, rd, nr, wr, nw);
            for (int j = 0; j < nw; ++j) if (wr[j] < NK) K(wr[j]) |= w;
            t.own[i] |= w;
            if (!o.scalar && o.d == K_B) put(in.d, w); else out[i] |= w;
            break;
        }
        }
    }
    // the instructions from FROM to TO, a SAMPLE region gone round until it holds
    void run(size_t from, size_t to, State& t) {
        for (size_t i = from; i < to; ++i) {
            if (p.code[i].op != SAMPLE) { step(i, t); continue; }
            size_t e = i + 1;
            while (e < to && p.code[e].op != END) ++e;
            State head = t;
            do { t = head; for (size_t j = i + 1; j < e; ++j) step(j, t); } while (head.take(t));
            for (int r = 0; r < NBUF; ++r) if ((wrote[i] >> r) & 1) t.b[r] = t.s[r];
            i = e;
        }
    }
};

// the block registers (0..NBUF) an instruction reads and writes, the second of a pair too
void blocksOf(const Ins& in, Regs& g) {
    blockAccess(in, g.rd, g.nr, g.wr, g.nw);
    if (in.op == NATIVE) { g.rd[g.nr++] = in.a + 1; g.wr[g.nw++] = in.d + 1; }
    if (in.op == VMIX && in.imm != 0) g.wr[g.nw++] = in.d + 1;
}
bool ownMemory(int op) {
    switch (op) {
    case BLADDER: case BPOLES: case BRING: case BCLEAN: case BUP: case BDOWN: case VBANK: case VENV: case CONV: return true;
    default: return false;
    }
}
int lineOf(const Ins& in) { return in.op == DWRITE ? in.d : in.op == DLOOP || in.op == BCOMB ? int(in.imm) & 3 : -1; }

int filterOf(const Ins& in) { return in.op == BQ || in.op == BQGATE ? in.b * 2 + (in.op == BQ ? in.imm != 0 : int(in.imm) >> 4) : -1; }

Rest plan(const Prog& p, bool keyHeard) {
    Rest r;
    const size_t n = p.code.size();
    Walk w(p, keyHeard);
    State head;
    head.own.assign(n, 0);
    for (int x = 0; x < NK; ++x) { // (what nothing writes is what it started as; the rest is supposed zero, and looked at)
        head.k[x] = isInput(x) ? uint8_t(x == 7 ? W_CLOCK : W_CONST) : !w.written[x] && p.init[x] != 0 ? W_CONST : 0;
    }
    State t;
    const auto holds = [&]() -> uint8_t { do { t = head; t.b[0] = t.b[1] = 0; w.run(0, n, t); } while (head.take(t)); return t.b[0] | t.b[1]; };
    const State begun = head;
    r.why = holds();
    r.can = r.why == 0;
    r.key = w.usesKey && !keyHeard;
    // nothing but constants (and the note and what else it is told): it may come to stand still. Not the spectra, nor a rate
    // down, which are not gone round once a sample
    constexpr uint8_t MOVES = W_CLOCK | W_NOISE | W_NATIVE | W_KEY;
    if (!r.can && !(r.why & MOVES)) {
        r.can = r.settles = true;
        for (size_t i = 0; i < n; ++i) if (isFrameOp(p.code[i].op) || w.down[i]) r.can = false;
    }
    const uint8_t goes = r.settles ? MOVES : uint8_t(255); // (why a memory does not rest)
    if (!r.can) return r;
    // a scalar kept may stay where it was left, or count (an adaptive filter's weights, a latch, a phase added up by hand),
    // and never be zero, nor need to be: whatever it holds may do nothing to the output. Each one of which that is so is let
    // be, and goes on. Only the ones that keep something of themselves are asked about (what is only the sound a sample ago
    // goes when the sound does), all of them at once, then each half
    std::vector<int> ask;
    {
        bool met[NK + NBQ] = {}, first[NK] = {};
        for (size_t i = 0; i < n; ++i) {
            const Regs& g = w.scalars[i];
            for (int j = 0; j < g.nr; ++j) if (g.rd[j] < NK && !met[g.rd[j]]) first[g.rd[j]] = true;
            for (int j = 0; j < g.nw; ++j) met[g.wr[j]] = true;
        }
        const State held = head;
        for (int x = 0; x < NK; ++x) {
            if (!first[x] || !met[x] || (held.k[x] & goes)) continue;
            t = held; t.b[0] = t.b[1] = 0; t.k[x] = W_CLOCK; w.run(0, n, t); // (one that keeps nothing of itself is gone in a sample)
            if (t.k[x] & W_CLOCK) ask.push_back(x);
        }
    }
    State known = begun;
    int tries = 96; // (it is asked off the audio thread, but a song waits for it: no longer than this)
    const auto let = [&](const auto& self, size_t from, size_t to) -> void {
        if (from >= to || tries-- <= 0) return;
        head = known;
        for (size_t i = from; i < to; ++i) head.k[ask[i]] = W_CLOCK;
        const State asked = head;
        if (!(holds() & goes)) { known = asked; for (size_t i = from; i < to; ++i) r.free.push_back(uint8_t(ask[i])); return; }
        if (to - from > 1) { self(self, from, (from + to) / 2); self(self, (from + to) / 2, to); }
    };
    let(let, 0, ask.size());
    head = known;
    holds();
    std::fill(w.out.begin(), w.out.end(), uint8_t(0)); // (and once more from what holds: what each gives)
    t = head; t.b[0] = t.b[1] = 0; w.run(0, n, t);

    // ---- what is kept: an instruction with something in its memory that is not zero, and whatever that is made from
    std::vector<uint8_t> keep(n, 0);
    std::vector<Regs> ks(n), bs(n);
    bool needV[NVEC] = {}, needF[NF] = {};
    bool firstK[NK + NBQ] = {}, metK[NK + NBQ] = {}, firstB[NBUF] = {}, metB[NBUF] = {}, firstS[NBUF] = {}, metS[NBUF] = {};
    metB[0] = metB[1] = true; // (what comes in)
    for (size_t i = 0; i < n; ++i) { // (what is read before it is written comes from the last time round: it is memory)
        const Ins& in = p.code[i];
        scalarAccess(in, ks[i].rd, ks[i].nr, ks[i].wr, ks[i].nw);
        blocksOf(in, bs[i]);
        if (in.op == SAMPLE) { std::fill(metS, metS + NBUF, false); }
        if (in.op == KLAST && w.down[i]) ks[i].rd[ks[i].nr++] = in.d;
        for (int j = 0; j < ks[i].nr; ++j) { const int x = ks[i].rd[j]; if (!metK[x]) firstK[x] = true; }
        for (int j = 0; j < ks[i].nw; ++j) metK[ks[i].wr[j]] = true;
        const int rg = w.region[i];
        for (int j = 0; j < bs[i].nr; ++j) {
            const int x = bs[i].rd[j];
            if (rg >= 0 && ((w.wrote[size_t(rg)] >> x) & 1)) { if (!metS[x]) firstS[x] = true; }
            else if (!metB[x]) firstB[x] = true;
        }
        for (int j = 0; j < bs[i].nw; ++j) { if (rg >= 0) metS[bs[i].wr[j]] = true; metB[bs[i].wr[j]] = true; }
    }
    // (a region's registers may be read by the next one before it writes them: S is one set for them all)
    // where what an instruction reads was written: the last before it, or, in a SAMPLE region, the last of the sample before;
    // or the last of all, the chunk before
    std::vector<std::vector<uint16_t>> from(n);
    std::vector<uint8_t> need(n, 0);
    const auto writes = [](const Regs& g, int x) { for (int j = 0; j < g.nw; ++j) if (g.wr[j] == x) return true; return false; };
    const auto lastOf = [&](const std::vector<Regs>& g, int x, size_t end) { while (end > 0) if (writes(g[--end], x)) return int(end); return -1; };
    const auto everyS = [&](int x, const auto& f) { for (size_t j = 0; j < n; ++j) if (w.region[j] >= 0 && writes(bs[j], x)) f(j); };
    for (size_t i = 0; i < n; ++i) {
        const int rg = w.region[i];
        const auto add = [&](int j) { if (j >= 0) from[i].push_back(uint16_t(j)); };
        const auto round = [&](const std::vector<Regs>& g, int x) { // (the last in this region)
            for (size_t e = i; e < n && w.region[e] == rg; ++e) if (e + 1 == n || w.region[e + 1] != rg) { const int j = lastOf(g, x, e + 1); if (j >= 0 && w.region[size_t(j)] == rg) add(j); }
        };
        for (int q = 0; q < ks[i].nr; ++q) {
            const int x = ks[i].rd[q], j = lastOf(ks, x, i);
            add(j >= 0 ? j : lastOf(ks, x, n));
            if (rg >= 0 && (j < 0 || w.region[size_t(j)] != rg)) round(ks, x);
        }
        for (int q = 0; q < bs[i].nr; ++q) {
            const int x = bs[i].rd[q], j = lastOf(bs, x, i);
            if (rg >= 0 && ((w.wrote[size_t(rg)] >> x) & 1)) { if (j >= 0 && w.region[size_t(j)] == rg) add(j); else everyS(x, [&](size_t e) { add(int(e)); }); }
            else add(j >= 0 ? j : lastOf(bs, x, n));
        }
    }
    const auto leaves = [&](int x) { if (const int j = lastOf(ks, x, n); j >= 0) need[size_t(j)] = 1; }; // (what a memory is left at)
    const auto leavesB = [&](int x) { if (firstS[x]) everyS(x, [&](size_t j) { need[j] = 1; }); if (const int j = lastOf(bs, x, n); firstB[x] && j >= 0) need[size_t(j)] = 1; };
    for (int x = 0; x < NK; ++x) if (firstK[x] && (head.k[x] & goes)) leaves(x);
    for (int x = 0; x < NBUF; ++x) if ((firstB[x] && (head.b[x] & goes)) || (firstS[x] && (head.s[x] & goes))) leavesB(x);
    for (size_t i = 0; i < n; ++i) if (ownMemory(p.code[i].op) || p.code[i].op >= VBANK || p.code[i].op == NATIVE || p.code[i].op == BVCO) keep[i] = (t.own[i] & goes) != 0 && p.code[i].op != BSEND && p.code[i].op != BRECV;
    std::vector<int> pair(n, -1); // (the UPs and DOWNs round one faster part go together, by the first of them)
    for (size_t i = 0, first = 0; i < n; ++i) {
        const int op = p.code[i].op;
        if (op == BUP) { if (i == 0 || p.code[i - 1].op != BUP) first = i; pair[i] = int(first); }
        if (op == BDOWN) pair[i] = int(first);
    }
    const auto within = [&](size_t i) { int at = -1; for (size_t j = 0; j < i; ++j) { if (p.code[j].op == BUP) at = pair[j]; if (p.code[j].op == BDOWN) at = -1; } return at; };
    std::vector<int> inside(n, -1);
    for (size_t i = 0; i < n; ++i) if (p.code[i].op != BUP && p.code[i].op != BDOWN) inside[i] = within(i);
    for (bool more = true; more;) {
        more = false;
        bool wv[NVEC] = {}, wf[NF] = {}, wq[NBQ * 2] = {};
        for (size_t i = 0; i < n; ++i) if (keep[i]) {
            const Ins& in = p.code[i];
            if (const int f = filterOf(in); f >= 0) wq[f] = true;
            // (a memory that stands still, written again by one that is kept: then the last to write it is, for what it is left at)
            for (int j = 0; j < ks[i].nw; ++j) if (firstK[ks[i].wr[j]]) leaves(ks[i].wr[j]);
            for (int j = 0; j < bs[i].nw; ++j) leavesB(bs[i].wr[j]);
            if (info(in.op).d == K_V) wv[in.d] = true;
            if (info(in.op).d == K_F) wf[in.d] = true;
        }
        for (size_t i = 0; i < n; ++i) {
            const Ins& in = p.code[i];
            if (!keep[i]) {
                const OpInfo& o = info(in.op);
                bool k = false;
                if (w.out[i]) { // (what it gives is not zero, and something needs it)
                    k = need[i];
                    if (o.d == K_V) k = k || needV[in.d];
                    if (o.d == K_F) k = k || needF[in.d];
                }
                // (a memory in the registers that is not zero, though what it gives is: a gate's level)
                if (o.d != K_Q && !o.scalar && ks[i].nw > 0) k = k || need[i];
                if ((o.d == K_V && wv[in.d]) || (o.d == K_F && wf[in.d])) k = true; // (its register is another's too)
                if (const int l = lineOf(in); l >= 0 && (head.l[l] & goes)) k = true;        // (all that writes a line that sounds)
                if (const int f = filterOf(in); f >= 0 && ((head.q[f] & goes) || wq[f])) k = true;
                if (pair[i] >= 0) for (size_t j = 0; j < n && !k; ++j) k = keep[j] && (pair[j] == pair[i] || inside[j] == pair[i]);
                if (!k) continue;
                keep[i] = 1;
            } else if (keep[i] == 2) continue;
            keep[i] = 2; more = true;
            for (uint16_t j : from[i]) need[j] = 1;
            if (info(in.op).a == K_V) needV[in.a] = true;
            if (info(in.op).b == K_V) needV[in.b] = true;
            if (info(in.op).a == K_F) needF[in.a] = true;
            if (in.op == FMORPH || in.op == FVOCODE) needF[int(in.imm)] = true;
        }
    }
    // ---- the program at rest. Where one left out gave zero to a register that one kept writes too, or reads, the zero is put
    // there
    bool alsoK[NK + NBQ] = {}, alsoB[NBUF] = {};
    for (size_t i = 0; i < n; ++i) if (keep[i]) { for (int j = 0; j < ks[i].nw; ++j) alsoK[ks[i].wr[j]] = true; for (int j = 0; j < bs[i].nw; ++j) alsoB[bs[i].wr[j]] = true; }
    r.code.assign(n, Ins());
    r.still = true;
    for (size_t i = 0; i < n; ++i) {
        const Ins& in = p.code[i];
        if (keep[i]) {
            r.code[i] = in; r.runs = true;
            for (int j = 0; j < ks[i].nr; ++j) r.pos = r.pos || ks[i].rd[j] == 7;
            r.pos = r.pos || in.op == BCLOCK || in.op == NATIVE;
            r.side = r.side || in.op == BSIDE;
            // (what is kept elsewhere than in the registers, the filters and the vectors' memory is not compared: it goes on)
            const bool vec = in.op >= VBANK && in.op <= VLANE;
            if ((ownMemory(in.op) && !vec) || in.op == NATIVE || in.op == BVCO || lineOf(in) >= 0 || in.op == DTAP || in.op == DCUBIC || isFrameOp(in.op)) r.still = false;
        } else if (!w.out[i]) {
            const OpInfo& o = info(in.op);
            if (o.scalar && o.d == K_KW && (need[i] || (alsoK[in.d] && firstK[in.d]))) { r.code[i].op = KSET; r.code[i].d = in.d; }
            else if (!o.scalar && o.d == K_B && (need[i] || (alsoB[in.d] && (firstB[in.d] || firstS[in.d])))) { r.code[i].op = BSET; r.code[i].d = in.d; }
        }
    }
    for (size_t i = 0, at = 0; i < n; ++i) { // (a region with anything left in it)
        if (p.code[i].op == SAMPLE) at = i;
        if (p.code[i].op != END) continue;
        bool any = false;
        for (size_t j = at + 1; j < i; ++j) any = any || r.code[j].op != NOP;
        if (any) { r.code[at] = p.code[at]; r.code[i] = p.code[i]; }
    }
    // ---- what was supposed zero
    bool writtenK[NK + NBQ] = {}, writtenB[NBUF] = {}, writtenS[NBUF] = {}, usedV[NVEC] = {}, usedQ[NBQ * 2] = {}, usedL[NLINE] = {};
    for (size_t i = 0; i < n; ++i) {
        const Ins& in = p.code[i];
        for (int j = 0; j < ks[i].nw; ++j) writtenK[ks[i].wr[j]] = true;
        for (int j = 0; j < bs[i].nw; ++j) { writtenB[bs[i].wr[j]] = true; if (w.region[i] >= 0) writtenS[bs[i].wr[j]] = true; }
        if (info(in.op).d == K_V) usedV[in.d] = true;
        if (in.op == BQ || in.op == BQGATE) usedQ[in.b * 2 + (in.op == BQ ? in.imm != 0 : int(in.imm) >> 4)] = true;
        if (const int l = lineOf(in); l >= 0) usedL[l] = true;
        if (ownMemory(in.op) && !(t.own[i] & goes)) r.own.push_back(uint16_t(i));
        if (in.op >= FFT && in.op <= FVOCODE) r.frames = true;
    }
    for (int x = 0; x < NK; ++x) if (writtenK[x] && !(head.k[x] & goes)) { r.zeroK.push_back(uint8_t(x)); if (firstK[x]) r.lookK.push_back(uint8_t(x)); }
    for (int x = 0; x < NBUF; ++x) {
        if (writtenB[x] && !(head.b[x] & goes)) { r.zeroB.push_back(uint8_t(x)); if (firstB[x]) r.lookB.push_back(uint8_t(x)); }
        if (writtenS[x] && !(head.s[x] & goes)) { r.zeroS.push_back(uint8_t(x)); if (firstS[x]) r.lookS.push_back(uint8_t(x)); }
    }
    for (int x = 0; x < NVEC; ++x) if (usedV[x] && !(head.v[x] & goes)) r.v.push_back(uint8_t(x));
    for (int x = 0; x < NBQ * 2; ++x) if (usedQ[x] && !(head.q[x] & goes)) r.q.push_back(uint8_t(x));
    for (int x = 0; x < NLINE; ++x) if (usedL[x] && !(head.l[x] & goes)) r.lines.push_back(uint8_t(x));
    // (the spectra are all put to sleep or none: one that goes on by itself keeps the program awake)
    if (r.frames) for (size_t i = 0; i < n; ++i) if (isFrameOp(p.code[i].op) && p.code[i].op != CONV && keep[i]) { r.can = false; r.why = t.own[i] ? t.own[i] : uint8_t(W_CONST); }
    return r;
}
} // namespace

Rest restOf(const Prog& p) {
    if (!p.ok) return Rest();
    // (a song has the same program on many tracks, and is set again at every change: the last ones worked out are kept)
    struct Known { std::vector<Ins> code; std::vector<double> init; Rest rest; };
    static std::mutex lock;
    static std::vector<Known> known;
    static size_t next = 0;
    constexpr size_t MOST = 48;
    const auto alike = [&](const Known& k) {
        if (k.code.size() != p.code.size() || !std::equal(k.init.begin(), k.init.end(), std::begin(p.init))) return false;
        for (size_t i = 0; i < k.code.size(); ++i) { const Ins &x = k.code[i], &y = p.code[i]; if (x.op != y.op || x.d != y.d || x.a != y.a || x.b != y.b || x.f != y.f || x.imm != y.imm) return false; }
        return true;
    };
    const std::lock_guard<std::mutex> hold(lock);
    for (const Known& k : known) if (alike(k)) return k.rest;
    Rest r = plan(p, true); // (whatever its KEY does: a ducker, whose KEY only turns the sound down)
    if (!r.can && (r.why & W_KEY)) if (Rest q = plan(p, false); q.can) r = q;
    Known k { p.code, std::vector<double>(std::begin(p.init), std::end(p.init)), r };
    if (known.size() < MOST) known.push_back(std::move(k)); else { known[next] = std::move(k); next = (next + 1) % MOST; }
    return r;
}

std::string whyWords(uint8_t why) {
    static const char* const W[6] = { "A CONSTANT", "A CLOCK OR AN OSCILLATOR", "NOISE", "A NATIVE BLOCK", "THE NOTE", "THE KEY" };
    std::string s;
    for (int i = 0; i < 6; ++i) if ((why >> i) & 1) s += (s.empty() ? "" : ", ") + std::string(W[i]);
    return s;
}

} // namespace s88::mc

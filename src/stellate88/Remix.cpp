#include "Remix.h"
#include "Mangles.h"
#include "Tempo.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"

namespace s88 {

const char* const REMIX_LENGTHS[numRemixLen] = { "1/4 BAR", "1/2 BAR", "1 BAR", "2 BARS", "4 BARS", "8 BARS" };
const double REMIX_LEN16[numRemixLen] = { 4, 8, 16, 32, 64, 128 };
const char* const REMIX_QUANTS[numRemixQuant] = { "NOW", "1/16", "BEAT", "BAR", "END" };
const char* const REMIX_SLICES[numRemixSlice] = { "SHRINK", "1/4", "1/8", "1/16", "1/32" };
const char* const REMIX_CURVES[numRemixCurve] = { "LIN", "EXP" };
const char* const REMIX_EDITS[numRemixEdit] = { "RANDOM", "SWAP 2+4", "KICK PUSH", "LAST BEAT", "HALF REVERSE", "ONE TWICE" };
// the classic break edits, in sixteenths of the recorded bar
const SpliceEdit SPLICE_EDITS[numRemixEdit] = {
    { { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15 }, 0 },      // RANDOM (by seed; this unused)
    { { 0, 1, 2, 3, 12, 13, 14, 15, 8, 9, 10, 11, 4, 5, 6, 7 }, 0 },      // SWAP 2+4: the backbeats trade places
    { { 0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 10, 11, 12, 13, 14, 15 }, 0 },      // KICK PUSH: the one again, on the and of 2
    { { 0, 1, 2, 3, 4, 5, 6, 7, 12, 13, 14, 15, 12, 13, 14, 15 }, 0 },    // LAST BEAT: the fourth beat twice
    { { 0, 1, 2, 3, 4, 5, 6, 7, 15, 14, 13, 12, 11, 10, 9, 8 }, 0xFF00 }, // HALF REVERSE: the second half backwards
    { { 0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7 }, 0 },            // ONE TWICE: the first half again
};

int remixIndex(const char* const* names, int n, const std::string& s, int fallback) {
    for (int i = 0; i < n; ++i) if (s == names[i]) return i;
    return fallback;
}
int remixModeIndex(const std::string& s, int fallback) { return s == "AUTO REMIX" ? RM_AUTO : remixIndex(REMIX_MODES, RM_COUNT, s, fallback); }

namespace {
constexpr double QUANT16[numRemixQuant] = { 0, 1, 4, 16, 16 }; // (END with no scene to end: the next bar)
constexpr double SLICE16[numRemixSlice] = { 0, 4, 2, 1, 0.5 };
const double E5 = s88m::exp(-5.0);
inline double slowCurve(double x, int curve) { return curve == 0 ? 1 - x : (s88m::exp(-5 * x) - E5) / (1 - E5); } // the speed, 1 -> 0
inline double fastCurve(double x, int curve) { return curve == 0 ? x : 1 - slowCurve(x, 1); }                     // 0 -> 1
} // namespace

void Remix::prepare(double rate) {
    sr = rate;
    if (ring_) { for (auto& b : ring_->buf) std::fill(b.begin(), b.end(), 0.f); for (auto& e : ring_->echo) std::fill(e.begin(), e.end(), 0.f); }
    wTotal = wEnd = 0;
    keep = 1e300;
    ew = 0;
    state = 0;
    pendingStart = pendingRelease = pendingStop = false;
    g = 0;
    fadeStep = 1 / std::max(1.0, sr * 0.003);
    st = RemixStatus();
}

// SPLICER reads two bars back, the most of them all but one: a SLOWDOWN falls half its length behind. 20 s at most
size_t Remix::frames(double longest16, double slowestBpm, double sr) {
    return size_t(sr * std::min(20., std::max(35., longest16 / 2 + 3) * 15 / std::max(1., slowestBpm)));
}
size_t Remix::echoFrames(double slowestBpm, double sr) { return size_t(sr * std::min(1.2, 3 * 15 / std::max(1., slowestBpm) + 0.001)); }

void Remix::lend(RemixRing* to) {
    if (to && ring_) { // (each frame to its place in the new one, the newest last)
        const auto N = int64_t(ring_->buf[0].size()), M = int64_t(to->buf[0].size());
        for (int64_t k = std::max<int64_t>(0, wEnd - std::min(N, M)); k < wEnd; ++k) for (int c = 0; c < 2; ++c) to->buf[c][size_t(k % M)] = ring_->buf[c][size_t(k % N)];
        const size_t E = ring_->echo[0].size(), F = to->echo[0].size(), n = std::min(E, F);
        for (size_t i = 1; i <= n; ++i) for (int c = 0; c < 2; ++c) to->echo[c][F - i] = ring_->echo[c][(ew + E - i) % E];
    }
    ew = 0;
    ring_ = to;
}

void Remix::leaveSection() {
    if (pendingStart && pendingOpts.quant == RQ_END) pendingStart = false;
    if (!trans || !state) return; // held performance pads have their own clock
    state = 0;
    pendingRelease = pendingStop = restart = false;
    g = 0;
    st = RemixStatus();
}

void Remix::trigger(const RemixOpts& o) {
    pendingOpts = o;
    pendingOpts.mode = std::clamp(o.mode, 0, RM_COUNT - 1);
    pendingOpts.length = std::clamp(o.length, 0, numRemixLen - 1);
    pendingOpts.quant = std::clamp(o.quant, 0, numRemixQuant - 1);
    // a transition wants a scene to end: held (the STUTTER parameter, a HOLD pad) it starts on the beat, as it always
    // did; with the transport stopped, on the next bar for its length
    if (pendingOpts.quant == RQ_END && (o.hold || o.endAt16 < 0)) { pendingOpts.quant = o.hold ? 2 : 3; pendingOpts.endAt16 = -1; }
    pendingOpts.slice = std::clamp(o.slice, 0, numRemixSlice - 1);
    pendingOpts.curve = std::clamp(o.curve, 0, numRemixCurve - 1);
    pendingOpts.mix = clampf(o.mix, 0, 1);
    pendingOpts.amount = clampf(o.amount, 0, 1);
    pendingOpts.edit = std::clamp(o.edit, 0, numRemixEdit - 1);
    pendingStart = true;
    pendingRelease = pendingStop = false;
}

void Remix::release() { if (active()) pendingRelease = true; }
void Remix::stop() { if (active()) { pendingStop = true; pendingStart = false; } }

float Remix::ring(int c, double p) const {
    const auto N = int64_t(ring_->buf[0].size());
    p = std::clamp(p, double(wEnd - N + 4), double(wEnd - 3));
    const double fl = std::floor(p);
    const auto i = int64_t(fl);
    const float f = float(p - fl);
    const float* b = ring_->buf[c].data();
    auto at = [&](int64_t k) { return b[((k % N) + N) % N]; };
    const float xm = at(i - 1), x0 = at(i), x1 = at(i + 1), x2 = at(i + 2);
    const float c1 = 0.5f * (x1 - xm), c2 = xm - 2.5f * x0 + 2 * x1 - 0.5f * x2, c3 = 0.5f * (x2 - xm) + 1.5f * (x0 - x1);
    return ((c3 * f + c2) * f + c1) * f + x0;
}

void Remix::startChunk(double start16, int k, double s16) {
    ch.start16 = start16;
    ch.anchor = double(wTotal);
    const bool hold = opts.hold != 0;
    const double total = hold ? 1e12 : runLen16;
    const double left = total - (start16 - startAt);
    const auto& program = opts.score();
    const int first = program.steps[0].op;
    ch.pad = opts.mode;
    ch.sequence = program.count > 1;
    if (ch.sequence) {
        // SPL parts divide the requested musical length. A held pad repeats the phrase.
        const auto& step = program.steps[k % program.count];
        ch.mode = step.op;
        ch.len16 = ch.curve16 = runLen16 * step.parts / program.total;
    } else if (first != RM_AUTO) {
        ch.mode = first;
        ch.len16 = left;
        ch.curve16 = hold ? 16 : runLen16;
    } else { // a bar (or a beat, when the whole is under a bar) each; sometimes two halves; a fill to end on
        const uint32_t h = hash32(opts.seed, uint32_t(k), 0xA070u);
        double len = runLen16 < 16 && !hold ? 4 : (left >= 16 && hash01(h) < 0.3 ? 8 : 16);
        len = std::min(len, left);
        const bool last = !hold && left - len < 1e-9;
        static const int body[] = { RM_STUTTER, RM_REVERSE, RM_SHUFFLE, RM_GATE, RM_SCRATCH, RM_HALF, RM_DOUBLE, RM_FILTERDROP };
        static const int fills[] = { RM_BUILD, RM_SLOWDOWN, RM_ECHOOUT, RM_STUTTER };
        int m;
        int guard = 0;
        do {
            const uint32_t r = hash32(h, uint32_t(guard++));
            m = last && len >= 4 ? fills[r % 4] : body[r % 8];
        } while (m == lastAutoMode && guard < 8);
        lastAutoMode = m;
        ch.mode = m;
        ch.len16 = len;
        ch.curve16 = len;
    }
    ch.curve16 *= quick;
    ch.turn16 = beatFits(ch.curve16, 2 * (double(ring_->buf[0].size()) / s16 - 1)); // (it falls half of it behind)
    // the mode's own set-up
    const uint32_t seed = first == RM_AUTO || ch.sequence ? hash32(opts.seed, uint32_t(k)) : opts.seed;
    if (ch.mode == RM_SHUFFLE) {
        const int nS = opts.slice == 2 ? 8 : 16;
        for (int i = 0; i < nS; ++i) perm[i] = i;
        for (int i = nS - 1; i > 0; --i) { const int j = int(hash32(seed, uint32_t(i), 0x5Fu) % uint32_t(i + 1)); std::swap(perm[i], perm[j]); }
        if (nS > 1 && perm[0] == 0) std::swap(perm[0], perm[1]); // it should not open as the bar did
    }
    if (ch.mode == RM_GATE) {
        gateBits = (hash32(seed, 0x6A7Eu) & 0xFFFFu) | 0x1111u; // every beat's downbeat, and a seeded rest
        gateEnv = 1;
    }
    if (ch.mode == RM_SLOWDOWN || ch.mode == RM_SPEEDUP) ch.read = ch.anchor - 1;
    if (ch.mode == RM_BUILD || ch.mode == RM_FILTERDROP) { for (auto& c : svf) c[0] = c[1] = 0; coefN = 0; }
    if (ch.mode == RM_CHOPPER) chopG = -1;
    if (ch.mode == RM_SPLICER) splBar = -1;
    if (ch.mode == RM_PICKUP) { // the 1/16 before the last bar line at or before the start (at a bar line: the one just played)
        const double at = start16 * quick, bar = std::floor(at / 16 + 1e-9) * 16;
        ch.read = ch.anchor - (at - bar + 1) * s16;
        pickLp[0] = pickLp[1] = 0;
    }
    // the modes that go over the same bar for as long as they run: it stays in the ring
    switch (ch.mode) {
    case RM_STUTTER: case RM_BUILD: keep = ch.anchor - 4 * s16; break;
    case RM_REVERSE: case RM_SHUFFLE: keep = ch.anchor - 16 * s16; break;
    case RM_SCRATCH: keep = ch.anchor - 6 * s16; break;
    case RM_SLOWDOWN: case RM_SPEEDUP: case RM_PICKUP: keep = ch.read; break;
    default: keep = 1e300;
    }
    keep -= 4;
}

double Remix::where(double e16, double s16, float& seam) const {
    const double x = std::clamp(e16 / ch.curve16, 0.0, 1.0);
    auto seamOf = [&](double idx, double size) {
        const double F = std::min(sr * 0.0015, size / 4);
        seam = float(std::clamp(std::min(idx, size - idx) / F, 0.0, 1.0));
    };
    seam = 1;
    switch (ch.mode) {
    case RM_STUTTER: case RM_BUILD: {
        double size, local;
        if (ch.mode == RM_BUILD) {
            static const double S[4] = { 2, 1, 0.5, 0.25 }, AT[4] = { 0, 0.5, 0.75, 0.875 };
            const int sg = x < 0.5 ? 0 : x < 0.75 ? 1 : x < 0.875 ? 2 : 3;
            size = S[sg];
            local = e16 - AT[sg] * ch.curve16;
        } else if (opts.slice == 0) {
            static const double S[4] = { 4, 2, 1, 0.5 };
            const int sg = std::min(3, int(x * 4));
            size = S[sg];
            local = e16 - sg * ch.curve16 / 4;
        } else { size = SLICE16[opts.slice]; local = e16; }
        const double idx = std::fmod(std::max(0.0, local), size) * s16;
        seamOf(idx, size * s16);
        return ch.anchor - size * s16 + idx;
    }
    case RM_SLOWDOWN: case RM_SPEEDUP: return ch.read;
    case RM_HALF: {
        const double seg = std::min(16.0, ch.curve16), k = std::floor(e16 / seg), local = e16 - k * seg;
        seamOf(local * s16, seg * s16);
        return ch.anchor + k * seg * s16 + 0.5 * local * s16;
    }
    case RM_DOUBLE: {
        const double k = std::floor(e16 / 4), sp = std::fmod(2 * (e16 - 4 * k), 4.0);
        seamOf(sp * s16, 4 * s16);
        return ch.anchor + (4 * k - 4 + sp) * s16;
    }
    case RM_REVERSE: {
        const double W = ch.curve16 >= 16 ? 16 : 4, idx = std::fmod(e16, W) * s16;
        seamOf(idx, W * s16);
        return ch.anchor - 1 - idx;
    }
    case RM_SHUFFLE: {
        const double gs = opts.slice == 2 ? 2 : 1;
        const int nS = int(16 / gs), j = int(std::floor(e16 / gs)) % nS;
        const double local = std::fmod(e16, gs);
        seamOf(local * s16, gs * s16);
        return ch.anchor + (perm[j] * gs + local - 16) * s16;
    }
    case RM_SCRATCH: {
        const double ph = std::fmod(e16, 2.0) / 2, drift = std::fmod(e16, 8.0);
        seamOf(drift * s16, 8 * s16);
        return ch.anchor + (-4 + drift * 0.25 + 1.5 * (0.5 - 0.5 * s88m::cos(2 * PI * ph))) * s16;
    }
    case RM_PICKUP: { // the caught 1/16, from its start, again every 1/16
        const double idx = std::fmod(std::max(0.0, e16), 1.0) * s16;
        seamOf(idx, s16);
        return ch.read + idx;
    }
    default: return ch.anchor;
    }
}

// ---- CHOPPER: piece g (counted from the start) by seed: its kind and how much of it sounds
namespace { enum { CH_LIVE, CH_GAP, CH_REPEAT, CH_REVERSE, CH_UP, CH_DOWN }; }

Remix::Piece Remix::piece(int64_t gi, int perBar) const {
    Piece p;
    if (gi < 0) return p;
    const uint32_t h = hash32(opts.seed, uint32_t(gi), 0xC40Bu);
    const float a = clampf(opts.amount, 0, 1);
    const bool beat = perBar >= 4 && gi % (perBar / 4) == 0;
    const float chance = (0.06f + 0.84f * a) * (beat ? 0.5f : 1.f); // a few pieces a bar .. nearly all; the beats held longest
    if (hash01(h) < chance) {
        const float r = hash01(hash32(h, 1));
        p.kind = r < 0.34f ? CH_GAP : r < 0.58f ? CH_REPEAT : r < 0.78f ? CH_REVERSE : r < 0.89f ? CH_UP : CH_DOWN;
    }
    if (p.kind != CH_GAP && hash01(hash32(h, 2)) < a * a * 0.7f) p.duty = hash01(hash32(h, 3)) < 0.5f ? 0.5f : 0.25f; // shredded
    return p;
}

float Remix::chopper(int c, double e16, double s16, float dry) {
    static const double SIZE16[numRemixSlice] = { 1, 4, 2, 1, 0.5 }; // SHRINK: 1/16
    const double S = SIZE16[opts.slice];
    const int perBar = int(16 / S + 0.5);
    const auto gi = int64_t(std::floor(std::max(0.0, e16) / S + 1e-9));
    if (c == 0 && gi != chopG) { chopG = gi; chopPrev = piece(gi - 1, perBar); chopCur = piece(gi, perBar); chopNext = piece(gi + 1, perBar); }
    const double size = S * s16, t = std::max(0.0, e16 - double(gi) * S) * s16, now = double(wTotal - 1);
    const double F = std::min(sr * 0.0015, size / 4);
    const Piece& P = chopCur;
    if (P.kind == CH_GAP) return 0;
    // the seams: faded where the read jumps (into or out of a changed piece, or a piece cut short)
    float amp = 1;
    if (P.kind != CH_LIVE || chopPrev.kind != CH_LIVE || chopPrev.duty < 1) amp = float(std::min(1.0, t / F));
    if (P.kind != CH_LIVE || chopNext.kind != CH_LIVE || P.duty < 1) amp *= float(std::clamp((P.duty * size - t) / F, 0.0, 1.0));
    double p;
    switch (P.kind) {
    case CH_REPEAT: p = now - size; break;                                  // the piece before, again
    case CH_REVERSE: p = now - 2 * t - 1; break;                            // the piece before, backwards
    case CH_UP: p = now - t - size + std::fmod(2 * t, size); break;         // the piece before, twice as fast, twice
    case CH_DOWN: p = now - 0.5 * t; break;                                 // this piece at half speed
    default: return dry * amp;
    }
    return ring(c, p) * amp;
}

// ---- SPLICER: a new bar. Bar 0 is recorded (played as it is); bar k plays bar k - 1 spliced.
void Remix::spliceBar(int bar, double barStart, double s16) {
    splBar = bar;
    const double prev = splStart;
    splStart = barStart;
    if (bar < 1) return;
    splSrc = prev;
    splN = opts.slice == 2 ? 8 : 16;
    const double W = 16.0 / splN * s16;
    // the cuts: on the grid, each moved onto a transient within 3 ms (the sharpest rise of 16-sample blocks)
    const auto& buf = ring_->buf;
    const auto N = int64_t(buf[0].size());
    auto mag = [&](int64_t k) { const auto w = ((k % N) + N) % N; return std::fabs(buf[0][size_t(w)]) + std::fabs(buf[1][size_t(w)]); };
    const int B = 16, nb = std::max(1, int(std::min(sr * 0.003, W / 4) / B));
    splCut[0] = 0;
    splCut[splN] = splN * W;
    for (int i = 1; i < splN; ++i) {
        const double grid = splSrc + i * W;
        double best = 0, at = grid;
        float prevE = -1;
        for (int b = -nb - 1; b < nb; ++b) {
            const auto k0 = int64_t(std::floor(grid)) + int64_t(b) * B;
            float e = 0;
            for (int q = 0; q < B; ++q) e += mag(k0 + q);
            if (prevE >= 0 && e > 3 * prevE + 1e-3f * B && e - prevE > best) { best = e - prevE; at = double(k0) + (grid - std::floor(grid)); }
            prevE = e;
        }
        splCut[i] = at - splSrc;
    }
    // the arrangement
    if (opts.edit > 0 && opts.edit < numRemixEdit) {
        const SpliceEdit& E = SPLICE_EDITS[opts.edit];
        splRev = 0;
        for (int j = 0; j < splN; ++j) {
            const int k = splN == 16 ? j : 2 * j;
            splSlot[j] = int8_t(splN == 16 ? E.src[k] : E.src[k] / 2);
            if ((E.rev >> k) & 1) splRev |= uint16_t(1u << j);
        }
    } else { // RANDOM: a new edit each bar, by seed; the beats from the beats, the rest from anywhere, a few backwards
        splRev = 0;
        const int beat = splN / 4;
        bool same = true;
        for (int j = 0; j < splN; ++j) {
            const uint32_t h = hash32(opts.seed, uint32_t(bar), uint32_t(j), 0x5911u);
            int src;
            if (j % beat == 0) src = int(hash32(h, 1) % 4u) * beat;
            else src = hash01(h) < 0.35f ? j : int(hash32(h, 2) % uint32_t(splN));
            if (j % beat != 0 && hash01(hash32(h, 3)) < 0.12f) splRev |= uint16_t(1u << j);
            splSlot[j] = int8_t(src);
            same = same && src == j && !((splRev >> j) & 1);
        }
        if (same) for (int j = 0; j < splN; ++j) splSlot[j] = int8_t(SPLICE_EDITS[1].src[splN == 16 ? j : 2 * j] / (splN == 16 ? 1 : 2));
    }
}

float Remix::splicer(int c, double e16, double s16, float dry) const {
    if (splBar < 1) return dry; // the bar it records
    const double local16 = std::max(0.0, e16 - splBar * 16.0), W16 = 16.0 / splN;
    const int j = std::min(splN - 1, int(std::floor(local16 / W16 + 1e-9)));
    const double t = std::max(0.0, local16 - j * W16) * s16, size = W16 * s16;
    const int i = splSlot[j];
    const bool rev = (splRev >> j) & 1;
    const double p = rev ? splSrc + splCut[i + 1] - 1 - t : splSrc + splCut[i] + t;
    // the seams: faded where the read jumps (not between slices that follow on)
    auto flows = [&](int a, int b) { return a >= 0 && b < splN && splSlot[b] == splSlot[a] + 1 && !((splRev >> a) & 1) && !((splRev >> b) & 1); };
    const double F = std::min(sr * 0.0015, size / 4);
    float amp = 1;
    if (!(j > 0 && flows(j - 1, j))) amp = float(std::min(1.0, t / F));
    if (!(j < splN - 1 && flows(j, j + 1))) amp *= float(std::clamp((size - t) / F, 0.0, 1.0));
    return ring(c, p) * amp;
}

void Remix::process(float* L, float* R, int n, const Clock& clk) {
    if (ring_ == nullptr || ring_->buf[0].empty()) return;
    auto &buf = ring_->buf, &echo = ring_->echo;
    const auto N = int64_t(buf[0].size());
    const double inc = std::max(1e-9, clk.inc16), sixteenth = 1 / inc;
    const auto EN = echo[0].size();
    const double echoD = beatFits(45 / std::max(BPM_MIN, clk.bpm) * clk.sr, double(EN) - 4), wantQuick = 34 * sixteenth / beatFits(34 * sixteenth, double(N)); // (two bars and a little: the furthest a mode looks back)
    for (int i = 0; i < n; ++i) {
        const double pos = clk.pos16 + i * inc;
        // commands, resolved on the grid
        if (pendingStart) {
            pendingStart = false;
            const double lead = pendingOpts.score().steps[0].op == RM_SPLICER ? 16 / wantQuick : 0; // SPLICER: the bar it records, then the length
            if (pendingOpts.quant == RQ_END) {
                // a transition: the length before the scene's end, up to it (less left: from now). Pressed while one
                // runs, nothing (it is already the way into the next scene); while one is armed, armed afresh.
                const double end = pendingOpts.endAt16;
                if (state != 2 && state != 3 && end - pos > 1e-9) {
                    opts = pendingOpts;
                    trans = true;
                    restart = false;
                    startAt = std::max(pos, end - (opts.duration16 > 0 ? opts.duration16 : REMIX_LEN16[opts.length]) - lead);
                    endAt = end;
                    runLen16 = endAt - startAt;
                    state = 1;
                    lastAutoMode = -1;
                }
            } else {
                opts = pendingOpts;
                trans = false;
                const double q = QUANT16[opts.quant];
                startAt = q > 0 ? std::ceil(pos / q - 1e-9) * q : pos;
                runLen16 = REMIX_LEN16[opts.length] + lead;
                endAt = opts.hold ? 1e300 : startAt + runLen16;
                if (state == 0) state = 1;
                else restart = true; // a new remix over a running one: the old one plays on until the new one starts
                lastAutoMode = -1;
            }
        }
        if (pendingRelease) {
            pendingRelease = false;
            const double q = std::max(1.0, QUANT16[opts.quant]);
            endAt = std::max(startAt + q, std::ceil(pos / q - 1e-9) * q);
        }
        if (pendingStop) { pendingStop = false; endAt = pos; restart = false; if (state == 1) state = 0; }
        // the source into the ring
        const int64_t wi = wTotal % N;
        if (state < 2) keep = 1e300;
        if (double(wTotal) - keep < double(N - 8)) { // (else what is being repeated would be written over)
            buf[0][size_t(wi)] = L[i];
            buf[1][size_t(wi)] = R[i];
            wEnd = wTotal + 1;
        }
        ++wTotal;
        if ((state == 1 || restart) && pos >= startAt - 1e-9) { state = 2; restart = false; chunkIdx = 0; quick = wantQuick; startChunk(startAt, 0, sixteenth / quick); }
        // (a transition fades out over the 3 ms before the scene's end, so the next scene's first sample is its own)
        if (state == 2 && pos >= endAt - (trans ? inc / fadeStep : 0) - 1e-9) state = 3;
        if (state == 2 && pos - ch.start16 >= ch.len16 - 1e-9) startChunk(ch.start16 + ch.len16, ++chunkIdx, sixteenth / quick);
        const bool on = state == 2 || state == 3;
        const double r16 = on ? pos - ch.start16 : 0, e16 = r16 * quick, s16 = sixteenth / quick; // (r16: the song's own sixteenths)
        // the echo line is always fed, so a throw has the bars before it in flight
        float ey[2];
        const bool throwing = on && ch.mode == RM_ECHOOUT;
        for (int c = 0; c < 2; ++c) {
            const float* in = c ? R : L;
            const double rp = double(ew) - echoD;
            const double fl = std::floor(rp);
            const float fr = float(rp - fl);
            const auto a = size_t((int64_t(fl) % int64_t(EN) + int64_t(EN)) % int64_t(EN)), b = (a + 1) % EN;
            const float y = echo[c][a] + (echo[c][b] - echo[c][a]) * fr;
            echoLp[c] += (y - echoLp[c]) * 0.35f;
            ey[c] = echoLp[c];
            echo[c][ew] = (!throwing || r16 < 1 ? in[i] : 0.f) + (throwing ? ey[c] * 0.62f : 0.f);
        }
        if (++ew >= EN) ew = 0;
        if (!on) { st.state = state; continue; }
        // the remix's signal
        float wet[2] = { L[i], R[i] };
        const double x = std::clamp(e16 / ch.curve16, 0.0, 1.0);
        switch (ch.mode) {
        case RM_DRY: break;
        case RM_REST: wet[0] = wet[1] = 0; break;
        case RM_GATE: {
            const int step = int(std::floor(r16)) & 15;
            const float tg = (gateBits >> step) & 1 ? 1.f : 0.f;
            gateEnv += (tg - gateEnv) * 0.03f;
            wet[0] *= gateEnv; wet[1] *= gateEnv;
            break;
        }
        case RM_ECHOOUT: wet[0] = ey[0]; wet[1] = ey[1]; break;
        case RM_CHOPPER: wet[0] = chopper(0, e16, s16, L[i]); wet[1] = chopper(1, e16, s16, R[i]); break;
        case RM_SPLICER: {
            const double bar = std::floor(e16 / 16 + 1e-9);
            if (int(bar) != splBar) spliceBar(int(bar), double(wTotal - 1) - (e16 - bar * 16) * s16, s16);
            wet[0] = splicer(0, e16, s16, L[i]);
            wet[1] = splicer(1, e16, s16, R[i]);
            break;
        }
        case RM_PICKUP: { // each echo 18 dB down by the end of the length, and darker, as a tape echo's feedback is
            float seam;
            const double p = where(e16, s16, seam), k = std::floor(std::max(0.0, e16));
            const float gk = s88m::pow(10.f, float(-18 * k / std::max(1.0, ch.curve16)) / 20);
            const float a = std::max(0.06f, float(s88m::pow(0.88, k)));
            for (int c = 0; c < 2; ++c) { pickLp[c] += (ring(c, p) - pickLp[c]) * a; wet[c] = pickLp[c] * gk * seam; }
            break;
        }
        case RM_FILTERDROP: case RM_BUILD: {
            if (ch.mode == RM_BUILD) {
                float seam;
                const double p = where(e16, s16, seam);
                wet[0] = ring(0, p) * seam;
                wet[1] = ring(1, p) * seam;
            }
            if (coefN-- <= 0) {
                coefN = 16;
                const double tri = x < 0.5 ? 2 * x : 2 - 2 * x;
                const double hz = ch.mode == RM_BUILD ? 40 * s88m::pow(80.0, x) : 18000 * s88m::pow(220.0 / 18000, tri);
                const double gg = s88m::tan(PI * std::min(hz, sr * 0.45) / sr), q = ch.mode == RM_BUILD ? 0.8 : 1.1;
                fk = float(1 / q);
                fa1 = float(1 / (1 + gg * (gg + 1 / q)));
                fa2 = float(gg) * fa1;
                fa3 = float(gg) * fa2;
            }
            const float lev = ch.mode == RM_BUILD ? s88m::pow(10.f, float(-9 + 9 * x) / 20) : 1.f;
            for (int c = 0; c < 2; ++c) {
                float* z = svf[c];
                const float v3 = wet[c] - z[1], v1 = fa1 * z[0] + fa2 * v3, v2 = z[1] + fa2 * z[0] + fa3 * v3;
                z[0] = 2 * v1 - z[0];
                z[1] = 2 * v2 - z[1];
                wet[c] = (ch.mode == RM_BUILD ? wet[c] - fk * v1 - v2 : v2) * lev;
            }
            break;
        }
        default: {
            float seam;
            const bool turns = ch.mode == RM_SLOWDOWN || ch.mode == RM_SPEEDUP;
            const double before = turns && !opts.hold ? ch.curve16 - ch.turn16 : 0;
            if (e16 < before) { ch.read = double(wTotal - 1); break; } // (longer than the ring: only the last of it turns)
            const double xt = turns ? std::clamp((e16 - before) / ch.turn16, 0.0, 1.0) : x;
            const double p = where(e16, s16, seam);
            wet[0] = ring(0, p) * seam;
            wet[1] = ring(1, p) * seam;
            if (ch.mode == RM_SLOWDOWN) ch.read += slowCurve(xt, opts.curve);
            if (ch.mode == RM_SPEEDUP) ch.read += fastCurve(xt, opts.curve);
            break;
        }
        }
        // Fade wet read heads at internal cuts. Going through the dry signal
        // here would leak the original beat between two successive rests.
        if (ch.sequence) {
            const double edge = std::min(ch.len16 * 0.25, sr * inc * 0.0015);
            double distance = chunkIdx ? r16 : edge;
            if (opts.hold || ch.start16 + ch.len16 < endAt - 1e-9)
                distance = std::min(distance, ch.len16 - r16);
            const float gain = float(std::clamp(distance / edge, 0.0, 1.0));
            wet[0] *= gain;
            wet[1] *= gain;
        }
        // the crossfade: in over 3 ms from the grid, out over 3 ms from the grid
        g = state == 2 ? std::min(1.0, g + fadeStep) : std::max(0.0, g - fadeStep);
        const float k = float(g) * opts.mix;
        L[i] += (wet[0] - L[i]) * k;
        R[i] += (wet[1] - R[i]) * k;
        if (state == 3 && g <= 0) state = restart ? 1 : 0;
        st.state = state;
        st.mode = opts.program.count ? -1 : (ch.sequence || ch.mode < 0 ? ch.pad : ch.mode);
        st.progress = float(opts.hold ? std::fmod(pos - startAt, 16.0) / 16 : std::clamp((pos - startAt) / runLen16, 0.0, 1.0));
    }
    for (auto& c : svf) for (auto& z : c) if (std::fabs(z) < 1e-20f) z = 0;
    if (std::fabs(echoLp[0]) < 1e-20f) echoLp[0] = 0;
    if (std::fabs(echoLp[1]) < 1e-20f) echoLp[1] = 0;
    for (float& z : pickLp) if (std::fabs(z) < 1e-20f) z = 0;
    st.state = pendingStart ? std::max(st.state, 1) : state;
    st.target = opts.target;
    if (state == 0) st.mode = -1;
    const double now = clk.pos16 + n * std::max(1e-9, clk.inc16);
    st.transition = trans && state != 0;
    st.preview = st.transition && opts.preview;
    st.startIn = state == 1 ? std::max(0.0, startAt - now) : 0;
    st.left = state != 0 && !opts.hold ? std::max(0.0, endAt - now) : 0;
}

} // namespace s88

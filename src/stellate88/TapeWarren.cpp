// The Tape Warren's engine: TapeWarren.h says what it is.
#include "TapeWarren.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <new>

namespace s88 {

namespace {
constexpr double PI2 = 6.283185307179586;
constexpr float OXIDE = 10; // the coating, in microns
uint32_t mix32(uint32_t x) {
    x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu;
    return x ^ (x >> 16);
}
uint32_t hash2(uint32_t a, uint32_t b) { return mix32(a ^ mix32(b + 0x9E3779B9u)); }
float unit(uint32_t x) { return float(x >> 8) * (1.f / 16777216.f); }
float clamp01(float v) { return v < 0 ? 0.f : v > 1 ? 1.f : v; }
// smooth noise round a circle of `knots`, -1..1
float roundNoise(uint32_t seed, double x, int knots) {
    x = (x - std::floor(x)) * knots;
    const int i = std::min(int(x), knots - 1);
    const float f = float(x - i), a = unit(hash2(seed, uint32_t(i))) * 2 - 1, b = unit(hash2(seed, uint32_t(i + 1 >= knots ? 0 : i + 1))) * 2 - 1;
    return a + (b - a) * f * f * (3 - 2 * f);
}
float ease(float x) { return x * x * (3 - 2 * x); }
double wrapped(double x, double n) { x = std::fmod(x, n); return x < 0 ? x + n : x; }
long wrappedI(long x, long n) { return x < 0 ? x + n : x >= n ? x - n : x; }
double nearer(double d, double n) { d = std::fmod(d, n); return d > n / 2 ? d - n : d < -n / 2 ? d + n : d; }
// to 16 bits, rounded by chance: a place faded again and again goes on fading, and does not stick at a small step
int16_t q16(float v, uint32_t h) {
    const float x = std::floor(v * 32767.f + unit(h));
    return int16_t(x < -32767 ? -32767 : x > 32767 ? 32767 : x);
}
// the tape's own ceiling: straight to 0.7, then bending over to 1, so a loop fed back into itself stays on the tape
float ceiling(float v) {
    const float a = std::fabs(v);
    if (a <= 0.7f) return v;
    const float x = (a - 0.7f) / 0.3f, y = 0.7f + 0.3f * x / (1 + x);
    return v < 0 ? -y : y;
}
struct Barks {
    static constexpr int N = 1024;
    float h[3][2][N];
    Barks() {
        for (int side = 0; side < 2; ++side)
            for (int i = 0; i < N; ++i) {
                const double t = double(i) / N;
                const uint32_t s = uint32_t(side); // (two tracks of one tape, 3 mm apart: the same ridge, and not quite)
                auto both = [&](uint32_t seed, int knots, float own) { return roundNoise(seed, t, knots) * (1 - own) + roundNoise(seed + 77 + s, t, knots) * own; };
                // pine: broad plates with deep furrows between, each plate a little rough
                float p = clamp01(both(101, 13, 0.3f) * 2.2f + 0.45f);
                h[0][side][i] = clamp01(p * p * (3 - 2 * p) * (0.82f + 0.18f * both(131, 90, 0.7f)));
                // birch: smooth, with a few thin raised lines
                float line = 0;
                for (int k = 0; k < 7; ++k) {
                    const double at = (k + 0.7 * unit(hash2(211, uint32_t(k)))) / 7;
                    double d = std::fabs(t - at); d = std::min(d, 1 - d);
                    const float tall = 0.45f + 0.55f * unit(hash2(241 + s, uint32_t(k)));
                    line = std::max(line, tall * float(std::exp(-(d / 0.009) * (d / 0.009))));
                }
                h[1][side][i] = clamp01(0.07f + 0.05f * both(251, 40, 0.5f) + line);
                // oak: long ridges close together, no two of a height
                const float ridge = 0.5f + 0.5f * float(std::cos(PI2 * (t * 23 + 0.35 * roundNoise(307, t, 9))));
                h[2][side][i] = clamp01(ridge * (0.62f + 0.38f * both(331, 23, 0.4f)));
            }
    }
};
const Barks& barks() { static const Barks b; return b; }
} // namespace

// ---------------------------------------------------------------- the reel
TapeReel* TapeReel::make(long frames) {
    if (frames < 4 * tapeCell) return nullptr;
    auto* r = new (std::nothrow) TapeReel();
    if (!r) return nullptr;
    r->n = frames;
    r->cells = int(frames / tapeCell);
    r->take = static_cast<int16_t*>(std::calloc(size_t(frames) * 2, sizeof(int16_t)));
    r->mag = static_cast<int16_t*>(std::calloc(size_t(frames) * 2, sizeof(int16_t)));
    r->heard = static_cast<int16_t*>(std::calloc(size_t(frames) * 2, sizeof(int16_t)));
    r->cell = static_cast<TapeCell*>(std::calloc(size_t(r->cells), sizeof(TapeCell)));
    if (!r->take || !r->mag || !r->heard || !r->cell) { delete r; return nullptr; }
    for (int c = 0; c < r->cells; ++c) { r->cell[c] = TapeCell {}; r->cell[c].epoch = 1; }
    return r;
}
TapeReel::~TapeReel() { std::free(take); std::free(mag); std::free(heard); std::free(cell); }

// how readily a patch lets go: soft places of a second or two, with finer ones in them; the two sides mostly together
float TapeReel::weakness(uint32_t seed, int c, int cells, int ch) {
    const double t = (c + 0.5) / cells, secs = cells * tapeCell / 48000.;
    float v = 0;
    const double len[4] = { 1.7, 0.42, 0.11, 0.03 };
    const float amt[4] = { 0.75f, 0.7f, 0.5f, 0.35f };
    for (int k = 0; k < 4; ++k) {
        const int knots = std::max(3, int(std::lround(secs / len[k])));
        v += amt[k] * (0.65f * roundNoise(seed * 31 + uint32_t(k), t, knots) + 0.35f * roundNoise(seed * 31 + 100 + uint32_t(k + 10 * ch), t, knots));
    }
    return s88m::exp(1.35f * v);
}

void TapeReel::fresh() {
    std::memcpy(mag, take, size_t(n) * 4);
    for (int c = 0; c < cells; ++c) { cell[c] = TapeCell {}; cell[c].epoch = epoch; for (int ch = 0; ch < 2; ++ch) cell[c].weak[ch] = weakness(seed, c, cells, ch); }
}

TapeCell TapeReel::cellNow(int c) const {
    TapeCell q = cell[c];
    if (q.epoch == epoch || lazy == 1) return q;
    q = TapeCell {};
    for (int ch = 0; ch < 2; ++ch) q.weak[ch] = weakness(seed, c, cells, ch);
    return q;
}
float TapeReel::now(long f, int ch) const {
    const int c = std::min(int(f / tapeCell), cells - 1);
    return cell[c].epoch == epoch ? mag[2 * f + ch] / 32767.f : lazy == 2 ? take[2 * f + ch] / 32767.f : 0.f;
}

// weights that keep the level whether the two sounds agree (a held note) or not
static void joinWeights(double ab, double aa, double bb, double t, double& wa, double& wb) {
    const double rho = std::clamp(ab / std::sqrt(aa * bb + 1e-9), 0.0, 1.0);
    wa = std::cos(t * PI2 / 4); wb = std::sin(t * PI2 / 4);
    const double g = 1 / std::sqrt(wa * wa + wb * wb + 2 * rho * wa * wb);
    wa *= g; wb *= g;
}
void TapeReel::join(const float* before, long frames) {
    const long x = std::min(frames, n / 4);
    if (x < 2) return;
    const float* b = before + 2 * (frames - x);
    double ab = 0, aa = 0, bb = 0;
    for (long i = 0; i < x; ++i)
        for (int ch = 0; ch < 2; ++ch) {
            const double p = take[2 * ((splice + n - x + i) % n) + ch] / 32767., q = b[2 * i + ch];
            ab += p * q; aa += p * p; bb += q * q;
        }
    for (long i = 0; i < x; ++i) {
        double wa = 0, wb = 0;
        joinWeights(ab, aa, bb, double(i + 1) / double(x), wa, wb);
        const long f = (splice + n - x + i) % n;
        for (int ch = 0; ch < 2; ++ch) take[2 * f + ch] = mag[2 * f + ch] = q16(float(take[2 * f + ch] / 32767. * wa + b[2 * i + ch] * wb), 0x80000000u);
    }
}

// ---------------------------------------------------------------- the table
float TapeWarren::bark(int kind, double turn, int side) {
    if (kind < TT_PINE || kind > TT_OAK) return 0;
    const double x = (turn - std::floor(turn)) * Barks::N;
    const int i = int(x) % Barks::N;
    const float* h = barks().h[kind - TT_PINE][side & 1];
    return h[i] + (h[(i + 1) % Barks::N] - h[i]) * float(x - std::floor(x));
}

void TapeWarren::prepare(double rate_, int block) {
    sr = rate_; maxBlock = std::max(1, block);
    barks();
    // the gap loss exp(-w t) as an even filter: its transform over the band, cut off at R and brought back to one at the bottom
    for (int k = 0; k < tauSteps; ++k) {
        const double t = tauMost * double(k) / (tauSteps - 1) * double(k) / (tauSteps - 1);
        double sum = 0;
        for (int n = 0; n <= R; ++n) {
            double v;
            if (t < 1e-6) v = n == 0 ? 1 : 0;
            else v = t * (1 - std::exp(-PI2 / 2 * t) * ((n & 1) ? -1 : 1)) / (PI2 / 2 * (t * t + double(n) * n));
            kern[k][n] = float(v);
            sum += n ? 2 * v : v;
        }
        for (int n = 0; n <= R; ++n) kern[k][n] = float(kern[k][n] / sum);
    }
    ring.assign(size_t(pre) * 2, 0.f);
    lap.assign(size_t(TapeReel::spliceMost) * 2, 0.f);
    fbL.assign(size_t(maxBlock), 0.f);
    fbR.assign(size_t(maxBlock), 0.f);
    for (auto& v : stood) v.assign(size_t(maxBlock), 0.);
    reel = next = nullptr;
    holds = nullptr; waits = nullptr;
    state = TS_EMPTY;
    dub = false; dubGain = 0; dip = 0; after = -1; motor = 0; aligned = false; recLeft = 0; recFrom = -1; edgeLeft = 0;
    for (auto& h : H) h = HeadRt {};
    for (auto& t : Th) t = ThingRt {};
}

void TapeWarren::act(int a, TapeReel* r) {
    switch (a) {
    case TA_RECORD:
        if (!r) return;
        next = r; waits.store(r); state = TS_ARMED; dub = false; after = -1; dip = 0;
        break;
    case TA_ARM: // a blank reel for a take the song makes by itself: on the table at once
        if (!r) return;
        take(r);
        state = TS_EMPTY;
        break;
    case TA_LOAD:
        if (!r) return;
        if (reel && state == TS_PLAY) { next = r; waits.store(r); after = TA_LOAD; dip = fadeN; }
        else { take(r); state = TS_PLAY; }
        break;
    case TA_CLEAR:
        if (state == TS_ARMED || state == TS_REC || !reel) { take(nullptr); state = TS_EMPTY; }
        else { after = TA_CLEAR; dip = fadeN; }
        break;
    case TA_ERASE: case TA_RESTART:
        if (reel && state == TS_PLAY) { after = a; dip = fadeN; }
        break;
    case TA_DUB:
        if (state == TS_PLAY) { dub = !dub; if (!dub) reel->made.fetch_add(1); }
        break;
    default: break;
    }
}

void TapeWarren::take(TapeReel* r) {
    reel = r; next = nullptr;
    holds.store(r); waits.store(nullptr);
    dub = false; dubGain = 0; aligned = false; recLeft = 0; recFrom = -1; edgeLeft = 0; dip = 0; after = -1;
    for (auto& h : H) { h.now = Reader {}; h.old = Reader {}; h.fade = 0; h.run = 0; h.up = 0; h.placed = false; }
    for (auto& t : Th) { t.cell = -1; t.placed = false; }
    for (bool& k : stoodOk) k = false;
}

// a place of an earlier epoch is made what it should be the first time anything comes to it
void TapeWarren::touch(int c) {
    TapeCell& q = reel->cell[c];
    if (q.epoch == reel->epoch) return;
    const long a = long(c) * tapeCell, b = c + 1 == reel->cells ? reel->n : a + tapeCell;
    if (reel->lazy == 2) std::memcpy(reel->mag + 2 * a, reel->take + 2 * a, size_t(b - a) * 4);
    else std::memset(reel->mag + 2 * a, 0, size_t(b - a) * 4);
    if (reel->lazy != 1) { q = TapeCell {}; for (int ch = 0; ch < 2; ++ch) q.weak[ch] = TapeReel::weakness(reel->seed, c, reel->cells, ch); }
    q.epoch = reel->epoch;
}

float TapeWarren::slipAt(double u) const {
    const double x = u / tapeCell - 0.5;
    const int nc = reel->cells;
    int c = int(std::floor(x));
    const float f = float(x - c);
    c = c < 0 ? c + nc : c >= nc ? c - nc : c;
    const TapeCell &a = reel->cell[c], &b = reel->cell[c + 1 >= nc ? 0 : c + 1];
    return a.slip + (b.slip - a.slip) * f;
}

// what head h hears at one place: the magnetism there and round it, through the gap and by the oxide left
void TapeWarren::fill(int h, Reader& r, int slot, long i, const WarrenSettings& s, int before, bool ghost) {
    const TapeReel& T = *reel;
    const int nc = T.cells;
    const double x = double(i) / tapeCell - 0.5;
    int c0 = int(std::floor(x));
    const float f = float(x - c0);
    c0 = c0 < 0 ? c0 + nc : c0 >= nc ? c0 - nc : c0;
    const int c1 = c0 + 1 >= nc ? 0 : c0 + 1;
    touch(c0); touch(c1);
    const long lo = i - R, hi = i + R;
    touch(cellOf(wrappedI(lo, T.n))); touch(cellOf(wrappedI(hi, T.n)));
    const TapeCell &A = T.cell[c0], &B = T.cell[c1];
    const double perUm = lossFrames(1, T.speed, sr);
    alignas(16) float in[2][2 * R + 1];
    bool have = false;
    const bool loss = s.heads[h].kind == TH_LOSS;
    float y[2];
    for (int ch = 0; ch < 2; ++ch) {
        const float ox = A.ox[ch] + (B.ox[ch] - A.ox[ch]) * f, rough = A.rough[ch] + (B.rough[ch] - A.rough[ch]) * f;
        const double t1 = std::min(tauMost, (rough + H[h].lift) * perUm);
        if (t1 < 0.02 && ox > 0.9995f) { y[ch] = T.mag[2 * i + ch] * (1.f / 32767); continue; }
        if (ox <= 0) { y[ch] = 0; continue; }
        if (!have) {
            have = true;
            if (lo >= 0 && hi < T.n) for (int k = 0; k <= 2 * R; ++k) { in[0][k] = T.mag[2 * (lo + k)]; in[1][k] = T.mag[2 * (lo + k) + 1]; }
            else for (int k = 0; k <= 2 * R; ++k) { const long j = wrappedI(lo + k, T.n); in[0][k] = T.mag[2 * j]; in[1][k] = T.mag[2 * j + 1]; }
        }
        // Thinner oxide gives (1 - exp(-k t)) / (1 - exp(-k t0)) of what it gave: the bottom goes with the oxide, the top
        // stays till the last of it. That is near 1 - (1 - ox) exp(-0.55 k t); and gaps in a row add, so one filter does both
        const double t2 = std::min(tauMost, t1 + 0.55 * OXIDE * ox * perUm);
        const float q1 = float(std::sqrt(t1 / tauMost) * (tauSteps - 1)), q2 = float(std::sqrt(t2 / tauMost) * (tauSteps - 1));
        const int k1 = std::min(int(q1), tauSteps - 2), k2 = std::min(int(q2), tauSteps - 2);
        const float f1 = q1 - k1, f2 = q2 - k2, thin = 1 - ox;
        const float *a = kern[k1], *b = kern[k1 + 1], *c = kern[k2], *d = kern[k2 + 1], *z = in[ch] + R;
        const float ga = 1 - f1, gb = f1, gc = -thin * (1 - f2), gd = -thin * f2;
        float sum = z[0] * (ga * a[0] + gb * b[0] + gc * c[0] + gd * d[0]);
        for (int k = 1; k <= R; ++k) sum += (z[k] + z[-k]) * (ga * a[k] + gb * b[k] + gc * c[k] + gd * d[k]);
        y[ch] = sum * (1.f / 32767);
    }
    float* v = r.v[slot];
    float* air = r.air[slot];
    if (!ghost) for (int o = 0; o < tapeHeads; ++o) if (s.heads[o].kind == TH_LOSS && before == h) { // (a loss head listens back to this one)
        T.heard[2 * i] = q16(y[0], 0x80000000u); T.heard[2 * i + 1] = q16(y[1], 0x80000000u);
        break;
    }
    if (loss) {
        air[0] = air[1] = v[0] = v[1] = 0;
        if (before < 0) return;
        const HeadRt& P = H[before];
        const long newest = P.now.base < 0 ? -1 : wrappedI(P.now.base + 2, T.n);
        if (newest < 0 || wrappedI(newest - i, T.n) >= P.run) return; // (it has not been by here yet)
        for (int ch = 0; ch < 2; ++ch) v[ch] = float(T.heard[2 * i + ch] - q16(y[ch], 0x80000000u)) * (1.f / 32767);
        return;
    }
    v[0] = y[0]; v[1] = y[1];
    // beside the sound: the tape's hiss, new each time round, and its dirt, ticking at the same places
    const uint32_t lap = uint32_t(T.travel / double(T.n)), n1 = hash2(uint32_t(i), lap * 131 + uint32_t(h) + 7), n2 = mix32(n1 ^ 0x5bd1e995u);
    const float hiss = s.hiss * 0.004f;
    air[0] = (unit(n1) - unit(n1 * 0x9E3779B1u)) * hiss * (0.35f + 0.65f * A.ox[0]);
    air[1] = (unit(n2) - unit(n2 * 0x9E3779B1u)) * hiss * (0.35f + 0.65f * A.ox[1]);
    if (A.dirt > 0.02f) {
        const uint32_t g = hash2(uint32_t(i), T.seed + 911);
        if (unit(g) < A.dirt * 1.1e-4f) {
            const float t = (unit(mix32(g)) * 2 - 1) * 0.16f * A.dirt, p = unit(mix32(g ^ 55));
            air[0] += t * p; air[1] += t * (1 - p);
        }
    }
}

void TapeWarren::readAt(int h, Reader& r, double w, const WarrenSettings& s, int before, bool ghost, float& l, float& rr) {
    const long n = reel->n;
    w = wrapped(w, double(n));
    long i = long(w);
    if (i >= n) i = 0;
    const float t = float(w - double(i));
    if (r.base != i) {
        long d = r.base < 0 ? n : i - r.base;
        if (r.base >= 0) { if (d > n / 2) d -= n; else if (d < -n / 2) d += n; }
        if (d > 0 && d <= 8) {
            for (; d > 0; --d) {
                for (int k = 0; k < 3; ++k) for (int ch = 0; ch < 2; ++ch) { r.v[k][ch] = r.v[k + 1][ch]; r.air[k][ch] = r.air[k + 1][ch]; }
                r.base = wrappedI(r.base + 1, n);
                fill(h, r, 3, wrappedI(r.base + 2, n), s, before, ghost);
                if (state != TS_PLAY) H[h].run = 0; // (what it hears of a tape being recorded is no measure of what is lost)
                else if (!ghost && H[h].run < n - margin) ++H[h].run;
            }
        } else if (d < 0 && d >= -8) {
            for (; d < 0; ++d) {
                for (int k = 3; k > 0; --k) for (int ch = 0; ch < 2; ++ch) { r.v[k][ch] = r.v[k - 1][ch]; r.air[k][ch] = r.air[k - 1][ch]; }
                r.base = wrappedI(r.base - 1, n);
                fill(h, r, 0, wrappedI(r.base - 1, n), s, before, ghost);
                if (!ghost && H[h].run > 0) --H[h].run;
            }
        } else {
            r.base = i;
            for (int k = 0; k < 4; ++k) fill(h, r, k, wrappedI(i + k - 1, n), s, before, ghost);
            if (!ghost) H[h].run = 4;
        }
    }
    float out[2];
    for (int ch = 0; ch < 2; ++ch) {
        float p[4];
        for (int k = 0; k < 4; ++k) p[k] = r.v[k][ch] + r.air[k][ch];
        out[ch] = p[1] + 0.5f * t * (p[2] - p[0] + t * (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3] + t * (3 * (p[1] - p[2]) + p[3] - p[0])));
    }
    l = out[0]; rr = out[1];
}

// thing k has patch c of the tape against it
void TapeWarren::wear(const WarrenSettings& s, int k, long c) {
    TapeReel& T = *reel;
    const TapeThing& g = s.things[k];
    ThingRt& q = Th[k];
    TapeCell& p = T.cell[c];
    touch(int(c));
    q.took = 0;
    if (g.kind == TT_MAGNET) {
        const double x = g.swing * std::sin(PI2 * T.swung[k]);
        const float slow = float(19.05 / std::max(1.0, T.speed));
        const long a = c * tapeCell, b = c + 1 == T.cells ? T.n : a + tapeCell;
        for (int ch = 0; ch < 2; ++ch) {
            const double y = x + (ch ? -0.3 : 0.3), r2 = std::max(0.04, double(g.dist) * g.dist + y * y); // (the two tracks, 6 mm apart)
            const float field = g.strength / float(r2 * std::sqrt(r2)), e = 1 - s88m::exp(-0.9f * field * field * slow);
            q.took = std::max(q.took, e);
            if (e < 1e-5f) continue;
            const uint32_t lap = uint32_t(T.travel / double(T.n)) * 7919u + uint32_t(k);
            for (long i = a; i < b; ++i) T.mag[2 * i + ch] = q16(T.mag[2 * i + ch] * (1.f / 32767) * (1 - e), hash2(uint32_t(2 * i + ch), lap));
        }
        return;
    }
    if (g.kind < TT_PINE || g.kind > TT_OAK) return;
    const double turn = g.turn + T.spun[k];
    const float edge = g.kind == TT_PINE ? 1.f : g.kind == TT_BIRCH ? 0.8f : 0.9f;
    float all = 0;
    for (int ch = 0; ch < 2; ++ch) {
        const float h = bark(g.kind, turn, ch), ox = p.ox[ch];
        const float d = std::min(ox, 0.2f * q.press * (0.15f + 0.85f * g.rough) * edge * h * p.weak[ch] * (0.3f + 2.6f * (1 - ox)));
        p.ox[ch] = ox - d < 0.004f ? 0.f : ox - d;
        T.gone += ox - p.ox[ch];
        // what is left is scuffed as well: the top goes a little every lap, before anything has come off
        p.rough[ch] = std::min(28.f, p.rough[ch] + d * 9.f + 5.f * q.press * g.rough * h * (0.6f + 0.4f * p.weak[ch]) * (1 - p.rough[ch] / 28.f));
        all += d;
    }
    q.took = all;
    p.dirt = std::min(1.f, p.dirt + all * 0.35f);
    // the drag of it: the tape creeps a little further at each pass, here forward and there back
    const uint32_t lap = uint32_t(T.travel / double(T.n));
    const int knots = std::max(3, int(double(T.n) / (0.55 * sr)));
    p.slip = std::clamp(p.slip + 5.f * q.press * g.rough * roundNoise(T.seed * 17 + lap * 3 + uint32_t(k), (c + 0.5) / T.cells, knots), -900.f, 900.f);
}

void TapeWarren::jump(double to) {
    TapeReel& T = *reel;
    posOld = T.pos;
    T.pos = wrapped(to, double(T.n));
    for (auto& h : H) { h.old = h.now; h.now = Reader {}; h.fade = h.old.base >= 0 ? fadeN : 0; h.run = 0; }
    for (auto& t : Th) t.cell = -1;
    for (bool& k : stoodOk) k = false;
}

// the capture starts at sample i: at the place the first playing head stands on, so what is played in time is heard back in time
void TapeWarren::begin(int i, const WarrenSettings& s) {
    if (next) take(next);
    TapeReel& T = *reel;
    ++T.epoch; T.lazy = 0; T.gone = 0;
    T.full = false; T.travel = 0; T.seed = s.seed;
    for (double& v : T.spun) v = 0;
    for (double& v : T.swung) v = 0;
    state = TS_REC;
    recFrom = i; recLeft = T.n;
    dub = false; dubGain = 0;
    edgeLeft = double(T.n) + 4;
}

void TapeWarren::play(const Ctx& c, const WarrenSettings& s, float* outL, float* outR) {
    recFrom = -1;
    std::fill_n(fbL.data(), c.n, 0.f);
    std::fill_n(fbR.data(), c.n, 0.f);
    const bool started = c.playing && !wasPlaying;
    wasPlaying = c.playing;
    // the next bar line, for a take waiting; the song's own take
    int startAt = -1;
    const auto sampleOf = [&](double p) { const double d = (p - c.p0) * c.sps; return int(std::ceil(std::fabs(d - std::round(d)) < 1e-4 ? std::round(d) : d)); };
    if (state == TS_ARMED && next) startAt = c.playing && s.bars ? sampleOf(std::ceil(c.p0 / 16 - 1e-9) * 16) : 0;
    else if (s.armAt >= 0 && reel && c.playing && state != TS_REC) { const int q = sampleOf(s.armAt); if (q >= 0) startAt = q; }
    if (!reel && startAt < 0) return;
    if (!reel && startAt >= c.n) return;
    const float lp5 = 1 - s88m::exp(-1.f / float(0.005 * sr)), glide = 1 - s88m::exp(-1.f / float(0.12 * sr)), spinUp = 1 - s88m::exp(-1.f / float(0.16 * sr));
    float pk[tapeHeads] = {}, all = 0;
    long capEnd = state == TS_REC ? recLeft : c.n + 1;
    const int lead = first(s);
    int before = -1; // the head a loss head listens back to: the nearest playing one the tape passes before it
    for (int h = 0; h < tapeHeads && before < 0; ++h) if (s.heads[h].kind == TH_LOSS) {
        double best = 2;
        for (int o = 0; o < tapeHeads; ++o) if (s.heads[o].kind == TH_PLAY) {
            const double d = wrapped(double(s.heads[h].at) - s.heads[o].at, 1);
            if (d > 1e-9 && d < best) { best = d; before = o; }
        }
    }
    for (int h = 0; h < tapeHeads; ++h) H[h].pk *= 0.9f;
    const bool turning = s.run && s.on && (s.always || c.playing);
    for (int i = 0; i < c.n; ++i) {
        if (i == startAt) { begin(i, s); capEnd = i + recLeft; }
        if (!reel) continue;
        TapeReel& T = *reel;
        const double n = double(T.n);
        const bool capturing = state == TS_REC && i < capEnd;
        // ---- the motor
        const double steps = T.steps > 0 ? T.steps : std::max(1.0, std::round(n / (16 * c.sps))) * 16;
        const bool locked = s.bars && c.playing && (turning || capturing);
        double r = s.bars ? n / (steps * c.sps) : double(s.speed) / T.speed;
        if (capturing && !s.bars) r = 1;
        if (locked || capturing) motor = 1;
        else { const double to = turning ? 1 : 0; motor += (to - motor) * spinUp; if (std::fabs(motor - to) < 1e-3) motor = to; }
        r *= motor;
        const bool moved = r != 0;
        if (locked) {
            const double to = wrapped((c.p0 + double(i) / c.sps) * n / steps, n), e = nearer(to - (T.pos + r), n);
            if (!aligned || (started && i == 0) || std::fabs(e) > 200) { jump(to); aligned = true; }
            else T.pos = wrapped(T.pos + r + std::clamp(e * 0.01, -0.02, 0.02), n);
        } else { aligned = false; if (moved) T.pos = wrapped(T.pos + r, n); }
        posOld += r;
        rate = r;
        if (T.full || (state == TS_REC && !capturing)) T.travel += r;
        if (capturing && i == recFrom) recStart = recPlace = long(wrapped(T.pos - (lead >= 0 ? double(s.heads[lead].at) : 0.) * n + 0.5, n)) % T.n;
        // ---- what the heads do while the tape under them is changed whole
        float down = 1;
        if (dip > 0) {
            down = ease(float(std::abs(dip - fadeN / 2)) / float(fadeN / 2));
            if (--dip == fadeN / 2) {
                const int a = after;
                after = -1;
                if (a == TA_LOAD && next) { TapeReel* x = next; const int d = dip; take(x); dip = d; state = TS_PLAY; continue; }
                if (a == TA_CLEAR) { take(nullptr); state = TS_EMPTY; continue; }
                if (a == TA_ERASE) { ++T.epoch; T.lazy = 1; }
                if (a == TA_RESTART) { ++T.epoch; T.lazy = 2; T.gone = 0; T.travel = 0; for (double& v : T.spun) v = 0; }
                for (auto& h : H) { h.now = Reader {}; h.fade = 0; h.run = 0; }
            }
        }
        // ---- the things in its path
        const bool wears = !s.hold && !capturing && moved && state != TS_EMPTY;
        for (int k = 0; k < tapeThings; ++k) {
            const TapeThing& g = s.things[k];
            ThingRt& q = Th[k];
            if (g.kind == TT_NONE || g.kind == TT_POST) { q.placed = false; continue; }
            if (!q.placed) { q.placed = true; q.at = g.at; q.press = g.press; q.cell = -1; }
            q.at = wrapped(q.at + nearer(g.at - q.at, 1) * glide, 1);
            q.press += (g.press - q.press) * glide;
            if (!capturing && s.on && !s.hold) { // (held, the logs and the magnets rest too)
                if (g.kind == TT_MAGNET) T.swung[k] = wrapped(T.swung[k] + 1 / (std::max(0.05f, g.period) * sr), 1);
                else T.spun[k] = wrapped(T.spun[k] + g.spin / 60 / sr, 1);
            }
            const long at = cellOf(long(wrapped(T.pos - q.at * n, n)) % T.n);
            if (at == q.cell) continue;
            if (wears && q.cell >= 0) {
                long d = at - q.cell;
                if (d > T.cells / 2) d -= T.cells; else if (d < -T.cells / 2) d += T.cells;
                if (std::labs(d) <= 8) for (long j = d > 0 ? 1 : -1; d != 0; d += d > 0 ? -1 : 1, j += j > 0 ? 1 : -1) wear(s, k, wrappedI(q.cell + j, T.cells));
            } else q.took = 0;
            q.cell = at;
        }
        // ---- the heads
        float sl = 0, sr2 = 0;
        const bool edge = edgeLeft > 0;
        if (edge) edgeLeft -= 1;
        const double most = 2 / n;
        for (int h = 0; h < tapeHeads; ++h) {
            const TapeHead& g = s.heads[h];
            HeadRt& q = H[h];
            const bool plays = g.kind == TH_PLAY || g.kind == TH_LOSS;
            if (!q.placed || g.kind == TH_OFF) { q.placed = true; q.at = g.at; if (g.kind == TH_OFF) { q.now.base = -1; q.gl = q.gr = 0; q.fade = 0; stoodOk[h] = false; continue; } }
            const double d = nearer(double(g.at) - q.at, 1);
            q.at = std::fabs(d) * n < 0.01 ? double(g.at) : wrapped(q.at + std::clamp(d * glide, -most, most), 1); // (moved by hand, it reads faster or slower on the way)
            const double u = wrapped(T.pos - q.at * n, n);
            stood[h][size_t(i)] = u;
            const float want = g.kind == TH_LOSS ? 4 * g.level : plays ? g.level : 0, p = g.pan; // (what is lost in a pass is small: 12 dB more of it)
            q.gl += (want - q.gl) * lp5;
            q.gr += (p - q.gr) * lp5;
            if (!plays || (state == TS_EMPTY && s.armAt < 0)) { q.now.base = -1; continue; }
            // a head that stands on the log is lifted by it
            float lift = 0;
            for (int k = 0; k < tapeThings; ++k) if (s.things[k].kind >= TT_PINE && s.things[k].kind <= TT_OAK && !s.hold) {
                const float near_ = 1 - float(std::fabs(nearer(Th[k].at - q.at, 1)) * n / (0.12 * sr));
                if (near_ > 0) lift = std::max(lift, near_ * 14 * Th[k].press * bark(s.things[k].kind, s.things[k].turn + T.spun[k], 0));
            }
            q.lift += (lift - q.lift) * lp5;
            const long was = q.now.base;
            float l = 0, rr = 0;
            readAt(h, q.now, u + slipAt(u), s, before, false, l, rr);
            if (edge && was >= 0 && was != q.now.base) { const long k = q.now.base - recStart; if (k >= -2 && k <= 2) q.up = 0; } // (the recording's first edge: up from nothing)
            if (q.fade > 0) {
                float ol = 0, or_ = 0;
                if (g.kind == TH_PLAY) { const double v = wrapped(posOld - q.at * n, n); readAt(h, q.old, v + slipAt(v), s, before, true, ol, or_); }
                const float w = ease(float(q.fade--) / float(fadeN));
                l += (ol - l) * w; rr += (or_ - rr) * w;
            }
            if (q.up < 1) q.up = std::min(1.f, q.up + 1.f / float(fadeN));
            // (a head hears the tape move, not the tape: standing still it is silent)
            const float go = std::min(1.f, float(std::fabs(i || q.moved ? nearer(u - q.was, n) : r)) * 6);
            q.was = u; q.moved = true;
            q.moves += ((q.fade > 0 ? 1.f : go) - q.moves) * lp5;
            const float a = q.gl * ease(q.up) * down * q.moves;
            l *= a; rr *= a;
            const float pan = q.gr;
            if (pan < 0) { l = l * (1 + 0.3f * pan) - rr * 0.7f * pan; rr *= 1 + pan; }
            else if (pan > 0) { rr = rr * (1 - 0.3f * pan) + l * 0.7f * pan; l *= 1 - pan; }
            pk[h] = std::max(pk[h], std::max(std::fabs(l), std::fabs(rr)));
            sl += l; sr2 += rr;
        }
        level += ((s.on ? s.level : 0) - level) * lp5;
        fbL[size_t(i)] = sl; fbR[size_t(i)] = sr2;
        outL[i] += sl * level; outR[i] += sr2 * level;
        all = std::max(all, std::max(std::fabs(sl), std::fabs(sr2)) * level);
    }
    for (int h = 0; h < tapeHeads; ++h) H[h].pk = std::max(H[h].pk, pk[h]);
    outPk = std::max(outPk * 0.9f, all);
}

void TapeWarren::record(const Ctx& c, const WarrenSettings& s, const float* inL, const float* inR) {
    if (!s.on && !active()) return; // (with no tape on it, it still listens: a take's splice is made of what came before)
    float ip = 0;
    const int lead = first(s);
    const float lp5 = 1 - s88m::exp(-1.f / float(0.005 * sr));
    for (int i = 0; i < c.n; ++i) {
        float x[2] = { inL ? inL[i] : 0.f, inR ? inR[i] : inL ? inL[i] : 0.f };
        for (float& v : x) if (!std::isfinite(v)) v = 0;
        ip = std::max(ip, std::max(std::fabs(x[0]), std::fabs(x[1])));
        if (state == TS_REC && reel && (recFrom < 0 || i >= recFrom)) {
            TapeReel& T = *reel;
            if (i == recFrom) { // (what came just before is kept: it is the splice's other half)
                cutN = TapeReel::spliceFrames(T.n, std::lround(s.cut * sr));
                cutAb = cutAa = cutBb = 0;
                for (long j = 0; j < cutN; ++j) for (int ch = 0; ch < 2; ++ch) lap[size_t(2 * j + ch)] = ring[size_t(((ringAt - uint32_t(cutN) + uint32_t(j)) % pre) * 2 + uint32_t(ch))];
                T.splice = recStart;
            }
            if (recLeft > 0) {
                touch(cellOf(recPlace));
                if (recLeft <= cutN) { // the end runs on into what came before the start
                    const float* b = lap.data() + 2 * (cutN - recLeft);
                    const double keep = 1 - 1 / (0.1 * sr);
                    cutAb = cutAb * keep + x[0] * b[0] + x[1] * b[1];
                    cutAa = cutAa * keep + x[0] * x[0] + x[1] * x[1];
                    cutBb = cutBb * keep + b[0] * b[0] + b[1] * b[1];
                    double wa = 0, wb = 0;
                    joinWeights(cutAb, cutAa, cutBb, double(cutN - recLeft + 1) / double(cutN), wa, wb);
                    for (int ch = 0; ch < 2; ++ch) x[ch] = float(x[ch] * wa + b[ch] * wb);
                }
                for (int ch = 0; ch < 2; ++ch) T.take[2 * recPlace + ch] = T.mag[2 * recPlace + ch] = q16(ceiling(x[ch]), 0x80000000u);
                recPlace = wrappedI(recPlace + 1, T.n);
                if (--recLeft == 0) {
                    T.full = true;
                    state = TS_PLAY;
                    T.made.fetch_add(1);
                }
            }
        } else if (reel && state == TS_PLAY && !s.hold) {
            TapeReel& T = *reel;
            dubGain += ((dub ? 1.f : 0.f) - dubGain) * lp5;
            if (dubGain < 1e-4f && !dub) dubGain = 0;
            const float fb[2] = { fbL[size_t(i)], fbR[size_t(i)] };
            float back[2];
            for (int ch = 0; ch < 2; ++ch) { const float y = fb[ch] - dc[ch][0] + 0.9985f * dc[ch][1]; dc[ch][0] = fb[ch]; dc[ch][1] = std::fabs(y) < 1e-15f ? 0 : y; back[ch] = y; }
            const uint32_t turn = uint32_t(T.travel / double(T.n)) * 4093u;
            for (int h = 0; h < tapeHeads; ++h) {
                const int kind = s.heads[h].kind;
                const bool writes = kind == TH_REC || kind == TH_ERASE, dubs = h == lead && dubGain > 0;
                const double u = stood[h][size_t(i)], w = stoodWas[h];
                H[h].rec += ((writes ? s.heads[h].level : 0.f) - H[h].rec) * lp5;
                const bool ok = stoodOk[h];
                stoodWas[h] = u; stoodOk[h] = kind != TH_OFF;
                if (!ok || (!writes && !dubs)) continue;
                double go = nearer(u - w, double(T.n));
                if (go <= 0 || go > 16) continue; // (it writes as the tape runs on, not as it is pushed back)
                for (long k = long(std::floor(w)) + 1; double(k) <= w + go; ++k) {
                    const float f = float((double(k) - w) / go);
                    const long at = wrappedI(k, T.n);
                    if (writes) {
                        touch(cellOf(at));
                        for (int ch = 0; ch < 2; ++ch) {
                            const float is = T.mag[2 * at + ch] * (1.f / 32767);
                            const float v = kind == TH_ERASE ? is * (1 - H[h].rec) : ceiling(is * s.keep + (inWas[ch] + (x[ch] - inWas[ch]) * f + back[ch] * s.feed) * H[h].rec);
                            T.mag[2 * at + ch] = q16(v, hash2(uint32_t(2 * at + ch), turn + uint32_t(h)));
                        }
                    }
                    if (dubs) { // (just behind the head that plays it, by as much as the input is held back)
                        const long b = wrappedI(at - behind, T.n);
                        touch(cellOf(b));
                        for (int ch = 0; ch < 2; ++ch) {
                            const float v = ring[size_t(((ringAt - uint32_t(behind)) % pre) * 2 + uint32_t(ch))] * dubGain;
                            for (int16_t* p : { T.mag, T.take, T.heard }) p[2 * b + ch] = q16(ceiling(p[2 * b + ch] * (1.f / 32767) + v), 0x80000000u);
                        }
                    }
                }
            }
        }
        inWas[0] = x[0]; inWas[1] = x[1];
        ring[size_t((ringAt % pre) * 2)] = x[0]; ring[size_t((ringAt % pre) * 2 + 1)] = x[1];
        ++ringAt;
    }
    inPk = std::max(inPk * 0.9f, ip);
}

void TapeWarren::status(TapeStatus& o) const {
    o = TapeStatus {};
    o.state = state; o.input = inPk; o.peak = outPk; o.dub = dub;
    if (!reel) return;
    const TapeReel& T = *reel;
    o.frames = T.n; o.steps = T.steps; o.splice = T.splice;
    o.laps = T.travel / double(T.n);
    o.speed = rate * T.speed;
    o.pos = float(T.pos / double(T.n));
    o.done = state == TS_REC ? 1 - float(double(recLeft) / double(T.n)) : state == TS_PLAY ? 1.f : 0.f;
    o.left = float(1 - T.gone / (2. * T.cells));
    for (int h = 0; h < tapeHeads; ++h) o.heads[h] = H[h].pk;
    for (int k = 0; k < tapeThings; ++k) { o.turns[k] = float(T.spun[k]); o.swings[k] = float(T.swung[k]); o.taking[k] = Th[k].took; }
}

void TapeWarren::map(int bins, uint8_t* out) const {
    std::memset(out, 0, size_t(bins) * 5);
    if (!reel || state == TS_EMPTY) return;
    const TapeReel& T = *reel;
    for (int b = 0; b < bins; ++b) {
        const long a = long(double(b) / bins * T.n), e = std::max(a + 1, long(double(b + 1) / bins * T.n));
        const int c0 = cellOf(a), c1 = std::max(c0, cellOf(e - 1)), hop = std::max(1, (c1 - c0) / 24);
        float ox[2] = {}, ro = 0, di = 0, m = 0;
        int k = 0;
        for (int c = c0; c <= c1; c += hop, ++k) {
            const TapeCell& q = T.cell[c];
            const bool now = q.epoch == T.epoch;
            ox[0] += now || T.lazy == 1 ? q.ox[0] : 1.f; ox[1] += now || T.lazy == 1 ? q.ox[1] : 1.f;
            if (now || T.lazy == 1) { ro += (q.rough[0] + q.rough[1]) / 2; di += q.dirt; }
            const int16_t* from = now ? T.mag : T.lazy == 2 ? T.take : nullptr;
            if (from) for (int j = 0; j < tapeCell; j += 13) m = std::max(m, std::fabs(float(from[2 * (long(c) * tapeCell + j)])) * (1.f / 32767) * q.ox[0]);
        }
        const auto byte = [](float v) { return uint8_t(std::lround(clamp01(v) * 255)); };
        uint8_t* o = out + b * 5;
        o[0] = byte(ox[0] / k); o[1] = byte(ox[1] / k); o[2] = byte(ro / k / 28); o[3] = byte(di / k); o[4] = byte(m);
    }
}

} // namespace s88

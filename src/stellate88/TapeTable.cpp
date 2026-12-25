// The Tape Table's engine: TapeTable.h says what it is.
#include "TapeTable.h"
#include "Maths.h"
#include "Take.h"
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
    float h[TT_HONEY - TT_PINE + 1][2][N];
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
                    line = std::max(line, tall * float(s88m::exp(-(d / 0.009) * (d / 0.009))));
                }
                h[1][side][i] = clamp01(0.07f + 0.05f * both(251, 40, 0.5f) + line);
                // oak: long ridges close together, no two of a height
                const float ridge = 0.5f + 0.5f * float(s88m::cos(PI2 * (t * 23 + 0.35 * roundNoise(307, t, 9))));
                h[2][side][i] = clamp01(ridge * (0.62f + 0.38f * both(331, 23, 0.4f)));
                const auto of = [&](int kind) -> float& { return h[kind - TT_PINE][side][i]; };
                of(TT_SAND) = clamp01(0.55f + 0.1f * both(401, 311, 1)); // grit: the same all over
                of(TT_STONE) = clamp01(0.08f + 0.05f * both(411, 5, 0.1f)); // worn smooth, and not quite round
                of(TT_GLASS) = 0.02f;
                of(TT_FELT) = clamp01(0.3f + 0.12f * both(431, 170, 0.9f)); // fibres
                const float pit = both(441, 61, 0.5f), flake = both(451, 193, 0.8f);
                of(TT_IRON) = clamp01(0.28f + 0.55f * std::max(0.f, pit) + 0.35f * std::fabs(flake)); // scale and pits
                of(TT_TIN) = clamp01(0.5f + 0.42f * float(s88m::cos(PI2 * t * 32)) + 0.04f * both(461, 60, 1)); // folded evenly
                of(TT_ICE) = clamp01(0.42f + 0.3f * both(471, 45, 0.5f) + 0.16f * both(481, 160, 0.8f)); // frost
                of(TT_HONEY) = clamp01(0.12f + 0.09f * both(491, 9, 0.1f)); // a thick coat, run a little
            }
    }
};
// what a pass takes, scuffs and leaves: how each thing differs by its nature, beside its shape
struct Stuff { float take, scuff, most, dirt, creep, even; }; // most: how rough it can make the tape, microns. even: how little it asks how weak the coating is
Stuff stuff(int kind) {
    switch (kind) {
    case TT_PINE: return { 1, 1, 28, 1, 1, 0 };
    case TT_BIRCH: return { 0.8f, 1, 28, 1, 1, 0 };
    case TT_OAK: return { 0.9f, 1, 28, 1, 1, 0 };
    case TT_SAND: return { 2.0f, 1.7f, 28, 0.6f, 0.4f, 0.9f };  // cuts all alike, and fast
    case TT_STONE: return { 0.12f, 0.12f, 3, 0.2f, 0.3f, 0.5f };
    case TT_GLASS: return { 0, 0.05f, 0.4f, 0, 0.2f, 1 };
    case TT_FELT: return { 0, 1.4f, 9, 9, 1.8f, 1 };           // cuts nothing: its fluff holds the tape off
    case TT_IRON: return { 0.75f, 1.2f, 28, 2.2f, 1, 0.2f };
    case TT_TIN: return { 0.3f, 0.35f, 9, 0.3f, 0.5f, 0.6f };
    case TT_ICE: return { 0.55f, 0.8f, 16, 0, 0.6f, 0.4f };
    case TT_HONEY: return { 0, 0.3f, 4, 0.5f, 0.6f, 1 };
    default: return {};
    }
}
uint16_t up16(uint16_t is, float to, float by) { return uint16_t(std::lround(std::clamp(is + (to * 65535 - is) * by, 0.f, 65535.f))); }
constexpr float WAVE = 0.3f; // cm from fold to fold of tin
const Barks& barks() { static const Barks b; return b; }
} // namespace

// ---------------------------------------------------------------- the reel
TapeReel* TapeReel::make(long frames, bool all) {
    if (frames < 4 * tapeCell) return nullptr;
    auto* r = new (std::nothrow) TapeReel();
    if (!r) return nullptr;
    r->n = r->whole = frames;
    r->cells = cellsOf(frames);
    // (the lists are as long as the longest tape there is, so nothing moves when this one grows)
    const size_t most = size_t((std::max(frames, long(tapeSecsMost * 192000)) >> partBits) + 2);
    r->take.assign(most, nullptr); r->mag.assign(most, nullptr); r->heard.assign(most, nullptr);
    r->cell.assign(most, nullptr); r->sealed.assign(most, 0); r->goneIn.assign(most, 0.f);
    r->idle.reserve(most);
    if (!r->room(frames)) { delete r; return nullptr; }
    if (all) for (size_t k = 0; k <= size_t((frames - 1) >> partBits); ++k) {
        Page p = Take::part16();
        if (!p) { delete r; return nullptr; }
        r->take[k] = p.get(); r->own[p.get()] = p;
    }
    return r;
}
TapeReel::~TapeReel() { for (TapeCell* c : cell) std::free(c); }

bool TapeReel::room(long frames) {
    const size_t parts = std::min(cell.size(), size_t(frames >> partBits) + 1);
    for (size_t k = 0; k < parts; ++k) if (!cell[k]) { // (all nought: of an epoch before the first, so made when come to)
        cell[k] = static_cast<TapeCell*>(std::calloc(size_t(partCells), sizeof(TapeCell)));
        if (!cell[k]) return false;
    }
    return true;
}
bool TapeReel::supply() {
    if (dry.load(std::memory_order_relaxed)) return false;
    for (auto& q : spare) if (!q.load(std::memory_order_relaxed)) {
        Page p = Take::part16();
        if (!p) { dry = true; return false; }
        own[p.get()] = p;
        q.store(p.get(), std::memory_order_release);
    }
    return true;
}
int16_t* TapeReel::part(bool clean) {
    if (!clean && !idle.empty()) { int16_t* p = idle.back(); idle.pop_back(); return p; }
    for (auto& q : spare) if (int16_t* p = q.exchange(nullptr, std::memory_order_acq_rel)) return p;
    return nullptr;
}

// how readily a patch lets go: soft places of a second or two, with finer ones in them; the two sides mostly together.
// (By its place on the recording, so a tape that grows is not another tape)
float TapeReel::weakness(int c, int ch) const {
    const int all = cellsOf(whole);
    const double t = (c + 0.5) / all, secs = all * tapeCell / 48000.;
    float v = 0;
    const double len[4] = { 1.7, 0.42, 0.11, 0.03 };
    const float amt[4] = { 0.75f, 0.7f, 0.5f, 0.35f };
    for (int k = 0; k < 4; ++k) {
        const int knots = std::max(3, int(std::lround(secs / len[k])));
        v += amt[k] * (0.65f * roundNoise(seed * 31 + uint32_t(k), t, knots) + 0.35f * roundNoise(seed * 31 + 100 + uint32_t(k + 10 * ch), t, knots));
    }
    return s88m::exp(1.35f * v);
}

TapeCell TapeReel::cellNow(int c) const {
    TapeCell q = cell[size_t(c / partCells)][c % partCells];
    if (q.epoch == epoch) return q;
    if (lazy != 1 || q.epoch < newAt) q = TapeCell {};
    q.epoch = epoch & 0x3fffffffu; q.from = lazy == 2 ? TF_TAKE : TF_BLANK;
    return q;
}
float TapeReel::now(long f, int ch) const {
    const TapeCell q = cellNow(std::min(int(f / tapeCell), cellsOf(std::max(n, whole)) - 1));
    const int16_t* p = sound(q, f);
    return p ? p[ch] / 32767.f * q.pull[ch] : 0.f;
}

// weights that keep the level whether the two sounds agree (a held note) or not
static void joinWeights(double ab, double aa, double bb, double t, double& wa, double& wb) {
    const double rho = std::clamp(ab / std::sqrt(aa * bb + 1e-9), 0.0, 1.0);
    wa = s88m::cos(t * PI2 / 4); wb = s88m::sin(t * PI2 / 4);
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
            const double p = at(take, n - x + i)[ch] / 32767., q = b[2 * i + ch];
            ab += p * q; aa += p * p; bb += q * q;
        }
    for (long i = 0; i < x; ++i) {
        double wa = 0, wb = 0;
        joinWeights(ab, aa, bb, double(i + 1) / double(x), wa, wb);
        int16_t* p = at(take, n - x + i);
        for (int ch = 0; ch < 2; ++ch) p[ch] = q16(float(p[ch] / 32767. * wa + b[2 * i + ch] * wb), 0x80000000u);
    }
}

// ---------------------------------------------------------------- the table
float TapeTable::bark(int kind, double turn, int side) {
    if (!tapeLog(kind)) return 0;
    const double x = (turn - std::floor(turn)) * Barks::N;
    const int i = int(x) % Barks::N;
    const float* h = barks().h[kind - TT_PINE][side & 1];
    return h[i] + (h[(i + 1) % Barks::N] - h[i]) * float(x - std::floor(x));
}

void TapeTable::prepare(double rate_, int block) {
    sr = rate_; maxBlock = std::max(1, block);
    air.prepare(sr, maxBlock); walk.prepare(sr); night.prepare(sr); aired = false; nightWound = false;
    airL.assign(size_t(maxBlock), 0.f); airR.assign(size_t(maxBlock), 0.f); knockBuf.assign(size_t(maxBlock), 0.f); levelBuf.assign(size_t(maxBlock), 0.f);
    travelBuf.assign(size_t(maxBlock), 0.0);
    barks();
    // the gap loss exp(-w t) as an even filter: its transform over the band, cut off at R and brought back to one at the bottom
    for (int k = 0; k < tauSteps; ++k) {
        const double t = tauMost * double(k) / (tauSteps - 1) * double(k) / (tauSteps - 1);
        double sum = 0;
        for (int n = 0; n <= R; ++n) {
            double v;
            if (t < 1e-6) v = n == 0 ? 1 : 0;
            else v = t * (1 - s88m::exp(-PI2 / 2 * t) * ((n & 1) ? -1 : 1)) / (PI2 / 2 * (t * t + double(n) * n));
            kern[k][n] = float(v);
            sum += n ? 2 * v : v;
        }
        for (int n = 0; n <= R; ++n) kern[k][n] = float(kern[k][n] / sum);
    }
    ring.assign(size_t(pre) * 2, 0.f);
    lap.assign(size_t(TapeReel::spliceMost) * 2, 0.f);
    fbL.assign(size_t(maxBlock), 0.f);
    fbR.assign(size_t(maxBlock), 0.f);
    none.assign(size_t(maxBlock), 0.f);
    off.assign(size_t(maxBlock) * 2, 0.f);
    for (auto& v : stood) v.assign(size_t(maxBlock), 0.);
    reel = next = nullptr;
    holds = nullptr; waits = nullptr;
    ways.assign(size_t(maxBlock), 1);
    hand = letgo = about = settle = false; sense = 1; listens = -1; handLeft = 0;
    state = TS_EMPTY;
    dub = false; dubGain = 0; dip = 0; after = -1; motor = 0; aligned = false; recLeft = 0; recFrom = -1; edgeLeft = 0; ahead = 0; keepsHeard = 0;
    for (auto& h : H) { h = HeadRt {}; h.works.prepare(sr, 88 + uint32_t(&h - H)); }
    for (auto& t : Th) t = ThingRt {};
}

void TapeTable::act(int a, TapeReel* r, double x) {
    switch (a) {
    case TA_RECORD:
        if (!r) return;
        next = r; waits.store(r); state = TS_ARMED; dub = false; after = -1; dip = 0; ahead = 0;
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
    case TA_CLEAN: for (int h = 0; h < tapeHeads; ++h) if (x < 0 || h == int(x)) H[h].works.clean(); break; // (the cotton bud: one head, or all)
    case TA_ROCK: // (a hand takes hold of the tape and pulls)
        if (reel && state == TS_PLAY && ahead <= 0) { if (!hand) handLeft = 0; hand = true; letgo = false; handLeft = std::clamp(handLeft + x * sr / reel->speed, -20. * sr, 20. * sr); }
        break;
    case TA_LETGO: letgo = hand; break; // (when it has pulled as far as it was asked to)
    case TA_DUB:
        if (state == TS_PLAY && ahead <= 0) { dub = !dub; if (!dub) reel->made.fetch_add(1); }
        break;
    case TA_LENGTH: // (nextN, nextSteps: whoever asked has made its cells)
        if (reel && state == TS_PLAY && after < 0 && ahead <= 0) { after = a; dip = fadeN; }
        break;
    case TA_LATER: // the laps to go by unheard; asked again while it does: enough
        if (ahead > 0) ahead = std::min(ahead, double(fadeN));
        else if (reel && state == TS_PLAY && after < 0 && x > 0) { after = a; laterLaps = std::min(x, 10000.); dip = fadeN; if (dub) { dub = false; reel->made.fetch_add(1); } }
        break;
    case TA_KNOCK:
        night.knock();
        break;
    case TA_NIGHT_DO:
        night.triggerNow(int(std::lround(x)));
        break;
    case TA_NIGHT_RESET:
        night.reset();
        nightWound = false;
        air.reset();
        if (reel && reel->made.load() == 0) {
            ++reel->epoch; reel->lazy = 0; reel->travel = 0; reel->pos = 0;
            for (auto& h : H) { h.works.clean(); h.now = Reader {}; h.fade = 0; h.run = 0; }
        }
        break;
    default: break;
    }
}

void TapeTable::take(TapeReel* r) {
    reel = r; next = nullptr;
    holds.store(r); waits.store(nullptr);
    dub = false; dubGain = 0; aligned = false; recLeft = 0; recFrom = -1; edgeLeft = 0; dip = 0; after = -1; ahead = 0; keepsHeard = 0; hand = letgo = about = settle = false; handLeft = 0; listens = -1;
    if (r) for (int h = 0; h < tapeHeads; ++h) for (int ch = 0; ch < 2; ++ch) H[h].works.cake(ch, r->caked[h][ch]);
    for (auto& h : H) { h.now = Reader {}; h.old = Reader {}; h.fade = 0; h.run = 0; h.up = 0; h.placed = false; }
    for (auto& t : Th) { t.cell = -1; t.placed = false; }
    for (bool& k : stoodOk) k = false;
}

// a place of an earlier epoch is made what it should be the first time anything comes to it
// the tape as a head out of order meets it
struct TapeTable::Bed : TapeBed {
    TapeTable& t;
    explicit Bed(TapeTable& of) : t(of) { n = of.reel->n; }
    virtual ~Bed() = default;
    long at(long k) const { k %= n; return k < 0 ? k + n : k; }
    void read(long from, int count, int ch, float* to) override {
        TapeReel& T = *t.reel;
        for (int k = 0; k < count;) {
            const long j = at(from + k);
            const int c = t.cellOf(j);
            const TapeCell& q = t.touch(c);
            const int m = int(std::min({ long(count - k), (c + 1 == T.cells ? n : long(c + 1) * tapeCell) - j, TapeReel::partFrames - (j & TapeReel::mask) }));
            const float g = q.pull[ch] * (1.f / 32767);
            if (const int16_t* p = T.sound(q, j)) for (int e = 0; e < m; ++e) to[k + e] = p[2 * e + ch] * g;
            else for (int e = 0; e < m; ++e) to[k + e] = 0;
            k += m;
        }
    }
    float slant(long p) override { return t.touch(t.cellOf(at(p))).tilt * 0.01f; }
    void slant(long p, float d) override { t.touch(t.cellOf(at(p))).tilt = int16_t(std::lround(d * 100)); t.reel->tilted |= d != 0; }
    int16_t* write(long p) override { p = at(p); return t.write(t.cellOf(p), p); }
};
// and turned end for end: to a head that writes, tape that runs backwards is tape that runs forwards the other way round
struct TapeTable::Mirror : TapeTable::Bed {
    using Bed::Bed;
    void read(long from, int count, int ch, float* to) override { Bed::read(-(from + count - 1), count, ch, to); std::reverse(to, to + count); }
    float slant(long p) override { return Bed::slant(-p); }
    void slant(long p, float d) override { Bed::slant(-p, d); }
    int16_t* write(long p) override { return Bed::write(-p); }
};

TapeCell& TapeTable::touch(int c) {
    TapeCell& q = reel->cell[size_t(c / TapeReel::partCells)][c % TapeReel::partCells];
    if (q.epoch == reel->epoch) return q;
    if (reel->lazy != 1 || q.epoch < reel->newAt) q = TapeCell {};
    q.epoch = reel->epoch & 0x3fffffffu; q.from = reel->lazy == 2 ? TF_TAKE : TF_BLANK;
    return q;
}

int16_t* TapeTable::write(int c, long i) {
    TapeReel& T = *reel;
    TapeCell& q = touch(c);
    if (q.from != TF_OWN) { // (what is there now goes on the page a head writes on, with what magnets have left of it)
        const long a = long(c) * tapeCell, b = c + 1 == T.cells ? T.n : a + tapeCell;
        for (long f : { a, b - 1 }) if (!T.mag[size_t(f >> TapeReel::partBits)]) { int16_t* p = T.part(false); if (!p) return nullptr; T.mag[size_t(f >> TapeReel::partBits)] = p; }
        for (long f = a; f < b; ++f) {
            const int16_t* from = T.sound(q, f);
            int16_t* to = T.at(T.mag, f);
            for (int ch = 0; ch < 2; ++ch) to[ch] = !from ? int16_t(0) : q.pull[ch] == 1 ? from[ch] : q16(from[ch] * (1.f / 32767) * q.pull[ch], 0x80000000u);
        }
        q.from = TF_OWN; q.pull[0] = q.pull[1] = 1;
    }
    return T.at(T.mag, i);
}

// where a tape is longer or shorter than what was recorded on it, its ends come in and go out quickly
float TapeTable::seam(long i) const {
    const TapeReel& T = *reel;
    if (T.n == T.whole) return 1;
    const long f = long(0.004 * sr);
    long d = std::min(i, T.n - i);
    if (T.n > T.whole) d = std::min(d, std::labs(i - T.whole));
    return d >= f ? 1.f : ease(float(d) / float(f));
}

// what a head heard is kept as far as the loss head after it has yet to come, and those parts used again
void TapeTable::keepHeard(long i) {
    TapeReel& T = *reel;
    const int all = int((T.n - 1) >> TapeReel::partBits) + 1;
    for (int k = 0; k < int(T.heard.size()); ++k) if (T.heard[size_t(k)]) {
        const long a = long(k) << TapeReel::partBits, b = std::min(T.n, a + TapeReel::partFrames);
        const bool here = k < all && ((i >= a && i < b) || wrappedI(way() * (i - (b - 1)), T.n) <= keepsHeard || wrappedI(way() * (i - a), T.n) <= keepsHeard);
        if (!here) { T.rest(T.heard[size_t(k)]); T.heard[size_t(k)] = nullptr; }
    }
}

float TapeTable::slipAt(double u) const {
    const double x = u / tapeCell - 0.5;
    const int nc = reel->cells;
    int c = int(std::floor(x));
    const float f = float(x - c);
    c = c < 0 ? c + nc : c >= nc ? c - nc : c;
    const auto of = [&](int k) { const TapeCell& q = reel->cell[size_t(k / TapeReel::partCells)][k % TapeReel::partCells]; return q.epoch >= reel->newAt ? q.slip : 0.f; };
    const struct { float slip; } a { of(c) }, b { of(c + 1 >= nc ? 0 : c + 1) };
    const auto wave = [&](int k) { const TapeCell& q = reel->cell[size_t(k / TapeReel::partCells)][k % TapeReel::partCells]; return q.epoch >= reel->newAt ? q.ripple : uint16_t(0); };
    const float w0 = wave(c), w1 = wave(c + 1 >= nc ? 0 : c + 1);
    return a.slip + (b.slip - a.slip) * f + (w0 + w1 > 0 ? (w0 + (w1 - w0) * f) * (2.6f / 65535) * float(s88m::sin(PI2 * u / (WAVE * sr / reel->speed))) : 0.f);
}

// what head h hears at one place: the magnetism there and round it, through the gap and by the oxide left
void TapeTable::fill(int h, Reader& r, int slot, long i, const TableSettings& s, int before, bool ghost) {
    TapeReel& T = *reel;
    const int nc = T.cells;
    const double x = double(i) / tapeCell - 0.5;
    int c0 = int(std::floor(x));
    const float f = float(x - c0);
    c0 = c0 < 0 ? c0 + nc : c0 >= nc ? c0 - nc : c0;
    const int c1 = c0 + 1 >= nc ? 0 : c0 + 1;
    const TapeCell &A = touch(c0), &B = touch(c1);
    const long lo = i - R;
    const double perUm = lossFrames(1, T.speed, sr);
    alignas(16) float in[2][2 * R + 1];
    bool have = false;
    TapeHeadWorks& works = H[h].works;
    const bool bad = !works.good();
    Bed bed(*this);
    const bool loss = s.heads[h].kind == TH_LOSS;
    float y[2];
    // a crease stands off the head, water runs between, and the waves tin pressed in it touch only by their tops
    float off_ = 0;
    if (A.crease | A.wet | A.ripple | B.crease | B.wet | B.ripple) {
        const auto by = [&](uint16_t a, uint16_t b) { return (a + (b - a) * f) * (1.f / 65535); };
        off_ = 16 * by(A.crease, B.crease) + 3.5f * by(A.wet, B.wet) + 2.5f * by(A.ripple, B.ripple) * (1 + float(s88m::sin(PI2 * double(i) / (WAVE * sr / T.speed))));
    }
    for (int ch = 0; ch < 2; ++ch) {
        const float ox = A.ox[ch] + (B.ox[ch] - A.ox[ch]) * f, rough = A.rough[ch] + (B.rough[ch] - A.rough[ch]) * f + off_;
        const double t1 = std::min(tauMost, (rough + H[h].lift + (bad ? works.lift(ch) : 0.f)) * perUm);
        const float* heard = bad ? works.look(r.view, bed, i, ch) : nullptr;
        if (t1 < 0.02 && ox > 0.9995f) { if (bad) { y[ch] = heard[0]; continue; } const TapeCell& q = touch(cellOf(i)); const int16_t* p = T.sound(q, i); y[ch] = p ? p[ch] * (1.f / 32767) * q.pull[ch] : 0.f; continue; }
        if (ox <= 0) { y[ch] = 0; continue; }
        if (!have && !bad) {
            have = true;
            for (int k = 0; k <= 2 * R;) { // (as far as they lie together: to the end of a place, a part or the tape)
                const long j = wrappedI(lo + k, T.n);
                const int c = cellOf(j);
                const TapeCell& q = touch(c);
                const int m = int(std::min({ long(2 * R + 1 - k), (c + 1 == nc ? T.n : long(c + 1) * tapeCell) - j, TapeReel::partFrames - (j & TapeReel::mask) }));
                if (const int16_t* p = T.sound(q, j)) for (int e = 0; e < m; ++e) { in[0][k + e] = p[2 * e] * q.pull[0]; in[1][k + e] = p[2 * e + 1] * q.pull[1]; }
                else for (int e = 0; e < m; ++e) in[0][k + e] = in[1][k + e] = 0;
                k += m;
            }
        }
        // Thinner oxide gives (1 - exp(-k t)) / (1 - exp(-k t0)) of what it gave: the bottom goes with the oxide, the top
        // stays till the last of it. That is near 1 - (1 - ox) exp(-0.55 k t); and gaps in a row add, so one filter does both
        const double t2 = std::min(tauMost, t1 + 0.55 * OXIDE * ox * perUm);
        const float q1 = float(std::sqrt(t1 / tauMost) * (tauSteps - 1)), q2 = float(std::sqrt(t2 / tauMost) * (tauSteps - 1));
        const int k1 = std::min(int(q1), tauSteps - 2), k2 = std::min(int(q2), tauSteps - 2);
        const float f1 = q1 - float(k1), f2 = q2 - float(k2), thin = 1 - ox;
        const float *a = kern[k1], *b = kern[k1 + 1], *c = kern[k2], *d = kern[k2 + 1], *z = bad ? heard : in[ch] + R;
        const float ga = 1 - f1, gb = f1, gc = -thin * (1 - f2), gd = -thin * f2;
        float sum = z[0] * (ga * a[0] + gb * b[0] + gc * c[0] + gd * d[0]);
        for (int k = 1; k <= R; ++k) sum += (z[k] + z[-k]) * (ga * a[k] + gb * b[k] + gc * c[k] + gd * d[k]);
        y[ch] = bad ? sum : sum * (1.f / 32767);
    }
    if (T.n != T.whole) { const float g = seam(i); y[0] *= g; y[1] *= g; }
    float* v = r.v[slot];
    float* air_ = r.air[slot];
    if (!ghost) for (int o = 0; o < tapeHeads; ++o) if (s.heads[o].kind == TH_LOSS && before == h) { // (a loss head listens back to this one)
        int16_t*& part = T.heard[size_t(i >> TapeReel::partBits)];
        if (!part) { keepHeard(i); part = T.part(false); if (!part) { H[h].run = 0; break; } }
        int16_t* p = part + 2 * (i & TapeReel::mask);
        p[0] = q16(y[0], 0x80000000u); p[1] = q16(y[1], 0x80000000u);
        break;
    }
    if (loss) {
        air_[0] = air_[1] = v[0] = v[1] = 0;
        if (before < 0) return;
        const HeadRt& P = H[before];
        const long newest = P.now.base < 0 ? -1 : wrappedI(P.now.base + (way() > 0 ? 2 : -1), T.n);
        if (newest < 0 || wrappedI(way() * (newest - i), T.n) >= P.run) return; // (it has not been by here yet)
        const int16_t* was = T.at(T.heard, i);
        if (!was) return;
        for (int ch = 0; ch < 2; ++ch) v[ch] = float(was[ch] - q16(y[ch], 0x80000000u)) * (1.f / 32767);
        return;
    }
    v[0] = y[0]; v[1] = y[1];
    // beside the sound: the tape's hiss, new each time round, and its dirt, ticking at the same places
    const uint32_t lap_ = uint32_t(T.travel / double(T.n)), n1 = hash2(uint32_t(i), lap_ * 131 + uint32_t(h) + 7), n2 = mix32(n1 ^ 0x5bd1e995u);
    const float hiss = s.hiss * 0.004f;
    air_[0] = (unit(n1) - unit(n1 * 0x9E3779B1u)) * hiss * (0.35f + 0.65f * A.ox[0]);
    air_[1] = (unit(n2) - unit(n2 * 0x9E3779B1u)) * hiss * (0.35f + 0.65f * A.ox[1]);
    if (bad) { float more[2]; works.air(i, lap_, more); air_[0] += more[0]; air_[1] += more[1]; }
    if (A.print) { // (what rusty iron printed: the same noise at the same place, dull as such printing is)
        const float g = A.print * (0.02f / 65535);
        const auto of = [&](long k, uint32_t side) { return unit(hash2(uint32_t(wrappedI(k, T.n)), T.seed + 313 + side)) - 0.5f; };
        for (uint32_t ch = 0; ch < 2; ++ch) air_[ch] += g * (of(i, ch) + of(i - 1, ch) + of(i - 2, ch) + 0.6f * of(i - 3, ch));
    }
    if (A.crease > 6000) { // (a crease clicks as it goes over)
        const long in_ = i - long(A.crease ? cellOf(i) : 0) * tapeCell;
        if (in_ >= 0 && in_ < 40 && touch(cellOf(i)).crease > 6000) { const float g = touch(cellOf(i)).crease * (0.13f / 65535) * float(s88m::sin(PI2 * double(in_) / 40) * s88m::sin(PI2 / 2 * double(in_) / 40)); air_[0] += g; air_[1] += g; }
    }
    if (A.dirt > 0.02f) {
        const uint32_t g = hash2(uint32_t(i), T.seed + 911);
        if (unit(g) < A.dirt * 1.1e-4f) {
            const float t = (unit(mix32(g)) * 2 - 1) * 0.16f * A.dirt, p = unit(mix32(g ^ 55));
            air_[0] += t * p; air_[1] += t * (1 - p);
        }
    }
}

void TapeTable::readAt(int h, Reader& r, double w, const TableSettings& s, int before, bool ghost, float& l, float& rr) {
    const long n = reel->n;
    w = wrapped(w, double(n));
    long i = long(w);
    if (i >= n) i = 0;
    const float t = float(w - double(i));
    const auto ran = [&](int d) { if (d == way()) { if (H[h].run < std::min(n - margin, keepsHeard)) ++H[h].run; } else if (H[h].run > 0) --H[h].run; };
    if (r.base != i) {
        long d = r.base < 0 ? n : i - r.base;
        if (r.base >= 0) { if (d > n / 2) d -= n; else if (d < -n / 2) d += n; }
        if (d > 0 && d <= 8) {
            for (; d > 0; --d) {
                for (int k = 0; k < 3; ++k) for (int ch = 0; ch < 2; ++ch) { r.v[k][ch] = r.v[k + 1][ch]; r.air[k][ch] = r.air[k + 1][ch]; }
                r.base = wrappedI(r.base + 1, n);
                fill(h, r, 3, wrappedI(r.base + 2, n), s, before, ghost);
                if (state != TS_PLAY) H[h].run = 0; // (what it hears of a tape being recorded is no measure of what is lost)
                else if (!ghost) ran(1);
            }
        } else if (d < 0 && d >= -8) {
            for (; d < 0; ++d) {
                for (int k = 3; k > 0; --k) for (int ch = 0; ch < 2; ++ch) { r.v[k][ch] = r.v[k - 1][ch]; r.air[k][ch] = r.air[k - 1][ch]; }
                r.base = wrappedI(r.base - 1, n);
                fill(h, r, 0, wrappedI(r.base - 1, n), s, before, ghost);
                if (state == TS_PLAY && !ghost) ran(-1);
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
void TapeTable::wear(const TableSettings& s, int slot, long c) {
    TapeReel& T = *reel;
    const int k = slot < tapeThings ? slot : s.path.more[slot - tapeThings].k;
    const TapeThing& g = s.things[k];
    ThingRt& q = Th[slot];
    TapeCell& p = touch(int(c));
    q.took = 0;
    if (g.kind == TT_MAGNET) {
        const double x = g.swing * s88m::sin(PI2 * T.swung[k]);
        const float slow = float(19.05 / std::max(1.0, T.speed));
        for (int ch = 0; ch < 2; ++ch) {
            const double y = x + (ch ? -0.3 : 0.3), r2 = std::max(0.04, double(g.dist) * g.dist + y * y); // (the two tracks, 6 mm apart)
            const float field = g.strength / float(r2 * std::sqrt(r2)), e = 1 - s88m::exp(-0.9f * field * field * slow);
            q.took = std::max(q.took, e);
            if (e < 1e-5f) continue;
            p.pull[ch] = p.pull[ch] * (1 - e) < 1e-5f ? 0.f : p.pull[ch] * (1 - e);
        }
        return;
    }
    if (!tapeLog(g.kind)) return;
    const double turn = g.turn + T.spun[k];
    const Stuff m = stuff(g.kind);
    const float ice = g.kind == TT_ICE ? 1 - 0.94f * T.motion.melt[k] : 1;
    float all = 0, high = 0;
    if (!p.weak[0]) for (int ch = 0; ch < 2; ++ch) p.weak[ch] = uint16_t(std::clamp(std::lround(T.weakness(int(c), ch) * 2000), 1L, 65535L));
    const float grain = T.motion.way > 0 ? 1.f : g.kind == TT_PINE ? 1.8f : g.kind == TT_OAK ? 1.5f : g.kind == TT_BIRCH ? 1.25f : g.kind == TT_IRON ? 1.15f : 1.f; // (run backwards it goes against the grain: the scales of a pine stand up to it, birch only peels)
    const float slick = 1 - 0.7f * float(p.wet) / 65535; // (wet, it slides)
    for (int ch = 0; ch < 2; ++ch) {
        const float weak = m.even + (1 - m.even) * float(p.weak[ch]) / 2000, h = bark(g.kind, turn, ch) * ice, ox = p.ox[ch];
        const float d = std::min(ox, 0.2f * q.press * (0.15f + 0.85f * g.rough) * m.take * grain * h * weak * slick * (0.3f + 2.6f * (1 - m.even) * (1 - ox)));
        high = std::max(high, h);
        if (d > 0) {
            p.ox[ch] = ox - d < 0.004f ? 0.f : ox - d;
            T.gone += ox - p.ox[ch]; T.goneIn[size_t(c / TapeReel::partCells)] += ox - p.ox[ch];
        }
        // what is left is scuffed as well: the top goes a little every lap, before anything has come off
        const float to = p.rough[ch] + d * 9.f + 5.f * q.press * g.rough * m.scuff * std::sqrt(grain) * h * (0.6f + 0.4f * weak) * std::max(0.f, 1 - p.rough[ch] / m.most);
        p.rough[ch] = std::max(p.rough[ch], std::min(std::max(28.f * float(m.take > 0), m.most), to));
        all += d;
    }
    q.took = std::max(all, g.kind == TT_FELT || g.kind == TT_ICE ? 0.02f * q.press : 0.f);
    p.dirt = std::min(1.f, p.dirt + all * 0.35f * m.dirt + (g.kind == TT_FELT ? 0.012f * q.press * g.rough : 0.f));
    p.wet = g.kind == TT_ICE ? up16(p.wet, 0.25f + 0.75f * std::min(1.f, T.motion.melt[k] * 5), 0.7f * q.press * (1 - 0.8f * T.motion.melt[k])) : up16(p.wet, 0, g.kind == TT_FELT ? 0.9f : 0.25f); // (it dries as it goes, and felt takes it up)
    if (g.kind == TT_IRON) { p.print = up16(p.print, 1, 0.16f * q.press * high); for (float& v : p.pull) v *= 1 - 0.012f * q.press; } // (weakly a magnet: it takes a little, and leaves a noise)
    if (g.kind == TT_TIN) p.ripple = up16(p.ripple, 1, 0.22f * q.press * (0.3f + g.rough));
    // the drag of it: the tape creeps a little further at each pass, here forward and there back
    const uint32_t lap_ = uint32_t(T.travel / double(T.n));
    const int knots = std::max(3, int(double(T.n) / (0.55 * sr)));
    p.slip = std::clamp(p.slip + 5.f * T.motion.way * m.creep * q.press * g.rough * roundNoise(T.seed * 17 + lap_ * 3 + uint32_t(k), (double(c) + 0.5) / T.cells, knots), -900.f, 900.f);
}

// a step of what rolls and pulls: where the tape is now at each head and each thing, and what they do to it
void TapeTable::motion(const Ctx& c, const TableSettings& s, double dt, double cm, double song, bool heads, int i) {
    TapeReel& T = *reel;
    TapeMotion& m = T.motion;
    float blow[3] = {};
    if (c.wind) c.wind->at(c.at + uint64_t(i), int(dt * sr + 0.5), blow[0], blow[1], blow[2]);
    m.step({ dt, cm, T.travel / double(T.n), song, c.sps / sr, c.playing, s.hold, T.seed, s.flick, s.flicks, { blow[0], blow[1] }, blow[2] }, s.things, s.path, s.floor);
    const double cmFrames = sr / T.speed; // the frames of a centimetre
    if (m.crumple.k >= 0) { // (what had piled up before the jaws)
        const double at = T.pos - s.things[m.crumple.k].at * double(T.n) + m.shift(s.things[m.crumple.k].at, s.things, s.path) * cmFrames;
        const int from = cellOf(long(wrapped(at, double(T.n))) % T.n), many = std::min(T.cells / 2, int(m.crumple.cm * cmFrames / tapeCell));
        for (int piece = 0; piece < many; ++piece) {
            const float w = unit(hash2(m.crumple.seed, uint32_t(piece / 2)));
            if (w < 0.93f) continue;
            TapeCell& q = touch(int(wrappedI(from + way() * piece, T.cells)));
            q.crease = std::max(q.crease, uint16_t(65535 * std::min(1.f, (0.25f + 0.75f * m.crumple.press) * (0.35f + 0.65f * (w - 0.93f) / 0.07f))));
        }
    }
    glassy = tinny = -1;
    for (int k = 0; k < tapeThings; ++k) {
        const TapeThing& g = s.things[k];
        if (g.kind == TT_NONE || g.kind == TT_POST) continue;
        if (g.kind == TT_ICE && !s.hold) m.melt[k] = std::min(1.f, m.melt[k] + float(dt / (300 - 240 * g.press)));
        if (g.kind == TT_GLASS) glassy = k;
        if (g.kind == TT_TIN) tinny = k;
        Th[k].shift = m.still ? 0.f : float(m.shift(g.at, s.things, s.path) * cmFrames);
    }
    airs = s.path.hungs;
    for (int which = 0; which < s.path.rubs; ++which) { Rb[which].shiftA = m.still ? 0.f : float(m.shift(s.path.rub[which].at, s.things, s.path) * cmFrames); Rb[which].shiftB = m.still ? 0.f : float(m.shift(s.path.rub[which].on, s.things, s.path) * cmFrames); }
    for (int k = 0; k < s.path.mores; ++k) Th[tapeThings + k].shift = m.still ? 0.f : float(m.shift(s.path.more[k].at, s.things, s.path) * cmFrames);
    if (!heads) return;
    const float most = float(cm * dt * cmFrames); // (no head hears the tape run back, or more than twice and a half as fast)
    for (int h = 0; h < tapeHeads; ++h) {
        HeadRt& q = H[h];
        float slack = 0;
        const float to = m.still ? 0.f : float(m.shift(q.at, s.things, s.path, &slack) * cmFrames), was = q.sh[3];
        q.sh[0] = q.sh[1]; q.sh[1] = q.sh[2]; q.sh[2] = was;
        q.sh[3] = q.placed ? was + std::clamp(to - was, way() > 0 ? -0.985f * most : -1.5f * most, way() > 0 ? 1.5f * most : 0.985f * most) : to;
        q.slack += (std::min(1.f, slack / 1.5f) - q.slack) * 0.08f;
    }
    // glass takes hold and lets go hundreds of times a second, by fits: a squeal. Tin's folds go by one after another: a hum
    const double lap_ = T.travel / sr;
    if (glassy >= 0) {
        const TapeThing& g = s.things[glassy];
        const float fit = roundNoise(T.seed + 71, lap_ / 23, 61) + 0.5f * roundNoise(T.seed + 72, lap_ / 7, 53);
        whineTo[0] = s.hold ? 0 : g.press * clamp01(fit * 2.6f - 0.35f);
        whineHz = float(1150 * std::sqrt(std::max(0.05, cm) / 19.05)) * (1 + 0.22f * fit);
    } else whineTo[0] = 0;
    // two stretches pressed hard on each other squeal, by fits, and higher the faster
    chafing = -1; float hard = 0.3f;
    for (int which = 0; which < s.path.rubs; ++which) if (s.path.rub[which].dir < 0 && s.path.rub[which].press > hard) { hard = s.path.rub[which].press; chafing = which; }
    if (chafing >= 0 && !s.hold) {
        const float fit = roundNoise(T.seed + 81, lap_ / 19, 67) + 0.6f * roundNoise(T.seed + 82, lap_ / 5, 41);
        whineTo[2] = (hard - 0.3f) * 1.4f * clamp01(fit * 2.2f - 0.25f) * (m.chafe[chafing].held ? 0.35f : 1.f);
        chafeHz = float(1730 * std::sqrt(std::max(0.05, cm) / 19.05)) * (1 + 0.16f * fit);
    } else whineTo[2] = 0;
    whineTo[1] = tinny >= 0 && !s.hold ? s.things[tinny].press : 0;
    if (cm < 3) for (float& v : whineTo) v *= float(cm / 3); // (hardly moving, nothing squeals)
}

void TapeTable::meet(const TableSettings& s) {
    for (int k = 0; k < s.path.mores; ++k) { ThingRt& q = Th[tapeThings + k]; q.at = s.path.more[k].at; q.press = Th[s.path.more[k].k].press; }
}

// place a of the tape has run over place b of it: each has taken something off the other, and each leaves a trace of its sound
void TapeTable::rubOne(const TableSettings& s, int i, int a, int b) {
    TapeReel& T = *reel;
    const TapePath::Rub& r = s.path.rub[i];
    const float slide = r.dir < 0 ? 1.f : 0.03f, press = r.press * std::min(1.f, r.len / 3), each = press * slide; // (against each other they pass at twice the tape's speed; together, hardly)
    const bool oxide[2] = { r.face == 2, r.face >= 1 };
    TapeCell* const q[2] = { &touch(a), &touch(b) };
    float all = 0;
    for (int e = 0; e < 2; ++e) {
        TapeCell& p = *q[e];
        const float on = oxide[e] ? 1.f : 0.15f; // (on its back it loses little: the backing takes it)
        for (int ch = 0; ch < 2; ++ch) {
            if (!p.weak[ch]) p.weak[ch] = uint16_t(std::clamp(std::lround(T.weakness(e ? b : a, ch) * 2000), 1L, 65535L));
            const float ox = p.ox[ch], d = std::min(ox, 0.024f * each * on * (0.4f + 0.6f * float(p.weak[ch]) / 2000) * (0.5f + 1.5f * (1 - ox)));
            p.ox[ch] = ox - d < 0.004f ? 0.f : ox - d;
            T.gone += ox - p.ox[ch]; T.goneIn[size_t((e ? b : a) / TapeReel::partCells)] += ox - p.ox[ch];
            p.rough[ch] = std::max(p.rough[ch], std::min(9.f, p.rough[ch] + 0.8f * each * on));
            all += d;
        }
    }
    for (TapeCell* p : q) p->dirt = std::min(1.f, p->dirt + 0.3f * all + 0.004f * each);
    Rb[i].took = all + 0.01f * each;
    // the print: what lies against it, at the sound's own pace, as a head there would hear it. Oxide to oxide the most
    const float most = r.face == 2 ? 0.055f : r.face == 1 ? 0.022f : 0.009f;
    if (a == b || (q[0]->rubbed > 64000 && q[1]->rubbed > 64000)) return;
    const long fa = long(a) * tapeCell, fb = long(b) * tapeCell;
    if (std::max(fa, fb) + tapeCell > T.n) return;
    float was[2][tapeCell][2] = {};
    bool any[2] = {};
    for (int e = 0; e < 2; ++e) if (const int16_t* p = T.sound(*q[e], e ? fb : fa)) { any[e] = true; for (int f = 0; f < tapeCell; ++f) for (int ch = 0; ch < 2; ++ch) was[e][f][ch] = p[2 * f + ch] * q[e]->pull[ch] * (1.f / 32767); }
    for (int e = 0; e < 2; ++e) {
        const float more = (65535 - float(q[e]->rubbed)) / 65535 * 0.25f * r.press;
        if (more < 0.002f) continue;
        q[e]->rubbed = uint16_t(std::min(65535.f, q[e]->rubbed + more * 65535));
        if (!any[1 - e]) continue;
        int16_t* const to = write(e ? b : a, e ? fb : fa);
        if (to) for (int f = 0; f < tapeCell; ++f) for (int ch = 0; ch < 2; ++ch) to[2 * f + ch] = q16(ceiling(to[2 * f + ch] * (1.f / 32767) + most * more * was[1 - e][f][ch]), hash2(uint32_t(2 * ((e ? fb : fa) + f) + ch), T.seed + 77));
    }
}

void TapeTable::rubbed(const TableSettings& s, bool wears) {
    TapeReel& T = *reel;
    for (int i = 0; i < s.path.rubs; ++i) {
        const TapePath::Rub& r = s.path.rub[i];
        RubRt& q = Rb[i];
        const long a = cellOf(long(wrapped(T.pos - r.at * double(T.n) + q.shiftA, double(T.n))) % T.n);
        if (a == q.a) continue;
        const long b = cellOf(long(wrapped(T.pos - r.on * double(T.n) + q.shiftB, double(T.n))) % T.n);
        if (!wears) q.took = 0;
        else if (q.a >= 0) {
            long d = a - q.a; if (d > T.cells / 2) d -= T.cells; else if (d < -T.cells / 2) d += T.cells;
            const int w = way(); d *= w;
            if (d < 0 && d >= -8) continue; // (shaken back a little, it has not gone by again)
            if (d <= 8) for (long j = 1; j <= d; ++j) rubOne(s, i, int(wrappedI(q.a + w * j, T.cells)), int(wrappedI(b + w * (j - d), T.cells)));
        }
        q.a = a; q.b = b;
    }
    for (int i = s.path.rubs; i < tapeRubs; ++i) Rb[i] = RubRt {};
}

void TapeTable::jump(double to) {
    TapeReel& T = *reel;
    for (auto& h : H) loose(h, T.pos - h.at * double(T.n) + h.sh[2]);
    T.pos = wrapped(to, double(T.n));
    for (auto& t : Th) t.cell = -1;
    for (bool& k : stoodOk) k = false;
}

// the capture starts at sample i: at the place the first playing head stands on, so what is played in time is heard back in time
void TapeTable::begin(int i, const TableSettings& s) {
    if (next) take(next);
    TapeReel& T = *reel;
    T.newAt = ++T.epoch; T.lazy = 0; T.gone = 0; std::fill(T.goneIn.begin(), T.goneIn.end(), 0.f);
    T.n = T.whole; T.cells = TapeReel::cellsOf(T.n); T.steps = T.wholeSteps > 0 ? T.wholeSteps : T.steps; T.phase = 0;
    T.full = false; T.travel = 0; T.seed = s.seed;
    for (double& v : T.spun) v = 0;
    for (double& v : T.swung) v = 0;
    T.motion.start(s.things);
    state = TS_REC;
    recFrom = i; recLeft = T.n;
    dub = false; dubGain = 0;
    edgeLeft = double(T.n) + 4;
}

void TapeTable::past(const TableSettings& s, int k, bool wears, bool stands) {
    TapeReel& T = *reel;
    ThingRt& q = Th[k];
    const long at = cellOf(long(wrapped(T.pos - q.at * double(T.n) + q.shift, double(T.n))) % T.n);
    if (at == q.cell) return;
    if (wears && q.cell >= 0) {
        long d = at - q.cell;
        if (d > T.cells / 2) d -= T.cells; else if (d < -T.cells / 2) d += T.cells;
        if (std::labs(d) <= 8) for (long j = d > 0 ? 1 : -1; d != 0; d += d > 0 ? -1 : 1, j += j > 0 ? 1 : -1) wear(s, k, wrappedI(q.cell + j, T.cells));
    } else if (!stands) q.took = 0;
    q.cell = at;
}

// how far a log turns or a magnet swings in a sample, in turns: by its own seconds, or so many sixteenths of the song each
double TapeTable::turnsOf(const TapeThing& g, double sps_) const {
    if (g.every > 0) return (g.kind != TT_MAGNET && g.spin < 0 ? -1 : 1) / (g.every * std::max(1., sps_));
    return g.kind == TT_MAGNET ? 1 / (std::max(0.05f, g.period) * sr) : g.spin / 60 / sr;
}

// LATER, when no head writes: only bark and magnets change the tape, so they alone are run, place by place, with their own
// motors and swings as they would have been
void TapeTable::later(const TableSettings& s, long frames, double r) {
    TapeReel& T = *reel;
    motor = sense = s.back ? -1 : 1; about = false; turned(s, sense);
    while (frames > 0 && ahead > 0) {
        const double step = std::min({ double(tapeCell), double(frames), ahead });
        frames -= long(std::ceil(step)); ahead -= step;
        Ctx q; q.sr = sr; q.sps = sps;
        motion(q, s, step / (r * sr), r * T.speed, 0, false);
        T.pos = wrapped(T.pos + way() * step, double(T.n)); T.travel += step;
        for (int k = 0; k < tapeThings; ++k) {
            const TapeThing& g = s.things[k];
            if (g.kind < TT_PINE || g.kind > TT_MAGNET) continue;
            Th[k].at = g.at; Th[k].press = g.press;
            if (!s.hold) {
                const double secs = step / (r * sr);
                double& v = g.kind == TT_MAGNET ? T.swung[k] : T.spun[k]; v = wrapped(v + turnsOf(g, sps) * secs * sr, 1);
            }
            if (!tapeLog(g.kind) || (!s.path.over[k] && !g.off)) past(s, k, !s.hold, true);
        }
        rubbed(s, !s.hold);
        meet(s);
        for (int k = 0; k < s.path.mores; ++k) past(s, tapeThings + k, !s.hold, true);
    }
}

void TapeTable::play(const Ctx& c, const TableSettings& s, float* outL, float* outR) {
    sps = c.sps;
    walk.begin(s.walk.get(), c.playing, c.p0, c.sps, c.n, s.run && s.on && s.always);
    struct After { TapeWalk& w; ~After() { w.end(); } } after_ { walk };
    if (ahead > 0 && reel && state == TS_PLAY) { // the laps go by: silent, and as fast as there is time for
        aired = false;
        const double n = double(reel->n), steps = reel->steps > 0 ? reel->steps : std::max(1.0, std::round(n / (16 * c.sps))) * 16;
        const double r = std::max(1e-3, s.bars ? n / (steps * c.sps) : double(s.speed) / reel->speed);
        bool writes = false;
        for (const auto& h : s.heads) writes |= (h.kind == TH_REC || h.kind == TH_ERASE) && h.level > 0;
        for (const auto& h : H) writes |= h.works.writes();
        if (!writes) later(s, long(hurry) * c.n, r);
        else {
            Ctx q = c; q.playing = false;
            TableSettings on = s; on.on = on.run = on.always = true; on.armAt = -1;
            for (int k = 0; k < blocks && ahead > 0; ++k) {
                const double was = reel->travel;
                std::fill(off.begin(), off.end(), 0.f);
                turn(q, on, off.data(), off.data() + maxBlock, false);
                put(q, on, none.data(), none.data());
                ahead -= std::max(1e-3, reel->travel - was);
            }
        }
        wasPlaying = c.playing; aligned = false;
        for (auto& h : H) h.pk = 0;
        if (ahead <= 0) { ahead = 0; dip = fadeN / 2; for (auto& h : H) { h.now = Reader {}; h.fade = 0; h.run = 0; h.moved = false; } for (bool& k : stoodOk) k = false; }
        passed = true;
        breathe(c, s, false, outL, outR); // (what goes by unheard is not played into the air)
        return;
    }
    if (s.night.on) {
        if (s.night.stay && !night.manualActive() && !night.knocking()) {
            // With stay on and no manual action, run the exact untouched TapeTable path (zero effect).
            std::fill_n(knockBuf.data(), c.n, 0.f);
            std::fill_n(levelBuf.data(), c.n, level);
            std::fill_n(travelBuf.data(), c.n, reel ? reel->travel : 0.0);
            aired = false;
            TableSettings quiet = s;
            quiet.night.on = false;
            turn(c, quiet, outL, outR, true, 0, c.playing && !wasPlaying);
            breathe(c, quiet, reel != nullptr && s.on, outL, outR, 0);
            night.snapshot(s.night, s.walk.get(), s.air, c.playing ? c.p0 + double(c.n) / std::max(1e-9, c.sps) : -1.0);
            return;
        }
        const bool started = c.playing && !wasPlaying;
        if (started && c.p0 <= 1e-4 && c.playing) {
            night.reset(true);
            nightWound = false;
            nightSample = 0; nightP0 = c.p0; nightClock = true;
            air.reset();
            walk.resetGrid();
            motor = 1.0; aligned = false; level = s.on ? s.level : 0.f;
            stepAt = 0; whineAt = chafeAt = 0; whine[0] = whine[1] = whine[2] = 0;
            dc[0][0] = dc[0][1] = dc[1][0] = dc[1][1] = 0.f;
            inWas[0] = inWas[1] = 0.f;
            for (int h = 0; h < tapeHeads; ++h) {
                H[h].now = Reader {}; H[h].old = Reader {}; H[h].fade = 0; H[h].run = 0;
                H[h].passed = -1;
                H[h].up = 1.f; H[h].moves = 1.f; H[h].moved = false; stoodOk[h] = false;
                const TapeHead& g = s.heads[h];
                H[h].gl = g.kind == TH_PLAY ? g.level : g.kind == TH_LOSS ? 4 * g.level : 0.f;
                H[h].gr = g.pan;
                H[h].rec = (g.kind == TH_REC || g.kind == TH_ERASE) ? g.level : 0.f;
            }
            if (reel) {
                reel->travel = 0; reel->pos = 0; reel->phase = 0;
                reel->motion.start(s.things);
                if (reel->made.load() == 0) {
                    ++reel->epoch; reel->lazy = 0; reel->gone = 0;
                    for (int h = 0; h < tapeHeads; ++h) {
                        H[h].works.clean();
                        H[h].works.prepare(sr, 88 + uint32_t(h));
                        reel->caked[h][0] = reel->caked[h][1] = 0;
                    }
                }
            }
        } else if (c.playing) {
            const double expect = nightP0 + double(nightSample) / std::max(1e-9, c.sps);
            if (!nightClock || std::fabs(c.p0 - expect) > 0.01) {
                nightP0 = c.p0; nightSample = 0; nightClock = true;
            }
        } else {
            nightClock = false;
        }
        std::fill_n(airL.data(), c.n, 0.f);
        std::fill_n(airR.data(), c.n, 0.f);
        std::fill_n(knockBuf.data(), c.n, 0.f);
        std::fill_n(levelBuf.data(), c.n, level);
        std::fill_n(travelBuf.data(), c.n, reel ? reel->travel : 0.0);
        aired = false;
        int done = 0;
        while (done < c.n) {
            const int rem = TapeNight::grid - int((walk.samples() + uint32_t(done)) % TapeNight::grid);
            const int m = std::min(c.n - done, rem);
            Ctx sc = c;
            sc.n = m;
            if (c.playing) sc.p0 = nightClock ? (nightP0 + double(nightSample + uint64_t(done)) / c.sps) : (c.p0 + double(done) / c.sps);
            turn(sc, s, outL + done, outR + done, true, done, started && done == 0);
            breathe(sc, s, reel != nullptr && s.on, outL + done, outR + done, done);
            const bool airOn = reel != nullptr && s.on && s.air.any();
            for (int i = 0; i < m; ++i) {
                night.observeAir(s.night, airOn ? air.spk0[size_t(i)] : 0.f,
                                 airOn ? air.L[size_t(i)] : 0.f, airOn ? air.R[size_t(i)] : 0.f);
            }
            done += m;
            if (((walk.samples() + uint32_t(done)) % TapeNight::grid) == 0) {
                night.tickGrid(s.night, lastNightIn);
                if (night.out().cleanHeads) {
                    for (int h = 0; h < tapeHeads; ++h)
                        if (s.heads[h].kind == TH_PLAY) H[h].works.clean();
                }
            }
        }
        if (c.playing && nightClock) nightSample += uint64_t(c.n);
        wasPlaying = c.playing;
        night.snapshot(s.night, s.walk.get(), s.air);
        return;
    }
    std::fill_n(knockBuf.data(), c.n, 0.f);
    std::fill_n(levelBuf.data(), c.n, level);
    std::fill_n(travelBuf.data(), c.n, reel ? reel->travel : 0.0);
    aired = false;
    turn(c, s, outL, outR, true, 0, c.playing && !wasPlaying);
    breathe(c, s, reel != nullptr && s.on, outL, outR, 0);
    night.snapshot(s.night, s.walk.get(), s.air);
}

// the speakers play what the heads hear; the microphones hear them, for put() and for the ear
void TapeTable::breathe(const Ctx& c, const TableSettings& s, bool on, float* outL, float* outR, int sliceOff) {
    if (!s.air.any() && !air.busy()) return;
    air.run(c.n, s.air, on, on ? fbL.data() + sliceOff : none.data(), on ? fbR.data() + sliceOff : none.data(),
            &walk, s.night.on ? &night : nullptr, s.walk.get(), sliceOff);
    if (!air.busy()) return;
    aired = aired || on;
    if (on) {
        std::copy_n(air.L.data(), c.n, airL.data() + sliceOff);
        std::copy_n(air.R.data(), c.n, airR.data() + sliceOff);
    }
    for (int i = 0; i < c.n; ++i) {
        const float lv = levelBuf[size_t(sliceOff + i)];
        outL[i] += air.hearL[size_t(i)] * lv;
        outR[i] += air.hearR[size_t(i)] * lv;
    }
}

void TapeTable::record(const Ctx& c, const TableSettings& s, const float* inL, const float* inR) {
    if (passed) { // (the input is still listened to: the next take's splice)
        passed = false;
        for (int i = 0; i < c.n; ++i, ++ringAt) { ring[size_t((ringAt % pre) * 2)] = inL ? inL[i] : 0.f; ring[size_t((ringAt % pre) * 2 + 1)] = inR ? inR[i] : inL ? inL[i] : 0.f; }
        return;
    }
    put(c, s, inL, inR);
}

// the head a loss head listens back to: the nearest playing one the tape passes before it, whichever way it runs
void TapeTable::listen(const TableSettings& s) {
    const int w = way(), was = listens;
    listens = -1;
    for (int h = 0; h < tapeHeads && listens < 0; ++h) if (s.heads[h].kind == TH_LOSS) {
        double best = 2;
        for (int o = 0; o < tapeHeads; ++o) if (s.heads[o].kind == TH_PLAY) {
            const double d = wrapped(w * (double(s.heads[h].at) - s.heads[o].at), 1);
            if (d > 1e-9 && d < best) { best = d; listens = o; }
        }
    }
    if (listens >= 0 && listens != was) H[listens].run = 0;
    if (listens >= 0 && reel) {
        double far = 0;
        for (const auto& h : s.heads) if (h.kind == TH_LOSS) far = std::max(far, wrapped(w * (h.at - s.heads[listens].at), 1));
        keepsHeard = std::min(reel->n, long(far * double(reel->n)) + 2 * margin + (s.path.lines > 0 ? long(48 * sr / reel->speed) : 0));
    } else {
        keepsHeard = reel ? reel->n : 0;
        if (reel) for (auto& p : reel->heard) if (p) { reel->rest(p); p = nullptr; }
    }
}

void TapeTable::turned(const TableSettings& s, int to) {
    if (to == way()) return;
    reel->motion.turn(float(to));
    for (auto& h : H) h.run = 0;
    listen(s);
}

// The motor runs it at its speed (r0 frames a sample), stops it, starts it, and turns it about: slower, through nothing, and up
// again the other way. A hand on the tape takes it from the motor. In bars it comes up to speed just so quickly that it lies on
// a beat of the song when it gets there: turned back, what was played on a beat is heard on one.
double TapeTable::drive(const Ctx& c, const TableSettings& s, int i, double r0, double steps, bool turning, bool capturing) {
    TapeReel& T = *reel;
    const int dir = s.back && !capturing ? -1 : 1;
    if (capturing) { hand = letgo = about = settle = false; sense = 1; motor = 1; return r0; }
    if (hand) {
        const double far = handLeft / (0.05 * sr * r0);
        motor += (std::clamp(far, -6., 6.) - motor) / (0.012 * sr);
        handLeft -= motor * r0;
        if (letgo && std::fabs(handLeft) < 0.02 * sr) { hand = letgo = false; handLeft = 0; sense = dir; about = true; crossed = false; }
        return motor * r0;
    }
    const bool beats = s.bars && c.playing;
    if (dir != sense) { sense = dir; about = turning && std::fabs(motor) > 1e-3; crossed = false; settle = false; }
    if (!turning) about = settle = false;
    if (about) {
        double on = motor * dir;
        if (on >= 0 && on < 0.5 && !crossed) {
            crossed = true;
            double wait = 0.24 * sr;
            if (beats) {
                const int lead = first(s);
                const double n = double(T.n), song = (c.p0 + double(i) / c.sps) * n / steps * dir, off_ = T.pos - (lead >= 0 ? s.heads[lead].at : 0.) * n - song;
                double beat = 4 * n / steps; if (beat / r0 > 0.7 * sr) beat /= 2;
                wait = wrapped(dir * off_, beat) / r0 / (1 - on); while (wait < 0.12 * sr) wait += beat / r0 / (1 - on);
            }
            gather = 1 / (2 * wait); gone = 0; rose = on; // (an even climb loses half its time)
        }
        if (crossed) { gone = std::min(1., gone + gather); on = rose + (1 - rose) * gone * gone * (3 - 2 * gone); }
        else on += ((on < 0 ? 1. : 0.) - on) / (0.2 * sr); // (pulled on faster than its motor, it slows first)
        if (crossed && gone >= 1) { on = 1; about = false; settle = beats; }
        motor = on * dir;
        return motor * r0;
    }
    if (beats && turning) motor = dir;
    else { const double to = turning ? dir : 0; motor += (to - motor) / (0.16 * sr); if (std::fabs(motor - to) < 1e-3) motor = to; }
    return motor * r0;
}

void TapeTable::turn(const Ctx& c, const TableSettings& s, float* outL, float* outR, bool heard, int sliceOff, bool startedBlock) {
    if (sliceOff == 0) recFrom = -1;
    std::fill_n(fbL.data() + sliceOff, c.n, 0.f);
    std::fill_n(fbR.data() + sliceOff, c.n, 0.f);
    const bool started = sliceOff == 0 ? (startedBlock || (c.playing && !wasPlaying)) : false;
    if (!s.night.on) wasPlaying = c.playing;
    // the next bar line, for a take waiting; the song's own take
    int startAt = -1;
    const auto sampleOf = [&](double p) { const double d = (p - c.p0) * c.sps; return int(std::ceil(std::fabs(d - std::round(d)) < 1e-4 ? std::round(d) : d)); };
    if (state == TS_ARMED && next) startAt = c.playing && s.bars ? sampleOf(std::ceil(c.p0 / 16 - 1e-9) * 16) : 0;
    else if (s.armAt >= 0 && reel && c.playing && state != TS_REC) { const int q = sampleOf(s.armAt); if (q >= 0) startAt = q; }
    if (!reel && startAt < 0) return;
    if (!reel && startAt >= c.n) return;
    const float lp5 = 1 - s88m::exp(-1.f / float(0.005 * sr)), glide = 1 - s88m::exp(-1.f / float(0.12 * sr));
    float pk[tapeHeads] = {}, all = 0;
    long capEnd = state == TS_REC ? (recFrom >= 0 ? recLeft - std::max(0, sliceOff - recFrom) : recLeft - sliceOff) : c.n + 1;
    const int lead = first(s);
    if (ways.size() < size_t(sliceOff + c.n)) return;
    listen(s);
    if (sliceOff == 0) for (int h = 0; h < tapeHeads; ++h) H[h].pk *= 0.9f;
    if (reel) for (int h = 0; h < tapeHeads; ++h) {
        const TapeHead& g = s.heads[h];
        TapeHeadSet hs = g.kind == TH_LOSS || g.kind == TH_OFF ? TapeHeadSet {} : g.set;
        if (s.night.on && (!s.night.stay || night.manualActive()) && g.kind == TH_PLAY) hs.dirt *= night.out().dirtScale;
        H[h].works.begin(hs, g.kind == TH_REC ? TW_REC : g.kind == TH_ERASE ? TW_ERASE : TW_PLAY, reel->speed * 1e4 / sr, reel->tilted && g.kind == TH_PLAY);
        reel->caked[h][0] = H[h].works.caked(0); reel->caked[h][1] = H[h].works.caked(1);
    }
    const bool turning = s.run && s.on && (s.always || c.playing);
    for (int i = 0; i < c.n; ++i) {
        const int gi = sliceOff + i;
        if (walk.wheels() ? gi == 0 || walk.due(gi) : gi == 0) walk.headsAt(gi, away); // (a wheel that walks moves the heads along the tape)
        if (i == startAt) { begin(gi, s); capEnd = i + recLeft; }
        if (!reel) continue;
        TapeReel& T = *reel;
        const double n = double(T.n);
        const bool capturing = state == TS_REC && i < capEnd;
        // ---- the motor
        const double steps = T.steps > 0 ? T.steps : std::max(1.0, std::round(n / (16 * c.sps))) * 16;
        double r = s.bars ? n / (steps * c.sps) : double(s.speed) / T.speed;
        if (capturing && !s.bars) r = 1;
        if (started && i == 0) about = settle = false;
        r = drive(c, s, i, r, steps, turning, capturing);
        const double windPull = (s.night.on && !capturing) ? double(night.out().speedPull) : 0.0;
        if (windPull > 1e-6) { r *= (1.0 + windPull); nightWound = true; }
        else if (nightWound) { nightWound = false; rephase = true; }
        if (r != 0) turned(s, r < 0 ? -1 : 1);
        ways[size_t(gi)] = int8_t(way());
        const bool locked = s.bars && c.playing && (turning || capturing) && !about && !hand && windPull <= 1e-6;
        const bool moved = r != 0;
        if (locked) {
            const double stepNow = (s.night.on && nightClock) ? (nightP0 + double(nightSample + uint64_t(gi)) / c.sps) : (c.p0 + double(i) / c.sps);
            const double song = stepNow * n / steps * (capturing ? 1 : sense);
            if (settle) { // (it has turned about, and lies on a beat again: the song has it from here)
                settle = false; aligned = true;
                const double beat = 2 * n / steps, lies = (lead >= 0 ? s.heads[lead].at : 0.) * n, off_ = T.pos + r - lies - song;
                T.phase = wrapped(std::round(off_ / beat) * beat + lies, n);
            }
            if (rephase) { rephase = false; T.phase = wrapped(T.pos + r - song, n); aligned = true; }
            const double to = wrapped(song + T.phase, n), e = nearer(to - (T.pos + r), n);
            if (!aligned || (started && i == 0) || std::fabs(e) > 200) { jump(to); aligned = true; }
            else T.pos = wrapped(T.pos + r + std::clamp(e * 0.01, -0.02, 0.02), n);
        } else { aligned = false; if (moved) T.pos = wrapped(T.pos + r, n); }
        rate = r;
        if (T.full || (state == TS_REC && !capturing)) T.travel += std::fabs(r);
        travelBuf[size_t(gi)] = T.travel;
        if (capturing && gi == recFrom) { // (the recording's first frame is the tape's: the tape is put on so)
            const double to = wrapped((lead >= 0 ? s.heads[lead].at : 0.) * n, n);
            T.phase = wrapped(T.phase + to - T.pos, n); T.pos = to; recPlace = 0;
            for (int k = 0; k < tapeThings; ++k) Th[k].cell = -1;
        }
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
                if (a == TA_RESTART) { ++T.epoch; T.lazy = 2; T.gone = 0; T.travel = 0; for (double& v : T.spun) v = 0; T.motion.start(s.things); night.reset(); nightWound = false; }
                if (a == TA_LENGTH) { // (the pages past its end stay where they are: made longer again, it has them back)
                    const double was = n, is = double(T.nextN);
                    T.travel *= is / was; T.n = T.nextN; T.cells = TapeReel::cellsOf(T.n); T.steps = T.nextSteps;
                    if (T.pos >= is) T.pos = wrapped(T.pos, is);
                    T.gone = 0; for (int k = 0; k <= (T.cells - 1) / TapeReel::partCells; ++k) T.gone += T.goneIn[size_t(k)];
                    rephase = true; aligned = false;
                    for (auto& t : Th) t.cell = -1;
                    for (bool& k : stoodOk) k = false;
                }
                if (a == TA_LATER) ahead = lateFrom = laterLaps * n;
                for (auto& h : H) { h.now = Reader {}; h.fade = 0; h.run = 0; }
                if (a == TA_LENGTH) continue;
            }
        }
        if (ahead > 0 && heard) { ++dip; continue; } // (until the next block: play)
        // ---- the things in its path
        const bool wears = !s.hold && !capturing && moved && state != TS_EMPTY;
        const bool turns = moved && !capturing && T.full && state == TS_PLAY;
        if (turns && --stepAt <= 0) { stepAt = every; motion(c, s, every / sr, std::fabs(r) * T.speed, c.p0 + double(i) / c.sps, true, i); }
        const float part = turns ? 1 - float(stepAt - 1) / every : 1;
        if (turns) {
            for (int k = 0; k < 3; ++k) whine[k] += (whineTo[k] - whine[k]) * lp5 * (k == 2 ? 0.6f : 0.2f);
            chafeAt += chafeHz / sr; chafeAt -= std::floor(chafeAt);
            whineAt += whineHz / sr; whineAt -= std::floor(whineAt);
        }
        for (int k = 0; k < tapeThings; ++k) {
            const TapeThing& g = s.things[k];
            ThingRt& q = Th[k];
            if (g.kind < TT_PINE || g.kind > TT_MAGNET) { q.placed = false; continue; }
            if (!q.placed || std::fabs(nearer(g.at - q.at, 1)) * n > sr) { q.placed = true; q.at = g.at; q.press = g.press; q.cell = -1; } // (carried far, it is put down there)
            q.at = wrapped(q.at + nearer(g.at - q.at, 1) * glide, 1);
            q.press += (g.press - q.press) * glide;
            if (!capturing && s.on && !s.hold) { // (held, the logs and the magnets rest too)
                double& v = g.kind == TT_MAGNET ? T.swung[k] : T.spun[k]; const double by = turnsOf(g, c.sps);
                v += by;
                if (g.every > 0 && c.playing) v += nearer((by < 0 ? -1 : 1) * (c.p0 + double(i) / c.sps) / g.every - v, 1) * 2e-4; // (in time: it comes to where the song has it, and never drifts)
                v = wrapped(v, 1);
            }
            if (tapeLog(g.kind) && (s.path.over[k] || g.off)) { q.cell = -1; q.took = 0; continue; } // (the tape does not come to it, or lies on other tape there)
            past(s, k, wears, false);
        }
        if (s.path.rubs || Rb[0].a >= 0) rubbed(s, wears);
        if (s.path.mores) { meet(s); for (int k = 0; k < s.path.mores; ++k) past(s, tapeThings + k, wears, false); }
        // ---- the heads
        float sl = 0, sr2 = 0;
        const bool edge = edgeLeft > 0;
        if (edge) edgeLeft -= 1;
        const double most = 2 / n;
        float headAbs[tapeHeads] = {};
        double playPhase = T.pos / n;
        for (int h = 0; h < tapeHeads; ++h) {
            TapeHead g = s.heads[h];
            if (away[h] != 0) g.at = wrapped(g.at + away[h], 1);
            if (s.night.on && night.out().headShift[h] != 0.f) g.at = wrapped(g.at + night.out().headShift[h], 1);
            HeadRt& q = H[h];
            const bool plays = g.kind == TH_PLAY || g.kind == TH_LOSS;
            if (!q.placed || g.kind == TH_OFF) { q.placed = true; q.at = g.at; if (g.kind == TH_OFF) { q.now.base = -1; q.gl = q.gr = 0; q.fade = 0; stoodOk[h] = false; continue; } }
            double d = nearer(g.at - q.at, 1);
            if (std::fabs(d) * n > 0.75 * sr && q.fade == 0) { // (carried far along the tape, it does not read all that lies between)
                loose(q, T.pos - q.at * n + q.sh[2]); q.at = g.at; d = 0; q.moved = false; stoodOk[h] = false;
            }
            q.at = std::fabs(d) * n < 0.01 ? double(g.at) : wrapped(q.at + std::clamp(d * glide, -most, most), 1); // (moved by hand, it reads faster or slower on the way)
            double on = 0; // how far on the tape is here (between the motion's last steps but one)
            float near1 = 0, near2 = 0, near3 = 0;
            if (T.full && !capturing) {
                const float *v = q.sh, x = part;
                on = v[1] + 0.5f * x * (v[2] - v[0] + x * (2 * v[0] - 5 * v[1] + 4 * v[2] - v[3] + x * (3 * (v[1] - v[2]) + v[3] - v[0])));
                if (whine[0] > 1e-4f && glassy >= 0) { near1 = whine[0] * std::max(0.3f, 1 - float(std::fabs(nearer(s.things[glassy].at - q.at, 1))) * s.path.length / 150); on += near1 * 2.4f * s88m::sin(PI2 * whineAt); }
                if (whine[1] > 1e-4f && tinny >= 0) { near2 = whine[1] * std::max(0.3f, 1 - float(std::fabs(nearer(s.things[tinny].at - q.at, 1))) * s.path.length / 150); on += near2 * 2.2f * s88m::sin(PI2 * T.travel / (WAVE * sr / T.speed)); }
                if (whine[2] > 1e-4f && chafing >= 0 && chafing < s.path.rubs) { const auto& e = s.path.rub[chafing]; near3 = whine[2] * std::max(0.3f, 1 - float(std::min(std::fabs(nearer(e.at - q.at, 1)), std::fabs(nearer(e.on - q.at, 1)))) * s.path.length / 150); on += near3 * 1.6f * s88m::sin(PI2 * chafeAt); }
            }
            const double u = wrapped(T.pos - q.at * n + on, n);
            stood[h][size_t(gi)] = u;
            if (h == lead) playPhase = u / n;
            if (moved && !s.hold) {
                const int c_ = cellOf(long(u) % T.n);
                if (c_ != q.passed) {
                    q.passed = c_;
                    if (g.set.cakes > 0) {
                        float dirt = touch(c_).dirt;
                        if (s.night.on && !s.night.stay && g.kind == TH_PLAY && q.pk > 0.015f) dirt = std::max(dirt, 0.35f);
                        q.works.pass(dirt);
                    }
                }
            }
            if (!q.works.good()) q.works.step(q.moved ? nearer(u - q.was, n) : r, T.travel);
            const float headLvl = (g.kind == TH_LOSS && s.night.on) ? std::max(g.level, night.out().lossLevel) : g.level;
            const float want = g.kind == TH_LOSS ? 4 * headLvl : plays ? headLvl : 0, p = g.pan; // (what is lost in a pass is small: 12 dB more of it)
            q.gl += (want - q.gl) * lp5;
            q.gr += (p - q.gr) * lp5;
            if (!plays || (state == TS_EMPTY && s.armAt < 0)) { q.now.base = -1; continue; }
            // a head that stands on the log is lifted by it
            float lift = 0;
            for (int k = 0; k < tapeThings; ++k) if (tapeLog(s.things[k].kind) && !s.hold) {
                const float near_ = 1 - float(std::fabs(nearer(Th[k].at - q.at, 1)) * n / (0.12 * sr));
                if (near_ > 0) lift = std::max(lift, near_ * 14 * Th[k].press * bark(s.things[k].kind, s.things[k].turn + T.spun[k], 0));
            }
            q.lift += (lift - q.lift) * lp5;
            const long was = q.now.base;
            float l = 0, rr = 0;
            readAt(h, q.now, u + slipAt(u) + (q.works.good() ? 0 : q.works.stir()), s, listens, false, l, rr);
            if (edge && was >= 0 && was != q.now.base) { const long k = q.now.base; if (k <= 2 || k >= T.n - 2) q.up = 0; } // (the recording's first edge: up from nothing)
            if (q.fade > 0) {
                float ol = 0, or_ = 0;
                if (g.kind == TH_PLAY) { q.oldU += r; const double v = wrapped(q.oldU, n); readAt(h, q.old, v + slipAt(v), s, listens, true, ol, or_); }
                const float w = ease(float(q.fade--) / float(fadeN));
                l += (ol - l) * w; rr += (or_ - rr) * w;
            }
            if (q.up < 1) q.up = std::min(1.f, q.up + 1.f / float(fadeN));
            // (a head hears the tape move, not the tape: standing still it is silent)
            const float go = std::min(1.f, float(std::fabs(i || q.moved ? nearer(u - q.was, n) : r)) * 6);
            q.was = u; q.moved = true;
            if (g.kind == TH_PLAY && T.full && !capturing) { // (a loss head hears only the tape, so it is silent with nothing lost)
                const TapeMotion& m = T.motion;
                if (q.slack > 0.01f || q.thin > 0) { // slack tape stands off the head
                    q.thin = q.slack > 0.01f ? 1.f : std::max(0.f, q.thin - lp5);
                    const float a = float(1 - s88m::exp(-float(PI2) * 0.055f * T.speed * 1e4f / (0.3f + 7 * q.slack) / float(sr)));
                    q.lp[0] += (l - q.lp[0]) * a; q.lp[1] += (rr - q.lp[1]) * a;
                    l += (q.lp[0] - l) * q.thin; rr += (q.lp[1] - rr) * q.thin;
                } else { q.lp[0] = l; q.lp[1] = rr; }
                const float blow = m.thump + m.tick;
                float air_ = blow;
                if (near1 > 0) air_ = float(air_ + near1 * 0.26f * (s88m::sin(PI2 * whineAt) + 0.35f * s88m::sin(2 * PI2 * whineAt)));
                if (near2 > 0) { const double w = PI2 * T.travel / (WAVE * sr / T.speed); air_ += near2 * 0.036f * float(s88m::sin(w) + 0.7 * s88m::sin(2 * w) + 0.4 * s88m::sin(3 * w)); }
                if (near3 > 0) air_ = float(air_ + near3 * 0.17f * (s88m::sin(PI2 * chafeAt) + 0.5f * s88m::sin(2 * PI2 * chafeAt) + 0.25f * s88m::sin(3 * PI2 * chafeAt)));
                l += air_; rr += air_;
            }
            q.moves += ((q.fade > 0 ? 1.f : go) - q.moves) * lp5;
            if (!q.works.good()) { l *= q.moves; rr *= q.moves; q.works.hear(l, rr); }
            const float a = q.gl * ease(q.up) * down * (q.works.good() ? q.moves : 1.f);
            l *= a; rr *= a;
            const float pan = q.gr;
            if (pan < 0) { l = l * (1 + 0.3f * pan) - rr * 0.7f * pan; rr *= 1 + pan; }
            else if (pan > 0) { rr = rr * (1 - 0.3f * pan) + l * 0.7f * pan; l *= 1 - pan; }
            const float hpRaw = std::max(std::fabs(l), std::fabs(rr));
            headAbs[h] = hpRaw;
            if (s.night.on && g.kind == TH_PLAY) {
                const float mg = night.mothGain(u / n, h, s.night);
                l *= mg; rr *= mg;
            }
            const float hp = std::max(std::fabs(l), std::fabs(rr));
            pk[h] = std::max(pk[h], hp);
            sl += l; sr2 += rr;
        }
        if (s.night.on) {
            const float kn = night.knockSample();
            knockBuf[size_t(gi)] = kn;
            const bool softCap = !s.night.stay || night.manualActive() || kn != 0.f;
            if (softCap) { sl = ceiling(sl); sr2 = ceiling(sr2); }
            level += ((s.on ? s.level : 0) - level) * lp5;
            levelBuf[size_t(gi)] = level;
            fbL[size_t(gi)] = sl; fbR[size_t(gi)] = sr2;
            const float dl = softCap ? ceiling((sl + kn * 0.58f) * level) : sl * level;
            const float dr = softCap ? ceiling((sr2 + kn * 0.58f) * level) : sr2 * level;
            outL[i] += dl; outR[i] += dr;
            all = std::max(all, std::max(std::fabs(dl), std::fabs(dr)));
            float maxCake = 0.f, maxDirt = 0.f;
            for (int h = 0; h < tapeHeads; ++h) {
                lastNightIn.headAbs[h] = headAbs[h];
                lastNightIn.headKind[h] = s.heads[h].kind;
                if (s.heads[h].kind == TH_PLAY) {
                    maxCake = std::max(maxCake, std::max(H[h].works.caked(0), H[h].works.caked(1)));
                    maxDirt = std::max(maxDirt, s.heads[h].set.dirt);
                }
            }
            lastNightIn.playing = c.playing;
            lastNightIn.step = c.playing ? (nightClock ? (nightP0 + double(nightSample + uint64_t(gi)) / c.sps) : (c.p0 + double(i) / c.sps)) : 0.0;
            lastNightIn.sps = c.sps;
            lastNightIn.lapSteps = steps;
            lastNightIn.posFrac = T.pos / n;
            lastNightIn.playPhase = playPhase;
            lastNightIn.way = way();
            lastNightIn.travelDelta = (T.full && !capturing) ? std::fabs(r) / n : 0.0;
            lastNightIn.speed = T.speed;
            lastNightIn.left = float(1.0 - T.gone / (2.0 * T.cells));
            lastNightIn.fbPeak = std::max(0.5f * (std::fabs(sl) + std::fabs(sr2)), std::fabs(kn));
            lastNightIn.playCaked = maxCake;
            lastNightIn.playDirt = maxDirt;
            lastNightIn.hasAir = s.air.any();
            lastNightIn.airAmp = s.air.amp;
            if (s.air.mics[0].on) { lastNightIn.baseMicX = s.air.mics[0].x; lastNightIn.baseMicY = s.air.mics[0].y; }
            if (s.air.speakers[0].on) { lastNightIn.baseSpkX = s.air.speakers[0].x; lastNightIn.baseSpkY = s.air.speakers[0].y; lastNightIn.baseSpkTurn = s.air.speakers[0].turn; }
            night.stepSample(s.night, lastNightIn);
        } else {
            level += ((s.on ? s.level : 0) - level) * lp5;
            levelBuf[size_t(gi)] = level;
            fbL[size_t(gi)] = sl; fbR[size_t(gi)] = sr2;
            outL[i] += sl * level; outR[i] += sr2 * level;
            all = std::max(all, std::max(std::fabs(sl), std::fabs(sr2)) * level);
        }
    }
    for (int h = 0; h < tapeHeads; ++h) H[h].pk = std::max(H[h].pk, pk[h]);
    outPk = sliceOff == 0 ? std::max(outPk * 0.9f, all) : std::max(outPk, all);
}

void TapeTable::put(const Ctx& c, const TableSettings& s, const float* inL, const float* inR) {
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
            }
            if (recLeft > 0) {
                touch(cellOf(recPlace)).from = TF_TAKE;
                int16_t*& page = T.take[size_t(recPlace >> TapeReel::partBits)];
                if (!page || (recPlace & TapeReel::mask) == 0) { page = T.part(true); T.sealed[size_t(recPlace >> TapeReel::partBits)] = 0; } // (none: no more memory, and it is blank from here)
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
                if (page) for (int ch = 0; ch < 2; ++ch) page[2 * (recPlace & TapeReel::mask) + ch] = q16(ceiling(x[ch]), 0x80000000u);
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
            for (int ch = 0; ch < 2; ++ch) {
                const float y = fb[ch] - dc[ch][0] + 0.9985f * dc[ch][1];
                dc[ch][0] = fb[ch]; dc[ch][1] = std::fabs(y) < 1e-15f ? 0 : y;
                back[ch] = y * s.feed;
                if (aired) back[ch] += (ch ? airR : airL)[size_t(i)];
                if (s.night.on) back[ch] += knockBuf[size_t(i)];
            }
            const uint32_t turn = uint32_t(travelBuf[size_t(i)] / double(T.n)) * 4093u;
            for (int h = 0; h < tapeHeads; ++h) {
                const int kind = s.heads[h].kind;
                const bool writes = kind == TH_REC || kind == TH_ERASE, dubs = h == lead && dubGain > 0;
                const double u = stood[h][size_t(i)], w = stoodWas[h];
                H[h].rec += ((writes ? s.heads[h].level : 0.f) - H[h].rec) * lp5;
                const bool ok = stoodOk[h];
                stoodWas[h] = u; stoodOk[h] = kind != TH_OFF;
                const bool rubs = H[h].works.writes();
                if (!ok || (!writes && !dubs && !rubs)) continue;
                double go = nearer(u - w, double(T.n));
                const int to = ways[size_t(i)];
                if (go * to <= 0 || go * to > 16) continue; // (it writes as the tape runs on, not as it is pushed back)
                const bool bad = !H[h].works.good() && (writes || rubs);
                if (bad) {
                    Bed on(*this); Mirror over(*this); TapeBed& bed = to > 0 ? static_cast<TapeBed&>(on) : over;
                    const float x0[2] = { inWas[0] + back[0] * s.feed, inWas[1] + back[1] * s.feed }, x1[2] = { x[0] + back[0] * s.feed, x[1] + back[1] * s.feed };
                    H[h].works.put(bed, to > 0 ? w : wrapped(-w, double(T.n)), go * to, x0, x1, H[h].rec, s.keep, turn + uint32_t(h), to < 0);
                    if (!dubs) continue;
                }
                const long lastK = (to > 0 && u < w) ? T.n + long(std::floor(u))
                                 : (to < 0 && u > w) ? long(std::ceil(u)) - T.n
                                 : (to > 0 ? long(std::floor(u)) : long(std::ceil(u)));
                for (long k = to > 0 ? long(std::floor(w)) + 1 : long(std::ceil(w)) - 1; to > 0 ? k <= lastK : k >= lastK; k += to) {
                    const float f = std::clamp(float((double(k) - w) / go), 0.f, 1.f);
                    const long at = wrappedI(k, T.n);
                    if (writes && !bad) {
                        int16_t* m = write(cellOf(at), at);
                        if (m) for (int ch = 0; ch < 2; ++ch) {
                            const float is = m[ch] * (1.f / 32767);
                            const float v = kind == TH_ERASE ? is * (1 - H[h].rec) : ceiling(is * s.keep + (inWas[ch] + (x[ch] - inWas[ch]) * f + back[ch]) * H[h].rec);
                            m[ch] = q16(v, hash2(uint32_t(2 * at + ch), turn + uint32_t(h)));
                        }
                    }
                    if (dubs) { // (just behind the head that plays it, by as much as the input is held back)
                        const long b = wrappedI(at - to * behind, T.n);
                        TapeCell& q = touch(cellOf(b));
                        const size_t part = size_t(b >> TapeReel::partBits);
                        if (b < T.whole && (!T.take[part] || T.sealed[part])) { // (the recording as saved is left as it is: the layer goes on a copy)
                            if (int16_t* p = T.part(true)) { if (T.take[part]) std::memcpy(p, T.take[part], size_t(TapeReel::partFrames) * 4); T.take[part] = p; T.sealed[part] = 0; }
                        }
                        int16_t* const own = q.from == TF_TAKE && b < T.whole ? nullptr : write(cellOf(b), b); // (blank tape, or written over)
                        int16_t* const under = b < T.whole && T.take[part] && !T.sealed[part] ? T.at(T.take, b) : nullptr;
                        for (int ch = 0; ch < 2; ++ch) {
                            const float v = ring[size_t(((ringAt - uint32_t(behind)) % pre) * 2 + uint32_t(ch))] * dubGain;
                            for (int16_t* p : { own, under, T.at(T.heard, b) }) if (p) p[ch] = q16(ceiling(p[ch] * (1.f / 32767) + v), 0x80000000u);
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

void TapeTable::status(TapeStatus& o) const {
    o = TapeStatus {};
    for (int k = 0; k < walkSlots; ++k) if (const uint32_t d = walk.doing(k)) { const WalkSpot q = walk.now(k); float* w = o.walk[o.walkers++]; w[0] = float(k); w[1] = q.x; w[2] = q.y; w[3] = q.turn; w[4] = float(d); }
    o.state = state; o.input = inPk; o.peak = outPk; o.dub = dub;
    for (int k = 0; k < airSpeakers; ++k) o.speakers[k] = air.speaker[k];
    for (int k = 0; k < airMics; ++k) o.mics[k] = air.mic[k];
    night.readStatus(o);
    if (!reel) return;
    const TapeReel& T = *reel;
    o.frames = T.n; o.whole = T.whole; o.steps = T.steps; o.dry = T.dry.load(std::memory_order_relaxed);
    o.later = float(ahead / double(T.n));
    o.laps = T.travel / double(T.n);
    o.speed = rate * T.speed;
    o.pos = T.pos / double(T.n);
    o.done = state == TS_REC ? 1 - float(double(recLeft) / double(T.n)) : state == TS_PLAY ? 1.f : 0.f;
    o.left = float(1 - T.gone / (2. * T.cells));
    for (int h = 0; h < tapeHeads; ++h) { const auto& w = H[h].works; o.heads[h] = H[h].pk; o.headAt[h] = float(H[h].at); o.works[h][0] = w.caked(0); o.works[h][1] = w.caked(1); o.works[h][2] = w.away(); o.works[h][3] = w.oscillator(); }
    for (int k = 0; k < tapeThings; ++k) { o.turns[k] = float(T.spun[k]); o.swings[k] = float(T.swung[k]); o.taking[k] = Th[k].took; }
    const TapeMotion& m = T.motion;
    for (int k = 0; k < tapeThings; ++k) { const auto& q = m.of[k]; const bool ball = std::fabs(q.x) + std::fabs(q.y) > 0; const float v[4] = { ball ? q.x : q.d, ball ? q.y : q.a, q.phase, ball ? s88m::hypot(q.vx, q.vy) : q.t }; std::copy(v, v + 4, o.moves[k]); o.melt[k] = m.melt[k]; }
    for (int k = 0; k < tapeKnocks; ++k) if (m.knock[k].on) { o.knocks[k][0] = float(m.knock[k].at); o.knocks[k][1] = m.knock[k].d; o.knocks[k][2] = m.knock[k].a; }
    for (o.rubN = 0; o.rubN < tapeRubs && Rb[o.rubN].a >= 0; ++o.rubN) { o.rubbing[o.rubN] = Rb[o.rubN].took; o.rubs[o.rubN] = m.chafe[o.rubN].d; }
    for (o.hungN = 0; o.hungN < airs; ++o.hungN) o.sways[o.hungN] = m.sway[o.hungN].d;
    o.flicked = m.flicked; o.floor = m.time; o.leans = m.leans;
}

void TapeTable::map(int bins, uint8_t* out, double from, double to, bool video) const {
    std::memset(out, 0, size_t(bins) * 5);
    if (!reel || state == TS_EMPTY) return;
    const TapeReel& T = *reel;
    const double n = double(T.n);
    for (int b = 0; b < bins; ++b) {
        const double at = from + (to - from) * b / bins, end = from + (to - from) * (b + 1) / bins;
        const long f0 = long(at * n), f1 = std::max(f0 + 1, long(end * n)), c0 = f0 / tapeCell, c1 = std::max(c0, (f1 - 1) / tapeCell), hop = std::max(1L, (c1 - c0) / 24);
        float ox[2] = {}, ro = 0, di = 0, m = 0, signal = 0;
        int k = 0;
        for (long i = c0; i <= c1; i += hop, ++k) {
            const int c = int(((i % T.cells) + T.cells) % T.cells);
            const TapeCell q = T.cellNow(c);
            ox[0] += q.ox[0]; ox[1] += q.ox[1];
            ro += (q.rough[0] + q.rough[1]) / 2 + 28.f * float(std::max(q.crease, q.ripple)) / 65535; di += q.dirt;
            // A silent recording can carry a full picture. Measure remaining magnetism independently of audio peaks.
            if (video) { if (q.from != TF_BLANK) signal += (q.pull[0] + q.pull[1]) * .5f; continue; }
            const long a = long(c) * tapeCell;
            if (const int16_t* p = T.sound(q, a)) for (int j = 0; j < tapeCell; j += 13) m = std::max(m, std::fabs(float(p[2 * j])) * (1.f / 32767) * q.ox[0] * q.pull[0]);
        }
        const auto byte = [](float v) { return uint8_t(std::lround(clamp01(v) * 255)); };
        uint8_t* o = out + b * 5;
        o[0] = byte(ox[0] / float(k)); o[1] = byte(ox[1] / float(k)); o[2] = byte(ro / float(k) / 28); o[3] = byte(di / float(k)); o[4] = byte(video ? signal / float(k) : m);
    }
}

} // namespace s88

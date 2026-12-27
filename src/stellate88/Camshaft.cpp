// CAMSHAFT (docs/CAMSHAFT.md). A sample goes: pitch, crush, filter, level, pan; what is thrown is taken after them and rings on
// beside them.
//
//   where      a step is worked out from the place in the song and from nothing else (SongGrid, Tempo.h): so it is on the grid at
//              any tempo, after a jump, in every round of a loop. The place is found again for each run of up to 16 samples, and a
//              step begins on its own sample, whatever the block is
//   the edges  every lane goes to its next step 3 ms before it, so the level is open when the step's sound begins, though it takes
//              3 ms to open: nothing has to be late for it. A ramp is a curve with no corner, and is never shorter than that
//   the dice   a hash of the seed, the lane and the step's number (within the bars after which they fall again): no stream to be
//              kept, so a song that starts in the middle has the same ones
//   the pitch  a head that runs through the last tenth of a second. It leaves from the sound itself, so a step without a shift
//              passes as it is, and it leaps where the wave is most alike (Bender)
//   the rest   a lane with no steps, or off, is not run. When nothing goes in and the throws have rung out, all is let go: what
//              wakes it finds it as new. The same when it was not run for a while (missed)
#include "Camshaft.h"
#include "Filter.h"
#include "Mangles.h"
#include "Maths.h"
#include "Reverb.h"
#include "Ring.h"
#include "Tempo.h"
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstring>

namespace s88 {
namespace camshaft {
namespace {
constexpr int TICK = 16;
constexpr double AHEAD = 0.003, SAME = 1e-6; // seconds; sixteenths
constexpr double HUSH = 1e-6;                // what is silence
inline double u01(double p) { return p > 0 ? std::min(p / 100, 1.0) : 0; }
inline double lin(double p, double a, double b) { return a + (b - a) * u01(p); }
inline double lg(double p, double a, double b) { return a * s88m::pow(b / a, u01(p)); }
inline int pick(float p, int many) { return std::clamp(int(std::lround(p / 100 * float(many - 1))), 0, many - 1); }
inline long mod(long a, long n) { const long r = a % n; return r < 0 ? r + n : r; }
inline double smooth(double u) { return u * u * u * (u * (u * 6 - 15) + 10); }

// a lane's value: a place, or a line to the next step's; and a ramp to it from where it was
struct Way {
    double was = 0, base = 0, slope = 0, now = 0;
    int left = 0, len = 1;
    void go(double to, int n) { if (std::fabs(now - to) > 1e-9) { was = now; len = left = std::max(1, n); } else left = 0; base = to; slope = 0; }
    // its aim is moved: a ramp that is on its way goes on, as long as it would have, so what is turned all the time still arrives
    void aim(double to, int n) {
        const double s = left > 0 ? smooth(1 - double(left) / len) : 1;
        if (s < 0.8) { was = (now - to * s) / (1 - s); base = to; } else go(to, n);
    }
    void snap(double to) { base = now = to; slope = 0; left = 0; }
    bool moves() const { return left > 0 || slope > 0 || slope < 0; }
    double next(int n = 1) {
        base += slope * n; left = std::max(0, left - n);
        return now = left > 0 ? was + (base - was) * smooth(1 - double(left) / len) : base;
    }
};

// ---- the pitch. d is how far back the head is: 0 is the sound itself. Going up it comes closer and must leap back, going down it
// falls behind and must leap forward: to the place where the last 12 ms are most like those it leaves (first on the sound at 6 kHz,
// then sample by sample), over 8 ms, the two put together by how alike they are so the level stays
struct Bender {
    std::vector<float> ring[2], low;
    size_t mask = 0, w = 0, lowMask = 0, lw = 0;
    double sr = 48000, d = 0, old = 0, r = 1, rate = 1, oldRate = 1, alike = 1; // (rate: the head goes at, as the leap it is in began)
    int fade = 0, fadeLen = 1, whole = 1, coarse = 8, part = 0, heard = 0; // heard: how much of what is in the ring is the sound just before
    float sum = 0;
    static size_t room(double sr) { size_t n = 1; while (double(n) < 0.13 * sr) n *= 2; return n; }
    void prepare(double rate) {
        sr = rate; coarse = std::max(1, int(std::lround(sr / 6000))); whole = fadeLen = std::max(8, int(0.008 * sr));
        for (auto& c : ring) c.assign(room(sr), 0.f);
        low.assign(1024, 0.f); mask = ring[0].size() - 1; lowMask = low.size() - 1; reset();
    }
    void reset() { for (auto& c : ring) std::fill(c.begin(), c.end(), 0.f); std::fill(low.begin(), low.end(), 0.f); w = lw = 0; d = old = 0; r = rate = oldRate = 1; fade = part = 0; sum = 0; heard = int(mask); } // (silence is what was before)
    void apart() { heard = 0; } // (it was not run)
    bool still() const { return fade <= 0 && !(d > 0) && std::fabs(r - 1) < 1e-9; }
    void push(float a, float b) {
        w = (w + 1) & mask; ring[0][w] = a; ring[1][w] = b; sum += a + b;
        if (++part >= coarse) { lw = (lw + 1) & lowMask; low[lw] = sum / float(2 * coarse); sum = 0; part = 0; }
    }
    float at(int c, double back) const {
        if (!(back > 0)) return ring[c][w];
        const double p = double(w) + double(mask + 1) - back; const size_t i = size_t(p); const float f = float(p - double(i));
        if (back < 2) { const float a = ring[c][i & mask]; return a + (ring[c][(i + 1) & mask] - a) * f; }
        return cubicAt(ring[c], mask + 1, i & mask, f);
    }
    void leap(double to, double same) { old = d; oldRate = d > 0 ? std::min(rate, 1 + d / fadeLen) : 1; d = to; rate = r; fade = fadeLen; alike = same; } // (the one that is left may come up to the sound itself, no further)
    // the place from lo to hi samples back that is most like the one the head is at
    double likest(double lo, double hi) {
        const int from = int(d / coarse), a = std::max(0, int(lo / coarse)), b = int(hi / coarse), len = 72;
        double best = -2; int at_ = a; double e0 = 1e-12;
        for (int k = 0; k < len; ++k) { const double q = double(low[(lw - size_t(from + k)) & lowMask]); e0 += q * q; }
        for (int g = a; g <= b; ++g) {
            float x = 0, e = 1e-12f;
            for (int k = 0; k < len; ++k) { const float p = low[(lw - size_t(from + k)) & lowMask], q = low[(lw - size_t(g + k)) & lowMask]; x += p * q; e += q * q; }
            const double s = double(x) / std::sqrt(e0 * double(e)); if (s > best) { best = s; at_ = g; }
        }
        const int base = int(d), window = int(0.006 * sr), skip = std::max(1, coarse / 4); double fine = -2; int where = at_ * coarse; // (as long at any rate)
        for (int g = std::max(int(lo), at_ * coarse - coarse); g <= at_ * coarse + coarse; ++g) {
            float x = 0, e = 1e-12f, f = 1e-12f;
            for (int k = 0; k < window; k += skip) {
                const size_t i = (w - size_t(base + k)) & mask, j = (w - size_t(g + k)) & mask;
                const float p = ring[0][i] + ring[1][i], q = ring[0][j] + ring[1][j]; x += p * q; e += q * q; f += p * p;
            }
            const double s = double(x) / std::sqrt(double(e) * double(f)); if (s > fine) { fine = s; where = g; }
        }
        alike = std::clamp(fine, 0.0, 1.0);
        return where + (d - base);
    }
    void run(float* L, float* R, int n, double semis) {
        r = std::fabs(semis) < 1e-5 ? 1 : s88m::exp2(semis / 12);
        // going up it comes closer by r - 1 a sample. It leaps before it is at the sound itself, which would be heard unshifted, and so
        // far back that it is not there again when the leap is over. More than an octave up it leaps in less time
        const int swift = std::max(8, int(whole / std::max(1.0, r - 1)));
        const double comes = std::max(0.0, r - 1) * swift, close = comes + 4, far = 0.045 * sr, least = close + comes + 0.002 * sr, most = least + 0.03 * sr;
        if (r > 1 && !(d > 0) && fade <= 0 && heard < most + 0.014 * sr) r = 1; // (nothing to go back to yet)
        heard = std::min(heard + n, int(mask));
        for (int i = 0; i < n; ++i) {
            push(L[i], R[i]);
            if (fade <= 0) {
                fadeLen = r > 1 ? swift : whole;
                if (r > 1) { if (d < close) { const double to = likest(least, most); leap(to, alike); } }
                else if (r < 1) { if (d > far) { const double to = likest(0.002 * sr, 0.034 * sr); leap(to, alike); } }
                else if (d > 0) leap(0, 0.5);
            }
            float a = at(0, d), b = at(1, d);
            if (fade > 0) {
                const double s = smooth(1 - double(fade) / fadeLen), t = 1 - s, g = 1 / std::sqrt(s * s + t * t + 2 * alike * s * t);
                const float x = float(s * g), y = float(t * g);
                a = a * x + at(0, old) * y; b = b * x + at(1, old) * y;
                old = std::clamp(old + 1 - oldRate, 0.0, double(mask) - 8); --fade;
            }
            L[i] = a; R[i] = b;
            if (fade <= 0 || r < rate) rate = r; // (faster only once the leap is over: it has left room for no more)
            if (d > 0 || rate < 1) d = std::clamp(d + 1 - rate, rate > 1 ? 2.0 : 0.0, double(mask) - 8);
        }
    }
};

// ---- the crush: the sound held for a time, its level in steps that are finer the lower it is, so a quiet pad is not left out
struct Crush {
    float held[2] = {}; double ph = 1;
    void reset() { held[0] = held[1] = 0; ph = 1; }
    static float in(float x) { return std::copysign(float(s88m::log2(1 + 255 * std::min(std::fabs(x), 4.f)) / 8), x); }
    static float out(float x) { return std::copysign(float((s88m::exp2(8 * std::fabs(x)) - 1) / 255), x); }
    void run(float* L, float* R, int n, double speed, float levels, Way& wet) {
        for (int i = 0; i < n; ++i) {
            ph += speed;
            if (ph >= 1) { ph -= std::floor(ph); held[0] = out(std::round(in(L[i]) * levels) / levels); held[1] = out(std::round(in(R[i]) * levels) / levels); }
            const float g = float(wet.next()); L[i] += (held[0] - L[i]) * g; R[i] += (held[1] - R[i]) * g;
        }
    }
};

// ---- what it starts with
const char* const TEXT[LANES] = { // (the beats stand: full, open and in the middle)
    "100_ 100 85 . 100_ 100 90 60 100_ 100 85 . 100_ 100 90 .",
    "100 60 80 40 90 50 75 30",
    "",
    ". . . . . . . . . . . . . . 7?60 .",
    "0 -40 30 -30 0 40 -30 30",
    ". . . . . . . . . . . . . . 70 .",
    "" };
std::shared_ptr<const Rows> made() { auto r = std::make_shared<Rows>(); for (int l = 0; l < LANES; ++l) readRow(TEXT[l], l, r->at[size_t(l)]); return r; }
const std::shared_ptr<const Rows> START = made(); // (before the audio begins)

struct Set { // the settings, in their units
    double grid = 1, swing = 1, amount[LANES] = {}, share = 0.6, rate = 2000;
    float levels = 8;
    int length[LANES] = {}, rise = 1, fall = 1, slide = 1, kind = 0, tune = 0, time = 0, seed = 0, again = 0; // (again: the bars after which the dice fall as they fell, 0 never)
    bool on[LANES] = {};
};

enum { CUT, RING, FEED, BRIGHT, SPREAD, ROOMY, DARK, LAST, SLOWS };

class Camshaft final : public fxl::Fx {
    double sr = 48000;
    float last[COUNT] = {}; bool have = false;
    Set s;
    Rows none; const Rows* rows = &none; const Rows* seen = nullptr;
    bool used[LANES] = {};
    // made when a lane first asks for them, off the audio thread, and taken up on it
    std::atomic<Bender*> newBend { nullptr }; std::atomic<Echo*> newEcho { nullptr }; std::atomic<fxl::Fx*> newRoom { nullptr };
    std::atomic<bool> asked[3] = {}, ready[3] = {}; // (being made; made)
    std::unique_ptr<Bender> bend; std::unique_ptr<Echo> echo; std::unique_ptr<fxl::Fx> room;
    // where it is
    HeardClock heardAt; double from = 0, to = 0, shuts = 0, held_ = 0; long step = 0; bool placed = false, shut = false, asleep = true, clean = true;
    int left = 0, quiet = 0, echoQuiet = 0, roomQuiet = 0; bool echoes = false, rooms = false;
    Way lane[LANES], filterIn, crushIn, depth, slow[SLOWS]; // (those that glide to where they are turned)
    struct Line { bool on = false; double a = 0, b = 0; } line[LANES]; // a step that glides: from and to
    isd::Filter filter; int kindNow = -1; double cutNow = -1, edgeNow = -1;
    Crush crush;
    int base = 60; unsigned lost = 0; uint32_t songSeed = 0; double bar = 16; // (the song's: SongGrid)
    float echoAs[4] = {}; int echoTime = -1; double echoBpm = 0;
    float gl = 1, gr = 1, said[METERS] = {};

public:
    ~Camshaft() override { delete newBend.exchange(nullptr); delete newEcho.exchange(nullptr); delete newRoom.exchange(nullptr); }
    void prepare(double rate) override {
        sr = rate; have = false;
        if (bend) bend->prepare(sr);
        if (echo) echo->prepare(sr, ECHO_SECS);
        if (room) room->prepare(sr);
        if (Bender* b = newBend.load()) b->prepare(sr); // (those that wait to be taken up as well)
        if (Echo* e = newEcho.load()) e->prepare(sr, ECHO_SECS);
        if (fxl::Fx* t = newRoom.load()) t->prepare(sr);
        heardAt.forget();
        clean = false; reset();
    }
    void provision(const InsertSlot& slot) override {
        const Rows& r = slot.cams ? *slot.cams : *START;
        const auto wants = [&](int k, bool yes) { return yes && !asked[k].exchange(true); };
        if (wants(0, r.has(PITCH))) { auto* b = new Bender(); b->prepare(sr); newBend.store(b, std::memory_order_release); ready[0] = true; }
        if (wants(1, r.has(ECHO))) { auto* e = new Echo(); e->prepare(sr, ECHO_SECS); const float q[4] = {}; e->set(FX_PINGPONG, q, 1, 0, 120); newEcho.store(e, std::memory_order_release); ready[1] = true; }
        if (wants(2, r.has(ROOM))) { auto t = fxl::make(INS_TANK); t->prepare(sr); t->reset(); newRoom.store(t.release(), std::memory_order_release); ready[2] = true; }
    }
    bool provided(const InsertSlot& slot) const override { const Rows& r = slot.cams ? *slot.cams : *START; return (ready[0] || !r.has(PITCH)) && (ready[1] || !r.has(ECHO)) && (ready[2] || !r.has(ROOM)); }
    void reset() override {
        if (clean) return;
        if (bend) bend->reset();
        if (echo && echoes) echo->reset();
        if (room && rooms) room->reset();
        echoes = rooms = false; filter.reset(); crush.reset(); kindNow = -1;
        placed = false; asleep = true; clean = true; left = quiet = echoQuiet = roomQuiet = 0; lost = 0;
        for (int l = 0; l < LANES; ++l) { lane[l].snap(0); line[l] = {}; }
        filterIn.snap(0); crushIn.snap(0); gl = gr = 1; std::fill_n(said, METERS, 0.f);
    }
    void missed() override { reset(); heardAt.forget(); }
    bool waiting() const override { return !asleep; }
    int meters(float* dst) const override { std::copy_n(said, METERS, dst); return METERS; }

    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) override {
        bool turned = false; // (each is asked for once, so none is freed here)
        if (Bender* b = newBend.exchange(nullptr, std::memory_order_acq_rel)) { bend.reset(b); turned = true; }
        if (Echo* e = newEcho.exchange(nullptr, std::memory_order_acq_rel)) { echo.reset(e); turned = true; }
        if (fxl::Fx* t = newRoom.exchange(nullptr, std::memory_order_acq_rel)) { room.reset(t); turned = true; }
        rows = c.cams != nullptr ? c.cams : START.get();
        if (turned || !have || std::memcmp(last, p, sizeof last) != 0 || seen != rows) { std::copy_n(p, COUNT, last); read(p); turned = true; have = true; seen = rows; }
        static const SongGrid plain;
        const SongGrid& g = c.grid != nullptr ? *c.grid : plain;
        if (std::fabs(g.bar - bar) > SAME) { bar = std::max(1.0, g.bar); turned = true; }
        if (c.seed != songSeed) { songSeed = c.seed; turned = true; }
        heardAt.begin(g, c.pos16, c.inc16, c.bpm, sr, c.running, asleep, xl, xr, n);
        float peak = 0, loud = 0; int i = 0;
        while (i < n) {
            if (asleep) { // (up to the sound that wakes it)
                int k = i; while (k < n && !(std::fabs(xl[k]) >= HUSH) && !(std::fabs(xr[k]) >= HUSH)) ++k;
                std::fill(yl + i, yl + k, 0.f); std::fill(yr + i, yr + k, 0.f); i = k;
                if (i >= n) break;
                asleep = false; clean = false; placed = false; left = quiet = 0;
            }
            const bool hop = placed && ((i == 0 && heardAt.jumped) || i == heardAt.fresh);
            if (left <= 0 || hop || (i == 0 && turned)) { // a run of samples is planned, whatever block it falls in
                const double inc = heardAt.inc(i), ahead = AHEAD * sr * inc; double q = heardAt.place(g, i, ahead);
                if (placed && !hop && q < held_ && held_ - q < ahead) q = held_; // (slower from here on: what is ahead is less far, and no step begins twice)
                const bool snap = !placed || (hop && quiet > sr / 100);
                if (!placed || hop || q < from - SAME || q >= to - SAME) arrive(g, q, inc, c, snap, hop, true); else if (i == 0 && turned) arrive(g, q, inc, c, false, false, false);
                if (!shut && q >= shuts - SAME) { shut = true; line[LEVEL].on = false; lane[LEVEL].go(0, s.fall); }
                if (used[PITCH]) tuned(c);
                const auto until = [&](double at) { return int(std::min(1e6, std::max(1.0, std::ceil((at - SAME - q) / inc - 1e-6)))); };
                left = std::min({ TICK, until(to), until(q + heardAt.seam(g, i, ahead)), std::max(1, heardAt.until(i)) }); if (!shut) left = std::min(left, until(shuts));
                held_ = q + left * inc;
                for (int l = 0; l < LANES; ++l) if (line[l].on) lane[l].slope = (line[l].a + (line[l].b - line[l].a) * std::min(1.0, (held_ - from) / (to - from)) - lane[l].base) / left;
                plan(left);
            }
            const int m = std::min(left, n - i); left -= m;
            for (int k = 0; k < m; ++k) { const float a = sane(xl[i + k]), b = sane(xr[i + k]); yl[i + k] = a; yr[i + k] = b; peak = std::max(peak, std::max(std::fabs(a), std::fabs(b))); }
            run(yl + i, yr + i, m, c);
            float in = 0; for (int k = 0; k < m; ++k) { in = std::max(in, std::max(std::fabs(sane(xl[i + k])), std::fabs(sane(xr[i + k])))); loud = std::max(loud, std::max(std::fabs(yl[i + k]), std::fabs(yr[i + k]))); }
            quiet = in < float(HUSH) ? quiet + m : 0;
            i += m;
            if (left == 0 && quiet > int(0.2 * sr) && !echoes && !rooms) reset();
        }
        say(g, heardAt.place(g, n), peak, loud, n);
    }

private:
    static constexpr double ECHO_SECS = 1.6;
    static float sane(float x) { return x > -16 && x < 16 ? x : 0; } // (one bad sample would stay in the filter for good)
    void read(const float* p) {
        s.grid = sixteenths(p[GRID]); s.swing = u01(double(p[SWING])); s.seed = int(std::lround(p[SEED]));
        constexpr int BARS[AGAINS] = { 1, 2, 4, 8, 0 }; s.again = BARS[pick(p[AGAIN], AGAINS)];
        for (int l = 0; l < LANES; ++l) {
            const float* q = p + LANE + l * EACH; s.on[l] = q[ON] >= 50; s.length[l] = length(q[LENGTH]); s.amount[l] = u01(double(q[AMOUNT]));
            used[l] = s.on[l] && rows->has(l, s.length[l]) && (l != PITCH || bend) && (l != ECHO || echo) && (l != ROOM || room);
        }
        const auto ms = [&](double x) { return std::max(1, int(x * 0.001 * sr)); };
        s.share = lin(double(p[LONG]), 0.05, 1); s.rise = ms(lg(double(p[RISE]), 3, 300)); s.fall = ms(lg(double(p[FALL]), 4, 600));
        s.kind = pick(p[KIND], KINDS); s.slide = ms(lg(double(p[SLIDE]), 10, 400));
        s.rate = lg(double(p[RATE]), 500, 24000); s.levels = float(s88m::exp2(lin(double(p[BITS]), 2, 11)));
        s.tune = pick(p[TUNE], TUNES);
        s.time = pick(p[TIME], numEchoSync);
        const double goes[SLOWS] = { s88m::log2(lg(double(p[CUTOFF]), 40, 16000)), 0.92 * u01(double(p[EDGE])), u01(double(p[BACK])), u01(double(p[TONE])), u01(double(p[WIDE])), u01(double(p[SIZE])), u01(double(p[DAMP])), makeUp() * s88m::pow(10.0, lin(double(p[OUTPUT]), -12, 12) / 20) };
        const auto soon = [&](Way& w, double x) { if (!have) w.snap(x); else if (std::fabs(x - w.base) > 1e-9) w.aim(x, ms(12)); };
        for (int k = 0; k < SLOWS; ++k) soon(slow[k], goes[k]);
        soon(depth, used[LEVEL] ? s.amount[LEVEL] : 0);
    }
    // what the level's own steps take away is given back, up to 6 dB: so a lane of rests is no quieter than one without, and to turn the
    // lane off is no leap. By the pattern alone (its steps, their chance, the gate), never by what comes in
    double makeUp() const {
        if (!used[LEVEL]) return 1;
        const auto& row = rows->at[LEVEL]; const int len = s.length[LEVEL]; const double depth = s.amount[LEVEL], shut_ = (1 - depth) * (1 - depth); double sum = 0;
        for (int a = 0; a < len;) {
            int b = a; while (b < len - 1 && row[size_t(b)].tied) ++b;
            const double open = 1 - depth * (1 - worth(LEVEL, double(row[size_t(a)].much), FxCtx())), next = 1 - depth * (1 - worth(LEVEL, double(row[size_t((b + 1) % len)].much), FxCtx()));
            const bool glides = row[size_t(b)].glides; const double full = glides ? (open * open + open * next + next * next) / 3 : open * open * s.share + shut_ * (1 - s.share), chance = row[size_t(a)].likely * 0.01;
            sum += (b - a + 1) * (full * chance + shut_ * (1 - chance)); a = b + 1;
        }
        return std::clamp(std::sqrt(double(len) / std::max(1e-9, sum)), 1.0, 2.0);
    }
    double bound(const SongGrid& g, long n) const { const double at = double(n) * s.grid; return onThird(s.grid) ? at : at + (g.swayed(at) - at) * s.swing; }
    static bool onThird(double x) { return std::fabs(x * 8 - std::round(x * 8)) > 1e-6; }
    long number(const SongGrid& g, double q) const { long n = long(std::floor(q / s.grid + 1e-6)); while (bound(g, n) > q + SAME) --n; while (bound(g, n + 1) <= q + SAME) ++n; return n; }
    // the number that a step's dice are thrown for: counted from the first step of its round, which begins with a bar
    long thrown(long n) const {
        if (s.again <= 0) return n;
        const double all = s.again * bar; return n - long(std::ceil(std::floor(double(n) * s.grid / all + 1e-9) * all / s.grid - 1e-6));
    }
    // a run of steps held together: where it is in the lane, and what it is worth
    struct Held { int a, b; double much; };
    Held held(int l, long n) const {
        const auto& row = rows->at[size_t(l)]; const int len = s.length[l], k = int(mod(n, len));
        Held h { k, k, 0 };
        while (h.a > 0 && row[size_t(h.a - 1)].tied) --h.a;
        while (h.b < len - 1 && row[size_t(h.b)].tied) ++h.b;
        const Step& first = row[size_t(h.a)]; const long at = n - (k - h.a);
        h.much = falls(int(uint32_t(s.seed) + songSeed * 0x9E3779B1u), l, thrown(at), first.likely) ? double(first.much) : 0;
        return h;
    }
    double worth(int l, double much, const FxCtx& c) const {
        switch (l) {
        case LEVEL: return much * much * 1e-4;
        case PITCH: return semis(much * s.amount[l], c);
        case ECHO: case ROOM: return much * much * 1e-4 * s.amount[l];
        default: return much * 0.01 * s.amount[l];
        }
    }
    double semis(double x, const FxCtx& c) const {
        if (s.tune == 2) return x;
        const int want = int(std::lround(x)), way = want < 0 ? -1 : 1;
        if (s.tune == 1 || !c.scale) return want;
        int k = 0, left = std::abs(want); // (so many steps up or down the song's scale from the lowest note)
        while (left > 0 && std::abs(k) < 24) { k += way; if (c.scale >> ((base + k - c.keyPc + 1200) % 12) & 1) --left; }
        return k;
    }
    void tuned(const FxCtx& c) { // (the pitch follows the notes within a step)
        if (s.tune) return;
        const int is = c.lowest >= 0 ? c.lowest : c.note >= 0 ? c.note : 60 + c.keyPc;
        if (is == base) return;
        base = is; if (!line[PITCH].on) lane[PITCH].aim(worth(PITCH, held(PITCH, step).much, c), std::max(1, int(0.002 * sr)));
    }
    // a step begins, or something was turned within one: what is on its way goes on, and only what has another aim now turns to it
    // (hop: it is another step than the one that was due)
    void arrive(const SongGrid& g, double q, double inc, const FxCtx& c, bool snap, bool hop, bool begins) {
        step = number(g, q); from = bound(g, step); to = bound(g, step + 1); placed = true; lost = 0;
        const int quick = std::max(1, int(AHEAD * sr));
        for (int l = 0; l < LANES; ++l) {
            Way& w = lane[l]; Line& way = line[l];
            double x = l == LEVEL ? 1 : 0; int time = quick; way.on = false;
            if (l == LEVEL) shut = true;
            if (used[l]) {
                const auto& row = rows->at[size_t(l)]; const int k = int(mod(step, s.length[l]));
                const Held h = held(l, step); const bool glides = row[size_t(h.b)].glides;
                x = worth(l, h.much, c);
                if (std::fabs(row[size_t(h.a)].much) > 0 && !(std::fabs(h.much) > 0)) lost |= 1u << l;
                const double a = bound(g, step - (k - h.a)), b = bound(g, step + 1 + (h.b - k));
                if (l == LEVEL) {
                    shuts = a + (b - a) * s.share; shut = !(h.much > 0) || glides || s.share > 0.995;
                    if (!shut && q >= shuts - SAME) { shut = true; x = 0; }
                    time = hop ? quick : x > w.now ? s.rise : s.fall;
                } else if (l == FILTER) time = begins ? s.slide : quick;
                else if (l == PITCH) time = int(s.tune == 2 && !hop && begins ? std::clamp(0.5 * (b - a) / inc, 1.0, 60 * sr) : std::max(1.0, 0.002 * sr));
                if (glides && k == h.b) { way = { true, x, worth(l, held(l, step + 1).much, c) }; x += (way.b - x) * std::clamp((q - from) / (to - from), 0.0, 1.0); }
            }
            if (snap) w.snap(x);
            else if (hop) w.go(x, time);
            else if (std::fabs(x - w.base) > (way.on ? 1e-6 : 1e-9)) { if (begins) w.go(x, time); else w.aim(x, time); }
            w.slope = 0;
        }
        if (snap) { filterIn.snap(used[FILTER]); crushIn.snap(used[CRUSH] && lane[CRUSH].base > 0); depth.snap(depth.base); for (Way& w : slow) w.snap(w.base); }
    }
    static double max2(const float* a, const float* b, int n) { double m = 0; for (int i = 0; i < n; ++i) m = std::max(m, double(std::max(std::fabs(a[i]), std::fabs(b[i])))); return m; }

    // what a run of samples is given at its start: where each lane that goes in small steps will be at its end
    struct Plan { double semis = 0, speed = 1; float levels = 1, dl = 0, dr = 0; bool bends = false, crushes = false, filters = false; } now;
    void plan(int n) {
        const int quick = std::max(1, int(AHEAD * sr));
        for (int k = CUT; k < LAST; ++k) slow[k].next(n);
        now.bends = bend && (used[PITCH] || !bend->still() || lane[PITCH].moves()); now.semis = lane[PITCH].next(n);
        now.crushes = used[CRUSH] && (lane[CRUSH].base > 0 || lane[CRUSH].slope > 0 || line[CRUSH].on);
        if (now.crushes != (crushIn.base > 0.5)) crushIn.go(now.crushes, quick);
        const double x = now.crushes ? lane[CRUSH].next(n) : lane[CRUSH].now;
        if (now.crushes) { now.speed = std::min(1.0, s88m::exp2(x * s88m::log2(s.rate / sr))); now.levels = float(s88m::exp2((1 - x) * 14)) * s.levels; } else if (!(crushIn.now > 0)) lane[CRUSH].next(n);
        // the filter: another kind by way of the sound without it
        now.filters = used[FILTER] && (kindNow == s.kind || kindNow < 0);
        if (now.filters != (filterIn.base > 0.5)) filterIn.go(now.filters, quick);
        const double up = lane[FILTER].next(n);
        if (filterIn.now > 0 || now.filters) {
            if (kindNow < 0) { kindNow = s.kind; filter.reset(); cutNow = -1; }
            constexpr int MODE[KINDS] = { isd::FILTER_LP12, isd::FILTER_LP24, isd::FILTER_BAND, isd::FILTER_HIGH };
            const double fc = std::min({ s88m::exp2(slow[CUT].now + 7 * up), 18000.0, 0.45 * sr }), edge = slow[RING].now;
            if (std::fabs(fc - cutNow) > 1e-9 || std::fabs(edge - edgeNow) > 1e-9) { filter.set(MODE[kindNow], fc, edge, sr, false, cutNow < 0 ? 0 : n); cutNow = fc; edgeNow = edge; }
        }
        float l = 1, r = 1;
        if (used[PAN] || lane[PAN].moves() || std::fabs(lane[PAN].now) > 0) { const double a = (std::clamp(lane[PAN].next(n), -1.0, 1.0) + 1) * 0.25 * 3.14159265358979; l = float(1.4142135623731 * s88m::cos(a)); r = float(1.4142135623731 * s88m::sin(a)); }
        now.dl = (l - gl) / float(n); now.dr = (r - gr) / float(n);
    }
    void run(float* L, float* R, int n, const FxCtx& c) {
        if (now.bends) bend->run(L, R, n, now.semis); else if (bend) bend->apart();
        if (crushIn.now > 0 || now.crushes) { crush.run(L, R, n, now.speed, now.levels, crushIn); if (!(crushIn.now > 0) && !now.crushes) crush.reset(); }
        if (kindNow >= 0) {
            for (int i = 0; i < n; ++i) { float a = L[i], b = R[i]; filter.tick(a, b); const float g = float(filterIn.next()); L[i] += (a - L[i]) * g; R[i] += (b - R[i]) * g; }
            filter.flush();
            if (!(filterIn.now > 0) && !now.filters) kindNow = -1;
        }
        const bool levels = used[LEVEL] || lane[LEVEL].moves() || depth.moves() || depth.now > 0;
        for (int i = 0; i < n; ++i) {
            float g = 1; if (levels) g = float(1 - depth.next() * (1 - lane[LEVEL].next()));
            gl += now.dl; gr += now.dr; L[i] *= g * gl; R[i] *= g * gr;
        }
        // what is thrown
        float sl[TICK], sr_[TICK], wl[TICK], wr[TICK], tl[TICK], tr[TICK];
        const auto send = [&](Way& w) { for (int i = 0; i < n; ++i) { const float g = float(w.next()); sl[i] = L[i] * g; sr_[i] = R[i] * g; } return max2(sl, sr_, n) > 0; };
        const bool e = echo && (used[ECHO] || lane[ECHO].moves()) && send(lane[ECHO]);
        std::fill_n(wl, n, 0.f); std::fill_n(wr, n, 0.f);
        said[14] *= 0.999f; said[15] *= 0.999f;
        if (e || echoes) {
            if (!e) { std::fill_n(sl, n, 0.f); std::fill_n(sr_, n, 0.f); }
            const float q[4] = { 0.5f, float(slow[FEED].now), float(slow[BRIGHT].now), float(slow[SPREAD].now) };
            if (!echoes || std::memcmp(q, echoAs, sizeof q) != 0 || s.time != echoTime || std::fabs(c.bpm - echoBpm) > 1e-9) { echo->set(FX_PINGPONG, q, 1, s.time, c.bpm); std::copy_n(q, 4, echoAs); echoTime = s.time; echoBpm = c.bpm; }
            echo->process(sl, sr_, wl, wr, n);
            const double m = max2(wl, wr, n); said[14] = std::max(said[14], float(m));
            echoQuiet = e || m > HUSH ? 0 : echoQuiet + n; echoes = true;
            if (echoQuiet > int(echo->holds() * 1.1) + 512) { echo->reset(); echoes = false; echoQuiet = 0; }
        }
        const bool h = room && (used[ROOM] || lane[ROOM].moves()) && send(lane[ROOM]);
        if (h || rooms) {
            if (!h) { std::fill_n(sl, n, 0.f); std::fill_n(sr_, n, 0.f); }
            const float q[4] = { float(8 + 86 * slow[ROOMY].now), float(100 * slow[DARK].now), float(25 + 60 * slow[ROOMY].now), 12 }; room->process(q, sl, sr_, tl, tr, n, c);
            const double m = max2(tl, tr, n); said[15] = std::max(said[15], float(m));
            for (int i = 0; i < n; ++i) { wl[i] += 1.6f * tl[i]; wr[i] += 1.6f * tr[i]; }
            roomQuiet = h || m > HUSH ? 0 : roomQuiet + n; rooms = true;
            if (roomQuiet > int(0.3 * sr)) { room->reset(); rooms = false; roomQuiet = 0; }
        }
        for (int i = 0; i < n; ++i) { const float g = float(slow[LAST].next()); L[i] = (L[i] + wl[i]) * g; R[i] = (R[i] + wr[i]) * g; }
    }
    void say(const SongGrid& g, double q, float in, float loud, int n) {
        const long k = number(g, q); const double a = bound(g, k), b = bound(g, k + 1);
        said[0] = float(mod(k, 1 << 22)); said[1] = float((q - a) / std::max(1e-9, b - a));
        for (int l = 0; l < LANES; ++l) said[2 + l] = used[l] ? float(lane[l].now) : 0;
        said[9] = float(lost); said[10] = float(b - a); said[11] = asleep ? 0.f : 1.f;
        const float fade = float(s88m::exp(-double(n) / (0.12 * sr)));
        said[12] = std::max(in, said[12] * fade); said[13] = std::max(loud, said[13] * fade);
        said[14] = echoes ? said[14] : 0; said[15] = rooms ? said[15] : 0;
    }
};
} // namespace

void readRow(const std::string& text, int lane, std::array<Step, STEPS>& out) {
    out = {};
    const char* c = text.c_str();
    const float least = lane == PITCH ? -24.f : lane == PAN ? -100.f : 0.f, most = lane == PITCH ? 24.f : 100.f;
    const auto number = [&](float lo, float hi) { // (no strtof: the language's decimal sign is not the song's)
        float x = 0, part = 1; const bool minus = *c == '-'; if (minus) ++c;
        for (; *c >= '0' && *c <= '9'; ++c) x = std::min(x * 10 + float(*c - '0'), 1e4f);
        if (*c == '.' && c[1] >= '0' && c[1] <= '9') for (++c; *c >= '0' && *c <= '9'; ++c) { part /= 10; x += part * float(*c - '0'); }
        return std::clamp(minus ? -x : x, lo, hi);
    };
    for (Step& s : out) {
        while (*c == ' ') ++c;
        if (!*c) return;
        if (*c == '.') ++c; else s.much = number(least, most);
        for (; *c && *c != ' ';) {
            if (*c == '?') { ++c; s.likely = uint8_t(std::lround(number(0, 100))); }
            else { s.tied = s.tied || *c == '_'; s.glides = s.glides || *c == '/'; ++c; }
        }
    }
}
std::shared_ptr<const Rows> startRows() { return START; }
const char* startText(int lane) { return TEXT[lane]; }

float unset(int q) {
    constexpr float AT[COUNT] = { 40, 100, 7, 50,
        100, 47, 80,   100, 20, 50,   100, 47, 100,   100, 47, 100,   100, 20, 60,   100, 47, 70,   100, 47, 70,
        79, 0, 40,   0, 50, 25, 30,   40, 40,   0,   38, 45, 45, 80,   50, 45,   47 };
    return q < 0 || q >= COUNT ? 0 : AT[q];
}
bool steps(int q) {
    if (q >= LANE && q < LONG) return (q - LANE) % EACH != AMOUNT;
    return q == GRID || q == SEED || q == AGAIN || q == KIND || q == TUNE || q == TIME || q >= COUNT;
}
double sixteenths(float grid) { constexpr double AT[GRIDS] = { 2, 4.0 / 3, 1, 2.0 / 3, 0.5, 1.0 / 3 }; return AT[pick(grid, GRIDS)]; }
int length(float p) { return LEAST + int(std::lround(std::clamp(p, 0.f, 100.f) / 100 * float(STEPS - LEAST))); }
bool falls(int seed, int lane, long step, int likely) { return likely >= 100 || hash01(hash32(uint32_t(seed), uint32_t(lane) + 0xCA3u, uint32_t(step))) * 100 < float(likely); }
int cost(const float* p, const Rows* rows) {
    constexpr int EACH_COSTS[LANES] = { 10, 80, 30, 95, 10, 115, 235 }; // (three for each ns a sample, as the others are)
    const Rows& r = rows != nullptr ? *rows : *START; int c = 45;
    for (int l = 0; l < LANES; ++l) if (p[LANE + l * EACH + ON] >= 50 && r.has(l)) c += EACH_COSTS[l];
    return c;
}
size_t bytes(const Rows* rows, double sr) {
    const Rows& r = rows != nullptr ? *rows : *START; size_t b = sizeof(Camshaft);
    if (r.has(PITCH)) b += sizeof(Bender) + (Bender::room(sr) * 2 + 1024) * sizeof(float);
    if (r.has(ECHO)) b += sizeof(Echo) + size_t(1.6 * sr) * 2 * sizeof(float);
    if (r.has(ROOM)) b += size_t(320 * 1024 * std::max(1.0, sr / 48000));
    return b;
}
} // namespace camshaft
std::unique_ptr<fxl::Fx> fxl::makeCamshaft() { return std::unique_ptr<Fx>(new camshaft::Camshaft()); }
} // namespace s88

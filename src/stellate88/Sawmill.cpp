// SAWMILL (docs/SAWMILL.md). What comes in is written round a ring that holds five seconds. Where the song's lines fell in it is
// kept beside it (24 to a sixteenth), so a piece begins on its line whatever the tempo did meanwhile. Whose line, and which bar, the
// song's own grid says (Tempo.h: its metre, its loop, its swing; a clock of its own while the transport stands).
//
//   a run      a piece and its repeats. The first pass is the sound itself as it comes, so nothing is late. From the first
//              repeat on the piece is read from the ring
//   a seam     goes across BEFORE the line, and both sides stand where they would on it. So the hit on the line is whole, and a
//              hit that came a little early is whole or not heard at all. An attack found further ahead of the line moves the
//              seam ahead of it (early)
//   a voice    one thing that sounds: what comes in, a piece, or nothing. A seam opens a new one, and all others go down as it
//              comes up. How alike the two are says how much each must give (alike)
//   the dice   fall by the place in the song: the same each time it plays, loops, or is written to a file
//
// Everything happens at places of the song, looked for sample by sample, so the size of a block changes nothing.
#include "Sawmill.h"
#include "Maths.h"
#include "Tempo.h"
#include <algorithm>
#include <cmath>
#include <vector>

namespace s88 {
namespace sawmill {
namespace {
constexpr double PI = 3.14159265358979323846, EPS = 1e-7, FAR = 1e18; // (EPS: sixteenths, far under a sample)
constexpr double SIZE_AT[SIZES] = { 1 / 6., .25, 1 / 3., .375, .5, 2 / 3., .75, 1, 4 / 3., 1.5, 2, 8 / 3., 3, 4, 16 / 3., 6, 8, 12, 16 };
constexpr double EVERY_AT[EVERIES] = { 0, 4, 8, 12, 16, 24, 32, 64, 128, 256 };
constexpr double LENGTH_AT[LENGTHS] = { 2, 4, 6, 8, 12, 16, 32, 64 };
constexpr double START_AT[STARTS] = { 0, 1, 2, 4, 8, 16 };
constexpr int LINES = 24; // of the song that are remembered, a sixteenth
constexpr double HOLDS = 5.35; // seconds: the longest piece, at any rate
int pick(float p, int many) { return std::isfinite(p) ? std::clamp(int(std::lround(double(p) / 100 * (many - 1))), 0, many - 1) : 0; }
double u01(float p) { return p > 0 ? std::min(1.0, double(p) / 100) : 0; }
double lin(float p, double a, double b) { return a + (b - a) * u01(p); }
int whole(float p, int a, int b) { return a + pick(p, b - a + 1); }
double gain(double db) { return s88m::pow(10.0, db / 20); }
uint32_t mix(uint32_t a, uint32_t b) { uint32_t h = a ^ (b * 0x9E3779B9u + 0x7F4A7C15u); h = (h ^ h >> 16) * 0x85EBCA6Bu; h = (h ^ h >> 13) * 0xC2B2AE35u; return h ^ h >> 16; }
double die(uint32_t h, uint32_t k) { return double(mix(h, k) >> 8) / double(1 << 24); }
double soft(double x) { return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); }
double least(double sr) { double n = 1 << 18; while (n < sr * (HOLDS + 0.11)) n *= 2; return n; }
} // namespace

float unset(int q) {
    constexpr float HEAD[STEPS] = { 0, 0, 56, 25, 0, 39, 67, 11, 14, 100, 0, 0, // (whole numbers, as the .spl has them)
                                    50, 50, 0, 0, 0, 100, 0,
                                    0, 50, 32, 100, 0, 0, 50, 0 };
    if (q < 0 || q >= COUNT) return 50;
    if (q < STEPS) return HEAD[q];
    const int k = (q - STEPS) / EACH;
    switch ((q - STEPS) % EACH) { case SLICE: return sliceAt(k + 1); case HIGH: return 50; default: return 100; }
}
bool steps(int q) {
    if (q >= STEPS) return (q - STEPS) % EACH < LOUD;
    switch (q) { case CHANCE: case VARY: case FILTER: case FALL: case STOP: case PAN: case GATE: case LEVEL: case EDGE: case DICE: return false; default: return true; }
}
static int held(const float* p) { const int st = whole(p[PITCH], -12, 12); return st > 0 ? 400 : st < 0 || pick(p[TURN], 3) || u01(p[STOP]) > 0.005 ? 220 : 24; }
// (timed by tests/sawmill.cpp beside HALL 16: a piece read between its places, and a seam to another. Up: a longer sum)
int cost(const float* p) {
    if (pick(p[PLAYS], 2) == SLICES) {
        // (every step, whatever the metre; and what a hand may hold at any time)
        bool turned = u01(p[DICE]) > 0, up = false;
        for (int j = 0; j < MOST; ++j) { const float* s = p + STEPS + j * EACH; const int st = whole(s[HIGH], -24, 24); turned = turned || st != 0 || slice(s[SLICE]) < 0; up = up || st > 0; }
        return std::max(held(p), up ? 400 : turned ? 220 : 24);
    }
    return held(p);
}
// (what is called a bar is a bar of the song's metre. Beats and notes are what they are in any)
double size(float p, double bar) { const int k = pick(p, SIZES); return k == SIZES - 1 ? bar : SIZE_AT[k]; }
double every(float p, double bar) { const int k = pick(p, EVERIES); return k == 4 || k > 5 ? EVERY_AT[k] / 16 * bar : EVERY_AT[k]; }
double length(float p, double bar) { const int k = pick(p, LENGTHS); return k > 4 ? LENGTH_AT[k] / 16 * bar : LENGTH_AT[k]; }
double offset(float p, double every, double length) { const double o = double(whole(p, 0, 63)) * 4; return o < every ? o : std::max(0.0, every - std::max(4.0, length)); }
int slices(float p, double bar, double* len) {
    double l = 2.0 / (1 << pick(p, 3)); const auto many = [&] { return std::max(1, int(std::ceil(bar / l - 1e-6))); };
    while (many() > MOST) l *= 2;
    if (len) *len = l; return many();
}
int slice(float p) { return whole(p, -MOST, MOST); }
float sliceAt(int s) { return std::round(float(s + MOST) * 100 / float(2 * MOST)); }
double longest(double) { return HOLDS; }

void Sizes::begin(const float* p, double first, double span, double bar) {
    change = pick(p[CHANGE], CHANGES); after = whole(p[AFTER], 1, 8); until = size(p[UNTIL], bar);
    len = first; scale = 1; go();
    if ((change != FASTER && change != SLOWER) || span <= 0) return;
    // (a run that ends lands on its end)
    double sum = 0; int n = 0;
    while (sum < span - EPS && n < 4096) { sum += len; next(); ++n; }
    if (sum - len > 0 && n > 1) scale = span / sum;
    len = first; go();
}
void Sizes::go() { stage = 0; left = after; }
void Sizes::next() {
    const double f = s88m::pow(2.0, 0.5 / after);
    if (change == FASTER) { if (len > until) len = std::max(len / f, until); return; }
    if (change == SLOWER) { if (len < until) len = std::min(len * f, until); return; }
    if (change == SAME || --left > 0) return;
    // halves: each size as long as the first one was. Doubles: each size as often
    if (change == HALVES) { if (len / 2 >= until - EPS) { len /= 2; ++stage; left = after << stage; } else left = 1 << 30; }
    else { if (len * 2 <= until + EPS) { len *= 2; left = after; } else left = 1 << 30; }
}

namespace {
// a windowed sine, read between its places
struct Between {
    static constexpr int HALF = 8, FINE = 128;
    float k[HALF * FINE + 2];
    Between() {
        for (int i = 0; i < HALF * FINE + 2; ++i) {
            const double x = double(i) / FINE, w = x >= HALF ? 0 : 0.42 + 0.5 * std::cos(PI * x / HALF) + 0.08 * std::cos(2 * PI * x / HALF);
            k[i] = float(x < 1e-9 ? 1 : std::sin(PI * x) / (PI * x) * w);
        }
    }
    float at(double x) const { const double q = std::fabs(x) * FINE; const int i = int(q); return i > HALF * FINE ? 0 : k[i] + (k[i + 1] - k[i]) * float(q - i); }
};
const Between& between() { static const Between b; return b; }

enum Kind { NOTHING, COMES, PIECE };
struct Voice {
    int kind = COMES, dir = 1;
    bool straight = true;        // read sample for sample
    double at = 0, rate = 1;     // where it reads (samples since the start), and how fast on its line
    double line = 0, len = 0;    // where its line fell, and how long it is
    double close = FAR, edge = 1; // where it begins to go down, and how long that takes
    double stop = 0;             // how much slower it is at its end
    double top = 0;              // backwards: where it turns, on its line
    float l = 1, r = 1;          // how loud each side is
    float was = 1;               // how loud it was when it began to give way
    double a1 = 0, a2 = 0, a3 = 0, k = 0, s1[2] = {}, s2[2] = {}; int filter = 0; // (1 closes from the top, 2 from the bottom)
};
// what a step of the pattern, or a repeat, comes to. have: how long the sound is that it is made of (0: as len)
struct What { int kind = COMES; double from = 0, line = 0, len = 0, have = 0, rate = 1, gate = 1, stop = 0, loud = 1, pan = 0, dark = 0; int dir = 1, repeat = 0; };

class Mill final : public fxl::Fx {
public:
    void prepare(double rate) override {
        sr = rate; (void)between();
        N = int64_t(least(sr)); mask = N - 1;
        ring.assign(size_t(N) * 2, 0.f);
        reset();
    }
    void reset() override {
        // (what the ring has is what lies between from and to: nothing else is read, so nothing need be wiped)
        now = from = to = resume = since = 0; writing = true; paused = false; begun = false; clean = true; still = 0;
        voices = 1; v[0] = Voice(); up = 1; run = Run(); step = Step(); held = false; lastTrig = -FAR; wait = FAR; moved = 0;
        first = nextLine = 0; clock.forget();
        std::fill_n(parts, PARTS, 0.f); part = 0; phase = 0; levelNow = -1; dryNow = -1;
    }
    void missed() override { if (!clean) reset(); } // (out of the way for a while: what it holds is of another time)
    bool waiting() const override { return run.on && still < int64_t(sr / 2); }
    int meters(float* m) const override {
        const Voice& q = v[voices - 1];
        const bool piece = q.kind == PIECE; const double long_ = bar / std::max(1e-9, inc);
        std::fill_n(m, METERS, 0.f);
        m[0] = float(phase);
        const bool shut = q.kind == NOTHING || double(now) > q.close + q.edge;
        double away = phase - (double(now) - q.at) / long_; away -= std::floor(away);
        m[1] = piece && !shut ? float(away) : -1.f;
        m[2] = shut ? 3.f : !piece ? 0.f : run.on && run.k > 0 ? 1.f : 2.f;
        m[3] = float(run.on ? run.len : 0);
        m[4] = float(run.on ? run.cut : 0); m[5] = float(run.on ? run.k : 0); m[6] = float(part);
        for (int i = 0; i < 8; ++i) m[7 + i] = parts[(part - i + PARTS) % PARTS];
        m[15] = float(step.j);
        return METERS;
    }
    void process(const float* s, float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) override {
        p = s; seed = mix(c.seed, uint32_t(whole(p[SEED], 1, 100))); clean = false;
        song_ = c.grid ? *c.grid : SongGrid(); if (!(song_.bar >= 0.25)) song_.bar = 16; song_.length = std::max(0.0, song_.length); bar = song_.bar;
        clock.begin(song_, c.pos16, c.inc16, c.bpm, sr, c.running, still > 0 && !run.on, xl, xr, n);
        const bool slices = pick(p[PLAYS], 2) == SLICES;
        const int heard = pick(p[HEARD], 3);
        dryTo = heard == OVER ? 1.f : 0.f; ownTo = heard == INPLACE || (slices && heard == ONLY) ? 1.f : 0.f;
        levelTo = float(gain(std::round(lin(p[LEVEL], -24, 24) * 100) / 100)); if (levelNow < 0) { levelNow = levelTo; }
        if (dryNow < 0) { dryNow = dryTo; ownNow = ownTo; }
        for (int i = 0, end = 0; i < n; i = end) {
            // (as far as the tempo stays, and no other clock begins)
            end = std::min(n, i + std::max(1, clock.until(i))); if (clock.fresh > i) end = std::min(end, clock.fresh);
            const bool other = i == clock.fresh;
            // (what a hand holds goes on, whatever wakes the clock)
            if (other && run.on && run.hand) moved = here + inc - clock.raw(i); else if (other || !clock.still()) moved = 0;
            const double by = std::max(1e-7, clock.inc(i)), q0 = clock.raw(i) + moved;
            if (begun && std::fabs(by - inc) > inc * 1e-12) bend(inc / by, by);
            inc = by;
            if (!begun || (i == 0 && clock.jumped) || (other && !(run.on && run.hand))) jump(q0);
            lines(q0, end - i);
            if (slices != step.on) { step = Step(); step.on = slices; if (!run.on) { run = Run(); base(q0, true); } else if (slices) seat(q0); }
            else if (slices && begun && (step.bar != bar || step.many != sawmill::slices(p[CUT], bar))) { seat(q0); if (!run.on || run.k == 0) base(q0, true); } // (cut finer or coarser: on the new lines at once)
            begun = true;
            hand(q0);
            for (int k = i; k < end;) {
                const double q = q0 + inc * (k - i);
                double next = FAR;
                for (int guard = 0; guard < 16; ++guard) { next = due(q); if (next > q + EPS) break; }
                const double ahead = (next - EPS - q) / inc;
                int m = ahead >= end - k ? end - k : std::clamp(int(std::ceil(ahead)), 1, end - k);
                if (resume > now) m = int(std::min(int64_t(m), resume - now));
                else if (resume > 0) { resume = 0; writing = true; }
                render(xl + k, xr + k, yl + k, yr + k, m, q, slices);
                k += m; here = q + inc * (m - 1);
            }
        }
    }

private:
    static constexpr int ROOM = 4096; // (lines remembered: ten bars and more)
    double sr = 48000; int64_t N = 1 << 18, mask = N - 1;
    std::vector<float> ring;
    const float* p = nullptr;
    uint32_t seed = 0;
    int64_t now = 0, from = 0, to = 0, still = 0; // samples since the start, the first and the last that the ring has, and how long all has been silent
    int64_t resume = 0, since = 0; // (after a wait: when what gave way has gone)
    bool writing = true, clean = true, begun = false, held = false;
    // ---- the song's place. q: the transport's sixteenths, or its own clock's while that stands (moved: held by hand past its beginning)
    HeardClock clock; SongGrid song_; double bar = 16, inc = 1e-4, moved = 0, here = 0;
    int64_t first = 0, nextLine = 0; double lineAt[ROOM] = {}; // (the lines from first on, but not more than ROOM, are known)
    // ---- what sounds
    static constexpr int VOICES = 4;
    Voice v[VOICES]; int voices = 1; double up = 1, upBy = 1, same = 0; // (the last is the one that comes up; how far; how alike it is to the others)
    float levelNow = -1, levelTo = 1, dryNow = -1, dryTo = 0, ownNow = 1, ownTo = 1;
    struct Run { bool on = false, hand = false, ready = false; double L = 0, end = FAR, at = 0, len = 0, next = FAR, seam = FAR, lead = 0; double src = 0, cut = 0; int k = 0; Sizes sizes; } run;
    struct Bar { double at = 0, begin = 0, end = 16, no = 0; }; // (where it would begin, and does: a loop may come back in the middle of it; its end; which one)
    struct Step { bool on = false, ready = false; int j = 0, many = 0; double bar = 0, len = 1, line = -FAR, next = FAR; Bar in; double seam = FAR, lead = 0; What what; } step;
    double lastTrig = -FAR, wait = FAR, waitEnd = FAR, waitLen = 1; bool waitHand = false, waitMid = false; Sizes waitSizes;
    float parts[PARTS] = {}; int part = 0; double phase = 0;

    // ------------------------------------------------------------ the song's lines
    void lines(double q0, int n) {
        const double end = q0 + inc * n;
        while (double(nextLine) / LINES < end) { lineAt[nextLine & (ROOM - 1)] = double(now) + (double(nextLine) / LINES - q0) / inc; ++nextLine; }
    }
    /** another tempo: what sounds is stretched to it from here on, so a piece still ends where the next begins */
    void bend(double by, double inc_) {
        const double t = double(now);
        for (int i = 0; i < voices; ++i) { Voice& o = v[i]; o.line = t + (o.line - t) * by; o.len *= by; if (o.close < FAR) o.close = t + (o.close - t) * by; }
        if (run.ready) run.seam = run.next - run.lead * inc_;
        if (step.ready) step.seam = step.next - step.lead * inc_;
    }
    /** the place in the song: a loop begins again */
    double song(double q) const { return clock.still() ? q - moved : song_.place(q - moved); }
    double seam(double q) const { return clock.still() ? FAR : q + song_.seam(q - moved); }
    /** the bar of the song's metre that a place is in */
    Bar barOf(double q) const {
        Bar b; const double P = song(q); b.no = std::floor(P / bar + EPS); b.at = q - (P - b.no * bar); b.begin = b.at; b.end = std::min(b.at + bar, seam(q));
        if (!clock.still() && song_.length > 0 && q - moved >= song_.from - EPS) b.begin = std::max(b.at, q - (P - song_.start));
        return b;
    }
    /** the last line of a grid at a place, or the next. A bar begins it again */
    double line(double q, double grid, bool next = false) const {
        const Bar b = barOf(q); double at = b.at + std::floor((q - b.at) / grid + 1e-6) * grid;
        if (next && at < q - 1e-6) at = std::min(at + grid, b.end);
        return at;
    }
    void jump(double q) {
        first = nextLine = int64_t(std::ceil(q * LINES - 1e-5));
        const bool on = step.on;
        run = Run(); step = Step(); step.on = on; held = false; wait = FAR; waitHand = false; lastTrig = -FAR;
        if (on) base(q, true);
        else if (voices > 1 || v[0].kind != COMES || v[0].close < FAR) { What w; w.line = double(now); open(w, 0, tiny()); }
        again(); since = std::max(now, resume);
        // in the middle of a run: from its next line on, in its own sizes
        const double e = every(p[EVERY], bar), P = song(q);
        if (step.on || e <= 0) return;
        const double long_ = length(p[LENGTH], bar), o = offset(p[OFFSET], e, long_), n = std::floor((P - o) / e + EPS), t = o + n * e;
        if (P - t < inc || !hits(n) || t < -EPS || (seam(q) < FAR && q - moved >= song_.from && song_.length > 0 && t < song_.start - EPS)) return;
        const double end = std::min(q + (t + long_ - P), seam(q)); double L = q + t - P;
        waitSizes.begin(p, piece(n), long_, bar);
        for (int k = 0; L < q - EPS && k < 4096; ++k) { L += waitSizes.now(); waitSizes.next(); }
        if (L + waitSizes.now() < end - EPS) { wait = L; waitEnd = end; waitLen = waitSizes.now(); waitMid = true; }
    }
    /** where a line fell in the ring, or where it will */
    double sampleOf(double q, double here_) const {
        const double x = q * LINES; const int64_t k = int64_t(std::floor(x + 1e-6)); const double f = x - double(k);
        if (q <= here_ + EPS && k >= first && k < nextLine && k >= nextLine - ROOM) {
            const double a = lineAt[k & (ROOM - 1)]; if (f < 1e-6) return a;
            if (k + 1 < nextLine) return a + (lineAt[(k + 1) & (ROOM - 1)] - a) * f;
        }
        return double(now) + (q - here_) / inc;
    }
    bool remembers(double q) const { const int64_t k = int64_t(std::floor(q * LINES + 1e-6)); return k >= first && k < nextLine && k >= nextLine - ROOM && lineAt[k & (ROOM - 1)] >= double(std::max(since, from)) - 1; }

    // ------------------------------------------------------------ the runs that come by themselves
    uint32_t dice(double n) const { return mix(seed, uint32_t(int64_t(n)) * 2u + 1u); }
    bool hits(double n) const { return die(dice(n), 1) < u01(p[CHANCE]); }
    /** the first size of the run that begins there: its own, or by the dice a half, a triplet or a double of it */
    double piece(double n) const {
        const double d = size(p[SIZE], bar), most = length(p[LENGTH], bar) / 2; const uint32_t h = dice(n);
        if (die(h, 2) >= u01(p[VARY])) return fits(d);
        const double u = die(h, 3), e = u < 0.45 ? d / 2 : u < 0.7 ? d * 2 / 3 : d * 2;
        return fits(e < 1 / 6. || e > std::max(most, d) || e > bar ? d : e);
    }
    double fits(double d) const { return beatFits(d / inc, longest(sr) * sr) * inc; }
    struct Trig { double q, n; };
    Trig after(double q, bool here) const {
        const double e = every(p[EVERY], bar); if (e <= 0) return { FAR, 0 };
        const double o = offset(p[OFFSET], e, length(p[LENGTH], bar)), P = song(q), slack = here ? -inc - 1e-6 : 1e-6, turn = seam(q); // (here: one that fell since the last sample too)
        double n = std::ceil((P + slack - o) / e), t = o + n * e, back = q - P;
        if (back + t >= turn - 1e-6) { // (the loop comes round first)
            back = turn - song_.start; n = std::ceil((song_.start - 1e-6 - o) / e); t = o + n * e;
            if (song_.length > 0 && t >= song_.start + song_.length - 1e-6) return { FAR, 0 };
        }
        return { back + t, n };
    }
    void begin(double L, double d, double end, bool byHand, double q, const Sizes* mid = nullptr) {
        run = Run(); run.on = true; run.hand = byHand; run.L = run.at = L; run.end = end;
        run.src = sampleOf(L, q); { const Bar b = barOf(L + EPS); run.cut = (L - b.at) / bar; run.cut -= std::floor(run.cut); }
        if (mid) run.sizes = *mid; else run.sizes.begin(p, d, byHand ? 0 : end - L, bar); run.len = run.sizes.now();
        // (held since a line that is past: how many times it has gone round)
        while (run.at + run.len <= q + EPS && run.k < 100000) { run.at += run.len; ++run.k; run.sizes.next(); run.len = run.sizes.now(); }
        if (step.on) { if (run.k > 0) cut(q, tiny()); return; }
        if (run.k > 0 || u01(p[STOP]) > 0.005) cut(q, run.k > 0 ? tiny() : edge(run.len));
        else if (u01(p[GATE]) < 0.995) { What w = repeat(q); w.kind = COMES; w.gate = lin(p[GATE], 0.05, 1); open(w, 0, tiny()); }
    }
    What repeat(double q) const {
        What w; w.kind = PIECE; w.repeat = run.k;
        w.from = run.src; w.line = sampleOf(run.at, q); w.len = run.len / inc;
        const int turn = pick(p[TURN], 3), n = run.k;
        w.dir = n > 0 && (turn == 2 || (turn == 1 && n % 2)) ? -1 : 1;
        w.rate = s88m::exp2(std::clamp(whole(p[PITCH], -12, 12) * n, -24, 24) / 12.0);
        w.gate = lin(p[GATE], 0.05, 1); w.stop = u01(p[STOP]);
        w.loud = gain(-std::min(80.0, lin(p[FALL], 0, 12) * n));
        w.pan = n == 0 ? 0 : (n % 2 ? -1 : 1) * u01(p[PAN]);
        w.dark = lin(p[FILTER], -1, 1) * n;
        return w;
    }
    void cut(double q, double e) { open(repeat(q), run.lead, e); }

    // ------------------------------------------------------------ the pattern
    /** where a slice of a bar begins: on the song's lines, swung as its notes are */
    double lineIn(const Bar& b, int j) const { const double at = b.no * bar; return j <= 0 ? b.at : std::min(b.end, b.at + song_.swayed(at + j * step.len) - at); }
    /** what a step plays: its slice from this bar if it has gone by, else from the last one */
    What stepAt(const Bar& b, int j, double L, double next, double q) const {
        const int C = step.many;
        const auto of = [&](int k, int what) { return p[STEPS + k * EACH + what]; };
        int s = slice(of(j, SLICE)); double st = whole(of(j, HIGH), -24, 24), open_ = lin(of(j, OPEN), 0.05, 1);
        const int beat = std::clamp(int(std::lround(4 / step.len)), 1, C), beats = std::max(2, C / beat);
        const uint32_t h = mix(dice(b.no), uint32_t(j) + 77u);
        if (j > 0 && die(h, 1) < u01(p[DICE])) { // (the first step stands. Another beat's same place, the step before again, backwards, shorter, or on a weak place nothing)
            const double u = die(h, 2); const int a = std::abs(s);
            if (u < 0.35 && a) s = (a - 1 + beat * (1 + int(die(h, 3) * (beats - 1)))) % C + 1;
            else if (u < 0.6) s = slice(of(j - 1, SLICE));
            else if (u < 0.75) s = -s;
            else if (u < 0.88) open_ *= 0.5;
            else if (j % beat) s = 0;
        }
        What w; w.line = sampleOf(L, q); w.len = (next - L) / inc; w.gate = open_; w.loud = u01(of(j, LOUD));
        if (s == 0 || w.loud <= 0) { w.kind = NOTHING; return w; }
        const int m = (std::abs(s) - 1) % C; w.dir = s < 0 ? -1 : 1;
        if (m == j && s > 0 && st == 0) return w; // (its own: as it comes)
        w.rate = s88m::exp2(st / 12);
        const Bar in = m < j ? b : barOf(b.begin - 1e-5); // (its own, turned or pitched: the last bar's. This one's has not been heard yet)
        const double src = lineIn(in, m), till = std::min(in.end, lineIn(in, m + 1));
        const double x = sampleOf(src, q);
        if (src < in.begin - 1e-4 || till - src < 0.02 || !remembers(src) || double(now) + 2 * w.len - x > double(N) - 0.04 * sr) { w.dir = 1; w.rate = 1; return w; } // (not held: as it comes)
        w.kind = PIECE; w.from = x; w.have = sampleOf(till, q) - x;
        return w;
    }
    /** what sounds when no run does */
    void base(double q, bool soon) {
        if (!step.on) { What w; open(w, run.lead, soon ? tiny() : edge(run.len > 0 ? run.len : 1)); return; }
        seat(q + (soon ? 0 : run.lead * inc));
        const What w = stepAt(step.in, step.j, step.line, step.next, q);
        if (v[voices - 1].close == FAR && v[voices - 1].kind == COMES && w.kind == COMES && goesOn(w)) return;
        open(w, run.lead, soon ? tiny() : edge(step.len));
    }
    /** the step that a place is in, and its two lines */
    void seat(double q) {
        step.bar = bar; step.many = slices(p[CUT], bar, &step.len); step.in = barOf(q);
        int j = std::clamp(int(std::floor((q - step.in.at) / step.len + 1e-5)) + 1, 0, step.many - 1);
        while (j > 0 && lineIn(step.in, j) > q + 1e-5) --j;
        step.j = j; step.line = lineIn(step.in, j); step.next = lineAfter(step.in, j); step.ready = false;
    }
    double lineAfter(const Bar& b, int j) const { return j + 1 < step.many ? lineIn(b, j + 1) : b.end; }

    // ------------------------------------------------------------ what is due at a place. The next place where something is
    double due(double q) {
        double next = FAR;
        if (wait < FAR) {
            if (q >= wait - EPS) { const double L = wait; wait = FAR; if (waitHand) { if (held) begin(L, fits(size(p[SIZE], bar)), FAR, true, q); } else if (!run.on) begin(L, waitLen, waitEnd, false, q, waitMid ? &waitSizes : nullptr); waitMid = false; return q; }
            next = wait;
        }
        if (run.on) {
            if (!run.ready) {
                // (from half way, all that may lie close to the seam has been heard)
                const double half = std::min(run.at + run.len / 2, run.end - run.len / 4);
                if (q < half - EPS) next = std::min(next, half);
                else {
                    Sizes s = run.sizes; s.next();
                    const double then = run.at + run.len, d = s.now(); const bool ends = then >= run.end - 1e-6; const double T = ends ? run.end : then;
                    const bool back = !ends && (pick(p[TURN], 3) == 2 || (pick(p[TURN], 3) == 1 && (run.k + 1) % 2));
                    const double start = run.src; const bool was = v[voices - 1].kind == PIECE && v[voices - 1].dir < 0; // (one that ran backwards ends in its attack: that is not cut off early)
                    run.lead = lead(std::min(run.len, d) / inc, back || was, ends || back ? -1 : start, run.k > 0 && !was ? start + run.len / inc : -1);
                    run.next = T; run.seam = T - run.lead * inc; run.ready = true;
                }
            }
            if (run.ready) {
                if (q < run.seam - EPS) next = std::min(next, run.seam);
                else if (run.next >= run.end - 1e-6) { const double T = run.end; run.on = false; base(q, false); lastTrig = std::max(lastTrig, T - 1e-3); again(); return q; }
                else { run.at = run.next; ++run.k; run.sizes.next(); run.len = run.sizes.now(); run.ready = false; cut(q, edge(run.len)); return q; }
            }
        }
        if (step.on && (!run.on || run.k == 0)) {
            const double L = step.next, len = L - step.line;
            if (run.on && L >= run.at + run.len - 1e-6) return next;
            const bool same_ = L < step.in.end - 1e-6; const Bar then = same_ ? step.in : barOf(L + 1e-5); // (the next one's bar)
            int j = step.j + 1; if (!same_) { j = 0; while (j + 1 < step.many && lineIn(then, j + 1) <= L + 1e-5) ++j; }
            const double after_ = lineAfter(then, j);
            if (!step.ready) {
                const double half = step.line + len / 2;
                if (q < half - EPS) return std::min(next, half);
                step.what = stepAt(then, j, L, after_, q);
                const Voice& c = v[voices - 1]; const bool piece = step.what.kind == PIECE && step.what.dir > 0, was = c.kind == PIECE && c.straight, back = c.kind == PIECE && c.dir < 0;
                step.lead = lead(std::min(len, after_ - L) / inc, step.what.dir < 0 || back, piece ? step.what.from : -1, was ? c.at + (step.what.line - double(now)) : -1);
                step.seam = L - step.lead * inc; step.ready = true;
            }
            if (q < step.seam - EPS) return std::min(next, step.seam);
            step.line = L; step.next = after_; step.in = then; step.j = j; step.ready = false;
            step.what.line = double(now) + (L - q) / inc; step.what.len = (after_ - L) / inc;
            if (!goesOn(step.what)) open(step.what, step.lead, edge(after_ - L));
            return q;
        }
        if (!step.on && !run.on) {
            const Trig t = after(q, true);
            if (t.q <= lastTrig + EPS) { const Trig u = after(std::max(q, lastTrig), false); return std::min(next, u.q > q + EPS ? u.q : q + 1e-3); }
            if (q < t.q - EPS) return std::min(next, t.q);
            lastTrig = t.q;
            if (!hits(t.n)) return q;
            double end = std::min(t.q + length(p[LENGTH], bar), seam(t.q + 1e-5)); // (what a loop comes back to is not the end of the last pass)
            for (Trig u = after(t.q, false); u.q < end - 1e-6; u = after(u.q, false)) if (hits(u.n)) { end = u.q; break; }
            wait = FAR; run.lead = 0;
            begin(t.q, piece(t.n), end, false, q);
            return q;
        }
        return next;
    }
    void hand(double q0) {
        const bool on = p[HOLD] >= 50;
        if (on == held) return;
        held = on;
        if (on) {
            const int s = pick(p[START], STARTS); const double d = fits(size(p[SIZE], bar)), g = s == STARTS - 1 ? bar : START_AT[s], grid = g > 0 ? g : std::min(d, bar), L = line(q0, grid);
            run.lead = 0;
            if (remembers(L)) { wait = FAR; begin(L, d, FAR, true, q0); }
            else { wait = line(q0, grid, true); waitHand = true; waitMid = false; }
            return;
        }
        if (waitHand) { wait = FAR; waitHand = false; }
        if (!run.on || !run.hand) return;
        // (let go on the line itself, the piece that has just begun is not wanted)
        if (pick(p[LETGO], 2) == 0 || q0 - run.at < std::min(0.02 * sr * inc, run.len / 4)) {
            const bool sounds = run.k > 0 || v[voices - 1].kind != COMES || v[voices - 1].close < FAR;
            run.on = false; run.lead = 0; lastTrig = q0;
            if (sounds && !(step.on && run.k == 0)) base(q0, true);
            again();
        } else { run.end = run.at + run.len; run.ready = false; run.hand = false; }
    }

    // ------------------------------------------------------------ seams
    /** the ring goes on, once nothing reads what it had to keep */
    void again() { if (!writing) resume = now + int64_t(1 / upBy) + 2; }
    double tiny() const { return 0.003 * sr; }
    double edge(double len16) const { return std::clamp(0.001 * s88m::pow(30.0, u01(p[EDGE])) * sr, 8.0, std::max(8.0, len16 / inc / 8)); }
    /** how long before the line the seam begins: ahead of any hit that came early, on either side of it. a, b: where the two sides stand on the line (-1: not known) */
    double lead(double len, bool back, double a, double b) const {
        const double e = edge(len * inc);
        if (p[FIND] < 50) return e + 0.0005 * sr;
        const double most = std::min(0.03 * sr, len / 3), usual = back ? e + 0.0005 * sr : std::max(e + 0.0005 * sr, std::min(0.012 * sr, len / 4));
        double w = std::max(early(a, most), early(b, most));
        w = w > 0 ? w + e + 0.0005 * sr : 0;
        return std::max(usual, std::min(w, len / 3 + e));
    }
    /** how long before a place the attack begins that is still sounding there; 0: none. A millisecond at a time, against the four before */
    double early(double x, double most) const {
        const int64_t at = std::llround(x); const int ms = std::max(8, int(sr * 0.001)), n = int(most / ms);
        if (x < 0 || n < 3 || at - int64_t(n + 5) * ms < std::max(from, since - int64_t(0.05 * sr)) || at > now) return 0;
        double e[40]; const int many = std::min(n + 5, 40); double top = 0;
        for (int i = 0; i < many; ++i) {
            double s = 1e-12;
            for (int64_t k = at - int64_t(many - i) * ms; k < at - int64_t(many - i - 1) * ms; ++k)
                for (int c = 0; c < 2; ++c) { const double y = double(tape(k, c)), d = y - double(tape(k - 1, c)); s += y * y + 4 * d * d; }
            e[i] = s; top = std::max(top, s);
        }
        double best = 4; int found = -1; // (four times the energy: 6 dB in a millisecond)
        for (int i = 4; i < many; ++i) {
            const double before = std::max(std::max(e[i - 1], e[i - 2]), std::max(e[i - 3], e[i - 4]));
            if (e[i] < top * 0.02) continue;
            const double next = i + 1 < many ? e[i + 1] : e[i], r = std::max(e[i], next) / before;
            if (r > best) { best = r; found = i; }
        }
        return found < 0 ? 0 : double(many - found) * ms;
    }
    float tape(int64_t k, int c) const { return k < from || k >= to ? 0 : ring[size_t((k & mask) * 2 + c)]; }
    /** the same sound going on: no seam */
    bool goesOn(const What& w) {
        Voice& c = v[voices - 1];
        const float loud = float(w.loud);
        if (w.kind != c.kind || w.gate < 0.995 || w.rate != 1 || w.dir < 0) return w.kind == NOTHING && c.kind == NOTHING;
        if (std::fabs(c.l - loud) > 1e-6f || double(now) > c.close) return false;
        if (w.kind == PIECE && (!c.straight || c.dir < 0 || std::fabs(c.at - double(now) - (w.from - w.line)) > 1.5)) return false;
        if (c.close < FAR) { if (c.close - c.line + c.edge < c.len * 0.999) return false; c.close = w.line + w.len - c.edge; }
        c.line = w.line; c.len = w.len;
        return true;
    }
    void open(const What& w, double lead_, double e) {
        // the others stand as loud as they are
        if (up < 1) { const double x = soft(up), n = 1 / std::sqrt(x * x + (1 - x) * (1 - x) + 2 * same * x * (1 - x)); for (int i = 0; i < voices; ++i) v[i].was *= float((i == voices - 1 ? x : 1 - x) * n); }
        else { v[0] = v[voices - 1]; v[0].was = 1; voices = 1; }
        if (voices == VOICES) { int q = 0; for (int i = 1; i < voices; ++i) if (v[i].was < v[q].was) q = i; for (int i = q; i + 1 < voices; ++i) v[i] = v[i + 1]; --voices; }
        const Voice old = v[voices - 1];
        Voice& n = v[voices++]; n = Voice();
        const double t = double(now); lead_ = std::max(0.0, lead_);
        n.kind = w.kind; n.dir = w.dir; n.line = w.line; n.len = w.len; n.edge = std::max(8.0, std::min(e, std::max(8.0, w.len / 8)));
        n.l = float(w.loud * std::sqrt(2.0) * s88m::cos((1 + w.pan) * PI / 4)); n.r = float(w.loud * std::sqrt(2.0) * s88m::sin((1 + w.pan) * PI / 4));
        if (w.pan == 0) n.l = n.r = float(w.loud);
        if (w.kind != NOTHING && w.len > 0) {
            const double have = w.have > 0 ? w.have : w.len, pad = 8 * wide(w.rate) + 2;
            double long_ = w.gate * w.len; if (w.rate > 1 || w.have > 0) long_ = std::min(long_, have / w.rate);
            if (w.kind == PIECE && w.dir > 0) long_ = std::min(long_, (double(N) - 0.05 * sr) / w.rate); // (what is held, and no more)
            // (backwards from its end, or from the last that has been heard)
            if (w.dir < 0) { n.top = std::min(w.from + std::min(w.len, have), w.line - pad); long_ = std::max(0.0, std::min(long_, (n.top - w.from) / w.rate)); }
            if (w.kind == PIECE || w.gate < 0.995) n.close = w.line + long_ - n.edge;
        }
        if (w.kind == PIECE) {
            const double dt = t - w.line; n.rate = w.rate; n.stop = w.stop;
            n.straight = w.dir > 0 && w.rate == 1 && w.stop <= 0.005;
            if (n.straight) n.at = t + std::floor(w.from - w.line + 0.501);
            else if (w.dir > 0) { const double u = std::max(0.0, dt); n.at = w.from + w.rate * (dt - w.stop * u * u / (2 * w.len)); }
            else { const double u = std::max(0.0, dt); n.at = n.top - w.rate * (std::hypot(dt, TURNS) - w.stop * u * u / (2 * w.len)); }
            if (!n.straight) n.at = std::min(n.at, t - 8 * wide(n.rate) - 2);
            if (std::fabs(w.dark) > 0.004) {
                n.filter = w.dark < 0 ? 1 : 2;
                const double hz = w.dark < 0 ? std::max(120.0, 16000 * s88m::exp2(2 * w.dark)) : std::min(6000.0, 30 * s88m::exp2(1.5 * w.dark));
                const double g = s88m::tan(PI * std::min(hz, sr * 0.45) / sr); n.k = 1.2; n.a1 = 1 / (1 + g * (g + n.k)); n.a2 = g * n.a1; n.a3 = g * n.a2;
            }
        }
        up = 0; upBy = 1 / std::max(8.0, e);
        same = alike(old, n, std::min(int(e), 512));
    }
    static constexpr double TURNS = 12; // (samples: how round the corner is where a piece turns back. Before its line it goes up to it)
    static double wide(double rate) { return std::clamp(rate, 1.0, 2.5); }
    /** how alike two voices are, 0..1, just before now */
    double alike(const Voice& a, const Voice& b, int n) const {
        const auto stands = [&](const Voice& q) { return q.kind == NOTHING || q.dir < 0 || (q.kind == PIECE && !q.straight) ? -1.0 : q.kind == COMES ? double(now) : q.at; };
        const double x = stands(a), y = stands(b); if (x < 0 || y < 0) return 0;
        const int64_t i = std::llround(x) - n, j = std::llround(y) - n; if (i == j) return 1;
        double ab = 0, aa = 1e-12, bb = 1e-12;
        for (int k = 0; k < n; k += 2) for (int c = 0; c < 2; ++c) { const double s = double(tape(i + k, c)), t = double(tape(j + k, c)); ab += s * t; aa += s * s; bb += t * t; }
        return std::clamp(ab / std::sqrt(aa * bb), 0.0, 1.0);
    }

    // ------------------------------------------------------------ the sound
    void read(double at, double rate, int64_t end, float out[2]) const { // (end: the first sample that has not been heard)
        const Between& b = between(); const double w = wide(rate), one = 1 / w; const int half = int(8 * w);
        const int64_t i = int64_t(std::floor(at)); const double f = at - double(i);
        float l = 0, r = 0;
        for (int k = -half + 1; k <= half; ++k) {
            const int64_t z = i + k; if (z < from || z >= end) continue;
            const float g = b.at((k - f) * one); const float* s = &ring[size_t((z & mask) * 2)]; l += g * s[0]; r += g * s[1];
        }
        out[0] = l * float(one); out[1] = r * float(one);
    }
    void render(const float* xl, const float* xr, float* yl, float* yr, int m, double q, bool slices) {
        // the ring. It waits while what it would write over is still held
        if (writing && run.on && run.k > 0) { const double S = run.src - 0.045 * sr; if (double(now + m) - S > double(N)) writing = false; }
        float loud = 0;
        const bool goes = finite(xl, xr, m, loud);
        if (writing) {
            if (paused) { from = now; paused = false; }
            if (still < N || loud > 0) for (int j = 0; j < m; ++j) { float* s = &ring[size_t(((now + j) & mask) * 2)]; s[0] = goes ? xl[j] : fine(xl[j]); s[1] = goes ? xr[j] : fine(xr[j]); }
            from = std::max(from, now + m - N); to = now + m;
        } else paused = true;
        // the picture's bar
        { const Bar in = barOf(q); double b = (q - in.at) / bar; b -= std::floor(b); phase = b; const int k = std::min(PARTS - 1, int(b * PARTS)); if (k != part) { part = k; parts[k] = 0; } parts[k] = std::max(parts[k], loud); }
        Voice& one = v[voices - 1];
        const bool steady = std::fabs(dryNow - dryTo) < 1e-6f && std::fabs(ownNow - ownTo) < 1e-6f && std::fabs(levelNow - levelTo) < 1e-6f;
        if (up >= 1 && voices > 1) { v[0] = one; v[0].was = 1; voices = 1; }
        Voice& q1 = v[voices - 1];
        const bool bare = up >= 1 && q1.kind == COMES && double(now + m) <= q1.close && q1.l == 1.f && steady && (!slices || levelNow == 1.f);
        if (bare) {
            if (ownNow + dryNow == 1.f) { std::copy_n(xl, m, yl); std::copy_n(xr, m, yr); }
            else { std::fill_n(yl, m, 0.f); std::fill_n(yr, m, 0.f); }
            still = loud > 1e-6f ? 0 : still + m; now += m; return;
        }
        if (still > N && loud <= 1e-6f) { // (asleep: every voice goes on, unheard)
            std::fill_n(yl, m, 0.f); std::fill_n(yr, m, 0.f);
            for (int i = 0; i < voices; ++i) v[i].at += v[i].dir * v[i].rate * m;
            up = std::min(1.0, up + upBy * m); still += m; now += m; return;
        }
        const float k = float(1 - s88m::exp(-1 / (0.005 * sr)));
        float top = loud;
        for (int j = 0; j < m; ++j) {
            const double t = double(now + j);
            if (!steady) { const auto go = [&](float& a, float b) { a += (b - a) * k; if (std::fabs(b - a) < 1e-5f) a = b; }; go(dryNow, dryTo); go(ownNow, ownTo); go(levelNow, levelTo); }
            double gIn = 1, gOut = 0;
            if (up < 1) { const double x = soft(up), n = 1 / std::sqrt(x * x + (1 - x) * (1 - x) + 2 * same * x * (1 - x)); gIn = x * n; gOut = (1 - x) * n; }
            float l = xl[j] * dryNow, r = xr[j] * dryNow;
            for (int i = 0; i < voices; ++i) {
                Voice& o = v[i];
                double g = i == voices - 1 ? gIn : gOut * double(o.was);
                float s[2] = { 0, 0 };
                if (o.kind == COMES) { s[0] = xl[j]; s[1] = xr[j]; g *= double(ownNow) * (slices ? double(levelNow) : 1); }
                else if (o.kind == PIECE) {
                    if (o.straight) { const int64_t z = int64_t(o.at); if (z >= from && z < to && z <= now + j) { const float* a = &ring[size_t((z & mask) * 2)]; s[0] = a[0]; s[1] = a[1]; } o.at += 1; }
                    else {
                        double rate = o.rate;
                        if (o.stop > 0) { const double u = std::clamp((t - o.line) / o.len, 0.0, 1.0), slow = 1 - o.stop * u; rate *= slow; g *= std::min(1.0, slow / 0.3); }
                        read(o.at, rate, std::min(to, now + j + 1), s);
                        if (o.dir > 0) o.at += rate; else { const double u = t + 0.5 - o.line; o.at -= rate * u / std::hypot(u, TURNS); }
                    }
                    if (o.filter) for (int c = 0; c < 2; ++c) {
                        const double x = double(s[c]), v3 = x - o.s2[c], v1 = o.a1 * o.s1[c] + o.a2 * v3, v2 = o.s2[c] + o.a2 * o.s1[c] + o.a3 * v3;
                        o.s1[c] = 2 * v1 - o.s1[c]; o.s2[c] = 2 * v2 - o.s2[c];
                        s[c] = float(o.filter == 1 ? v2 : x - o.k * v1 - v2);
                    }
                    g *= double(levelNow);
                } else continue;
                if (t > o.close) g *= 1 - soft((t - o.close) / o.edge);
                l += s[0] * float(g) * o.l; r += s[1] * float(g) * o.r;
            }
            if (up < 1) up = std::min(1.0, up + upBy);
            yl[j] = l; yr[j] = r; top = std::max(top, std::max(std::fabs(l), std::fabs(r)));
        }
        still = top > 1e-6f ? 0 : still + m; now += m;
    }
    bool paused = false;
    static float fine(float x) { return x > -16 && x < 16 ? x : 0; }
    static bool finite(const float* a, const float* b, int n, float& top) {
        float m = 0; bool ok = true;
        for (int i = 0; i < n; ++i) { const float x = std::fabs(a[i]), y = std::fabs(b[i]); ok = ok && x < 16 && y < 16; m = std::max(m, std::max(x < 16 ? x : 0, y < 16 ? y : 0)); }
        top = m; return ok;
    }
};
} // namespace
} // namespace sawmill
namespace fxl { std::unique_ptr<Fx> makeSawmill() { return std::unique_ptr<Fx>(new sawmill::Mill()); } }
} // namespace s88

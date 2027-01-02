// FEVER (docs/RACK-MACHINES.md): a digital poly synth that runs hot. Two oscillators, each a saw or a pulse, a swarm of up to nine saws, or a wave drawn
// from 64 partials; sync, frequency modulation and a ring between them; a third, a sub and a noise. Two filters in a row, side by
// side, one for each oscillator or one for each ear, and a shape that bends what goes between them. Three envelopes, three LFOs and sixteen routes, an
// arpeggiator of sixteen steps, and a chorus, a phaser, a delay and a room of its own.
// TEMPERATURE runs all of it hotter, each part by as much as the sound says: a swarm spreads, the shape bends more, envelopes are shorter, routes reach
// further, filters open. SWEAT: a voice that is held warms up by itself.
//
// It stands once for its track (Life::Instrument) with twelve voices inside, and reads which keys are down from the track's own notes, as VESPERS does: so
// the arpeggiator knows the chord, and there is one of each effect.
#include "MonoUnit.h"
#include "FxPack.h"
#include "OscLanes.h"
#include "Swarm.h"

namespace s88 {
namespace unit {
namespace {
using namespace digital; using analog::Bucket;
constexpr int BLOCK = 16, VOICES = 12, ROUTES = 16, STEPS = 16, SIZE = 1024, BANDS = 24; constexpr double TAU_ = 6.283185307179586;
enum { Classic, Swarm, Spectral }; enum { Row, Side, Split, Ears };
// what can move something, and what can be moved
enum From { FNone, FEnv1, FEnv2, FEnv3, FLfo1, FLfo2, FLfo3, FKey, FTouch, FPress, FWheel, FDice, FStep, FROMS };
enum To { TNone, TPitch, TPitch2, TWave1, TWave2, TWidth, TMix, TFm, TRing, TNoise, TCut1, TCut2, TPeak, TDrive, TLoud, TPan, TSpeed, TOS };
enum { Kind1, Table1, Wave1, Width1, Saws1, Semi1, Fine1, Vol1, Kind2, Table2, Wave2, Width2, Saws2, Semi2, Fine2, Vol2, Sync, Fm, Ring, Kind3, Semi3, Fine3, Vol3, SubShape, Sub, Noise, Color,
    Type1, Steep1, Cut1, Peak1, EnvCut1, Keys1, Type2, Steep2, Cut2, Peak2, EnvCut2, Keys2, Route, Balance, Bend_, Drive,
    Attack1, Decay1, Sustain1, Release1, Attack2, Decay2, Sustain2, Release2, Attack3, Decay3, Sustain3, Release3,
    Rate1, Shape1, Beat1, Again1, Rate2, Shape2, Beat2, Again2, Rate3, Shape3, Beat3, Again3,
    Arp, ArpRate, ArpOctaves, ArpGate, ArpSwing, ArpSteps, Hold,
    Chorus, ChorusRate, Phaser, PhaserRate, PhaserBack, Delay, DelayTime, DelayBack, DelayTone, Room, RoomSize,
    Heat, HotSpread, HotDrive, HotShort, HotReach, HotOpen, Sweat,
    Play, Glide, Tune, Bend, Wheel, Apart, Touch, Volume, ClockIn, ResetIn, Routes, Steps = Routes + 3 * ROUTES, INPUTS = Steps + 2 * STEPS };
static_assert(INPUTS <= maxIn);
// how many turns go to a beat, where an LFO keeps time; and how many beats a step of the arpeggiator or the delay is
constexpr double KEEPS[] = { 1 / 32., 1 / 16., 1 / 8., 1 / 4., 1 / 3., 1 / 2., 2 / 3., 3 / 4., 1, 4 / 3., 3 / 2., 2, 3, 4, 6, 8 };
constexpr double LONGS[] = { 1, .75, .5, 1 / 3., .25, 1 / 6., .125 }, TIMES[] = { .25, 1 / 3., .5, 2 / 3., .75, 1, 1.5, 2 };
// where the saws of a swarm stand, by how far it is spread: no two are as far from their neighbors
constexpr float PLACE[9] = { 0, -.52f, .5f, -1, .97f, -.24f, .27f, -.76f, .73f };
double roll_(uint32_t& r) { r = r * 1664525u + 1013904223u; return double(int32_t(r)) / 2147483648.; }
double wave_(double x) { const double p = x - std::floor(x), t = p < .5 ? 4 * p - 1 : 3 - 4 * p; return -t * (1.5 - .5 * t * t); }
uint32_t dice_(uint32_t a, uint32_t b) { uint32_t h = a * 2654435761u ^ (b + 0x9e3779b9u) * 2246822519u; h ^= h >> 15; h *= 3266489917u; return h ^ h >> 13; }
double chance(uint32_t h) { return double(h >> 7) / double(1 << 24) - 1; }
// an LFO's height, TURN turns in. Its steps and its drift are their own at every turn
double lfo_(int shape, double turn, uint32_t seed) {
    const double whole = std::floor(turn), p = turn - whole; const uint32_t n = uint32_t(int64_t(whole));
    switch (shape) { case 0: return wave_(p + .25); case 1: return p < .25 ? 4 * p : p < .75 ? 2 - 4 * p : 4 * p - 4; case 2: return 1 - 2 * p; case 3: return p < .5 ? 1 : -1; case 4: return chance(dice_(n, seed)); default: { const double a = chance(dice_(n, seed)), b = chance(dice_(n + 1, seed)); return a + (b - a) * p * p * (3 - 2 * p); } }
}

// ---- an envelope, looked at once in a block: up in a line, down and away by halves
struct Hump {
    enum { Rest, Up, Down, Off }; double v = 0; int at = Rest;
    void on(bool) { at = Up; }
    double go(double secs, double a, double d, double s, double r) {
        if (at == Up) { v += secs / std::max(.0008, a); if (v >= 1) { v = 1; at = Down; } }
        else if (at == Down) v += (s - v) * (1 - s88m::exp(-secs * 4.2 / std::max(.002, d)));
        else if (at == Off) { v -= v * (1 - s88m::exp(-secs * 4.6 / std::max(.003, r))); if (v < 4e-5) { v = 0; at = Rest; } }
        return v;
    }
};
// ---- a filter for two ears, two poles twice over. What it lets through is a mix of its input, its band and its low: so it goes from one kind to another without a break
struct Pair {
    float s1[2] = {}, s2[2] = {}, t1[2] = {}, t2[2] = {};
    struct Set { float g = .1f, k = 1, k2 = 1.85f, m0 = 0, m1 = 0, m2 = 1, n0 = 1, n1 = 0, n2 = 0, in = 1; };
    Set was; bool fresh = true;
    void rest() { *this = Pair(); }
    void run(const Set& to, int n, float* L, float* R) {
        if (fresh) was = to; fresh = false; const float by = 1 / float(n); Set d; const float* a = &was.g; const float* b = &to.g; float* q = &d.g; for (int i = 0; i < 10; ++i) q[i] = (b[i] - a[i]) * by;
        Set c = was; two x1 = both(s1[0], s1[1]), y1 = both(s2[0], s2[1]), u1 = both(t1[0], t1[1]), w1 = both(t2[0], t2[1]); const bool twice = was.n0 < .9999f || to.n0 < .9999f || was.n1 != 0 || to.n1 != 0 || was.n2 != 0 || to.n2 != 0; if (!twice) u1 = w1 = both(0, 0);
        for (int i = 0; i < n; ++i) {
            c.g += d.g; c.k += d.k; c.m0 += d.m0; c.m1 += d.m1; c.m2 += d.m2; c.in += d.in; const float a1 = 1 / (1 + c.g * (c.g + c.k)), a2 = c.g * a1, a3 = c.g * a2; two x = c.in * both(L[i], R[i]);
            { const two v3 = x - y1, v1 = a1 * x1 + a2 * v3, v2 = y1 + a2 * x1 + a3 * v3; x1 = 2.f * v1 - x1; y1 = 2.f * v2 - y1; x = c.m0 * x + c.m1 * v1 + c.m2 * v2; }
            if (twice) { c.n0 += d.n0; c.n1 += d.n1; c.n2 += d.n2; const float b1 = 1 / (1 + c.g * (c.g + 1.85f)), b2 = c.g * b1, b3 = c.g * b2; const two v3 = x - w1, v1 = b1 * u1 + b2 * v3, v2 = w1 + b2 * u1 + b3 * v3; u1 = 2.f * v1 - u1; w1 = 2.f * v2 - w1; x = c.n0 * x + c.n1 * v1 + c.n2 * v2; }
            L[i] = x[0]; R[i] = x[1];
        }
        was = to; for (int i = 0; i < 2; ++i) { s1[i] = x1[i]; s2[i] = y1[i]; t1[i] = u1[i]; t2[i] = w1[i]; }
        for (float* v : { s1, s2, t1, t2 }) for (int i = 0; i < 2; ++i) { if (!(std::fabs(v[i]) < 1e5f)) v[i] = 0; if (std::fabs(v[i]) < 1e-15f) v[i] = 0; }
    }
};
// ---- an oscillator: saws side by side, or a wave read from the tables
struct Osc {
    Stack s; Late out; Stack::Told told; Reader read_; float bend = .5f, gl = 0, gr = 0, was = .5f; int kind = -1; bool fresh = true; double base = 0; uint32_t from[Stack::MOST] = {};
    void rest() { *this = Osc(); }
    // (a swarm begins anywhere; the others at the same place every time, which is most of a bass's punch)
    void strike(int kind_, uint32_t& r) { kind = kind_; for (int i = 0; i < Stack::MOST; ++i) s.ph[i] = kind == Swarm ? uint32_t(int32_t(roll_(r) * 2147483647.)) : 0; s.ph[Stack::MOST - 1] = 0; fresh = true; was = .5f; out = Late(); }
    struct Set { int kind = 0, table = 0, saws = 7; double step = .01, wave = 0, width = .5, l = 1, r = 1, unlike = 0; };
    void set(const Set& q, int n) {
        kind = q.kind; base = std::min(q.step, .23); told = Stack::Told(); gl = float(q.l); gr = float(q.r);
        if (kind == Classic) {
            const double w = std::clamp(q.width, .04, .96), a = 1 - .3 * q.wave; if (fresh) { was = float(w); s.ph[1] = s.ph[0] + turns(w); }
            told.n = 4; for (int i = 0; i < 4; ++i) told.step[i] = uint32_t(base * WHOLE); const double st = std::clamp(base + (w - was) / n, 1e-6, .23); told.step[1] = uint32_t(st * WHOLE); was += float((st - base) * n); /* (an edge never goes back: a width that moves faster than the wave does gets there a little later) */ from[0] = 0; from[1] = turns(was); from[2] = from[3] = 0;
            told.l[0] = float(a * q.l); told.r[0] = float(a * q.r); told.l[1] = float(-a * q.wave * q.l); told.r[1] = float(-a * q.wave * q.r);
        } else if (kind == Swarm) {
            const int saws = std::clamp(q.saws, 1, 9); const double wide = q.width * q.width * .95 / 12, side = .15 + .85 * q.wave; double e = 1; for (int i = 1; i < saws; ++i) e += side * side; const double g = (1 - .25 * q.wave) * 1.12 / std::sqrt(.35 + .65 * e);
            told.n = 12; for (int i = 0; i < 9; ++i) {
                const double st = base * analog::pow2(wide * PLACE[i] * (1 + .07 * q.unlike * PLACE[(i + 4) % 9])); told.step[i] = uint32_t(std::min(.23, st) * WHOLE); from[i] = uint32_t(i) * 2654435769u;
                const double a = i >= saws ? 0 : i ? side * g : g, p = i == 0 ? 0 : (i & 1 ? -1 : 1) * (.9 - .09 * i); told.l[i] = float(a * q.l * (1 - std::max(0., p))); told.r[i] = float(a * q.r * (1 + std::min(0., p))); }
            if (!fresh && saws <= 4 && s.l[4] == 0 && s.l[5] == 0 && s.l[6] == 0 && s.l[7] == 0 && s.l[8] == 0) told.n = 4; else if (saws <= 8 && s.l[8] == 0 && s.r[8] == 0) told.n = 8;
        } else { bend = float(std::clamp(q.width, .08, .92)); told.n = 1; told.step[0] = uint32_t(base * WHOLE); from[0] = 0; told.l[0] = gl; told.r[0] = gr; read_.set(q.table, q.wave, base * .5 / std::min(bend, 1 - bend) * 1.0); }
        if (fresh) s.settle(told); else for (int i = 0; i < told.n; ++i) { told.l[i] = near(s.l[i], told.l[i]); told.r[i] = near(s.r[i], told.r[i]); } fresh = false; // (a level is some three blocks on its way)
    }
    static float near(float a, float to) { const float d = to - a; return std::fabs(d) < 2e-5f ? to : a + .3f * d; }
    float bent(float x) const { return x < bend ? .5f * x / bend : .5f + .5f * (x - bend) / (1 - bend); }
    void part(int a, int b, int n, const float* push) {
        if (kind != Spectral) { s.run(told, a, b, n, push, out); return; }
        uint32_t p = s.ph[0]; const uint32_t st = told.step[0]; const float dl = (told.l[0] - s.l[0]) / float(n), dr = (told.r[0] - s.r[0]) / float(n); float l = s.l[0] + dl * float(a), r = s.r[0] + dr * float(a); const bool plain = std::fabs(bend - .5f) < 1e-3f;
        for (int t = a; t < b; ++t) { p += st; l += dl; r += dr; const float x = float((push ? p + turns(push[t]) : p) >> 1) * (2 * PART), y = read_.at(plain ? x : bent(x)); out.l[t + 2] += y * l; out.r[t + 2] += y * r; }
        s.ph[0] = p;
    }
    // N ticks. WRAPS: where a master came round (the tick, and how long before it), for a slave that begins again with it
    struct Wrap { int t; float after; };
    void run(int n, const float* push, const Wrap* w, int wraps) {
        out.begin(n); int a = 0;
        for (int i = 0; i < wraps; ++i) {
            part(a, w[i].t, n, push); a = w[i].t;
            if (kind != Spectral) s.again(told, a, w[i].after, from, push, out);
            else { const uint32_t off = push ? turns(push[a]) : 0, was_ = s.ph[0] + uint32_t(double(told.step[0]) * (1 - w[i].after)) + off; const auto at = [&](uint32_t p) { const float x = float(p >> 1) * (2 * PART); return read_.at(bent(x)); }; const float h = at(off) - at(was_); out.jump(a, w[i].after, h * told.l[0], h * told.r[0]); s.ph[0] = uint32_t(int64_t(double(told.step[0]) * (w[i].after - 1.))); }
        }
        part(a, n, n, push); s.settle(told);
    }
    int wraps(int n, Wrap* w) const { int k = 0; uint32_t p = s.ph[0]; const uint32_t st = told.step[0]; for (int t = 0; t < n; ++t) { const uint32_t was_ = p; p += st; if (p < was_ && k < LONG) w[k++] = { t, std::min(.9999f, float(p) / float(st)) }; } return k; }
};

// ---- one voice
struct Voice {
    Osc o[3]; Pair f[2]; Bent bent[2]; Hump env[3]; int key = -1; bool gate = false, sounds = false, fresh = true; double oct = 8, octTo = 8, vel = .8, force = 1, age = 0, left = -1; uint32_t seed = 1, r = 1; long long born = 0;
    double lfo[3] = {}, turn[3] = {}, dice = 0, heat = 0, loud = 0; float mod = 0, fmWas = 0, pushed = 0, level[6] = {}, dc[2] = {}, nl[2] = {}, nh[2] = {}, gain[2] = {}, bal = 0, drive = 0, subWas = 0; uint32_t sub = 0, hiss = 1;
    double to[TOS] = {}; float ring[SIZE] = {}; int at = 0;
};

struct Echo { // a long line for each ear. Where it is read from is changed by going from one place to another, not by sliding there
    std::vector<float> l, r; int w = 0, mask = 0; double now = 0, next = 0, over = 1, dark[2] = {}, low[2] = {};
    void make(double sr) { int n = 1; while (n < int(1.3 * sr)) n *= 2; l.assign(size_t(n), 0); r.assign(size_t(n), 0); mask = n - 1; }
    void rest() { std::fill(l.begin(), l.end(), 0.f); std::fill(r.begin(), r.end(), 0.f); w = 0; now = next = 0; over = 1; dark[0] = dark[1] = low[0] = low[1] = 0; }
};
struct Hall { // eight lines that feed each other (Jot and Chaigne, 1991), after four that smear
    static constexpr int N = 8; std::vector<float> line[N], ap[4]; int w[N] = {}, a[4] = {}; float lp[N] = {}, hp = 0;
    void make(double sr) { static constexpr double MS[N] = { 31.3, 37.1, 41.9, 47.7, 53.9, 61.1, 68.3, 74.9 }, AP[4] = { 4.7, 7.9, 11.3, 3.1 }; for (int i = 0; i < N; ++i) line[i].assign(size_t(MS[i] * .001 * sr), 0); for (int i = 0; i < 4; ++i) ap[i].assign(size_t(AP[i] * .001 * sr), 0); }
    void rest() { for (auto& q : line) std::fill(q.begin(), q.end(), 0.f); for (auto& q : ap) std::fill(q.begin(), q.end(), 0.f); for (int& i : w) i = 0; for (int& i : a) i = 0; for (float& x : lp) x = 0; hp = 0; }
    void run(float x, float y, const float* keep, float dark, float& l, float& r) {
        float in[2] = { x, y }; for (int i = 0; i < 4; ++i) { float& z = ap[i][size_t(a[i])]; const float v = in[i & 1] - .62f * z; in[i & 1] = .62f * v + z; z = v; if (++a[i] >= int(ap[i].size())) a[i] = 0; }
        float q[N]; for (int i = 0; i < N; ++i) { q[i] = line[i][size_t(w[i])]; lp[i] += (q[i] - lp[i]) * dark; q[i] = lp[i] * keep[i]; }
        l = q[0] - q[2] + q[4] - q[6]; r = q[1] - q[3] + q[5] - q[7];
        for (int s = 1; s < N; s *= 2) for (int i = 0; i < N; ++i) if (!(i & s)) { const float u = q[i], v = q[i + s]; q[i] = u + v; q[i + s] = u - v; }
        for (int i = 0; i < N; ++i) { const float v = q[i] * .35355339f + in[i & 1] * (i & 2 ? -.5f : .5f); line[i][size_t(w[i])] = std::fabs(v) < 1e-15f ? 0 : v; if (++w[i] >= int(line[i].size())) w[i] = 0; }
    }
};

struct Fever final : Unit {
    Voice v[VOICES]; float in_[maxIn] = {}, e[maxIn] = {}; bool fresh = true, held = false, seen = false; uint32_t last[4] = {}; int newest = 60; float force_ = .8f; long long births = 0; double lastOct = 8, pulled = 0, quiet = 0, duck = 1; int chosen[9] = {}; double mixed[2][7] = {};
    int order[32] = {}, held_ = 0; float hard[128] = {}; int latch[32] = {}, latched = 0; bool releasing = false; // (the keys in the order they came; the same, for an arpeggio that holds on)
    int from[ROUTES] = {}, to_[ROUTES] = {}; double by[ROUTES] = {};
    ClockJacks clock; Tick tick; int step_ = -1, walk = 0; double wait = 0, stepLong = 6000, turnFree[3] = {}; bool running = false, single = false; uint32_t rng = 9; int arpKey = -1; double stepForce = 1;
    analog::Half downL, downR; float L[BLOCK] = {}, R[BLOCK] = {}; int at = 0, ready = 0; double tempo = 0;
    Bucket choL, choR; double cho[3] = {}, choTurn = 0, phTurn = 0, wet[4] = {}; float apL[6] = {}, apR[6] = {}, backL = 0, backR = 0; Echo echo; Hall hall; bool wetWas[4] = {}; double loudest = 0, size_ = 0; bool looked = false; float keep[Hall::N] = {}, out_ = 0; double quick = 1;

    void reset() override {
        for (Voice& q : v) q = Voice(); for (int i = 0; i < VOICES; ++i) v[i].seed = dice_(uint32_t(i + 1), 77); fresh = true; held = seen = false; for (uint32_t& q : last) q = 0; newest = 60; force_ = .8f; births = 0; lastOct = 8; pulled = quiet = 0; duck = 1; played = false; for (auto& q : mixed) for (double& x : q) x = 0; held_ = latched = 0; releasing = false; for (float& x : hard) x = .8f;
        for (int i = 0; i < ROUTES; ++i) { from[i] = to_[i] = 0; by[i] = 0; } clock.rest(); tick = Tick(); step_ = -1; walk = 0; wait = 0; stepLong = 6000; for (double& x : turnFree) x = 0; running = single = false; rng = 9; arpKey = -1; stepForce = 1; downL.reset(); downR.reset(); at = ready = 0;
        choL = Bucket(); choR = Bucket(); for (double& x : cho) x = 0; choTurn = phTurn = 0; for (double& x : wet) x = 0; for (float& x : apL) x = 0; for (float& x : apR) x = 0; backL = backR = 0; echo.rest(); hall.rest(); for (bool& x : wetWas) x = false; loudest = size_ = 0; out_ = 0; for (float& x : e) x = 0; for (int& x : chosen) x = 0; tempo = 0;
    }
    int third() const { return chosen[2] == 3 ? chosen[1] : chosen[2] == 2 ? int(Spectral) : int(Classic); } // (a sine is the first wave of the first table)
    void start(const NoteOn& n) override { force_ = n.vel; }
    void watched(bool on) override { looked = on; }

    static int pick(const float* in, int i, int hi) { return std::clamp(int(in[i] + .5f), 0, hi); }
    static bool on(const float* in, int i) { return in[i] >= .5f; }

    // ---- who plays what
    void strike(int key, double vel, double force, double left, bool mono, bool slur, int keyOfMono = -1) {
        (void)keyOfMono; Voice* q = nullptr;
        if (mono) q = &v[0];
        else {
            for (Voice& x : v) if (x.sounds && x.key == key) q = &x;
            if (!q) for (Voice& x : v) if (!x.sounds && (!q || x.born < q->born)) q = &x;
            if (!q) { for (Voice& x : v) if (!x.gate && (!q || x.env[0].v < q->env[0].v)) q = &x; }
            if (!q) for (Voice& x : v) if (!q || x.born < q->born) q = &x;
        }
        const bool was = q->sounds; q->octTo = MonoUnit::C4 + (key - 60) / 12.; q->key = key; q->born = ++births; q->force = force; q->left = left;
        if (!(mono && was)) q->oct = in_[Glide] > 0 && births > 1 ? lastOct : q->octTo; lastOct = q->octTo; const bool legato = slur && was && q->gate; q->gate = true;
        if (legato) return;
        q->vel = vel; q->age = 0; q->r = dice_(uint32_t(births), q->seed); q->dice = roll_(q->r); for (int i = 0; i < 3; ++i) { q->env[i].on(was); q->turn[i] = 0; }
        if (!was) { q->sounds = true; q->fresh = true; q->f[0].rest(); q->f[1].rest(); for (int i = 0; i < 2; ++i) { q->bent[i] = Bent(); q->dc[i] = q->nl[i] = q->nh[i] = 0; } q->sub = 0; q->hiss = q->r | 1; q->fmWas = q->pushed = q->mod = 0; const int kinds[3] = { chosen[0], chosen[1], third() }; for (int i = 0; i < 3; ++i) q->o[i].strike(kinds[i], q->r); for (float& x : q->ring) x = 0; }
    }
    static void letGo(Voice& q) { q.gate = false; for (Hump& h : q.env) if (h.at != Hump::Rest) h.at = Hump::Off; }
    void add(int key) { drop(key); if (held_ == 32) { for (int i = 1; i < 32; ++i) order[i - 1] = order[i]; --held_; } order[held_++] = key; }
    void drop(int key) { int n = 0; for (int i = 0; i < held_; ++i) if (order[i] != key) order[n++] = order[i]; held_ = n; }

    void keys(const Block& b, int count) {
        uint32_t d[4] = {}; const double exact = 69 + 12 * s88m::log2(std::max(1., b.hz) / 440); const bool heard = b.song.struck != nullptr; if (b.held) newest = std::clamp(int(std::lround(exact)), 0, 127); pulled = (exact - double(std::lround(exact))) / 12; bool again[128] = {};
        if (heard) {
            const StruckNotes& k = *b.song.struck; for (int i = 0; i < 4; ++i) d[i] = k.down[i];
            for (int q = 0; q < k.n; ++q) { const auto& s = k.now[q]; if (s.note < 0) continue; if (s.at >= b.song.at + count) d[s.note >> 5 & 3] &= ~(1u << (s.note & 31)); else if (s.at >= b.song.at) { again[s.note & 127] = true; hard[s.note & 127] = s.vel; } }
        }
        if (b.held && (d[0] | d[1] | d[2] | d[3]) == 0) { d[newest >> 5 & 3] |= 1u << (newest & 31); if (!(last[newest >> 5] >> (newest & 31) & 1)) hard[newest] = b.vel; }
        const bool was = held; held = (d[0] | d[1] | d[2] | d[3]) != 0; const int play = pick(in_, Play, 2); const bool arp = pick(in_, Arp, 6) > 0, mono = play > 0, slur = play == 2;
        if (mono && !single) for (int i = 1; i < VOICES; ++i) if (v[i].gate) letGo(v[i]); single = mono; // (one voice from now on: the others have no key to end them)
        if (arp != running) { for (Voice& q : v) if (q.gate) letGo(q); running = arp; clock.rest(); seen = false; arpKey = -1; step_ = -1; latched = 0; if (!arp) for (int i = 0; i < 128; ++i) if (last[i >> 5] >> (i & 31) & 1 && d[i >> 5] >> (i & 31) & 1) again[i] = true; }
        bool came = false; for (int i = 0; i < 128; ++i) { const bool now = d[i >> 5] >> (i & 31) & 1, then = last[i >> 5] >> (i & 31) & 1; if (now && (!then || again[i])) { if (!heard) hard[i] = force_; add(i); came = true; if (!arp) strike(i, hard[i], 1, -1, mono, slur); } else if (then && !now) { drop(i); if (!arp) { if (!mono) { for (Voice& q : v) if (q.key == i && q.gate) letGo(q); } else if (held_ == 0) letGo(v[0]); else if (v[0].key == i) strike(order[held_ - 1], v[0].vel, 1, -1, true, true); } } }
        for (int i = 0; i < 4; ++i) last[i] = d[i];
        if (!arp) return;
        if (on(in_, Hold)) { if (came) { if (!was) latched = 0; for (int i = 0; i < held_; ++i) { bool in = false; for (int k = 0; k < latched; ++k) in = in || latch[k] == order[i]; if (!in && latched < 32) latch[latched++] = order[i]; } } } else { latched = held_; for (int i = 0; i < held_; ++i) latch[i] = order[i]; }
    }
    // one step of the arpeggio: N is how many have gone since the chord was taken
    void arpStep(double length) {
        const int mode = pick(in_, Arp, 6), octs = std::max(1, pick(in_, ArpOctaves, 4)), steps = std::max(1, pick(in_, ArpSteps, STEPS)), play = pick(in_, Play, 2); step_ = (step_ + 1) % steps; tick.go(sr); stepForce = in_[Steps + 2 * step_ + 1]; const double part = in_[Steps + 2 * step_];
        if (latched == 0) return;
        if (part < .02 || stepForce < .02) return; // (a rest: the walk waits for it)
        int k[32]; for (int i = 0; i < latched; ++i) k[i] = latch[i]; if (mode != 4) for (int i = 1; i < latched; ++i) for (int j = i; j > 0 && k[j] < k[j - 1]; --j) std::swap(k[j], k[j - 1]);
        const bool tied = part >= .98; const double left = tied ? length * 1.02 : std::max(.004 * sr, length * part * 2 * in_[ArpGate]); const int all = latched * octs; const double force = .25 + .75 * stepForce;
        if (mode == 6) { for (int i = 0; i < latched; ++i) { const int key = k[i] + 12 * (walk % octs); if (key < 128) strike(key, hard[k[i]], force, left, false, false); } ++walk; return; }
        int i = 0; if (mode == 1 || mode == 4) i = walk % all; else if (mode == 2) i = all - 1 - walk % all; else if (mode == 3) { const int round = std::max(1, 2 * all - 2), q = walk % round; i = q < all ? q : round - q; } else { i = int((.5 + .5 * roll_(rng)) * all * .9999); if (all > 1 && i == arpKey) i = (i + 1) % all; }
        arpKey = i; ++walk; const int key = k[i % latched] + 12 * (i / latched); if (key < 128) strike(key, hard[k[i % latched]], force, left, play > 0, play == 2);
    }
    void arpeggio(const Block& b, int count) {
        if (!running) { clock.hear(0, 0); return; }
        const bool corded = plug(ClockIn), some = latched > 0; const double len = LONGS[pick(in_, ArpRate, 6)], pair = b.song.beat / (2 * len), whole = std::floor(pair), late = .5 + .25 * in_[ArpSwing]; const long long n = (long long)(2 * whole) + (pair - whole >= late ? 1 : 0); stepLong = corded ? std::max(64., clock.apart) : len / std::max(1e-9, b.song.step);
        int go = clock.steps(corded, n, stepLong); if (clock.reset()) { step_ = -1; walk = 0; }
        if (!some) { seen = false; wait = 0; return; }
        if (!seen) { seen = true; step_ = -1; walk = 0; if (go == 0 && !corded) { const double into = pair - whole < late ? (pair - whole) / late : (pair - whole - late) / (1 - late); if (into < .6) { arpStep(stepLong * (1 - into)); return; } } } // (a chord that is a little late is played at once; one that is early waits)
        while (go-- > 0) { const bool odd = n & 1; arpStep(corded ? stepLong : stepLong * 2 * (odd ? 1 - late : late)); if (go > 2) go = 2; } (void)count;
    }

    // ---- one voice's block: what moves it, its oscillators, its filters and the shape between them, added to BL and BR at twice the rate
    void sound(int which, const Block& b, int count, float* BL, float* BR) {
        Voice& q = v[which]; const int n = 2 * count; const double secs = count / sr; const float part = 1 / float(n); q.age += secs; if (q.left >= 0 && (q.left -= count) < 0) { q.left = -1; if (running) letGo(q); }
        const double H = std::clamp(e[Heat] + e[Sweat] * (1 - s88m::exp(-q.age / 2.2)), 0., 1.), shorter = analog::pow2(-3 * H * e[HotShort]), reach = std::max(0., 1 + 2 * H * e[HotReach]); q.heat = H;
        double x[FROMS] = {}; for (int i = 0; i < 3; ++i) x[FEnv1 + i] = q.env[i].go(secs, e[Attack1 + 4 * i] * shorter, e[Decay1 + 4 * i] * shorter, e[Sustain1 + 4 * i], e[Release1 + 4 * i] * shorter);
        const double speed = q.to[TSpeed] == 0 ? 1 : analog::pow2(3 * q.to[TSpeed]), soon = q.fresh ? 1 : quick;
        for (int i = 0; i < 3; ++i) { const bool mine = on(in_, Again1 + 4 * i); q.turn[i] += e[Rate1 + 4 * i] * speed * secs; const double y = lfo_(pick(in_, Shape1 + 4 * i, 5), mine || speed != 1 ? q.turn[i] : turnFree[i], uint32_t(i + 1) + (mine ? q.r : 0)); q.lfo[i] += (y - q.lfo[i]) * soon; x[FLfo1 + i] = q.lfo[i]; }
        x[FKey] = (q.octTo - MonoUnit::C4) * .5; x[FTouch] = q.vel; x[FPress] = b.expr ? b.expr->now.press : 0; x[FWheel] = e[Wheel]; x[FDice] = q.dice; x[FStep] = running ? q.force : q.vel;
        double* to = q.to; for (int i = 0; i < TOS; ++i) to[i] = 0; for (int i = 0; i < ROUTES; ++i) if (from[i] && to_[i]) to[to_[i]] += by[i] * reach * x[from[i]];
        // how high, in octaves over 1 Hz. A route's depth is squared there, so that a little is cents and all of it two octaves
        const double g = e[Glide], gk = g <= 1e-3 || q.fresh ? 1 : 1 - s88m::exp(-secs * 4 / (1.6 * g * g * g + .004)); q.oct += (q.octTo - q.oct) * gk; const auto semis = [](double a) { return 24 * a * std::fabs(a); }; const double here = q.oct + pulled + (e[Tune] + e[Bend] + semis(to[TPitch])) / 12, tick_ = .5 / sr;
        const auto stepOf = [&](double semi) { return analog::pow2(std::clamp(here + semi / 12, 2., 14.2)) * tick_; };
        const double spread = H * e[HotSpread] * .6, mix = std::clamp(to[TMix], -1., 1.); Osc::Set s[3];
        for (int i = 0; i < 2; ++i) { const int k = i * (Kind2 - Kind1); s[i].kind = chosen[i]; s[i].table = chosen[3 + i]; s[i].saws = pick(in_, Saws1 + k, 9); s[i].unlike = q.dice; s[i].step = stepOf(std::round(in_[Semi1 + k]) + e[Fine1 + k] + (i ? semis(to[TPitch2]) : 0)); s[i].wave = std::clamp(e[Wave1 + k] + to[TWave1 + i], 0., 1.); s[i].width = std::clamp(e[Width1 + k] + .5 * to[TWidth] + (chosen[i] == Swarm ? spread : 0), 0., 1.); }
        s[2] = s[1]; s[2].kind = third(); s[2].unlike = -q.dice; s[2].step = stepOf(std::round(in_[Semi3]) + e[Fine3]); if (chosen[2] != 3) { s[2].table = 0; s[2].wave = chosen[2] == 1 ? 1 : 0; s[2].width = .5; }
        const float aims[6] = { float(.5 * e[Vol1] * (1 - std::max(0., mix))), float(.5 * e[Vol2] * (1 + std::min(0., mix))), float(.5 * e[Vol3]), float(1.1 * std::clamp(e[Ring] + to[TRing], 0., 1.)), float(.5 * e[Sub]), float(.62 * std::clamp(e[Noise] + to[TNoise], 0., 1.)) }; const float fm = float(std::clamp(e[Fm] + to[TFm], 0., 1.));
        if (q.fresh) { for (int i = 0; i < 6; ++i) q.level[i] = aims[i]; q.mod = fm; } float a[6], da[6]; for (int i = 0; i < 6; ++i) { a[i] = q.level[i]; da[i] = (aims[i] - a[i]) * part; q.level[i] = aims[i]; }
        // the oscillators
        const auto used = [&](int i) { return a[i] > 0 || aims[i] > 0; }; const bool copy = used(2), second = used(1) || used(3); q.o[0].set(s[0], n); if (second) q.o[1].set(s[1], n); if (copy) q.o[2].set(s[2], n); Osc::Wrap w[LONG]; const int wraps = chosen[5] ? q.o[0].wraps(n, w) : 0; q.o[0].run(n, nullptr, nullptr, 0); const Late &A = q.o[0].out, &B = q.o[1].out, &C = q.o[2].out;
        float push_[LONG + 1]; const float* push = nullptr; if (second && (fm > 0 || q.mod > 0)) { const float d1 = (fm - q.mod) * part; float d = q.mod, lp = q.fmWas; push_[0] = q.pushed; for (int t = 0; t < n; ++t) { d += d1; lp += (.5f * (A.l[t] + A.r[t]) - lp) * .28f; push_[t + 1] = lp * d * d * 1.5f; } q.fmWas = lp; q.pushed = push_[n]; push = push_ + 1; } q.mod = fm;
        if (second) q.o[1].run(n, push, w, wraps); if (copy) q.o[2].run(n, nullptr, nullptr, 0);
        float l[2][LONG], r[2][LONG]; const int route = chosen[7]; const bool split = route == Split;
        for (int t = 0; t < n; ++t) {
            for (int k = 0; k < 4; ++k) a[k] += da[k]; const float al = A.l[t] * a[0], ar = A.r[t] * a[0], cl = copy ? C.l[t] * a[2] : 0, cr = copy ? C.r[t] * a[2] : 0, bl = second ? B.l[t] * (a[1] + A.l[t] * a[3]) + cl : cl, br = second ? B.r[t] * (a[1] + A.r[t] * a[3]) + cr : cr;
            if (split) { l[0][t] = al; r[0][t] = ar; l[1][t] = bl; r[1][t] = br; } else { l[0][t] = al + bl; r[0][t] = ar + br; }
        }
        if (a[4] > 0 || aims[4] > 0) { const uint32_t st = uint32_t(.5 * s[0].step * WHOLE); const float over = 1 / std::max(1e-7f, float(st) * PART); const bool square = chosen[6] == 0; for (int t = 0; t < n; ++t) { q.sub += st; a[4] += da[4]; const float p = float(q.sub >> 1) * (2 * PART), h = p < .5f ? p : p - .5f; float y; if (square) { y = 1 - 2 * (missing(h * over) + missing((.5f - h) * over)); if (p >= .5f) y = -y; } else y = p < .5f ? 4 * p - 1 : 3 - 4 * p; l[0][t] += y * a[4]; r[0][t] += y * a[4]; } }
        if (a[5] > 0 || aims[5] > 0) {
            const double c = e[Color]; const float lo = float(1 - s88m::exp(-TAU_ * std::min(.4 * 2 * sr, 260 * analog::pow2(7.2 * std::min(1., c * 1.35))) * tick_)), hi = float(1 - s88m::exp(-TAU_ * 18 * analog::pow2(8.3 * std::max(0., c - .35) / .65) * tick_)), loud = float((2.6 - 1.7 * c) * std::sqrt(sr / 48000));
            for (int t = 0; t < n; ++t) { a[5] += da[5]; for (int k = 0; k < 2; ++k) { const float y = float(roll_(q.hiss)); q.nl[k] += (y - q.nl[k]) * lo; q.nh[k] += (q.nl[k] - q.nh[k]) * hi; } const float u = (q.nl[0] - q.nh[0]) * loud * a[5], z = (q.nl[1] - q.nh[1]) * loud * a[5]; l[0][t] += .8f * u + .2f * z; r[0][t] += .2f * u + .8f * z; if (split) { l[1][t] += z; r[1][t] += u; } }
        }
        // the filters
        Pair::Set fs[2]; for (int i = 0; i < 2; ++i) {
            const int k = i * (Type2 - Type1); const double oct = e[Cut1 + k] + 6 * e[EnvCut1 + k] * std::fabs(e[EnvCut1 + k]) * x[FEnv2] + e[Keys1 + k] * (q.oct - MonoUnit::C4) + 5 * to[TCut1 + i] + 4 * H * e[HotOpen], peak = std::clamp(e[Peak1 + k] + to[TPeak], 0., 1.), steep = mixed[i][6];
            Pair::Set& z = fs[i]; z.g = float(analog::cornerOf(std::min(oct, 14.3), tick_)); const double top = 1.414 - .649 * steep; z.k = float(top * analog::pow2(-5.1 * peak)); z.in = float(analog::pow2(-1.55 * peak));
            const double* m = mixed[i]; z.m0 = float(m[1] + m[3]); z.m1 = float(z.k * (m[2] - m[1] - m[3])); z.m2 = float(m[0] - m[1]); const double K = 1.85; z.n0 = float(1 - steep + steep * (m[1] + m[3])); z.n1 = float(steep * K * (m[2] - m[1] - m[3])); z.n2 = float(steep * (m[0] - m[1]));
        }
        const float bal = float(e[Balance]), b0 = q.fresh ? bal : q.bal, db = (bal - b0) * part; q.bal = bal;
        if (route == Row) {
            float kl[LONG], kr[LONG]; const bool dry = b0 != 0 || bal != 0; if (dry) { std::memcpy(kl, l[0], sizeof kl); std::memcpy(kr, r[0], sizeof kr); }
            q.f[0].run(fs[0], n, l[0], r[0]); shape(q, n, H, l[0], r[0]); if (dry) for (int t = 0; t < n; ++t) { const float u = b0 + db * float(t), m = std::max(0.f, u); const float a_ = l[0][t], c_ = r[0][t]; l[0][t] += m * (kl[t] - a_); r[0][t] += m * (kr[t] - c_); kl[t] = a_; kr[t] = c_; }
            q.f[1].run(fs[1], n, l[0], r[0]); if (dry) for (int t = 0; t < n; ++t) { const float m = std::max(0.f, -(b0 + db * float(t))); l[0][t] += m * (kl[t] - l[0][t]); r[0][t] += m * (kr[t] - r[0][t]); }
        } else {
            if (route == Side) { std::memcpy(l[1], l[0], sizeof l[1]); std::memcpy(r[1], r[0], sizeof r[1]); }
            if (route == Ears) { float none[LONG] = {}, other[LONG] = {}; for (int t = 0; t < n; ++t) { const float u = l[0][t], z = r[0][t]; l[0][t] = .7f * u + .3f * z; r[0][t] = .3f * u + .7f * z; } q.f[0].run(fs[0], n, l[0], none); q.f[1].run(fs[1], n, other, r[0]); }
            else { q.f[0].run(fs[0], n, l[0], r[0]); q.f[1].run(fs[1], n, l[1], r[1]); }
            const float k = route == Side ? .75f : 1; for (int t = 0; t < n; ++t) { const float u = b0 + db * float(t), p = k * (1 - std::max(0.f, u)), m = k * (1 + std::min(0.f, u)); if (route == Ears) { l[0][t] *= p; r[0][t] *= m; } else { l[0][t] = p * l[0][t] + m * l[1][t]; r[0][t] = p * r[0][t] + m * r[1][t]; } } shape(q, n, H, l[0], r[0]);
        }
        // and how loud
        const double level = x[FEnv1] * (1 - e[Touch] * (1 - q.vel * std::sqrt(q.vel))) * (running ? q.force : 1) * std::clamp(1 + to[TLoud], 0., 2.), seat = ((which * 5) % 12 - 5.5) / 5.5, pan = std::clamp(e[Apart] * seat * .8 + to[TPan], -1., 1.); const float gl = float(level * std::min(1., 1 - pan) * (1 - .12 * std::fabs(pan))), gr = float(level * std::min(1., 1 + pan) * (1 - .12 * std::fabs(pan))); q.loud = level;
        float pl = q.gain[0], pr = q.gain[1]; if (q.fresh) pl = pr = 0; const float dl = (gl - pl) * part, dr = (gr - pr) * part, low = float(TAU_ * 7 * tick_); q.gain[0] = gl; q.gain[1] = gr;
        for (int t = 0; t < n; ++t) { q.dc[0] += (l[0][t] - q.dc[0]) * low; q.dc[1] += (r[0][t] - q.dc[1]) * low; pl += dl; pr += dr; const float u = (l[0][t] - q.dc[0]) * pl, z = (r[0][t] - q.dc[1]) * pr; BL[t] += u; BR[t] += z; if (looked && (t & 1)) { q.ring[q.at] = u + z; q.at = (q.at + 1) & (SIZE - 1); } }
        q.fresh = false; if (q.env[0].at == Hump::Rest && !q.gate) { q.sounds = false; q.loud = 0; q.key = -1; }
    }
    // what bends the sound between the filters
    void shape(Voice& q, int n, double H, float* l, float* r) {
        const float to = float(std::clamp(e[Drive] + q.to[TDrive] + H * e[HotDrive] * .7, 0., 1.)), from_ = q.fresh ? to : q.drive; q.drive = to; if (to <= 0 && from_ <= 0) return; const int kind = chosen[8]; const float by_ = (to - from_) / float(n); q.bent[0].begin(kind); q.bent[1].begin(kind);
        const double p0 = analog::pow2(5.2 * from_), p1 = (analog::pow2(5.2 * to) - p0) / n; const float steps = float(analog::pow2(6.6 - 6 * to)); const double ticks = analog::pow2(6.5 * to) * sr / 48000; // (crushed the same at every rate)
        for (int t = 0; t < n; ++t) {
            const float d = from_ + by_ * float(t), much = std::min(1.f, d * 14), pre = float(p0 + p1 * t); float* const s[2] = { l + t, r + t };
            for (int k = 0; k < 2; ++k) { const float x = *s[k]; float y; if (kind == Bent::Soft) y = .95f * q.bent[k].soft(x * pre) / (1 + .7f * d); else if (kind == Bent::Rectify) y = x + 1.35f * d * float(q.bent[k].run(kind, x) - x); else if (kind == Bent::Bits) y = q.bent[k].bits(x, steps); else if (kind == Bent::RateOf) y = q.bent[k].rate(x, ticks); else y = float(q.bent[k].run(kind, x * pre)) / (1 + .7f * d) * .85f; *s[k] = x + much * (y - x); }
        }
    }
    // ---- what comes after all the voices
    static double swing(double x) { return .5 + .5 * wave_(x); }
    void phaser(int n) {
        const float m0 = float(wet[1]), to = float(e[Phaser]), m1 = (to - m0) / float(n); wet[1] = to; if (to <= 0 && m0 <= 0) { if (wetWas[1]) { for (float& x : apL) x = 0; for (float& x : apR) x = 0; backL = backR = 0; wetWas[1] = false; } return; }
        const auto c = [&](double turn) { const double f = 220 * analog::pow2(4.1 * swing(turn)), t = TAU_ * .5 * f / sr; return float((t - 1) / (t + 1)); }; const double by_ = n / sr * e[PhaserRate]; float a = c(phTurn), b = c(phTurn + .22); phTurn += by_; if (phTurn > 1) phTurn -= 1; const float da = (c(phTurn) - a) / float(n), db = (c(phTurn + .22) - b) / float(n), back = float(.86 * e[PhaserBack]); wetWas[1] = true;
        for (int i = 0; i < n; ++i) {
            a += da; b += db; const float m = m0 + m1 * float(i + 1); float x = L[i] + back * backL, y = R[i] + back * backR; for (float& z : apL) { const float o = a * x + z; z = x - a * o; x = o; } for (float& z : apR) { const float o = b * y + z; z = y - b * o; y = o; }
            backL = x / (1 + .2f * std::fabs(x)); backR = y / (1 + .2f * std::fabs(y)); L[i] += .5f * m * (x - L[i]); R[i] += .5f * m * (y - R[i]);
        }
        for (float& x : apL) if (std::fabs(x) < 1e-15f) x = 0; for (float& x : apR) if (std::fabs(x) < 1e-15f) x = 0;
    }
    void chorus(int n) {
        const float m0 = float(wet[0]), to = float(e[Chorus]), m1 = (to - m0) / float(n); wet[0] = to; if (to <= 0 && m0 <= 0) { if (wetWas[0]) { choL = Bucket(); choR = Bucket(); wetWas[0] = false; } return; }
        const double ms = .001 * sr; const auto at_ = [&](int k) { return ms * (7.5 + 2.1 * k + 2.6 * wave_(choTurn + k / 3.)); }; double d[3], by_[3]; for (int k = 0; k < 3; ++k) d[k] = at_(k); choTurn += n / sr * e[ChorusRate]; if (choTurn > 1) choTurn -= 1; for (int k = 0; k < 3; ++k) by_[k] = (at_(k) - d[k]) / n; wetWas[0] = true;
        for (int i = 0; i < n; ++i) { const float m = m0 + m1 * float(i + 1); choL.put(L[i]); choR.put(R[i]); for (int k = 0; k < 3; ++k) d[k] += by_[k]; const float c = .5f * (choL.read(d[1]) + choR.read(d[1])), x = choL.read(d[0]) + .6f * c, y = choR.read(d[2]) - .6f * c; L[i] = L[i] * (1 - .3f * m) + .72f * m * x; R[i] = R[i] * (1 - .3f * m) + .72f * m * y; }
    }
    void delay(int n, const SongClock& song) {
        const float m0 = float(wet[2]), to = float(e[Delay]), m1 = (to - m0) / float(n); wet[2] = to; if (to <= 0 && m0 <= 0) { if (wetWas[2]) { echo.rest(); wetWas[2] = false; } return; }
        double want = std::max(64., TIMES[pick(in_, DelayTime, 7)] * 60 / std::max(20., song.bpm) * sr); while (want > echo.mask - 4) want *= .5; /* (in a slow song, half as long: still in time) */ if (echo.now == 0) echo.now = echo.next = want; if (echo.over >= 1 && std::fabs(want - echo.next) > .5) { echo.now = echo.next; echo.next = want; echo.over = 0; } wetWas[2] = true;
        const float back = float(.93 * e[DelayBack]), dark = float(1 - s88m::exp(-TAU_ * std::min(.45 * sr, double(s88m::exp2(e[DelayTone]))) / sr)), low = float(1 - s88m::exp(-TAU_ * 110 / sr)); const int p = int(echo.now), q = int(echo.next); const float by_ = float(1 / (.03 * sr));
        for (int i = 0; i < n; ++i) {
            const float m = m0 + m1 * float(i + 1), f = float(std::min(1., echo.over)); echo.over = std::min(1., echo.over + by_); const auto get = [&](const std::vector<float>& z) { const float a = z[size_t((echo.w - p) & echo.mask)], b = z[size_t((echo.w - q) & echo.mask)]; return a + f * (b - a); }; const float x = get(echo.l), y = get(echo.r);
            // (it crosses from ear to ear as it comes back, and is a little darker each time)
            float ins[2] = { .5f * (L[i] + R[i]) + back * y, .25f * (L[i] - R[i]) + back * x }; for (int k = 0; k < 2; ++k) { echo.dark[k] += (ins[k] - echo.dark[k]) * dark; echo.low[k] += (echo.dark[k] - echo.low[k]) * low; const float o = float(echo.dark[k] - echo.low[k]); ins[k] = o / (1 + .08f * o * o); if (std::fabs(ins[k]) < 1e-15f) ins[k] = 0; }
            echo.l[size_t(echo.w)] = ins[0]; echo.r[size_t(echo.w)] = ins[1]; echo.w = (echo.w + 1) & echo.mask; L[i] += .9f * m * x; R[i] += .9f * m * y;
        }
        for (double* z : { echo.dark, echo.low }) for (int k = 0; k < 2; ++k) if (std::fabs(z[k]) < 1e-15) z[k] = 0;
    }
    void room(int n) {
        const float m0 = float(wet[3]), to = float(e[Room]), m1 = (to - m0) / float(n); wet[3] = to; if (to <= 0 && m0 <= 0) { if (wetWas[3]) { hall.rest(); wetWas[3] = false; } return; }
        if (!wetWas[3] || std::fabs(e[RoomSize] - size_) > 1e-4) { size_ = e[RoomSize]; const double rt = .35 * s88m::pow(26, size_); for (int i = 0; i < Hall::N; ++i) keep[i] = float(s88m::pow(10, -3 * double(hall.line[i].size()) / (rt * sr))); } wetWas[3] = true; const float dark = float(1 - s88m::exp(-TAU_ * (5200 - 1400 * size_) / sr));
        for (int i = 0; i < n; ++i) { const float m = m0 + m1 * float(i + 1); float l, r; hall.run(L[i], R[i], keep, dark, l, r); L[i] = L[i] * (1 - .25f * m) + .42f * m * l; R[i] = R[i] * (1 - .25f * m) + .42f * m * r; }
        for (float& x : hall.lp) if (std::fabs(x) < 1e-15f) x = 0;
    }

    void control(const Block& b) override {
        const int count = std::clamp(b.n, 1, BLOCK), n = 2 * count; const double secs = count / sr; for (int i = 0; i < INPUTS; ++i) in_[i] = b.in[i];
        // a knob goes to where it is in some five milliseconds
        const float ease = fresh ? 1.f : float(1 - s88m::exp(-secs / .0045)); for (int i = 0; i < Routes; ++i) { const float to = i == Cut1 || i == Cut2 || i == DelayTone ? s88m::log2(std::max(1.f, in_[i])) : in_[i]; float& x = e[i]; x += (to - x) * ease; if (std::fabs(to - x) < 1e-5f) x = to; }
        for (int i = 0; i < 2; ++i) for (int k = 0; k < 7; ++k) { const int at_ = i * (Type2 - Type1); const double to = k == 6 ? (on(in_, Steep1 + at_) ? 1 : 0) : pick(in_, Type1 + at_, 3) == k ? 1 : 0; if (k == 4 || k == 5) continue; double& x = mixed[i][k]; x += (to - x) * ease; if (std::fabs(to - x) < 1e-5) x = to; }
        for (int i = 0; i < ROUTES; ++i) { const int f = pick(in_, Routes + 3 * i, FROMS - 1), t = pick(in_, Routes + 3 * i + 1, TOS - 1); const double a = in_[Routes + 3 * i + 2]; if (fresh) { from[i] = f; to_[i] = t; by[i] = a; continue; } const bool same = f == from[i] && t == to_[i]; by[i] += ((same ? a : 0) - by[i]) * ease; if (!same && std::fabs(by[i]) < 1e-3) { from[i] = f; to_[i] = t; by[i] = 0; } } // (a route that is moved is first let go of)
        // what is one thing or another is changed in a gap too short to hear
        const int now[9] = { pick(in_, Kind1, 2), pick(in_, Kind2, 2), pick(in_, Kind3, 3), pick(in_, Table1, 15), pick(in_, Table2, 15), on(in_, Sync), pick(in_, SubShape, 1), pick(in_, Route, 3), pick(in_, Bend_, Bent::KINDS - 1) }; bool same = true, any = false; for (int i = 0; i < 9; ++i) same = same && now[i] == chosen[i]; for (const Voice& q : v) any = any || q.sounds;
        const double d0 = duck; if (!same && (fresh || !any || duck <= 0)) { for (int i = 0; i < 9; ++i) chosen[i] = now[i]; for (Voice& q : v) if (q.sounds) { const int kinds[3] = { chosen[0], chosen[1], third() }; for (int i = 0; i < 3; ++i) if (q.o[i].kind != kinds[i]) q.o[i].strike(kinds[i], q.r); } same = true; } duck = std::clamp(duck + (same ? 1 : -1) * secs / .004, 0., 1.); if (!any) duck = 1;
        keys(b, count); arpeggio(b, count);
        for (int i = 0; i < 3; ++i) { double hz = e[Rate1 + 4 * i]; if (on(in_, Beat1 + 4 * i)) { double best = 1, off = 1e9; for (const double k : KEEPS) { const double d = std::fabs(s88m::log2(std::max(1e-3, double(in_[Rate1 + 4 * i])) / (k * b.song.bpm / 60))); if (d < off) { off = d; best = k; } } hz = best * b.song.bpm / 60; turnFree[i] = b.song.beat * best; } else { turnFree[i] += hz * secs; if (turnFree[i] > 1e6) turnFree[i] -= 1e6; } e[Rate1 + 4 * i] = float(hz); } // (in time, it is the nearest speed that fits the bar)
        fresh = false; quick = 1 - s88m::exp(-secs / .0012); float BL[LONG] = {}, BR[LONG] = {}; any = false; for (int i = 0; i < VOICES; ++i) if (v[i].sounds) { any = true; sound(i, b, count, BL, BR); }
        const auto curve = [](double d) { return float(d * d * (3 - 2 * d)); }; const float g0 = curve(d0) * out_, g1 = curve(duck) * float(1.35 * e[Volume]), dg = (g1 - g0) / float(n); out_ = float(1.35 * e[Volume]); float g = g0;
        for (int i = 0; i < count; ++i) { float l[2], r[2]; for (int k = 0; k < 2; ++k) { g += dg; const double x = BL[2 * i + k] * g, y = BR[2 * i + k] * g; l[k] = float(1.8 * analog::soft(x / 1.8)); r[k] = float(1.8 * analog::soft(y / 1.8)); } L[i] = float(downL.down(l[0], l[1])); R[i] = float(downR.down(r[0], r[1])); }
        downL.calm(); downR.calm(); phaser(count); chorus(count); delay(count, b.song); room(count);
        loudest = 0; for (int i = 0; i < count; ++i) { if (!std::isfinite(L[i]) || !std::isfinite(R[i])) { L[i] = R[i] = 0; } loudest = std::max(loudest, double(std::max(std::fabs(L[i]), std::fabs(R[i])))); }
        quiet = any || held || loudest > 2e-5 || (running && latched > 0) ? 0 : quiet + secs; if (stopped(b) && !held) latched = 0; at = 0; ready = count;
    }
    bool played = false; bool stopped(const Block& b) { const bool was = played; played = b.song.running; return was && !played; }
    void end(const float* in, float* o) override { clock.hear(in[ClockIn], in[ResetIn]); o[2] = tick.run(); if (ready < 1) { o[0] = o[1] = 0; return; } const int i = std::min(at++, ready - 1); o[0] = L[i]; o[1] = R[i]; }
    bool done() const override { return quiet > (wetWas[2] ? 1.4 : .25); }

    // what its face draws: how many voices sound, the step, how far up the scale of an arpeggio, and where the filters are; then for each voice how loud, how hot and which key,
    // and how much of it is in each of 24 bands from 50 Hz to 15 kHz
    int says(float* o, int most) override {
        constexpr int HEAD = 6, EACH = 3 + BANDS; if (most < HEAD + VOICES * EACH) return 0; int count = 0; const Voice* late = nullptr; for (const Voice& q : v) if (q.sounds) { ++count; if (!late || q.born > late->born) late = &q; }
        o[0] = float(count); o[1] = float(running && latched > 0 ? step_ : -1); o[2] = float(loudest); o[3] = late ? late->f[0].was.g : 0; o[4] = late ? late->f[1].was.g : 0; o[5] = float(sr);
        const Voice* two[2] = {}; int at_[2] = {}, k = 0; for (int i = 0; i < VOICES; ++i) { float* p = o + HEAD + EACH * i; const Voice& q = v[i]; p[0] = q.sounds ? float(q.loud) : 0; p[1] = float(q.heat); p[2] = float(q.key); for (int j = 0; j < BANDS; ++j) p[3 + j] = 0; if (!q.sounds) continue; two[k] = &q; at_[k++] = i; if (k == 2) { spectrum(two, at_, 2, o + HEAD, EACH); k = 0; } } if (k) spectrum(two, at_, k, o + HEAD, EACH);
        return HEAD + VOICES * EACH;
    }
    // two voices at once, one as the real part and one as the other
    void spectrum(const Voice* const* q, const int* which, int n, float* o, int each) {
        static thread_local float re[SIZE], im[SIZE]; for (int i = 0; i < SIZE; ++i) { const float h = .5f - .5f * float(s88m::cos(TAU_ * i / SIZE)); int r = 0; for (int b = 0; b < 10; ++b) r |= (i >> b & 1) << (9 - b); re[r] = h * q[0]->ring[(q[0]->at + i) & (SIZE - 1)]; im[r] = n > 1 ? h * q[1]->ring[(q[1]->at + i) & (SIZE - 1)] : 0; }
        for (int s = 2; s <= SIZE; s *= 2) { const float cr = s88m::cos(float(TAU_ / s)), ci = -s88m::sin(float(TAU_ / s)); float wr = 1, wi = 0; for (int j = 0; j < s / 2; ++j) { for (int i = j; i < SIZE; i += s) { const int k = i + s / 2; const float a = wr * re[k] - wi * im[k], b = wr * im[k] + wi * re[k]; re[k] = re[i] - a; im[k] = im[i] - b; re[i] += a; im[i] += b; } const float w = wr * cr - wi * ci; wi = wr * ci + wi * cr; wr = w; } }
        for (int v_ = 0; v_ < n; ++v_) for (int j = 0; j < BANDS; ++j) {
            const double lo = 50 * s88m::exp2(8.25 * j / BANDS) * SIZE / sr, hi = 50 * s88m::exp2(8.25 * (j + 1) / BANDS) * SIZE / sr; double most = 0; for (int i = std::max(1, int(lo)); i <= std::max(1, int(hi)) && i < SIZE / 2; ++i) { const int m = SIZE - i; const double a = .5 * (v_ ? im[i] + im[m] : re[i] + re[m]), b = .5 * (v_ ? re[m] - re[i] : im[i] - im[m]); most = std::max(most, a * a + b * b); }
            o[which[v_] * each + 3 + j] = float(std::sqrt(most) * 4 / SIZE);
        }
    }
};

struct Names { std::vector<std::string> n; Names() { n.reserve(size_t(3 * ROUTES + 2 * STEPS)); for (int i = 1; i <= ROUTES; ++i) for (const char* k : { "from", "to", "by" }) n.push_back(k + std::to_string(i)); for (int i = 1; i <= STEPS; ++i) for (const char* k : { "long", "force" }) n.push_back(k + std::to_string(i)); } };
} // namespace

const Decl& fever() {
    static const Names names; static const Decl d = [] {
        std::vector<In> in; const auto lin = [&](const char* n, const char* u, float lo, float hi, float def, const char* tip = "") { in.push_back(dial(n, u, lo, hi, def, tip)); }; const auto log = [&](const char* n, const char* u, float lo, float hi, float def, const char* tip = "") { in.push_back(span(n, u, lo, hi, def, tip)); };
        const char* const KIND = "0 a saw or a pulse, 1 a swarm of saws, 2 a wave drawn from 64 partials"; const char* const TABLE = "Of a drawn wave: organ, vowels, glass, bell, comb, hollow, sweep, teeth, bits, pinch, metal, talk, octaves, rust, reed, choir"; const char* const WAVE = "From a saw to a pulse; how loud the saws at the sides are; or how far along the table"; const char* const WIDTH = "How wide the pulse is; how far apart the swarm is; or which side of its turn a drawn wave is squeezed to";
        lin("kind1", "", 0, 2, 1, KIND); lin("table1", "", 0, 15, 1, TABLE); lin("wave1", "", 0, 1, .6f, WAVE); lin("width1", "", 0, 1, .5f, WIDTH); lin("saws1", "", 1, 9, 7, "How many saws are in the swarm"); lin("semi1", "semitones", -24, 24, 0); lin("fine1", "semitones", -1, 1, 0); lin("vol1", "", 0, 1, .8f);
        lin("kind2", "", 0, 2, 0, KIND); lin("table2", "", 0, 15, 6, TABLE); lin("wave2", "", 0, 1, 1, WAVE); lin("width2", "", 0, 1, .5f, WIDTH); lin("saws2", "", 1, 9, 5, "How many saws are in the swarm"); lin("semi2", "semitones", -24, 36, 0); lin("fine2", "semitones", -1, 1, .06f); lin("vol2", "", 0, 1, .4f);
        lin("synced", "", 0, 1, 0, "The second begins again with the first"); lin("fm", "", 0, 1, 0, "The first pushes the second's phase, forwards and back through nought"); lin("ring", "", 0, 1, 0, "One times the other");
        lin("kind3", "", 0, 3, 0, "0 a saw, 1 a square, 2 a sine, 3 a copy of the second"); lin("semi3", "semitones", -24, 36, 12); lin("fine3", "semitones", -1, 1, 0); lin("vol3", "", 0, 1, 0);
        lin("sub_shape", "", 0, 1, 0, "0 a square, 1 a triangle, an octave under the first"); lin("sub", "", 0, 1, 0); lin("noise", "", 0, 1, 0); lin("color", "", 0, 1, .35f, "The noise: from a rumble to thin air");
        for (int i = 0; i < 2; ++i) { const auto two = [&](const char* a, const char* b) { return i ? b : a; }; lin(two("type1", "type2"), "", 0, 3, 0, "0 low, 1 high, 2 band, 3 notch"); lin(two("steep1", "steep2"), "", 0, 1, i ? 0.f : 1.f, "24 dB an octave, not 12"); log(two("cutoff1", "cutoff2"), "Hz", 20, 20000, i ? 14000.f : 2200.f); lin(two("peak1", "peak2"), "", 0, 1, i ? 0.f : .2f); lin(two("opens1", "opens2"), "", -1, 1, i ? 0.f : .45f, "How far the second envelope opens it"); lin(two("keys1", "keys2"), "", 0, 1, .4f, "How far it follows the keys"); }
        lin("route", "", 0, 3, 0, "0 in a row, with the shape between them, 1 side by side, 2 the first oscillator through one and the rest through the other, 3 one for each ear"); lin("balance", "", -1, 1, 0, "More of the first filter, or of the second"); lin("shape", "", 0, 5, 0, "What bends the sound: 0 soft, 1 hard, 2 folded, 3 turned over, 4 fewer bits, 5 a lower rate"); lin("drive", "", 0, 1, .15f);
        static const char* const ENV[3][4] = { { "attack1", "decay1", "sustain1", "release1" }, { "attack2", "decay2", "sustain2", "release2" }, { "attack3", "decay3", "sustain3", "release3" } }; static const float ED[3][4] = { { .004f, .6f, .8f, .25f }, { .004f, .5f, .3f, .3f }, { .3f, 1, 1, .5f } }; static const char* const ET[3] = { "The first is how loud it is", "The second opens the filters", "The third is to spare" };
        for (int i = 0; i < 3; ++i) { log(ENV[i][0], "s", .001f, 8, ED[i][0], ET[i]); log(ENV[i][1], "s", .005f, 12, ED[i][1]); lin(ENV[i][2], "", 0, 1, ED[i][2]); log(ENV[i][3], "s", .005f, 12, ED[i][3]); }
        static const char* const LFO[3][4] = { { "lfo1_rate", "lfo1_shape", "lfo1_beat", "lfo1_again" }, { "lfo2_rate", "lfo2_shape", "lfo2_beat", "lfo2_again" }, { "lfo3_rate", "lfo3_shape", "lfo3_beat", "lfo3_again" } }; static const float LD[3] = { 5.2f, .4f, 2 };
        for (int i = 0; i < 3; ++i) { log(LFO[i][0], "Hz", .02f, 40, LD[i]); lin(LFO[i][1], "", 0, 5, i == 2 ? 4.f : 0.f, "0 a sine, 1 a triangle, 2 a saw, 3 a square, 4 steps, 5 a drift"); lin(LFO[i][2], "", 0, 1, 0, "In time with the song: the nearest speed that fits the bar"); lin(LFO[i][3], "", 0, 1, 0, "Each key has its own, begun again"); }
        lin("arp", "", 0, 6, 0, "0 off, 1 up, 2 down, 3 both ways, 4 as they were played, 5 any, 6 the whole chord"); lin("arp_rate", "", 0, 6, 4, "A quarter, a dotted eighth, an eighth, a triplet eighth, a sixteenth, a triplet sixteenth, a thirty-second"); lin("arp_octaves", "", 1, 4, 1); lin("arp_gate", "", .05f, 1, .5f, "How long its notes are"); lin("arp_swing", "", 0, 1, 0); lin("arp_steps", "", 1, 16, 16); lin("hold", "", 0, 1, 0, "It goes on when the keys are let go");
        lin("chorus", "", 0, 1, 0); log("chorus_rate", "Hz", .05f, 6, .5f); lin("phaser", "", 0, 1, 0); log("phaser_rate", "Hz", .02f, 6, .2f); lin("phaser_back", "", 0, 1, .5f); lin("delay", "", 0, 1, 0); lin("delay_time", "", 0, 7, 4, "A sixteenth, a triplet eighth, an eighth, a triplet quarter, a dotted eighth, a quarter, a dotted quarter, a half"); lin("delay_back", "", 0, 1, .4f); log("delay_tone", "Hz", 500, 16000, 5000); lin("room", "", 0, 1, 0); lin("room_size", "", 0, 1, .5f);
        lin("heat", "", 0, 1, 0, "TEMPERATURE: everything at once, each part by as much as it says below"); lin("hot_spread", "", -1, 1, .5f, "How much further apart a swarm is when it is hot"); lin("hot_drive", "", -1, 1, .5f, "How much more the shape bends"); lin("hot_short", "", -1, 1, .2f, "How much shorter the envelopes are"); lin("hot_reach", "", -1, 1, .3f, "How much further the routes reach"); lin("hot_open", "", -1, 1, .3f, "How far the filters open"); lin("sweat", "", 0, 1, 0, "A voice that is held warms up by itself");
        lin("play", "", 0, 2, 0, "0 twelve voices, 1 one, 2 one that is not struck again while a key is down"); lin("glide", "", 0, 1, 0); lin("tune", "semitones", -2, 2, 0); lin("bend", "semitones", -12, 12, 0, "The pitch wheel"); lin("wheel", "", 0, 1, 0, "The second wheel, for a route"); lin("apart", "", 0, 1, .3f, "How far apart the voices stand"); lin("touch", "", 0, 1, .6f, "How much louder a harder key is"); lin("volume", "", 0, 1, .7f);
        in.push_back(jack("clock_in", "Each rise is a step of the arpeggio")); in.push_back(jack("reset_in", "A rise takes the arpeggio back to its first step"));
        static const float FROM[5][3] = { { FLfo1, TPitch, 0 }, { FLfo2, TWave1, 0 }, { FTouch, TCut1, .12f }, { FPress, TCut1, .3f }, { FWheel, TCut1, .5f } };
        for (int i = 0; i < ROUTES; ++i) { lin(names.n[size_t(3 * i)].c_str(), "", 0, FROMS - 1, i > 1 && i < 5 ? FROM[i][0] : 0.f, "What moves: 1 to 3 the envelopes, 4 to 6 the LFOs, 7 the key, 8 touch, 9 press, 10 the wheel, 11 dice, 12 the arpeggio's force"); lin(names.n[size_t(3 * i + 1)].c_str(), "", 0, TOS - 1, i > 1 && i < 5 ? FROM[i][1] : 0.f, "What it moves: 1 pitch, 2 pitch 2, 3 wave 1, 4 wave 2, 5 width, 6 mix, 7 FM, 8 ring, 9 noise, 10 cutoff 1, 11 cutoff 2, 12 peak, 13 drive, 14 loudness, 15 place, 16 the LFOs' speed"); lin(names.n[size_t(3 * i + 2)].c_str(), "", -1, 1, i > 1 && i < 5 ? FROM[i][2] : 0.f); }
        for (int i = 0; i < STEPS; ++i) { lin(names.n[size_t(3 * ROUTES + 2 * i)].c_str(), "", 0, 1, .5f, "How long this step is: nothing is a rest, all of it is tied to the next"); lin(names.n[size_t(3 * ROUTES + 2 * i + 1)].c_str(), "", 0, 1, i % 4 == 0 ? 1.f : .7f, "How hard it is"); }
        Decl w { "fever", "Twelve voices of stacked saws and drawn waves, two filters with a shape between them, and a temperature for all of it", in, { { "left" }, { "right" }, { "step", "A pulse at each step of the arpeggio" } }, {}, { 24, 1, false, true }, Life::Instrument, [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { Spectra::get(); auto u = std::make_unique<Fever>(); u->decl = &D; u->sr = sr; u->echo.make(sr); u->hall.make(sr); u->reset(); return u; } };
        w.spread = true; return w;
    }();
    return d;
}
S88_UNIT(fever)
} // namespace unit
} // namespace s88

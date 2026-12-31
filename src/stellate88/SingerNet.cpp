// THE SINGER's net (SingerNet.h)
#include "SingerNet.h"
#include "SingerSound.h"
#include <algorithm>
#include <atomic>
#include <mutex>

namespace s88 {
namespace singer {
namespace {
constexpr float STEP = 1.f / 1024;          // a state's grain; it is held within 16, so no sum can pass 32 bits
constexpr float FINE = 1.f / 8192;          // and that of a number within 1
constexpr double PI = 3.14159265358979323846;
const char MAGIC[8] = { 'S', '8', '8', 'S', 'I', 'N', 'G', '1' };

// Cards are taken one at a time, whoever brings them: several plug-ins may open together, each with the same card
struct Shelf {
    std::mutex one;
    std::weak_ptr<const Card> kept[SINGERS];
    uint64_t mark[SINGERS] = {};                   // of the bytes of the last of each
    uint64_t used[SINGERS] = {};                   // LRU access stamp for unused-card eviction
    uint64_t stamp = 0;
};
Shelf& shelf() { static auto* s = new Shelf(); return *s; }
uint64_t markOf(const uint8_t* p, size_t n) {
    uint64_t h = 14695981039346656037ull ^ n;
    for (size_t i = 0; i < n; ++i) h = (h ^ p[i]) * 1099511628211ull;
    return h;
}

void fix(const float* x, int n, float step, int16_t* out) {
    const float k = 1 / step;
    for (int i = 0; i < n; ++i) out[i] = int16_t(std::max(-16383.f, std::min(16383.f, x[i] * k)));
}
float tanhNear(float x) { // (as pnet::fastTanh, without a branch)
    x = std::max(-4.97f, std::min(4.97f, x));
    const float y = x * x;
    return x * (135135.f + y * (17325.f + y * (378.f + y))) / (135135.f + y * (62370.f + y * (3150.f + y * 28.f)));
}
// x times how much of a normal curve lies under x. The error function's sum: Abramowitz and Stegun 7.1.26
float gelu(float x) {
    const double z = std::fabs(double(x)) * 0.70710678118654752, t = 1 / (1 + 0.3275911 * z);
    const double e = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * s88m::exp(-z * z);
    return float(double(x) * 0.5 * (1 + (x < 0 ? -e : e)));
}

// the pitch's broad curves over the levels and bands
const std::array<float, CURVES * (BINS + BANDS)>& waves() {
    static const std::array<float, CURVES * (BINS + BANDS)> WAVES = [] {
        std::array<float, CURVES * (BINS + BANDS)> w {};
        for (int k = 0; k < CURVES; ++k) {
            for (int i = 0; i < BINS; ++i) w[size_t(k * BINS + i)] = float(s88m::cos(PI * k * i / (BINS - 1)));
            for (int i = 0; i < BANDS; ++i) w[size_t(CURVES * BINS + k * BANDS + i)] = float(s88m::cos(PI * k * i / (BANDS - 1)));
        }
        return w;
    }();
    return WAVES;
}
constexpr int SOFTLY = 6;                   // frames either side of one that a walk is smoothed over
const std::array<float, 2 * SOFTLY + 1>& smooth() {
    static const std::array<float, 2 * SOFTLY + 1> SMOOTH = [] {
        std::array<float, 2 * SOFTLY + 1> s {};
        double all = 0;
        for (int i = -SOFTLY; i <= SOFTLY; ++i) all += s88m::exp(-i * i / 4.5);
        for (int i = -SOFTLY; i <= SOFTLY; ++i) s[size_t(i + SOFTLY)] = float(s88m::exp(-i * i / 4.5) / all);
        return s;
    }();
    return SMOOTH;
}

struct Reader {
    const uint8_t *p, *end;
    bool ok = true;
    void take(void* to, size_t n) { if (size_t(end - p) < n) { ok = false; return; } std::memcpy(to, p, n); p += n; }
    void floats(std::vector<float>& v, int n) { v.assign(size_t(n), 0.f); take(v.data(), size_t(n) * 4); }
    void matrix(pnet::RowMat& m, std::vector<float>& bias, int rows, int cols) {
        m.rows = rows; m.cols = cols;
        floats(m.scale, rows);
        m.q.assign(size_t(rows) * size_t(cols), 0);
        take(m.q.data(), m.q.size());
        floats(bias, rows);
    }
};
} // namespace

// ====================================================================== the card
bool Card::is(const uint8_t* data, size_t size) { return data && size > 8 && std::memcmp(data, MAGIC, 8) == 0; }

bool Card::load(const uint8_t* data, size_t size) {
    if (!is(data, size)) return false;
    Reader r { data + 8, data + size };
    uint16_t shape[16] = {};
    r.take(shape, sizeof shape);
    if (shape[0] != 4 && shape[0] != 5) return false;
    const uint16_t want[] = { shape[0], SOUNDS, NUMBERS, MOVES, MANNERS, WIDTH, BLOCKS, KERNEL, BINS, BANDS, CURVES, HIDDEN, Habits::PLACES, SHAPES, KEYS };
    if (!std::equal(std::begin(want), std::end(want), shape)) return false;
    high.steps = shape[15];
    if (high.steps < 2 || high.steps > 24) return false;
    uint16_t far[BLOCKS] = {};
    r.take(far, sizeof far);
    static_assert(aheadOf(0) == REACH);
    if (!std::equal(std::begin(APART), std::end(APART), far)) return false;
    float few[8] = {};
    r.take(few, sizeof few);
    much = few[0]; slow = few[1]; gain = few[2]; lowest = few[3]; highest = few[4]; most = few[5];
    if (!(few[6] >= 0 && few[6] < float(SINGERS) && std::floor(few[6]) == few[6])) return false;
    who = Who(int(few[6]));
    if (shape[0] == 4 && who != SOPRANO) return false;
    if (shape[0] == 5) {
        float p[10] = {};
        r.take(p, sizeof p);
        throat = p[0]; opens = p[1]; home = p[2]; spread = p[3];
        habits.rate = p[4]; habits.depth = p[5]; habits.onset = p[6]; habits.join = p[7]; habits.swell = p[8];
        if (!(p[9] >= float(AA) && p[9] <= float(UW) && std::floor(p[9]) == p[9])) return false;
        vowel = uint8_t(p[9]);
        if (!(throat >= 0.8f && throat <= 1.3f)) return false;
        for (int i = 0; i < BINS; ++i) warp[size_t(i)] = float(binOf(levelHz(i) * throat));
    }
    r.floats(sound, SOUNDS * 24); r.floats(stress, 2 * 4); r.floats(part, 4 * 4);
    auto weights = std::make_shared<Layers>();
    r.matrix(begin, beginB, WIDTH, INPUTS);
    for (int b = 0; b < BLOCKS; ++b) {
        r.matrix(weights->hear[b], hearB[b], 2 * WIDTH, KERNEL * WIDTH);
        r.matrix(weights->say[b], sayB[b], WIDTH, WIDTH);
    }
    layers = std::move(weights);
    r.matrix(turn, turnB, WIDTH, WIDTH);
    r.matrix(out, outB, Net::SIZE, WIDTH);
    r.floats(envMean, BINS); r.floats(envSpread, BINS); r.floats(noiseMean, BANDS); r.floats(noiseSpread, BANDS);
    r.floats(pitchA, HIDDEN); r.floats(pitchAB, HIDDEN); r.floats(pitchB, 2 * CURVES * HIDDEN); r.floats(pitchBB, 2 * CURVES);
    r.take(manner, sizeof manner);
    r.floats(force, BINS + BANDS);
    // Which way along the learned axis is stronger? A pressed voice has more of its upper harmonics
    float tilt = 0;
    for (int i = 0; i < BINS; ++i) tilt += i < BINS / 2 ? -force[size_t(i)] : force[size_t(i)];
    stronger = tilt < 0 ? -1.f : 1.f;
    uint16_t lengths[SOUNDS][3][2] = {};
    r.take(lengths, sizeof lengths);
    for (int s = 0; s < SOUNDS; ++s) for (int k = 0; k < 3; ++k)
        habits.length[s][k] = { lengths[s][k][0] / 10000.0, lengths[s][k][1] / 10000.0 };
    static_assert(sizeof(Habits::Burst) == 8, "a burst is two floats, on the card too");
    r.take(habits.burst, sizeof habits.burst);
    r.take(habits.place, sizeof habits.place);
    r.take(habits.any, sizeof habits.any);
    float pulse[2][BANDS] = {};
    r.take(pulse, sizeof pulse);
    for (int i = 0; i < BANDS; ++i) {
        swell[0][i] = pulse[0][i] * float(s88m::cos(double(pulse[1][i])));
        swell[1][i] = pulse[0][i] * float(s88m::sin(double(pulse[1][i])));
    }
    static_assert(sizeof(Life) == sizeof(float) * (17 + BINS), "all floats, on the card too");
    r.take(&life, sizeof life);
    r.floats(intake, (UW - AA + 1) * BANDS);
    float few2[3] = {};
    r.take(few2, sizeof few2);
    high.from = few2[0]; high.alike = few2[1]; high.much = few2[2];
    r.floats(high.shapes, SHAPES * BINS); r.floats(high.table, KEYS * high.steps * BINS);
    habits.differs = life.consonant;
    habits.steps = few[7];
    return r.ok && r.p == r.end && sane();
}
// A card that was damaged, or made wrong, is refused here: nothing later looks at a number twice
bool Card::sane() const {
    const auto all = [](const float* x, size_t n, float low, float high) {
        for (size_t i = 0; i < n; ++i) if (!(x[i] >= low && x[i] <= high)) return false; // (nor is what is no number)
        return true;
    };
    const auto each = [&](const std::vector<float>& v, float most) { return all(v.data(), v.size(), -most, most); };
    const auto one = [&](float x, float low, float high) { return all(&x, 1, low, high); };
    const auto layer = [&](const pnet::RowMat& m, const std::vector<float>& b) { return each(m.scale, 1e3f) && each(b, 1e4f); };
    bool ok = one(much, 0, 4) && one(slow, 0, 4) && one(gain, -40, 40) && one(lowest, 4, 12) && one(highest, 4, 12) && one(most, 0, 60) && one(habits.steps, 0, 1) && highest > lowest + 0.1f;
    ok = ok && one(opens, 0, 1) && one(home, 0, 1) && one(spread, 0, 1) && one(habits.rate, 0.5f, 1.5f)
        && one(habits.depth, 0, 2) && one(habits.onset, 0.2f, 2) && one(habits.join, 0.25f, 2) && one(habits.swell, 0, 18);
    ok = ok && each(sound, 1e3f) && each(stress, 1e3f) && each(part, 1e3f) && layer(begin, beginB) && layer(turn, turnB) && layer(out, outB);
    for (int b = 0; b < BLOCKS; ++b) ok = ok && layer(layers->hear[b], hearB[b]) && layer(layers->say[b], sayB[b]);
    ok = ok && each(envMean, 300) && each(envSpread, 300) && each(noiseMean, 300) && each(noiseSpread, 300);
    ok = ok && each(pitchA, 1e3f) && each(pitchAB, 1e3f) && each(pitchB, 1e3f) && each(pitchBB, 1e3f);
    ok = ok && all(manner, MANNERS, -100, 100) && each(force, 60) && all(swell[0], BANDS, -1, 1) && all(swell[1], BANDS, -1, 1);
    ok = ok && one(high.from, 65, 1000) && one(high.alike, 0.1f, 60) && one(high.much, 0, 1) && each(high.shapes, 120) && each(high.table, 60);
    for (int s = PAU + 1; s < SOUNDS; ++s) for (const auto& l : habits.length[s]) ok = ok && l.least >= (isVowel(s) ? 0 : 0.001) && l.full >= l.least && l.full < 2;
    const auto burst = [&](const Habits::Burst& b) { return one(b.late, 0, 2) && one(b.often, -1, 1); };
    for (const auto& a : habits.burst) for (const auto& b : a) for (const auto& c : b) for (const auto& d : c) for (const auto& e : d) ok = ok && burst(e);
    for (const auto& a : habits.place) for (const auto& b : a) ok = ok && burst(b);
    for (const auto& a : habits.any) ok = ok && burst(a);
    const Life& l = life;
    ok = ok && one(l.quick, 0, 100) && one(l.slow, 0, 100) && one(l.sway, 0, 12) && one(l.spent, 0, 24) && one(l.airy, 0, 24) && one(l.dip, 0, 24);
    ok = ok && one(l.rest, 0.05f, 60) && one(l.inhale, 0.05f, 5) && one(l.rate, 0, 1) && one(l.depth, 0, 1) && one(l.grows, 0, 1) && one(l.grown, 0.01f, 20);
    ok = ok && one(l.beat, 0, 0.1f) && one(l.furthest, 0, 0.1f) && one(l.pace, 0, 1) && one(l.consonant, 0, 0.5f);
    return ok && one(l.taken, -90, 20) && all(l.flicker, BINS, 0, 24) && all(intake.data(), intake.size(), -300, 60);
}

void prepareNet() { waves(); smooth(); }

std::shared_ptr<const Card> card(Who who) {
    Shelf& s = shelf();
    const std::lock_guard<std::mutex> lock(s.one);
    auto held = s.kept[who].lock();
    if (held) s.used[who] = ++s.stamp;
    else { s.kept[who].reset(); s.mark[who] = 0; s.used[who] = 0; }
    return held;
}
// Evict expired and least-recently-used unused singer cards from Shelf::kept, keeping at most keepUnused unused entries.
int evictUnusedCards(uint32_t inUseMask, int keepUnused) {
    Shelf& s = shelf();
    const std::lock_guard<std::mutex> lock(s.one);
    int evicted = 0;
    int unused[SINGERS];
    int nUnused = 0;
    for (int k = 0; k < SINGERS; ++k) {
        if (s.kept[k].expired()) {
            if (s.mark[k] || s.used[k]) { s.kept[k].reset(); s.mark[k] = 0; s.used[k] = 0; }
            continue;
        }
        if (!(inUseMask & (1u << uint32_t(k)))) unused[nUnused++] = k;
    }
    const int keep = std::max(0, keepUnused);
    if (nUnused <= keep) return evicted;
    std::sort(unused, unused + nUnused, [&](int a, int b) { return s.used[a] < s.used[b]; });
    for (int i = 0; i < nUnused - keep; ++i) {
        const int k = unused[i];
        s.kept[k].reset();
        s.mark[k] = 0;
        s.used[k] = 0;
        ++evicted;
    }
    return evicted;
}
std::shared_ptr<const Card> loadCard(const uint8_t* data, size_t size, int expected) {
    if (!Card::is(data, size)) return {};
    Shelf& s = shelf();
    const std::lock_guard<std::mutex> lock(s.one);
    const uint64_t mark = markOf(data, size);
    for (int k = 0; k < SINGERS; ++k) if (s.mark[k] == mark && (expected < 0 || expected == k))
        if (auto held = s.kept[k].lock()) { s.used[k] = ++s.stamp; return held; }
    auto c = std::make_shared<Card>();
    if (!c->load(data, size) || (expected >= 0 && c->who != expected)) return {};
    prepareNet();
    // Share only byte-identical matrices. A custom card for the same range
    // can have different weights. The shelf lock covers this lookup too.
    const auto same = [](const pnet::RowMat& a, const pnet::RowMat& b) {
        return a.q == b.q && a.scale == b.scale;
    };
    for (const auto& weak : s.kept) if (auto other = weak.lock()) {
        int i = 0;
        while (i < BLOCKS && same(c->layers->hear[i], other->layers->hear[i])
               && same(c->layers->say[i], other->layers->say[i])) ++i;
        if (i == BLOCKS) { c->layers = other->layers; break; }
    }
    s.mark[c->who] = mark;
    s.kept[c->who] = c;
    s.used[c->who] = ++s.stamp;
    return c;
}

// ====================================================================== what it is told
// The vowel that a close one opens toward when it is held, or -1
int opened(int sound) {
    switch (sound) {
        case IY: return IH;
        case IH: case EY: return EH;
        case UW: return UH;
        case UH: case ER: return AH;
        case AE: return AA;
        default: return -1;
    }
}

// tools/sing/learned/sheet.py: nothing reaches further than two sounds either way, and time is told near an edge only
void told(const Planner& plan, const Card& card, int frame, int& near, float* x, float opens) {
    static constexpr double FADES[] = { 0.004, 0.010, 0.025, 0.060 }, BURSTS[] = { 0.005, 0.015, 0.040 };
    constexpr double NEAR = 0.125, BESIDE = 0.050, LONG = 0.25;
    near = plan.placeOf((frame + 0.5) * HOP, near);
    const double t = frame * HOP;
    const Phone here = plan.around(near), before = plan.around(near - 1), after = plan.around(near + 1);
    const double since = std::max(t - here.t0, 0.0), left = std::max(here.t1 - t, 0.0);
    const double was = s88m::exp(-since / BESIDE), will = s88m::exp(-left / BESIDE);
    for (int k = 0; k < AROUND; ++k) {
        const Phone p = plan.around(near + k - 2);
        const float w = float(k < 2 ? was : k > 2 ? will : 1);
        const int wide = opens > 0 ? opened(p.sound) : -1;
        const float much = wide < 0 ? 0.f : opens * float(std::min(1.0, std::max(0.0, (p.t1 - p.t0 - 0.12) / 0.15)));
        const float* is = &card.sound[size_t(p.sound * 24)];
        const float* goes = much > 0 ? &card.sound[size_t(wide * 24)] : is;
        for (int i = 0; i < 24; ++i) *x++ = (is[i] + (goes[i] - is[i]) * much) * w;
        for (int i = 0; i < 4; ++i) *x++ = card.stress[size_t(p.stress * 4 + i)] * w;
        for (int i = 0; i < 4; ++i) *x++ = card.part[size_t(p.part * 4 + i)] * w;
    }
    for (double f : FADES) *x++ = float(s88m::exp(-since / f));
    for (double f : FADES) *x++ = float(s88m::exp(-left / f));
    *x++ = float(std::min(since, NEAR) / NEAR);
    *x++ = float(std::min(left, NEAR) / NEAR);
    *x++ = float(std::min(before.t1 - before.t0, LONG) / LONG * was);
    *x++ = float(std::min(after.t1 - after.t0, LONG) / LONG * will);
    // a frame hears of the burst of its own sound, or of the one just gone
    const double burst = here.burst >= 0 ? here.burst : before.burst;
    // (counted in whole frames: a burst stands on one)
    const double from = (frame - std::nearbyint(burst / HOP)) * HOP;
    for (double f : BURSTS) {
        const float e = burst < 0 ? 0.f : float(s88m::exp(-std::fabs(from) / f));
        *x++ = from >= 0 ? e : 0.f;
        *x++ = from >= 0 ? 0.f : e;
    }
    *x++ = isBursting(here.sound) && here.burst < 0 ? 1.f : 0.f;
    *x++ = float(was);
    *x++ = float(will);
}

void Walk::reset(uint32_t s) { seed = s; made = 0; }
void Walk::grow(int to) {
    static constexpr double KEEPS[2] = { 0.12, 0.5 }; // s: how long a movement and a manner last (tools/sing/learned/data.py)
    for (; made < to; ++made)
        for (int w = 0; w < WAYS; ++w) {
            uint32_t h = seed ^ (uint32_t(made) * 0x9E3779B1u) ^ (uint32_t(w) * 0x85EBCA77u);
            const auto roll = [&h] { h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15; return (double(h) + 0.5) / 4294967296.0; };
            const double a = roll(), b = roll(), n = std::sqrt(-2 * s88m::log(a)) * s88m::cos(2 * PI * b);
            const double keep = s88m::exp(-HOP / KEEPS[w >= MOVES]);
            const double last = made > 0 ? double(raw[size_t((made - 1) % KEPT)][size_t(w)]) : 0;
            raw[size_t(made % KEPT)][size_t(w)] = float(made > 0 ? keep * last + std::sqrt(1 - keep * keep) * n : n);
        }
}
void Walk::at(int frame, const Card& c, float* moves, float* manner) {
    const auto& SMOOTH = smooth();
    grow(frame + SOFT + 1);
    float now[WAYS] = {};
    for (int i = -SOFT; i <= SOFT; ++i)
        for (int w = 0; w < WAYS; ++w) now[w] += SMOOTH[size_t(i + SOFT)] * raw[size_t(std::max(0, frame + i) % KEPT)][size_t(w)];
    for (int w = 0; w < MOVES; ++w) moves[w] = now[w] * c.much;
    for (int w = 0; w < MANNERS; ++w) manner[w] = c.manner[w] + now[MOVES + w] * c.slow;
}

// ====================================================================== the net
void Net::reset() {
    for (int& n : next) n = 0;              // (before the start there is nothing, as she was taught: step() sees to it)
}

void Net::again(int frame, int keep) {
    int heard = 0; // how far back a change has reached by each layer
    for (int k = 0; k <= BLOCKS + 1; ++k) {
        if (k >= 1 && k <= BLOCKS) heard = REACH - ROOMS.ahead[k];
        next[k] = std::min(next[k], std::max({ 0, frame - heard, keep - ROOMS.ahead[k] }));
    }
}

bool Net::step(const Card& c, Told& t, int goal) {
    const int end = next[BLOCKS + 1];
    if (end >= goal) return false;
    int k = 0;
    while (k <= BLOCKS && next[k] > end + ROOMS.ahead[k]) ++k;
    const int j = next[k]++;
    alignas(16) float y[2 * WIDTH];
    alignas(16) int16_t in[KERNEL * WIDTH];
    if (k == 0) {
        float told[INPUTS];
        t.input(j, told);
        fix(told, INPUTS, STEP, in);
        std::copy(c.beginB.begin(), c.beginB.end(), y);
        c.begin.add(in, y, STEP);
        fix(y, WIDTH, STEP, layer(0, j));
    } else if (k <= BLOCKS) {
        const int b = k - 1, d = APART[b];
        for (int i = 0; i < KERNEL; ++i) {
            const int from = j + (i - KERNEL / 2) * d;
            if (from < 0) std::fill_n(in + i * WIDTH, WIDTH, int16_t(0));
            else std::copy_n(layer(b, from), WIDTH, in + i * WIDTH);
        }
        std::copy(c.hearB[b].begin(), c.hearB[b].end(), y);
        c.layers->hear[b].add(in, y, STEP);
        for (int i = 0; i < WIDTH; ++i) y[i] = tanhNear(y[i]) * (0.5f + 0.5f * tanhNear(0.5f * y[WIDTH + i]));
        fix(y, WIDTH, FINE, in);
        const int16_t* was = layer(b, j);
        for (int i = 0; i < WIDTH; ++i) y[i] = c.sayB[b][size_t(i)] + float(was[i]) * STEP;
        c.layers->say[b].add(in, y, FINE);
        fix(y, WIDTH, STEP, layer(k, j));
    } else {
        const int16_t* was = layer(BLOCKS, j);
        for (int i = 0; i < WIDTH; ++i) y[i] = gelu(float(was[i]) * STEP);
        fix(y, WIDTH, STEP, in);
        std::copy(c.turnB.begin(), c.turnB.end(), y);
        c.turn.add(in, y, STEP);
        for (int i = 0; i < WIDTH; ++i) y[i] = gelu(y[i]);
        fix(y, WIDTH, STEP, in);
        alignas(16) float o[SIZE];
        std::copy(c.outB.begin(), c.outB.end(), o);
        c.out.add(in, o, STEP);
        for (int i = 0; i < BINS; ++i) o[i] = o[i] * c.envSpread[size_t(i)] + c.envMean[size_t(i)];
        for (int i = 0; i < BANDS; ++i) o[BINS + i] = o[BINS + i] * c.noiseSpread[size_t(i)] + c.noiseMean[size_t(i)];
        std::copy_n(o, SHOWN, &made[size_t(j % FRAMES) * SHOWN]);
        voice[size_t(j % SURE)] = o[SHOWN];
    }
    return true;
}

// Inside the pitches she speaks at the net bends the spectrum by a few dB, in a few broad curves. Over them it holds still,
// and Life::climbs has the rest
void pitched(const Card& c, float f0, float* env, float* noise) {
    const auto& WAVES = waves();
    const float at = s88m::log2(f0), high = std::max(c.lowest, std::min(c.highest, at));
    const float x = (high - (c.lowest + c.highest) / 2) / (c.highest - c.lowest) * 2;
    float h[HIDDEN], bend[2 * CURVES];
    for (int i = 0; i < HIDDEN; ++i) h[i] = s88m::tanh(c.pitchA[size_t(i)] * x + c.pitchAB[size_t(i)]);
    for (int k = 0; k < 2 * CURVES; ++k) {
        float y = c.pitchBB[size_t(k)];
        for (int i = 0; i < HIDDEN; ++i) y += c.pitchB[size_t(k * HIDDEN + i)] * h[i];
        bend[k] = c.most * s88m::tanh(y);
    }
    for (int i = 0; i < BINS; ++i) {
        env[i] = 0;
        for (int k = 0; k < CURVES; ++k) env[i] += bend[k] * WAVES[size_t(k * BINS + i)];
    }
    for (int i = 0; i < BANDS; ++i) {
        noise[i] = 0;
        for (int k = 0; k < CURVES; ++k) noise[i] += bend[CURVES + k] * WAVES[size_t(CURVES * BINS + k * BANDS + i)];
    }
}

} // namespace singer
} // namespace s88

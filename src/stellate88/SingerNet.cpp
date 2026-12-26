// THE SINGER's net (SingerNet.h)
#include "SingerNet.h"
#include <atomic>

namespace s88 {
namespace singer {
namespace {
constexpr float STEP = 1.f / 1024;          // a state's grain; it is held within 16, so no sum can pass 32 bits
constexpr float FINE = 1.f / 8192;          // and that of a number within 1
constexpr double PI = 3.14159265358979323846;
const char MAGIC[8] = { 'S', '8', '8', 'S', 'I', 'N', 'G', '1' };
std::atomic<const Card*> loaded { nullptr };
std::vector<std::unique_ptr<const Card>> kept; // (a card replaced is kept: a block may still be reading it)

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
    const uint16_t want[] = { 3, SOUNDS, NUMBERS, MOVES, MANNERS, WIDTH, BLOCKS, KERNEL, BINS, BANDS, CURVES, HIDDEN, Habits::PLACES };
    if (!std::equal(std::begin(want), std::end(want), shape)) return false;
    uint16_t far[BLOCKS] = {};
    r.take(far, sizeof far);
    int reach = 0;
    for (int b = 0; b < BLOCKS; ++b) reach += KERNEL / 2 * (apart[b] = far[b]);
    if (reach != REACH) return false;
    float few[8] = {};
    r.take(few, sizeof few);
    much = few[0]; slow = few[1]; gain = few[2]; lowest = few[3]; highest = few[4]; most = few[5];
    r.floats(sound, SOUNDS * 24); r.floats(stress, 2 * 4); r.floats(part, 4 * 4);
    r.matrix(begin, beginB, WIDTH, INPUTS);
    for (int b = 0; b < BLOCKS; ++b) {
        r.matrix(hear[b], hearB[b], 2 * WIDTH, KERNEL * WIDTH);
        r.matrix(say[b], sayB[b], WIDTH, WIDTH);
    }
    r.matrix(turn, turnB, WIDTH, WIDTH);
    r.matrix(out, outB, Net::SIZE, WIDTH);
    r.floats(envMean, BINS); r.floats(envSpread, BINS); r.floats(noiseMean, BANDS); r.floats(noiseSpread, BANDS);
    r.floats(pitchA, HIDDEN); r.floats(pitchAB, HIDDEN); r.floats(pitchB, 2 * CURVES * HIDDEN); r.floats(pitchBB, 2 * CURVES);
    r.take(manner, sizeof manner);
    r.floats(force, BINS + BANDS);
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
    r.floats(climb, BINS);
    static_assert(sizeof(Life) == sizeof(float) * (16 + BINS + BANDS), "all floats, on the card too");
    r.take(&life, sizeof life);
    habits.differs = life.consonant;
    return r.ok && r.p == r.end;
}

const Card* card() { return loaded.load(std::memory_order_acquire); }
bool loadCard(const uint8_t* data, size_t size) {
    auto c = std::make_unique<Card>();
    if (!c->load(data, size)) return false;
    kept.push_back(std::move(c));
    loaded.store(kept.back().get(), std::memory_order_release);
    return true;
}

// ====================================================================== what it is told
// tools/sing/learned/sheet.py: nothing reaches further than two sounds either way, and time is told near an edge only
void told(const Planner& plan, const Card& card, int frame, int& near, float* x) {
    static const double FADES[] = { 0.004, 0.010, 0.025, 0.060 }, BURSTS[] = { 0.005, 0.015, 0.040 };
    constexpr double NEAR = 0.125, BESIDE = 0.050, LONG = 0.25;
    near = plan.placeOf((frame + 0.5) * HOP, near);
    const double t = frame * HOP;
    const Phone here = plan.around(near), before = plan.around(near - 1), after = plan.around(near + 1);
    const double since = std::max(t - here.t0, 0.0), left = std::max(here.t1 - t, 0.0);
    const double was = s88m::exp(-since / BESIDE), will = s88m::exp(-left / BESIDE);
    for (int k = 0; k < AROUND; ++k) {
        const Phone p = plan.around(near + k - 2);
        const float w = float(k < 2 ? was : k > 2 ? will : 1);
        for (int i = 0; i < 24; ++i) *x++ = card.sound[size_t(p.sound * 24 + i)] * w;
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
    for (double f : BURSTS) {
        const float e = burst < 0 ? 0.f : float(s88m::exp(-std::fabs(t - burst) / f));
        *x++ = t >= burst ? e : 0.f;
        *x++ = t >= burst ? 0.f : e;
    }
    *x++ = isBursting(here.sound) && here.burst < 0 ? 1.f : 0.f;
    *x++ = float(was);
    *x++ = float(will);
}

void Walk::reset(uint32_t s) { seed = s; made = 0; }
void Walk::grow(int to) {
    static const double KEEPS[2] = { 0.12, 0.5 }; // s: how long a movement and a manner last (tools/sing/learned/data.py)
    for (; made < to; ++made)
        for (int w = 0; w < WAYS; ++w) {
            uint32_t h = seed ^ (uint32_t(made) * 0x9E3779B1u) ^ (uint32_t(w) * 0x85EBCA77u);
            const auto roll = [&h] { h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15; return (double(h) + 0.5) / 4294967296.0; };
            const double a = roll(), b = roll(), n = std::sqrt(-2 * s88m::log(a)) * s88m::cos(2 * PI * b);
            const double keep = s88m::exp(-HOP / KEEPS[w >= MOVES]);
            const double last = made > 0 ? double(raw[size_t((made - 1) & (KEPT - 1))][size_t(w)]) : 0;
            raw[size_t(made & (KEPT - 1))][size_t(w)] = float(made > 0 ? keep * last + std::sqrt(1 - keep * keep) * n : n);
        }
}
void Walk::at(int frame, const Card& c, float* moves, float* manner) {
    static const std::array<float, 2 * SOFT + 1> SMOOTH = [] {
        std::array<float, 2 * SOFT + 1> s {};
        double all = 0;
        for (int i = -SOFT; i <= SOFT; ++i) all += s88m::exp(-i * i / 4.5);
        for (int i = -SOFT; i <= SOFT; ++i) s[size_t(i + SOFT)] = float(s88m::exp(-i * i / 4.5) / all);
        return s;
    }();
    grow(frame + SOFT + 1);
    float now[WAYS] = {};
    for (int i = -SOFT; i <= SOFT; ++i)
        for (int w = 0; w < WAYS; ++w) now[w] += SMOOTH[size_t(i + SOFT)] * raw[size_t(std::max(0, frame + i) & (KEPT - 1))][size_t(w)];
    for (int w = 0; w < MOVES; ++w) moves[w] = now[w] * c.much;
    for (int w = 0; w < MANNERS; ++w) manner[w] = c.manner[w] + now[MOVES + w] * c.slow;
}

// ====================================================================== the net
void Net::reset() {
    for (int& n : next) n = 0;
    for (auto& l : x) l.fill(0);            // (before the start there is nothing: she was taught so)
}

void Net::again(int frame, int keep) {
    int heard = 0; // how far back a change has reached by each layer
    for (int k = 0; k <= BLOCKS + 1; ++k) {
        if (k >= 1 && k <= BLOCKS) heard = REACH - ahead[k];
        next[k] = std::min(next[k], std::max({ 0, frame - heard, keep - ahead[k] }));
    }
}

bool Net::step(const Card& c, Told& t, int goal) {
    int far = 0;
    for (int k = BLOCKS + 1; k >= 0; --k) {
        ahead[k] = far;
        if (k >= 1 && k <= BLOCKS) far += KERNEL / 2 * c.apart[k - 1];
    }
    const int end = next[BLOCKS + 1];
    if (end >= goal) return false;
    int k = 0;
    while (k <= BLOCKS && next[k] > end + ahead[k]) ++k;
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
        const int b = k - 1, d = c.apart[b];
        for (int i = 0; i < KERNEL; ++i) {
            const int from = j + (i - KERNEL / 2) * d;
            if (from < 0) std::fill_n(in + i * WIDTH, WIDTH, int16_t(0));
            else std::copy_n(layer(b, from), WIDTH, in + i * WIDTH);
        }
        std::copy(c.hearB[b].begin(), c.hearB[b].end(), y);
        c.hear[b].add(in, y, STEP);
        for (int i = 0; i < WIDTH; ++i) y[i] = tanhNear(y[i]) * (0.5f + 0.5f * tanhNear(0.5f * y[WIDTH + i]));
        fix(y, WIDTH, FINE, in);
        const int16_t* was = layer(b, j);
        for (int i = 0; i < WIDTH; ++i) y[i] = c.sayB[b][size_t(i)] + float(was[i]) * STEP;
        c.say[b].add(in, y, FINE);
        fix(y, WIDTH, STEP, layer(k, j));
    } else {
        const int16_t* was = layer(BLOCKS, j);
        for (int i = 0; i < WIDTH; ++i) y[i] = gelu(float(was[i]) * STEP);
        fix(y, WIDTH, STEP, in);
        std::copy(c.turnB.begin(), c.turnB.end(), y);
        c.turn.add(in, y, STEP);
        for (int i = 0; i < WIDTH; ++i) y[i] = gelu(y[i]);
        fix(y, WIDTH, STEP, in);
        float* o = &made[size_t(j & (KEPT - 1)) * SIZE];
        std::copy(c.outB.begin(), c.outB.end(), o);
        c.out.add(in, o, STEP);
        for (int i = 0; i < BINS; ++i) o[i] = o[i] * c.envSpread[size_t(i)] + c.envMean[size_t(i)];
        for (int i = 0; i < BANDS; ++i) o[BINS + i] = o[BINS + i] * c.noiseSpread[size_t(i)] + c.noiseMean[size_t(i)];
    }
    return true;
}

// More pulses a second make each harmonic stronger, 6 dB an octave, past the pitches she speaks at. Inside them the
// net bends the spectrum by a few dB, in a few broad curves
void pitched(const Card& c, float f0, float* env, float* noise) {
    static const std::array<float, CURVES*(BINS + BANDS)> WAVES = [] {
        std::array<float, CURVES*(BINS + BANDS)> w {};
        for (int k = 0; k < CURVES; ++k) {
            for (int i = 0; i < BINS; ++i) w[size_t(k * BINS + i)] = float(s88m::cos(PI * k * i / (BINS - 1)));
            for (int i = 0; i < BANDS; ++i) w[size_t(CURVES * BINS + k * BANDS + i)] = float(s88m::cos(PI * k * i / (BANDS - 1)));
        }
        return w;
    }();
    const float at = s88m::log2(f0), high = std::max(c.lowest, std::min(c.highest, at));
    const float x = (high - (c.lowest + c.highest) / 2) / (c.highest - c.lowest) * 2;
    float h[HIDDEN], bend[2 * CURVES];
    for (int i = 0; i < HIDDEN; ++i) h[i] = s88m::tanh(c.pitchA[size_t(i)] * x + c.pitchAB[size_t(i)]);
    for (int k = 0; k < 2 * CURVES; ++k) {
        float y = c.pitchBB[size_t(k)];
        for (int i = 0; i < HIDDEN; ++i) y += c.pitchB[size_t(k * HIDDEN + i)] * h[i];
        bend[k] = c.most * s88m::tanh(y);
    }
    const float past = at - high;           // (octaves)
    for (int i = 0; i < BINS; ++i) {
        env[i] = past * c.climb[size_t(i)];
        for (int k = 0; k < CURVES; ++k) env[i] += bend[k] * WAVES[size_t(k * BINS + i)];
    }
    for (int i = 0; i < BANDS; ++i) {
        noise[i] = 0;
        for (int k = 0; k < CURVES; ++k) noise[i] += bend[CURVES + k] * WAVES[size_t(CURVES * BINS + k * BANDS + i)];
    }
}

} // namespace singer
} // namespace s88

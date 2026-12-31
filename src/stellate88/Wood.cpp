// Wood.h's bank.
#include "Wood.h"
#include "Maths.h"
#include "InstrumentMath.h"
#include "FiddleTables.h"
#include "WoodTables.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
namespace wood {
namespace {
constexpr double PI = 3.14159265358979323846;
static_assert(TABLES[3].wood + lanes + courses * courseN <= maxModes, "every instrument's modes fit");
void ring(const Voicing& v, float* re, float* im, const float* x, float* L, float* R, int from, int to, int n) {
    // Keep the eight sums in their original order. Four independent
    // modes fit in a register and share their drive for the whole step.
    typedef float Four __attribute__((vector_size(16)));
    const auto load = [](const float* p) { Four f; std::memcpy(&f, p, sizeof f); return f; };
    static_assert(lanes == 8);
    Four left[16][2] = {}, right[16][2] = {};
    for (int i = from; i < to; i += 4) {
        const int half = (i - from) / 4 % 2;
        Four a = load(re + i), b = load(im + i);
        const Four cr = load(v.cr + i), ci = load(v.ci + i);
        const Four gl = load(v.gl + i), gr = load(v.gr + i);
        for (int s = 0; s < n; ++s) {
            const Four p = cr * a - ci * b + x[s];
            b = ci * a + cr * b;
            a = p;
            left[s][half] += b * gl;
            right[s][half] += b * gr;
        }
        if (v.bowed) {
            // Silence a spent mode as a pair. A zero crossing of one
            // component alone must not change its phase.
            const auto quiet = (a < 1e-20f) & (a > -1e-20f) & (b < 1e-20f) & (b > -1e-20f);
            a = quiet ? Four{} : a;
            b = quiet ? Four{} : b;
            std::memcpy(re + i, &a, sizeof a);
            std::memcpy(im + i, &b, sizeof b);
        } else for (int j = 0; j < 4; ++j) {
            re[i + j] = std::fabs(a[j]) < 1e-15f ? 0.f : a[j];
            im[i + j] = std::fabs(b[j]) < 1e-15f ? 0.f : b[j];
        }
    }
    for (int s = 0; s < n; ++s) for (int j = 0; j < lanes; ++j) {
        L[s] += left[s][j / 4][j % 4];
        R[s] += right[s][j / 4][j % 4];
    }
}
} // namespace

const Table& tableOf(int model) { return model < 4 ? TABLES[model] : FIDDLES[(model - 4) & 3]; }
void make(Voicing& v, int model, double sr) {
    const Table& t = tableOf(model);
    make(v, t.m, t.wood, t.m + t.wood, t.strings, sr, 1);
    v.gain = t.gain;
    v.bowed = true;
    if (model >= 4) return;
    // Let the low plates store energy longer. Their signed residues
    // interfere with the direct bridge motion, leaving dips between peaks.
    static constexpr float knee[] = { 1150, 860, 640, 425 };
    static constexpr float chest[] = { 1.14f, 1.46f, 1.55f, 1.37f };
    for (int i = 0; i < t.wood; ++i) {
        const Mode& m = t.m[i];
        const float x = m.hz / knee[model];
        const float low = 1 / (1 + x * x);
        const float sustain = 1 + .42f * low;
        float level = (.77f + (chest[model] - .77f) * low) / sustain;
        double rate = PI * m.hz / (m.q * sr) * (1 - 1 / sustain);
        if (model == 2) {
            // Cello: the low plate modes outlast a change of bow by
            // several notes. Load them more heavily below the bridge
            // band. Preserve integrated modal energy as the peaks widen.
            const double ratio = m.hz / 360.;
            const double extra = 42. / (1. + ratio * ratio * ratio * ratio);
            rate -= extra / sr;
            level *= float(std::sqrt(1. + extra * sustain * m.q / (PI * m.hz)));
        }
        const float r = float(s88m::exp(rate));
        v.cr[i] *= r;
        v.ci[i] *= r;
        v.gl[i] *= level;
        v.gr[i] *= level;
    }
    for (int i = v.woodN; i < v.n; ++i) {
        v.gl[i] *= 1.75f;
        v.gr[i] *= 1.75f;
    }
}
int lowest(int model, const Mode*& m) { m = tableOf(model).m; return tableOf(model).wood; }

void make(Voicing& v, const Mode* m, int wood, const Mode* str, int strings, double sr, double size) {
    v = Voicing {};
    const auto put = [&](int at, const Mode& q, double hz) {
        if (hz <= 0 || hz > .45 * sr) return;
        const double w = 2 * PI * hz / sr, d = PI * hz / (q.q * sr), r = s88m::exp(-d);
        v.cr[at] = float(r * s88m::cos(w)); v.ci[at] = float(r * s88m::sin(w));
        v.gl[at] = float(q.a * 2 * d * (1 - q.side)); v.gr[at] = float(q.a * 2 * d * (1 + q.side));
    };
    for (int i = 0; i < wood; ++i) put(i, m[i], m[i].hz / size);
    v.woodN = (wood + lanes - 1) / lanes * lanes;
    // the open strings, each in whole lanes, so that one can be kept from ringing
    for (int i = 0; i < strings; ++i) put(v.woodN + i / partials * courseN + i % partials, str[i], str[i].hz);
    v.n = v.woodN + (strings + partials - 1) / partials * courseN;
    const double k = s88m::tan(PI * std::min(.45, 8000 / sr)), q = 1 / (1 + 1.41421356 * k + k * k);
    v.b0 = float(q); v.b1 = float(-2 * q); v.a1 = float(2 * (k * k - 1) * q); v.a2 = float((1 - 1.41421356 * k + k * k) * q);
}
void State::rest() {
    std::fill(re, re + maxModes, 0.f); std::fill(im, im + maxModes, 0.f);
    x1 = x2 = y1 = y2 = 0; quiet = 0;
}
void State::run(const Voicing& v, const float* x, float* l, float* r, int n, float body, float strings, unsigned busy, double sr) {
    while (n > 16) {
        run(v, x, l, r, 16, body, strings, busy, sr);
        x += 16; l += 16; r += 16; n -= 16;
    }
    float clean[16];
    // Leave headroom for resonant buildup in both the modes and the biquad.
    for (int i = 0; i < n; ++i) clean[i] = std::fabs(x[i]) < 1e20f ? x[i] : 0.f;
    x = clean;
    const auto sound = [&](const float* x, float* l, float* r, int n) {
        float L[16] = {}, R[16] = {}, zero[16] = {};
        const float wet = body * v.gain;
        const float open = strings * v.gain;
        if (body > 0) ring(v, re, im, x, L, R, 0, v.woodN, n);
        for (int s = 0; s < n; ++s) {
            const float y = v.b0 * (x[s] + x2) + v.b1 * x1 - v.a1 * y1 - v.a2 * y2;
            x2 = x1; x1 = x[s]; y2 = y1; y1 = std::fabs(y) < 1e-15f ? 0.f : y;
            l[s] += (1 - body) * x[s] + wet * (L[s] + y); r[s] += (1 - body) * x[s] + wet * (R[s] + y);
        }
        if (open <= 0) return;
        for (int s = 0; s < n; ++s) L[s] = R[s] = 0;
        for (int c = 0, at = v.woodN; at < v.n; ++c, at += courseN) ring(v, re, im, busy >> c & 1 ? zero : x, L, R, at, at + courseN, n);
        for (int s = 0; s < n; ++s) { l[s] += open * L[s]; r[s] += open * R[s]; }
    };
    if (!v.bowed) {
        float in = 0;
        for (int s = 0; s < n; ++s) in = std::max(in, std::fabs(x[s]));
        if (in > 1e-7f) quiet = int(2.5 * sr); // (the lowest string's own time to nothing)
        else if (quiet <= 0) return;
        else if ((quiet -= n) <= 0) { rest(); return; }
        sound(x, l, r, n);
        return;
    }
    // A quiet attack and the end of a tail can fall inside the same
    // buffer. Count down from the last driven sample.
    int start = 0;
    for (int i = 0; i < n; ++i) {
        if (std::abs(x[i]) > 1e-7f) {
            if (!quiet) start = i;
            quiet = int(2.5 * sr);
        } else if (quiet && --quiet == 0) {
            if (i > start) sound(x + start, l + start, r + start, i - start);
            rest();
        }
    }
    if (quiet) sound(x + start, l + start, r + start, n - start);
}
} // namespace wood
} // namespace s88

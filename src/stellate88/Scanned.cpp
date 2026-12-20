// PHYS: scanned synthesis (Kinds.h). A string of 64 masses and springs, struck once and left to move slowly (far
// under the pitch); its shape, read round and round at the note's pitch, is the wave. The timbre is the string's
// motion: it changes as the string does, and dies as it comes to rest.
#include "Kinds.h"
#include "Model.h"

namespace s88 {
namespace kind {
namespace {

constexpr int N = 64, EVERY = 64; // masses; samples between the string's steps
struct Scan {
    float x[N], v[N], was[N];
    double ph, inc;
    int at;
    float k, d, dcX, dcY;
};

void set(Mem m, const Ctl& c) {
    Scan& s = state<Scan>(m);
    s.inc = c.hz / c.sr;
    s.k = 0.01f + 0.3f * c.posZ * c.posZ;
    const float damp = clip(c.op->damp / 100, 0, 1);
    s.d = 0.0003f + 0.03f * damp * damp;
}
void start(Mem m, const Ctl& c) {
    Scan& s = state<Scan>(m);
    const float mid = float(N - 1) * (0.08f + 0.42f * c.posY), wide = 3 + 20 * (1 - c.pos);
    for (int i = 1; i < N - 1; ++i) { // the blow: a bump where it lands, narrow from a hard mallet
        const float u = (float(i) - mid) / wide;
        s.x[i] = s.was[i] = u > -1 && u < 1 ? (0.5f + 0.5f * s88m::cos(float(PI) * u)) * (0.4f + 0.6f * c.vel) : 0.f;
    }
    set(m, c);
}
float tick(Mem m, float pm) {
    Scan& s = state<Scan>(m);
    if (++s.at >= EVERY) { // the string moves a step: each mass pulled by its neighbours, toward rest, and slowed
        s.at = 0;
        for (int i = 0; i < N; ++i) s.was[i] = s.x[i];
        for (int i = 1; i < N - 1; ++i) s.v[i] = (s.v[i] + s.k * (s.was[i - 1] + s.was[i + 1] - 2 * s.was[i]) - 0.002f * s.was[i]) * (1 - s.d);
        s.v[N/3] += m.reaction * .02f;
        for (int i = 1; i < N - 1; ++i) s.x[i] = snap0(s.was[i] + s.v[i]);
    }
    s.ph += s.inc;
    if (s.ph >= 1) s.ph -= 1;
    double p = s.ph + double(pm);
    p -= double(long(p));
    if (p < 0) p += 1;
    const double q = p * N;
    const int i = int(q) & (N - 1), j = (i + 1) & (N - 1);
    const float f = float(q - double(int(q))), t = float(s.at) / float(EVERY);
    const float a = s.was[i] + (s.was[j] - s.was[i]) * f, b = s.x[i] + (s.x[j] - s.x[i]) * f;
    const float y = a + (b - a) * t, dc = y - s.dcX + 0.995f * s.dcY; // (the shape's average is not sound)
    s.dcX = y;
    s.dcY = snap0(dc);
    return dc * 4.f;
}

} // namespace
const Model SCANNED = { "SCANNED", start, set, tick };
} // namespace kind
} // namespace s88

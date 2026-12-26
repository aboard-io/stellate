// FORMANT: LPC, speech by linear prediction (Kinds.h). The player: a buzz at the note's pitch (or a hiss: BREATH)
// through a ten-pole lattice whose reflection coefficients change a frame at a time (50 frames a second, each held
// and glided to, coarsely stored, as the speech chips of 1980 did). LPC: the frames are the vowels A E I O U, each
// vowel's five formants turned into a predictor. LPC SAMPLE: the frames are found from the operator's sample as it
// plays (a window's autocorrelation, then the Levinson recursion), so recorded speech is sung at the keys' pitch,
// its time apart from its pitch.
// (Not made, for WORDS: frames from the singer's phonemes, so a lyric is sung by this lattice as a singer engine;
// and the voiced and unvoiced decision, which here is BREATH's.)
#include "Kinds.h"
#include "Model.h"
#include "Samples.h"

namespace s88 {
namespace kind {
namespace {

constexpr int ORDER = 10, WIN = 512;
struct Lp {
    float k[ORDER], kt[ORDER], b[ORDER];
    float gain, gainT, breath, frac, carry;
    double ph, inc, pos;
    int wait;
    bool sampled;
    Rng rng;
};

// a predictor 1 + a1 z^-1 + ... to the lattice's reflection coefficients (the step-down recursion)
void toLattice(double* a, float* k) {
    for (int mth = ORDER; mth >= 1; --mth) {
        double km = a[mth];
        km = km > 0.998 ? 0.998 : km < -0.998 ? -0.998 : km;
        k[mth - 1] = float(km);
        double t[ORDER + 1];
        const double den = 1 - km * km;
        for (int i = 1; i < mth; ++i) t[i] = (a[i] - km * a[mth - i]) / den;
        for (int i = 1; i < mth; ++i) a[i] = t[i];
    }
}
void store(Lp& l, const float* k, float gain) { // a frame as the chip keeps it: the first two finer than the rest
    for (int i = 0; i < ORDER; ++i) { const float q = i < 2 ? 256.f : 64.f; l.kt[i] = std::floor(k[i] * q + 0.5f) / q; }
    for (int i = 0; i < ORDER; ++i) l.kt[i] = clip(l.kt[i], -0.996f, 0.996f);
    l.gainT = gain;
}
void vowelFrame(Lp& l, const Ctl& c) {
    float hz[5], amp[5], bw[5];
    vowelAt(c.pos, c.posY, hz, amp, bw);
    double a[ORDER + 1] = { 1 };
    for (int q = 0; q < 5; ++q) { // the predictor: the five formants' pole pairs multiplied out
        const double r = s88m::exp(-PI * double(bw[q]) / c.sr), th = 2 * PI * double(hz[q] < 0.45f * float(c.sr) ? hz[q] : 0.45f * float(c.sr)) / c.sr;
        const double p1 = -2 * r * s88m::cos(th), p2 = r * r;
        for (int i = 2 * q + 2; i >= 1; --i) a[i] += p1 * a[i - 1] + (i >= 2 ? p2 * a[i - 2] : 0);
    }
    float k[ORDER];
    toLattice(a, k);
    double e = 1;
    for (float v : k) e *= 1 - double(v) * double(v);
    store(l, k, float(std::sqrt(e)) * 6);
}
void sampleFrame(Lp& l, const Ctl& c, double at) {
    const Sample& sm = *c.smp;
    const FrameRef d = sm.data->data();
    const double len = double(sm.length()), step = double(sm.rate) / c.sr;
    float x[WIN];
    for (int i = 0; i < WIN; ++i) { // the sample at the engine's rate, under a Hamming window
        const double p = at + (i - WIN / 2) * step;
        float v = 0;
        if (p >= 0 && p < len - 1) { const size_t j = size_t(p); v = d[j] + (d[j + 1] - d[j]) * float(p - double(j)); }
        x[i] = v * (0.54f - 0.46f * s88m::cos(float(2 * PI * i / (WIN - 1))));
    }
    double r[ORDER + 1];
    for (int lag = 0; lag <= ORDER; ++lag) { double s = 0; for (int i = lag; i < WIN; ++i) s += double(x[i]) * double(x[i - lag]); r[lag] = s; }
    float k[ORDER] = {};
    if (r[0] < 1e-7) { store(l, k, 0); return; }
    r[0] *= 1.0001; // (a little noise under it: the recursion stays well behaved)
    double a[ORDER + 1] = { 1 }, e = r[0];
    for (int mth = 1; mth <= ORDER; ++mth) { // Levinson's recursion
        double acc = r[mth];
        for (int i = 1; i < mth; ++i) acc += a[i] * r[mth - i];
        const double km = -acc / e;
        double t[ORDER + 1];
        for (int i = 1; i < mth; ++i) t[i] = a[i] + km * a[mth - i];
        for (int i = 1; i < mth; ++i) a[i] = t[i];
        a[mth] = km;
        k[mth - 1] = float(km);
        e *= 1 - km * km;
        if (e <= 0) { e = 1e-12; break; }
    }
    store(l, k, float(std::sqrt(e / (WIN * 0.4))) * 3);
}
void set(Mem m, const Ctl& c) {
    Lp& l = state<Lp>(m);
    const int n = c.n > 0 ? c.n : 1;
    l.inc = c.hz / c.sr;
    if (l.inc > 0.45) l.inc = 0.45;
    l.breath = clip(c.posZ, 0, 1);
    const bool has = l.sampled && c.smp != nullptr && c.smp->length() > size_t(WIN);
    if (has) {
        const double len = double(c.smp->length());
        l.pos += double(n) * c.smp->rate / c.sr * double(c.posY) * 2;
        if (l.pos > len) l.pos -= len;
    }
    l.wait -= n;
    if (l.wait <= 0) { // a frame: 50 a second
        l.wait += int(c.sr / 50);
        if (has) { const double len = double(c.smp->length()), at = l.pos + double(c.pos) * len; sampleFrame(l, c, at >= len ? at - len : at); }
        else if (l.sampled) store(l, l.kt, 0);
        else vowelFrame(l, c);
    }
    l.frac = 1 - float(s88m::exp(-double(n) / (0.008 * c.sr))); // the glide to the frame: about 8 ms
    for (int i = 0; i < ORDER; ++i) l.k[i] += (l.kt[i] - l.k[i]) * l.frac;
    l.gain += (l.gainT - l.gain) * l.frac;
}
void begin(Mem m, const Ctl& c, bool sampled) {
    Lp& l = state<Lp>(m);
    l.sampled = sampled;
    l.rng.s = c.seed | 1;
    l.ph = 1;
    set(m, c);
    for (int i = 0; i < ORDER; ++i) l.k[i] = l.kt[i];
    l.gain = l.gainT;
}
void startVowel(Mem m, const Ctl& c) { begin(m, c, false); }
void startSample(Mem m, const Ctl& c) { begin(m, c, true); }

float tick(Mem m, float pm) {
    Lp& l = state<Lp>(m);
    const double inc = l.inc * (1 + double(pm) > 0.05 ? 1 + double(pm) : 0.05);
    // the buzz: a pulse a period, as loud whatever the pitch, placed between two samples; the hiss: noise as loud
    float buzz = l.carry;
    l.carry = 0;
    l.ph += inc;
    if (l.ph >= 1) {
        l.ph -= 1;
        const float late = float(l.ph / inc), a = float(1 / std::sqrt(inc));
        buzz += a * (1 - late);
        l.carry = a * late;
    }
    float f = (buzz * (1 - l.breath) + l.rng.bi() * 1.7f * l.breath) * l.gain;
    for (int i = ORDER; i >= 1; --i) { // the lattice, its top section first: each takes its echo out and passes one on
        f -= l.k[i - 1] * l.b[i - 1];
        if (i < ORDER) l.b[i] = snap0(l.b[i - 1] + l.k[i - 1] * f);
    }
    l.b[0] = snap0(f);
    return f * 0.25f;
}

} // namespace
const Model LPC = { "LPC", startVowel, set, tick };
const Model LPC_SAMPLE = { "LPC SAMPLE", startSample, set, tick };
} // namespace kind
} // namespace s88

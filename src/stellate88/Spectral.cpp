// SPECTRA: a phase vocoder (Kinds.h) on an FFT stage of its own: 1024 points, a frame every 256. Each frame takes two
// windows of the operator's sample a hop apart; a band's level is the later window's, and its phase turns on by what
// it turned between the two, whatever the place in the sample did since the last frame. So time and pitch are apart:
// STRETCH moves through the sample at SPEED (the pitch is the key's), FREEZE stays where PLACE says (one moment's
// spectrum, held as long as the key), SMEAR throws each band's phase away (the spectrum without its shape in time).
// BLUR makes each band slow to follow. The frames overlap and add into a ring the note reads at its pitch.
// HOLD (docs/STELLATE88.md 57.11) plays the sample from its start as it was recorded until PLACE, holds the spectrum
// there while the key is down, and goes on from there when it is let go; DRIFT lets the held moment wander.
// CROSS puts the sample's loudness shape, band by band, on another sound's tone: a wave of the operator's set at the
// key's pitch, or the operator the algorithm feeds it. The sample's formants stay where they are across the keys.
#include "Grains.h"
#include "Kinds.h"
#include "Model.h"
#include "Samples.h"
#include "Tables.h"

namespace s88 {
namespace kind {
namespace {

constexpr int N = 1024, HOP = 256, BINS = N / 2 + 1, RING = 2048;
static_assert(RING + 3 * BINS <= memLen, "the ring, each band's phase and its level fit the operator's memory");
struct Voc {
    double place, travel; // where PLACE puts it (frames of the sample), and how far SPEED has taken it since
    double rd, rate;      // the read point in the ring (samples made), and its step a sample
    long made;            // samples the frames have finished
    float speed, blur;
    int model;
    const Sample* smp;
    Rng rng;
    // HOLD
    bool held;
    float drift, wander, toward; // how far it may wander (frames of the sample); where it is, -1 .. 1, and where it is going
    int turnIn;                  // frames until it is given somewhere else to go
    // CROSS
    const WaveSet* tab;
    double cph, cinc;     // the wave's phase and step
    int cfr, clev;        // its frame, its level
    float cmix, amount, in; // between that frame and the next; how much of the crossing; the fed operator's sample now
    int wide, narrow;     // the bands each shape is smoothed over: the tone's, the sample's
    double hop;           // the sample's frames a hop of the output
    bool fed;
};
struct Hann {
    float w[N];
    Hann() { for (int i = 0; i < N; ++i) w[i] = float(0.5 - 0.5 * s88m::cos(2 * PI * i / N)); }
};
const Hann HANN;

// a window of the sample from frame `at`, into re (im zeroed), and its transform
void window(const Sample& sm, long at, float* re, float* im) {
    const FrameRef d = sm.data->data();
    const long len = long(sm.length());
    for (int i = 0; i < N; ++i) {
        const long j = at + i;
        re[i] = j >= 0 && j < len ? d[j] * HANN.w[i] : 0.f;
        im[i] = 0;
    }
    fft(re, im, N, false);
}

void frame(Mem m, Voc& v) {
    float* ring = m.buf;
    float* zr = m.buf + RING;
    float* zi = zr + BINS;
    float* mag = zi + BINS;
    const Sample& sm = *v.smp;
    const double len = double(sm.length());
    double p = v.model == 3 ? v.travel + double(v.drift * v.wander) : v.place + v.travel;
    const bool loops = sm.loop >= 0 && sm.loopEnd > sm.loop + N; // a looped sample: round its loop; another: its end, and silence after
    if (loops && p >= sm.loopEnd - N) p = sm.loop + std::fmod(p - (sm.loopEnd - N), double(sm.loopEnd - N - sm.loop));
    if (p < 0) p = 0;
    float ar[N], ai[N], br[N], bi[N];
    window(sm, long(p) - HOP, ar, ai);
    window(sm, long(p), br, bi);
    const float keep = v.blur;
    for (int k = 0; k < BINS; ++k) {
        const float level = std::sqrt(br[k] * br[k] + bi[k] * bi[k]);
        mag[k] = snap0(level + (mag[k] - level) * keep);
        float cr, ci;
        if (v.model == 2) { // SMEAR: any phase
            const float a = v.rng.uni() * 2 * float(PI);
            cr = s88m::cos(a); ci = s88m::sin(a);
            zr[k] = cr; zi[k] = ci;
        } else if (v.made == 0) { // the first frame: each band starts at the phase the sample has it at
            if (level > 1e-12f) { zr[k] = br[k] / level; zi[k] = bi[k] / level; }
        } else {            // the turn between the two windows: b times a's conjugate, its length let go
            cr = br[k] * ar[k] + bi[k] * ai[k];
            ci = bi[k] * ar[k] - br[k] * ai[k];
            const float cm = std::sqrt(cr * cr + ci * ci);
            if (cm > 1e-12f) {
                cr /= cm; ci /= cm;
                const float x = zr[k] * cr - zi[k] * ci, y = zr[k] * ci + zi[k] * cr;
                const float fix = (3 - (x * x + y * y)) * 0.5f;
                zr[k] = x * fix; zi[k] = y * fix;
            }
        }
    }
    for (int k = 0; k < BINS; ++k) { ar[k] = mag[k] * zr[k]; ai[k] = mag[k] * zi[k]; }
    for (int k = 1; k < N / 2; ++k) { ar[N - k] = ar[k]; ai[N - k] = -ai[k]; }
    ai[0] = ai[N / 2] = 0;
    fft(ar, ai, N, true);
    // the frame, windowed again, added where the last ones left off (the hop it newly reaches is cleared first)
    for (int i = 0; i < HOP; ++i) ring[(v.made + N - HOP + i) & (RING - 1)] = 0;
    const float g = 1 / (1.5f * N);
    for (int i = 0; i < N; ++i) ring[(v.made + i) & (RING - 1)] += ar[i] * HANN.w[i] * g;
    v.made += HOP;
    if (v.model == 3) { // HOLD: on to PLACE and there while the key is down; on from there once it is up
        double stop = v.place;
        if (loops && stop > sm.loopEnd - N - 1) stop = double(sm.loopEnd - N - 1);
        if (!v.held) v.travel += HOP;
        else if (v.travel + HOP < stop) v.travel += HOP;
        else {
            v.travel = stop;
            if (--v.turnIn < 0) { v.turnIn = 40 + int(v.rng.next() % 60u); v.toward = v.rng.bi(); }
            v.wander += (v.toward - v.wander) * 0.02f;
        }
    } else v.travel += HOP * double(v.speed);
    if (!loops && v.travel > len + N) v.travel = len + N;
    if (loops && v.travel > 64 * len) v.travel -= double(sm.loopEnd - N - sm.loop) * std::floor((v.travel - len) / double(sm.loopEnd - N - sm.loop));
}

// ---- CROSS: the memory is the ring, the tone's last window (HIST) and the sample's shape (a level a band)
constexpr int HIST = N;
static_assert(RING + HIST + BINS <= memLen, "CROSS's memory fits the operator's");
// levels smoothed over `half` bands either side (their power's average), by a running sum
void shapeOf(const float* pw, float* out, int half) {
    double sum = 0;
    int a = 0, b = -1; // the bands in the sum, a..b
    for (int k = 0; k < BINS; ++k) {
        const int lo = k - half < 0 ? 0 : k - half, hi = k + half > BINS - 1 ? BINS - 1 : k + half;
        while (b < hi) sum += double(pw[++b]);
        while (a < lo) sum -= double(pw[a++]);
        out[k] = std::sqrt(float(sum > 0 ? sum : 0) / float(hi - lo + 1));
    }
}
void tone(float* hist, Voc& v, int n) { // the wave's next n samples
    for (int i = 0; i < n; ++i) {
        float x = 0;
        if (v.tab != nullptr) {
            x = v.tab->at(v.cfr, v.clev, v.cph);
            if (v.cmix > 0) x += (v.tab->at(v.cfr + 1, v.clev, v.cph) - x) * v.cmix;
        }
        hist[(v.made + N - n + i) & (HIST - 1)] = x;
        v.cph += v.cinc;
        if (v.cph >= 1) v.cph -= 1;
    }
}
void crossFrame(Mem m, Voc& v) {
    float* ring = m.buf;
    float* hist = m.buf + RING;
    float* shape = hist + HIST;
    const Sample& sm = *v.smp;
    const double len = double(sm.length());
    if (!v.fed) tone(hist, v, v.made == 0 ? N : HOP); // (fed: the operator's last N samples are there already)
    double p = v.place + v.travel;
    const bool loops = sm.loop >= 0 && sm.loopEnd > sm.loop + N;
    if (loops && p >= sm.loopEnd - N) p = sm.loop + std::fmod(p - (sm.loopEnd - N), double(sm.loopEnd - N - sm.loop));
    // both windows in one transform: the sample its real part, the tone its imaginary
    float re[N], im[N], sp[BINS], tp[BINS], tr[BINS], ti[BINS], ts[BINS];
    const FrameRef d = sm.data->data();
    const long at = long(p), L = long(sm.length()), oldest = v.fed ? 1 : 0; // (fed: the newest is at `made` itself)
    for (int i = 0; i < N; ++i) {
        const long j = at + i;
        re[i] = j >= 0 && j < L ? d[j] * HANN.w[i] : 0.f;
        im[i] = hist[(v.made + oldest + i) & (HIST - 1)] * HANN.w[i];
    }
    fft(re, im, N, false);
    float top = 0;
    for (int k = 0; k < BINS; ++k) {
        const int q = (N - k) & (N - 1);
        const float sr = 0.5f * (re[k] + re[q]), si = 0.5f * (im[k] - im[q]);
        tr[k] = 0.5f * (im[k] + im[q]); ti[k] = -0.5f * (re[k] - re[q]);
        sp[k] = sr * sr + si * si;
        tp[k] = tr[k] * tr[k] + ti[k] * ti[k];
    }
    shapeOf(sp, ts, v.narrow);
    // the sample's bands lie at its own rate: read where the output's are
    const float map = float(HOP / v.hop);
    for (int k = 0; k < BINS; ++k) {
        const float x = float(k) * map;
        const int i = int(x);
        const float e = i < BINS - 1 ? ts[i] + (ts[i + 1] - ts[i]) * (x - float(i)) : 0.f;
        shape[k] = snap0(e + (shape[k] - e) * v.blur);
    }
    shapeOf(tp, ts, v.wide);
    for (int k = 0; k < BINS; ++k) top = ts[k] > top ? ts[k] : top;
    const float least = top * 1e-3f + 1e-6f; // (a band the tone hardly has is not dug up out of the noise)
    const float g = 1 / (1.5f * N);
    for (int k = 0; k < BINS; ++k) {
        const float to = shape[k] / (ts[k] > least ? ts[k] : least);
        const float a = v.amount >= 1 ? to : v.amount <= 0 ? 1.f : s88m::pow(to + 1e-6f, v.amount);
        tr[k] *= a * g; ti[k] *= a * g;
    }
    for (int k = 0; k < BINS; ++k) { re[k] = tr[k]; im[k] = ti[k]; }
    for (int k = 1; k < N / 2; ++k) { re[N - k] = tr[k]; im[N - k] = -ti[k]; }
    im[0] = im[N / 2] = 0;
    fft(re, im, N, true);
    for (int i = 0; i < HOP; ++i) ring[(v.made + N - HOP + i) & (RING - 1)] = 0;
    for (int i = 0; i < N; ++i) ring[(v.made + i) & (RING - 1)] += re[i] * HANN.w[i];
    v.made += HOP;
    v.travel += v.hop * double(v.speed);
    if (!loops && v.travel > len + N) v.travel = len + N;
    if (loops && v.travel > 64 * len) v.travel -= double(sm.loopEnd - N - sm.loop) * std::floor((v.travel - len) / double(sm.loopEnd - N - sm.loop));
}
void setCross(Mem m, const Ctl& c) {
    Voc& v = state<Voc>(m);
    v.smp = c.smp != nullptr && c.smp->length() > size_t(2 * N) ? c.smp : nullptr;
    if (v.smp == nullptr) return;
    v.place = double(c.pos) * double(v.smp->length() - N);
    v.speed = c.posY * 2;
    v.blur = clip(c.posZ, 0, 1) * 0.97f;
    v.hop = HOP * double(v.smp->rate) / c.sr;
    v.amount = clip(c.op->cons / 100, 0, 1);
    v.narrow = int(1.5f + 16 * s88m::pow(1 - clip(c.op->dens / 100, 0, 1), 2.f)); // DETAIL: 17 bands either side .. 1
    // the tone's own shape is smoothed at least across two of its partials, or it would be flattened between them
    const int apart = int(c.key * N / c.sr) + 1;
    v.wide = v.narrow > apart ? v.narrow : apart > 64 ? 64 : apart;
    v.tab = c.tab != nullptr && c.tab->ready() && c.tab->frames > 0 ? c.tab : nullptr;
    v.cinc = c.hz / c.sr;
    if (v.cinc > 0.45) v.cinc = 0.45;
    if (v.tab != nullptr) {
        v.cfr = grain::waveAt(*v.tab, c.op->pw / 100, v.cmix);
        v.clev = v.tab->levelFor(v.cinc);
    }
    if (c.n > 0 && v.made == 0) v.fed = c.fed; // (one or the other for the whole note)
}
void startCross(Mem m, const Ctl& c) {
    Voc& v = state<Voc>(m);
    v.model = 4;
    v.fed = c.fed;
    setCross(m, c);
}
float tickCross(Mem m, float pm) {
    Voc& v = state<Voc>(m);
    if (v.smp == nullptr) return 0;
    const long i = long(v.rd);
    // fed: the operator's samples come one at a time, so a frame is made of the last window of them (N samples late)
    if (v.fed) m.buf[RING + (i & (HIST - 1))] = clip(pm / 2.2f, -4, 4);
    if (i >= v.made) crossFrame(m, v);
    v.rd += 1;
    return grain::bound(m.buf[i & (RING - 1)] * (1 + v.amount));
}

void set(Mem m, const Ctl& c) {
    Voc& v = state<Voc>(m);
    v.smp = c.smp != nullptr && c.smp->length() > size_t(2 * N) ? c.smp : nullptr;
    if (v.smp == nullptr) return;
    v.place = double(c.pos) * double(v.smp->length() - N);
    v.speed = v.model == 1 ? 0.f : c.posY * 2;
    v.held = c.held;
    v.drift = float(v.smp->rate) * 0.15f * clip(c.posY, 0, 1) * clip(c.posY, 0, 1);
    v.blur = clip(c.posZ, 0, 1) * 0.97f;
    // the ring read at the key's pitch: the sample's own rate and root, as a SAMPLE plays (at most two octaves up)
    v.rate = double(v.smp->rate) / c.sr * (c.op->keytrack ? c.hz / sampleHz(*v.smp) : 1.0);
    v.rate = v.rate < 0.01 ? 0.01 : v.rate > 4 ? 4 : v.rate;
}
void begin(Mem m, const Ctl& c, int model) {
    Voc& v = state<Voc>(m);
    v.model = model;
    v.rng.s = c.seed | 1;
    for (int k = 0; k < BINS; ++k) m.buf[RING + k] = 1; // each band's phase: a point on the circle
    set(m, c);
}
void startStretch(Mem m, const Ctl& c) { begin(m, c, 0); }
void startFreeze(Mem m, const Ctl& c) { begin(m, c, 1); }
void startSmear(Mem m, const Ctl& c) { begin(m, c, 2); }
void startHold(Mem m, const Ctl& c) { begin(m, c, 3); }

float tick(Mem m, float) {
    Voc& v = state<Voc>(m);
    if (v.smp == nullptr) return 0;
    if (v.rd + 2 >= double(v.made)) frame(m, v); // (a frame gives 256 samples and a sample takes at most 4: one is enough)
    const long i = long(v.rd);
    const float f = float(v.rd - double(i));
    const float a = m.buf[i & (RING - 1)], b = m.buf[(i + 1) & (RING - 1)];
    v.rd += v.rate;
    return (a + (b - a) * f) * 2;
}

} // namespace
const Model STRETCH = { "STRETCH", startStretch, set, tick };
const Model FREEZE = { "FREEZE", startFreeze, set, tick };
const Model SMEAR = { "SMEAR", startSmear, set, tick };
const Model HOLD = { "HOLD", startHold, set, tick };
const Model CROSS = { "CROSS", startCross, setCross, tickCross };
} // namespace kind
} // namespace s88

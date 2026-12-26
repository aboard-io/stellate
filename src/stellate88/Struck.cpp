#include "Struck.h"
#include "Touch.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#ifdef GUITAR_FIT
#include <cstdio>
#include <cstdlib>
#include <iterator>
#include <memory>
#endif

namespace s88::struck {
#include "StruckTables.h"
namespace {
constexpr double PI = 3.14159265358979323846;
struct Hit {
    float zr[NMODE], zi[NMODE], pr[NMODE], pi[NMODE], turn[NMODE];
    float b0[NBAND], a1[NBAND], a2[NBAND], s1[NBAND], s2[NBAND], amp[NBAND], up[NBAND], upMul[NBAND], ef[NBAND], es[NBAND], mf[NBAND], ms[NBAND];
    float out[CHUNK], in[CHUNK]; // (in: what pushed the head while the last chunk sounded)
    float gl, glF, glS, mulF, mulS, tuned, lossed, choked, off, slack, place, fade, lpK, lp[2][2], swing, swingK, top, wire, follow;
    float grain, grainMul, grainRate, grainAmp;
    float push[NMODE], hand, handStep; // the blow still being given: each mode's whole, how much of it is given (0..1), and a sample's share
    double sr;
    Play p;
    const Skin* skin;
    float rollAt, quiet;
    uint32_t nz;
    int nM, at, blows;
    bool over;
};
static_assert(sizeof(Hit) <= sizeof(float) * MOST_FLOATS, "a hit is no larger than those who keep it beside other things were told");
Hit& hitOf(float* m) { return *reinterpret_cast<Hit*>(m); }
float dice(Hit& h);
float bell(Hit& h) { return (dice(h) + dice(h) + dice(h)); } // (a bell of deviation 1)
float dice(Hit& h) { h.nz ^= h.nz << 13; h.nz ^= h.nz >> 17; h.nz ^= h.nz << 5; return float(int32_t(h.nz)) * (1.f / 2147483648.f); }

// what turns with the pitch and what falls with the damping
void tune(Hit& h, const Skin& s, const Play& p) {

    const double lossMul = double(h.lossed);
    h.nM = 0;
    for (int j = 0; j < s.nMode; ++j) {
        const double f = s.hz[j] * h.tuned;
        const double w = 2 * PI * f / p.sr, r = f < .45 * p.sr ? s88m::exp(-(s.loss[j] * lossMul + double(h.choked)) / p.sr) : 0;
        h.pr[j] = float(r * s88m::cos(w)); h.pi[j] = float(r * s88m::sin(w)); h.turn[j] = float(w);
    }
    h.nM = (s.nMode + 7) & ~7;
    for (int b = 0; b < NBAND; ++b) {
        h.mf[b] = float(s88m::exp(-(s.fast[b] * lossMul + double(h.choked)) / p.sr)); h.ms[b] = float(s88m::exp(-(s.slow[b] * lossMul + double(h.choked)) / p.sr));
    }
}
void stroke(const Skin& s, float place, double (&w)[NSTROKE]) { // between the strokes the instrument was fitted at
    for (double& v : w) v = 0;
    const double x = std::clamp(double(place), 0., 1.) * (s.nStroke - 1);
    const int i = std::min(int(x), std::max(0, s.nStroke - 2));
    w[i] = 1 - (x - i); if (i + 1 < s.nStroke) w[i + 1] = x - i;
}
double lossOf(const Skin& s, const Play& p) {
    double w[NSTROKE]; stroke(s, p.place, w);
    double d = 0; for (int i = 0; i < s.nStroke; ++i) d += w[i] * s88m::log(std::max(s.dead[i], .05));
    const double k = 2 * std::clamp(double(p.damp), 0., 1.) - 1; // (DAMP: in the middle as recorded; longer below, a hand on it above)
    return s88m::exp(d) * s88m::pow(k < 0 ? 2.5 : 14., k) * (1 + 2.5 * double(p.press) * p.press);
}
double tunedOf(const Play& p) { return p.tune * (1 + .12 * p.press); }
double interp(const double (&a)[3], double u) { return u < 1 ? a[0] + (a[1] - a[0]) * u : a[1] + (a[2] - a[1]) * (u - 1); }

// how much of a blow is given at x of its time: a push that begins and ends at nothing (a raised cosine, summed)
double given(double x) { return x >= 1 ? 1 : x <= 0 ? 0 : x - s88m::sin(2 * PI * x) / (2 * PI); }
void blow(Hit& h, const Skin& s, const Play& p, double force, int from = 0, int count = NMODE) {
    double w[NSTROKE]; stroke(s, p.place + h.place, w);
    const double v = std::clamp(double(p.vel), .02, 1.) * 127, u = v < 80 ? (v - 33) / 47 : 1 + (v - 80) / 32;
    const double amp = s.gain * s88m::pow(10., interp(s.lev, u) / 20) * force;
    const double lfc[3] = { s88m::log(s.fc[0]), s88m::log(s.fc[1]), s88m::log(s.fc[2]) };
    const double fc = s88m::exp(interp(lfc, u)) * s88m::pow(4., (p.hard - .5) * 2), fm = s.fc[1];
    double e = 0;
    const double ms = s.contact * s88m::pow(4., .5 - p.hard); // (a harder hand is off sooner)
    if (ms > 0) { // (what the last blow had still to give is given with this one)
        const float left = h.handStep > 0 ? float(1 - given(h.hand)) : 0.f;
        for (float& g : h.push) g *= left;
        h.hand = 0; h.handStep = float(1000 / (ms * p.sr));
    }
    touch::Dice own(p.hit + 104729u * uint32_t(h.blows)); // (this blow's own, by the player: Touch.h)
    for (int j = from; j < std::min(s.nMode, from + count); ++j) {
        double g = 0; for (int i = 0; i < s.nStroke; ++i) g += w[i] * s.g[i][j];
        const double f = s.hz[j]; // (the blow's spectrum against the mf one's the sizes were measured at)
        g *= amp * std::sqrt((1 + (f / fm) * (f / fm)) / (1 + (f / fc) * (f / fc))) * (1 + .05 * dice(h));
        if (p.spot > 0) g *= .25 + .75 * s88m::cos(1.5 * double(p.spot) * std::min(f / s.hz[0], 14.));
        if (p.loose > 0) g *= s88m::pow(10., double(p.loose) * own.throw_() / 20);
        if (s.vary > 0) g *= s88m::pow(10., s.vary * double(bell(h)) / 20);
        if (s.ph[j] != 0) { h.zr[j] += float(g * s88m::sin(s.ph[j])); h.zi[j] -= float(g * s88m::cos(s.ph[j])); }
        else if (ms > 0) h.push[j] += float(-g); else h.zi[j] += float(-g); // (let go from rest: a sine, from nothing)
        e += g * g;
    }
    h.top = std::max(h.top, float(std::sqrt(e)));
    if (s.glide > 0) {
        const double size = s88m::pow(10., interp(s.lev, u) / 10) * force * force;
        // (a hand's heel bends the skin as far for a soft stroke as for a hard one, very nearly, and never twice the same)
        const double cents = s.glideMs > 0 ? s.glide * s88m::pow(size, .2) * std::clamp(1 + .2 * double(bell(h)), .4, 1.6) : s.glide * size, g0 = std::min(cents, 400.) / 1200 * .693147;
        h.glF = std::max(h.glF, float(.8 * g0)); h.glS = std::max(h.glS, float(.2 * g0));
    }
    const double more = s.tilt * (u - 1), nail = s.vary > 0 ? s.vary * double(bell(h)) : 0; // (how much of the nail: the bands together, and each a little)
    double loud = 0;
    for (int b = 0; b < NBAND; ++b) {
        double a = 0; for (int i = 0; i < s.nStroke; ++i) if (s.band[i][b] > -150) a += w[i] * s88m::pow(10., s.band[i][b] / 20);
        if (!(a > 0)) { continue; }
        const double f = 125 * s88m::pow(2., .5 * b), oct = .5 * b - 3; // (about 1 kHz)
        a *= amp * std::sqrt((1 + (f / fm) * (f / fm)) / (1 + (f / fc) * (f / fc))) * s88m::pow(10., more * std::max(oct, 0.) / 20);
        a *= s88m::pow(4., (p.noise - .5) * 2);
        if (s.vary > 0) a *= s88m::pow(10., (nail + s.vary * double(bell(h))) / 20);
        const double was = h.amp[b] * (h.ef[b] + h.es[b]) * (1 - h.up[b]), slow = s88m::pow(10., s.slowDb[b] / 20) / (1 + s88m::pow(10., s.slowDb[b] / 20));
        const double sum = std::sqrt(a * a + was * was);
        h.amp[b] = float(sum); h.ef[b] = float(1 - slow); h.es[b] = float(slow);
        h.up[b] = float(sum > 0 ? 1 - was / sum : 1);
        loud = std::max(loud, a);
    }
    h.top = std::max(h.top, float(loud));
    if (s.grains > 0) { h.grain = std::max(h.grain, float(force)); }
    ++h.blows; h.over = false;
}

void render(Hit& h) {
    const Skin& s = *h.skin; const Play& p = h.p;
    if (p.roll > 0 && p.held) { // a held note's roll: the hands, one after the other, never quite alike
        h.rollAt += float(CHUNK / p.sr) * (4 + 18 * p.roll);
        if (h.rollAt >= 1) { h.rollAt -= 1 + .12f * dice(h); blow(h, s, p, .62 + .16 * dice(h)); }
    }
    if (h.gl != 0 || h.glF + h.glS > 1e-6f) { // the tension: every mode turned by what the pitch has moved since the last chunk
        h.glF *= h.mulF; h.glS *= h.mulS;
        float g = h.glF + h.glS; if (g < 1e-6f) g = h.glF = h.glS = 0;
        const float d = g - h.gl; h.gl = g;
        for (int j = 0; j < h.nM; ++j) {
            const float t = h.turn[j] * d, q = std::fabs(t) < .3f ? t : 0, pr = h.pr[j], pi = h.pi[j];
            // (a turn that keeps its length)
            const float c = (1 - .25f * q * q) / (1 + .25f * q * q), n = q / (1 + .25f * q * q);
            h.pr[j] = pr * c - pi * n; h.pi[j] = pr * n + pi * c;
        }
    }
    float hand[CHUNK]; const bool pushed = h.handStep > 0; // (the hand on the skin: what it gives in each sample)
    if (pushed) {
        double was = given(h.hand);
        for (float& g : hand) { h.hand += h.handStep; const double now = given(h.hand); g = float(now - was); was = now; }
        if (h.hand >= 1) h.handStep = 0;
    }
    float acc[CHUNK][8] = {};
    for (int j = 0; j < h.nM; j += 8) {
        float zr[8], zi[8], pr[8], pi[8];
        for (int l = 0; l < 8; ++l) { zr[l] = h.zr[j + l]; zi[l] = h.zi[j + l]; pr[l] = h.pr[j + l]; pi[l] = h.pi[j + l]; }
        for (int t = 0; t < CHUNK; ++t) {
            if (pushed) for (int l = 0; l < 8; ++l) zi[l] += h.push[j + l] * hand[t];
            for (int l = 0; l < 8; ++l) {
                const float r = zr[l] * pr[l] - zi[l] * pi[l], i = zr[l] * pi[l] + zi[l] * pr[l];
                acc[t][l] += zr[l]; zr[l] = r; zi[l] = i;
            }
        }
        if (j == 0) for (int t = 0; t < CHUNK; ++t) if (h.in[t] != 0) { // the lowest modes pushed: another operator, or the body it stands on
            for (int l = 0; l < 8; ++l) {
                if (pr[l] == 0 && pi[l] == 0) continue;
                // (its ring from here to the chunk's end, then into the state)
                float r = h.in[t], i = 0;
                for (int q = t; q < CHUNK; ++q) { acc[q][l] += r; const float a = r * pr[l] - i * pi[l]; i = r * pi[l] + i * pr[l]; r = a; }
                zr[l] += r; zi[l] += i;
            }
        }
        for (int l = 0; l < 8; ++l) { h.zr[j + l] = kind::snap0(zr[l]); h.zi[j + l] = kind::snap0(zi[l]); }
    }
    float loud = 0;
    int live[NBAND], n = 0;
    for (int b = 0; b < NBAND; ++b) if (h.amp[b] > 0) {
        const float e = h.amp[b] * (h.ef[b] + h.es[b]);
        if (e < 2e-6f) { h.amp[b] = 0; continue; }
        live[n++] = b; loud = std::max(loud, e);
    }
    for (int t = 0; t < CHUNK; ++t) {
        const float* a = acc[t];
        const float head = ((a[0] + a[1]) + (a[2] + a[3])) + ((a[4] + a[5]) + (a[6] + a[7]));
        loud = std::max(loud, std::fabs(head));
        float y = 0;
        if (n) {
            float gate = 1;
            if (h.wire > 0) { // the wires: thrown off the head and landing with its swing
                h.swing += h.swingK * (std::fabs(head) - h.swing);
                gate = 1 - h.wire + h.wire * 2.2f * std::max(0.f, head) / (h.swing + 1e-3f * h.top + 1e-9f);
                gate = std::min(gate, 4.f);
                h.follow += .25f * (gate - h.follow); gate = h.follow;
            }
            if (h.grainRate > 0) { // seeds and jingles: each meeting a small blow of its own
                if (.5f * dice(h) + .5f < h.grainRate * (.15f + h.grain)) h.grainAmp += .4f + .6f * std::fabs(dice(h));
                h.grainAmp = std::min(h.grainAmp + std::fabs(h.in[t]), std::max(h.grainAmp, 4.f)); // (and stirred by what pushes)
                gate = h.grainAmp; h.grainAmp *= h.grainMul;
            }
            const float w = dice(h) * 1.7320508f;
            for (int i = 0; i < n; ++i) {
                const int b = live[i];
                const float o = h.b0[b] * w + h.s1[b];
                h.s1[b] = h.a1[b] * o + h.s2[b]; h.s2[b] = -h.b0[b] * w + h.a2[b] * o;
                y += o * h.amp[b] * (h.ef[b] + h.es[b]) * (1 - h.up[b]);
                h.up[b] *= h.upMul[b]; h.ef[b] *= h.mf[b]; h.es[b] *= h.ms[b];
            }
            y *= gate;
        }
        y += h.nM ? head : 50 * h.in[t]; // (a shaker has no modes to push: the gourd moves as it is moved, faintly)
        h.out[t] = std::isfinite(y) ? kind::clip(y, -4, 4) : 0.f;
    }
    if (h.lpK > 0) for (int k = 0; k < 2; ++k) {
        const float K = h.lpK, q = K * (k ? .765367f : 1.847759f), d = 1 / (1 + q + K * K), g = K * K * d, a1 = 2 * (K * K - 1) * d, a2 = (1 - q + K * K) * d;
        float a = h.lp[k][0], b = h.lp[k][1];
        for (float& y : h.out) { const float x = g * y, o = x + a; a = 2 * x - a1 * o + b; b = x - a2 * o; y = o; }
        h.lp[k][0] = kind::snap0(a); h.lp[k][1] = kind::snap0(b);
    }
    if (h.fade < 1) for (float& y : h.out) { h.fade = std::min(1.f, h.fade + float(4000 / h.sr)); y *= h.fade; } // (a quarter of a millisecond: modes that start in mid swing do not click)
    for (int i = 0; i < n; ++i) { // (what dies away dies to nothing: a denormal is slow in a browser)
        const int b = live[i];
        h.up[b] = kind::snap0(h.up[b]); h.ef[b] = kind::snap0(h.ef[b]); h.es[b] = kind::snap0(h.es[b]); h.s1[b] = kind::snap0(h.s1[b]); h.s2[b] = kind::snap0(h.s2[b]);
    }
    h.grainAmp = kind::snap0(h.grainAmp); h.swing = kind::snap0(h.swing); h.follow = kind::snap0(h.follow); h.grain = kind::snap0(h.grain);
    if (h.grain > 0) h.grain *= .9995f;
    std::memset(h.in, 0, sizeof h.in);
    if (loud < 3e-6f || loud < h.top * 1e-5f) { h.quiet += CHUNK; if (h.quiet > 512 && !(p.roll > 0 && p.held)) h.over = true; } else h.quiet = 0;
    h.at = 0;
}
} // namespace

void start(float* mem, const Skin& s, const Play& p, float force) {
    Hit& h = hitOf(mem);
    std::memset(mem, 0, sizeof(Hit));
    h.sr = p.sr; h.p = p; h.skin = &s; h.nz = (p.seed ? p.seed : 1u) * 2654435761u | 1u;
    for (int i = 0; i < 4; ++i) (void)dice(h);
    h.off = 1; h.slack = 1; h.choked = 0;
    if (s.wander > 0) h.place = float(s.wander) * bell(h);
    if (s.varyCents > 0) h.off = float(s88m::pow(2., s.varyCents * double(bell(h)) / 1200));
    if (s.varyLoss > 0) h.slack = float(s88m::pow(10., s.varyLoss * double(bell(h)) / 20));
    h.tuned = float(tunedOf(p)) * h.off; h.lossed = float(lossOf(s, p)) * h.slack;
    for (int b = 0; b < NBAND; ++b) {
        const double f = 125 * s88m::pow(2., .5 * b), w = 2 * PI * std::min(f, .42 * p.sr) / p.sr, al = s88m::sin(w) / (2 * 2.87), a0 = 1 + al;
        // (white noise of unit variance through it leaves al / (1 + al) of its power, whatever the rate: scaled so the band holds the power of a sine of its level)
        const double k = f < .46 * p.sr ? std::sqrt((1 + al) / (2 * al)) : 0;
        h.b0[b] = float(al / a0 * k); h.a1[b] = float(2 * s88m::cos(w) / a0); h.a2[b] = float(-(1 - al) / a0);
        h.upMul[b] = float(s88m::exp(-1000 / (std::max(s.rise[b], .05) * p.sr)));
    }
    // (b2 is -b0 before the scale: the filter as written takes one b0 for both)
    tune(h, s, p);
    double fall = 0, size = 0; for (int j = 0; j < s.nMode; ++j) { const double g = s.g[std::min(1, s.nStroke - 1)][j]; fall += g * g * s.loss[j]; size += g * g; }
    fall = size > 0 ? fall / size : 10;
    h.mulF = float(s88m::exp(-2 * std::max(fall, 4.) * 1.6 * CHUNK / p.sr)); h.mulS = float(s88m::exp(-2 * std::max(fall, 4.) * .5 * CHUNK / p.sr));
    if (s.glideMs > 0) h.mulF = h.mulS = float(s88m::exp(-1000. * CHUNK / (s.glideMs * p.sr)));
    h.wire = float(s.wire); h.swingK = float(1 - s88m::exp(-1 / (.012 * p.sr))); h.follow = 1;
    if (s.grains > 0) { h.grainRate = float(s.grains / p.sr); h.grainMul = float(s88m::exp(-1 / (.0011 * p.sr))); h.grainAmp = .8f; }
    if (s.top > 0 && s.top < .45 * p.sr) h.lpK = float(s88m::sin(PI * s.top / p.sr) / s88m::cos(PI * s.top / p.sr));
    h.fade = 1; for (double a : s.ph) if (a != 0) h.fade = 0;
    blow(h, s, p, double(force));
    h.gl = 0; h.at = CHUNK;
}
void control(float* mem, const Skin& s, const Play& p) {
    Hit& h = hitOf(mem);
    h.p = p; h.skin = &s;
    const float t = float(tunedOf(p)) * h.off, l = float(lossOf(s, p)) * h.slack;
    if (std::fabs(t - h.tuned) > 1e-6f * t || std::fabs(l - h.lossed) > 1e-4f * l) { h.tuned = t; h.lossed = l; h.gl = 0; tune(h, s, p); }
}
void choke(float* mem, double loss) { // (it falls faster and turns as it did: one factor for all of them)
    Hit& h = hitOf(mem); if (float(loss) == h.choked) return;
    const float k = float(s88m::exp((double(h.choked) - loss) / h.sr)); h.choked = float(loss);
    for (int j = 0; j < h.nM; ++j) { h.pr[j] *= k; h.pi[j] *= k; }
    for (int b = 0; b < NBAND; ++b) { h.mf[b] *= k; h.ms[b] *= k; }
}
float tick(float* mem, float push) {
    Hit& h = hitOf(mem); if (h.over) return 0;
    if (h.at >= CHUNK) render(h);
    if (push != 0 && std::isfinite(push)) h.in[h.at] = kind::clip(push, -1, 1);
    return h.out[h.at++];
}
void again(float* mem, const Skin& s, const Play& p, float force, int from, int count) {
    Hit& h = hitOf(mem); h.skin = &s;
    blow(h, s, p, double(force), from, count); h.quiet = 0;
    if (h.over) { h.over = false; h.at = CHUNK; } // (it had gone still: struck again, it sounds again)
}
int floats() { return int((sizeof(Hit) + 63) / 64 * 16); }
bool done(const float* mem) { return reinterpret_cast<const Hit*>(mem)->over; }

#ifdef GUITAR_FIT
static Skin kept[128]; static bool have[128];
// a skin's numbers from a file, a field to a line: its name, how many, and they. False (and why) for one that is not a skin; the place
// keeps what it had
bool read(int which, const char* path) {
    const auto no = [&](const char* why, const char* what = "") { std::fprintf(stderr, "%s: %s%s\n", path, why, what); return false; };
    if (which < 0 || which >= int(std::size(kept))) return no("no such place for a skin");
    FILE* f = std::fopen(path, "r"); if (!f) return no("no such file");
    struct Shut { FILE* f; ~Shut() { std::fclose(f); } } shut { f };
    auto made = std::make_unique<Skin>(); Skin& p = *made;
    double modes = 0, strokes = 1;
    struct Field { const char* name; double* at; int n; double* rows[NSTROKE] = {}; }; // (rows: a stroke's own numbers, n of them a stroke)
    Field D[] = {
        { "nMode", &modes, 1 }, { "nStroke", &strokes, 1 },
        { "key", &p.key, 1 }, { "hz", p.hz, NMODE }, { "loss", p.loss, NMODE }, { "g", nullptr, NMODE }, { "dead", p.dead, NSTROKE }, { "band", nullptr, NBAND },
        { "rise", p.rise, NBAND }, { "fast", p.fast, NBAND }, { "slow", p.slow, NBAND }, { "slowDb", p.slowDb, NBAND }, { "fc", p.fc, 3 }, { "lev", p.lev, 3 },
        { "tilt", &p.tilt, 1 }, { "glide", &p.glide, 1 }, { "wire", &p.wire, 1 }, { "grains", &p.grains, 1 }, { "gain", &p.gain, 1 }, { "contact", &p.contact, 1 },
        { "ph", p.ph, NMODE }, { "wander", &p.wander, 1 }, { "vary", &p.vary, 1 }, { "varyLoss", &p.varyLoss, 1 }, { "varyCents", &p.varyCents, 1 }, { "top", &p.top, 1 }, { "glideMs", &p.glideMs, 1 } };
    for (Field& d : D) if (!d.at) for (int i = 0; i < NSTROKE; ++i) d.rows[i] = !std::strcmp(d.name, "g") ? p.g[i] : p.band[i];
    char name[64]; int n;
    while (std::fscanf(f, "%63s %d", name, &n) == 2) {
        const Field* d = std::find_if(std::begin(D), std::end(D), [&](const Field& x) { return !std::strcmp(name, x.name); });
        if (d == std::end(D)) return no("no field ", name);
        if (n < 1 || n > d->n * (d->at ? 1 : NSTROKE)) return no("too many numbers, or none, for ", name);
        for (int i = 0; i < n; ++i) { double x; if (std::fscanf(f, "%lf", &x) != 1 || !std::isfinite(x)) return no("not a number in ", name); (d->at ? d->at[i] : d->rows[i / d->n][i % d->n]) = x; }
    }
    if (!(modes >= 0 && modes <= NMODE && strokes >= 1 && strokes <= NSTROKE)) return no("more modes or strokes than a skin has");
    p.nMode = int(modes); p.nStroke = int(strokes); kept[which] = p; have[which] = true;
    return true;
}
const Skin& skinOf(int which) { return which >= 0 && which < 128 && have[which] ? kept[which] : SKINS[std::clamp(which, 0, NSKINS - 1)]; }
#else
const Skin& skinOf(int which) { return SKINS[std::clamp(which, 0, NSKINS - 1)]; }
#endif
int skins() { return NSKINS; }
} // namespace s88::struck

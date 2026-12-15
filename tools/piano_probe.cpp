// The PIANO kind alone, natively: what the hammer did (contact time, contacts, peak force) and what a note costs, key
// by key, at any rate. Not a test: a measure for fitting Piano.cpp (docs/PIANO.md 8). Build and run, after the native
// build (cmake --build build):
//   c++ -std=c++17 -O2 -Isrc/stellate88 tools/piano_probe.cpp build/libs88_engine.a build/libs88_musl_math.a -o build/piano_probe
//   build/piano_probe [contact | cost | rates]
#include "Kinds.h"
#include "Model.h"
#include "Piano.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <cstdlib>
#include <vector>

using namespace s88;

#ifdef PIANO_FIT
namespace s88 { namespace piano { namespace fit { extern double feltP, feltF1; } } }
#endif
namespace {
struct Voice {
    alignas(16) float buf[kind::memLen];
    alignas(16) unsigned char st[kind::stateBytes];
};
Op grandOp() {
    Op o;
    o.type = OP_PIANO;
    o.wave = 0;
    o.detune = 12;
    o.damp = 50;
    o.snap = getenv("SNAP") ? float(atof(getenv("SNAP"))) : 50;
    o.sub = 0;
    o.dens = 50;
    return o;
}
kind::Ctl ctlFor(const Op& o, int key, int vel, double sr, bool held = true) {
    kind::Ctl c;
    c.op = &o;
    c.hz = 440 * std::pow(2.0, (key - 69) / 12.0);
    c.sr = sr;
    c.note = key;
    c.vel = float(vel) / 127;
    c.pos = c.posY = c.posZ = 64.f / 127;
    c.held = held;
    return c;
}
// renders `seconds` of a note into out (if given); returns the peak
double play(Voice& v, const kind::Ctl& c0, double seconds, std::vector<float>* out = nullptr, double releaseAt = -1) {
    std::memset(v.buf, 0, sizeof v.buf);
    std::memset(v.st, 0, sizeof v.st);
    kind::Mem m { v.buf, v.st };
    kind::GRAND.start(m, c0);
    kind::Ctl c = c0;
    const int n = int(seconds * c.sr);
    double peak = 0;
    for (int i = 0; i < n; ++i) {
        if (i % 128 == 0) { c.held = releaseAt < 0 || i < releaseAt * c.sr; kind::GRAND.block(m, c); }
        const float y = kind::GRAND.tick(m, 0);
        if (!std::isfinite(y)) { std::printf("NOT FINITE at %d\n", i); return -1; }
        peak = std::max(peak, double(std::fabs(y)));
        if (out) out->push_back(y);
    }
    return peak;
}
// partial n's level in y (dB), a Hann window from `from` s for `len` s, at the key's own partial frequency
double partialDb(const std::vector<float>& y, const kind::Ctl& c, int key, int k, double from, double len) {
    piano::Settings st;
    st.hammer = st.strike = st.stiff = 64.0 / 127;
    const piano::Key d = piano::design(key, st);
    const double f0 = c.hz * std::pow(2.0, d.cents / 1200) / std::sqrt(1 + d.B), f = k * f0 * std::sqrt(1 + d.B * k * k);
    const int i0 = int(from * c.sr), N = std::min(int(len * c.sr), int(y.size()) - i0);
    double re = 0, im = 0;
    for (int i = 0; i < N; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * M_PI * (i + 0.5) / N), a = 2 * M_PI * f * i / c.sr; re += y[i0 + i] * w * std::cos(a); im += y[i0 + i] * w * std::sin(a); }
    return 10 * std::log10(re * re + im * im + 1e-30);
}
} // namespace

int main(int argc, char** argv) {
    const char* what = argc > 1 ? argv[1] : "contact";
    static Voice v;
    const Op o = grandOp();
    if (!std::strcmp(what, "contact")) {
        std::printf("key  vel   contact ms  contacts  peak N   partials  modes\n");
        for (int key : { 21, 24, 36, 48, 60, 72, 84, 96, 105, 108 })
            for (int vel : { 16, 32, 64, 96, 127 }) {
                play(v, ctlFor(o, key, vel, 48000), 0.05);
                const piano::Probe p = piano::probe(v.buf);
                std::printf("%3d  %3d   %8.2f   %5d   %8.1f   %5d   %5d\n", key, vel, p.contactMs, p.contacts, p.peakForce, p.partials, p.modesStarted);
            }
    } else if (!std::strcmp(what, "rates")) { // every key at the extremes of velocity at 44.1, 48 and 96 kHz: finite, bounded, how loud
        for (double sr : { 22050.0, 44100.0, 48000.0, 96000.0, 192000.0 }) {
            double lo = 1e9, hi = 0;
            int bad = 0;
            for (int key = 21; key <= 108; ++key)
                for (int vel : { 1, 64, 127 }) {
                    const double pk = play(v, ctlFor(o, key, vel, sr), 0.3);
                    if (pk < 0 || pk > 4) ++bad;
                    lo = std::min(lo, pk); hi = std::max(hi, pk);
                }
            std::printf("%6.0f Hz: peaks %.2e to %.2f, %d bad\n", sr, lo, hi, bad);
        }
    } else if (!std::strcmp(what, "tone")) { // the partials' levels (dB re partial 1, the first 0.5 s, Hann) and the peak, soft and loud
        std::printf("key  vel   peak dB   contact   p2     p3     p4     p5   (dB re p1)\n");
        for (int key : { 24, 36, 48, 58, 70, 84, 93, 105 })
            for (int vel : { 32, 127 }) {
                std::vector<float> y; // (argv 2 and 3: the window's start and length in ms; else the whole 0.5 s)
                const kind::Ctl c = ctlFor(o, key, vel, 48000);
                const double pk = play(v, c, 0.5, &y);
                const piano::Probe pr = piano::probe(v.buf);
                piano::Settings st;
                st.hammer = st.strike = st.stiff = 64.0 / 127;
                const piano::Key d = piano::design(key, st);
                const double f1 = c.hz * std::pow(2.0, d.cents / 1200), f0 = f1 / std::sqrt(1 + d.B);
                double lv[6];
                for (int k = 1; k <= 5; ++k) {
                    const double f = k * f0 * std::sqrt(1 + d.B * k * k);
                    double re = 0, im = 0;
                    const int i0 = argc > 3 ? int(atof(argv[2]) * 48 ) : 0, N = argc > 3 ? int(atof(argv[3]) * 48) : int(y.size());
                    for (int i = 0; i < N; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * M_PI * (i + 0.5) / N), a = 2 * M_PI * f * i / 48000; re += y[i0 + i] * w * std::cos(a); im += y[i0 + i] * w * std::sin(a); }
                    lv[k] = f < 21000 ? 10 * std::log10(re * re + im * im + 1e-30) : NAN;
                }
                std::printf("%3d  %3d   %6.1f   %5.2f  %6.1f %6.1f %6.1f %6.1f\n", key, vel, 20 * std::log10(pk), pr.contactMs, lv[2] - lv[1], lv[3] - lv[1], lv[4] - lv[1], lv[5] - lv[1]);
            }
    } else if (!std::strcmp(what, "design")) { // every key's table values
        std::printf("key S  B         L     T      Mh_g  p     K          mu    x0     width  sigma  b3        eps   horiz detune damper knock cents\n");
        piano::Settings st;
        st.hammer = st.strike = st.stiff = 64.0 / 127;
        for (int key = 21; key <= 108; key += (argc > 2 ? 1 : 3)) {
            const piano::Key d = piano::design(key, st);
            std::printf("%3d %d  %.3e %.3f %5.0f  %5.2f %.2f  %.3e  %.2f  %.4f %.4f %.2f   %.2e  %.2f  %.2f  %.2f  %5.1f  %.2f  %+.1f\n", key, d.strings, d.B, d.L, d.T, d.Mh * 1e3, d.p, d.K, d.mu, d.x0, d.width, d.sigma, d.b3, d.eps, d.horiz, d.detune, d.damper, d.knock, d.cents);
        }
#ifdef PIANO_FIT
    } else if (!std::strcmp(what, "fit")) {
        // the felt (p, and log10 of its force at 1 mm) for each of WARM GRAND's keys, by a grid: partials 2 and 3 against
        // partial 1 as the recording has them at v2 and v4 (velocity 32 and 127 here; read 5 ms to 1 s, as
        // tools/piano_measure.mjs reads them; under -45 dB counts as -45), and the level from 32 to 127 within 16 to 25 dB
        struct Ref { int key; double r[2][2]; };
        const Ref refs[] = { { 48, { { -4.7, -8.6 }, { -2.9, -5.8 } } }, { 58, { { -13.4, -16.8 }, { -12.8, -17.3 } } }, { 70, { { -16.5, -23.0 }, { -11.4, -8.9 } } },
                             { 84, { { -38.7, -34.4 }, { -22.4, -25.9 } } }, { 93, { { -34.9, -45 }, { -25.2, -45 } } }, { 105, { { -38.9, -45 }, { -30.5, -45 } } } };
        for (const Ref& r : refs) {
            double best = 1e30, bp = 0, bf = 0, bspan = 0, bm[2][2] = {};
            for (double p = 1.5; p < 3.55; p += 0.1)
                for (double f1 = 0.5; f1 < 4.55; f1 += 0.1) {
                    piano::fit::feltP = p; piano::fit::feltF1 = f1;
                    double m[2][2], pk[2];
                    for (int vi = 0; vi < 2; ++vi) {
                        std::vector<float> y;
                        const kind::Ctl c = ctlFor(o, r.key, vi ? 127 : 32, 48000);
                        pk[vi] = 20 * std::log10(play(v, c, 1.01, &y));
                        const double l1 = partialDb(y, c, r.key, 1, 0.005, 1.0);
                        for (int k = 0; k < 2; ++k) m[vi][k] = std::max(-45.0, partialDb(y, c, r.key, k + 2, 0.005, 1.0) - l1);
                    }
                    const double span = pk[1] - pk[0], out = span < 16 ? 16 - span : span > 25 ? span - 25 : 0;
                    double e = 4 * out * out;
                    for (int vi = 0; vi < 2; ++vi) for (int k = 0; k < 2; ++k) e += (m[vi][k] - r.r[vi][k]) * (m[vi][k] - r.r[vi][k]);
                    if (e < best) { best = e; bp = p; bf = f1; bspan = span; std::memcpy(bm, m, sizeof m); }
                }
            std::printf("key %3d: p %.1f, F1 %.1f (rms %.1f dB); span %.1f dB; p2, p3 soft %.1f %.1f (rec %.1f %.1f), loud %.1f %.1f (rec %.1f %.1f)\n",
                        r.key, bp, bf, std::sqrt(best / 4), bspan, bm[0][0], bm[0][1], r.r[0][0], r.r[0][1], bm[1][0], bm[1][1], r.r[1][0], r.r[1][1]);
        }
        piano::fit::feltP = 0; piano::fit::feltF1 = -10;
    } else if (!std::strcmp(what, "felt")) { // one key, a table of p against F1: the span (32 to 127), contact and partial 2 re 1, soft and loud
        const int key = argc > 2 ? atoi(argv[2]) : 84;
        std::printf("key %d: p  F1   span  contact32 contact127  p2 soft  p2 loud\n", key);
        for (double p : { 1.5, 2.0, 2.5, 3.0 })
            for (double f1 : { 1.5, 2.0, 2.5, 3.0, 3.5, 4.0 }) {
                piano::fit::feltP = p; piano::fit::feltF1 = f1;
                double pk[2], p2[2], ct[2];
                for (int vi = 0; vi < 2; ++vi) {
                    std::vector<float> y;
                    const kind::Ctl c = ctlFor(o, key, vi ? 127 : 32, 48000);
                    pk[vi] = 20 * std::log10(play(v, c, 1.01, &y));
                    ct[vi] = piano::probe(v.buf).contactMs;
                    p2[vi] = partialDb(y, c, key, 2, 0.005, 1.0) - partialDb(y, c, key, 1, 0.005, 1.0);
                }
                std::printf("       %.1f %.1f  %5.1f  %6.2f  %6.2f    %6.1f  %6.1f\n", p, f1, pk[1] - pk[0], ct[0], ct[1], p2[0], p2[1]);
            }
        piano::fit::feltP = 0; piano::fit::feltF1 = -10;
#endif
    } else if (!std::strcmp(what, "decay")) { // partial 1 and 2, 50 ms windows: the double decay, by key
        for (int key : { 58, 70, 84, 93, 105 }) {
            std::vector<float> y;
            const kind::Ctl c = ctlFor(o, key, 127, 48000);
            play(v, c, 1.2, &y);
            for (int k = 1; k <= 2; ++k) {
                std::printf("key %3d p%d:", key, k);
                for (double t : { 0.01, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5, 0.7, 1.0 }) std::printf(" %6.1f", partialDb(y, c, key, k, t, 0.05));
                std::printf("\n");
            }
        }
    } else if (!std::strcmp(what, "wav")) { // one note as a raw float file: key vel seconds path
        std::vector<float> y;
        play(v, ctlFor(o, atoi(argv[2]), atoi(argv[3]), 48000), atof(argv[4]), &y);
        FILE* f = std::fopen(argv[5], "wb");
        std::fwrite(y.data(), sizeof(float), y.size(), f);
        std::fclose(f);
    } else if (!std::strcmp(what, "cost")) { // ns a sample for one voice: the blow and the first 2 s, by key
        std::printf("key  vel   ns/sample (2 s)   modes at start\n");
        for (int key : { 21, 28, 36, 48, 60, 72, 84, 96, 108 }) {
            const auto t0 = std::chrono::steady_clock::now();
            const int reps = 5;
            for (int r = 0; r < reps; ++r) play(v, ctlFor(o, key, 127, 48000), 2.0);
            const double ns = std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / (reps * 2.0 * 48000);
            std::printf("%3d  127   %8.1f          %d\n", key, ns, piano::probe(v.buf).modesStarted);
        }
    }
    return 0;
}

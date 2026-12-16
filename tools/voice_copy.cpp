// Copy synthesis of the sung voice (docs/VOICE.md "Copy synthesis"): can the synthesiser reproduce a real singer at
// all, handed the controls measured from the recording? build/s88voicecopy ...
//   segments <wav>                  the voiced runs of a recording (start, length, median f0), to choose excerpts
//   run <refdir> <outdir> [ui]      the excerpts below: analysed (tools/voice_an.h), resynthesised as `hn` (harmonics
//                                   plus pulsed band noise, the method's ceiling) and through each engine driven by the
//                                   same f0, formants and level (RESON/KLATT and FOF with the formants peak-picked from
//                                   the measured envelope, CUBE with the vowel and the f0, VOX-ML's DDSP voice with its
//                                   three formants, tilt and noise fitted), each scored against the recording
// The excerpts' audio goes to <outdir> only (a scratch folder): never into the repo.
#include "../src/stellate88/Speech.h"
#include "../src/stellate88/Tables.h"
#include "voice_an.h"
#include <map>
#include <sstream>

using namespace s88;
using van::Analysis;
using van::Frame;

namespace {
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

struct Excerpt { const char* id; const char* tag; const char* file; double t0, dur; int type; char vowel; const char* what; };
// (singers by the dataset's anonymous ids; files under the reference folder's vocalset/FULL)
const Excerpt EXCERPTS[] = {
    { "1", "lowman", "male8/long_tones/straight/m8_long_straight_a.wav", 0.25, 3.1, VT_BASS, 'a', "low man (bass m8), straight AH" },
    { "2", "highwoman", "female2/long_tones/straight/f2_long_straight_a.wav", 7.0, 4.0, VT_SOPRANO, 'a', "high woman (soprano f2), straight AH, top note" },
    { "3", "straight", "male3/long_tones/straight/m3_long_straight_o.wav", 4.5, 3.25, VT_TENOR, 'o', "straight tone (tenor m3), OH" },
    { "4", "vibrato", "female5/long_tones/forte/f5_long_forte_e.wav", 4.6, 4.0, VT_ALTO, 'e', "vibrato (mezzo f5), forte EH" },
    { "5", "breathy", "male2/scales/breathy/m2_scales_breathy_a.wav", 0.2, 6.0, VT_TENOR, 'a', "breathy (tenor m2), scale on AH" },
    { "6", "belt", "female8/scales/belt/f8_scales_belt_a.wav", 0.2, 6.0, VT_ALTO, 'a', "belt (mezzo f8), scale on AH" },
    { "7", "scale", "male5/scales/slow_piano/m5_scales_c_slow_piano_u.wav", 0.25, 9.2, VT_BASS, 'u', "scale (baritone m5), slow piano OO" },
    { "8", "messa", "female1/long_tones/messa/f1_long_messa_a.wav", 4.85, 3.2, VT_SOPRANO, 'a', "messa di voce (soprano f1), AH" },
};

const char* phonemeOf(char v) { return v == 'a' ? "AA" : v == 'e' ? "EH" : v == 'i' ? "IY" : v == 'o' ? "AO" : "UW"; }

// formants from a frame's harmonics: the envelope (dB, linear between harmonics, smoothed over 150 Hz) peak-picked
struct Fm { double f[5], bw[5], tilt, hnr, fg[3]; bool ok; };
Fm formantsOf(const Frame& F, double sr) {
    Fm o {};
    const double def[5] = { 600, 1200, 2600, 3300, 3900 };
    for (int i = 0; i < 5; ++i) { o.f[i] = def[i]; o.bw[i] = 120; }
    o.tilt = -12; o.hnr = F.hnr(); o.fg[0] = 1; o.fg[1] = 0.7; o.fg[2] = 0.45;
    if (!F.voiced || F.h.size() < 2) return o;
    const double df = 10;
    const int M = int(std::min(5500.0, 0.47 * sr) / df);
    std::vector<double> env(size_t(M), -200), sm(static_cast<size_t>(M));
    std::vector<double> hf, hl;
    for (size_t k = 0; k < F.h.size(); ++k) { hf.push_back(double(k + 1) * F.f0); hl.push_back(20 * std::log10(std::max(1e-9, std::abs(F.h[k])))); }
    for (int i = 0; i < M; ++i) {
        const double f = i * df;
        if (f <= hf[0]) env[size_t(i)] = hl[0];
        else {
            size_t k = 0;
            while (k + 1 < hf.size() && hf[k + 1] < f) ++k;
            env[size_t(i)] = k + 1 < hf.size() ? hl[k] + (hl[k + 1] - hl[k]) * (f - hf[k]) / (hf[k + 1] - hf[k]) : hl.back();
        }
    }
    const int R = 7;
    for (int i = 0; i < M; ++i) { double s = 0; int n = 0; for (int q = i - R; q <= i + R; ++q) if (q >= 0 && q < M) { s += env[size_t(q)]; ++n; } sm[size_t(i)] = s / n; }
    std::vector<int> pk;
    for (int i = int(150 / df); i < M - 1; ++i) if (sm[size_t(i)] > sm[size_t(i - 1)] && sm[size_t(i)] >= sm[size_t(i + 1)]) pk.push_back(i);
    int n = 0;
    double last = 0;
    for (int i : pk) {
        if (n >= 5) break;
        const double f = i * df;
        if (f - last < 250 && n > 0) continue;
        // bandwidth: the width 3 dB down
        int a = i, b = i;
        while (a > 0 && sm[size_t(a)] > sm[size_t(i)] - 3) --a;
        while (b < M - 1 && sm[size_t(b)] > sm[size_t(i)] - 3) ++b;
        o.f[n] = f;
        o.bw[n] = std::clamp((b - a) * df, 50.0, 400.0);
        last = f;
        ++n;
    }
    for (int i = n; i < 5; ++i) o.f[i] = std::max(def[i], (i ? o.f[i - 1] : 0) + 400);
    for (int i = 0; i < 3; ++i) { const int q = std::clamp(int(o.f[i] / df), 0, M - 1), q0 = std::clamp(int(o.f[0] / df), 0, M - 1); o.fg[i] = std::clamp(std::pow(10.0, (sm[size_t(q)] - sm[size_t(q0)]) / 20), 0.05, 2.0); }
    // tilt: the harmonics' slope against log2 k (dB an octave) over 0..5 kHz
    double sx = 0, sy = 0, sxx = 0, sxy = 0; int m = 0;
    for (size_t k = 0; k < hf.size() && hf[k] < 5000; ++k) { const double x = std::log2(double(k + 1)), y = hl[k]; sx += x; sy += y; sxx += x * x; sxy += x * y; ++m; }
    if (m > 2) { const double sl = (m * sxy - sx * sy) / std::max(1e-9, m * sxx - sx * sx); o.tilt = std::clamp(sl, -30.0, 6.0); }
    o.ok = true;
    return o;
}

// the formants fitted by synthesis: the five Klatt resonators (unity at DC, as Choir::coeffs has them) over a source of
// a free slope, sampled at the harmonics, against the harmonics' levels (dB, 50 ms around the frame) under 5.5 kHz.
// Seeded from the peak picking and from the frame before; a coordinate search
struct FitState { double f[5], bw[5], tilt; };
bool gTiltFree = false, gRule = false; // (the drive: the source's slope fitted too; the engine's own formants)
double klattDb(double f, double F, double B) { const double r = f / F, x = 1 - r * r, y = f * B / (F * F); return -10 * std::log10(x * x + y * y); }
void fitFormants(std::vector<Fm>& fm, const Analysis& A) {
    const size_t NF = A.fr.size();
    FitState prev {};
    bool havePrev = false;
    for (size_t j = 0; j < NF; ++j) {
        const Frame& F = A.fr[j];
        if (!F.voiced || F.h.size() < 2) { havePrev = false; continue; }
        // the levels: each harmonic's dB averaged over the voiced frames 25 ms around
        std::vector<double> hf, hl;
        for (size_t k = 0; k < F.h.size() && double(k + 1) * F.f0 < 5500; ++k) {
            double s = 0; int n = 0;
            for (long q = long(j) - 5; q <= long(j) + 5; ++q)
                if (q >= 0 && q < long(NF) && A.fr[size_t(q)].voiced && k < A.fr[size_t(q)].h.size()) { s += 20 * std::log10(std::max(1e-9, std::abs(A.fr[size_t(q)].h[k]))); ++n; }
            hf.push_back(double(k + 1) * F.f0); hl.push_back(s / n);
        }
        if (hf.size() < 2) continue;
        FitState st {};
        if (havePrev) st = prev;
        else { for (int i = 0; i < 5; ++i) { st.f[i] = fm[j].f[i]; st.bw[i] = std::max(80.0, fm[j].bw[i]); } st.tilt = -12; }
        auto err = [&](const FitState& s) {
            std::vector<double> r(hf.size());
            double mean = 0;
            for (size_t k = 0; k < hf.size(); ++k) {
                double m = s.tilt * std::log2(hf[k] / 100);
                for (int i = 0; i < 5; ++i) m += klattDb(hf[k], s.f[i], s.bw[i]);
                r[k] = hl[k] - m; mean += r[k];
            }
            mean /= double(hf.size());
            double e = 0;
            for (double v : r) e += (v - mean) * (v - mean);
            // (a weak pull to the seed's order and to sensible bandwidths: the fit is underdetermined at high pitch)
            for (int i = 0; i < 5; ++i) e += 0.02 * std::pow(std::log2(s.bw[i] / 120), 2) * double(hf.size());
            return e;
        };
        auto ok = [](const FitState& s) {
            const double lo[5] = { 150, 500, 1500, 2500, 3300 }, hi[5] = { 1300, 3000, 3800, 4800, 5500 };
            for (int i = 0; i < 5; ++i) { if (s.f[i] < lo[i] || s.f[i] > hi[i] || s.bw[i] < 40 || s.bw[i] > 700) return false; if (i && s.f[i] < s.f[i - 1] + 150) return false; }
            return s.tilt > -30 && s.tilt < 6;
        };
        if (!ok(st)) { const double d[5] = { 600, 1200, 2600, 3300, 3900 }; for (int i = 0; i < 5; ++i) { st.f[i] = d[i]; st.bw[i] = 120; } st.tilt = -12; }
        double e = err(st);
        for (double step : { 0.08, 0.04, 0.02, 0.01 })
            for (int it = 0; it < 6; ++it) {
                bool moved = false;
                for (int p = 0; p < (gTiltFree ? 11 : 10); ++p)
                    for (int sgn : { -1, 1 }) {
                        FitState t = st;
                        if (p < 5) t.f[p] *= std::exp(sgn * step);
                        else if (p < 10) t.bw[p - 5] *= std::exp(sgn * step * 4);
                        else t.tilt += sgn * step * 20;
                        if (!ok(t)) continue;
                        const double et = err(t);
                        if (et < e) { e = et; st = t; moved = true; }
                    }
                if (!moved) break;
            }
        prev = st; havePrev = true;
        for (int i = 0; i < 5; ++i) { fm[j].f[i] = st.f[i]; fm[j].bw[i] = st.bw[i]; }
        fm[j].tilt = st.tilt; // (dB an octave, the source's)
    }
}

// the copy's level evened to the reference's, frame by frame (the measured level, kept)
void matchLevel(std::vector<float>& y, const Analysis& R) {
    const double sr = R.sr;
    const int L = int(0.02 * sr);
    const size_t F = R.fr.size();
    std::vector<double> g(F, 0);
    for (size_t j = 0; j < F; ++j) {
        const long c = long(R.fr[j].t * sr);
        double e = 0, ws = 0;
        for (int i = 0; i < L; ++i) { const long p = c - L / 2 + i; if (p < 0 || p >= long(y.size())) continue; const double w = 0.5 - 0.5 * std::cos(2 * van::PI * (i + 0.5) / L); e += w * y[size_t(p)] * y[size_t(p)]; ws += w; }
        const double r = ws > 0 ? std::sqrt(e / ws) : 0;
        g[j] = r > 1e-7 ? std::min(R.fr[j].rms / r, 1000.0) : 0;
    }
    std::vector<double> gs(F);
    for (size_t j = 0; j < F; ++j) { double s = 0; int n = 0; for (long q = long(j) - 2; q <= long(j) + 2; ++q) if (q >= 0 && q < long(F)) { s += g[size_t(q)]; ++n; } gs[j] = s / n; }
    for (size_t i = 0; i < y.size(); ++i) {
        const double u = double(i) / sr / van::HOP_S;
        const size_t j = std::min(F - 1, size_t(u));
        const double w = std::min(1.0, u - double(j));
        y[i] = float(y[i] * (gs[j] + (gs[std::min(F - 1, j + 1)] - gs[j]) * w));
    }
}

struct Drive {
    const Analysis* A;
    std::vector<Fm> fm;
    double f0At(double ms) const {
        const double u = ms / 1000 / van::HOP_S;
        const size_t j = std::min(A->fr.size() - 1, size_t(std::max(0.0, u)));
        // (the nearest voiced frame's)
        for (size_t d = 0; d < A->fr.size(); ++d) {
            if (j >= d && A->fr[j - d].voiced) return A->fr[j - d].f0;
            if (j + d < A->fr.size() && A->fr[j + d].voiced) return A->fr[j + d].f0;
        }
        return 150;
    }
    const Fm& fmAt(double ms) const { return fm[std::min(fm.size() - 1, size_t(std::max(0.0, ms / 1000 / van::HOP_S)))]; }
};
double driveHz(void* c, double ms) { return static_cast<Drive*>(c)->f0At(ms); }
void driveFrame(void* c, double ms, ChoirFrame& F) {
    const Fm& m = static_cast<Drive*>(c)->fmAt(ms);
    if (gRule) return;
    for (int i = 0; i < 5; ++i) { F.f[i] = float(m.f[i]); F.bw[i] = float(m.bw[i]); }
}

std::vector<float> choirCopy(const Analysis& A, int engine, int type, char vowel, Drive& D, const WaveSet* cube) {
    const double sr = A.sr;
    Seg seg[1];
    phoneme(phonemeOf(vowel), seg[0]);
    seg[0].dur = float(A.x.size() / sr * 1000 + 1000);
    double med = 0; int nv = 0;
    for (const Frame& F : A.fr) if (F.voiced) { med += std::log2(F.f0); ++nv; }
    med = nv ? std::exp2(med / nv) : 200;
    ChoirSetup su;
    su.singers = 1; su.voiceType = type; su.note = int(std::lround(69 + 12 * std::log2(med / 440)));
    for (int& e : su.engines) e = engine;
    su.seed = 3;
    su.inhale = 0; su.scoop = 0; su.spread = 0; su.scatter = 0;
    static Choir ch; // (large)
    ch = Choir();
    CopyDrive cdv { &D, driveHz, driveFrame };
    copyDrive = engine == SE_CUBE ? nullptr : &cdv;
    // (CUBE takes no formants: its vowel is the word's, its pitch the measured one)
    static const CopyDrive pitchOnly { &D, driveHz, [](void*, double, ChoirFrame&) {} };
    if (engine == SE_CUBE) copyDrive = &pitchOnly;
    ch.start(seg, 1, 0, false, su, sr);
    std::vector<float> y(A.x.size(), 0);
    const int B = 32;
    for (size_t i = 0; i < y.size(); i += B) {
        ChoirCtl c;
        const double ms = double(i) / sr * 1000;
        c.hz = D.f0At(ms);
        c.len = Choir::lenOfType(type);
        c.vibDepth = 0; c.overshoot = 0; c.legato = 0; c.vibReg = 100;
        const double hnr = D.fmAt(ms).hnr;
        c.breath = float(std::clamp((20 - hnr) / 25, 0.0, 1.0));
        c.effort = 50;
        c.vel = 100.f / 127;
        for (int& e : c.engines) e = engine;
        c.cube = cube;
        ch.control(B, c);
        for (size_t q = i; q < std::min(y.size(), i + B); ++q) { float L, R; ch.run(0, L, R); y[q] = 0.5f * (L + R); }
    }
    copyDrive = nullptr;
    return y;
}

std::vector<float> ddspCopy(const Analysis& A, const Drive& D) {
    const double sr = A.sr;
    pnet::DdspVoice v;
    v.prepare(sr);
    std::vector<float> y(A.x.size(), 0);
    const int B = int(sr / 200);
    for (size_t i = 0; i < y.size(); ++i) {
        if (i % size_t(B) == 0) {
            const double ms = double(i) / sr * 1000;
            const Fm& m = D.fmAt(ms);
            pnet::DdspParams p;
            p.f0 = float(D.f0At(ms));
            p.amp = 0.5f;
            p.tilt = float(std::clamp(-m.tilt / 6.02, 0.4, 4.0));
            p.oddEven = 0.5f;
            for (int k = 0; k < 3; ++k) { p.f[k] = float(m.f[k]); p.bw[k] = float(m.bw[k]); p.fg[k] = float(m.fg[k]); }
            p.formantMix = 0.85f;
            p.noiseAmp = float(std::clamp(0.5 * std::pow(10.0, -m.hnr / 20), 0.0, 1.0));
            p.noiseHz = 2800; p.noiseQ = 1.2f;
            v.setFrame(p, i == 0);
        }
        y[i] = v.tick();
    }
    return y;
}

int segments(const std::string& path) {
    std::vector<float> x; double sr;
    if (!van::readWav(path, x, sr)) { std::fprintf(stderr, "cannot read %s\n", path.c_str()); return 1; }
    Analysis A; A.x = x; A.sr = sr;
    van::trackF0(A);
    for (size_t j = 0; j < A.fr.size();) {
        if (!A.fr[j].voiced) { ++j; continue; }
        size_t k = j; std::vector<double> f;
        while (k < A.fr.size() && A.fr[k].voiced) f.push_back(A.fr[k++].f0);
        std::sort(f.begin(), f.end());
        std::printf("%7.3f s  %6.3f s  median %6.1f Hz (MIDI %.1f)\n", A.fr[j].t, (k - j) * van::HOP_S, f[f.size() / 2], 69 + 12 * std::log2(f[f.size() / 2] / 440));
        j = k;
    }
    return 0;
}
} // namespace

// the estimator against signals whose truth is known: harmonics on a sloped, formanted envelope plus Gaussian noise
// at a set HNR (within the analysis's bands), held or with a vibrato, f0 from 110 to 880 Hz; the HNR and each band's
// noise read back, with the leak taken out and without
int check() {
    const double sr = 44100;
    std::printf("| f0 Hz | vibrato | pulsed | HNR true dB | read, pass one | read, unleaked | band noise err dB (unleaked, mean abs) |\n|---|---|---|---|---|---|---|\n");
    double worst = 0;
    for (double f0 : { 110.0, 220.0, 440.0, 880.0 })
        for (int vib : { 0, 1 })
            for (int pulsed : { 0, 1 })
            for (double hnrT : { 10.0, 20.0, 30.0 }) {
                const size_t n = size_t(2.0 * sr);
                std::vector<double> h(n, 0), z(n, 0);
                double ph = 0;
                const double top = 10000;
                auto env = [](double f) { // (a slope and three formants)
                    const double fm[3] = { 650, 1100, 2800 }, bw[3] = { 90, 120, 200 };
                    double g = 1 / (1 + f / 300);
                    for (int i = 0; i < 3; ++i) g *= 1 + 3 / (1 + std::pow((f - fm[i]) / bw[i], 2));
                    return g;
                };
                for (size_t i = 0; i < n; ++i) {
                    const double t = double(i) / sr, f = f0 * std::exp2(vib ? 0.6 / 12 * std::sin(2 * van::PI * 5.5 * t) : 0);
                    double y = 0;
                    for (int k = 1; k * f < top; ++k) y += env(k * f) * std::cos(k * ph);
                    h[i] = y;
                    ph += 2 * van::PI * f / sr;
                }
                // noise: Gaussian, white, then held to the bands' span by the bands themselves (summed); optionally
                // pulsed once a period
                van::Bands B(sr);
                uint32_t sd = 77;
                double ph2 = 0;
                for (size_t i = 0; i < n; ++i) {
                    double g = 0;
                    for (int q = 0; q < 4; ++q) { sd = sd * 1664525u + 1013904223u; g += double(int32_t(sd)) / 2147483648.0; }
                    g *= std::sqrt(3.0) / 2;
                    const double t = double(i) / sr, f = f0 * std::exp2(vib ? 0.6 / 12 * std::sin(2 * van::PI * 5.5 * t) : 0);
                    ph2 += 2 * van::PI * f / sr;
                    z[i] = g * (pulsed ? (1 + 0.8 * std::cos(ph2)) / std::sqrt(1 + 0.32) : 1);
                }
                // the truth: the harmonic power, and the noise's power within the bands (by FFT of each over the middle)
                auto inBand = [&](const std::vector<double>& v) {
                    const size_t N = 65536, a = n / 2 - N / 2;
                    std::vector<van::cd> X(N);
                    for (size_t i = 0; i < N; ++i) X[i] = v[a + i] * (0.5 - 0.5 * std::cos(2 * van::PI * (i + 0.5) / N));
                    van::fft(X);
                    double p = 0;
                    for (size_t k = 1; k < N / 2; ++k) { const double f = double(k) * sr / N; if (f >= B.lo[0] && f < B.hi[van::NB - 1]) p += std::norm(X[k]); }
                    return p * 2 / (N * N * 0.375);
                };
                const double Ph = inBand(h), Pz = inBand(z);
                const double gz = std::sqrt(Ph / Pz * std::pow(10.0, -hnrT / 10));
                std::vector<float> x(n);
                double pk = 0;
                for (size_t i = 0; i < n; ++i) pk = std::max(pk, std::fabs(h[i] + gz * z[i]));
                for (size_t i = 0; i < n; ++i) x[i] = float(0.5 * (h[i] + gz * z[i]) / pk);
                double rd[2] = {};
                double bandErr = 0; int nbe = 0;
                for (int u = 0; u < 2; ++u) {
                    van::doUnleak = u == 1;
                    const van::Analysis A = van::analyse(x, sr);
                    double s = 0; int c = 0;
                    std::vector<double> nb(van::NB, 0);
                    for (const van::Frame& F : A.fr) if (F.voiced && F.t > 0.3 && F.t < 1.7) { s += F.hnr(); ++c; for (int b = 0; b < van::NB; ++b) nb[size_t(b)] += F.np[b]; }
                    rd[u] = c ? s / c : NAN;
                    if (u == 1 && getenv("CHECKCOPY")) { // (the hn copy of it, read back)
                        const auto hh = van::harmonicPart(A, A.phi, A.f0s, sr);
                        const auto zz = van::noisePart(A, A.phi, sr);
                        std::vector<float> y(n); for (size_t i = 0; i < n; ++i) y[i] = hh[i] + zz[i];
                        const van::Analysis C = van::analyse(y, sr);
                        double s2 = 0, nh = 0, nn = 0; int c2 = 0;
                        for (const van::Frame& F : C.fr) if (F.voiced && F.t > 0.3 && F.t < 1.7) { s2 += F.hnr(); nh += F.hp; nn += F.npow; ++c2; }
                        double nh0 = 0, nn0 = 0; for (const van::Frame& F : A.fr) if (F.voiced && F.t > 0.3 && F.t < 1.7) { nh0 += F.hp; nn0 += F.npow; }
                        std::printf("   copy reads HNR %.1f (harm %.2f dB, noise %.2f dB against the original's analysis)\n", c2 ? s2 / c2 : NAN, van::db(nh / nh0), van::db(nn / nn0));
                    }
                    if (u == 1 && getenv("CHECKDBG")) { std::vector<double> ff; int nv = 0; for (const van::Frame& F : A.fr) if (F.t > 0.3 && F.t < 1.7) { if (F.voiced) { ff.push_back(F.f0); ++nv; } } std::sort(ff.begin(), ff.end()); std::printf("   (f0 median %.1f, p10 %.1f, p90 %.1f, voiced %d)\n", ff.empty() ? 0 : ff[ff.size() / 2], ff.empty() ? 0 : ff[ff.size() / 10], ff.empty() ? 0 : ff[ff.size() * 9 / 10], nv); }
                    if (u == 1 && c) {
                        // each band's truth: the scaled noise's power within the band's edges
                        const double sc = 0.25 / (pk * pk) * gz * gz;
                        const size_t N = 65536, a = n / 2 - N / 2;
                        std::vector<van::cd> X(N);
                        for (size_t i = 0; i < N; ++i) X[i] = z[a + i] * (0.5 - 0.5 * std::cos(2 * van::PI * (i + 0.5) / N));
                        van::fft(X);
                        for (int b = 0; b < van::NB; ++b) {
                            double p = 0;
                            for (size_t k = 1; k < N / 2; ++k) { const double f = double(k) * sr / N; if (f >= B.lo[b] && f < B.hi[b]) p += std::norm(X[k]); }
                            p *= 2 / (double(N) * N * 0.375) * sc;
                            bandErr += std::fabs(van::db(nb[size_t(b)] / c) - van::db(p)); ++nbe;
                        }
                    }
                }
                van::doUnleak = true;
                worst = std::max(worst, std::fabs(rd[1] - hnrT));
                std::printf("| %.0f | %s | %s | %.0f | %.1f | %.1f | %.1f |\n", f0, vib ? "+-60 c" : "none", pulsed ? "yes" : "no", hnrT, rd[0], rd[1], nbe ? bandErr / nbe : NAN);
            }
    std::printf("\nworst HNR error, unleaked: %.2f dB\n", worst);
    return 0;
}

int main(int argc, char** argv) {
    if (argc >= 2 && std::string(argv[1]) == "check") return check();
    if (argc >= 3 && std::string(argv[1]) == "segments") return segments(argv[2]);
    if (argc < 4 || std::string(argv[1]) != "run") { std::fprintf(stderr, "s88voicecopy segments <wav> | run <refdir> <outdir> [ui] [only-id]\n"); return 2; }
    const std::string ref = argv[2], out = argv[3], ui = argc > 4 ? argv[4] : "ui";
    const std::string only = argc > 5 ? argv[5] : "";
    std::shared_ptr<const TableRom> rom;
    {
        const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
        if (!tj.empty()) rom = loadTableRom(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    }
    const WaveSet* cube = rom ? rom->find("SUNG VOWEL CUBE") : nullptr;
    if (cube != nullptr) cube->ensure();
    std::printf("cube: %s\n", cube ? "loaded" : "MISSING (CUBE sings as KLATT)");
    static const char* const KIND[] = { "orig", "hn", "reson", "fof", "cube", "voxml" };
    std::vector<std::string> order;
    std::vector<float> all;
    double allSr = 44100;
    std::printf("\n| # | excerpt | copy | LSD dB | HNR err dB (bias; ref HNR) | f0 err cents | harm AM corr | AM size ratio |\n|---|---|---|---|---|---|---|---|\n");
    for (const Excerpt& E : EXCERPTS) {
        if (!only.empty() && only != E.id) continue;
        std::vector<float> x; double sr;
        if (!van::readWav(ref + "/" + E.file, x, sr)) { std::fprintf(stderr, "cannot read %s\n", E.file); continue; }
        // the excerpt: given, or the longest voiced run (plus 150 ms each side)
        double t0 = E.t0, dur = E.dur;
        if (dur <= 0) {
            Analysis S; S.x = x; S.sr = sr;
            van::trackF0(S);
            size_t bj = 0, bl = 0;
            for (size_t j = 0; j < S.fr.size();) { if (!S.fr[j].voiced) { ++j; continue; } size_t k = j; while (k < S.fr.size() && S.fr[k].voiced) ++k; if (k - j > bl) { bl = k - j; bj = j; } j = k; }
            // (a long tone's file holds three notes; the scale's whole run is the excerpt; at most 6 s)
            t0 = std::max(0.0, S.fr[bj].t - 0.15);
            dur = std::min(6.0, bl * van::HOP_S + 0.3);
            if (E.id[0] == '2') { // (the high woman: the last voiced run, the top note)
                size_t lj = 0, ll = 0;
                for (size_t j = 0; j < S.fr.size();) { if (!S.fr[j].voiced) { ++j; continue; } size_t k = j; while (k < S.fr.size() && S.fr[k].voiced) ++k; if (k - j > 100) { lj = j; ll = k - j; } j = k; }
                t0 = std::max(0.0, S.fr[lj].t - 0.15); dur = std::min(6.0, ll * van::HOP_S + 0.3);
            }
        }
        const size_t a = size_t(t0 * sr), n = std::min(x.size() - a, size_t(dur * sr));
        std::vector<float> ex(x.begin() + long(a), x.begin() + long(a + n));
        for (size_t i = 0; i < std::min<size_t>(ex.size(), size_t(0.01 * sr)); ++i) { const float w = float(i) / float(0.01 * sr); ex[i] *= w; ex[ex.size() - 1 - i] *= w; }
        const Analysis A = van::analyse(ex, sr);
        // two drives: the formants fitted over the engine's source slope (-12 dB an octave) or over a fitted one
        Drive Dv[2] = { { &A, {} }, { &A, {} } };
        for (int m = 0; m < 2; ++m) {
            Drive& D = Dv[m];
            for (const Frame& F : A.fr) D.fm.push_back(formantsOf(F, sr));
            gTiltFree = m == 1;
            fitFormants(D.fm, A);
            // (the formant tracks smoothed: a 5-frame median)
            for (int q = 0; q < 5; ++q) {
                std::vector<double> v(D.fm.size());
                for (size_t j = 0; j < v.size(); ++j) v[j] = D.fm[j].f[q];
                for (size_t j = 0; j < v.size(); ++j) { double w[5]; int mm = 0; for (long k = long(j) - 2; k <= long(j) + 2; ++k) if (k >= 0 && k < long(v.size())) w[mm++] = v[size_t(k)]; std::sort(w, w + mm); D.fm[j].f[q] = w[mm / 2]; }
            }
        }
        std::vector<std::vector<float>> ys(6);
        std::vector<van::Score> sc(6);
        std::vector<std::string> how(6);
        ys[0] = ex;
        {
            auto h = van::harmonicPart(A, A.phi, A.f0s, sr);
            const auto z = van::noisePart(A, A.phi, sr);
            for (size_t i = 0; i < h.size(); ++i) h[i] += z[i];
            ys[1] = h;
            sc[1] = van::compare(A, van::analyse(h, sr));
        }
        // each engine driven every way it can be, the closest kept: the fitted formants (two ways), its own vowel's
        static const char* const DRIVE[3] = { "formants fitted", "formants + slope fitted", "own formants" };
        for (int k = 2; k < 6; ++k) {
            sc[size_t(k)].lsd = 1e9;
            for (int m = 0; m < 3; ++m) {
                if (k == 4 && m > 0) break;      // (CUBE takes no formants: the vowel and the f0)
                if (k == 5 && m == 2) break;     // (VOX-ML's DDSP voice is driven by its formants only)
                gRule = m == 2;
                std::vector<float> y = k == 5 ? ddspCopy(A, Dv[m]) : choirCopy(A, k == 2 ? SE_KLATT : k == 3 ? SE_FOF : SE_CUBE, E.type, E.vowel, Dv[std::min(m, 1)], k == 4 ? cube : nullptr);
                gRule = false;
                matchLevel(y, A);
                const van::Score s = van::compare(A, van::analyse(y, sr));
                if (s.lsd < sc[size_t(k)].lsd) { sc[size_t(k)] = s; ys[size_t(k)] = y; how[size_t(k)] = k == 4 ? "vowel and f0" : DRIVE[m]; }
            }
        }
        // scores; the best engine by LSD
        double bestL = 1e9; int best = 2;
        for (int k = 1; k < 6; ++k) {
            const van::Score& s = sc[size_t(k)];
            std::printf("| %s | %s | %s%s%s | %.2f | %.1f (%+.1f; %.1f) | %.1f | %.2f | %.2f |\n", E.id, E.what, KIND[k], k > 1 ? ", " : "", how[size_t(k)].c_str(), s.lsd, s.hnrErr, s.hnrBias, s.hnrRef, s.f0Cents, s.amCorr, s.amRatio);
            if (k >= 2 && s.lsd < bestL) { bestL = s.lsd; best = k; }
        }
        double pk = 0;
        for (const auto& y : ys) for (float v : y) pk = std::max(pk, double(std::fabs(v)));
        const float norm = float(0.89 / std::max(1e-6, pk)); // (the loudest of the six peaks at -1 dBFS; all by the same gain)
        for (int k = 0; k < 6; ++k) {
            std::vector<float> w = ys[size_t(k)];
            for (float& v : w) v *= norm;
            van::writeWav(out + "/" + E.id + "-" + E.tag + "-" + KIND[k] + ".wav", w, sr);
        }
        for (int k : { 0, 1, best }) {
            for (float v : ys[size_t(k)]) all.push_back(v * norm);
            all.insert(all.end(), size_t(0.5 * sr), 0.f);
        }
        allSr = sr;
        order.push_back(std::string(E.id) + ": " + E.what + " (" + E.file + " from " + std::to_string(t0).substr(0, 5) + " s, " + std::to_string(dur).substr(0, 4) + " s): orig, hn, " + KIND[best]);
        std::fflush(stdout);
    }
    van::writeWav(out + "/copy-all.wav", all, allSr);
    std::ofstream o(out + "/order.txt");
    o << "copy-all.wav plays, for each excerpt: the recording, the harmonic-plus-noise copy (hn), the closest engine copy; 0.5 s apart.\n"
         "Each excerpt's files: <n>-orig, -hn, -reson (KLATT), -fof, -cube, -voxml. Each excerpt and its copies scaled by one gain, the loudest of the six peaking at -1 dBFS (the copies have the recording's RMS level frame by frame).\n\n";
    for (const auto& s : order) o << s << "\n";
    return 0;
}

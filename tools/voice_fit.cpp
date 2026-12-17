// The SUNG engine's tables, measured from VocalSet and averaged within a voice type (docs/VOICE.md section 2):
//   build/s88voicefit fit <vocalset/FULL> [out.h]     analyse the scales and arpeggios (the training notes) of every
//        singer, build per type the spectral envelope as a function of (vowel, pitch, effort/style), the breath noise per
//        band and its pulsing, the harmonics' phases and the level, write src/stellate88/SungData.h; then judge the
//        tables on the long tones (held-out notes) of each singer left out in turn (held-out singers) against the
//        spread between real singers of the type, and measure the vibrato
//   build/s88voicefit eval <vocalset/FULL> [ui]       the engines (CUBE, KLATT, SUNG) sung at the long tones' notes and
//        scored against every singer of the type by the same distance
// Singers by the dataset's anonymous ids only. Nothing but averaged numbers leaves this tool.
#include "../src/stellate88/Speech.h"
#include "../src/stellate88/Tables.h"
#include "voice_an.h"
#include <atomic>
#include <dirent.h>
#include <map>
#include <mutex>
#include <sstream>
#include <thread>
#include <array>
#include <tuple>

using namespace s88;
using van::cd;


namespace {
constexpr int NT = 4, NV = 5, NP = 8, NS = 5, NE = 64, NB = van::NB, NK = 48;
constexpr double NODE_STEP = 4;
const double NODE0[NT] = { 36, 44, 51, 57 }; // (BASS 36..64, TENOR 44..72, ALTO 51..79, SOPRANO 57..85)
const char* const TYPE_NAME[NT] = { "BASS", "TENOR", "ALTO", "SOPRANO" };
const char* const SLICE_NAME[NS] = { "pp", "mid", "ff", "breathy", "belt" };
const char VOWELS[NV] = { 'i', 'e', 'a', 'o', 'u' }; // (along the engine's vowel arc: IY EH AA AO UW)
const double E0 = van::erbNum(50), E1 = van::erbNum(10000);
double gridErb(int g) { return E0 + (E1 - E0) * g / (NE - 1); }

struct Singer { const char* id; const char* dir; int type; };
const Singer SINGERS[] = {
    { "m1", "male1", 0 }, { "m4", "male4", 0 }, { "m5", "male5", 0 }, { "m6", "male6", 0 }, { "m8", "male8", 0 }, { "m10", "male10", 0 },
    { "m2", "male2", 1 }, { "m3", "male3", 1 }, { "m7", "male7", 1 }, { "m11", "male11", 1 },
    { "f5", "female5", 2 }, { "f8", "female8", 2 },
    { "f1", "female1", 3 }, { "f2", "female2", 3 }, { "f3", "female3", 3 }, { "f4", "female4", 3 }, { "f6", "female6", 3 }, { "f7", "female7", 3 }, { "f9", "female9", 3 },
};
constexpr int NSG = int(sizeof SINGERS / sizeof SINGERS[0]);

std::string readFileS(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
std::vector<std::string> listWavs(const std::string& dir) {
    std::vector<std::string> out;
    if (DIR* d = opendir(dir.c_str())) {
        while (dirent* e = readdir(d)) { const std::string n = e->d_name; if (n.size() > 4 && n.substr(n.size() - 4) == ".wav") out.push_back(dir + "/" + n); }
        closedir(d);
    }
    std::sort(out.begin(), out.end());
    return out;
}
int vowelOf(const std::string& path) { // "..._a.wav", "..._a(1).wav"
    const size_t p = path.rfind(".wav");
    for (size_t i = p; i-- > 0;) if (path[i] == '_' && i + 1 < p) { for (int v = 0; v < NV; ++v) if (path[i + 1] == VOWELS[v]) return v; return -1; }
    return -1;
}

// ------------------------------------------------------------------ accumulators
// Within a singer a harmonic's frames are averaged in power, across singers in dB (docs/VOICE.md 5.1). Averaged in dB
// frame by frame, a harmonic near the breath's level (the leak taken off, some frames near nothing) read several dB
// low: the bass's harmonics above 3 kHz 7..13 dB under its singers', so its air above 2 kHz too much against them.
// The breath stays averaged in dB: in power a few frames whose pitch was lost (their harmonics left in the residual)
// ruled it, the tenor's 10 dB too noisy under 1 kHz. FIT_FRAMES_DB=1: the old way.
const bool gFramesDb = getenv("FIT_FRAMES_DB") != nullptr;
inline double frameMean(double x) { return gFramesDb ? x : van::db(x); }
struct Acc {
    std::vector<double> e, ew, n, nw, lv, lw; // envelope [s][v][p][sl][g], noise [..][b], level [s][p][sl]
    std::vector<cd> m, ph;                     // pulsing [type][sl][b], phases [type][v][k]
    std::vector<double> mw, phw;
    Acc() : e(size_t(NSG) * NV * NP * NS * NE), ew(e.size()), n(size_t(NSG) * NV * NP * NS * NB), nw(n.size()), lv(size_t(NSG) * NP * NS), lw(lv.size()),
            m(size_t(NT) * NS * NB), ph(size_t(NT) * NV * NK), mw(m.size()), phw(ph.size()) {}
    static size_t ie(int s, int v, int p, int sl, int g) { return (((size_t(s) * NV + size_t(v)) * NP + size_t(p)) * NS + size_t(sl)) * NE + size_t(g); }
    static size_t in(int s, int v, int p, int sl, int b) { return (((size_t(s) * NV + size_t(v)) * NP + size_t(p)) * NS + size_t(sl)) * NB + size_t(b); }
    static size_t il(int s, int p, int sl) { return (size_t(s) * NP + size_t(p)) * NS + size_t(sl); }
};

// (the harmonic's reach on the envelope's grid, a share of the harmonics' spacing in ERB; and the grid's last smoothing)
const double gKernel = getenv("FIT_KERNEL") ? std::atof(getenv("FIT_KERNEL")) : 0.75;
const bool gSmooth = getenv("FIT_NO_SMOOTH") == nullptr;

struct TestNote { int singer, type, vowel, slice; double f0; std::vector<double> L; };

// the frames of one recording into the accumulators (training) or its notes into test notes
void takeFile(const std::string& path, int si, int slice, bool test, Acc& A, std::vector<TestNote>& notes, std::mutex& mu) {
    std::vector<float> x; double sr;
    if (!van::readWav(path, x, sr)) return;
    const int v = vowelOf(path);
    if (v < 0) return;
    const int type = SINGERS[si].type;
    van::Analysis an = van::analyse(x, sr);
    const auto& F = an.fr;
    // voiced runs; the steady part of each (40 ms in from the edges; a test note its middle 60 %)
    std::vector<std::pair<size_t, size_t>> runs;
    for (size_t j = 0; j < F.size();) { if (!F[j].voiced) { ++j; continue; } size_t k = j; while (k < F.size() && F[k].voiced) ++k; runs.push_back({ j, k }); j = k; }
    std::lock_guard<std::mutex> lk(mu);
    for (auto [a, b] : runs) {
        if (test) {
            if (b - a < 120) continue;
            const size_t s0 = a + (b - a) / 5, s1 = b - (b - a) / 5;
            std::vector<double> f0s;
            for (size_t j = s0; j < s1; ++j) f0s.push_back(F[j].f0);
            std::sort(f0s.begin(), f0s.end());
            const double f0 = f0s[f0s.size() / 2];
            const int K = int(8000 / f0);
            std::vector<double> P(size_t(K), 0);
            int n = 0;
            for (size_t j = s0; j < s1; ++j) {
                if (std::fabs(std::log2(F[j].f0 / f0)) > 0.1) continue;
                for (int k = 0; k < K && size_t(k) < F[j].h.size(); ++k) P[size_t(k)] += std::norm(F[j].h[size_t(k)]);
                ++n;
            }
            if (n < 50) continue;
            TestNote t { si, type, v, slice, f0, {} };
            for (double p : P) t.L.push_back(van::db(p / n));
            notes.push_back(t);
            continue;
        }
        if (b - a < 16) continue;
        double pk = 0;
        for (size_t j = a; j < b; ++j) pk = std::max(pk, F[j].rms);
        for (size_t j = a + 8; j + 8 < b; j += 2) {
            const van::Frame& fr = F[j];
            if (fr.rms < pk * 0.1 || fr.h.empty()) continue; // (20 dB under the run's peak: an onset or a release)
            const double midi = 69 + 12 * std::log2(fr.f0 / 440);
            double Pt = 0;
            for (const cd& h : fr.h) Pt += std::norm(h) / 2;
            if (Pt <= 0) continue;
            const double lv = 20 * std::log10(std::max(1e-9, fr.rms));
            const double th1 = std::arg(fr.h[0]);
            for (int p = 0; p < NP; ++p) {
                const double wp = 1 - std::fabs(midi - (NODE0[type] + p * NODE_STEP)) / NODE_STEP;
                if (wp <= 0) continue;
                for (size_t k = 0; k < fr.h.size(); ++k) {
                    const double f = double(k + 1) * fr.f0;
                    if (f > 10000) break;
                    const double L = van::db(std::norm(fr.h[k]) / 2 / Pt) - 10 * std::log10(fr.f0 / 100);
                    const double ek = van::erbNum(f), sp = van::erbNum(f + fr.f0 / 2) - van::erbNum(std::max(1.0, f - fr.f0 / 2));
                    const double hw = std::max(0.25, gKernel * sp);
                    for (int g = 0; g < NE; ++g) {
                        const double d = std::fabs(gridErb(g) - ek);
                        if (d >= hw) continue;
                        const double w = wp * (1 - (d / hw) * (d / hw));
                        A.e[Acc::ie(si, v, p, slice, g)] += w * (gFramesDb ? std::max(L, -90.0) : std::pow(10.0, std::max(L, -90.0) / 10));
                        A.ew[Acc::ie(si, v, p, slice, g)] += w;
                    }
                }
                for (int bnd = 0; bnd < NB; ++bnd) {
                    A.n[Acc::in(si, v, p, slice, bnd)] += wp * van::db(fr.np[bnd] / Pt);
                    A.nw[Acc::in(si, v, p, slice, bnd)] += wp;
                }
                A.lv[Acc::il(si, p, slice)] += wp * lv;
                A.lw[Acc::il(si, p, slice)] += wp;
            }
            for (int bnd = 0; bnd < NB; ++bnd) if (fr.nm[bnd] > 0) {
                A.m[size_t(type * NS + slice) * NB + size_t(bnd)] += fr.nm[bnd] * std::polar(1.0, fr.nph[bnd] - th1);
                A.mw[size_t(type * NS + slice) * NB + size_t(bnd)] += 1;
            }
            for (int k = 1; k < NK && size_t(k) < fr.h.size(); ++k) {
                const double a = std::abs(fr.h[size_t(k)]);
                A.ph[size_t(type * NV + v) * NK + size_t(k)] += a * std::polar(1.0, std::arg(fr.h[size_t(k)]) - (k + 1) * th1);
                A.phw[size_t(type * NV + v) * NK + size_t(k)] += a;
            }
        }
    }
}

// ------------------------------------------------------------------ the tables, from a set of singers
struct Table {
    float env[NT][NV][NP][NS][NE]; // dB (power density re its own max)
    float form[NT][NV][NP][NS][4];
    float noise[NT][NV][NP][NS][NB]; // dB re the harmonics' power
    float level[NT][NP][NS];         // dB re mid at the node
    float mod[NT][NS][NB], modPh[NT][NS][NB], phase[NT][NV][NK];
    bool have[NT][NV][NP][NS];
};

void formantsOfEnv(const float* env, float* out) {
    int n = 0;
    double last = 0;
    for (int g = 1; g < NE - 1 && n < 4; ++g) {
        const double f = van::erbHz(gridErb(g));
        if (f < 200) continue;
        if (env[g] > env[g - 1] && env[g] >= env[g + 1] && f - last > 300) { out[n++] = float(f); last = f; }
    }
    const float def[4] = { 600, 1200, 2700, 3500 };
    for (int i = n; i < 4; ++i) out[i] = std::max(def[i], (i ? out[i - 1] : 0.f) + 400);
}

// the peaks found (up to 4, over 200 Hz, 300 Hz apart) and their count
int peaksOfEnv(const float* env, float* out) {
    int n = 0;
    double last = 0;
    for (int g = 1; g < NE - 1 && n < 4; ++g) {
        const double f = van::erbHz(gridErb(g));
        if (f < 200) continue;
        if (env[g] > env[g - 1] && env[g] >= env[g + 1] && f - last > 300) { out[n++] = float(f); last = f; }
    }
    return n;
}
// an envelope's value at f Hz (on its grid, linear)
double envAtHz(const float* env, double f) {
    const double u = std::clamp((van::erbNum(f) - E0) / (E1 - E0) * (NE - 1), 0.0, double(NE - 1) - 1e-6);
    const int g = int(u);
    return env[g] + (env[g + 1] - env[g]) * (u - g);
}
// the peak-to-valley contrast (dB): F1 and F2 each over the lowest point between it and the next formant
double contrastOf(const float* env, const float* F) {
    double c = 0;
    for (int i = 0; i < 2; ++i) {
        double lo = 1e9;
        for (int q = 0; q <= 20; ++q) lo = std::min(lo, envAtHz(env, F[i] + (F[i + 1] - F[i]) * q / 20.0));
        c += envAtHz(env, F[i]) - lo;
    }
    return c / 2;
}
// (the contrast report: individual singers' envelopes, the plain average, the formant-aligned average; per type)
struct Contrast { double ind = 0, avg = 0, ali = 0; int ni = 0, na = 0; double fs[3] = {}; int nfs[3] = {}; };
Contrast gContrast[NT];
bool gAlign = getenv("FIT_NO_ALIGN") == nullptr, gContrastOn = false;

// in: which singers count (null: all)
void build(const Acc& A, const std::vector<bool>* use, Table& T) {
    for (int t = 0; t < NT; ++t) {
        for (int v = 0; v < NV; ++v)
            for (int p = 0; p < NP; ++p)
                for (int sl = 0; sl < NS; ++sl) {
                    double wsum = 0;
                    float* e = T.env[t][v][p][sl];
                    std::vector<double> num(NE, 0), den(NE, 0), nn(NB, 0), nd(NB, 0);
                    std::vector<std::array<float, NE>> ind; // (each singer's own envelope, filled and normalised)
                    for (int s = 0; s < NSG; ++s) {
                        if (SINGERS[s].type != t || (use && !(*use)[size_t(s)])) continue;
                        // (each singer weighs the same, however much they sang near this note)
                        double sw = 0;
                        for (int g = 0; g < NE; ++g) sw += A.ew[Acc::ie(s, v, p, sl, g)];
                        if (sw < 20) continue; // (a singer who sang only a moment near this note: left out)
                        for (int g = 0; g < NE; ++g) { const double w = A.ew[Acc::ie(s, v, p, sl, g)]; if (w <= 0) continue; num[size_t(g)] += frameMean(A.e[Acc::ie(s, v, p, sl, g)] / w) * w / sw * NE; den[size_t(g)] += w / sw * NE; }
                        for (int b = 0; b < NB; ++b) { const double w = A.nw[Acc::in(s, v, p, sl, b)]; if (w > 0) { nn[size_t(b)] += A.n[Acc::in(s, v, p, sl, b)] / w; nd[size_t(b)] += 1; } }
                        wsum += 1;
                        std::array<float, NE> es;
                        int first = -1;
                        for (int g = 0; g < NE; ++g) { const double w = A.ew[Acc::ie(s, v, p, sl, g)]; if (w > 0.05 * sw / NE) { es[size_t(g)] = float(frameMean(A.e[Acc::ie(s, v, p, sl, g)] / w)); if (first < 0) first = g; } else es[size_t(g)] = NAN; }
                        if (first < 0) continue;
                        for (int g = 0; g < first; ++g) es[size_t(g)] = es[size_t(first)];
                        for (int g = first + 1; g < NE; ++g) if (std::isnan(es[size_t(g)])) { int h = g; while (h < NE && std::isnan(es[size_t(h)])) ++h; for (int q = g; q < h; ++q) es[size_t(q)] = h < NE ? es[size_t(g - 1)] + (es[size_t(h)] - es[size_t(g - 1)]) * float(q - g + 1) / float(h - g + 1) : es[size_t(g - 1)]; g = h; }
                        const float mx = *std::max_element(es.begin(), es.end());
                        for (float& x : es) x -= mx;
                        ind.push_back(es);
                    }
                    // (an entry needs two singers, where the type has two to give: one singer at the edge of their range
                    // is a strained note or a tracking slip, and the nearest node with two is the better guess)
                    int avail = 0;
                    for (int s = 0; s < NSG; ++s) if (SINGERS[s].type == t && (!use || (*use)[size_t(s)])) ++avail;
                    T.have[t][v][p][sl] = wsum >= std::min(2, avail);
                    if (!T.have[t][v][p][sl]) continue;
                    // (a grid point no harmonic reached: from its neighbours; under the lowest, flat)
                    int first = -1;
                    for (int g = 0; g < NE; ++g) if (den[size_t(g)] > 0.05) { e[g] = float(num[size_t(g)] / den[size_t(g)]); if (first < 0) first = g; } else e[g] = NAN;
                    if (first < 0) { T.have[t][v][p][sl] = false; continue; }
                    for (int g = 0; g < first; ++g) e[g] = e[first];
                    for (int g = first + 1; g < NE; ++g) if (std::isnan(e[g])) { int h = g; while (h < NE && std::isnan(e[h])) ++h; for (int q = g; q < h; ++q) e[q] = h < NE ? e[g - 1] + (e[h] - e[g - 1]) * float(q - g + 1) / float(h - g + 1) : e[g - 1]; g = h; }
                    // FORMANT-ALIGNED: the singers' formants found in each one's own envelope, their median the entry's
                    // formants, and each singer's envelope warped (piecewise linear in Hz through the formants) so its
                    // formants land there before the average. A plain average of singers whose formants sit apart
                    // flattens the peaks and fills the valleys: a voice like nobody's
                    if (gAlign && ind.size() >= 2) {
                        std::vector<std::array<float, 4>> Fs;
                        std::vector<int> nf;
                        for (auto& es : ind) { std::array<float, 4> f {}; nf.push_back(peaksOfEnv(es.data(), f.data())); Fs.push_back(f); }
                        float Tm[4];
                        for (int i = 0; i < 4; ++i) {
                            std::vector<float> v4;
                            for (size_t q = 0; q < ind.size(); ++q) if (nf[q] > i) v4.push_back(Fs[q][size_t(i)]);
                            if (v4.size() < 2) { Tm[i] = NAN; continue; }
                            std::sort(v4.begin(), v4.end());
                            Tm[i] = v4[v4.size() / 2];
                        }
                        // (the formants used: those the median found, in order; a singer's own matched to each, if near)
                        std::vector<double> acc(NE, 0);
                        for (size_t q = 0; q < ind.size(); ++q) {
                            std::vector<std::pair<double, double>> knots { { 0, 0 } }; // (target Hz -> the singer's Hz)
                            for (int i = 0; i < 4; ++i) {
                                if (std::isnan(Tm[i]) || nf[q] <= i) continue;
                                const double fs = Fs[q][size_t(i)];
                                if (fs < Tm[i] / 1.35 || fs > Tm[i] * 1.35 || fs <= knots.back().second || Tm[i] <= knots.back().first) continue;
                                knots.push_back({ Tm[i], fs });
                            }
                            knots.push_back({ 10000, 10000 });
                            for (int g = 0; g < NE; ++g) {
                                const double f = van::erbHz(gridErb(g));
                                size_t k = 1;
                                while (k + 1 < knots.size() && f > knots[k].first) ++k;
                                const auto a = knots[k - 1], b = knots[k];
                                const double fw = b.first > a.first ? a.second + (f - a.first) * (b.second - a.second) / (b.first - a.first) : f;
                                acc[size_t(g)] += envAtHz(ind[q].data(), fw) / double(ind.size());
                            }
                        }
                        if (gContrastOn) {
                            // (the contrast at the median formants: each singer's at its own, the plain average's, the aligned's)
                            float tf[4]; peaksOfEnv(e, tf); // (the plain average's own peaks)
                            float fa[4]; std::vector<float> ea(acc.begin(), acc.end());
                            if (peaksOfEnv(ea.data(), fa) >= 3 && peaksOfEnv(e, tf) >= 3) {
                                gContrast[t].avg += contrastOf(e, tf); gContrast[t].ali += contrastOf(ea.data(), fa); ++gContrast[t].na;
                                for (size_t q = 0; q < ind.size(); ++q) if (nf[q] >= 3) { gContrast[t].ind += contrastOf(ind[q].data(), Fs[q].data()); ++gContrast[t].ni; }
                                // (the singers' formants about the median: the between-singer scatter, as a log ratio)
                                if (p >= 1 && p <= 4 && sl == 1)
                                    for (size_t q = 0; q < ind.size(); ++q) for (int i = 0; i < 3; ++i) if (nf[q] > i && !std::isnan(Tm[i])) { const double r = std::log(Fs[q][size_t(i)] / Tm[i]); if (std::fabs(r) < 0.3) { gContrast[t].fs[i] += r * r; ++gContrast[t].nfs[i]; } }
                            }
                        }
                        for (int g = 0; g < NE; ++g) e[g] = float(acc[size_t(g)]);
                    }
                    // (smoothed lightly along the grid: three points)
                    float sm[NE];
                    for (int g = 0; g < NE; ++g) sm[g] = gSmooth ? (e[std::max(0, g - 1)] + 2 * e[g] + e[std::min(NE - 1, g + 1)]) / 4 : e[g];
                    const float mx = *std::max_element(sm, sm + NE);
                    for (int g = 0; g < NE; ++g) e[g] = std::max(-63.5f, sm[g] - mx);
                    for (int b = 0; b < NB; ++b) T.noise[t][v][p][sl][b] = nd[size_t(b)] > 0 ? float(nn[size_t(b)] / nd[size_t(b)]) : -60.f;
                }
        // (an entry far noisier than the type's others on the vowel and slice, by 12 dB, is a range's edge where the
        // pitch was lost and the harmonics went into the noise: it is dropped and filled like a missing one)
        for (int v = 0; v < NV; ++v)
            for (int sl = 0; sl < NS; ++sl) {
                double tot[NP]; std::vector<double> ok;
                for (int p = 0; p < NP; ++p) {
                    double q = 0; for (int b = 0; b < NB; ++b) q += std::pow(10.0, T.noise[t][v][p][sl][b] / 10);
                    tot[p] = 10 * std::log10(q + 1e-12);
                    if (T.have[t][v][p][sl]) ok.push_back(tot[p]);
                }
                if (ok.size() < 3) continue;
                std::sort(ok.begin(), ok.end());
                const double med = ok[ok.size() / 2];
                for (int p = 0; p < NP; ++p) if (T.have[t][v][p][sl] && tot[p] > med + 12) T.have[t][v][p][sl] = false;
            }
        // missing entries: the nearest node of the same slice; a slice with nothing: mid's
        for (int v = 0; v < NV; ++v)
            for (int sl = 0; sl < NS; ++sl)
                for (int p = 0; p < NP; ++p) {
                    if (T.have[t][v][p][sl]) continue;
                    int best = -1;
                    for (int d = 1; d < NP && best < 0; ++d) { if (p - d >= 0 && T.have[t][v][p - d][sl]) best = p - d; else if (p + d < NP && T.have[t][v][p + d][sl]) best = p + d; }
                    if (best >= 0) { std::memcpy(T.env[t][v][p][sl], T.env[t][v][best][sl], sizeof(float) * NE); std::memcpy(T.noise[t][v][p][sl], T.noise[t][v][best][sl], sizeof(float) * NB); }
                    else if (sl != 1 && T.have[t][v][p][1]) { std::memcpy(T.env[t][v][p][sl], T.env[t][v][p][1], sizeof(float) * NE); std::memcpy(T.noise[t][v][p][sl], T.noise[t][v][p][1], sizeof(float) * NB); }
                }
        for (int v = 0; v < NV; ++v) for (int p = 0; p < NP; ++p) for (int sl = 0; sl < NS; ++sl) formantsOfEnv(T.env[t][v][p][sl], T.form[t][v][p][sl]);
        // the level: each singer's slice against their own mid at the node, averaged
        for (int p = 0; p < NP; ++p)
            for (int sl = 0; sl < NS; ++sl) {
                double s = 0; int n = 0;
                for (int si = 0; si < NSG; ++si) {
                    if (SINGERS[si].type != t || (use && !(*use)[size_t(si)])) continue;
                    const double w = A.lw[Acc::il(si, p, sl)], w1 = A.lw[Acc::il(si, p, 1)];
                    if (w < 1 || w1 < 1) continue;
                    s += A.lv[Acc::il(si, p, sl)] / w - A.lv[Acc::il(si, p, 1)] / w1; ++n;
                }
                T.level[t][p][sl] = n ? float(s / n) : NAN;
            }
        for (int sl = 0; sl < NS; ++sl) { // (a node without: the type's mean over the nodes that have it)
            double s = 0; int n = 0;
            for (int p = 0; p < NP; ++p) if (!std::isnan(T.level[t][p][sl])) { s += T.level[t][p][sl]; ++n; }
            for (int p = 0; p < NP; ++p) if (std::isnan(T.level[t][p][sl])) T.level[t][p][sl] = n ? float(s / n) : 0.f;
        }
        for (int sl = 0; sl < NS; ++sl)
            for (int b = 0; b < NB; ++b) {
                const size_t i = size_t(t * NS + sl) * NB + size_t(b);
                T.mod[t][sl][b] = A.mw[i] > 0 ? float(std::abs(A.m[i]) / A.mw[i]) : 0.f;
                T.modPh[t][sl][b] = float(std::arg(A.m[i]));
            }
        for (int v = 0; v < NV; ++v) for (int k = 0; k < NK; ++k) { const size_t i = size_t(t * NV + v) * NK + size_t(k); T.phase[t][v][k] = k == 0 ? 0.f : float(std::arg(A.ph[i])); }
    }
}

// the table's envelope at a note (linear between the pitch nodes), dB at the harmonics of f0 (level-free)
std::vector<double> modelAt(const Table& T, int t, int v, int sl, double f0, int K) {
    const double m = 69 + 12 * std::log2(f0 / 440), u = std::clamp((m - NODE0[t]) / NODE_STEP, 0.0, double(NP - 1));
    const int p0 = std::min(NP - 2, int(u));
    const double w = u - p0;
    std::vector<double> L(static_cast<size_t>(K));
    for (int k = 0; k < K; ++k) {
        const double e = std::clamp((van::erbNum((k + 1) * f0) - E0) / (E1 - E0) * (NE - 1), 0.0, double(NE - 1));
        const int g = std::min(NE - 2, int(e));
        const double q = e - g;
        auto at = [&](int p) { const float* E = T.env[t][v][p][sl]; return E[g] + (E[g + 1] - E[g]) * q; };
        L[size_t(k)] = at(p0) * (1 - w) + at(p0 + 1) * w;
    }
    return L;
}

// the distance between two sets of harmonic levels at the same f0 (dB, ERB-weighted, level-free, floored 45 dB down)
double dist(const std::vector<double>& a, const std::vector<double>& b, double f0) {
    const size_t K = std::min(a.size(), b.size());
    if (K == 0) return NAN;
    const double ma = *std::max_element(a.begin(), a.begin() + long(K)), mb = *std::max_element(b.begin(), b.begin() + long(K));
    std::vector<double> d(K), w(K);
    double sw = 0, sd = 0;
    for (size_t k = 0; k < K; ++k) {
        const double f = double(k + 1) * f0;
        w[k] = van::erbNum(f + f0 / 2) - van::erbNum(std::max(1.0, f - f0 / 2));
        d[k] = std::max(a[k], ma - 45) - std::max(b[k], mb - 45);
        sw += w[k]; sd += w[k] * d[k];
    }
    const double mean = sd / sw;
    double e = 0;
    for (size_t k = 0; k < K; ++k) e += w[k] * (d[k] - mean) * (d[k] - mean);
    return std::sqrt(e / sw);
}
// b's harmonic levels read at a's f0's harmonics (linear between b's, in ERB)
std::vector<double> resample(const TestNote& b, double f0, int K) {
    std::vector<double> o(static_cast<size_t>(K));
    for (int k = 0; k < K; ++k) {
        const double f = (k + 1) * f0, kb = f / b.f0 - 1;
        const int i = std::clamp(int(kb), 0, int(b.L.size()) - 2);
        const double q = std::clamp(kb - i, 0.0, 1.0);
        o[size_t(k)] = b.L.size() < 2 ? b.L[0] : b.L[size_t(i)] + (b.L[size_t(i + 1)] - b.L[size_t(i)]) * q;
    }
    return o;
}

// ------------------------------------------------------------------ the vibrato and the harmonics' AM, measured
struct Vib { std::vector<double> rate, ext, extCv, rateCv, onset, am, amC; };
void vibratoOfX(const std::vector<float>& x, double sr, Vib& V, std::mutex& mu);
void vibratoOf(const std::string& path, Vib& V, std::mutex& mu) {
    std::vector<float> x; double sr;
    if (!van::readWav(path, x, sr)) return;
    vibratoOfX(x, sr, V, mu);
}
void vibratoOfX(const std::vector<float>& x, double sr, Vib& V, std::mutex& mu) {
    van::Analysis an = van::analyse(x, sr);
    const auto& F = an.fr;
    const auto amL = van::harmAm(an);
    for (size_t j = 0; j < F.size();) {
        if (!F[j].voiced) { ++j; continue; }
        size_t k = j; while (k < F.size() && F[k].voiced) ++k;
        if (k - j >= 200) { // (a second or more)
            std::vector<double> c;
            for (size_t q = j; q < k; ++q) c.push_back(1200 * std::log2(F[q].f0 / 440));
            std::vector<double> d(c.size());
            for (size_t q = 0; q < c.size(); ++q) { double s = 0; int n = 0; for (long r = long(q) - 25; r <= long(q) + 25; ++r) if (r >= 0 && r < long(c.size())) { s += c[size_t(r)]; ++n; } d[q] = c[q] - s / n; }
            // cycles: upward zero crossings
            std::vector<size_t> up;
            for (size_t q = 1; q < d.size(); ++q) if (d[q - 1] < 0 && d[q] >= 0) up.push_back(q);
            std::vector<double> rates, exts;
            double onset = -1;
            for (size_t i = 1; i < up.size(); ++i) {
                const double per = (up[i] - up[i - 1]) * van::HOP_S;
                if (per < 1 / 9.0 || per > 1 / 3.5) continue;
                double mn = 1e9, mx = -1e9;
                for (size_t q = up[i - 1]; q < up[i]; ++q) { mn = std::min(mn, d[q]); mx = std::max(mx, d[q]); }
                const double e = (mx - mn) / 2;
                if (e < 10) continue; // (a vibrato: over 10 cents)
                if (onset < 0) onset = up[i - 1] * van::HOP_S;
                rates.push_back(1 / per); exts.push_back(e);
            }
            if (rates.size() >= 4) {
                auto mean = [](const std::vector<double>& v) { double s = 0; for (double x : v) s += x; return s / double(v.size()); };
                auto cv = [&](const std::vector<double>& v) { const double m = mean(v); double s = 0; for (double x : v) s += (x - m) * (x - m); return std::sqrt(s / double(v.size())) / m; };
                double am = 0; int na = 0;
                // (the part of each harmonic's level the vibrato explains: regressed on the pitch's swing and its slope, so
                // the level's own wander and the noise are left out; p-p of a sine of that RMS)
                for (const auto& L : amL) {
                    double sxx = 0, syy = 0, sxy = 0, sxL = 0, syL = 0; int n = 0;
                    for (size_t q = j + 40; q + 10 < k; ++q) {
                        if (std::isnan(L[q])) continue;
                        const size_t r = q - j;
                        if (r == 0 || r + 1 >= d.size()) continue;
                        const double xa = d[r], xb = (d[r + 1] - d[r - 1]) / 2 * 6;
                        sxx += xa * xa; syy += xb * xb; sxy += xa * xb; sxL += xa * L[q]; syL += xb * L[q]; ++n;
                    }
                    const double det = sxx * syy - sxy * sxy;
                    if (n > 50 && det > 0) {
                        const double ba = (sxL * syy - syL * sxy) / det, bb = (syL * sxx - sxL * sxy) / det;
                        const double var = (ba * ba * sxx + 2 * ba * bb * sxy + bb * bb * syy) / n;
                        am += 2 * std::sqrt(2.0) * std::sqrt(var); ++na;
                    }
                }
                // (and the common part: the harmonics' mean level, dB, regressed the same way: the level's own swing,
                // the source's, against each harmonic's sweep through the envelope)
                double amC = NAN;
                {
                    double sxx = 0, syy = 0, sxy = 0, sxL = 0, syL = 0; int n = 0;
                    for (size_t q = j + 40; q + 10 < k; ++q) {
                        double m = 0; int nm = 0;
                        for (const auto& L : amL) if (!std::isnan(L[q])) { m += L[q]; ++nm; }
                        if (nm < 5) continue;
                        m /= nm;
                        const size_t r = q - j;
                        if (r == 0 || r + 1 >= d.size()) continue;
                        const double xa = d[r], xb = (d[r + 1] - d[r - 1]) / 2 * 6;
                        sxx += xa * xa; syy += xb * xb; sxy += xa * xb; sxL += xa * m; syL += xb * m; ++n;
                    }
                    const double det = sxx * syy - sxy * sxy;
                    if (n > 50 && det > 0) {
                        const double ba = (sxL * syy - syL * sxy) / det, bb = (syL * sxx - sxL * sxy) / det;
                        amC = 2 * std::sqrt(2.0) * std::sqrt((ba * ba * sxx + 2 * ba * bb * sxy + bb * bb * syy) / n);
                        amC *= ba < 0 ? -1 : 1; // (signed: + the level up with the pitch, - against it)
                    }
                }
                std::lock_guard<std::mutex> lk(mu);
                if (!std::isnan(amC)) V.amC.push_back(amC);
                V.rate.push_back(mean(rates)); V.ext.push_back(mean(exts)); V.extCv.push_back(cv(exts)); V.rateCv.push_back(cv(rates)); V.onset.push_back(onset);
                if (na) V.am.push_back(am / na);
            }
        }
        j = k;
    }
}

template <class Fn> void parallel(size_t n, Fn fn) {
    std::atomic<size_t> next { 0 };
    std::vector<std::thread> th;
    const unsigned nt = std::max(2u, std::min(12u, std::thread::hardware_concurrency() / 2 + 1));
    for (unsigned i = 0; i < nt; ++i) th.emplace_back([&] { for (size_t k; (k = next++) < n;) fn(k); });
    for (auto& t : th) t.join();
}

struct Job { std::string path; int singer, slice; bool test; };
std::vector<Job> jobsOf(const std::string& root) {
    std::vector<Job> J;
    for (int s = 0; s < NSG; ++s) {
        const std::string d = root + "/" + SINGERS[s].dir;
        const std::pair<const char*, int> train[] = { { "straight", 1 }, { "vibrato", 1 }, { "vibrado", 1 }, { "slow_piano", 0 }, { "slow_forte", 2 }, { "breathy", 3 }, { "belt", 4 } };
        for (const char* kind : { "scales", "arpeggios" })
            for (auto [sub, sl] : train) for (const auto& f : listWavs(d + "/" + kind + "/" + sub)) J.push_back({ f, s, sl, false });
        const std::pair<const char*, int> test[] = { { "pp", 0 }, { "straight", 1 }, { "forte", 2 } };
        for (auto [sub, sl] : test) for (const auto& f : listWavs(d + "/long_tones/" + sub)) J.push_back({ f, s, sl, true });
    }
    return J;
}

void writeHeader(const Table& T, const std::string& path) {
    std::ofstream o(path);
    o << "// GENERATED by tools/voice_fit.cpp (build/s88voicefit fit <vocalset/FULL>): do not edit. The SUNG engine's tables\n"
         "// (docs/VOICE.md section 2), measured from VocalSet 1.1 (CC BY 4.0) and averaged within each voice type: numbers only.\n"
         "#pragma once\n#include <cstdint>\n\nnamespace s88::sung {\n";
    o << "constexpr int NT = " << NT << ", NV = " << NV << ", NP = " << NP << ", NS = " << NS << ", NE = " << NE << ", NB = " << NB << ", NK = " << NK << ";\n";
    o << "// the envelope's grid: NE points evenly spaced in ERB number from 50 Hz to 10 kHz; the pitch nodes every NODE_STEP\n"
         "// semitones from each type's NODE0; the slices pp, mid, ff, breathy, belt; the vowels along the arc IY EH AA AO UW\n";
    o << "constexpr float ERB_LO = " << E0 << "f, ERB_HI = " << E1 << "f, NODE_STEP = " << NODE_STEP << ".0f;\n";
    o << "constexpr float NODE0[NT] = { " << NODE0[0] << ", " << NODE0[1] << ", " << NODE0[2] << ", " << NODE0[3] << " };\n";
    o << "// the noise bands' edges (Hz)\nconstexpr float BAND_LO[NB] = {";
    van::Bands B(48000);
    for (int b = 0; b < NB; ++b) o << (b ? ", " : " ") << std::lround(B.lo[b]);
    o << " };\nconstexpr float BAND_HI[NB] = {";
    for (int b = 0; b < NB; ++b) o << (b ? ", " : " ") << std::lround(B.hi[b]);
    o << " };\n";
    auto arr = [&](const char* decl, auto body) { o << decl << " = {\n"; body(); o << "};\n"; };
    // the envelope: power density, half dB steps under the entry's loudest point
    arr("inline constexpr int8_t ENV_[NT * NV * NP * NS * NE]", [&] {
        for (int t = 0; t < NT; ++t) for (int v = 0; v < NV; ++v) for (int p = 0; p < NP; ++p) for (int sl = 0; sl < NS; ++sl) {
            o << " ";
            for (int g = 0; g < NE; ++g) o << int(std::lround(std::clamp(T.env[t][v][p][sl][g] * 2.f, -127.f, 0.f))) << ",";
            o << "\n";
        }
    });
    arr("inline constexpr int16_t FORM_[NT * NV * NP * NS * 4]", [&] {
        for (int t = 0; t < NT; ++t) for (int v = 0; v < NV; ++v) { o << " "; for (int p = 0; p < NP; ++p) for (int sl = 0; sl < NS; ++sl) for (int i = 0; i < 4; ++i) o << std::lround(T.form[t][v][p][sl][i]) << ","; o << "\n"; }
    });
    // the noise per band (dB re the harmonics' power, half dB steps)
    arr("inline constexpr int8_t NOISE_[NT * NV * NP * NS * NB]", [&] {
        for (int t = 0; t < NT; ++t) for (int v = 0; v < NV; ++v) { o << " "; for (int p = 0; p < NP; ++p) for (int sl = 0; sl < NS; ++sl) for (int b = 0; b < NB; ++b) o << int(std::lround(std::clamp(T.noise[t][v][p][sl][b] * 2.f, -127.f, 127.f))) << ","; o << "\n"; }
    });
    // the noise's pulsing (power modulation depth x 100) and its phase against the first harmonic's (x 127 / pi)
    arr("inline constexpr uint8_t MOD_[NT * NS * NB]", [&] { for (int t = 0; t < NT; ++t) { o << " "; for (int sl = 0; sl < NS; ++sl) for (int b = 0; b < NB; ++b) o << std::lround(std::clamp(T.mod[t][sl][b] * 100.f, 0.f, 200.f)) << ","; o << "\n"; } });
    arr("inline constexpr int8_t MODPH_[NT * NS * NB]", [&] { for (int t = 0; t < NT; ++t) { o << " "; for (int sl = 0; sl < NS; ++sl) for (int b = 0; b < NB; ++b) o << std::lround(T.modPh[t][sl][b] / van::PI * 127) << ","; o << "\n"; } });
    // each harmonic's phase against k times the first's (x 127 / pi)
    arr("inline constexpr int8_t PHASE_[NT * NV * NK]", [&] { for (int t = 0; t < NT; ++t) for (int v = 0; v < NV; ++v) { o << " "; for (int k = 0; k < NK; ++k) o << std::lround(T.phase[t][v][k] / van::PI * 127) << ","; o << "\n"; } });
    // the level of each slice against mid at the node (dB x 4)
    arr("inline constexpr int8_t LEVEL_[NT * NP * NS]", [&] { for (int t = 0; t < NT; ++t) { o << " "; for (int p = 0; p < NP; ++p) for (int sl = 0; sl < NS; ++sl) o << std::lround(std::clamp(T.level[t][p][sl] * 4.f, -127.f, 127.f)) << ","; o << "\n"; } });
    o << "// (the tables read by entry: a type, a vowel, a pitch node, a slice)\n"
         "inline const int8_t* ENV(int t, int v, int p, int s) { return ENV_ + (((t * NV + v) * NP + p) * NS + s) * NE; }\n"
         "inline const int16_t* FORM(int t, int v, int p, int s) { return FORM_ + (((t * NV + v) * NP + p) * NS + s) * 4; }\n"
         "inline const int8_t* NOISE(int t, int v, int p, int s) { return NOISE_ + (((t * NV + v) * NP + p) * NS + s) * NB; }\n"
         "inline const uint8_t* MOD(int t, int s) { return MOD_ + (t * NS + s) * NB; }\n"
         "inline const int8_t* MODPH(int t, int s) { return MODPH_ + (t * NS + s) * NB; }\n"
         "inline const int8_t* PHASE(int t, int v) { return PHASE_ + (t * NV + v) * NK; }\n"
         "inline float LEVEL(int t, int p, int s) { return float(LEVEL_[(t * NP + p) * NS + s]) / 4; }\n";
    o << "} // namespace s88::sung\n";
}

// the singers' vibrato, per type: the vibrato scales and the forte long tones
void vibTable(const std::string& root) {
    // ---- the vibrato, per type: the vibrato scales and the forte long tones
    std::printf("\n| type | vibrato runs | rate Hz | extent cents | extent CV cycle to cycle | rate CV | onset s | harmonic AM dB p-p (H1..10) | AM per 100 cents | common AM dB p-p, size / signed mean (+ with the pitch) |\n|---|---|---|---|---|---|---|---|---|---|\n");
    for (int t = 0; t < NT; ++t) {
        std::vector<std::string> files;
        for (int s = 0; s < NSG; ++s) {
            if (SINGERS[s].type != t) continue;
            const std::string d = root + "/" + SINGERS[s].dir;
            for (const auto& f : listWavs(d + "/scales/vibrato")) files.push_back(f);
            for (const auto& f : listWavs(d + "/long_tones/forte")) files.push_back(f);
        }
        Vib V;
        std::mutex vm;
        parallel(files.size(), [&](size_t i) { vibratoOf(files[i], V, vm); });
        auto mean = [](const std::vector<double>& v) { double s = 0; for (double x : v) s += x; return v.empty() ? NAN : s / double(v.size()); };
        auto sd = [&](const std::vector<double>& v) { const double m = mean(v); double s = 0; for (double x : v) s += (x - m) * (x - m); return v.empty() ? NAN : std::sqrt(s / double(v.size())); };
        std::printf("| %s | %zu | %.2f (SD %.2f) | %.0f (SD %.0f) | %.2f | %.3f | %.2f | %.1f | %.1f | %.1f / %+.1f |\n", TYPE_NAME[t], V.rate.size(), mean(V.rate), sd(V.rate), mean(V.ext), sd(V.ext), mean(V.extCv), mean(V.rateCv), mean(V.onset), mean(V.am), mean(V.am) / mean(V.ext) * 100, [&] { double a = 0; for (double x : V.amC) a += std::fabs(x); return V.amC.empty() ? NAN : a / double(V.amC.size()); }(), mean(V.amC));
    }
}

int fit(const std::string& root, const std::string& outH) {
    const auto J = jobsOf(root);
    std::printf("%zu files\n", J.size());
    Acc A;
    std::vector<TestNote> notes;
    std::mutex mu;
    std::atomic<int> done { 0 };
    parallel(J.size(), [&](size_t i) { takeFile(J[i].path, J[i].singer, J[i].slice, J[i].test, A, notes, mu); if (++done % 200 == 0) { std::fprintf(stderr, "  %d/%zu\n", done.load(), J.size()); } });
    std::sort(notes.begin(), notes.end(), [](const TestNote& a, const TestNote& b) { return std::tie(a.singer, a.vowel, a.slice, a.f0) < std::tie(b.singer, b.vowel, b.slice, b.f0); });
    static Table T;
    gContrastOn = true;
    build(A, nullptr, T);
    gContrastOn = false;
    std::printf("\n| type | contrast, singers' own envelopes dB | plain average | formant-aligned average | between-singer formant SD: F1 / F2 / F3 (%%) |\n|---|---|---|---|---|\n");
    for (int t = 0; t < NT; ++t) {
        const Contrast& C = gContrast[t];
        // (the plain average's contrast: rebuilt without the alignment for the report)
        std::printf("| %s | %.1f | %.1f | %.1f | %.1f / %.1f / %.1f |\n", TYPE_NAME[t], C.ni ? C.ind / C.ni : NAN, C.na ? C.avg / C.na : NAN, C.na ? C.ali / C.na : NAN,
                    100 * std::sqrt(C.fs[0] / std::max(1, C.nfs[0])), 100 * std::sqrt(C.fs[1] / std::max(1, C.nfs[1])), 100 * std::sqrt(C.fs[2] / std::max(1, C.nfs[2])));
    }
    writeHeader(T, outH);
    std::printf("wrote %s; %zu held-out notes (long tones)\n", outH.c_str(), notes.size());
    // ---- held out: each singer left out in turn, the type's table without them against their long tones; the yardstick
    // the distance between two real singers of the type on the same note (vowel, slice, pitch within a semitone); and
    // the plain average of the other singers' own notes
    std::printf("\n| type | singers | model vs held-out singer, dB | real singer vs real singer, dB | mean of the others' notes vs held-out, dB | notes |\n|---|---|---|---|---|---|\n");
    static Table L;
    for (int t = 0; t < NT; ++t) {
        double dm = 0, dp = 0, da = 0; int nm = 0, np = 0, na = 0, ns = 0;
        std::vector<double> perSl[NS];
        for (int s = 0; s < NSG; ++s) {
            if (SINGERS[s].type != t) continue;
            ++ns;
            std::vector<bool> use(NSG, true);
            use[size_t(s)] = false;
            build(A, &use, L);
            for (const TestNote& n : notes) {
                if (n.singer != s) continue;
                const int K = int(n.L.size());
                const double d = dist(n.L, modelAt(L, t, n.vowel, n.slice, n.f0, K), n.f0);
                if (!std::isnan(d)) { dm += d; ++nm; perSl[n.slice].push_back(d); }
                // the real others on the same note
                std::vector<double> avg(size_t(K), 0);
                int no = 0;
                for (const TestNote& o : notes) {
                    if (o.type != t || o.singer == s || o.vowel != n.vowel || o.slice != n.slice || std::fabs(12 * std::log2(o.f0 / n.f0)) > 1) continue;
                    const auto r = resample(o, n.f0, K);
                    const double dd = dist(n.L, r, n.f0);
                    if (!std::isnan(dd)) { dp += dd; ++np; }
                    for (int k = 0; k < K; ++k) avg[size_t(k)] += r[size_t(k)];
                    ++no;
                }
                if (no > 0) { for (double& x : avg) x /= no; da += dist(n.L, avg, n.f0); ++na; }
            }
        }
        std::printf("| %s | %d | %.2f (%d) | %.2f (%d pairs) | %.2f | %d |\n", TYPE_NAME[t], ns, nm ? dm / nm : NAN, nm, np ? dp / np : NAN, np, na ? da / na : NAN, nm);
        std::printf("|   by slice | | ");
        for (int sl = 0; sl < 3; ++sl) { double s = 0; for (double x : perSl[sl]) s += x; std::printf("%s %.2f  ", SLICE_NAME[sl], perSl[sl].empty() ? NAN : s / double(perSl[sl].size())); }
        std::printf("| | | |\n");
    }
    vibTable(root);
    // ---- the tables' level by slice (dB re mid, mean over nodes) and the breath (noise re harmonics, all bands)
    std::printf("\n| type | pp dB | ff dB | breathy dB | belt dB | HNR pp | HNR mid | HNR ff | HNR breathy | HNR belt |\n|---|---|---|---|---|---|---|---|---|---|\n");
    for (int t = 0; t < NT; ++t) {
        double lv[NS] = {}, hn[NS] = {};
        for (int sl = 0; sl < NS; ++sl) {
            for (int p = 0; p < NP; ++p) lv[sl] += T.level[t][p][sl] / NP;
            double s = 0; int n = 0;
            for (int v = 0; v < NV; ++v) for (int p = 0; p < NP; ++p) { double P = 0; for (int b = 0; b < NB; ++b) P += std::pow(10.0, T.noise[t][v][p][sl][b] / 10); s += -van::db(P); ++n; }
            hn[sl] = s / n;
        }
        std::printf("| %s | %+.1f | %+.1f | %+.1f | %+.1f | %.1f | %.1f | %.1f | %.1f | %.1f |\n", TYPE_NAME[t], lv[0], lv[2], lv[3], lv[4], hn[0], hn[1], hn[2], hn[3], hn[4]);
    }
    return 0;
}
// HNR over the bands (80 Hz .. 10 kHz) and above 2 kHz (2 .. 8 kHz: where a breathy voice is heard as air), mean dB over
// the voiced frames within 15 dB of the loudest, from t0 to t1, their pitch from f0lo to f0hi
static const bool gHnrAll = getenv("EVAL_HNR_ALL") != nullptr; // (the singers' whole scales, as before)
std::pair<double, double> hnrOf(const van::Analysis& A, double t0 = 0, double t1 = 1e9, double f0lo = 0, double f0hi = 1e9) {
    static const van::Bands B(44100);
    double pk = 0;
    for (const van::Frame& F : A.fr) if (F.voiced) pk = std::max(pk, F.rms);
    double sa = 0, sh = 0; int n = 0;
    for (const van::Frame& F : A.fr) {
        if (!F.voiced || F.t < t0 || F.t > t1 || F.rms < pk * 0.18 || F.h.empty() || F.f0 < f0lo || F.f0 > f0hi) continue;
        double hh = 0, nh = 0;
        for (size_t k = 0; k < F.h.size(); ++k) { const double f = double(k + 1) * F.f0; if (f >= 2000 && f < 8000) hh += std::norm(F.h[k]) / 2; }
        for (int b = 0; b < van::NB; ++b) { const double c = std::sqrt(B.lo[b] * B.hi[b]); if (c >= 2000 && c < 8000) nh += F.np[b]; }
        sa += F.hnr(); sh += van::db(hh) - van::db(nh); ++n;
    }
    return { n ? sa / n : NAN, n ? sh / n : NAN };
}

// per band (the analysis' 20): the harmonics' and the noise's power, dB against all the harmonics', voiced frames
std::vector<std::pair<double, double>> bandsOf(const van::Analysis& A, double t0 = 0) {
    static const van::Bands B(44100);
    double pk = 0;
    for (const van::Frame& F : A.fr) if (F.voiced) pk = std::max(pk, F.rms);
    std::vector<double> hs(van::NB, 0), ns(van::NB, 0); int n = 0;
    for (const van::Frame& F : A.fr) {
        if (!F.voiced || F.t < t0 || F.rms < pk * 0.18 || F.h.empty()) continue;
        double tot = 0;
        for (size_t k = 0; k < F.h.size(); ++k) tot += std::norm(F.h[k]) / 2;
        for (size_t k = 0; k < F.h.size(); ++k) { const double f = double(k + 1) * F.f0; for (int b = 0; b < van::NB; ++b) if (f >= B.lo[b] && f < B.hi[b]) hs[size_t(b)] += std::norm(F.h[k]) / 2 / tot; }
        for (int b = 0; b < van::NB; ++b) ns[size_t(b)] += F.np[b] / tot;
        ++n;
    }
    std::vector<std::pair<double, double>> r;
    for (int b = 0; b < van::NB; ++b) r.push_back({ van::db(hs[size_t(b)] / std::max(1, n)), van::db(ns[size_t(b)] / std::max(1, n)) });
    return r;
}
// the engines at the long tones' notes, against every singer of the type there (the same distance as the tables')
std::vector<double> engineNote(int engine, int type, int vowel, int slice, int midi, const WaveSet* cube) {
    const double sr = 44100;
    static const char* const PH[NV] = { "IY", "EH", "AA", "AO", "UW" };
    Seg seg[1];
    phoneme(PH[vowel], seg[0]);
    seg[0].dur = 1e6f;
    static thread_local Choir ch;
    ch = Choir();
    ChoirSetup su;
    su.voiceType = type; su.note = midi; su.vel = slice == 0 ? 40.f / 127 : slice == 1 ? 100.f / 127 : 1.f;
    for (int& e : su.engines) e = engine;
    ch.start(seg, 1, 0, false, su, sr);
    ChoirCtl c;
    c.hz = 440 * std::exp2((midi - 69) / 12.0);
    c.vel = su.vel;
    c.len = Choir::lenOfType(type);
    c.cube = cube;
    for (int& e : c.engines) e = engine;
    std::vector<float> y(size_t(2.2 * sr));
    for (size_t i = 0; i < y.size(); i += 32) { ch.control(32, c); for (size_t q = i; q < std::min(y.size(), i + 32); ++q) { float L, R; ch.run(0, L, R); y[q] = 0.5f * (L + R); } }
    van::Analysis an = van::analyse(y, sr);
    const double f0 = c.hz;
    const int K = int(8000 / f0);
    std::vector<double> P(size_t(K), 0);
    int n = 0;
    for (const van::Frame& F : an.fr) {
        if (F.t < 0.5 || F.t > 2.0 || !F.voiced) continue;
        for (int k = 0; k < K && size_t(k) < F.h.size(); ++k) P[size_t(k)] += std::norm(F.h[size_t(k)]);
        ++n;
    }
    std::vector<double> L;
    for (double p : P) L.push_back(van::db(p / std::max(1, n)));
    return L;
}

int eval(const std::string& root, const std::string& ui) {
    std::vector<Job> J;
    for (const Job& j : jobsOf(root)) if (j.test) J.push_back(j);
    Acc A;
    std::vector<TestNote> notes;
    std::mutex mu;
    parallel(J.size(), [&](size_t i) { takeFile(J[i].path, J[i].singer, J[i].slice, true, A, notes, mu); });
    std::shared_ptr<const TableRom> rom;
    { const std::string tj = readFileS(ui + "/tables.json"), tw = readFileS(ui + "/tables.wav"); if (!tj.empty()) rom = loadTableRom(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size()); }
    const WaveSet* cube = rom ? rom->find("SUNG VOWEL CUBE") : nullptr;
    if (cube) cube->ensure();
    if (getenv("EVAL_VIB_ONLY")) { vibTable(root); goto vib; }
    if (getenv("EVAL_HNR_ONLY")) goto hnr;
    std::printf("%zu long-tone notes; engines sung at each type's notes, distance to every singer of the type on the same vowel, slice and note\n", notes.size());
    std::printf("\n| type | CUBE (default), dB | KLATT, dB | SUNG, dB | real singer vs real singer, dB |\n|---|---|---|---|---|\n");
    for (int t = 0; t < NT; ++t) {
        // the distinct (vowel, slice, note) of the type
        std::map<std::tuple<int, int, int>, std::vector<const TestNote*>> groups;
        for (const TestNote& n : notes) if (n.type == t) groups[{ n.vowel, n.slice, int(std::lround(69 + 12 * std::log2(n.f0 / 440))) }].push_back(&n);
        double d[3] = {}; int nd[3] = {};
        double dp = 0; int np = 0;
        std::vector<std::tuple<int, int, int>> keys;
        for (auto& g : groups) if (g.second.size() >= 2) keys.push_back(g.first);
        std::vector<std::array<double, 3>> res(keys.size(), { 0, 0, 0 });
        std::vector<std::array<int, 3>> cnt(keys.size(), { 0, 0, 0 });
        parallel(keys.size(), [&](size_t i) {
            auto [v, sl, m] = keys[i];
            const int engs[3] = { SE_CUBE, SE_KLATT, SE_SUNG };
            for (int e = 0; e < 3; ++e) {
                const auto L = engineNote(engs[e], t, v, sl, m, cube);
                const double f0 = 440 * std::exp2((m - 69) / 12.0);
                TestNote en { -1, t, v, sl, f0, L };
                for (const TestNote* r : groups[keys[i]]) { const auto rr = resample(en, r->f0, int(r->L.size())); const double x = dist(r->L, rr, r->f0); if (!std::isnan(x)) { res[i][size_t(e)] += x; ++cnt[i][size_t(e)]; } }
            }
        });
        for (size_t i = 0; i < keys.size(); ++i) for (int e = 0; e < 3; ++e) { d[e] += res[i][size_t(e)]; nd[e] += cnt[i][size_t(e)]; }
        for (auto& g : groups) for (size_t a = 0; a < g.second.size(); ++a) for (size_t b = 0; b < g.second.size(); ++b) if (a != b) { const TestNote& x = *g.second[a]; const double q = dist(x.L, resample(*g.second[b], x.f0, int(x.L.size())), x.f0); if (!std::isnan(q)) { dp += q; ++np; } }
        std::printf("| %s | %.2f | %.2f | %.2f | %.2f |\n", TYPE_NAME[t], d[0] / std::max(1, nd[0]), d[1] / std::max(1, nd[1]), d[2] / std::max(1, nd[2]), dp / std::max(1, np));
    }
hnr:
    // HNR by style: the singers' scales on AH (slow piano, straight, slow forte, breathy, belt), and the engines on AH at
    // each type's middle, read by the same analysis. Each cell: all bands / above 2 kHz. The singers' frames only within
    // three semitones of the engines' note (the whole scale's were higher: their HNR above 2 kHz rises with the pitch)
    std::printf("\n| type | voice | HNR pp | HNR mid | HNR ff | HNR breathy | HNR belt |\n|---|---|---|---|---|---|---|\n");
    for (int t = 0; t < NT; ++t) {
        static const char* const DIR[NS] = { "scales/slow_piano", "scales/straight", "scales/slow_forte", "scales/breathy", "scales/belt" };
        std::printf("| %s | singers |", TYPE_NAME[t]);
        for (int sl = 0; sl < NS; ++sl) {
            std::vector<std::string> files;
            for (int si = 0; si < NSG; ++si) if (SINGERS[si].type == t) for (const auto& f : listWavs(root + "/" + SINGERS[si].dir + "/" + DIR[sl])) if (f.find("_a.wav") != std::string::npos) files.push_back(f);
            std::vector<std::pair<double, double>> r(files.size(), { NAN, NAN });
            const double fN = 440 * std::exp2((NODE0[t] + 12 - 69) / 12.0), fLo = gHnrAll ? 0 : fN * std::exp2(-3 / 12.0), fHi = gHnrAll ? 1e9 : fN * std::exp2(3 / 12.0);
            parallel(files.size(), [&](size_t i) { std::vector<float> x; double sr; if (van::readWav(files[i], x, sr)) r[i] = hnrOf(van::analyse(x, sr), 0, 1e9, fLo, fHi); });
            double a = 0, h = 0; int n = 0;
            for (auto& q : r) if (!std::isnan(q.first) && !std::isnan(q.second)) { a += q.first; h += q.second; ++n; }
            std::printf(" %.1f / %.1f |", n ? a / n : NAN, n ? h / n : NAN);
        }
        std::printf("\n");
        for (int e : { int(SE_CUBE), int(SE_SUNG) }) {
            std::printf("| %s | %s |", TYPE_NAME[t], e == SE_CUBE ? "CUBE" : "SUNG");
            for (int sl = 0; sl < NS; ++sl) {
                const double sr = 44100;
                Seg seg[1]; phoneme("AA", seg[0]); seg[0].dur = 1e6f;
                static Choir ch; ch = Choir();
                ChoirSetup su; su.voiceType = t; su.note = int(NODE0[t]) + 12;
                su.vel = sl == 0 ? 40.f / 127 : sl == 2 || sl == 4 ? 1.f : 100.f / 127;
                su.style = sl == 3 ? SS_INTIMATE : sl == 4 ? SS_BELT : SS_CLASSICAL;
                for (int& x : su.engines) x = e;
                ch.start(seg, 1, 0, false, su, sr);
                ChoirCtl c; c.hz = 440 * std::exp2((su.note - 69) / 12.0); c.len = Choir::lenOfType(t); c.cube = cube; c.vel = su.vel;
                c.vibDepth = 0;
                if (sl == 3) c.breath = 0.6f;
                if (sl == 4) c.effort = 80;
                for (int& x : c.engines) x = e;
                std::vector<float> y(size_t(2.4 * sr));
                for (size_t i = 0; i < y.size(); i += 32) { ch.control(32, c); for (size_t q = i; q < std::min(y.size(), i + 32); ++q) { float L, R; ch.run(0, L, R); y[q] = 0.5f * (L + R); } }
                const auto q = hnrOf(van::analyse(y, sr), 0.6, 2.2);
                std::printf(" %.1f / %.1f |", q.first, q.second);
            }
            std::printf("\n");
        }
    }
    if (getenv("EVAL_HNR_ONLY")) return 0;
vib:
    // the harmonics' AM through a vibrato: each engine on AH at the type's middle, a vibrato of about the singers' extent
    std::printf("\n| type | engine | vibrato extent cents | rate Hz | extent CV | rate CV | harmonic AM dB p-p (H1..10) | AM per 100 cents | common AM dB p-p, size / signed mean (+ with the pitch) |\n|---|---|---|---|---|---|---|---|---|\n");
    for (int t = 0; t < NT; ++t)
        for (int e : { int(SE_CUBE), int(SE_KLATT), int(SE_SUNG) }) {
            // (four renders, each its own seed; one whose note drew no vibrato (CLASSICAL gives 0.9 of notes one) is
            // left out: the bass's one seed had drawn none, its 13 cents the straight tone's wobble)
            Vib V; std::mutex vm;
            for (int seed = 1; seed <= 4; ++seed) {
                const double sr = 44100;
                Seg seg[1]; phoneme("AA", seg[0]); seg[0].dur = 1e6f;
                static Choir ch; ch = Choir();
                ChoirSetup su; su.voiceType = t; su.note = int(NODE0[t]) + 14; su.seed = uint32_t(seed * 7919);
                for (int& x : su.engines) x = e;
                ch.start(seg, 1, 0, false, su, sr);
                ChoirCtl c; c.hz = 440 * std::exp2((su.note - 69) / 12.0); c.len = Choir::lenOfType(t); c.cube = cube;
                c.vibDepth = 1.0f / voiceTypeInfo(t).vibDepth / 1.15f; c.vibDelay = 100; // (about the singers extent, 100 cents)
                for (int& x : c.engines) x = e;
                std::vector<float> y(size_t(5 * sr));
                for (size_t i = 0; i < y.size(); i += 32) { ch.control(32, c); for (size_t q = i; q < std::min(y.size(), i + 32); ++q) { float L, R; ch.run(0, L, R); y[q] = 0.5f * (L + R); } }
                Vib W; std::mutex wm;
                vibratoOfX(y, sr, W, wm);
                double ex = 0; for (double x : W.ext) ex += x / double(W.ext.size());
                if (W.ext.empty() || ex < 40) continue;
                auto add = [](std::vector<double>& a, const std::vector<double>& b) { a.insert(a.end(), b.begin(), b.end()); };
                add(V.rate, W.rate); add(V.ext, W.ext); add(V.extCv, W.extCv); add(V.rateCv, W.rateCv); add(V.onset, W.onset); add(V.am, W.am); add(V.amC, W.amC);
            }
            auto mean = [](const std::vector<double>& v) { double s = 0; for (double x : v) s += x; return v.empty() ? NAN : s / double(v.size()); };
            std::printf("| %s | %s | %.0f | %.2f | %.2f | %.3f | %.1f | %.1f | %.1f / %+.1f |\n", TYPE_NAME[t], e == SE_CUBE ? "CUBE" : e == SE_KLATT ? "KLATT" : "SUNG", mean(V.ext), mean(V.rate), mean(V.extCv), mean(V.rateCv), mean(V.am), mean(V.am) / mean(V.ext) * 100, [&] { double a = 0; for (double x : V.amC) a += std::fabs(x); return V.amC.empty() ? NAN : a / double(V.amC.size()); }(), mean(V.amC));
        }
    return 0;
}
} // namespace

// ------------------------------------------------------------------ onsets, releases and legato joins
// Each note that starts after a rest (120 ms unvoiced and 25 dB under the note) and ends into one: its level's rise
// (ms from 20 dB under the steady level to 3 under), the breath before it (ms of noise 10 dB over the floor before the
// voice, and its level re the note's), the pitch at the start (cents of the first 30 ms voiced against the steady
// pitch) and when it settles (ms until within 15 cents), the first 30 ms' HNR against the steady HNR; its release (ms
// from 3 dB under to 20 under), the pitch in its last 50 ms voiced (cents), the breath after it (ms). Inside a voiced
// run, each step of the pitch of 80 cents or more between two plateaus: its time (10..90 %, ms), its overshoot past
// the new note (cents), and the level's dip through it (dB under the plateaus' mean).
struct OnsetStats {
    std::vector<double> rise, breathMs, breathDb, scoop, settle, hnr0, fall, drop, breathOut, jTime, jOver, jDip;
};
void onsetsOf(const std::vector<float>& x, double sr, OnsetStats& O, std::mutex& mu, bool legatoOnly = false) {
    const van::Analysis A = van::analyse(x, sr);
    const auto& F = A.fr;
    const size_t N = F.size();
    if (N < 60) return;
    std::vector<double> lv(N);
    for (size_t j = 0; j < N; ++j) lv[j] = 20 * std::log10(std::max(1e-7, F[j].rms));
    std::vector<double> nz(N);
    for (size_t j = 0; j < N; ++j) nz[j] = van::db(F[j].npow);
    // the floor: the 5th percentile of the level and of the noise
    OnsetStats L;
    for (size_t j = 0; j < N;) {
        if (!F[j].voiced) { ++j; continue; }
        size_t k = j; while (k < N && F[k].voiced) ++k;
        const size_t a = j, b = k;
        j = k;
        if (b - a < 60) continue; // (300 ms or more)
        std::vector<double> mid;
        for (size_t q = a + (b - a) * 3 / 10; q < a + (b - a) * 7 / 10; ++q) mid.push_back(lv[q]);
        std::sort(mid.begin(), mid.end());
        const double Ls = mid[mid.size() / 2];
        std::vector<double> fm;
        for (size_t q = a + (b - a) * 3 / 10; q < a + (b - a) * 7 / 10; ++q) fm.push_back(F[q].f0);
        std::sort(fm.begin(), fm.end());
        const double f0s = fm[fm.size() / 2];
        // the note's own extent on the level: back from its first voiced frame while within 20 dB of the steady level,
        // on from its last; a rest is 120 ms beyond that, unvoiced and 25 dB under
        size_t t0 = a;
        while (t0 > 0 && lv[t0 - 1] > Ls - 20 && a - t0 < 60) --t0;
        size_t tE = b;
        while (tE < N && lv[tE] > Ls - 20 && tE - b < 60) ++tE;
        bool restBefore = t0 >= 24, restAfter = tE + 24 <= N;
        for (size_t q = t0 >= 24 ? t0 - 24 : 0; q < t0; ++q) if (F[q].voiced || lv[q] > Ls - 25) { restBefore = false; break; }
        for (size_t q = tE; q < std::min(N, tE + 24); ++q) if (F[q].voiced || lv[q] > Ls - 25) { restAfter = false; break; }
        // (a start's and an end's pitch against the note's own there, 100..300 ms in from it: a scale's run is one
        // voiced run, its middle another note's)
        auto f0Med = [&](size_t r0, size_t r1) { std::vector<double> v; for (size_t r = r0; r < std::min(r1, b); ++r) v.push_back(F[r].f0); if (v.empty()) return f0s; std::sort(v.begin(), v.end()); return v[v.size() / 2]; };
        const double f0a = f0Med(a + 20, a + 60), f0b = f0Med(b >= 60 ? b - 60 : a, b >= 20 ? b - 20 : a);
        auto centsMed = [&](size_t r0, size_t r1, double ref) -> double { std::vector<double> v; for (size_t r = r0; r < r1; ++r) { const double c = 1200 * std::log2(F[r].f0 / ref); if (std::fabs(c) < 400) v.push_back(c); } if (v.empty()) return NAN; std::sort(v.begin(), v.end()); return v[v.size() / 2]; };
        if (!legatoOnly && restBefore) {
            size_t t3 = t0;
            while (t3 < b && lv[t3] < Ls - 3) ++t3;
            L.rise.push_back((double(t3) - double(t0)) * van::HOP_S * 1000);
            // the breath before: noise within 40 dB of the note, the voice not yet in
            size_t q = a; double bd = 0; int bn = 0;
            while (q > 0 && !F[q - 1].voiced && nz[q - 1] > Ls - 40 && a - q < 80) { --q; bd += nz[q]; ++bn; }
            L.breathMs.push_back(double(a - q) * van::HOP_S * 1000);
            if (bn) L.breathDb.push_back(bd / bn - Ls);
            const double sc = centsMed(a, std::min(b, a + 6), f0a);
            if (!std::isnan(sc)) L.scoop.push_back(sc);
            size_t st = a;
            const size_t lim = std::min(b, a + 60);
            for (size_t r = a; r < lim; ++r) { bool ok = true; for (size_t u = r; u < std::min(b, r + 6); ++u) if (std::fabs(1200 * std::log2(F[u].f0 / f0a)) > 25) { ok = false; break; } if (ok) { st = r; break; } st = lim; }
            L.settle.push_back(double(st - a) * van::HOP_S * 1000);
            double h0 = 0, hs = 0; int n0 = 0, ns = 0;
            for (size_t r = a; r < std::min(b, a + 6); ++r) { h0 += F[r].hnr(); ++n0; }
            for (size_t r = a + (b - a) * 3 / 10; r < a + (b - a) * 7 / 10; ++r) { hs += F[r].hnr(); ++ns; }
            if (n0 && ns) L.hnr0.push_back(h0 / n0 - hs / ns);
        }
        if (!legatoOnly && restAfter) {
            size_t t3 = tE;
            while (t3 > a && lv[t3 - 1] < Ls - 3) --t3;
            L.fall.push_back((double(tE) - double(t3)) * van::HOP_S * 1000);
            const double dc = centsMed(b >= 10 ? b - 10 : a, b, f0b);
            if (!std::isnan(dc)) L.drop.push_back(dc);
            size_t q = b;
            while (q < N && !F[q].voiced && nz[q] > Ls - 40 && q - b < 80) ++q;
            L.breathOut.push_back(double(q - b) * van::HOP_S * 1000);
        }
        // legato joins: plateaus (a 40 ms median filter of cents, steps of 80 cents or more)
        std::vector<double> c(b - a);
        for (size_t r = a; r < b; ++r) c[r - a] = 1200 * std::log2(F[r].f0 / 440);
        std::vector<double> m(c.size());
        for (size_t r = 0; r < c.size(); ++r) { std::vector<double> w; for (long u = long(r) - 4; u <= long(r) + 4; ++u) if (u >= 0 && u < long(c.size())) w.push_back(c[size_t(u)]); std::nth_element(w.begin(), w.begin() + long(w.size() / 2), w.end()); m[r] = w[w.size() / 2]; }
        // plateau frames: the median moves under 4 cents a frame for 60 ms
        std::vector<int> pl(c.size(), 0);
        for (size_t r = 6; r + 6 < c.size(); ++r) { bool ok = true; for (size_t u = r - 6; u < r + 6; ++u) if (std::fabs(m[u + 1] - m[u]) > 4) { ok = false; break; } pl[r] = ok; }
        size_t r = 0;
        while (r < c.size()) {
            while (r < c.size() && !pl[r]) ++r;
            size_t p0 = r; while (r < c.size() && pl[r]) ++r;
            const size_t p1 = r;
            size_t r2 = r; while (r2 < c.size() && !pl[r2]) ++r2;
            if (r2 >= c.size() || p1 - p0 < 8) continue;
            size_t q1 = r2; while (q1 < c.size() && pl[q1]) ++q1;
            if (q1 - r2 < 8) continue;
            double A0 = 0, B0 = 0, la = 0, lb = 0;
            for (size_t u = p1 - 8; u < p1; ++u) { A0 += m[u] / 8; la += lv[a + u] / 8; }
            for (size_t u = r2; u < r2 + 8; ++u) { B0 += m[u] / 8; lb += lv[a + u] / 8; }
            const double step = B0 - A0;
            if (std::fabs(step) < 80 || std::fabs(step) > 500 || r2 - p1 > 60) continue;
            // 10..90 % of the step, on the raw cents, from 40 ms before the gap to 40 ms after
            const size_t s0 = p1 >= 8 ? p1 - 8 : 0, s1 = std::min(c.size(), r2 + 8);
            long t10 = -1, t90 = -1; double over = 0, dip = 1e9;
            for (size_t u = s0; u < s1; ++u) {
                const double fr = (c[u] - A0) / step;
                if (t10 < 0 && fr > 0.1) t10 = long(u);
                if (t90 < 0 && fr > 0.9) t90 = long(u);
                over = std::max(over, (c[u] - B0) * (step > 0 ? 1 : -1));
                dip = std::min(dip, lv[a + u]);
            }
            for (size_t u = r2; u < std::min(c.size(), r2 + 30); ++u) over = std::max(over, (c[u] - B0) * (step > 0 ? 1 : -1));
            if (t10 < 0 || t90 < t10) continue;
            L.jTime.push_back(double(t90 - t10) * van::HOP_S * 1000);
            L.jOver.push_back(over);
            L.jDip.push_back((la + lb) / 2 - dip);
        }
    }
    std::lock_guard<std::mutex> lk(mu);
    auto add = [](std::vector<double>& d, const std::vector<double>& s2) { d.insert(d.end(), s2.begin(), s2.end()); };
    add(O.rise, L.rise); add(O.breathMs, L.breathMs); add(O.breathDb, L.breathDb); add(O.scoop, L.scoop); add(O.settle, L.settle); add(O.hnr0, L.hnr0);
    add(O.fall, L.fall); add(O.drop, L.drop); add(O.breathOut, L.breathOut); add(O.jTime, L.jTime); add(O.jOver, L.jOver); add(O.jDip, L.jDip);
}
double median(std::vector<double> v) { if (v.empty()) return NAN; std::sort(v.begin(), v.end()); return v[v.size() / 2]; }
void printOnsets(const char* who, const OnsetStats& O) {
    std::printf("| %s | %zu | %.0f | %.0f (%.0f%%) | %+.0f | %.0f | %+.1f | %zu | %.0f | %+.0f | %.0f | %zu | %.0f | %.0f | %.1f |\n", who, O.rise.size(), median(O.rise), median(O.breathMs),
                100.0 * double(std::count_if(O.breathMs.begin(), O.breathMs.end(), [](double v) { return v >= 30; })) / std::max<size_t>(1, O.breathMs.size()),
                median(O.scoop), median(O.settle), median(O.hnr0), O.fall.size(), median(O.fall), median(O.drop), median(O.breathOut), O.jTime.size(), median(O.jTime), median(O.jOver), median(O.jDip));
}
// the engine's: a held AH from a rest and back to one, and a legato line (up and down a third by steps), per type
void engineOnsets(int engine, int type, int vel, int style, const WaveSet* cube, OnsetStats& O) {
    const double sr = 44100;
    std::mutex mu;
    Seg seg[1]; phoneme("AA", seg[0]); seg[0].dur = 1e6f;
    const int base = int(NODE0[type]) + 10;
    for (int rep = 0; rep < 6; ++rep) {
        const bool leg = rep >= 3; // (three held notes, three legato lines: a held note's measures on a held note)
        static Choir ch; ch = Choir();
        ChoirSetup su; su.voiceType = type; su.note = base + rep % 3; su.vel = float(vel) / 127; su.style = style; su.seed = uint32_t(rep * 7 + 1);
        for (int& x : su.engines) x = engine;
        ChoirCtl c; c.len = Choir::lenOfType(type); c.cube = cube; c.vel = su.vel; c.vibDepth = 0.15f;
        for (int& x : c.engines) x = engine;
        std::vector<float> y(size_t(4.0 * sr), 0.f);
        const size_t on = size_t(0.4 * sr), off = size_t(2.4 * sr);
        bool started = false, rel = false;
        const int line[5] = { 0, 2, 4, 2, 0 };
        for (size_t i = 0; i < y.size(); i += 32) {
            if (!started && i >= on) { c.hz = 440 * std::exp2((su.note - 69) / 12.0); ch.start(seg, 1, 0, false, su, sr); started = true; }
            if (started && !rel && i >= off) { ch.release(); rel = true; }
            if (started && !rel && leg) { // (the legato line in the note's middle: steps each 300 ms)
                const int st = int((double(i - on) / sr - 0.5) / 0.3);
                if (st >= 0 && st < 5) { const int nn = su.note + line[st]; const double hz = 440 * std::exp2((nn - 69) / 12.0); if (std::fabs(hz - c.hz) > 0.01) { c.hz = hz; ChoirSetup s2 = su; s2.note = nn; ch.start(seg, 1, 0, false, s2, sr); } }
            }
            if (started) ch.control(32, c);
            for (size_t q = i; q < std::min(y.size(), i + 32); ++q) { float L = 0, R = 0; if (started) ch.run(0, L, R); y[q] = 0.5f * (L + R); }
        }
        onsetsOf(y, sr, O, mu, leg);
    }
}
int onsets(const std::string& root, const std::string& ui) {
    std::shared_ptr<const TableRom> rom;
    { const std::string tj = readFileS(ui + "/tables.json"), tw = readFileS(ui + "/tables.wav"); if (!tj.empty()) rom = loadTableRom(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size()); }
    const WaveSet* cube = rom ? rom->find("SUNG VOWEL CUBE") : nullptr;
    if (cube) cube->ensure();
    std::printf("| who | onsets | rise ms | breath before ms (share >= 30 ms) | pitch at start, cents | settles ms | onset HNR re steady dB | releases | fall ms | pitch at end, cents | breath after ms | legato joins | join ms (10-90) | overshoot cents | level dip dB |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n");
    static const char* const DIRS[3][3] = { { "long_tones/pp", "scales/slow_piano", "" }, { "long_tones/straight", "scales/straight", "arpeggios/straight" }, { "long_tones/forte", "scales/slow_forte", "" } };
    static const char* const SDIR[2] = { "scales/breathy", "scales/belt" };
    const int onlyT = getenv("ONSETS_TYPE") ? std::atoi(getenv("ONSETS_TYPE")) : -1, onlySl = getenv("ONSETS_SLICE") ? std::atoi(getenv("ONSETS_SLICE")) : -1;
    for (int t = 0; t < NT; ++t) {
        if (onlyT >= 0 && t != onlyT) continue;
        for (int sl = 0; sl < 5; ++sl) {
            if (onlySl >= 0 && sl != onlySl) continue;
            std::vector<std::string> files;
            for (int si = 0; si < NSG; ++si) {
                if (SINGERS[si].type != t) continue;
                if (sl < 3) { for (const char* d : DIRS[sl]) if (*d) for (const auto& f : listWavs(root + "/" + SINGERS[si].dir + "/" + d)) files.push_back(f); }
                else for (const auto& f : listWavs(root + "/" + SINGERS[si].dir + "/" + SDIR[sl - 3])) files.push_back(f);
            }
            OnsetStats O; std::mutex mu;
            if (getenv("ONSETS_ENGINES_ONLY")) files.clear();
            parallel(files.size(), [&](size_t i) { std::vector<float> x; double sr; if (van::readWav(files[i], x, sr)) onsetsOf(x, sr, O, mu); });
            char who[64]; std::snprintf(who, sizeof who, "%s %s singers", TYPE_NAME[t], SLICE_NAME[sl]);
            printOnsets(who, O);
            for (int e : { int(SE_CUBE), int(SE_SUNG) }) {
                OnsetStats E;
                engineOnsets(e, t, sl == 0 ? 40 : sl == 1 ? 100 : 127, sl == 3 ? SS_INTIMATE : sl == 4 ? SS_BELT : SS_CLASSICAL, cube, E);
                std::snprintf(who, sizeof who, "%s %s %s", TYPE_NAME[t], SLICE_NAME[sl], e == SE_CUBE ? "CUBE" : "SUNG");
                printOnsets(who, E);
            }
        }
    }
    return 0;
}

// ------------------------------------------------------------------ consonants, from the sung excerpts (words, no labels)
// Sonorant dips: inside a voiced run, a fall of the level of 8 dB or more under both neighbouring peaks (within 150 ms)
// and back, voiced throughout: an M, N, NG, L, R or W between vowels. Its spectrum against the louder neighbouring vowel's,
// on the envelope's grid (dB, the dip's level drop in it), and its length (ms under half the dip). Split by the shape:
// a nasal's murmur keeps its low harmonics and loses 15 dB or more more above 1 kHz than under 500 Hz; the rest
// (L, R, W, and the nasals the split misses) are the liquids. Obstruents: the noise in the gaps between voiced runs
// (30..300 ms), within 50 dB of the next vowel: each band's noise against that vowel's level, its centroid, its length;
// an S at 4.5 kHz and over, an SH 2.5..4.5, the rest weak (F, TH, H and the stops' bursts). Bursts: a noise of 30 ms or
// less after 30 ms or more of silence.
struct ConsAcc {
    std::vector<std::array<double, NE>> off[2]; // nasal, liquid: the dip's envelope re the vowel's
    std::vector<double> dip[2], len[2];
    std::vector<std::array<double, NB>> fr[3];  // S, SH, weak: noise per band re the vowel's level (dB)
    std::vector<double> flen[3], burst;
};
// a frame's harmonic levels (dB, absolute) on the envelope's grid: linear in ERB between harmonics, NaN outside them
std::array<double, NE> gridOf(const van::Frame& F) {
    std::array<double, NE> g;
    g.fill(NAN);
    std::vector<double> e, L;
    for (size_t k = 0; k < F.h.size(); ++k) { const double f = (k + 1) * F.f0; if (f > 8000) break; e.push_back(van::erbNum(f)); L.push_back(van::db(std::norm(F.h[k]) / 2)); }
    for (int q = 0; q < NE; ++q) {
        const double x = gridErb(q);
        for (size_t k = 0; k + 1 < e.size(); ++k) if (x >= e[k] && x <= e[k + 1]) { g[size_t(q)] = L[k] + (L[k + 1] - L[k]) * (x - e[k]) / (e[k + 1] - e[k]); break; }
    }
    return g;
}
void consOf(const std::string& path, ConsAcc& C, std::mutex& mu) {
    std::vector<float> x; double sr;
    if (!van::readWav(path, x, sr)) return;
    const van::Analysis A = van::analyse(x, sr);
    const auto& F = A.fr;
    const size_t N = F.size();
    std::vector<double> lv(N), ls(N);
    for (size_t j = 0; j < N; ++j) lv[j] = 20 * std::log10(std::max(1e-7, F[j].rms));
    for (size_t j = 0; j < N; ++j) { double s2 = 0; int n = 0; for (long q = long(j) - 2; q <= long(j) + 2; ++q) if (q >= 0 && q < long(N)) { s2 += lv[size_t(q)]; ++n; } ls[j] = s2 / n; }
    static const van::Bands B(44100);
    ConsAcc L;
    for (size_t j = 30; j + 30 < N; ++j) {
        if (!F[j].voiced || ls[j] > ls[j - 1] || ls[j] > ls[j + 1]) continue;
        size_t pl = j, pr = j;
        for (size_t q = j - 30; q < j; ++q) if (ls[q] > ls[pl]) pl = q;
        for (size_t q = j + 1; q <= j + 30; ++q) if (ls[q] > ls[pr]) pr = q;
        const double d = std::min(ls[pl], ls[pr]) - ls[j];
        if (d < 8) continue;
        bool voiced = true;
        for (size_t q = pl; q <= pr; ++q) if (!F[q].voiced) { voiced = false; break; }
        if (!voiced) continue;
        const size_t pv = ls[pl] > ls[pr] ? pl : pr;
        const auto gd = gridOf(F[j]), gv = gridOf(F[pv]);
        std::array<double, NE> o;
        double lo = 0, hi = 0; int nl = 0, nh = 0;
        for (int q = 0; q < NE; ++q) {
            o[size_t(q)] = gd[size_t(q)] - gv[size_t(q)];
            const double f = van::erbHz(gridErb(q));
            if (std::isnan(o[size_t(q)])) continue;
            if (f < 500) { lo += o[size_t(q)]; ++nl; } else if (f > 1000 && f < 3000) { hi += o[size_t(q)]; ++nh; }
        }
        if (!nl || !nh) continue;
        const int cls = hi / nh < lo / nl - 15 ? 0 : 1;
        size_t a0 = j, a1 = j;
        while (a0 > pl && ls[a0 - 1] < ls[j] + d / 2) --a0;
        while (a1 < pr && ls[a1 + 1] < ls[j] + d / 2) ++a1;
        L.off[cls].push_back(o); L.dip[cls].push_back(d); L.len[cls].push_back(double(a1 - a0 + 1) * van::HOP_S * 1000);
    }
    // the gaps between voiced runs
    for (size_t j = 1; j < N;) {
        if (F[j].voiced) { ++j; continue; }
        size_t k = j; while (k < N && !F[k].voiced) ++k;
        const size_t g0 = j, g1 = k;
        j = k;
        if (g0 == 0 || g1 >= N || (g1 - g0) < 6 || (g1 - g0) > 60 || !F[g0 - 1].voiced) continue;
        // the next vowel's level: the loudest of its first 100 ms
        double Lv = -200; for (size_t q = g1; q < std::min(N, g1 + 20); ++q) Lv = std::max(Lv, lv[q]);
        std::array<double, NB> sp; sp.fill(0);
        int nn = 0; size_t firstNoisy = 0, lastNoisy = 0; bool any = false;
        for (size_t q = g0; q < g1; ++q) {
            if (van::db(F[q].npow) < Lv - 50) continue;
            for (int b = 0; b < NB; ++b) sp[size_t(b)] += F[q].np[b];
            ++nn; if (!any) firstNoisy = q; lastNoisy = q; any = true;
        }
        if (nn < 2) continue;
        double cs = 0, ws = 0;
        for (int b = 0; b < NB; ++b) { sp[size_t(b)] = van::db(sp[size_t(b)] / nn) - Lv; const double p = std::pow(10.0, sp[size_t(b)] / 10); cs += p * std::sqrt(B.lo[b] * B.hi[b]); ws += p; }
        const double cen = cs / ws, len = double(lastNoisy - firstNoisy + 1) * van::HOP_S * 1000;
        // (a burst: short, after a silence)
        if (len <= 30 && firstNoisy >= g0 + 6) { L.burst.push_back(len); continue; }
        const int cls = cen >= 4500 ? 0 : cen >= 2500 ? 1 : 2;
        L.fr[cls].push_back(sp); L.flen[cls].push_back(len);
    }
    std::lock_guard<std::mutex> lk(mu);
    for (int c = 0; c < 2; ++c) { C.off[c].insert(C.off[c].end(), L.off[c].begin(), L.off[c].end()); C.dip[c].insert(C.dip[c].end(), L.dip[c].begin(), L.dip[c].end()); C.len[c].insert(C.len[c].end(), L.len[c].begin(), L.len[c].end()); }
    for (int c = 0; c < 3; ++c) { C.fr[c].insert(C.fr[c].end(), L.fr[c].begin(), L.fr[c].end()); C.flen[c].insert(C.flen[c].end(), L.flen[c].begin(), L.flen[c].end()); }
    C.burst.insert(C.burst.end(), L.burst.begin(), L.burst.end());
}
int cons(const std::string& root, const std::string& outH) {
    std::ofstream o(outH);
    o << "// GENERATED by tools/voice_fit.cpp (build/s88voicefit cons <vocalset/FULL>): do not edit. SUNG's consonants\n"
         "// (docs/VOICE.md 4.5), measured in VocalSet 1.1's sung excerpts (CC BY 4.0) and averaged within each voice type:\n"
         "// numbers only. MURMUR: a nasal's (0) and a liquid's (1) spectrum against the vowel beside it on the envelope's grid\n"
         "// (dB x 2, its level drop in it); FRIC: the noise of an S (0), an SH (1) and the weak ones (2) per band against the\n"
         "// next vowel's level (dB x 2); their lengths (ms).\n#pragma once\n#include \"SungData.h\"\n#include <cstdint>\n\nnamespace s88::sung {\n";
    std::string murmur = "inline constexpr int8_t MURMUR_[NT * 2 * NE] = {\n", fric = "inline constexpr int8_t FRIC_[NT * 3 * NB] = {\n", lens = "inline constexpr int16_t CONS_MS[NT][5] = {\n";
    std::printf("| type | nasal dips | nasal drop dB | nasal ms | liquid dips | liquid drop dB | liquid ms | S | S ms | SH | SH ms | weak | weak ms | bursts | burst ms |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n");
    for (int t = 0; t < NT; ++t) {
        std::vector<std::string> files;
        for (int si = 0; si < NSG; ++si) if (SINGERS[si].type == t) for (const char* d : { "excerpts/straight", "excerpts/vibrato" }) for (const auto& f : listWavs(root + "/" + SINGERS[si].dir + "/" + d)) files.push_back(f);
        ConsAcc C; std::mutex mu;
        parallel(files.size(), [&](size_t i) { consOf(files[i], C, mu); });
        std::printf("| %s | %zu | %.1f | %.0f | %zu | %.1f | %.0f | %zu | %.0f | %zu | %.0f | %zu | %.0f | %zu | %.0f |\n", TYPE_NAME[t], C.dip[0].size(), median(C.dip[0]), median(C.len[0]), C.dip[1].size(), median(C.dip[1]), median(C.len[1]),
                    C.fr[0].size(), median(C.flen[0]), C.fr[1].size(), median(C.flen[1]), C.fr[2].size(), median(C.flen[2]), C.burst.size(), median(C.burst));
        for (int c = 0; c < 2; ++c) {
            murmur += " ";
            double last = 0;
            for (int q = 0; q < NE; ++q) {
                std::vector<double> v; for (auto& a : C.off[c]) if (!std::isnan(a[size_t(q)])) v.push_back(a[size_t(q)]);
                const double m = v.size() >= 5 ? median(v) : last; // (above the harmonics' reach: the last point's)
                last = m;
                murmur += std::to_string(std::lround(std::clamp(m * 2, -127.0, 127.0))) + ",";
            }
            murmur += "\n";
        }
        for (int c = 0; c < 3; ++c) {
            fric += " ";
            for (int b = 0; b < NB; ++b) { std::vector<double> v; for (auto& a : C.fr[c]) v.push_back(a[size_t(b)]); fric += std::to_string(std::lround(std::clamp((v.empty() ? -60 : median(v)) * 2, -127.0, 127.0))) + ","; }
            fric += "\n";
        }
        lens += "    { " + std::to_string(std::lround(median(C.len[0]))) + ", " + std::to_string(std::lround(median(C.len[1]))) + ", " + std::to_string(std::lround(median(C.flen[0]))) + ", " + std::to_string(std::lround(median(C.flen[1]))) + ", " + std::to_string(std::lround(median(C.flen[2]))) + " },\n";
        // (the shapes, for the report: the nasal's and liquid's drop at 250 Hz, 1 kHz, 2.5 kHz; the S, SH peak band)
        auto at = [&](int c, double hz) { std::vector<double> v; const int q = int(std::lround((van::erbNum(hz) - E0) / (E1 - E0) * (NE - 1))); for (auto& a : C.off[c]) if (!std::isnan(a[size_t(q)])) v.push_back(a[size_t(q)]); return median(v); };
        std::printf("|   %s shapes | nasal at 250 Hz / 1 k / 2.5 k: %.0f / %.0f / %.0f dB | liquid: %.0f / %.0f / %.0f dB | | | | | | | | | | | | |\n", TYPE_NAME[t], at(0, 250), at(0, 1000), at(0, 2500), at(1, 250), at(1, 1000), at(1, 2500));
    }
    o << murmur << "};\n" << fric << "};\n" << lens << "};\n";
    o << "inline const int8_t* MURMUR(int t, int c) { return MURMUR_ + (t * 2 + c) * NE; }\ninline const int8_t* FRIC(int t, int c) { return FRIC_ + (t * 3 + c) * NB; }\n} // namespace s88::sung\n";
    return 0;
}

int main(int argc, char** argv) {
    if (getenv("FIT_SHARP")) std::sscanf(getenv("FIT_SHARP"), "%f,%f,%f,%f", &s88::SHARP[0], &s88::SHARP[1], &s88::SHARP[2], &s88::SHARP[3]); // (SUNG's sharpening, to fit)
    if (getenv("FIT_SHARPW")) s88::SHARP_W = atoi(getenv("FIT_SHARPW"));
    if (argc >= 4 && std::string(argv[1]) == "bands") { // (bands <FULL> <ui> [type]: singers' straight scales on AH against SUNG and CUBE at the type's middle)
        const int t = argc > 4 ? std::atoi(argv[4]) : 0;
        std::shared_ptr<const TableRom> rom;
        { const std::string tj = readFileS(std::string(argv[3]) + "/tables.json"), tw = readFileS(std::string(argv[3]) + "/tables.wav"); if (!tj.empty()) rom = loadTableRom(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size()); }
        const WaveSet* cube = rom ? rom->find("SUNG VOWEL CUBE") : nullptr;
        if (cube) cube->ensure();
        const char* dir = getenv("BANDS_DIR") ? getenv("BANDS_DIR") : "scales/straight";
        std::vector<std::string> files;
        for (int si = 0; si < NSG; ++si) if (SINGERS[si].type == t) for (const auto& f : listWavs(std::string(argv[2]) + "/" + SINGERS[si].dir + "/" + dir)) if (f.find("_a.wav") != std::string::npos) files.push_back(f);
        std::vector<std::vector<std::pair<double, double>>> R(files.size());
        parallel(files.size(), [&](size_t i) { std::vector<float> x; double sr; if (van::readWav(files[i], x, sr)) R[i] = bandsOf(van::analyse(x, sr)); });
        std::vector<std::pair<double, double>> S(van::NB, { 0, 0 }); int n = 0;
        for (auto& r : R) if (!r.empty()) { for (int b = 0; b < van::NB; ++b) { S[size_t(b)].first += r[size_t(b)].first; S[size_t(b)].second += r[size_t(b)].second; } ++n; }
        const int style = getenv("BANDS_BREATHY") ? SS_INTIMATE : SS_CLASSICAL;
        std::vector<std::pair<double, double>> E[2];
        for (int e = 0; e < 2; ++e) {
            const double sr = 44100;
            Seg seg[1]; phoneme("AA", seg[0]); seg[0].dur = 1e6f;
            static Choir ch; ch = Choir();
            ChoirSetup su; su.voiceType = t; su.note = int(NODE0[t]) + 12; su.vel = 100.f / 127; su.style = style;
            for (int& x : su.engines) x = e ? SE_SUNG : SE_CUBE;
            ch.start(seg, 1, 0, false, su, sr);
            ChoirCtl c; c.hz = 440 * std::exp2((su.note - 69) / 12.0); c.len = Choir::lenOfType(t); c.cube = cube; c.vel = su.vel; c.vibDepth = 0;
            if (style == SS_INTIMATE) c.breath = 0.6f;
            for (int& x : c.engines) x = e ? SE_SUNG : SE_CUBE;
            std::vector<float> y(size_t(2.4 * sr));
            for (size_t i = 0; i < y.size(); i += 32) { ch.control(32, c); for (size_t q = i; q < std::min(y.size(), i + 32); ++q) { float L, R2; ch.run(0, L, R2); y[q] = 0.5f * (L + R2); } }
            E[e] = bandsOf(van::analyse(y, sr), 1.0);
        }
        static const van::Bands B(44100);
        std::printf("| band Hz | singers harm | singers noise | SUNG harm | SUNG noise | CUBE harm | CUBE noise |\n|---|---|---|---|---|---|---|\n");
        for (int b = 0; b < van::NB; ++b) std::printf("| %.0f | %.1f | %.1f | %.1f | %.1f | %.1f | %.1f |\n", std::sqrt(B.lo[b] * B.hi[b]), S[size_t(b)].first / n, S[size_t(b)].second / n, E[1][size_t(b)].first, E[1][size_t(b)].second, E[0][size_t(b)].first, E[0][size_t(b)].second);
        return 0;
    }
    if (argc >= 3 && std::string(argv[1]) == "sungbands") { // (SUNG's voice alone, its harmonics and its noise apart: sungbands <type> [note] [slice])
        const int t = std::atoi(argv[2]); const float note = argc > 3 ? float(std::atof(argv[3])) : NODE0[t] + 12; const int sl = argc > 4 ? std::atoi(argv[4]) : 1;
        static const van::Bands B(44100);
        std::vector<std::pair<double, double>> R[3];
        for (int mode = 0; mode < 3; ++mode) { // all, harmonics only, noise only
            SungVoice v; v.prepare(44100, 7);
            SungCtl c; c.type = t; c.vowel = 2; c.note = note; c.effort = sl == 0 ? 0.f : sl == 2 ? 2.f : 1.f; c.breathy = sl == 3 ? 1.f : 0.f; c.belt = sl == 4 ? 1.f : 0.f;
            v.envelope(c); v.noiseGains();
            if (mode == 1) for (float& g : v.nGain) g = 0;
            const float hz = 440 * std::exp2((note - 69) / 12);
            std::vector<float> y(size_t(2 * 44100));
            const int per = int(44100 / hz);
            for (size_t i = 0; i < y.size(); ++i) y[i] = v.tick(hz, i % size_t(per) == 0, mode == 2 ? 0.f : 1.f) * 0.1f;
            R[mode] = bandsOf(van::analyse(y, 44100));
        }
        std::printf("| band Hz | harm | noise | harm-only: noise read | noise-only: noise read |\n|---|---|---|---|---|\n");
        for (int b = 0; b < van::NB; ++b) std::printf("| %.0f | %.1f | %.1f | %.1f | %.1f |\n", std::sqrt(B.lo[b] * B.hi[b]), R[0][size_t(b)].first, R[0][size_t(b)].second, R[1][size_t(b)].second, R[2][size_t(b)].second);
        return 0;
    }
    if (argc >= 3 && std::string(argv[1]) == "cons") return cons(argv[2], argc > 3 ? argv[3] : "src/stellate88/SungCons.h");
    if (argc >= 3 && std::string(argv[1]) == "consfile") { // (the same measures on rendered files: nasal and liquid dips, the S and SH noise)
        for (int i = 2; i < argc; ++i) {
            ConsAcc C; std::mutex mu;
            std::vector<float> x; double sr;
            if (!van::readWav(argv[i], x, sr)) continue;
            // (to 44.1 kHz's analysis as is: the analysis takes any rate)
            consOf(argv[i], C, mu);
            auto at = [&](int c, double hz) { std::vector<double> v; const int q = int(std::lround((van::erbNum(hz) - E0) / (E1 - E0) * (NE - 1))); for (auto& a : C.off[c]) if (!std::isnan(a[size_t(q)])) v.push_back(a[size_t(q)]); return median(v); };
            auto peak = [&](int c) { if (C.fr[c].empty()) return std::string("-"); std::array<double, NB> m; for (int b = 0; b < NB; ++b) { std::vector<double> v; for (auto& a : C.fr[c]) v.push_back(a[size_t(b)]); m[size_t(b)] = median(v); } int bb = 0; for (int b = 1; b < NB; ++b) if (m[size_t(b)] > m[size_t(bb)]) bb = b; static const van::Bands B(44100); char s2[64]; std::snprintf(s2, sizeof s2, "%.0f Hz at %.0f dB", std::sqrt(B.lo[bb] * B.hi[bb]), m[size_t(bb)]); return std::string(s2); };
            std::printf("%s: nasal dips %zu (drop %.1f dB, %.0f ms; 250 Hz / 1 k / 2.5 k %.0f / %.0f / %.0f), liquid %zu (%.1f dB, %.0f ms; %.0f / %.0f / %.0f), S %zu (%.0f ms, peak %s), SH %zu (%.0f ms, peak %s), weak %zu (%.0f ms)\n", argv[i],
                        C.dip[0].size(), median(C.dip[0]), median(C.len[0]), at(0, 250), at(0, 1000), at(0, 2500), C.dip[1].size(), median(C.dip[1]), median(C.len[1]), at(1, 250), at(1, 1000), at(1, 2500),
                        C.fr[0].size(), median(C.flen[0]), peak(0).c_str(), C.fr[1].size(), median(C.flen[1]), peak(1).c_str(), C.fr[2].size(), median(C.flen[2]));
        }
        return 0;
    }
    if (argc >= 3 && std::string(argv[1]) == "onsets") return onsets(argv[2], argc > 3 ? argv[3] : "ui");
    if (argc >= 3 && std::string(argv[1]) == "eval") return eval(argv[2], argc > 3 ? argv[3] : "ui");
    if (argc >= 3 && std::string(argv[1]) == "fit") return fit(argv[2], argc > 3 ? argv[3] : "src/stellate88/SungData.h");
    std::fprintf(stderr, "s88voicefit fit <vocalset/FULL> [out.h]\n");
    return 2;
}

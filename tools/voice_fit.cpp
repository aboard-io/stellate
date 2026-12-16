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
                    const double hw = std::max(0.25, 0.75 * sp);
                    for (int g = 0; g < NE; ++g) {
                        const double d = std::fabs(gridErb(g) - ek);
                        if (d >= hw) continue;
                        const double w = wp * (1 - (d / hw) * (d / hw));
                        A.e[Acc::ie(si, v, p, slice, g)] += w * std::max(L, -90.0);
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
                        for (int g = 0; g < NE; ++g) { const double w = A.ew[Acc::ie(s, v, p, sl, g)]; if (w <= 0) continue; num[size_t(g)] += A.e[Acc::ie(s, v, p, sl, g)] / w * w / sw * NE; den[size_t(g)] += w / sw * NE; }
                        for (int b = 0; b < NB; ++b) { const double w = A.nw[Acc::in(s, v, p, sl, b)]; if (w > 0) { nn[size_t(b)] += A.n[Acc::in(s, v, p, sl, b)] / w; nd[size_t(b)] += 1; } }
                        wsum += 1;
                        std::array<float, NE> es;
                        int first = -1;
                        for (int g = 0; g < NE; ++g) { const double w = A.ew[Acc::ie(s, v, p, sl, g)]; if (w > 0.05 * sw / NE) { es[size_t(g)] = float(A.e[Acc::ie(s, v, p, sl, g)] / w); if (first < 0) first = g; } else es[size_t(g)] = NAN; }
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
                    for (int g = 0; g < NE; ++g) sm[g] = (e[std::max(0, g - 1)] + 2 * e[g] + e[std::min(NE - 1, g + 1)]) / 4;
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
struct Vib { std::vector<double> rate, ext, extCv, rateCv, onset, am; };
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
                std::lock_guard<std::mutex> lk(mu);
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
    // ---- the vibrato, per type: the vibrato scales and the forte long tones
    std::printf("\n| type | vibrato runs | rate Hz | extent cents | extent CV cycle to cycle | rate CV | onset s | harmonic AM dB p-p (H1..10) | AM per 100 cents |\n|---|---|---|---|---|---|---|---|---|\n");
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
        std::printf("| %s | %zu | %.2f (SD %.2f) | %.0f (SD %.0f) | %.2f | %.3f | %.2f | %.1f | %.1f |\n", TYPE_NAME[t], V.rate.size(), mean(V.rate), sd(V.rate), mean(V.ext), sd(V.ext), mean(V.extCv), mean(V.rateCv), mean(V.onset), mean(V.am), mean(V.am) / mean(V.ext) * 100);
    }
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
// the voiced frames within 15 dB of the loudest, from t0 to t1
std::pair<double, double> hnrOf(const van::Analysis& A, double t0 = 0, double t1 = 1e9) {
    static const van::Bands B(44100);
    double pk = 0;
    for (const van::Frame& F : A.fr) if (F.voiced) pk = std::max(pk, F.rms);
    double sa = 0, sh = 0; int n = 0;
    for (const van::Frame& F : A.fr) {
        if (!F.voiced || F.t < t0 || F.t > t1 || F.rms < pk * 0.18 || F.h.empty()) continue;
        double hh = 0, nh = 0;
        for (size_t k = 0; k < F.h.size(); ++k) { const double f = double(k + 1) * F.f0; if (f >= 2000 && f < 8000) hh += std::norm(F.h[k]) / 2; }
        for (int b = 0; b < van::NB; ++b) { const double c = std::sqrt(B.lo[b] * B.hi[b]); if (c >= 2000 && c < 8000) nh += F.np[b]; }
        sa += F.hnr(); sh += van::db(hh) - van::db(nh); ++n;
    }
    return { n ? sa / n : NAN, n ? sh / n : NAN };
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
    // HNR by style: the singers' scales on AH (slow piano, straight, slow forte, breathy, belt), and the engines on AH at
    // each type's middle, read by the same analysis. Each cell: all bands / above 2 kHz
    std::printf("\n| type | voice | HNR pp | HNR mid | HNR ff | HNR breathy | HNR belt |\n|---|---|---|---|---|---|---|\n");
    for (int t = 0; t < NT; ++t) {
        static const char* const DIR[NS] = { "scales/slow_piano", "scales/straight", "scales/slow_forte", "scales/breathy", "scales/belt" };
        std::printf("| %s | singers |", TYPE_NAME[t]);
        for (int sl = 0; sl < NS; ++sl) {
            std::vector<std::string> files;
            for (int si = 0; si < NSG; ++si) if (SINGERS[si].type == t) for (const auto& f : listWavs(root + "/" + SINGERS[si].dir + "/" + DIR[sl])) if (f.find("_a.wav") != std::string::npos) files.push_back(f);
            std::vector<std::pair<double, double>> r(files.size(), { NAN, NAN });
            parallel(files.size(), [&](size_t i) { std::vector<float> x; double sr; if (van::readWav(files[i], x, sr)) r[i] = hnrOf(van::analyse(x, sr)); });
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
    // the harmonics' AM through a vibrato: each engine on AH at the type's middle, a vibrato of about the singers' extent
    std::printf("\n| type | engine | vibrato extent cents | rate Hz | harmonic AM dB p-p (H1..10) | AM per 100 cents |\n|---|---|---|---|---|---|\n");
    for (int t = 0; t < NT; ++t)
        for (int e : { int(SE_CUBE), int(SE_KLATT), int(SE_SUNG) }) {
            const double sr = 44100;
            Seg seg[1]; phoneme("AA", seg[0]); seg[0].dur = 1e6f;
            static Choir ch; ch = Choir();
            ChoirSetup su; su.voiceType = t; su.note = int(NODE0[t]) + 14;
            for (int& x : su.engines) x = e;
            ch.start(seg, 1, 0, false, su, sr);
            ChoirCtl c; c.hz = 440 * std::exp2((su.note - 69) / 12.0); c.len = Choir::lenOfType(t); c.cube = cube;
            c.vibDepth = 1.0f / voiceTypeInfo(t).vibDepth / 1.8f; c.vibDelay = 100;
            for (int& x : c.engines) x = e;
            std::vector<float> y(size_t(5 * sr));
            for (size_t i = 0; i < y.size(); i += 32) { ch.control(32, c); for (size_t q = i; q < std::min(y.size(), i + 32); ++q) { float L, R; ch.run(0, L, R); y[q] = 0.5f * (L + R); } }
            Vib V; std::mutex vm;
            vibratoOfX(y, sr, V, vm);
            auto mean = [](const std::vector<double>& v) { double s = 0; for (double x : v) s += x; return v.empty() ? NAN : s / double(v.size()); };
            std::printf("| %s | %s | %.0f | %.2f | %.1f | %.1f |\n", TYPE_NAME[t], e == SE_CUBE ? "CUBE" : e == SE_KLATT ? "KLATT" : "SUNG", mean(V.ext), mean(V.rate), mean(V.am), mean(V.am) / mean(V.ext) * 100);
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
    std::vector<double> sl = lv, sn = nz;
    std::sort(sl.begin(), sl.end()); std::sort(sn.begin(), sn.end());
    const double floorL = sl[N / 20], floorN = sn[N / 20];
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
        // (a rest before: 120 ms unvoiced and quiet)
        bool restBefore = a >= 24, restAfter = b + 24 < N;
        for (size_t q = a >= 24 ? a - 24 : 0; q < a; ++q) if (F[q].voiced || lv[q] > Ls - 25) { restBefore = false; break; }
        for (size_t q = b + 6; q < std::min(N, b + 30); ++q) if (F[q].voiced || lv[q] > Ls - 25) { restAfter = false; break; }
        if (!legatoOnly && restBefore) {
            // the rise, on the level (voiced or not)
            size_t t20 = a, t3 = a;
            for (size_t q = a >= 40 ? a - 40 : 0; q < b; ++q) if (lv[q] > Ls - 20) { t20 = q; break; }
            for (size_t q = t20; q < b; ++q) if (lv[q] > Ls - 3) { t3 = q; break; }
            L.rise.push_back((double(t3) - double(t20)) * van::HOP_S * 1000);
            // the breath before: noise over the floor, the voice not yet in
            size_t q = a; double bd = 0; int bn = 0;
            while (q > 0 && !F[q - 1].voiced && nz[q - 1] > floorN + 10 && a - q < 80) { --q; bd += nz[q]; ++bn; }
            L.breathMs.push_back(double(a - q) * van::HOP_S * 1000);
            if (bn) L.breathDb.push_back(bd / bn - 10 * std::log10(std::pow(10.0, Ls / 10)) - 0); // (dB re the note's level, as power)
            // the pitch at the start, and its settling
            double c0 = 0; int nc = 0;
            for (size_t r = a; r < std::min(b, a + 6); ++r) { c0 += 1200 * std::log2(F[r].f0 / f0s); ++nc; }
            L.scoop.push_back(nc ? c0 / nc : 0);
            size_t st = a;
            for (size_t r = a; r < b; ++r) { bool ok = true; for (size_t u = r; u < std::min(b, r + 6); ++u) if (std::fabs(1200 * std::log2(F[u].f0 / f0s)) > 15) { ok = false; break; } if (ok) { st = r; break; } }
            L.settle.push_back(double(st - a) * van::HOP_S * 1000);
            double h0 = 0, hs = 0; int n0 = 0, ns = 0;
            for (size_t r = a; r < std::min(b, a + 6); ++r) { h0 += F[r].hnr(); ++n0; }
            for (size_t r = a + (b - a) * 3 / 10; r < a + (b - a) * 7 / 10; ++r) { hs += F[r].hnr(); ++ns; }
            if (n0 && ns) L.hnr0.push_back(h0 / n0 - hs / ns);
        }
        if (!legatoOnly && restAfter) {
            size_t t3 = b, t20 = b;
            for (size_t q = b; q-- > a;) if (lv[q] > Ls - 3) { t3 = q; break; }
            for (size_t q = t3; q < std::min(N, b + 40); ++q) if (lv[q] < Ls - 20) { t20 = q; break; }
            L.fall.push_back((double(t20) - double(t3)) * van::HOP_S * 1000);
            double c1 = 0; int nc = 0;
            for (size_t r = b >= 10 ? b - 10 : a; r < b; ++r) { c1 += 1200 * std::log2(F[r].f0 / f0s); ++nc; }
            L.drop.push_back(nc ? c1 / nc : 0);
            size_t q = b;
            while (q < N && !F[q].voiced && nz[q] > floorN + 10 && q - b < 80) ++q;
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
            if (started && !rel) { // (the legato line in the note's middle: steps each 300 ms)
                const int st = int((double(i - on) / sr - 0.5) / 0.3);
                if (st >= 0 && st < 5) { const int nn = su.note + line[st]; const double hz = 440 * std::exp2((nn - 69) / 12.0); if (std::fabs(hz - c.hz) > 0.01) { c.hz = hz; ChoirSetup s2 = su; s2.note = nn; ch.start(seg, 1, 0, false, s2, sr); } }
            }
            if (started) ch.control(32, c);
            for (size_t q = i; q < std::min(y.size(), i + 32); ++q) { float L = 0, R = 0; if (started) ch.run(0, L, R); y[q] = 0.5f * (L + R); }
        }
        onsetsOf(y, sr, O, mu);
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
    for (int t = 0; t < NT; ++t) {
        for (int sl = 0; sl < 5; ++sl) {
            std::vector<std::string> files;
            for (int si = 0; si < NSG; ++si) {
                if (SINGERS[si].type != t) continue;
                if (sl < 3) { for (const char* d : DIRS[sl]) if (*d) for (const auto& f : listWavs(root + "/" + SINGERS[si].dir + "/" + d)) files.push_back(f); }
                else for (const auto& f : listWavs(root + "/" + SINGERS[si].dir + "/" + SDIR[sl - 3])) files.push_back(f);
            }
            OnsetStats O; std::mutex mu;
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

int main(int argc, char** argv) {
    if (argc >= 3 && std::string(argv[1]) == "onsets") return onsets(argv[2], argc > 3 ? argv[3] : "ui");
    if (argc >= 3 && std::string(argv[1]) == "eval") return eval(argv[2], argc > 3 ? argv[3] : "ui");
    if (argc >= 3 && std::string(argv[1]) == "fit") return fit(argv[2], argc > 3 ? argv[3] : "src/stellate88/SungData.h");
    std::fprintf(stderr, "s88voicefit fit <vocalset/FULL> [out.h]\n");
    return 2;
}

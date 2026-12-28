// The genre evaluation's ears (docs/STELLATE88.md 25): every song of a corpus (node tools/genre_eval_corpus.js DIR)
// SMART MIXed as BUILD does (its corpus entry's options), played from its first section after the intro for SECONDS,
// and measured: the master (loudness, crest, PLR, width, the low end's mono, density, brightness, onsets a beat, the
// share under 100 Hz) and each track at its strip (loudness, crest, brightness, flatness, a distortion index; a singer's
// F0 and roughness). A second pass with the master's dynamics off gives the reverbs' share: the wet (the master less
// the dry tracks) against the dry, and the wet's decay where the dry stops.
// (a corpus entry with "mixed": 1 is played as it is, with no SMART MIX)
//   build/s88genreeval DIR [ui] [--jobs N] [--seconds 40] [--wav NAME,NAME..] [--wavdir D]
// Writes DIR/measures.jsonl (a line a song). tools/genre_eval.js scores it.
#include "../src/stellate88/SmartMix.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Fx.h"
#include "../tests/Loudness.h"
#include <algorithm>
#include <atomic>
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <functional>
#include <mutex>
#include <numeric>
#include <set>
#include <sstream>
#include <string>
#include <pthread.h>
#include <thread>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 512;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
std::string lib, wav, tj, tw;
std::unique_ptr<Studio> fresh() {
    auto st = std::make_unique<Studio>();
    st->loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
    st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st->prepare(SR, BLOCK);
    return st;
}
double db10(double x) { return x > 1e-20 ? 10 * std::log10(x) : -200; }
double pct(std::vector<double> v, double p) {
    if (v.empty()) return 0;
    std::sort(v.begin(), v.end());
    return v[std::min(v.size() - 1, size_t(p / 100 * double(v.size() - 1) + 0.5))];
}
// SMART MIX's ops on the song's JSON (set only: tracks[t].level, mix.gain, fx[k].ret, lanes)
void applyOps(Json& doc, const Json& ops) {
    for (const auto& op : ops.items()) {
        if (op["op"].str("") != "set") continue;
        const Json& path = op["path"];
        Json* at = &doc;
        for (size_t i = 0; at && i + 1 < path.size(); ++i) {
            if (path[i].isString()) at = at->find(path[i].str());
            else at = (at->isArray() && size_t(path[i].integer()) < at->size()) ? &at->at(size_t(path[i].integer())) : nullptr;
        }
        if (!at) continue;
        const Json& last = path[path.size() - 1];
        if (last.isString()) at->set(last.str(), op["value"]);
        else if (at->isArray() && size_t(last.integer()) < at->size()) at->at(size_t(last.integer())) = op["value"];
    }
}
struct Render { std::vector<float> L, R; std::vector<std::vector<float>> tl, tr; };
Render play(const Json& doc, int startBar, double secs) {
    auto st = fresh();
    st->setSong(doc);
    Engine& e = st->engine();
    const int nt = int(doc["tracks"].size());
    Render r;
    r.tl.resize(size_t(nt)); r.tr.resize(size_t(nt));
    std::vector<float> L(BLOCK), R(BLOCK);
    std::vector<std::vector<float>> to(size_t(2 * numTracks), std::vector<float>(BLOCK));
    float* outs[2 * numTracks];
    for (int k = 0; k < 2 * numTracks; ++k) outs[k] = to[size_t(k)].data();
    e.process(L.data(), R.data(), outs, BLOCK);
    st->setTransport(1, 0, 0, -1);
    if (startBar > 0) { Command c { Command::Locate }; c.a = startBar; st->command(c); }
    st->command({ Command::Play });
    const int nb = int(secs * SR / BLOCK);
    r.L.reserve(size_t(nb * BLOCK)); r.R.reserve(size_t(nb * BLOCK));
    for (int b = 0; b < nb; ++b) {
        e.process(L.data(), R.data(), outs, BLOCK);
        r.L.insert(r.L.end(), L.begin(), L.end()); r.R.insert(r.R.end(), R.begin(), R.end());
        for (int t = 0; t < nt && t < numTracks; ++t) {
            r.tl[size_t(t)].insert(r.tl[size_t(t)].end(), to[size_t(2 * t)].begin(), to[size_t(2 * t)].end());
            r.tr[size_t(t)].insert(r.tr[size_t(t)].end(), to[size_t(2 * t + 1)].begin(), to[size_t(2 * t + 1)].end());
        }
    }
    return r;
}
// the spectrum, frame by frame (2048 at 48 kHz, hop 1024, Hann): power per bin
constexpr size_t NF = 2048, HOP = 1024;
struct Spec { std::vector<std::vector<float>> p; std::vector<double> e; };
Spec spectra(const std::vector<float>& x) {
    Spec s;
    std::vector<double> win(NF);
    for (size_t i = 0; i < NF; ++i) win[i] = 0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(NF));
    std::vector<std::complex<double>> a(NF);
    for (size_t at = 0; at + NF <= x.size(); at += HOP) {
        for (size_t i = 0; i < NF; ++i) a[i] = x[at + i] * win[i];
        meas::fft(a);
        std::vector<float> p(NF / 2);
        double e = 0;
        for (size_t k = 0; k < NF / 2; ++k) { p[k] = float(std::norm(a[k])); e += p[k]; }
        s.p.push_back(std::move(p));
        s.e.push_back(e);
    }
    return s;
}
const double BIN = SR / double(NF);
// brightness, flatness (100 Hz..8 kHz), the share above 2.5 kHz, energy-weighted over the frames that sound
struct Tone { double centroid = 0, flatness = 0, hi = 0, low100 = 0; };
Tone tone(const Spec& s) {
    Tone t;
    if (s.e.empty()) return t;
    const double top = *std::max_element(s.e.begin(), s.e.end());
    double w = 0, eAll = 0, eLow = 0;
    const size_t k0 = size_t(100 / BIN), k1 = size_t(8000 / BIN), k25 = size_t(2500 / BIN), k100 = size_t(100 / BIN);
    for (size_t f = 0; f < s.p.size(); ++f) {
        if (s.e[f] < top * 1e-4) continue; // (40 dB under the loudest frame: silence)
        const auto& p = s.p[f];
        double num = 0, den = 0, lg = 0, ar = 0, hi = 0, lo = 0;
        for (size_t k = 1; k < p.size(); ++k) { num += k * BIN * p[k]; den += p[k]; if (k >= k25) hi += p[k]; if (k < k100) lo += p[k]; }
        for (size_t k = k0; k < k1; ++k) { lg += std::log(p[k] + 1e-12); ar += p[k]; }
        const double n = double(k1 - k0), fl = std::exp(lg / n) / (ar / n + 1e-12);
        const double ww = s.e[f];
        t.centroid += ww * (den > 0 ? num / den : 0); t.flatness += ww * fl; t.hi += ww * (den > 0 ? hi / den : 0);
        w += ww; eAll += den; eLow += lo;
    }
    if (w > 0) { t.centroid /= w; t.flatness /= w; t.hi /= w; }
    t.low100 = eAll > 0 ? eLow / eAll : 0;
    return t;
}
// onsets: the spectral flux (log magnitude, half-wave) over a moving median, at least 60 ms apart
double onsets(const Spec& s) {
    const size_t n = s.p.size();
    if (n < 3) return 0;
    std::vector<double> flux(n, 0);
    for (size_t f = 1; f < n; ++f) {
        double d = 0;
        for (size_t k = 2; k < NF / 2; k += 1) { const double a = std::log1p(1e4 * s.p[f][k] / NF), b = std::log1p(1e4 * s.p[f - 1][k] / NF); if (a > b) d += a - b; }
        flux[f] = d;
    }
    const double mx = *std::max_element(flux.begin(), flux.end());
    int cnt = 0; size_t last = 0;
    for (size_t f = 1; f + 1 < n; ++f) {
        std::vector<double> win;
        for (size_t j = f > 8 ? f - 8 : 0; j < std::min(n, f + 9); ++j) win.push_back(flux[j]);
        const double med = pct(win, 50);
        if (flux[f] > flux[f - 1] && flux[f] >= flux[f + 1] && flux[f] > med * 1.5 + 0.05 * mx && (cnt == 0 || f - last >= 3)) { ++cnt; last = f; }
    }
    return cnt;
}
// short-term crest: the median over 400 ms windows that sound of peak over RMS, dB
double crestST(const std::vector<float>& L, const std::vector<float>& R) {
    const size_t W = size_t(0.4 * SR);
    std::vector<double> rms, cr;
    std::vector<std::pair<double, double>> w;
    for (size_t at = 0; at + W <= L.size(); at += W) {
        double s = 0, pk = 0;
        for (size_t i = at; i < at + W; ++i) { const double m = 0.5 * (L[i] + R[i]); s += m * m; pk = std::max(pk, std::fabs(m)); }
        w.push_back({ s / double(W), pk });
    }
    double top = 0;
    for (auto& x : w) top = std::max(top, x.first);
    for (auto& x : w) if (x.first > top * 1e-3 && x.first > 1e-12) cr.push_back(20 * std::log10(x.second / std::sqrt(x.first)));
    return cr.empty() ? 0 : pct(cr, 50);
}
// a singer's F0 (YIN on a 12 kHz mono copy, 40 ms frames) and roughness (the aperiodicity where it sings)
struct Pitch { double f0 = 0, lo = 0, hi = 0, rough = 0; int frames = 0; };
Pitch pitch(const std::vector<float>& L, const std::vector<float>& R) {
    Pitch out;
    std::vector<float> x;
    meas::Bq a = meas::Bq::lp(4000, 0.7071, SR), b = meas::Bq::lp(4000, 0.7071, SR);
    for (size_t i = 0; i < L.size(); ++i) { const double y = b.run(a.run(0.5 * (L[i] + R[i]))); if (i % 4 == 0) x.push_back(float(y)); }
    const double sr = SR / 4;
    const size_t W = 480, H = 240, tmin = size_t(sr / 1000), tmax = size_t(sr / 55);
    std::vector<double> en;
    for (size_t at = 0; at + W + tmax < x.size(); at += H) { double s = 0; for (size_t i = at; i < at + W; ++i) s += double(x[i]) * x[i]; en.push_back(s); }
    if (en.empty()) return out;
    const double top = pct(en, 95);
    std::vector<double> f0s, aps;
    std::vector<double> d(tmax + 1);
    size_t fi = 0;
    for (size_t at = 0; at + W + tmax < x.size(); at += H, ++fi) {
        if (en[fi] < top * 0.03) continue; // (15 dB under its loud frames: not singing)
        d[0] = 1;
        double run = 0;
        for (size_t t = 1; t <= tmax; ++t) {
            double s = 0;
            for (size_t i = at; i < at + W; ++i) { const double q = double(x[i]) - x[i + t]; s += q * q; }
            run += s;
            d[t] = run > 0 ? s * double(t) / run : 1;
        }
        size_t best = 0;
        for (size_t t = tmin; t < tmax; ++t) if (d[t] < 0.2 && d[t] <= d[t + 1]) { best = t; break; }
        if (!best) { best = size_t(std::min_element(d.begin() + long(tmin), d.end()) - d.begin()); }
        aps.push_back(d[best]);
        if (d[best] < 0.35) f0s.push_back(sr / double(best));
    }
    out.frames = int(f0s.size());
    if (!f0s.empty()) { out.f0 = pct(f0s, 50); out.lo = pct(f0s, 10); out.hi = pct(f0s, 90); }
    out.rough = aps.empty() ? 0 : pct(aps, 50);
    return out;
}
double corr(const std::vector<float>& L, const std::vector<float>& R, double lowHz) {
    double sl = 0, sr = 0, slr = 0;
    meas::Bq a = meas::Bq::lp(lowHz > 0 ? lowHz : 20000, 0.7071, SR), b = a, c = a, d = a;
    for (size_t i = 0; i < L.size(); ++i) {
        double l = L[i], r = R[i];
        if (lowHz > 0) { l = b.run(a.run(l)); r = d.run(c.run(r)); }
        sl += l * l; sr += r * r; slr += l * r;
    }
    return sl > 0 && sr > 0 ? slr / std::sqrt(sl * sr) : 1;
}
// the reverbs' share and decay: wet = master less the dry tracks (the master's dynamics off: it is a sum then, the
// limiter's lookahead late: Master.h latency(), 63 samples at 48 kHz)
struct Wet { double drr = 60; };
constexpr int LAT = 63;
Wet wetOf(const Render& r, double masterGain) {
    Wet w;
    const size_t n = r.L.size(), F = size_t(0.01 * SR), nf = n > size_t(LAT) ? (n - LAT) / F : 0;
    double Ed = 0, Ew = 0;
    for (size_t i = 0; i < nf * F; ++i) {
        double dl = 0, dr = 0;
        for (size_t t = 0; t < r.tl.size(); ++t) { dl += r.tl[t][i]; dr += r.tr[t][i]; }
        dl *= masterGain; dr *= masterGain;
        const double wl = r.L[i + LAT] - dl, wr = r.R[i + LAT] - dr;
        Ed += dl * dl + dr * dr; Ew += wl * wl + wr * wr;
    }
    w.drr = std::min(40.0, db10(Ed) - db10(Ew));
    return w;
}
// a send effect's tail, measured: an impulse through the slot as the song sets it (its DSP, FxSlotProc), the decay of
// its energy (the backward integral of the decay) from -5 to -25 dB, times three: T60, s. 0: no tail
thread_local double slotGain = 0;
double slotT60(const FxSlot& slot, double bpm) {
    slotGain = -200;
    if (slot.type == FX_OFF) return 0;
    FxSlotProc fx;
    fx.prepare(SR);
    fx.set(slot, bpm);
    const int N = int(SR * 10);
    std::vector<float> inL(BLOCK, 0.f), inR(BLOCK, 0.f), oL(BLOCK), oR(BLOCK);
    std::vector<double> e;
    e.reserve(size_t(N));
    double pos = 0;
    const double inc = bpm / 60 * 4 / SR * BLOCK;
    for (int b = 0; b * BLOCK < N; ++b) {
        std::fill(inL.begin(), inL.end(), 0.f); std::fill(inR.begin(), inR.end(), 0.f);
        if (b == 0) { inL[0] = 1; inR[0] = 1; }
        fx.set(slot, bpm);
        fx.setClock(pos, inc / BLOCK);
        pos += inc;
        fx.process(inL.data(), inR.data(), oL.data(), oR.data(), BLOCK);
        for (int i = 0; i < BLOCK; ++i) e.push_back(double(oL[size_t(i)]) * oL[size_t(i)] + double(oR[size_t(i)]) * oR[size_t(i)]);
    }
    std::vector<double> edc(e.size() + 1, 0);
    for (size_t i = e.size(); i-- > 0;) edc[i] = edc[i + 1] + e[i];
    slotGain = db10(edc[0] / 2);
    if (edc[0] <= 1e-20) return 0;
    long t5 = -1, t25 = -1;
    for (size_t i = 0; i < e.size(); ++i) {
        const double d = db10(edc[i] / edc[0]);
        if (t5 < 0 && d <= -5) t5 = long(i);
        if (d <= -25) { t25 = long(i); break; }
    }
    if (t5 < 0) return 0;
    if (t25 < 0) return 10;
    return std::min(10.0, 3.0 * double(t25 - t5) / SR);
}
std::string num(double x, int dp = 3) { char b[64]; std::snprintf(b, sizeof b, "%.*f", dp, std::isfinite(x) ? x : 0.0); return b; }
void writeWav(const std::string& path, const std::vector<float>& L, const std::vector<float>& R) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t n = uint32_t(L.size());
    f.write("RIFF", 4); u32(36 + n * 4); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(2); u32(uint32_t(SR)); u32(uint32_t(SR) * 4); u16(4); u16(16);
    f.write("data", 4); u32(n * 4);
    for (uint32_t i = 0; i < n; ++i) { u16(uint16_t(int16_t(std::lround(std::clamp(L[i], -1.f, 1.f) * 32767)))); u16(uint16_t(int16_t(std::lround(std::clamp(R[i], -1.f, 1.f) * 32767)))); }
}
} // namespace

int main(int argc, char** argv) {
    if (argc < 2) { std::printf("usage: s88genreeval DIR [ui] [--jobs N] [--seconds 40] [--wav NAME,..] [--wavdir D]\n"); return 1; }
    const std::string dir = argv[1];
    std::string ui = "ui", wavdir = dir + "/wav";
    std::set<std::string> wavs;
    double secs = 40;
    int jobs = std::max(1u, std::thread::hardware_concurrency() - 2);
    for (int i = 2; i < argc; ++i) {
        if (!std::strcmp(argv[i], "--jobs") && i + 1 < argc) jobs = std::atoi(argv[++i]);
        else if (!std::strcmp(argv[i], "--seconds") && i + 1 < argc) secs = std::atof(argv[++i]);
        else if (!std::strcmp(argv[i], "--wavdir") && i + 1 < argc) wavdir = argv[++i];
        else if (!std::strcmp(argv[i], "--wav") && i + 1 < argc) { std::string s = argv[++i]; for (size_t a = 0, b; a <= s.size(); a = b + 1) { b = s.find(',', a); if (b == std::string::npos) b = s.size(); wavs.insert(s.substr(a, b - a)); } }
        else if (argv[i][0] != '-') ui = argv[i];
    }
    // --fxgrid: each room's and echo's impulse response energy (dB) and T60 against its first parameter (SMART MIX's space table)
    for (int i = 2; i < argc; ++i) if (!std::strcmp(argv[i], "--fxgrid")) {
        for (int ty = 1; ty < FX_COUNT; ++ty) {
            std::printf("%-10s", FX_NAMES[ty]);
            for (int p0 = 0; p0 <= 100; p0 += 10) { FxSlot sl; sl.type = ty; sl.p[0] = float(p0); sl.sync = 0; const double t = slotT60(sl, 120); std::printf(" %5.1f/%4.1f", slotGain, t); }
            std::printf("\n");
        }
        return 0;
    }
    lib = readFile(ui + "/samples.json"); wav = readFile(ui + "/samples.wav"); tj = readFile(ui + "/tables.json"); tw = readFile(ui + "/tables.wav");
    bool ok = false;
    const Json corpus = Json::parse(readFile(dir + "/corpus.json"), &ok);
    if (!ok || !corpus.isArray()) { std::printf("no %s/corpus.json (node tools/genre_eval_corpus.js %s)\n", dir.c_str(), dir.c_str()); return 1; }
    std::vector<std::string> lines(corpus.size());
    std::atomic<size_t> next { 0 };
    std::atomic<int> done { 0 };
    std::mutex mu;
    auto work = [&] {
        for (size_t i; (i = next++) < corpus.size();) {
            const Json& c = corpus[i];
            Json smartReport;
            const std::string file = c["file"].str("");
            Json doc = Json::parse(readFile(dir + "/songs/" + file), &ok);
            if (!ok) continue;
            // SMART MIX as BUILD runs it (the engine's own song: the model as it parses). "mixed": the song has its mix already
            // (a console's: tools/console_lab.mjs)
            if (!c["mixed"].integer(0)) {
                auto st = fresh();
                st->setSong(doc);
                Song song = songFromJson(st->song());
                resolveSamples(song, st->bank());
                const Json r = smart::smartMix(song, st->song(), c["smart"].isObject() ? c["smart"] : Json::object());
                doc = st->song();
                applyOps(doc, r["ops"]);
                smartReport = r["report"];
            }
            const int start = c["startBar"].integer(0);
            const Json smartRep = smartReport;
            const Render A = play(doc, start, secs);
            // the dry/wet pass: the master's dynamics and colour off
            Json lin = doc;
            Json mix = doc["mix"].isObject() ? doc["mix"] : Json::object();
            for (const char* k : { "glue", "tape", "limiter", "monoBass", "dither", "comp" }) mix.set(k, Json(0));
            mix.set("bits", Json(24));
            lin.set("mix", mix);
            if (std::getenv("S88_GE_DRYTEST")) { Json* trs = lin.find("tracks"); for (size_t t = 0; trs && t < trs->size(); ++t) trs->at(t).set("sends", Json::parse("[0,0,0]", &ok)); }
            const Render C = play(lin, start, std::min(secs, 30.0));
            const double mg = doc["master"].num(85) / 100 * 1.3 * std::pow(10.0, doc["mix"]["gain"].num(0) / 20);
            // master
            std::vector<float> mid(A.L.size());
            for (size_t k = 0; k < mid.size(); ++k) mid[k] = 0.5f * (A.L[k] + A.R[k]);
            const Spec S = spectra(mid);
            const Tone T = tone(S);
            const auto lu = meas::loudness(A.L, A.R, SR);
            double pk = 0, ms = 0, sE = 0, mE = 0;
            for (size_t k = 0; k < A.L.size(); ++k) {
                pk = std::max(pk, double(std::max(std::fabs(A.L[k]), std::fabs(A.R[k]))));
                ms += 0.5 * (double(A.L[k]) * A.L[k] + double(A.R[k]) * A.R[k]);
                const double m = 0.5 * (A.L[k] + A.R[k]), s = 0.5 * (A.L[k] - A.R[k]);
                mE += m * m; sE += s * s;
            }
            ms /= double(std::max<size_t>(1, A.L.size()));
            const double peakDb = pk > 0 ? 20 * std::log10(pk) : -200, rmsDb = db10(ms);
            // the loudness range over 3 s windows (P95 - P10 of the short-term, gated -70 and 20 under)
            std::vector<double> st3;
            {
                const size_t W = size_t(3 * SR), H = size_t(SR);
                for (size_t at = 0; at + W <= A.L.size(); at += H) {
                    std::vector<float> l(A.L.begin() + long(at), A.L.begin() + long(at + W)), r(A.R.begin() + long(at), A.R.begin() + long(at + W));
                    const double v = meas::loudness(l, r, SR).integrated;
                    if (v > -70) st3.push_back(v);
                }
            }
            const double lra = st3.size() > 2 ? pct(st3, 95) - pct(st3, 10) : 0;
            const Wet W = wetOf(C, mg);
            const double beats = secs * c["bpm"].num(120) / 60;
            // the space's decay: each bus's effects' tails, weighted by the wet energy it carries (the tracks' energy x send^2 x level^2)
            double t60w = 0, t60e = 0;
            std::string slots;
            {
                Song sg;
                { auto st = fresh(); st->setSong(doc); sg = songFromJson(st->song()); }
                for (int k = 0; k < sg.nBuses; ++k) for (const InsertSlot& is : sg.buses[size_t(k)].inserts) {
                    FxSlot sl;
                    sl.type = is.on ? insertSendFx(is.type) : FX_OFF;
                    if (sl.type == FX_OFF) continue;
                    for (int q = 0; q < 4; ++q) sl.p[q] = is.p[q];
                    if (is.sync > 0) { // (an echo's P1 is its division then, as the engine reads it: Insert.cpp)
                        const bool echo = sl.type == FX_ECHO || sl.type == FX_PINGPONG || sl.type == FX_TAPE;
                        sl.sync = 1; sl.div = echo ? std::clamp(int(std::lround(is.p[0])), 0, numEchoSync - 1) : is.div;
                        if (echo) sl.p[0] = 50;
                    }
                    double wk = 0;
                    for (size_t t = 0; t < A.tl.size() && int(t) < sg.nTracks; ++t) {
                        double et = 0;
                        for (size_t q = 0; q < A.tl[t].size(); q += 4) et += double(A.tl[t][q]) * A.tl[t][q] + double(A.tr[t][q]) * A.tr[t][q];
                        wk += et * std::pow(sg.tracks[t].sends[k] / 100.0, 2);
                    }
                    wk *= std::pow(sg.buses[size_t(k)].level / 100.0 * 1.4, 2);
                    if (wk <= 0) continue;
                    const double tt = slotT60(sl, c["bpm"].num(120));
                    t60w += wk * tt; t60e += wk;
                    slots += (slots.empty() ? "" : ",") + std::string("{\"k\":") + std::to_string(k) + ",\"type\":\"" + FX_NAMES[sl.type] + "\",\"t60\":" + num(tt, 2) + ",\"gain\":" + num(slotGain, 2) + ",\"share\":" + num(wk, 6) + "}";
                }
            }
            const double t60 = t60e > 0 ? t60w / t60e : 0;
            std::ostringstream o;
            o << "{\"file\":\"" << file << "\",\"genre\":" << Json(c["genre"].str("")).dump() << ",\"seed\":" << c["seed"].integer(0)
              << ",\"master\":{\"lufs\":" << num(lu.integrated, 2) << ",\"peak\":" << num(peakDb, 2) << ",\"crest\":" << num(peakDb - rmsDb, 2)
              << ",\"plr\":" << num(peakDb - lu.integrated, 2) << ",\"lra\":" << num(lra, 2) << ",\"corr\":" << num(corr(A.L, A.R, 0), 3)
              << ",\"lowCorr\":" << num(corr(A.L, A.R, 120), 3) << ",\"side\":" << num(db10(sE) - db10(mE), 2)
              << ",\"centroid\":" << num(T.centroid, 0) << ",\"flatness\":" << num(T.flatness, 4) << ",\"hi\":" << num(T.hi, 4)
              << ",\"low100\":" << num(db10(T.low100), 2) << ",\"onsetsPerBeat\":" << num(onsets(S) / beats, 3)
              << ",\"crestST\":" << num(crestST(A.L, A.R), 2)
              << ",\"drr\":" << num(W.drr, 2) << ",\"t60\":" << num(t60, 2) << ",\"slots\":[" << slots << "]},\"smart\":{\"space\":" << (smartRep["space"].isObject() ? smartRep["space"].dump() : std::string("null")) << ",\"master\":" << smartRep["master"].dump() << "},\"tracks\":[";
            double allE = 0;
            for (size_t t = 0; t < A.tl.size(); ++t) for (size_t k = 0; k < A.tl[t].size(); ++k) allE += 0.5 * (double(A.tl[t][k]) * A.tl[t][k] + double(A.tr[t][k]) * A.tr[t][k]);
            allE /= double(std::max<size_t>(1, A.L.size()));
            for (size_t t = 0; t < A.tl.size(); ++t) {
                const auto& tl = A.tl[t]; const auto& tr = A.tr[t];
                std::vector<float> m(tl.size());
                double e = 0;
                for (size_t k = 0; k < m.size(); ++k) { m[k] = 0.5f * (tl[k] + tr[k]); e += 0.5 * (double(tl[k]) * tl[k] + double(tr[k]) * tr[k]); }
                e /= double(std::max<size_t>(1, m.size()));
                const Json& meta = c["tracks"][t];
                o << (t ? "," : "") << "{\"t\":" << t << ",\"role\":\"" << meta["role"].str("") << "\",\"sound\":" << Json(meta["sound"].str("")).dump();
                if (e < 1e-10) { o << ",\"silent\":true}"; continue; }
                const Spec ts = spectra(m);
                const Tone tt = tone(ts);
                const auto tlu = meas::loudness(tl, tr, SR);
                o << ",\"lufs\":" << num(tlu.integrated, 2) << ",\"rel\":" << num(db10(e) - db10(allE), 2) << ",\"crest\":" << num(crestST(tl, tr), 2)
                  << ",\"centroid\":" << num(tt.centroid, 0) << ",\"flatness\":" << num(tt.flatness, 4) << ",\"hi\":" << num(tt.hi, 4)
                  << ",\"low100\":" << num(db10(tt.low100), 2) << ",\"corr\":" << num(corr(tl, tr, 0), 3);
                if (meta["voice"].isNumber() && meta["voice"].num() != 0) {
                    const Pitch p = pitch(tl, tr);
                    o << ",\"f0\":" << num(p.f0, 1) << ",\"f0lo\":" << num(p.lo, 1) << ",\"f0hi\":" << num(p.hi, 1) << ",\"rough\":" << num(p.rough, 3) << ",\"f0frames\":" << p.frames;
                }
                o << "}";
            }
            o << "]}";
            lines[i] = o.str();
            const std::string base = file.substr(0, file.size() - 5);
            if (wavs.count(c["genre"].str("")) || wavs.count(base)) writeWav(wavdir + "/" + base + ".wav", A.L, A.R);
            std::lock_guard<std::mutex> l(mu);
            std::fprintf(stderr, "\r  %d / %zu  %-40s", ++done, corpus.size(), file.c_str());
        }
    };
    if (!wavs.empty()) std::system(("mkdir -p '" + wavdir + "'").c_str());
    // (a stack of 64 MB each: an engine is too large for the half megabyte macOS gives a thread)
    std::vector<pthread_t> th(size_t(std::max(1, jobs)));
    std::function<void()> job = work;
    pthread_attr_t attr;
    pthread_attr_init(&attr);
    pthread_attr_setstacksize(&attr, size_t(64) << 20);
    for (auto& x : th) if (pthread_create(&x, &attr, [](void* p) -> void* { (*static_cast<std::function<void()>*>(p))(); return nullptr; }, &job)) { std::printf("no thread\n"); return 1; }
    for (auto& x : th) pthread_join(x, nullptr);
    std::ofstream f(dir + "/measures.jsonl");
    for (const auto& s : lines) if (!s.empty()) f << s << "\n";
    std::fprintf(stderr, "\n%s/measures.jsonl: %d songs\n", dir.c_str(), done.load());
    return 0;
}

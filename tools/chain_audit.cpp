// The signal chain, audited (docs/SIGNAL-CHAIN.md): known signals through the real engine and its stages, each check a
// number against a limit, printed with how far inside or outside it is. No song, no ear, no clock: the same answer on
// any machine, so it is run again after any change to the audio path.
//   cmake --build build --target s88chain && build/s88chain [--only PART] [--json FILE]
// PART matches the start of a check's name (clean, pdc, meter, limiter, eq, alias, dyn, move, heal, read, verb, dither).
// A check is one of two kinds. ERR: an error if it misses; the clean path must hold it, and any miss makes the exit
// code 1. COLOUR: a stage that is meant to be heard, measured while it is on, against a limit of taste
// (docs/SIGNAL-CHAIN.md says where each comes from); a miss is printed and does not fail the run.
// tools/chain-mutants.mjs breaks the engine on purpose, stage by stage, and proves the checks see it.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/Master.h"
#include "../src/stellate88/ConsoleColor.h"
#include "../src/stellate88/Mix.h"
#include "../src/stellate88/Antialias.h"
#include "../tests/Loudness.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <limits>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double TAU = 2 * M_PI;
using Vec = std::vector<float>;
struct Sig { Vec L, R; size_t size() const { return L.size(); } };

// ================================================================ the report
enum Kind { ERR, COLOUR };
struct Row { std::string name, unit, what; double value, limit; bool below; Kind kind; };
std::vector<Row> rows;
std::string only;
bool wants(const std::string& part) { return only.empty() || part.compare(0, std::min(part.size(), only.size()), only, 0, std::min(part.size(), only.size())) == 0; }
int misses = 0;
void row(const std::string& name, double v, double limit, bool below, const char* unit, const std::string& what, Kind kind = ERR) {
    if (!only.empty() && name.compare(0, only.size(), only) != 0) return;
    const bool ok = std::isfinite(v) && (below ? v <= limit : v >= limit);
    if (!ok && kind == ERR) ++misses;
    std::printf("%s %-24s %9.2f %-5s %s %8.2f  %+8.2f  %s\n", ok ? "pass  " : kind == ERR ? "MISS  " : "colour", name.c_str(), v, unit, below ? "<=" : ">=", limit, below ? limit - v : v - limit, what.c_str());
    std::fflush(stdout);
    rows.push_back({ name, unit, what, v, limit, below, kind });
}
void atMost(const std::string& n, double v, double lim, const char* u, const std::string& w, Kind k = ERR) { row(n, v, lim, true, u, w, k); }
void atLeast(const std::string& n, double v, double lim, const char* u, const std::string& w, Kind k = ERR) { row(n, v, lim, false, u, w, k); }

// ================================================================ signals and measures
double dB(double x) { return 20 * std::log10(std::max(x, 1e-15)); }
double rms(const Vec& x, size_t a = 0, size_t b = ~size_t(0)) {
    b = std::min(b, x.size());
    double s = 0;
    for (size_t i = a; i < b; ++i) s += double(x[i]) * x[i];
    return b > a ? std::sqrt(s / double(b - a)) : 0;
}
Vec sine(size_t n, double hz, double sr, double amp, double ph = 0) { Vec x(n); for (size_t i = 0; i < n; ++i) x[i] = float(amp * std::sin(TAU * hz * double(i) / sr + ph)); return x; }
Vec noise(size_t n, double amp, uint32_t seed) { // uniform, white, repeatable
    Vec x(n);
    uint32_t s = seed * 2654435761u + 1;
    for (auto& v : x) { s ^= s << 13; s ^= s >> 17; s ^= s << 5; v = float(amp * (double(s) / 2147483648.0 - 1)); }
    return x;
}
// what is left of out once ref, at the gain that fits it best and `lag` samples later, is taken off: dB under ref's level
double nullDb(const Vec& ref, const Vec& out, long lag, size_t a, size_t b, double* gain = nullptr) {
    double xy = 0, xx = 0, yy = 0;
    for (size_t i = a; i < b; ++i) { const double x = ref[size_t(long(i) - lag)], y = out[i]; xy += x * y; xx += x * x; yy += y * y; }
    const double g = xx > 0 ? xy / xx : 0;
    if (gain) *gain = g;
    double e = 0;
    for (size_t i = a; i < b; ++i) { const double d = out[i] - g * ref[size_t(long(i) - lag)]; e += d * d; }
    return 10 * std::log10(std::max(e, 1e-40) / std::max(yy, 1e-40));
}
double diffDb(const Vec& x, const Vec& y, size_t a = 0) { // x against y as they are
    double e = 0, s = 0;
    for (size_t i = a; i < std::min(x.size(), y.size()); ++i) { const double d = double(x[i]) - y[i]; e += d * d; s += double(y[i]) * y[i]; }
    return 10 * std::log10(std::max(e, 1e-40) / std::max(s, 1e-40));
}
constexpr size_t N = 32768; // the transform's length: tones sit on its bins, so no window is needed
double binHz(int k, double sr) { return k * sr / double(N); }
int binOf(double hz, double sr) { return int(std::lround(hz * double(N) / sr)) | 1; } // odd: its harmonics fold onto other bins
std::vector<double> power(const Vec& x, size_t at) {
    std::vector<std::complex<double>> a(N);
    for (size_t i = 0; i < N; ++i) a[i] = x[at + i];
    meas::fft(a);
    std::vector<double> p(N / 2 + 1);
    for (size_t k = 0; k <= N / 2; ++k) p[k] = std::norm(a[k]) / double(N) / double(N) * 4;
    return p;
}
// a tone on bin k: what is on neither it nor its harmonics under Nyquist (folded, or noise), up to `top` Hz, against
// everything that is; and the harmonics against the tone
struct Tone { double inharm, thd, level; };
Tone tone(const Vec& x, size_t at, int k, double sr, double top = 20000) {
    const std::vector<double> p = power(x, at);
    double h = 0, a = 0;
    const int hi = std::min(int(N / 2), int(top * double(N) / sr));
    for (int j = 2; j <= hi; ++j) (j % k == 0 ? h : a) += p[size_t(j)];
    const double f = p[size_t(k)];
    return { 10 * std::log10(std::max(a, 1e-30) / std::max(h, 1e-30)), 10 * std::log10(std::max(h - f, 1e-30) / std::max(f, 1e-30)), 10 * std::log10(std::max(f, 1e-30)) };
}
// under 20 kHz only: over it, what a peak between the samples reaches depends on whose reconstruction filter is asked
// (white noise: 0.5 dB between two good ones), so no ceiling can be judged there
Vec under20k(const Vec& x, double sr) {
    constexpr int H = 512;
    if (sr < 42000) return x;
    Vec taps(2 * H + 1), y(x.size());
    for (int j = -H; j <= H; ++j) {
        const double u = double(j) / H, w = 0.42 + 0.5 * std::cos(M_PI * u) + 0.08 * std::cos(2 * M_PI * u), a = 2 * 20000 / sr;
        taps[size_t(j + H)] = float((j == 0 ? a : std::sin(M_PI * a * j) / (M_PI * j)) * w);
    }
    for (size_t i = 0; i < x.size(); ++i) {
        double a = 0;
        for (int j = -H; j <= H; ++j) if (const long k = long(i) + j; k >= 0 && k < long(x.size())) a += double(x[size_t(k)]) * taps[size_t(j + H)];
        y[i] = float(a);
    }
    return y;
}
// a peak between the samples: 16 points a sample through a 64-tap Blackman-Harris sinc (far finer than the meter it judges)
double truePeak(const Vec& x, size_t from = 0) {
    constexpr int H = 32, OS = 16;
    static std::vector<double> taps;
    if (taps.empty()) for (int p = 0; p < OS; ++p) for (int j = 0; j < 2 * H; ++j) {
        const double t = (j - H + 1) - double(p) / OS, u = t / H;
        const double w = std::fabs(u) >= 1 ? 0 : 0.35875 + 0.48829 * std::cos(M_PI * u) + 0.14128 * std::cos(2 * M_PI * u) + 0.01168 * std::cos(3 * M_PI * u);
        taps.push_back((std::fabs(t) < 1e-12 ? 1 : std::sin(M_PI * t) / (M_PI * t)) * w);
    }
    double pk = 0;
    for (size_t i = from; i < x.size(); ++i) pk = std::max(pk, double(std::fabs(x[i])));
    const double near = pk * 0.55;
    for (size_t i = std::max(from, size_t(H)); i + H + 1 < x.size(); ++i) {
        if (std::max(std::fabs(x[i]), std::fabs(x[i + 1])) < near) continue;
        for (int p = 1; p < OS; ++p) { double y = 0; const double* tp = &taps[size_t(p * 2 * H)]; for (int j = 0; j < 2 * H; ++j) y += x[i + size_t(j) + 1 - H] * tp[j]; pk = std::max(pk, std::fabs(y)); }
    }
    return pk;
}
Sig both(const Vec& x) { return { x, x }; }

// ================================================================ the whole engine: takes on AUDIO tracks, a song round them
const char* CLEAN_MIX = "{\"monoBass\":0,\"comp\":0,\"limiter\":0}"; // the master with nothing on
struct Song1 {
    struct T { Sig s; std::string extra; };
    std::vector<T> tracks;
    std::string groups = "[]", fx = "[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]", mix = CLEAN_MIX, extra, lanes;
    double sr = 48000, takeRate = 0;
    int block = 256;
    std::vector<std::pair<int, std::pair<int, int>>> late;   // {track or -1 - group, {slot, samples}}: pure delays
    std::function<void(Engine&, Studio&, int)> before;       // each block, before it
    int healed = 0, latency = 0;
    Sig run(size_t n) {
        Studio st;
        st.prepare(sr, block);
        std::string tj, pats;
        for (size_t t = 0; t < tracks.size(); ++t) {
            const Sig& s = tracks[t].s;
            Vec x(s.size() * 2);
            for (size_t i = 0; i < s.size(); ++i) { x[2 * i] = s.L[i]; x[2 * i + 1] = s.R[i]; }
            const int id = st.addTake(makeTake(x.data(), long(s.size()), 2, takeRate > 0 ? takeRate : sr), "T", 120);
            tj += std::string(t ? "," : "") + "{\"name\":\"A\",\"mode\":4,\"level\":100,\"pan\":0" + tracks[t].extra + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[],\"lanes\":[" + lanes + "]}],\"clips\":[{\"media\":" + std::to_string(id) + ",\"at\":0,\"lock\":0}]}";
            pats += t ? ",0" : "0";
        }
        if (!st.setSong("{\"v\":3,\"name\":\"AUDIT\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,\"tracks\":[" + tj + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats +
                        "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":16}],\"groups\":" + groups + ",\"fx\":" + fx + ",\"mix\":" + mix + extra + "}")) std::printf("bad song\n");
        st.setTransport(1, 0, 0, 100);
        Engine& e = st.engine();
        Vec L(static_cast<size_t>(block)), R(static_cast<size_t>(block));
        e.process(L.data(), R.data(), nullptr, block);
        for (const auto& q : late) e.testLatency(q.first, q.second.first, q.second.second);
        for (int b = 0; b < int(4096 / block) + 2; ++b) { e.process(L.data(), R.data(), nullptr, block); st.idle(); }
        st.command({ Command::Play });
        Sig o;
        for (int b = 0; o.size() < n; ++b) {
            if (before) before(e, st, b);
            e.process(L.data(), R.data(), nullptr, block);
            o.L.insert(o.L.end(), L.begin(), L.end());
            o.R.insert(o.R.end(), R.begin(), R.end());
        }
        healed = e.status().healed;
        latency = e.latencySamples();
        return o;
    }
};
// the end-to-end null: out against the take, at the lag the engine reports (or the nearest that fits better by far)
double chainNull(Song1& s, const Vec& ref, size_t n = 24000) {
    const Sig o = s.run(n);
    double best = 1e9;
    for (long lag = std::max(0, s.latency - 2); lag <= s.latency + 2; ++lag) best = std::min(best, nullDb(ref, o.L, lag, size_t(s.latency) + 4000, n - 64));
    return best;
}

// ================================================================ one stage on its own
Sig insertRun(InsertSlot s, Sig x, double sr, int block = 256) {
    InsertProc p;
    p.prepare(sr);
    p.provision(s.type); p.provisionLib(s.type); p.provisionConv(s);
    Clock c;
    c.sr = sr; c.bpm = 120; c.running = true; c.inc16 = 8 / sr;
    for (size_t i = 0; i < x.size(); i += size_t(block)) {
        const int n = int(std::min(size_t(block), x.size() - i));
        p.process(s, &x.L[i], &x.R[i], n, c, 7);
        c.pos16 += c.inc16 * n;
    }
    return x;
}
InsertSlot slot(int type, std::vector<float> p, float mix = 100, int mode = 0) {
    InsertSlot s;
    s.type = type; s.mix = mix; s.mode = mode;
    for (size_t q = 0; q < 16; ++q) s.p[q] = q < p.size() ? p[q] : insertUnset(type, int(q));
    return s;
}
Sig fxRun(int type, std::vector<float> p, const Sig& x, double sr, int block = 256) {
    FxSlotProc fx;
    fx.prepare(sr);
    FxSlot s;
    s.type = type;
    for (size_t k = 0; k < p.size(); ++k) s.p[k] = p[k];
    Sig o { Vec(x.size()), Vec(x.size()) };
    for (size_t i = 0; i < x.size(); i += size_t(block)) { fx.set(s, 120); fx.process(&x.L[i], &x.R[i], &o.L[i], &o.R[i], int(std::min(size_t(block), x.size() - i))); }
    return o;
}
struct MasterRun { Sig out; MixStatus st; int latency; };
MixSettings bare() { MixSettings m; m.monoBass = 0; m.limiter = 0; return m; }
MasterRun masterRun(const MixSettings& m, const Sig& x, double sr, int block = 256, const std::function<void(const MixStatus&, size_t)>& each = nullptr) {
    static Master* ms = nullptr;
    delete ms;
    ms = new Master();
    ms->prepare(sr);
    MasterRun r;
    r.out = x;
    r.latency = ms->latency();
    for (size_t i = 0; i < x.size(); i += size_t(block)) {
        const int n = int(std::min(size_t(block), x.size() - i));
        ms->process(&r.out.L[i], &r.out.R[i], n, m, true, r.st);
        if (each) each(r.st, i + size_t(n));
    }
    return r;
}
Sig eqRun(const EqSettings& s, Sig x, double sr, int block = 256) {
    StripEq q;
    q.prepare(sr);
    for (size_t i = 0; i < x.size(); i += size_t(block)) q.process(s, &x.L[i], &x.R[i], int(std::min(size_t(block), x.size() - i)));
    return x;
}
std::string khz(double sr) { return sr < 45000 ? "44" : sr < 50000 ? "48" : "96"; }

// ================================================================ 1. the clean path
void cleanPath() {
    if (!wants("clean")) return;
    const size_t n = 24000;
    for (double sr : { 44100., 48000., 96000. }) {
        Song1 s;
        s.sr = sr;
        s.tracks = { { { noise(48000, 0.25, 1), noise(48000, 0.25, 2) }, "" } };
        atMost("clean.null" + khz(sr), chainNull(s, s.tracks[0].s.L), -120, "dB", "a take through a track at rest and the bare master, against itself, " + khz(sr) + " kHz");
        const Vec x = noise(48000, 0.25, 1); // (the null above fits one gain, so the two sides are held to each other here)
        s.tracks[0].s = { x, x };
        const Sig o = s.run(n);
        atMost("clean.balance" + khz(sr), std::fabs(dB(rms(o.L, 4000)) - dB(rms(o.R, 4000))), 0.0001, "dB", "the same sound left and right, a track at rest: how far apart they leave, " + khz(sr) + " kHz");
    }
    { // the master as a new song has it: what it does to a sound it need not touch
        Song1 s;
        s.mix = "{}";
        const int k = binOf(1000, 48000);
        s.tracks = { { both(sine(N * 2 + 9000, binHz(k, 48000), 48000, 0.25)), "" } };
        const Sig o = s.run(N * 2 + 8000);
        const Tone t = tone(o.L, 8000, k, 48000);
        atMost("clean.default.thd", 10 * std::log10(std::pow(10, t.thd / 10) + std::pow(10, t.inharm / 10)), -120, "dB", "the default master: harmonics and noise on a 1 kHz tone 12 dB under full scale");
        const MasterRun imp = [] { Sig x { Vec(N, 0.f), Vec(N, 0.f) }; x.L[64] = x.R[64] = 0.1f; return masterRun(MixSettings(), x, 48000); }();
        const std::vector<double> p = power(imp.out.L, 0);
        double lo = 1e9, hi = -1e9;
        for (size_t j = 20 * N / 48000; j < 20000 * N / 48000; ++j) { const double v = 10 * std::log10(p[j]); lo = std::min(lo, v); hi = std::max(hi, v); }
        atMost("clean.default.flat", hi - lo, 0.05, "dB", "the default master's response to a mono sound, 20 Hz to 20 kHz, highest less lowest");
    }
    { // eight tracks in two orders, straight and through groups
        std::vector<Song1::T> a;
        for (uint32_t t = 0; t < 8; ++t) a.push_back({ { noise(n + 9000, 0.1, 10 + t), noise(n + 9000, 0.1, 30 + t) }, "" });
        Song1 s; s.tracks = a;
        const Sig one = s.run(n);
        std::reverse(s.tracks.begin(), s.tracks.end());
        atMost("clean.sum.order", diffDb(s.run(n).L, one.L), -120, "dB", "eight tracks summed in the other order");
        s.tracks = a;
        s.groups = "[{\"name\":\"G\",\"level\":100,\"pan\":0},{\"name\":\"H\",\"level\":100,\"pan\":0}]";
        for (size_t t = 0; t < 8; ++t) s.tracks[t].extra = t < 5 ? ",\"out\":1" : ",\"out\":2";
        atMost("clean.sum.group", diffDb(s.run(n).L, one.L), -120, "dB", "the same tracks through two groups at unity");
        s.groups = "[{\"name\":\"G\",\"level\":100,\"pan\":0,\"out\":2},{\"name\":\"H\",\"level\":100,\"pan\":0}]";
        atMost("clean.sum.cascade", diffDb(s.run(n).L, one.L), -120, "dB", "one group into the other at unity");
        // the console's sum is meant to differ; at no drive it must not
        s.groups = "[]"; for (auto& t : s.tracks) t.extra = "";
        s.mix = "{\"monoBass\":0,\"comp\":0,\"limiter\":0,\"consoleDrive\":0,\"tape\":0,\"glue\":0}";
        atMost("clean.sum.off", diffDb(s.run(n).L, one.L), -200, "dB", "console, tape and glue at zero: the same samples");
        // the block is the machine's business, not the sound's
        s.mix = CLEAN_MIX; s.tracks.resize(3);
        s.tracks[0].extra = ",\"eq\":{\"low\":90,\"mid\":30,\"high\":100}";
        s.tracks[1].extra = ",\"inserts\":[{\"type\":\"COMPRESSOR\",\"p\":[40,50,30,40]}],\"width\":140";
        s.tracks[2].extra = ",\"sends\":[40,0,0],\"place\":{\"render\":\"SPEAKERS\",\"az\":40}";
        s.fx = "[{\"type\":\"HALL\",\"ret\":60},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]";
        s.mix = "{\"glue\":40,\"tape\":20}";
        s.block = 128;
        const Sig b128 = s.run(n);
        double worst = -300;
        for (int b : { 64, 480, 512 }) { s.block = b; worst = std::max(worst, diffDb(s.run(n).L, b128.L)); }
        atMost("clean.block", worst, -90, "dB", "a busy mix held still in blocks of 64, 480 and 512 against 128 (export and live)");
    }
    { // silence stays silence
        Song1 s;
        s.tracks = { { both(Vec(n + 9000, 0.f)), ",\"sends\":[50,50,50],\"inserts\":[{\"type\":\"COMPRESSOR\"}],\"eq\":{\"low\":90}" } };
        s.fx = "[{\"type\":\"HALL\",\"ret\":100},{\"type\":\"ECHO\",\"ret\":100},{\"type\":\"PLATE\",\"ret\":100}]";
        s.mix = "{\"glue\":50,\"tape\":50}";
        const Sig o = s.run(n);
        double pk = 0;
        for (float v : o.L) pk = std::max(pk, double(std::fabs(v)));
        atMost("clean.silence", dB(pk), -144, "dBFS", "nothing in: the noise floor with sends, a compressor, glue and tape on");
    }
    { // every insert at MIX 0 is the track as it was
        const Sig x { noise(16000, 0.25, 5), noise(16000, 0.25, 6) };
        double worst = -300; std::string who;
        for (int t = INS_OFF + 1; t < INS_COUNT; ++t) {
            if (t == INS_USER) continue;
            const InsertSlot s = slot(t, {}, 0);
            const Sig o = insertRun(s, x, 48000);
            double d = 1e9;
            for (long lag : { 0L, long(insertLatency(s, Song(), 48000)) }) d = std::min(d, nullDb(x.L, o.L, lag, 4000, 15900));
            if (d > worst) { worst = d; who = INSERT_NAMES[t]; }
            if (d > -120) atMost("clean.mix0." + std::string(INSERT_NAMES[t]), d, -120, "dB", "this insert at MIX 0 changes the track");
        }
        atMost("clean.mix0", worst, -120, "dB", "every insert at MIX 0, the worst of them (" + who + ")");
    }
}

// ================================================================ 2. delay compensation: two copies, one turned over, cancel
void timing() {
    if (!wants("pdc")) return;
    const Sig x { noise(40000, 0.25, 1), noise(40000, 0.25, 2) };
    const size_t n = 30000;
    struct Case { const char* name; const char* what; std::string a, b, groups; std::vector<std::pair<int, std::pair<int, int>>> late; bool send; };
    const std::string flip = ",\"phase\":1";
    const std::string G1 = "[{\"name\":\"G\",\"level\":100,\"pan\":0}]", G2 = "[{\"name\":\"G\",\"level\":100,\"pan\":0},{\"name\":\"H\",\"level\":100,\"pan\":0}]",
                      GC = "[{\"name\":\"G\",\"level\":100,\"pan\":0,\"out\":2},{\"name\":\"H\",\"level\":100,\"pan\":0}]";
    const std::vector<Case> cases = {
        { "pdc.track", "a late insert on one track", "", flip, "[]", { { 0, { 0, 700 } } }, false },
        { "pdc.group", "a late insert in a group", ",\"out\":1", flip, G1, { { -1, { 0, 700 } } }, false },
        { "pdc.group.both", "late on the track and in its group", ",\"out\":1", flip, G1, { { 0, { 0, 300 } }, { -1, { 0, 700 } } }, false },
        { "pdc.cascade", "a late insert in a group that plays into another group", ",\"out\":1", flip, GC, { { -1, { 0, 700 } } }, false },
        { "pdc.cascade.top", "a late insert in the group another plays into", ",\"out\":1", flip, GC, { { -2, { 0, 700 } } }, false },
        { "pdc.cascade.both", "late in both groups", ",\"out\":1", flip, GC, { { -1, { 0, 300 } }, { -2, { 0, 700 } } }, false },
        { "pdc.cascade.side", "two groups, one late, one into the other", ",\"out\":1", flip + ",\"out\":2", GC, { { -1, { 0, 700 } } }, false },
        { "pdc.cascade.send", "the send of a group that plays into a late one, against a straight track's", ",\"out\":1", flip + ",\"sends\":[50,0,0],\"sendPre\":[1,0,0]",
          "[{\"name\":\"G\",\"level\":100,\"pan\":0,\"out\":2,\"sends\":[50,0,0],\"sendPre\":[1,0,0]},{\"name\":\"H\",\"level\":100,\"pan\":0}]", { { -2, { 0, 700 } } }, true },
        { "pdc.send", "a late insert, heard through a send", ",\"sends\":[50,0,0],\"sendPre\":[1,0,0]", flip + ",\"sends\":[50,0,0],\"sendPre\":[1,0,0]", "[]", { { 0, { 0, 700 } } }, true },
        { "pdc.send.group", "a grouped track's send against a straight track's", ",\"out\":1,\"sends\":[50,0,0],\"sendPre\":[1,0,0]", flip + ",\"sends\":[50,0,0],\"sendPre\":[1,0,0]", G1, { { -1, { 0, 700 } } }, true },
    };
    for (const Case& c : cases) {
        Song1 s;
        s.groups = c.groups; s.late = c.late;
        if (c.send) s.fx = "[{\"type\":\"PLATE\",\"ret\":100},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]";
        s.tracks = { { x, c.a } };
        const double alone = rms(s.run(n).L, 9000, n);
        s.tracks = { { x, c.a }, { x, c.b } };
        const double left = rms(s.run(n).L, 9000, n);
        atMost(c.name, dB(left) - dB(alone), -100, "dB", std::string("what is left of two copies, one turned over: ") + c.what);
    }
    { // a real late insert, not the test's own: the LIMITER under its threshold
        Song1 s;
        s.tracks = { { x, ",\"inserts\":[{\"type\":\"LIMITER\",\"p\":[0,100,50,50]}]" }, { x, flip } };
        const double left = rms(s.run(n).L, 9000, n);
        atMost("pdc.limiter", dB(left) - dB(rms(x.L)), -100, "dB", "a track through a LIMITER at rest against the track without it");
    }
    // an insert that runs a curve is late by its filters: a clean copy beside it must not comb. How far apart a 500 Hz tone
    // comes out of the two, in samples (the tone control's own half sample with it)
    for (const auto& c : { std::pair<const char*, const char*> { "drive", "{\"type\":\"DRIVE\",\"p\":[0,100,0,60]}" }, { "diode", "{\"type\":\"DIODE\",\"p\":[0,100,0,60],\"mix\":1}" }, { "amp", "{\"type\":\"AMP\",\"p\":[0,50,50,50,0,0],\"mix\":1}" }, { "multimode", "{\"type\":\"MULTIMODE\",\"p\":[100,0,50,10]}" }, { "exciter", "{\"type\":\"EXCITER\",\"p\":[100,0,0,50]}" } }) {
        const std::string name = c.first, slot = c.second;
        const int k = binOf(500, 48000);
        const size_t m = 9000 + N;
        const Vec q = sine(m, binHz(k, 48000), 48000, 0.02);
        auto turn = [&](const std::string& ins) {
            Song1 s;
            s.tracks = { { both(q), ins }, { Sig { Vec(m, 0.f), Vec(m, 0.f) }, ",\"inserts\":[" + slot + "]" } }; // (the second, silent, holds the plan the same)
            const Sig o = s.run(m);
            std::complex<double> a = 0;
            for (size_t i = 9000; i < m; ++i) a += double(o.L[i]) * std::polar(1.0, -TAU * k * double(i % N) / double(N));
            return std::arg(a);
        };
        const double d = std::remainder(turn("") - turn(",\"inserts\":[" + slot + "]"), TAU) / TAU * 48000 / binHz(k, 48000);
        atMost("pdc." + name, std::fabs(d), 1, "smp", "a track through it against a clean copy: samples apart at 500 Hz");
    }
}

// ================================================================ 3. the loudness and true-peak meters (EBU Tech 3341, tests 1-5, 9, 12, 15-23)
void meters() {
    if (!wants("meter")) return;
    for (double sr : { 44100., 48000., 96000. }) {
        auto tones = [&](std::vector<std::pair<double, double>> parts) { // {seconds, dBFS}: 1 kHz, both channels
            Vec x;
            for (const auto& p : parts) { const size_t at = x.size(), m = size_t(std::lround(p.first * sr)); for (size_t i = 0; i < m; ++i) x.push_back(float(std::pow(10, p.second / 20) * std::sin(TAU * 1000 * double(at + i) / sr))); }
            return both(x);
        };
        MixSettings m = bare();
        double off = 0;
        const auto I = [&](const Sig& s, double want) { off = std::max(off, std::fabs(masterRun(m, s, sr, 512).st.lufsI - want)); };
        const MasterRun t1 = masterRun(m, tones({ { 20, -23 } }), sr, 512);
        off = std::max({ std::fabs(t1.st.lufsI + 23.0), std::fabs(t1.st.lufsM + 23.0), std::fabs(t1.st.lufsS + 23.0) });
        I(tones({ { 20, -33 } }), -33);
        I(tones({ { 10, -36 }, { 60, -23 }, { 10, -36 } }), -23);
        I(tones({ { 10, -72 }, { 10, -36 }, { 60, -23 }, { 10, -36 }, { 10, -72 } }), -23);
        I(tones({ { 20, -26 }, { 20.1, -20 }, { 20, -26 } }), -23);
        atMost("meter.lufs" + khz(sr), off, 0.1, "LU", "EBU 3341 tests 1 to 5, the worst error at " + khz(sr) + " kHz");
        off = 0;
        std::vector<std::pair<double, double>> p9, p12;
        for (int k = 0; k < 5; ++k) { p9.push_back({ 1.34, -20 }); p9.push_back({ 1.66, -30 }); }
        for (int k = 0; k < 25; ++k) { p12.push_back({ 0.18, -20 }); p12.push_back({ 0.22, -30 }); }
        masterRun(m, tones(p9), sr, 64, [&](const MixStatus& st, size_t at) { if (double(at) > 3.1 * sr) off = std::max(off, std::fabs(st.lufsS + 23.0)); });
        atMost("meter.short" + khz(sr), off, 0.1, "LU", "EBU 3341 test 9: short-term steady at -23");
        off = 0;
        masterRun(m, tones(p12), sr, 64, [&](const MixStatus& st, size_t at) { if (double(at) > 1.1 * sr) off = std::max(off, std::fabs(st.lufsM + 23.0)); });
        atMost("meter.moment" + khz(sr), off, 0.1, "LU", "EBU 3341 test 12: momentary steady at -23");
        // the true peak: 15 to 19 are tones at a fraction of the rate; 20 to 23 a burst at a quarter of it, on four phases
        double under = 0, over = 0;
        auto tp = [&](const Vec& x, double want) { const double e = masterRun(m, both(x), sr, 256).st.truePeak - want; under = std::max(under, -e); over = std::max(over, e); };
        auto fade = [&](Vec x) { const size_t f = size_t(0.01 * sr); for (size_t i = 0; i < f; ++i) { const float g = float(i) / float(f); x[i] *= g; x[x.size() - 1 - i] *= g; } return x; };
        const size_t len = size_t(sr * 0.5);
        tp(fade(sine(len, sr / 4, sr, 0.5, 0)), -6.02);
        tp(fade(sine(len, sr / 4, sr, 0.5, M_PI / 4)), -6.02);
        tp(fade(sine(len, sr / 6, sr, 0.5, M_PI / 3)), -6.02);
        tp(fade(sine(len, sr / 8, sr, 0.5, 3 * M_PI / 8)), -6.02);
        tp(fade(sine(len, sr / 4, sr, 1.41, M_PI / 4)), 2.98);
        for (int offs = 0; offs < 4; ++offs) { // made at four times the rate, low-passed, thinned
            const size_t big = 4 * 8192, mid = 24 * 680; // (a whole number of slow periods, so the burst begins at a zero)
            std::vector<double> x(big);
            for (size_t i = 0; i < big; ++i) x[i] = i < mid ? 0.5 * std::sin(TAU * double(i) / 24) : i < mid + 16 ? std::sin(TAU * double(i - mid) / 16) : 0.5 * std::sin(TAU * double(i - mid - 16) / 24);
            constexpr int H = 256;
            Vec y;
            for (size_t i = H + size_t(offs); i + H < big; i += 4) { double v = 0; for (int j = -H; j <= H; ++j) { const double w = 0.42 + 0.5 * std::cos(M_PI * j / H) + 0.08 * std::cos(2 * M_PI * j / H), t = j / 4.0; v += x[size_t(long(i) + j)] * (j == 0 ? 1 : std::sin(M_PI * t) / (M_PI * t)) * w / 4; } y.push_back(float(v)); }
            tp(fade(y), 0);
        }
        atMost("meter.tp.under" + khz(sr), under, 0.4, "dB", "EBU 3341 tests 15 to 23: the true peak read too low by");
        atMost("meter.tp.over" + khz(sr), over, 0.2, "dB", "... and too high by");
    }
}

// ================================================================ 4. the master limiter
void limiter() {
    if (!wants("limiter")) return;
    for (double sr : { 44100., 48000., 96000. }) {
        MixSettings m = bare();
        m.limiter = 1; m.ceiling = -1;
        double worst = -300, whole = -300; std::string who;
        auto hit = [&](const char* nm, const Vec& x) { const double o = dB(truePeak(masterRun(m, both(under20k(x, sr)), sr).out.L)) + 1; whole = std::max(whole, dB(truePeak(masterRun(m, both(x), sr).out.L)) + 1); if (std::getenv("S88_AUDIT_ALL")) std::printf("         %s: %.2f dB over\n", nm, o); if (o > worst) { worst = o; who = nm; } };
        const size_t len = size_t(sr);
        hit("noise 12 dB over", noise(len, 3.5, 4));
        hit("a tone at a quarter of the rate", sine(len, sr / 4, sr, 2, M_PI / 4));
        hit("a 60 Hz square", [&] { Vec x(len); for (size_t i = 0; i < len; ++i) x[i] = std::sin(TAU * 60 * double(i) / sr) > 0 ? 2.f : -2.f; return x; }());
        hit("clicks", [&] { Vec x(len, 0.f); for (size_t i = 500; i + 2 < len; i += 3000) { x[i] = 1.6f; x[i + 1] = 1.6f; } return x; }());
        hit("bursts at 11 kHz", [&] { Vec x = sine(len, 11025, sr, 2, 0.6); for (size_t i = 0; i < len; ++i) if ((i / 2000) % 3) x[i] = 0; return x; }());
        hit("alternate samples that flip", [&] { Vec x(len, 0.f); for (size_t i = 0; i < len; ++i) x[i] = (i % 400) < 40 ? ((i % 400) == 20 ? 1.f : ((i & 1) ? 1.f : -1.f) * ((i % 400) < 20 ? 1.f : -1.f)) : 0.f; return x; }());
        atMost("limiter.ceiling" + khz(sr), worst, 0.1, "dB", "the worst true peak over the ceiling, sound under 20 kHz, " + khz(sr) + " kHz (" + who + ")");
        atMost("limiter.over20k" + khz(sr), whole, 0.5, "dB", "the same with sound over 20 kHz in it, where two meters differ by as much", COLOUR);
    }
    MixSettings m = bare();
    m.limiter = 1; m.ceiling = -1;
    { // under the ceiling it is a delay
        const Sig x { noise(24000, 0.4, 3), noise(24000, 0.4, 9) };
        const MasterRun r = masterRun(m, x, 48000);
        atMost("limiter.rest", nullDb(x.L, r.out.L, r.latency, 6000, 23900), -140, "dB", "under its ceiling: the input, delayed");
    }
    { // tape after it, at most: the ceiling must still hold
        MixSettings t = m; t.tape = 100;
        double w = -300;
        for (double hz : { 60., 997., 7000. }) w = std::max(w, dB(truePeak(masterRun(t, both(sine(48000, hz, 48000, 2)), 48000).out.L)) + 1);
        w = std::max(w, dB(truePeak(masterRun(t, both(under20k(noise(48000, 2, 4), 48000)), 48000).out.L)) + 1);
        atMost("limiter.tape", w, 0.1, "dB", "with TAPE 100 after it: the true peak over the ceiling");
    }
    for (double hz : { 50., 100., 1000. }) {
        const int k = binOf(hz, 48000);
        for (double over : { 3., 6. }) {
            const MasterRun r = masterRun(m, both(sine(N * 3, binHz(k, 48000), 48000, std::pow(10, (over - 1) / 20))), 48000);
            const Tone t = tone(r.out.L, N * 2, k, 48000);
            atMost("limiter.thd." + std::to_string(int(hz)) + "." + std::to_string(int(over)), t.thd, hz < 80 ? -40 : -50, "dB", "harmonics on a " + std::to_string(int(hz)) + " Hz tone pushed " + std::to_string(int(over)) + " dB over", COLOUR);
        }
    }
    { // a kick over a held tone: how far the tone dips a tenth of a second on
        const size_t n = 48000;
        Vec x = sine(n, 1000, 48000, 0.2);
        for (size_t i = 24000; i < 24000 + 1440; ++i) x[i] += float(1.6 * std::sin(TAU * 60 * double(i - 24000) / 48000) * (1 - double(i - 24000) / 1440));
        const MasterRun r = masterRun(m, both(x), 48000);
        const double before = rms(r.out.L, 12000, 22800), later = rms(r.out.L, 24000 + 4800, 24000 + 4848 + 480);
        atMost("limiter.pump", dB(before) - dB(later), 3, "dB", "a 30 ms kick 4 dB over: how far a held tone still dips 100 ms later", COLOUR);
    }
}

// ================================================================ 5. the EQ against the analogue filters it stands for
double analog(int kind, double hz, double q, double db, double f) {
    const double A = std::pow(10, db / 40), r2 = std::sqrt(2.0);
    std::complex<double> s(0, f / hz);
    if (kind == eq::BELL) return std::abs((s * s + s * (A / q) + 1.0) / (s * s + s / (A * q) + 1.0));
    if (kind == eq::HIGH_PASS) return std::abs(s * s / (s * s + r2 * s + 1.0));
    if (kind == eq::LOW_SHELF) { s *= std::sqrt(A); return std::abs((s * s + r2 * A * s + A * A) / (s * s + r2 * s + 1.0)); }
    s /= std::sqrt(A);
    return std::abs((A * A * s * s + r2 * A * s + 1.0) / (s * s + r2 * s + 1.0));
}
void equaliser() {
    if (!wants("eq")) return;
    auto worstOf = [](const EqSettings& s, double sr, double top, const std::function<double(double)>& want, double* at) {
        Sig x { Vec(N, 0.f), Vec(N, 0.f) };
        x.L[0] = x.R[0] = 1;
        x = eqRun(s, x, sr, int(N));
        const std::vector<double> p = power(x.L, 0);
        double w = 0;
        for (size_t j = 1; j <= N / 2; ++j) {
            const double f = double(j) * sr / double(N);
            if (f < 20 || f > top) continue;
            const double e = std::fabs(10 * std::log10(p[j] * double(N) * double(N) / 4) - dB(want(f)));
            if (e > w) { w = e; *at = f; }
        }
        return w;
    };
    for (double sr : { 44100., 48000., 96000. }) {
        struct C { const char* name; EqSettings s; double lim; };
        EqSettings bell8; bell8.mid = 127; bell8.midF = 127; // (the fullest boost at the highest centre: the worst there is)
        EqSettings bell6 = bell8; bell6.mid = 89.2f; // +6 dB
        EqSettings bell8n = bell8; bell8n.midQ = 100; bell8n.mid = 0;
        EqSettings sh8; sh8.high = 127;
        EqSettings sh16; sh16.high = 127; sh16.highF = 127;
        EqSettings shc; shc.high = 10; shc.highF = 110;
        EqSettings low; low.low = 127; low.cut = 30; low.mid = 100; low.midF = 40;
        for (const C& c : { C { "bell", bell8, 1.0 }, C { "bell6db", bell6, 0.5 }, C { "notch", bell8n, 0.5 }, C { "shelf", sh8, 0.5 }, C { "shelf16", sh16, 1.0 }, C { "shelfcut", shc, 1.0 }, C { "low", low, 0.5 } }) {
            const EqSettings& s = c.s;
            double at = 0;
            const double w = worstOf(s, sr, 20000, [&](double f) {
                double g = 1;
                if (s.cut > 0) g *= analog(eq::HIGH_PASS, eq::cutHz(s.cut), 0.7071, 0, f);
                g *= analog(eq::LOW_SHELF, eq::lowHz(s.lowF), 0.7071, eq::gainDb(s.low), f) * analog(eq::BELL, eq::midHz(s.midF), eq::midQ(s.midQ), eq::gainDb(s.mid), f);
                return g * analog(eq::HIGH_SHELF, eq::highHz(s.highF), 0.7071, eq::gainDb(s.high), f);
            }, &at);
            char b[128];
            std::snprintf(b, sizeof b, "furthest from the analogue curve under 20 kHz, at %s kHz (at %.0f Hz)", khz(sr).c_str(), at);
            atMost(std::string("eq.") + c.name + khz(sr), w, c.lim, "dB", b);
        }
    }
    { // its own noise, where a filter's state is largest: a narrow 20 Hz boost
        EqSettings s; s.low = 127; s.lowF = 0; s.mid = 127; s.midF = 0; s.midQ = 127;
        const int k = binOf(1000, 96000);
        const Sig o = eqRun(s, both(sine(N * 3, binHz(k, 96000), 96000, 0.25)), 96000);
        const Tone t = tone(o.L, N * 2, k, 96000);
        atMost("eq.noise", 10 * std::log10(std::pow(10, t.thd / 10) + std::pow(10, t.inharm / 10)), -120, "dB", "noise and distortion of a tone through a full 20 Hz shelf and a narrow boost, 96 kHz");
    }
    { // swept fast: no more than the sweep's own sidebands, so far from the tone nothing
        const size_t n = N * 2;
        Sig x = both(sine(n, 200, 48000, 0.25));
        StripEq q; q.prepare(48000);
        EqSettings s; s.mid = 110; s.midQ = 80;
        for (size_t i = 0; i < n; i += 128) { s.midF = 60 + 40 * float(std::sin(TAU * 2 * double(i) / 48000)); q.process(s, &x.L[i], &x.R[i], 128); }
        Vec h = x.L;
        for (int c = 0; c < 4; ++c) { meas::Bq f = meas::Bq::hp(6000, 0.7071, 48000); for (auto& v : h) v = float(f.run(v)); }
        atMost("eq.sweep", dB(rms(h, 8000)) - dB(rms(x.L, 8000)), -100, "dB", "a bell swept 2 times a second over a 200 Hz tone: what is thrown above 6 kHz");
    }
}

// ================================================================ 6. what folds back from every shaper
void aliasing() {
    if (!wants("alias")) return;
    struct C { const char* name; double lim; std::function<Sig(const Sig&, double)> run; const char* what; };
    auto ins = [](int t, std::vector<float> p, int mode = 0) { return [=](const Sig& x, double sr) { return insertRun(slot(t, p, 100, mode), x, sr); }; };
    auto cons = [](const Sig& x, double sr) { (void)sr; Sig o = x; for (auto* v : { &o.L, &o.R }) for (auto& s : *v) s = consoleColor::decode(consoleColor::encode(s, 4.f), 4.f); return o; };
    const std::vector<C> cases = {
        { "drive.insert", -80, ins(INS_DRIVE, { 40, 80, 20, 60 }), "DRIVE insert at 40" },
        { "drive.send", -60, [](const Sig& x, double sr) { return fxRun(FX_DRIVE, { 40, 80, 20, 70 }, x, sr); }, "DRIVE send at 40" }, // (Near, in time with its dry sound: that is worth more than the 30 dB)
        { "fuzz", -60, ins(INS_FUZZ, { 60, 60, 50, 50 }), "FUZZ at 60" },
        { "exciter", -60, ins(INS_EXCITER, { 60, 60, 50, 50 }), "EXCITER at 60" },
        { "tape.insert", -60, ins(INS_TAPE, { 60, 0, 0, 0 }), "TAPE insert at 60" },
        { "diode", -60, ins(INS_DIODE, { 50, 50, 50, 50 }), "DIODE CLIP" },
        { "amp", -60, ins(INS_AMP, { 50, 50, 50, 50, 50, 1 }), "AMP" },
        { "multimode", -80, ins(INS_MULTIMODE, { 90, 20, 60, 50 }), "MULTIMODE with DRIVE 60" },
        { "console", -60, cons, "the console's encode and decode at full" },
        { "tape.master", -60, [](const Sig& x, double sr) { MixSettings m = bare(); m.tape = 50; return masterRun(m, x, sr).out; }, "master TAPE at 50" },
    };
    for (const C& c : cases)
        for (double sr : { 44100., 48000., 96000. }) {
            double worst = -300, at = 0;
            for (double hz : { 1250., 3000., 5000., 9000. }) {
                const int k = binOf(hz, sr);
                const Sig o = c.run(both(sine(N * 2, binHz(k, sr), sr, hz > 6000 ? 0.15 : 0.5)), sr); // (music has less up there)
                const double a = tone(o.L, N, k, sr, 16000).inharm; // (over 16 kHz an alias is all but unheard)
                if (a > worst) { worst = a; at = hz; }
            }
            char b[128];
            std::snprintf(b, sizeof b, "%s at %s kHz: folded back under 16 kHz (worst at %.0f Hz in)", c.what, khz(sr).c_str(), at);
            atMost(std::string("alias.") + c.name + "." + khz(sr), worst, c.lim, "dB", b, COLOUR);
        }
}

// ================================================================ 7. dynamics
void dynamics() {
    if (!wants("dyn")) return;
    const double sr = 48000;
    { // the static curve: steady tones against the compressor's own formula
        double worst = 0;
        for (double lv : { -50., -30., -20., -10., -3. }) {
            const InsertSlot s = slot(INS_COMPRESSOR, { 50, 46, 50, 50 });
            const Vec x = sine(96000, 1000, sr, std::pow(10, lv / 20));
            const Sig o = insertRun(s, both(x), sr);
            const float th = dyn::thresholdDb(50), r = dyn::ratio(46);
            const double got = dB(rms(o.L, 72000)) - dB(rms(x, 72000)), want = dyn::compGainDb(float(lv - 1.505), th, r) + dyn::makeupDb(th, r);
            worst = std::max(worst, std::fabs(got - want));
        }
        atMost("dyn.curve", worst, 0.5, "dB", "COMPRESSOR: a steady tone's gain against its curve (its detector: half peak, half mean square), the worst from -50 to -3 dBFS");
    }
    for (double hz : { 50., 100. }) { // ripple: a steady bass note bent by the gain that follows it
        const int k = binOf(hz, sr);
        const Sig o = insertRun(slot(INS_COMPRESSOR, { 40, 46, 60, 50 }), both(sine(N * 3, binHz(k, sr), sr, 0.5)), sr);
        const Tone t = tone(o.L, N * 2, k, sr);
        atMost("dyn.ripple" + std::to_string(int(hz)), t.thd, -40, "dB", "COMPRESSOR 4:1, 6 ms, 100 ms: harmonics on a steady " + std::to_string(int(hz)) + " Hz note", COLOUR);
        const Sig q = insertRun(slot(INS_MULTIBAND, {}), both(sine(N * 3, binHz(k, sr), sr, 0.5)), sr);
        atMost("dyn.multiband" + std::to_string(int(hz)), tone(q.L, N * 2, k, sr).thd, -40, "dB", "MULTIBAND as it comes: harmonics on a steady " + std::to_string(int(hz)) + " Hz note", COLOUR);
        MixSettings m = bare(); m.glue = 60;
        atMost("dyn.glue" + std::to_string(int(hz)), tone(masterRun(m, both(sine(N * 3, binHz(k, sr), sr, 0.5)), sr).out.L, N * 2, k, sr).thd, -50, "dB", "master GLUE 60: harmonics on a steady " + std::to_string(int(hz)) + " Hz note", COLOUR);
    }
    { // the two channels move together
        Sig x { sine(48000, 1000, sr, 0.8), sine(48000, 1000, sr, 0.08) };
        const Sig o = insertRun(slot(INS_COMPRESSOR, { 40, 60, 40, 50 }), x, sr);
        atMost("dyn.link", std::fabs((dB(rms(o.L, 24000)) - dB(rms(o.R, 24000))) - 20), 0.05, "dB", "COMPRESSOR: a loud left and a quiet right keep their balance");
    }
    { // the LIMITER insert is a peak limiter: its true peaks against its own ceiling (what a steady low tone is held to)
        const InsertSlot s = slot(INS_LIMITER, { 40, 50, 50, 50 });
        const double hold = truePeak(insertRun(s, both(sine(48000, 200, sr, 0.9)), sr).L, 24000);
        double w = -300;
        w = std::max(w, dB(truePeak(insertRun(s, both(sine(48000, sr / 4, sr, 0.9, M_PI / 4)), sr).L, 24000)) - dB(hold));
        w = std::max(w, dB(truePeak(insertRun(s, both(under20k(noise(48000, 0.9, 3), sr)), sr).L, 24000)) - dB(hold));
        atMost("dyn.limiter.tp", w, 0.3, "dB", "LIMITER insert: how far true peaks pass the level it holds a low tone to");
    }
}

// ================================================================ 8. knobs, faders and mutes on the move
double above(const Vec& x, double hz, size_t from, double sr) { // the level over hz, 8 poles
    Vec h = x;
    for (int c = 0; c < 4; ++c) { meas::Bq f = meas::Bq::hp(hz, 0.7071, sr); for (auto& v : h) v = float(f.run(v)); }
    return rms(h, from, x.size() - 4800);
}
void moving() {
    if (!wants("move")) return;
    const double sr = 48000;
    const size_t n = 24000;
    const float none[numBuses] = {};
    float* const nowhere[numBuses] = {}; // (no bus is there to send to)
    auto strip = [&](const std::function<void(size_t, float&, float&, bool&)>& set, int block, double hz) {
        TrackStrip st;
        const Vec x = sine(n, hz, sr, 0.5);
        Sig o { Vec(n, 0.f), Vec(n, 0.f) };
        for (size_t i = 0; i < n; i += size_t(block)) {
            float level = 100, pan = 0; bool mute = false;
            set(i, level, pan, mute);
            st.process(&x[i], &x[i], level, pan, mute, none, &o.L[i], &o.R[i], nowhere, nowhere, nullptr, nullptr, int(std::min(size_t(block), n - i)), sr);
        }
        return o;
    };
    { // a mute on a 100 Hz tone: what is thrown above 2 kHz, as a peak (a click is a peak)
        double w = -300;
        for (size_t at : { 12032u, 12160u, 12288u }) for (int b : { 32, 128 }) {
            const Sig o = strip([&](size_t i, float&, float&, bool& m) { m = i >= at; }, b, 100);
            Vec h = o.L;
            for (int c = 0; c < 2; ++c) { meas::Bq f = meas::Bq::hp(2000, 0.7071, sr); for (auto& v : h) v = float(f.run(v)); }
            double pk = 0;
            for (size_t i = 6000; i < n; ++i) pk = std::max(pk, double(std::fabs(h[i])));
            w = std::max(w, dB(pk / 0.5));
        }
        atMost("move.mute", w, -60, "dB", "a mute on a 100 Hz tone: the click's peak over 2 kHz");
    }
    { // a fader ridden 5 times a second in blocks: no steps
        int block = 128; // (the engine hands a strip the fader's value for the block's end)
        const auto ride = [&](size_t i, float& l, float&, bool&) { l = 60 + 40 * float(std::sin(TAU * 5 * double(i + size_t(block)) / 48000)); };
        const Sig o = strip(ride, 128, 200);
        atMost("move.fader", dB(above(o.L, 3000, 4800, sr)) - dB(rms(o.L)), -90, "dB", "a fader ridden 5 times a second over a 200 Hz tone: what is thrown above 3 kHz");
        block = 32; const Sig a = strip(ride, 32, 200); block = 128; const Sig b = strip(ride, 128, 200);
        atMost("move.block", diffDb(b.L, a.L), -40, "dB", "the same ride in blocks of 128 (the browser's, live and in export) and 32: the difference");
    }
    { // the same through the whole engine: a level lane on a take, in blocks of 32 and 128
        auto laned = [&](int block) {
            Song1 s;
            s.block = block;
            s.lanes = "{\"dst\":\"LEVEL\",\"shape\":\"SMOOTH\",\"vals\":[127,20,100,60,10,120,40,90,127,20,100,60,10,120,40,90]}";
            s.tracks = { { both(sine(90000, 200, sr, 0.5)), "" } };
            return s.run(72000);
        };
        const Sig a = laned(32), b = laned(128);
        double lo = 1e9, hi = 0;
        for (size_t i = 9600; i + 4800 < 72000; i += 2400) { const double v = rms(a.L, i, i + 2400); lo = std::min(lo, v); hi = std::max(hi, v); }
        atLeast("move.lane.moves", dB(hi) - dB(lo), 6, "dB", "(a level lane plays on the take: how far its level moves)");
        atMost("move.lane", diffDb(b.L, a.L), -30, "dB", "a fast level lane in blocks of 128 and 32: the difference (a block is 2.7 ms)");
        atMost("move.lane.zip", dB(above(b.L, 3000, 4800, sr)) - dB(rms(b.L)), -80, "dB", "... and what it throws above 3 kHz in blocks of 128");
    }
    { // inserts' knobs swept: the zipper over 8 kHz on a 200 Hz tone
        struct C { const char* name; int type; int knob; };
        for (const C& c : { C { "filter", INS_FILTER, 0 }, C { "multimode", INS_MULTIMODE, 0 }, C { "compressor", INS_COMPRESSOR, 0 } }) {
            InsertProc p; p.prepare(sr);
            InsertSlot s = slot(c.type, { 60, 20, 40, 50 });
            Sig x = both(sine(n, 200, sr, 0.25));
            Clock ck; ck.sr = sr; ck.inc16 = 8 / sr; ck.running = true;
            for (size_t i = 0; i < n; i += 128) { s.p[c.knob] = 60 + 25 * float(std::sin(TAU * 3 * double(i) / sr)); p.process(s, &x.L[i], &x.R[i], int(std::min<size_t>(128, n - i)), ck, 7); }
            atMost(std::string("move.") + c.name, dB(above(x.L, 8000, 4800, sr)) - dB(rms(x.L)), -75, "dB", std::string(INSERT_NAMES[c.type]) + "'s first knob swept 3 times a second: what is thrown above 8 kHz");
        }
    }
}

// ================================================================ 9. one bad sample: the sound must come back
void healing() {
    if (!wants("heal")) return;
    struct C { const char* name; std::string track, groups, mix; };
    const std::string G = "[{\"name\":\"G\",\"level\":100,\"pan\":0,\"eq\":{\"mid\":90}}]";
    const std::vector<C> cases = {
        { "plain", "", "[]", CLEAN_MIX }, { "eq", ",\"eq\":{\"low\":90}", "[]", CLEAN_MIX }, { "width", ",\"width\":160", "[]", CLEAN_MIX },
        { "place", ",\"place\":{\"render\":\"PHONES\",\"az\":40}", "[]", CLEAN_MIX }, { "group", ",\"out\":1", G, CLEAN_MIX },
        { "insert", ",\"inserts\":[{\"type\":\"FILTER\"},{\"type\":\"TANK\"}]", "[]", CLEAN_MIX }, { "send", ",\"sends\":[60,0,0]", "[]", CLEAN_MIX },
        { "late", ",\"inserts\":[{\"type\":\"LIMITER\"}]", "[]", CLEAN_MIX }, { "master", "", "[]", "{\"glue\":40,\"tape\":30,\"eq\":{\"low\":80}}" },
        { "comp", "", "[]", "{\"comp\":1}" } };
    for (const C& c : cases) {
        Song1 s;
        s.tracks = { { { noise(60000, 0.2, 1), noise(60000, 0.2, 2) }, c.track } };
        s.groups = c.groups; s.mix = c.mix;
        s.fx = "[{\"type\":\"HALL\",\"ret\":60},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]";
        const size_t n = 48000;
        const double good = rms(s.run(n).L, 36000, n);
        double worst = 0;
        for (bool late : { false, true }) { // from its voices, and at its inserts
            s.before = [&](Engine& e, Studio&, int b) { if (b == 40) e.testPoison(0, late); };
            const Sig o = s.run(n);
            const double bad = rms(o.L, 36000, n);
            worst = std::max(worst, std::isfinite(bad) ? std::fabs(dB(bad) - dB(good)) : 300);
        }
        atMost(std::string("heal.") + c.name, worst, 0.5, "dB", "a NaN in a track half a second before: the level now against what it should be");
    }
    { // and the rest of the song plays on: a track that is turned down goes bad, and the one beside it is the same
        Song1 s;
        s.tracks = { { { noise(60000, 0.2, 1), noise(60000, 0.2, 2) }, ",\"mute\":1" }, { { noise(60000, 0.2, 3), noise(60000, 0.2, 4) }, ",\"eq\":{\"low\":90},\"inserts\":[{\"type\":\"FILTER\"}]" } };
        const size_t n = 24000;
        const Sig good = s.run(n);
        double worst = -300;
        for (bool late : { false, true }) {
            s.before = [&](Engine& e, Studio&, int b) { if (b == 40) e.testPoison(0, late); };
            const double d = diffDb(s.run(n).L, good.L);
            worst = std::max(worst, std::isfinite(d) ? d : 300);
        }
        atMost("heal.others", worst, -120, "dB", "a NaN in one track: how much the track beside it changes");
    }
}

// ================================================================ 10. sound read at another rate or pitch
void reading() {
    if (!wants("read")) return;
    for (double hz : { 1000., 10000., 17000. }) { // a 44.1 kHz take in a 48 kHz engine
        const int k = binOf(hz, 48000);
        Song1 s;
        s.takeRate = 44100;
        s.tracks = { { both(sine(size_t(N * 2), binHz(k, 48000), 44100, 0.5)), "" } };
        const Sig o = s.run(N + 9000);
        const Tone t = tone(o.L, 8192, k, 48000);
        atMost("read.take." + std::to_string(int(hz / 1000)) + "k", t.inharm, -90, "dB", "a 44.1 kHz take at 48 kHz: noise on a " + std::to_string(int(hz)) + " Hz tone");
    }
    // the sampler: a tone kept at 48 kHz, played at its key and up
    struct C { const char* name; double hz; int up; double lim; const char* what; int rate; };
    for (const C& c : { C { "read.sample.up3", 3000, 3, -70, "a 3 kHz tone in a 32 kHz sample, 3 semitones up: images and noise", 32000 }, C { "read.sample.up7", 9000, 7, -60, "a 9 kHz tone in a 32 kHz sample, 7 semitones up: the same", 32000 },
                        C { "read.sample.down5", 6000, -5, -60, "a 6 kHz tone in a 32 kHz sample, 5 semitones down: the same", 32000 },
                        C { "read.sample.fold", 17000, 12, -40, "1 kHz and 17 kHz in a 44.1 kHz sample, an octave up: what folds back, against the 1 kHz", 44100 } }) {
        if (!wants(c.name)) continue;
        for (int interp : { 2, 4 }) { // CUBIC, as an instrument starts; SINC, the clean one
        const double sr = 48000, r = std::pow(2, c.up / 12.0);
        Studio st;
        st.prepare(sr, 256);
        Vec x = sine(size_t(c.rate * 4), c.hz, c.rate, 0.4);
        const bool folds = c.hz * r > 24000;
        if (folds) for (size_t i = 0; i < x.size(); ++i) x[i] += float(0.4 * std::sin(TAU * 1000 * double(i) / c.rate));
        const int id = st.importSample(x.data(), x.size(), c.rate, "TONE");
        const std::string song = "{\"v\":3,\"bpm\":120,\"master\":80,\"mix\":" + std::string(CLEAN_MIX) + ",\"tracks\":[{\"mode\":0,\"level\":100,\"patch\":{\"algo\":11,\"filter\":0,\"slop\":0,\"level\":90,\"ops\":[{\"type\":\"SAMPLE\",\"sample\":" + std::to_string(id) +
            ",\"interp\":" + std::to_string(interp) + ",\"keytrack\":1,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":" + std::to_string(60 + c.up) + ",\"l\":16,\"v\":100}]}]}],\"scenes\":[{\"id\":\"s\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s\",\"bars\":2}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"limits\":{}}";
        st.setSong(song);
        st.setTransport(0, 0, 0, 100);
        Engine& e = st.engine();
        Vec L(256), R(256), o;
        for (int b = 0; b < 8; ++b) { e.process(L.data(), R.data(), nullptr, 256); st.idle(); }
        st.command({ Command::Play });
        while (o.size() < N + 12000) { e.process(L.data(), R.data(), nullptr, 256); o.insert(o.end(), L.begin(), L.end()); }
        // off-bin, so windowed: the tone's own bins against the rest under 16 kHz
        std::vector<std::complex<double>> a(N);
        for (size_t i = 0; i < N; ++i) { const double w = TAU * double(i) / double(N); a[i] = o[10000 + i] * (0.35875 - 0.48829 * std::cos(w) + 0.14128 * std::cos(2 * w) - 0.01168 * std::cos(3 * w)); }
        meas::fft(a);
        double pk = 0; size_t kp = 1;
        const size_t hi = size_t(16000 * double(N) / sr);
        for (size_t j = 8; j < (folds ? 3000 * N / 48000 : N / 2); ++j) if (std::norm(a[j]) > pk) { pk = std::norm(a[j]); kp = j; }
        double own = 0, rest = 0;
        for (size_t j = 8; j < N / 2; ++j) { const double p = std::norm(a[j]); if (j + 8 > kp && j < kp + 8) own += p; else if (j < hi) rest += p; }
        atMost(std::string(c.name) + (interp == 4 ? ".sinc" : ""), 10 * std::log10(std::max(rest, 1e-30) / own), c.lim, "dB", c.what, interp == 4 ? ERR : COLOUR);
        }
    }
}

// ================================================================ 11. the reverbs
void reverbs() {
    if (!wants("verb")) return;
    struct C { const char* name; int type; std::vector<float> p; };
    for (const C& c : { C { "hall", FX_HALL, { 50, 40, 20, 80 } }, C { "plate", FX_PLATE, { 50, 40, 10, 80 } }, C { "room", FX_ROOM, { 50, 40, 10, 80 } } }) {
        const double sr = 48000;
        Sig x { Vec(size_t(sr * 4), 0.f), Vec(size_t(sr * 4), 0.f) };
        x.L[0] = x.R[0] = 1;
        const Sig o = fxRun(c.type, c.p, x, sr);
        auto ned = [&](double t) { // Abel and Huang: the share of a 20 ms window outside its own deviation, over a Gaussian's
            const size_t a = size_t(t * sr), W = size_t(0.02 * sr);
            const double sd = rms(o.L, a, a + W);
            int out = 0;
            for (size_t i = a; i < a + W; ++i) out += std::fabs(o.L[i]) > sd;
            return double(out) / double(W) / 0.3173;
        };
        double first = 1; // the first moment it reaches 0.9
        for (double t = 0.005; t < 1; t += 0.005) if (ned(t) >= 0.9) { first = t; break; }
        atMost(std::string("verb.dense.") + c.name, first * 1000, c.type == FX_HALL ? 150 : 100, "ms", "until its echoes are as dense as noise (0.9 of a Gaussian's)", COLOUR);
        double lr = 0, ll = 0, rr = 0;
        for (size_t i = size_t(0.1 * sr); i < size_t(sr); ++i) { lr += double(o.L[i]) * o.R[i]; ll += double(o.L[i]) * o.L[i]; rr += double(o.R[i]) * o.R[i]; }
        atMost(std::string("verb.wide.") + c.name, std::fabs(lr / std::sqrt(ll * rr)), 0.3, "", "its tail's left against its right, correlation");
        // modes: how far the tail's spectrum stands over its own smoothed shape (a Gaussian tail's highest is about 11 dB)
        const std::vector<double> p = power(o.L, size_t(0.3 * sr));
        double crest = 0;
        for (size_t j = 100 * N / 48000; j < 6000 * N / 48000; ++j) { const size_t h = std::max<size_t>(20, j / 9); double m = 0; for (size_t q = j - h; q <= j + h; ++q) m += p[q]; crest = std::max(crest, p[j] / (m / double(2 * h + 1))); }
        atMost(std::string("verb.modes.") + c.name, 10 * std::log10(crest), 14, "dB", "the loudest mode over the tail round it, 100 Hz to 6 kHz", COLOUR);
        // a steady tone in: how far its line spreads (the lines' modulation), -> the share outside 10 Hz either side
        const int k = binOf(1000, sr);
        const Sig t = fxRun(c.type, c.p, both(sine(size_t(sr * 5), binHz(k, sr), sr, 0.25)), sr);
        const std::vector<double> q = power(t.L, size_t(sr * 4));
        double in = 0, out = 0;
        for (int j = 20; j < int(N / 2); ++j) (std::abs(j - k) <= 7 ? in : out) += q[size_t(j)];
        atMost(std::string("verb.steady.") + c.name, 10 * std::log10(out / in), -25, "dB", "a held 1 kHz tone: what its moving lines throw more than 10 Hz off", COLOUR);
        double dc = 0;
        for (size_t i = 0; i < x.size(); ++i) dc += o.L[i];
        atMost(std::string("verb.dc.") + c.name, dB(std::fabs(dc)), -20, "dB", "its gain at 0 Hz", COLOUR);
    }
}

// ================================================================ 12. the word length
void dithering() {
    if (!wants("dither")) return;
    const double sr = 48000;
    const int k = binOf(1000, sr);
    MixSettings m = bare(); m.bits = 12;
    const double lsb = std::pow(2, -11);
    const Sig o = masterRun(m, both(sine(N * 2, binHz(k, sr), sr, 1.2 * lsb)), sr).out;
    const std::vector<double> p = power(o.L, N);
    double harm = 0, floor = 0; int nf = 0;
    for (int h = 3; h < 12; h += 2) harm = std::max(harm, p[size_t(h * k)]);
    for (int j = 2 * k + 50; j < 12 * k; ++j) if (j % k) { floor += p[size_t(j)]; ++nf; }
    atMost("dither.harmonics", 10 * std::log10(harm / (floor / nf)), 13, "dB", "12 bits with dither, a tone just over one step: its loudest harmonic over the noise round it (noise alone: up to 11)");
    m.bits = 16;
    const Sig x { noise(16000, 0.3, 2), noise(16000, 0.3, 4) };
    const MasterRun c = masterRun(m, x, sr);
    atMost("dither.off", nullDb(x.L, c.out.L, c.latency, 6000, 15900), -140, "dB", "at 16 (clean): no rounding, no noise");
}
} // namespace

int main(int argc, char** argv) {
    std::string json;
    for (int i = 1; i < argc; ++i) {
        if (!std::strcmp(argv[i], "--only") && i + 1 < argc) only = argv[++i];
        else if (!std::strcmp(argv[i], "--json") && i + 1 < argc) json = argv[++i];
        else { std::printf("s88chain [--only PART] [--json FILE]\n"); return 2; }
    }
    const auto t0 = std::chrono::steady_clock::now();
    const isd::FlushDenormals ftz; // (as the engine's audio thread has it)
    std::printf("       %-24s %9s %-5s    %8s  %8s\n", "check", "measured", "", "limit", "room");
    cleanPath(); timing(); meters(); limiter(); equaliser(); aliasing(); dynamics(); moving(); healing(); reading(); reverbs(); dithering();
    int taste = 0;
    for (const Row& r : rows) if (r.kind == COLOUR && !(std::isfinite(r.value) && (r.below ? r.value <= r.limit : r.value >= r.limit))) ++taste;
    std::printf("%zu checks, %d missed, %d colours past their limit, %.1f s\n", rows.size(), misses, taste, std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count());
    if (rows.empty()) { std::printf("no check is called %s\n", only.c_str()); return 2; }
    if (!json.empty()) {
        FILE* f = std::fopen(json.c_str(), "w");
        if (!f) return 2;
        std::fprintf(f, "[\n");
        for (size_t i = 0; i < rows.size(); ++i) std::fprintf(f, " {\"check\":\"%s\",\"value\":%.3f,\"limit\":%.3f,\"unit\":\"%s\",\"kind\":\"%s\"}%s\n", rows[i].name.c_str(), std::isfinite(rows[i].value) ? rows[i].value : 999., rows[i].limit, rows[i].unit.c_str(), rows[i].kind == ERR ? "error" : "colour", i + 1 < rows.size() ? "," : "");
        std::fprintf(f, "]\n");
        std::fclose(f);
    }
    return misses ? 1 : 0;
}

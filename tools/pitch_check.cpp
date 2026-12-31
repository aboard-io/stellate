// Pitch, measured through the engine (a tool, not a test; the tests are in tests/s88sound.cpp): how steady a held
// note is, how wide its vibrato, how long a note takes to arrive (glide), for every factory patch and every pitched
// track of a song. Paul: "The viola in taqsim is just endless pitch wobble. Everything sounds drunk."
//
//   build/s88pitch patches [ui] [name filter]   each patch alone (no sends, the master out of the way):
//       held     one note for 2 s (C4; C2 for a bass): its offset from the note (cents, median after 150 ms), its
//                wobble (half the 5-95% range over 0.6-2 s: a vibrato's depth) and its drift (first half vs second)
//       legato   a MONO line, the second note (a third up) overlapping the first: ms until it is within 20 cents of
//                the third (5% of the interval), against the patch's glide
//       detached the same with a gap: ms to arrive (no glide asked for: one or two frames)
//   build/s88pitch song <song.json> [seconds] [ui]   each pitched track's own output (tests/Pitch.h's line()):
//       off% (frames more than 20 cents from a note), the 95th percentile distance, wobble per held note (median and
//       90th percentile), arrival per note (median, 90th percentile)
#include "../src/stellate88/Studio.h"
#include "preset_names.h"
#include "../tests/Pitch.h"
#include "../tests/Loudness.h"
#include <cstdio>
#include <cstring>
#include <numeric>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
const double SR = std::getenv("S88_SR") ? std::atof(std::getenv("S88_SR")) : 48000; // (S88_SR=44100: another rate)
constexpr int BLOCK = 256;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

struct Rig {
    std::string lib, wav, tj, tw;
    std::unique_ptr<Studio> fresh() const {
        auto st = std::make_unique<Studio>();
        st->loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        st->prepare(SR, BLOCK);
        return st;
    }
};

// a patch alone on one track (mode 0 POLY, 1 MONO): the events (seconds, note, on) rendered for secs
std::vector<float> renderPatch(const Rig& rig, const Json& patch, int mode, const std::vector<std::tuple<double, int, bool>>& ev, double secs) {
    auto st = rig.fresh();
    bool ok = false;
    Json song = Json::parse("{\"v\":5,\"name\":\"P\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"level\":100,\"sends\":[0,0,0]}],\"master\":76.923077,"
                            "\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":1}}", &ok);
    Json& tr = song.find("tracks")->at(0);
    tr.set("mode", Json(mode));
    tr.set("patch", patch);
    st->setSong(song, true);
    Engine& e = st->engine();
    std::vector<float> L(BLOCK), R(BLOCK), out;
    e.process(L.data(), R.data(), nullptr, BLOCK); // the song arrives
    size_t k = 0;
    for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
        const double t = double(b) * BLOCK / SR;
        while (k < ev.size() && std::get<0>(ev[k]) <= t) { if (std::get<2>(ev[k])) e.noteOn(0, std::get<1>(ev[k]), 100); else e.noteOff(0, std::get<1>(ev[k])); ++k; }
        e.process(L.data(), R.data(), nullptr, BLOCK);
        for (int i = 0; i < BLOCK; ++i) out.push_back(0.5f * (L[size_t(i)] + R[size_t(i)]));
    }
    return out;
}

// the tone of a track: its long-term spectrum (Hann frames of 4096, power averaged): the centroid (Hz) and the share of
// the energy in 2-5 kHz (where a nasal, whiny or harsh sound puts it), from the frames within 30 dB of the loudest
struct Tone { double centroid = 0, presence = 0; };
Tone toneOf(const std::vector<float>& x) {
    const size_t N = 4096;
    std::vector<double> pw(N / 2, 0), fe;
    for (size_t a = 0; a + N <= x.size(); a += N / 2) { double e = 0; for (size_t i = 0; i < N; ++i) e += double(x[a + i]) * x[a + i]; fe.push_back(e); }
    if (fe.empty()) return {};
    const double top = *std::max_element(fe.begin(), fe.end());
    size_t k = 0;
    for (size_t a = 0; a + N <= x.size(); a += N / 2, ++k) {
        if (fe[k] < top * 1e-3 || fe[k] <= 0) continue;
        std::vector<std::complex<double>> b(N);
        for (size_t i = 0; i < N; ++i) b[i] = double(x[a + i]) * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(N)));
        meas::fft(b);
        for (size_t i = 0; i < N / 2; ++i) pw[i] += std::norm(b[i]);
    }
    double tot = 0, cw = 0, pr = 0;
    for (size_t i = 1; i < N / 2; ++i) { const double hz = double(i) * SR / double(N); tot += pw[i]; cw += pw[i] * hz; if (hz >= 2000 && hz < 5000) pr += pw[i]; }
    return tot > 0 ? Tone { cw / tot, 100 * pr / tot } : Tone {};
}

// cents of the frames in [t0, t1) against a note
std::vector<double> centsIn(const std::vector<pitch::Frame>& fr, double t0, double t1, int note) {
    std::vector<double> c;
    const double ref = 440 * std::pow(2.0, (note - 69) / 12.0);
    double top = -200;
    for (const auto& f : fr) if (f.hz > 0) top = std::max(top, f.db);
    for (const auto& f : fr) if (f.t >= t0 && f.t < t1 && f.hz > 0 && f.db > top - 35) { double x = pitch::cents(f.hz, ref); while (x > 600) x -= 1200; while (x < -600) x += 1200; c.push_back(x); }
    return c;
}

// struck bars and tines (tools/tune_library.py's MALLETS): pitched by their fundamental, the stronger of the spectrum's
// peaks within 70 cents of the root and of twice it (a parabola's top on the log magnitude), in cents from the root
const char* const MALLETS[] = { "BALAFON", "MARIMBA", "XYLOPHONE", "VIBES", "VIBRAPHONE", "GLOCKENSPIEL", "KALIMBA", "CELESTA", "MUSIC BOX" };
double fundamentalCents(const std::vector<float>& x, double t0, double t1, double rootHz) {
    const size_t a = size_t(t0 * SR), b = std::min(x.size(), size_t(t1 * SR));
    size_t N = 1;
    while (N < (b - a) * 8) N <<= 1;
    std::vector<std::complex<double>> s(N);
    for (size_t i = a; i < b; ++i) s[i - a] = double(x[i]) * (0.5 - 0.5 * std::cos(2 * M_PI * double(i - a) / double(b - a - 1)));
    meas::fft(s);
    double best = 0, cents = 0;
    for (int k = 1; k <= 2; ++k) {
        const size_t lo = size_t(k * rootHz * std::pow(2.0, -70 / 1200.0) * double(N) / SR), hi = size_t(k * rootHz * std::pow(2.0, 70 / 1200.0) * double(N) / SR);
        size_t i = lo;
        for (size_t j = lo; j <= hi; ++j) if (std::abs(s[j]) > std::abs(s[i])) i = j;
        if (i <= lo || i >= hi || std::abs(s[i]) <= best) continue;
        const double l = std::log(std::abs(s[i - 1]) + 1e-12), c = std::log(std::abs(s[i]) + 1e-12), r = std::log(std::abs(s[i + 1]) + 1e-12);
        const double den = l - 2 * c + r, off = den != 0 ? 0.5 * (l - r) / den : 0;
        best = std::abs(s[i]);
        cents = pitch::cents((double(i) + off) * SR / double(N) / k, rootHz);
    }
    return cents;
}
// ms after t0 until the pitch is within tol cents of the note (and stays for three frames); -1 never
double arrival(const std::vector<pitch::Frame>& fr, double t0, int note, double tol) {
    const double ref = 440 * std::pow(2.0, (note - 69) / 12.0);
    int run = 0;
    for (const auto& f : fr) {
        if (f.t < t0 + 0.0215) continue; // the frame's window must start after the note does
        const bool in = f.hz > 0 && std::fabs(pitch::cents(f.hz, ref)) <= tol;
        run = in ? run + 1 : 0;
        if (run == 3) return std::max(0.0, (f.t - 0.02 - 0.0215 - t0) * 1000);
    }
    return -1;
}
} // namespace

int main(int argc, char** argv) {
    const std::string mode = argc > 1 ? argv[1] : "patches";
    std::string ui = "ui";
    if (mode == "song" && argc > 4) ui = argv[4];
    if (mode == "patches" && argc > 2) ui = argv[2];
    if (mode == "notes" && argc > 3) ui = argv[3];
    if (mode == "zones" && argc > 2) ui = argv[2];
    Rig rig { readFile(ui + "/samples.json"), readFile(ui + "/samples.wav"), readFile(ui + "/tables.json"), readFile(ui + "/tables.wav") };
    bool ok = false;
    if (mode == "patches") {
        const std::string filter = argc > 3 ? argv[3] : "";
        Json list = Json::parse(readFile(ui + "/presets/patches.json"), &ok);
        std::printf("%-20s %-7s %6s %7s %6s | %6s %7s | %6s %6s\n", "PATCH", "CAT", "offset", "wobble", "drift", "glide", "legato", "detach", "");
        for (const auto& item : list.items()) {
            const std::string name = item["name"].str("?");
            if (!filter.empty() && name.find(filter) == std::string::npos) continue;
            const bool bass = item["cat"].str("") == "Bass";
            const int n = bass ? 36 : 60;
            const auto held = pitch::track(renderPatch(rig, item["patch"], 0, { { 0.0, n, true }, { 2.0, n, false } }, 2.2), SR);
            const auto c0 = centsIn(held, 0.15, 2.0, n), ca = centsIn(held, 0.6, 1.3, n), cb = centsIn(held, 1.3, 2.0, n), cl = centsIn(held, 0.6, 2.0, n);
            const double off = pitch::pct(c0, 50), wob = (pitch::pct(cl, 95) - pitch::pct(cl, 5)) / 2, drift = cl.size() > 20 ? pitch::pct(cb, 50) - pitch::pct(ca, 50) : 0;
            const auto leg = pitch::track(renderPatch(rig, item["patch"], 1, { { 0.0, n, true }, { 0.5, n + 4, true }, { 0.55, n, false }, { 1.2, n + 4, false } }, 1.3), SR);
            const auto det = pitch::track(renderPatch(rig, item["patch"], 1, { { 0.0, n, true }, { 0.4, n, false }, { 0.5, n + 4, true }, { 1.2, n + 4, false } }, 1.3), SR);
            std::printf("%-20s %-7s %+6.1f %7.1f %+6.1f | %6.0f %7.0f | %6.0f   %s\n", name.c_str(), item["cat"].str("").c_str(), off, c0.size() > 10 ? wob : -1.0, drift,
                        item["patch"]["glide"].num(0), arrival(leg, 0.5, n + 4, 20), arrival(det, 0.5, n + 4, 20), c0.size() > 10 ? "" : "(unpitched or too short)");
        }
        return 0;
    }
    if (mode == "zones") { // every pitched zone of the library at its root, through a SAMPLE operator: cents from the note
        // (YIN: the waveform's period, as the ear's periodicity pitch; a piano's stretched partials pull it sharp)
        // build/s88pitch zones [ui] [GROUP]: one group's zones, each with its frames
        const std::string only = argc > 3 ? argv[3] : "";
        Json meta = Json::parse(rig.lib, &ok);
        int n3 = 0, n5 = 0, n = 0;
        for (const auto& z : meta.items()) {
            const std::string g = z["group"].str(""), cat = z["cat"].str("");
            if (cat == "DRUM" || cat == "PERC" || cat == "FOUND") continue;
            if (!only.empty() && g != only) continue;
            const int root = int(z["root"].integer(60));
            Json p = Json::parse("{\"name\":\"Z\",\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":[{\"type\":\"SAMPLE\",\"rrMode\":0,\"keytrack\":1,\"level\":100,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":50}}]}", &ok);
            p.find("ops")->at(0).set("sample", Json(g));
            // the search reaches below the root (it stopped at 50 Hz: TINE EP's zone at 31, 49 Hz, read +17 cents)
            const double rootHz = 440 * std::pow(2.0, (root - 69) / 12.0);
            const auto x = renderPatch(rig, p, 0, { { 0.0, root, true }, { 1.0, root, false } }, 1.05);
            const auto fr = pitch::track(x, SR, 0.01, 0.043, std::min(50.0, rootHz * 0.8));
            const auto c = centsIn(fr, 0.1, 0.95, root);
            if (!only.empty())
                for (const auto& f : fr)
                    if (f.t >= 0.1 && f.t < 0.95) std::printf("  %.2f s %8.2f Hz %+7.1f cents  ap %.2f %6.1f dB\n", f.t, f.hz, f.hz > 0 ? pitch::cents(f.hz, rootHz) : 0.0, f.ap, f.db);
            // a struck bar or tine by its fundamental, as tools/tune_library.py tunes it (its period is no pitch)
            const bool mallet = std::find(std::begin(MALLETS), std::end(MALLETS), g) != std::end(MALLETS);
            if (!mallet && c.size() < 10) continue;
            const double m = mallet ? fundamentalCents(x, 0.04, 1.0, rootHz) : pitch::pct(c, 50);
            ++n; n3 += std::fabs(m) <= 3; n5 += std::fabs(m) <= 5;
            std::printf("%-16s root %3d  %+6.1f cents (tune %+.1f)%s\n", g.c_str(), root, m, z["tune"].num(0), mallet ? " (fundamental)" : "");
        }
        std::printf("%d zones: %d within 3 cents, %d within 5\n", n, n3, n5);
        return 0;
    }
    if (mode == "fx" && argc > 3) { // a song's effects on a pure tone: a sine on track N's sends, held 2 s, then the tail
        Json song = Json::parse(readFile(argv[2]), &ok);
        const int tn = std::atoi(argv[3]);
        for (int note : { 48, 60, 72 }) {
            auto st = rig.fresh();
            Json s2 = song;
            Json tr = song["tracks"][size_t(tn)];
            tr.set("mode", Json(1));
            tr.set("patch", Json::parse("{\"name\":\"SINE\",\"algo\":11,\"filter\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":5,\"d\":100,\"s\":100,\"r\":30}}]}", &ok));
            tr.set("inserts", Json::array());
            if (argc > 4) { const int only = std::atoi(argv[4]); Json sd = Json::array(); for (int k = 0; k < 3; ++k) sd.push(Json(k == only ? tr["sends"][size_t(k)].num(0) : 0.0)); tr.set("sends", sd); }
            Json tracks = Json::array();
            tracks.push(tr);
            s2.set("tracks", tracks);
            s2.set("mix", Json::parse("{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}", &ok));
            st->setSong(s2, true);
            Engine& e = st->engine();
            std::vector<float> L(BLOCK), R(BLOCK), m;
            e.process(L.data(), R.data(), nullptr, BLOCK);
            for (int b = 0; b < int(4.0 * SR / BLOCK); ++b) {
                const double t = double(b) * BLOCK / SR;
                if (b == 0) e.noteOn(0, note, 100);
                if (t >= 2.0 && t < 2.0 + double(BLOCK) / SR) e.noteOff(0, note);
                e.process(L.data(), R.data(), nullptr, BLOCK);
                for (int i = 0; i < BLOCK; ++i) m.push_back(0.5f * (L[size_t(i)] + R[size_t(i)]));
            }
            const auto fr = pitch::track(m, SR, 0.01, 0.043, 50, 1800, 0.35, -90);
            auto stat = [&](double a, double b) { auto c = centsIn(fr, a, b, note); return std::make_pair(c.size() > 5 ? pitch::pct(c, 50) : 999.0, c.size() > 5 ? (pitch::pct(c, 95) - pitch::pct(c, 5)) / 2 : 0.0); };
            const auto held = stat(0.3, 1.9), tail = stat(2.15, 3.8);
            // the tail's average frequency, from its long-term spectrum (Hann, zero-padded to 2^17, a parabola on the peak)
            auto peak = [&](double a, double b) {
                const size_t N = 1 << 17, i0 = size_t(a * SR), len = std::min(size_t((b - a) * SR), N);
                std::vector<std::complex<double>> X(N);
                for (size_t i = 0; i < len && i0 + i < m.size(); ++i) X[i] = m[i0 + i] * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(len)));
                meas::fft(X);
                const double f0 = 440 * std::pow(2.0, (note - 69) / 12.0), bin = SR / double(N);
                size_t lo = size_t(f0 * 0.94 / bin), hi = size_t(f0 * 1.06 / bin), k = lo;
                for (size_t i = lo; i <= hi; ++i) if (std::abs(X[i]) > std::abs(X[k])) k = i;
                const double y0 = std::log(std::abs(X[k - 1]) + 1e-30), y1 = std::log(std::abs(X[k]) + 1e-30), y2 = std::log(std::abs(X[k + 1]) + 1e-30);
                const double off = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2);
                return pitch::cents((double(k) + off) * bin, f0);
            };
            std::printf("%s track %d, a sine at %d: held %+.1f cents (wobble %.1f), the tail %+.1f cents (wobble %.1f; its spectrum's peak %+.2f cents)\n", song["name"].str("?").c_str(), tn, note, held.first, held.second, tail.first, tail.second, peak(2.15, 3.8));
        }
        return 0;
    }
    if (mode == "voice") { // the VOICE operator (the formant choir): held and legato notes across the range
        // Paul: "the speech synthesis pitch is slightly off". Each row: a held note (1.6 s) then a legato note a third
        // up (overlapping 50 ms). mean = the median cents from the written note over 0.3-1.5 s; settle = ms from the
        // note's start until it is within 10 cents of where it ends up (three frames); drift = the second half's median
        // less the first's; legato = the second note's mean and settle. vib 0 unless the column says so.
        Json list = Json::parse(readFile(ui + "/presets/patches.json"), &ok);
        Json base;
        for (const auto& item : list.items()) if (presetIs(item, "Cantor, sung")) base = item["patch"];
        const int slopArg = argc > 2 ? std::atoi(argv[2]) : 15;
        std::printf("VOICE (slop %d)\n%-6s %-7s %4s %5s %4s | %7s %7s %7s | %7s %7s\n", slopArg, "NOTE", "TYPE", "SING", "VOWEL", "VIB", "mean", "settle", "drift", "legato", "settle");
        const char* VT[] = { "BASS", "TENOR", "ALTO", "SOPRANO" };
        std::vector<double> means1, means2, means4;
        for (int note : { 36, 43, 48, 55, 60, 67, 72 }) {
            const int vt = note < 45 ? 0 : note < 55 ? 1 : note < 65 ? 2 : 3;
            for (int singers : { 1, 2, 4 }) for (int vowel : { -64, 0, 64 }) for (int vib : { 0, 30 }) {
                if (vib && (vowel != 0 || singers == 2)) continue;
                Json p = base;
                Json* op = &p.find("ops")->at(0);
                op->set("choir", Json(singers)); op->set("harmony", Json(0)); op->set("voiceType", Json(vt)); op->set("vowel", Json(vowel));
                op->set("env", Json::parse("{\"a\":20,\"d\":800,\"s\":90,\"r\":300}", &ok));
                p.find("speech")->set("vib", Json(vib));
                p.set("slop", Json(slopArg));
                const auto fr = pitch::track(renderPatch(rig, p, 1, { { 0.0, note, true }, { 1.6, note + 4, true }, { 1.65, note, false }, { 2.8, note + 4, false } }, 2.9), SR);
                auto med = [&](double a, double b, int n) { auto c = centsIn(fr, a, b, n); return c.size() > 5 ? pitch::pct(c, 50) : 999.0; };
                const double m = med(0.3, 1.5, note), d = med(0.9, 1.5, note) - med(0.3, 0.9, note), m2 = med(1.95, 2.75, note + 4);
                auto settle = [&](double t0, int n, double target) { // within 10 cents of the note's own median
                    const double ref = 440 * std::pow(2.0, (n - 69) / 12.0) * std::pow(2.0, target / 1200);
                    int run = 0;
                    for (const auto& f : fr) { if (f.t < t0 + 0.0215) continue; run = f.hz > 0 && std::fabs(pitch::cents(f.hz, ref)) <= 10 ? run + 1 : 0; if (run == 3) return (f.t - 0.02 - 0.0215 - t0) * 1000; }
                    return -1.0;
                };
                std::printf("%-6d %-7s %4d %5d %4d | %+7.1f %7.0f %+7.1f | %+7.1f %7.0f\n", note, VT[vt], singers, vowel, vib, m, settle(0, note, m), d, m2, settle(1.6, note + 4, m2));
                if (!vib && m < 900) (singers == 1 ? means1 : singers == 2 ? means2 : means4).push_back(m);
            }
        }
        auto avg = [](const std::vector<double>& v) { return v.empty() ? 0.0 : std::accumulate(v.begin(), v.end(), 0.0) / double(v.size()); };
        std::printf("the means' mean (no vibrato): 1 singer %+.1f cents, 2 singers %+.1f, 4 singers %+.1f\n", avg(means1), avg(means2), avg(means4));
        return 0;
    }
    if (mode == "notes" && argc > 2) { // one patch's tuning across the keyboard (sample zones, stretch): cents per note
        Json list = Json::parse(readFile(ui + "/presets/patches.json"), &ok);
        for (const auto& item : list.items()) {
            if (!presetIs(item, argv[2])) continue;
            std::printf("%s:", argv[2]);
            for (int n = 28; n <= 96; n += 4) {
                const auto fr = pitch::track(renderPatch(rig, item["patch"], 0, { { 0.0, n, true }, { 1.0, n, false } }, 1.1), SR);
                const auto c = centsIn(fr, 0.15, 0.9, n);
                if (c.size() > 10) std::printf(" %d:%+.0f", n, pitch::pct(c, 50)); else std::printf(" %d:?", n);
            }
            std::printf("\n");
        }
        return 0;
    }
    if (mode == "song" && argc > 2) {
        const double secs = argc > 3 ? std::atof(argv[3]) : 60;
        Json song = Json::parse(readFile(argv[2]), &ok);
        if (!ok) { std::printf("can't read %s\n", argv[2]); return 1; }
        auto st = rig.fresh();
        st->setSong(song, true);
        Engine& e = st->engine();
        const int nt = int(song["tracks"].size());
        std::vector<float> L(BLOCK), R(BLOCK);
        std::vector<std::vector<float>> to(size_t(2 * numTracks), std::vector<float>(BLOCK));
        float* outs[2 * numTracks];
        for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
        std::vector<std::vector<float>> tm(static_cast<size_t>(nt));
        e.process(L.data(), R.data(), outs, BLOCK);
        st->setTransport(1, 0, 0, -1);
        st->command({ Command::Play });
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
            e.process(L.data(), R.data(), outs, BLOCK);
            for (int t = 0; t < nt; ++t) for (int i = 0; i < BLOCK; ++i) tm[size_t(t)].push_back(0.5f * (to[size_t(2 * t)][size_t(i)] + to[size_t(2 * t + 1)][size_t(i)]));
        }
        std::printf("%s (%.0f s)\n%-12s %-16s %-4s %6s %6s %6s %6s %7s %7s %7s %7s\n", song["name"].str("?").c_str(), secs, "TRACK", "PATCH", "MODE", "bias", "off%", "dev95", "notes", "wobble", "wob90", "arrive", "arr90");
        std::printf("%*s(and the tone: the spectral centroid in Hz, the share of the energy in 2-5 kHz)\n", 0, "");
        for (int t = 0; t < nt; ++t) {
            const Json& tj = song["tracks"][t];
            if (tj["mode"].integer(0) == 3) continue;
            const auto frames = pitch::track(tm[size_t(t)], SR);
            const auto s = pitch::line(frames);
            if (const char* tr = std::getenv("S88_TRACE")) if (tj["name"].str("") == tr) // the frames: seconds, the MIDI pitch, dB
                for (const auto& f : frames) if (f.hz > 0) std::printf("  %.2f %.2f %.0f\n", f.t, pitch::midiOf(f.hz), f.db);
            const char* md = tj["mode"].integer(0) == 1 ? "MONO" : "POLY";
            if (s.frames < 50) { std::printf("%-12s %-16s %-4s (too little pitched sound)\n", tj["name"].str("?").c_str(), tj["patch"]["name"].str("").c_str(), md); continue; }
            const Tone tn = toneOf(tm[size_t(t)]);
            std::printf("%-12s %-16s %-4s %+6.1f %6.1f %6.1f %6d %7.1f %7.1f %7.0f %7.0f   %5.0f Hz %5.1f%%\n", tj["name"].str("?").c_str(), tj["patch"]["name"].str("").c_str(), md,
                        s.bias, s.off, s.devP95, s.notes, s.wobble, s.wobbleP90, s.arrive, s.arriveP90, tn.centroid, tn.presence);
        }
        return 0;
    }
    std::printf("usage: s88pitch patches [ui] [name filter] | s88pitch song <song.json> [seconds] [ui]\n");
    return 1;
}

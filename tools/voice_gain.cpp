// The formant choir's gain staging, measured (a tool, not a test; the test is in tests/s88tune.cpp). Paul: "Choir voices
// now distort -- even lower volumes. They saturate." Each stage of a VOICE note's path, its peak and crest:
//   choir    Choir::run's output (the glottis, the tract, the output stage's lift, the vowel evening), 1..4 singers,
//            vowels IY AH UW, held and a legato word into another, C2..C5
//   engine   the patch on a track (the operator, the voice's drive and filter, the track's inserts, EQ, trim and
//            strip, the master): the track's output and the master's, and how linear each is: the same note at the
//            operator's level 100 and at 50, and at the track's level 100 and 50 (a linear path halves exactly;
//            what does not is the distortion, dB under the signal)
//   build/s88voicegain [ui]
#include "../src/stellate88/Speech.h"
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <complex>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 256;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
struct PC { double peak = 0, rms = 0; };
PC pc(const std::vector<float>& x, size_t a = 0) {
    PC r; double s = 0; size_t n = 0;
    for (size_t i = a; i < x.size(); ++i) { r.peak = std::max(r.peak, double(std::fabs(x[i]))); s += double(x[i]) * x[i]; ++n; }
    r.rms = n ? std::sqrt(s / double(n)) : 0;
    return r;
}
double db(double x) { return 20 * std::log10(std::max(x, 1e-12)); }
// the residual of a against k x b, dB under a
double residual(const std::vector<float>& a, const std::vector<float>& b, double k) {
    double e = 0, s = 0;
    for (size_t i = 0; i < std::min(a.size(), b.size()); ++i) { const double d = a[i] - k * b[i]; e += d * d; s += double(a[i]) * a[i]; }
    return 10 * std::log10(std::max(e, 1e-30) / std::max(s, 1e-30));
}
std::string lib, wav, tj, tw;
std::unique_ptr<Studio> fresh() {
    auto st = std::make_unique<Studio>();
    st->loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
    st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st->prepare(SR, BLOCK);
    return st;
}
struct Render { std::vector<float> track, master; };
// a patch on one MONO track with a lyric, notes (start s, note, length s), the track's level, the velocity, the mix
Render render(const Json& patch, const std::string& lyric, const std::vector<std::tuple<double, int, double>>& notes, double level, int vel, const std::string& mix, double secs) {
    auto st = fresh();
    bool ok = false;
    Json song = Json::parse("{\"v\":5,\"name\":\"V\",\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"mode\":1,\"sends\":[0,0,0]}],\"master\":85}", &ok);
    Json& tr = song.find("tracks")->at(0);
    tr.set("patch", patch);
    tr.set("level", Json(level));
    tr.set("lyric", Json(lyric));
    song.set("mix", Json::parse(mix, &ok));
    st->setSong(song, true);
    Engine& e = st->engine();
    std::vector<float> L(BLOCK), R(BLOCK);
    std::vector<std::vector<float>> to(size_t(2 * numTracks), std::vector<float>(BLOCK));
    float* outs[2 * numTracks];
    for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
    e.process(L.data(), R.data(), outs, BLOCK);
    Render r;
    std::vector<std::pair<double, std::pair<int, bool>>> ev;
    for (const auto& [s, n, l] : notes) { ev.push_back({ s, { n, true } }); ev.push_back({ s + l, { n, false } }); }
    std::sort(ev.begin(), ev.end(), [](const auto& a, const auto& b) { return a.first < b.first || (a.first == b.first && a.second.second > b.second.second); });
    size_t k = 0;
    for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
        const double t = double(b) * BLOCK / SR;
        while (k < ev.size() && ev[k].first <= t) { if (ev[k].second.second) e.noteOn(0, ev[k].second.first, vel); else e.noteOff(0, ev[k].second.first); ++k; }
        e.process(L.data(), R.data(), outs, BLOCK);
        for (int i = 0; i < BLOCK; ++i) { r.track.push_back(to[0][size_t(i)]); r.master.push_back(L[size_t(i)]); }
    }
    return r;
}
} // namespace

int main(int argc, char** argv) {
    const std::string ui = argc > 1 ? argv[1] : "ui";
    lib = readFile(ui + "/samples.json"); wav = readFile(ui + "/samples.wav"); tj = readFile(ui + "/tables.json"); tw = readFile(ui + "/tables.wav");
    bool ok = false;
    if (argc > 3 && std::string(argv[2]) == "song") { // build/s88voicegain ui song file.json [secs] [voice trim dB]
        // a demo as it plays: each track's output (after its strip), the master's limiter, glue and tape, the true peak
        Json song = Json::parse(readFile(argv[3]), &ok);
        const double secs = argc > 4 ? std::atof(argv[4]) : 60, trim = argc > 5 ? std::atof(argv[5]) : 0;
        if (const char* solo = std::getenv("S88_SOLO")) for (auto& tr : song.find("tracks")->items()) if (std::string(solo).find("," + tr["name"].str("") + ",") != std::string::npos) tr.set("solo", Json(1));
        if (const char* mute = std::getenv("S88_MUTE")) for (auto& tr : song.find("tracks")->items()) if (std::string(mute).find("," + tr["name"].str("") + ",") != std::string::npos) tr.set("mute", Json(1));
        if (trim != 0) for (auto& tr : song.find("tracks")->items()) { bool v = false; for (const auto& op : tr["patch"]["ops"].items()) v = v || op["type"].str("") == "VOICE"; if (v) tr.set("level", Json(tr["level"].num(80) * std::pow(10.0, trim / 20))); }
        auto st = fresh();
        st->setSong(song, true);
        Engine& e = st->engine();
        const int nt = int(song["tracks"].size());
        std::vector<float> L(BLOCK), R(BLOCK), m;
        std::vector<std::vector<float>> to(size_t(2 * numTracks), std::vector<float>(BLOCK)), tm(static_cast<size_t>(nt));
        float* outs[2 * numTracks];
        for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
        e.process(L.data(), R.data(), outs, BLOCK);
        st->setTransport(1, 0, 0, -1);
        st->command({ Command::Play });
        double lim = 0, glue = 0, tape = -100, limT = 0;
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
            e.process(L.data(), R.data(), outs, BLOCK);
            for (int t = 0; t < nt; ++t) for (int i = 0; i < BLOCK; ++i) tm[size_t(t)].push_back(std::max(std::fabs(to[size_t(2 * t)][size_t(i)]), std::fabs(to[size_t(2 * t + 1)][size_t(i)])));
            for (int i = 0; i < BLOCK; ++i) m.push_back(std::max(std::fabs(L[size_t(i)]), std::fabs(R[size_t(i)])));
            const Status s = e.status();
            lim = std::max(lim, double(s.mix.limiterGr)); limT += s.mix.limiterGr > 0.5 ? double(BLOCK) / SR : 0;
            glue = std::max({ glue, double(s.mix.glueGr[0]), double(s.mix.glueGr[1]), double(s.mix.glueGr[2]) });
            tape = std::max(tape, double(s.mix.tapeDb));
        }
        std::printf("%s (%.0f s, the voices %+.0f dB): master peak %+.1f dBFS, limiter up to %.1f dB (%.1f s over 0.5 dB), glue up to %.1f dB, tape %.1f dB\n",
                    song["name"].str("?").c_str(), secs, trim, db(pc(m).peak), lim, limT, glue, tape);
        for (int t = 0; t < nt; ++t) { const PC p = pc(tm[size_t(t)]); const auto& v = tm[size_t(t)]; const size_t at = size_t(std::max_element(v.begin(), v.end()) - v.begin()); std::printf("   (at %.3f s)", double(at) / SR); std::printf("   %-12s %-14s peak %+6.1f rms %+6.1f crest %5.1f\n", song["tracks"][t]["name"].str("?").c_str(), song["tracks"][t]["patch"]["name"].str("").c_str(), db(p.peak), db(p.rms), db(p.peak) - db(p.rms)); }
        return 0;
    }
    if (argc > 2 && std::string(argv[2]) == "ensemble") { // build/s88voicegain ui ensemble [engine]
        // how alike a choir's singers are: four in unison on a held vowel, each singer's own output (Choir::each), the
        // correlation of each pair over 2 s (100 ms windows, the median: a choir's singers are not one waveform), and
        // how the choir's level builds against one singer's (+6 dB for four alike in level but not in phase, +12 in
        // phase); and a chord's inharmonic share (THD+N, as "thd") at 44.1, 48 and 96 kHz
        const int eng = argc > 3 ? std::atoi(argv[3]) : 0;
        std::printf("%-5s %-7s %-4s %9s %9s %9s\n", "NOTE", "TYPE", "VOW", "corr med", "corr max", "build dB");
        for (int note : { 48, 60, 72, 79 }) for (const char* vw : { "AA", "IY" }) {
            Seg g; phoneme(vw, g);
            const int vt = note < 55 ? VT_TENOR : note < 65 ? VT_ALTO : VT_SOPRANO;
            double one = 0;
            for (int singers : { 1, 4 }) {
                Choir c; ChoirSetup su; su.singers = singers; su.voiceType = vt; su.note = note; su.seed = 7;
                for (int k = 0; k < 4; ++k) su.engines[k] = eng;
                c.start(&g, 1, 0, false, su, SR);
                ChoirCtl cc; cc.hz = 440 * std::pow(2.0, (note - 69) / 12.0); cc.effort = 80;
                std::vector<std::vector<float>> each(4);
                std::vector<float> y;
                for (int b = 0; b < int(3.0 * SR / 16); ++b) { c.control(16, cc); for (int i = 0; i < 16; ++i) { float L, R; c.run(0, L, R); y.push_back(0.5f * (L + R)); for (int k = 0; k < 4; ++k) each[size_t(k)].push_back(c.each[k]); } }
                const PC p = pc(y, size_t(1.0 * SR));
                if (singers == 1) { one = p.rms; continue; }
                std::vector<double> cs;
                double mx = -1;
                for (int a = 0; a < 4; ++a) for (int b = a + 1; b < 4; ++b) {
                    std::vector<double> w;
                    for (size_t i = size_t(SR); i + 4800 <= each[0].size(); i += 4800) {
                        double xy = 0, xx = 0, yy = 0;
                        for (size_t k = i; k < i + 4800; ++k) { const double x = each[size_t(a)][k], z = each[size_t(b)][k]; xy += x * z; xx += x * x; yy += z * z; }
                        w.push_back(xy / std::sqrt(std::max(xx * yy, 1e-30)));
                    }
                    std::sort(w.begin(), w.end());
                    cs.push_back(w[w.size() / 2]); mx = std::max(mx, w.back());
                }
                std::sort(cs.begin(), cs.end());
                std::printf("%-5d %-7s %-4s %9.2f %9.2f %+9.1f\n", note, vt == VT_TENOR ? "TENOR" : vt == VT_ALTO ? "ALTO" : "SOPRANO", vw, cs[cs.size() / 2], mx, db(p.rms) - db(one));
            }
        }
        return 0;
    }
    if (argc > 2 && std::string(argv[2]) == "thd") { // a held vowel from a steady glottis (ROBOT: no jitter, shimmer or breath)
        // what is not a harmonic of f0: aliases and any nonlinearity, dB under the whole (THD+N, the harmonics being the
        // tract's and wanted). 4 s; the last 2 s, Hann, 2^17; a harmonic is its bin and the four either side
        // (build/s88voicegain ui thd [engine] [rate]: KLATT and 48 kHz unless given)
        const int eng = argc > 3 ? std::atoi(argv[3]) : 0;
        const double SR = argc > 4 ? std::atof(argv[4]) : 48000;
        std::printf("%-5s %-6s %8s %8s\n", "NOTE", "VOWEL", "THD+N", "peak");
        for (int note : { 36, 48, 60, 67, 72, 79, 84 }) for (const char* vw : { "IY", "AA", "UW" }) {
            Seg g; phoneme(vw, g);
            Choir c; ChoirSetup su; su.singers = 1; su.voiceType = VT_ROBOT; su.note = note; su.engines[0] = eng;
            c.start(&g, 1, 0, false, su, SR);
            const double hz = 440 * std::pow(2.0, (note - 69) / 12.0);
            ChoirCtl cc; cc.hz = hz; cc.vibDepth = 0;
            std::vector<float> y;
            for (int b = 0; b < int(4.0 * SR / 16); ++b) { c.control(16, cc); for (int i = 0; i < 16; ++i) { float L, R; c.run(0, L, R); y.push_back((L + R) * 0.5f); } }
            const size_t N = 1 << 17, a = y.size() - N;
            std::vector<std::complex<double>> X(N);
            for (size_t i = 0; i < N; ++i) X[i] = y[a + i] * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(N)));
            // a small FFT (radix 2)
            for (size_t i = 1, j = 0; i < N; ++i) { size_t bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) std::swap(X[i], X[j]); }
            for (size_t len = 2; len <= N; len <<= 1) { const double ang = -2 * M_PI / double(len); const std::complex<double> wl(std::cos(ang), std::sin(ang));
                for (size_t i = 0; i < N; i += len) { std::complex<double> w(1); for (size_t j = 0; j < len / 2; ++j) { const auto u = X[i + j], v = X[i + j + len / 2] * w; X[i + j] = u + v; X[i + j + len / 2] = u - v; w *= wl; } } }
            const double bin = SR / double(N);
            double tot = 0, harm = 0;
            std::vector<bool> isH(N / 2, false);
            for (int k = 1; k * hz < SR / 2; ++k) { const long c0 = std::lround(k * hz / bin); for (long q = c0 - 4; q <= c0 + 4; ++q) if (q > 0 && q < long(N / 2)) isH[size_t(q)] = true; }
            for (size_t i = 2; i < N / 2; ++i) { const double p = std::norm(X[i]); tot += p; if (isH[i]) harm += p; }
            const PC p = pc(y, size_t(SR));
            std::printf("%-5d %-6s %+8.1f %+8.1f\n", note, vw, 10 * std::log10(std::max(tot - harm, 1e-30) / tot), db(p.peak));
        }
        return 0;
    }
    // ---- the choir alone
    std::printf("CHOIR::run (the operator's input), peak and crest (dB), over a held vowel and a legato word into another\n");
    std::printf("%-5s %-4s %-8s %8s %8s %8s\n", "NOTE", "SING", "VOWEL", "peak", "rms", "crest");
    double worst = 0;
    for (int note : { 36, 48, 60, 72 }) for (int singers : { 1, 2, 4 }) for (const char* vw : { "IY", "AA", "UW" }) {
        Seg segs[2];
        phoneme(vw, segs[0]);
        phoneme("AA", segs[1]);
        Choir c;
        ChoirSetup su;
        su.singers = singers;
        su.voiceType = note < 45 ? VT_BASS : note < 55 ? VT_TENOR : note < 65 ? VT_ALTO : VT_SOPRANO;
        su.note = note;
        c.start(segs, 1, 0, false, su, SR);
        const double hz = 440 * std::pow(2.0, (note - 69) / 12.0);
        std::vector<float> y;
        ChoirCtl cc; cc.hz = hz;
        for (int b = 0; b < int(2.0 * SR / 16); ++b) {
            c.control(16, cc);
            for (int i = 0; i < 16; ++i) { float L, R; c.run(0, L, R); y.push_back((L + R) * 0.5f); }
            if (b == int(1.0 * SR / 16)) c.start(segs + 1, 1, 0, false, su, SR); // legato: the next word, sung straight on
        }
        const PC p = pc(y, size_t(0.1 * SR));
        worst = std::max(worst, p.peak);
        std::printf("%-5d %-4d %-8s %+8.1f %+8.1f %8.1f\n", note, singers, vw, db(p.peak), db(p.rms), db(p.peak) - db(p.rms));
    }
    std::printf("the loudest: %+.1f dBFS\n\n", db(worst));
    // ---- the engine: every VOICE preset, 4 singers, velocity 127
    Json list = Json::parse(readFile(ui + "/presets/patches.json"), &ok);
    const std::string mixOff = "{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}", mixOn = "{}";
    std::printf("THE ENGINE: each VOICE preset, its own singers and with 4, velocity 127, a held vowel then a legato word\n");
    std::printf("%-15s %4s | %8s %7s | %8s %7s | %9s %9s %9s\n", "PRESET", "SING", "track pk", "crest", "master", "crest", "op 50%", "track 50%", "mix on");
    for (const auto& item : list.items()) {
        Json p = item["patch"];
        int vo = -1;
        for (size_t k = 0; k < p["ops"].size(); ++k) if (p["ops"][k]["type"].str("") == "VOICE") vo = int(k);
        if (vo < 0) continue;
        for (int singers : { int(p["ops"][size_t(vo)]["choir"].integer(1)), 4 }) {
            Json q = p;
            q.find("ops")->at(size_t(vo)).set("choir", Json(singers));
            const auto notes = std::vector<std::tuple<double, int, double>> { { 0.05, 60, 1.05 }, { 1.0, 64, 1.0 } };
            const Render a = render(q, "ah oh", notes, 100, 127, mixOff, 2.3);
            Json h = q;
            h.find("ops")->at(size_t(vo)).set("level", Json(q["ops"][size_t(vo)]["level"].num(100) / 2));
            const Render b = render(h, "ah oh", notes, 100, 127, mixOff, 2.3);
            const Render c = render(q, "ah oh", notes, 50, 127, mixOff, 2.3);
            const Render d = render(q, "ah oh", notes, 100, 127, mixOn, 2.3);
            const PC pt = pc(a.track), pm = pc(a.master), pd = pc(d.master);
            std::printf("%-15s %4d | %+8.1f %7.1f | %+8.1f %7.1f | %+9.1f %+9.1f %+8.1f (master pk %+.1f)\n", item["name"].str("?").c_str(), singers,
                        db(pt.peak), db(pt.peak) - db(pt.rms), db(pm.peak), db(pm.peak) - db(pm.rms),
                        residual(a.track, b.track, 2), residual(a.track, c.track, 2), residual(a.master, d.master, 1), db(pd.peak));
            if (singers == 4) break;
        }
    }
    return 0;
}

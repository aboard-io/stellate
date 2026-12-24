// The DSP-88's chain and its big-sound tools (docs/STELLATE88.md 3.1, 22.8; branch s88-fxchain).
//   1. the order: reverbs last (stable), a bad fxOrder read as A B C
//   2. the feeds' math: through a linear master, a slot's output reaches the next by FEED/100 exactly (linear in the
//      feed); an OFF slot in the chain is passed over; the last slot feeds nothing
//   3. old songs: feeds 0 (missing), and any order renders the same, bit for bit, as A B C; every demo song
//   4. FEED A..C move by a lane (status feedNow); TRACK WIDTH: 100 untouched, 0 mono, 200 the mono sum unchanged
//   5. FUZZ: dense harmonics, bounded, its TONE moves the centroid, quiet at rest (the expander), little aliasing
//   6. DOUBLER: MIX 0 is the track; a mono part comes out wide (low correlation) at about the same loudness
//   7. REVERSE: an impulse swells to the gate and stops
//   8. SHIMMER and ENSEMBLE: wide, moving, level, the octave in the tail, no runaway
//   9. the effects' budget: a limit of 1536 cycles bypasses the last of 24 FUZZes, without one they all load, as the screen reckons
//  10. determinism: a song with every new effect twice, and the SIMD voices against the scalar reference
//  11. the cost of each effect (ns a stereo sample), against its price in cycles
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Insert.h"
#include "../src/stellate88/Reverb.h"
#include "../src/stellate88/Dests.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <complex>
#include <memory>
#include <cstring>
#include <cstdio>
#include <dirent.h>
#include <fstream>
#include <functional>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000;
constexpr int BLOCK = 256;
std::string f2(double x) { char b[32]; std::snprintf(b, sizeof b, "%.2f", x); return b; }
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
Json parsed(const std::string& s) { bool ok = false; Json j = Json::parse(s, &ok); if (!ok) std::printf("bad json: %.300s\n", s.c_str()); return j; }

// ---------------------------------------------------------------- measures
double corr(const std::vector<float>& L, const std::vector<float>& R, size_t a, size_t b) {
    double lr = 0, ll = 0, rr = 0;
    for (size_t i = a; i < std::min(b, L.size()); ++i) { lr += double(L[i]) * R[i]; ll += double(L[i]) * L[i]; rr += double(R[i]) * R[i]; }
    return lr / std::sqrt(ll * rr + 1e-30);
}
double energy(const std::vector<float>& x, size_t a, size_t b) { double s = 0; for (size_t i = a; i < std::min(b, x.size()); ++i) s += double(x[i]) * x[i]; return s; }
double db(double e) { return 10 * std::log10(e + 1e-30); }
// a power spectrum (Hann, radix 2) of x[a .. a+N)
std::vector<double> spectrum(const std::vector<float>& x, size_t a, size_t N) {
    std::vector<std::complex<double>> v(N);
    for (size_t i = 0; i < N; ++i) v[i] = (a + i < x.size() ? x[a + i] : 0.f) * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(N)));
    for (size_t i = 1, j = 0; i < N; ++i) { size_t bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) std::swap(v[i], v[j]); }
    for (size_t len = 2; len <= N; len <<= 1) {
        const std::complex<double> w = std::polar(1.0, -2 * M_PI / double(len));
        for (size_t i = 0; i < N; i += len) { std::complex<double> u(1); for (size_t k = 0; k < len / 2; ++k) { const auto t = v[i + k + len / 2] * u; v[i + k + len / 2] = v[i + k] - t; v[i + k] += t; u *= w; } }
    }
    std::vector<double> p(N / 2);
    for (size_t i = 0; i < N / 2; ++i) p[i] = std::norm(v[i]);
    return p;
}
double binHz(size_t N) { return SR / double(N); }
// the share of a spectrum's power within +-w Hz of the multiples of f
double harmonicShare(const std::vector<double>& p, size_t N, double f, double w) {
    double in = 0, all = 0;
    for (size_t i = 1; i < p.size(); ++i) {
        const double hz = double(i) * binHz(N), h = std::round(hz / f);
        all += p[i];
        if (h >= 1 && std::fabs(hz - h * f) <= w) in += p[i];
    }
    return in / (all + 1e-30);
}
double centroid(const std::vector<double>& p, size_t N) { double a = 0, b = 0; for (size_t i = 1; i < p.size(); ++i) { a += p[i] * double(i) * binHz(N); b += p[i]; } return a / (b + 1e-30); }

// ---------------------------------------------------------------- the units alone
struct Stereo { std::vector<float> L, R; };
Stereo throughFx(int type, const float p[4], const Stereo& in) {
    FxSlotProc fx;
    fx.prepare(SR);
    FxSlot s;
    s.type = type;
    for (int q = 0; q < 4; ++q) s.p[q] = p[q];
    Stereo o { std::vector<float>(in.L.size()), std::vector<float>(in.L.size()) };
    for (size_t i = 0; i < in.L.size(); i += BLOCK) {
        const int n = int(std::min<size_t>(BLOCK, in.L.size() - i));
        fx.set(s, 120);
        fx.setClock(double(i) / SR * 8, 8 / SR);
        fx.process(&in.L[i], &in.R[i], &o.L[i], &o.R[i], n);
    }
    return o;
}
Stereo throughInsert(int type, const float p[4], float mix, const Stereo& in, uint32_t seed = 7) {
    InsertProc ip;
    ip.prepare(SR);
    InsertSlot s;
    s.type = type;
    s.mix = mix;
    for (int q = 0; q < 4; ++q) s.p[q] = p[q];
    Stereo o = in;
    Clock clk;
    clk.sr = SR; clk.inc16 = 8 / SR; clk.running = true;
    for (size_t i = 0; i < in.L.size(); i += BLOCK) {
        const int n = int(std::min<size_t>(BLOCK, in.L.size() - i));
        ip.process(s, &o.L[i], &o.R[i], n, clk, seed);
        clk.pos16 += clk.inc16 * n;
    }
    return o;
}
Stereo tone(double secs, double hz, double amp, double until = 1e9) {
    Stereo s { std::vector<float>(size_t(secs * SR)), {} };
    for (size_t i = 0; i < s.L.size(); ++i) { const double t = double(i) / SR; s.L[i] = t < until ? float(amp * std::sin(2 * M_PI * hz * t)) : 0.f; }
    s.R = s.L;
    return s;
}
// a saw chord (mono), a guitar-ish part: three saws, band-limited enough for a measure
Stereo chord(double secs, double amp) {
    Stereo s { std::vector<float>(size_t(secs * SR)), {} };
    const double f[3] = { 196, 246.94, 293.66 };
    for (size_t i = 0; i < s.L.size(); ++i) {
        const double t = double(i) / SR;
        double v = 0;
        for (double hz : f) for (int h = 1; h <= 12; ++h) v += std::sin(2 * M_PI * hz * h * t) / h;
        s.L[i] = float(v * amp / 3);
    }
    s.R = s.L;
    return s;
}

// ---------------------------------------------------------------- the engine
struct Rig { // each render on a fresh machine (nothing carries over), the library loaded when asked
    bool lib = false;
    std::unique_ptr<Studio> st;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    explicit Rig(bool withLib = false) : lib(withLib) { fresh(); }
    void fresh() {
        st = std::make_unique<Studio>();
        if (lib) {
            static const std::string ui = S88_UI_DIR;
            static const std::string l = readFile(ui + "/samples.json"), w = readFile(ui + "/samples.wav"), tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
            st->loadLibrary(l, reinterpret_cast<const uint8_t*>(w.data()), w.size());
            st->loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        }
        st->prepare(SR, BLOCK);
    }
    Engine& e() { return st->engine(); }
    Stereo render(const Json& song, double secs, bool simd = true) {
        fresh();
        st->setSong(song);
        e().setSimd(simd);
        Stereo o;
        e().process(L.data(), R.data(), nullptr, BLOCK);
        st->setTransport(1, 0, 0, -1);
        st->command({ Command::Play });
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
            e().process(L.data(), R.data(), nullptr, BLOCK);
            o.L.insert(o.L.end(), L.begin(), L.end());
            o.R.insert(o.R.end(), R.begin(), R.end());
        }
        return o;
    }
};
uint64_t hashOf(const Stereo& s) {
    uint64_t h = 1469598103934665603ull;
    for (size_t i = 0; i < s.L.size(); ++i) for (float x : { s.L[i], s.R[i] }) { uint32_t u; std::memcpy(&u, &x, 4); h = (h ^ u) * 1099511628211ull; }
    return h;
}

const char* SAW = "{\"name\":\"SAW\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":120}}]}";
// a song of one track playing a saw on the beat, its sends, the slots; a linear master (nothing but its level)
Json chainSong(const std::string& sends, const std::string& fx, const std::string& order, const std::string& lanes = "") {
    std::string notes;
    for (int s = 0; s < 16; s += 4) notes += std::string(notes.empty() ? "" : ",") + "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(48 + s) + ",\"l\":1,\"v\":100}";
    return parsed(std::string("{\"v\":3,\"name\":\"C\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":1,") +
                  "\"tracks\":[{\"name\":\"T\",\"mode\":0,\"level\":80,\"pan\":0,\"follow\":\"OFF\",\"sends\":" + sends + ",\"patch\":" + SAW +
                  ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]" + lanes + "}]}]," +
                  "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}]," +
                  "\"fx\":" + fx + (order.empty() ? "" : ",\"fxOrder\":" + order) +
                  ",\"machine\":{\"dac\":\"CLEAN\"},\"mix\":{\"gain\":0,\"monoBass\":0,\"comp\":0,\"glue\":0,\"tape\":0,\"limiter\":0,\"bits\":16}}");
}
} // namespace

int main() {
    // ================================================================ 1. the order
    {
        FxSlot fx[numFx];
        int o[numFx];
        fx[0].type = FX_HALL; fx[1].type = FX_PINGPONG; fx[2].type = FX_OFF;
        reverbLastOrder(fx, o);
        check(o[0] == 1 && o[1] == 2 && o[numFx - 1] == 0, "reverbs last: HALL PING-PONG OFF -> B C .. A");
        fx[0].type = FX_ROOM; fx[1].type = FX_ECHO; fx[2].type = FX_SHIMMER;
        reverbLastOrder(fx, o);
        check(o[0] == 1 && o[numFx - 2] == 0 && o[numFx - 1] == 2, "reverbs last, stable: ROOM ECHO SHIMMER -> B .. A C");
        fx[0].type = FX_ECHO; fx[1].type = FX_ENSEMBLE; fx[2].type = FX_REVERSE;
        reverbLastOrder(fx, o);
        check(o[0] == 0 && o[1] == 1 && o[numFx - 1] == 2, "already in order: ECHO ENSEMBLE REVERSE stays A B .. C");
        const Song a = songFromJson(parsed("{\"v\":3,\"tracks\":[{}],\"fxOrder\":[0,0,1]}")), b = songFromJson(parsed("{\"v\":3,\"tracks\":[{}],\"fxOrder\":[2,0,1],\"fxPin\":1}"));
        check(a.fxOrder[0] == 0 && a.fxOrder[1] == 1 && a.fxOrder[2] == 2 && b.fxOrder[0] == 2 && b.fxOrder[1] == 0 && b.fxOrder[2] == 1 && b.fxPin == 1,
              "fxOrder: a permutation is read, anything else is A B C");
        const Song c = songFromJson(parsed("{\"v\":3,\"tracks\":[{}],\"fx\":[{\"type\":\"HALL\"},{\"type\":\"ECHO\",\"feed\":140},{\"type\":\"OFF\"}]}"));
        check(c.fx[0].feed == 0 && c.fx[1].feed == 100 && c.tracks[0].width == 100, "missing: feed 0, width 100; a feed is clamped to 100");
    }

    Rig rig;
    // ================================================================ 2. the feeds' math
    {
        const std::string order = "[1,0,2]"; // ECHO (B) into HALL (A)
        auto fx = [](int feed) { return "[{\"type\":\"HALL\",\"p\":[60,20,50,80],\"ret\":60},{\"type\":\"ECHO\",\"p\":[50,45,50,10],\"ret\":50,\"sync\":1,\"div\":5,\"feed\":" + std::to_string(feed) + "},{\"type\":\"OFF\"}]"; };
        const Stereo o0 = rig.render(chainSong("[0,60,0]", fx(0), order), 3), o100 = rig.render(chainSong("[0,60,0]", fx(100), order), 3), o35 = rig.render(chainSong("[0,60,0]", fx(35), order), 3);
        const Stereo dry = rig.render(chainSong("[0,0,0]", fx(0), order), 3);
        double err = 0, big = 0;
        for (size_t i = 0; i < o0.L.size(); ++i) {
            const double want = o0.L[i] + 0.35 * (double(o100.L[i]) - o0.L[i]);
            err = std::max(err, std::fabs(want - o35.L[i]));
            big = std::max(big, std::fabs(double(o100.L[i]) - o0.L[i]));
        }
        check(big > 0.01, "FEED 100: the echo is heard through the hall (the hall's part peaks at " + f2(big) + ")");
        check(err < 2e-5 * std::max(1.0, big) + 1e-6, "the feed is linear: FEED 35 is 0.35 of FEED 100's part, within " + std::to_string(err));
        double hallAlone = 0;
        for (size_t i = 0; i < o0.L.size(); ++i) hallAlone = std::max(hallAlone, std::fabs(double(o0.L[i]) - dry.L[i]));
        check(hallAlone > 0.01, "FEED 0: the echo returns alone (no send to the hall)");
        // the order the other way (HALL into ECHO): the echo's feed goes nowhere (it is last)
        const Stereo last = rig.render(chainSong("[0,60,0]", fx(100), "[0,1,2]"), 3);
        check(hashOf(last) == hashOf(o0), "the last slot feeds nothing: ECHO last with FEED 100 is FEED 0");
        // an OFF slot in the chain is passed over: A ECHO feeds C HALL past B OFF
        auto fx2 = [](int feed) { return "[{\"type\":\"ECHO\",\"p\":[50,45,50,10],\"ret\":50,\"sync\":1,\"div\":5,\"feed\":" + std::to_string(feed) + "},{\"type\":\"OFF\"},{\"type\":\"HALL\",\"p\":[60,20,50,80],\"ret\":60}]"; };
        const Stereo skip = rig.render(chainSong("[60,0,0]", fx2(80), "[0,1,2]"), 3), direct = rig.render(chainSong("[60,0,0]", fx2(80), "[0,2,1]"), 3), none = rig.render(chainSong("[60,0,0]", fx2(0), "[0,1,2]"), 3);
        check(hashOf(skip) == hashOf(direct) && hashOf(skip) != hashOf(none), "an OFF slot is passed over: A > OFF > C is A > C");
        // a track sending to the middle slot goes through it and on: B ECHO (sent to) > C HALL, A (first, PLATE) not fed
        const std::string fx3 = "[{\"type\":\"PLATE\",\"p\":[50,50,20,80],\"ret\":0,\"feed\":100},{\"type\":\"ECHO\",\"p\":[50,45,50,10],\"ret\":0,\"sync\":1,\"div\":5,\"feed\":100},{\"type\":\"HALL\",\"p\":[60,20,50,80],\"ret\":60}]";
        const Stereo through = rig.render(chainSong("[0,60,0]", fx3, "[0,1,2]"), 3);
        double hall = 0;
        for (size_t i = 0; i < through.L.size(); ++i) hall = std::max(hall, std::fabs(double(through.L[i]) - dry.L[i]));
        check(hall > 0.005, "a send to B goes through B and on into C (only C returns, and it is heard)");
        // the reach SMART MIX reckons with (Model.h fxReach, fxReturnPower)
        {
            Song c = songFromJson(chainSong("[0,60,0]", fx3, "[0,1,2]"));
            double reach[numFx][numFx];
            fxReach(c, reach);
            check(reach[0][0] == 1 && reach[0][1] == 1 && reach[0][2] == 1 && reach[1][2] == 1 && reach[2][0] == 0 && reach[1][0] == 0, "reach: A > B > C at FEED 100 each, nothing backwards");
            c.fx[0].feed = 50; c.fx[1].feed = 50;
            fxReach(c, reach);
            check(std::fabs(reach[0][1] - 0.25) < 1e-12 && std::fabs(reach[0][2] - 0.0625) < 1e-12 && std::fabs(reach[1][2] - 0.25) < 1e-12, "reach: FEED 50 is a quarter of the power, each step");
            c.fx[1].type = FX_OFF;
            fxReach(c, reach);
            check(std::fabs(reach[0][2] - 0.25) < 1e-12 && reach[0][1] == 0 && reach[1][1] == 0, "reach: an OFF slot is passed over");
            const float sends[3] = { 40, 30, 20 };
            Song old = songFromJson(chainSong("[0,0,0]", "[{\"type\":\"HALL\",\"ret\":60},{\"type\":\"ECHO\",\"ret\":50},{\"type\":\"ROOM\",\"ret\":30}]", ""));
            double want = 0;
            for (int k = 0; k < numFx; ++k) want += std::pow(sends[k] / 100, 2) * std::pow(old.fx[size_t(k)].ret / 100 * 1.4, 2);
            check(fxReturnPower(old, sends, false) == want, "no feeds: the returns' power is SMART MIX's old sum, exactly");
            old.fx[1].feed = 100; old.fxOrder[0] = 1; old.fxOrder[1] = 0; old.fxOrder[2] = 2; // ECHO > HALL > ROOM
            check(fxReturnPower(old, sends, true) > fxReturnPower(songFromJson(chainSong("[0,0,0]", "[{\"type\":\"HALL\",\"ret\":60},{\"type\":\"ECHO\",\"ret\":50},{\"type\":\"ROOM\",\"ret\":30}]", "")), sends, true),
                  "an echo feeding the hall: more reaches the reverbs");
        }
    }

    // ================================================================ 3. old songs: no feeds, any order: the same, bit for bit
    {
        Rig lib(true);
        const std::string ui = S88_UI_DIR;
        std::vector<std::string> files;
        DIR* d = opendir((ui + "/songs").c_str());
        for (dirent* en; d && (en = readdir(d));) { std::string n = en->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json" && n != "index.json") files.push_back(n); }
        if (d) closedir(d);
        std::sort(files.begin(), files.end());
        int same = 0, old = 0;
        for (const auto& f : files) {
            Json s = parsed(readFile(ui + "/songs/" + f));
            const bool hasFeed = [&] { for (const auto& x : s["fx"].items()) if (x["feed"].num(0) > 0) return true; return false; }();
            if (hasFeed) continue; // (a song written with the chain is not an old song)
            ++old;
            const double secs = 4 * 4 * 60 / s["bpm"].num(120);
            const uint64_t a = hashOf(lib.render(s, secs));
            Json t = s;
            Json o = Json::array(); o.push(2); o.push(0); o.push(1);
            t.set("fxOrder", o);
            const uint64_t b = hashOf(lib.render(t, secs));
            if (a == b) ++same; else std::printf("     differs %s\n", f.c_str());
        }
        check(old > 0 && same == old, "every old demo song (no feeds) renders the same in any chain order: " + std::to_string(same) + " of " + std::to_string(old));
    }

    // ================================================================ 4. FEED by a lane; TRACK WIDTH
    {
        const std::string fx = "[{\"type\":\"HALL\",\"p\":[60,20,50,80],\"ret\":60},{\"type\":\"ECHO\",\"p\":[50,45,50,10],\"ret\":50,\"sync\":1,\"div\":5,\"feed\":10},{\"type\":\"OFF\"}]";
        const std::string lane = ",\"lanes\":[{\"dst\":\"FEED B\",\"vals\":[127,127,127,127,127,127,127,127,127,127,127,127,127,127,127,127],\"play\":\"LOOP\",\"on\":1}]";
        rig.render(chainSong("[0,60,0]", fx, "[1,0,2]", lane), 1);
        const Status st = rig.e().status();
        check(std::fabs(st.feedNow[1] - 100) < 0.5 && std::fabs(st.feedNow[0]) < 1e-6, "a lane on FEED B moves the chain's feed (to " + f2(st.feedNow[1]) + ")");
        check(destIndex("FEED A") > 0 && destIndex("FEED C") == destIndex("FEED A") + 2 && destIndex("TRACK WIDTH") == destIndex("FEED A") + 3 &&
              destIndex("FEED A") > destIndex("PAD 8 MUTE") && destIndex("TRACK WIDTH") == destIndex("FEED C") + 1 && destIndex("FX A P1") == destIndex("TRACK WIDTH") + 1 && destIndex("INSERT 1 KEY HP") == destIndex("FX C P4") + 1, "FEED A..C and TRACK WIDTH are destinations, appended (the indexes before them hold; the send slots' parameters after, section 37)");
        // WIDTH on the strip
        Stereo in = chord(1, 0.3);
        for (size_t i = 0; i < in.R.size(); ++i) in.R[i] = float(in.L[i] * 0.6 + 0.2 * std::sin(2 * M_PI * 3000 * double(i) / SR)); // a stereo part
        auto widen = [&](float w) {
            TrackStrip s;
            Stereo o = in;
            for (size_t i = 0; i < o.L.size(); i += BLOCK) s.width(&o.L[i], &o.R[i], w, int(std::min<size_t>(BLOCK, o.L.size() - i)), SR);
            return o;
        };
        const Stereo w0 = widen(0), w200 = widen(200);
        double mono = 0, sumErr = 0;
        for (size_t i = size_t(0.3 * SR); i < in.L.size(); ++i) { mono = std::max(mono, double(std::fabs(w0.L[i] - w0.R[i]))); sumErr = std::max(sumErr, double(std::fabs((w200.L[i] + w200.R[i]) - (in.L[i] + in.R[i])))); }
        const double cIn = corr(in.L, in.R, size_t(0.1 * SR), in.L.size()), c200 = corr(w200.L, w200.R, size_t(0.1 * SR), in.L.size());
        check(mono < 1e-6, "WIDTH 0: mono");
        check(sumErr < 1e-5, "WIDTH 200: the mono sum (L+R) unchanged (within " + std::to_string(sumErr) + ")");
        check(c200 < cIn - 0.05, "WIDTH 200: wider (L/R correlation " + f2(cIn) + " -> " + f2(c200) + ")");
        // and in a song, width 100 is the strip as it was (the golden renders hold it too)
        const std::string fxOff = "[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]";
        Json a = chainSong("[0,0,0]", fxOff, ""), b = a;
        b.find("tracks")->at(0).set("width", 100);
        check(hashOf(rig.render(a, 1)) == hashOf(rig.render(b, 1)), "WIDTH 100 in a song: the strip untouched, bit for bit");
    }

    // ================================================================ 5. FUZZ
    {
        const float p[4] = { 70, 50, 30, 60 };
        const Stereo in = tone(1, 220, 0.25), out = throughInsert(INS_FUZZ, p, 100, in);
        const size_t N = 16384;
        const auto sp = spectrum(out.L, size_t(0.3 * SR), N);
        double fund = 0, all = 0;
        for (size_t i = 1; i < sp.size(); ++i) { all += sp[i]; if (std::fabs(double(i) * binHz(N) - 220) < 8) fund += sp[i]; }
        const double thd = std::sqrt(std::max(0.0, all - fund) / (fund + 1e-30));
        double pk = 0;
        for (float x : out.L) pk = std::max(pk, double(std::fabs(x)));
        check(thd > 0.3, "FUZZ: dense harmonics on a 220 Hz sine (THD " + f2(thd * 100) + "%)");
        check(pk < 1.2 && pk > 0.1, "FUZZ: the output bounded (peak " + f2(pk) + ")");
        { // it sustains: 20 dB less in, little less out (what SMART MIX must know: a fader before it moves little after it)
            const float pm[4] = { 85, 45, 35, 60 }; // (FUZZ WALL)
            const Stereo hot = throughInsert(INS_FUZZ, pm, 100, tone(1, 220, 0.25)), soft = throughInsert(INS_FUZZ, pm, 100, tone(1, 220, 0.025));
            const double dh = db(energy(hot.L, size_t(0.3 * SR), hot.L.size()) / (0.7 * SR)), ds = db(energy(soft.L, size_t(0.3 * SR), soft.L.size()) / (0.7 * SR));
            std::printf("     FUZZ (FUZZ WALL) on a 220 Hz sine: -12 dBFS in, %.1f dBFS RMS out; -32 dBFS in, %.1f dBFS out\n", dh, ds);
            check(dh - ds < 6, "FUZZ sustains: 20 dB less in is " + f2(dh - ds) + " dB less out");
        }
        const float pd[4] = { 70, 0, 30, 60 }, pb[4] = { 70, 100, 30, 60 };
        const double cd = centroid(spectrum(throughInsert(INS_FUZZ, pd, 100, in).L, size_t(0.3 * SR), N), N), cb = centroid(spectrum(throughInsert(INS_FUZZ, pb, 100, in).L, size_t(0.3 * SR), N), N);
        check(cb > cd * 1.5, "FUZZ TONE: dark " + f2(cd) + " Hz -> bright " + f2(cb) + " Hz (centroid)");
        // aliasing: a 3.1 kHz sine's output off its harmonics (what folded) against on them
        const auto sa = spectrum(throughInsert(INS_FUZZ, pb, 100, tone(1, 3100, 0.25)).L, size_t(0.3 * SR), N);
        const double share = harmonicShare(sa, N, 3100, 12);
        check(share > 0.97, "FUZZ: little aliasing (a 3.1 kHz sine: " + f2((1 - share) * 100) + "% of the power off its harmonics)");
        // at rest: the converter's floor (-96 dBFS) is not raised into a hiss
        Stereo floor { std::vector<float>(size_t(SR)), {} };
        uint32_t r = 1;
        for (auto& x : floor.L) { r = r * 1664525u + 1013904223u; x = (float(r >> 8) / float(1 << 24) * 2 - 1) * 2.7e-5f; }
        floor.R = floor.L;
        const double rest = db(energy(throughInsert(INS_FUZZ, p, 100, floor).L, size_t(0.2 * SR), floor.L.size()) / (0.8 * SR));
        check(rest < -80, "FUZZ at rest: the -96 dBFS floor comes out at " + f2(rest) + " dBFS (the expander)");
    }

    // ================================================================ 6. DOUBLER
    {
        const float p[4] = { 40, 50, 80, 60 };
        const Stereo in = chord(2, 0.3);
        const Stereo dry = throughInsert(INS_DOUBLER, p, 0, in), out = throughInsert(INS_DOUBLER, p, 100, in);
        bool same = true;
        for (size_t i = 0; i < in.L.size(); ++i) same = same && dry.L[i] == in.L[i] && dry.R[i] == in.R[i];
        check(same, "DOUBLER MIX 0: the track as it was");
        const size_t a = size_t(0.5 * SR), b = in.L.size();
        const double c = corr(out.L, out.R, a, b);
        const double lin = db(energy(in.L, a, b) + energy(in.R, a, b)), lout = db(energy(out.L, a, b) + energy(out.R, a, b));
        check(c < 0.5, "DOUBLER: a mono part comes out wide (L/R correlation " + f2(c) + ")");
        check(std::fabs(lout - lin) < 3, "DOUBLER: about as loud (" + f2(lout - lin) + " dB)");
        double mono = db(0);
        { std::vector<float> m(in.L.size()); for (size_t i = 0; i < m.size(); ++i) m[i] = 0.5f * (out.L[i] + out.R[i]); mono = db(energy(m, a, b) * 2) - lin; }
        check(mono > -4, "DOUBLER: its mono sum holds up (" + f2(mono) + " dB)");
    }

    // ================================================================ 7. REVERSE
    {
        const float p[4] = { 50, 70, 40, 80 }; // a gate of 0.575 s
        Stereo imp { std::vector<float>(size_t(1.5 * SR)), {} };
        imp.L[100] = 1;
        imp.R = imp.L;
        const Stereo o = throughFx(FX_REVERSE, p, imp);
        const double T = 0.15 + 0.5 * 0.85;
        const double first = energy(o.L, 0, size_t(T / 4 * SR)) + energy(o.R, 0, size_t(T / 4 * SR));
        const double lastQ = energy(o.L, size_t(T * 3 / 4 * SR), size_t(T * SR)) + energy(o.R, size_t(T * 3 / 4 * SR), size_t(T * SR));
        const double after = energy(o.L, size_t((T + 0.06) * SR), o.L.size()) + energy(o.R, size_t((T + 0.06) * SR), o.L.size());
        check(db(lastQ) - db(first) > 12, "REVERSE swells: its last quarter " + f2(db(lastQ) - db(first)) + " dB over its first");
        check(db(after) - db(lastQ) < -30, "REVERSE stops at the gate: " + f2(db(after) - db(lastQ)) + " dB after it");
        // dense: the swell's envelope in 10 ms pieces never drops more than 12 dB from one piece to the next
        double worst = 0, prev = -1000;
        for (double t = T * 0.4; t + 0.01 < T; t += 0.01) {
            const double e = db(energy(o.L, size_t(t * SR), size_t((t + 0.01) * SR)));
            if (prev > -900) worst = std::max(worst, prev - e);
            if (std::getenv("S88_DEBUG")) std::printf("       %.3f %.1f\n", t, e);
            prev = e;
        }
        check(worst < 12, "REVERSE is a cloud, not echoes: the swell's 10 ms pieces drop at most " + f2(worst) + " dB");
    }

    // ================================================================ 8. SHIMMER and ENSEMBLE
    {
        // ENSEMBLE on a held chord: how wide (L/R correlation), how smooth (the spread of its 10 ms levels: a chorus of few
        // lines beats; more lines, less), how far it bends the pitch (a 440 Hz sine's power off 440 +- 2 Hz), its level
        const float pe[4] = { 30, 50, 80, 60 };
        const Stereo ch = chord(3, 0.3), s440 = tone(3, 440, 0.3);
        const size_t N = 65536;
        auto rough = [&](const std::vector<float>& x) { // the standard deviation of the 10 ms levels, dB
            std::vector<double> v;
            for (size_t a = size_t(0.5 * SR); a + 480 <= x.size(); a += 480) v.push_back(db(energy(x, a, a + 480)));
            double m = 0, q = 0; for (double e : v) m += e; m /= double(v.size()); for (double e : v) q += (e - m) * (e - m);
            return std::sqrt(q / double(v.size()));
        };
        const Stereo o = throughFx(FX_ENSEMBLE, pe, ch), t = throughFx(FX_ENSEMBLE, pe, s440);
        const double eW = corr(o.L, o.R, size_t(0.5 * SR), o.L.size()), eR = rough(o.L), eP = 1 - harmonicShare(spectrum(t.L, size_t(0.5 * SR), N), N, 440, 2);
        const double eL = db(energy(o.L, size_t(0.5 * SR), o.L.size()) + energy(o.R, size_t(0.5 * SR), o.L.size())) - db(2 * energy(ch.L, size_t(0.5 * SR), o.L.size()));
        std::printf("     ENSEMBLE: L/R correlation %.2f, 10 ms levels spread %.2f dB, pitch %.0f%% off the note, level %+.1f dB\n", eW, eR, eP * 100, eL);
        check(eW < 0.9, "ENSEMBLE: wide");
        check(eR < 3 && eP > 0.3, "ENSEMBLE: it moves, and shimmers without pumping");
        check(eL > 4.7 && eL < 7.7, "ENSEMBLE: its return is about 6 dB over what goes in"); // (as the type has always been levelled)
        // SHIMMER on a chord held half a second: the tail's octave-up content and its width, 1.5 .. 4 s
        const float ps[4] = { 80, 60, 40, 90 };
        const Stereo burst = [] { Stereo c = chord(4.5, 0.3); for (size_t i = size_t(0.5 * SR); i < c.L.size(); ++i) c.L[i] = c.R[i] = 0; return c; }();
        const Stereo sh = throughFx(FX_SHIMMER, ps, burst);
        const auto sp = spectrum(sh.L, size_t(1.5 * SR), 65536);
        double hi = 0, all = 0;
        for (size_t i = 1; i < sp.size(); ++i) { all += sp[i]; if (double(i) * binHz(65536) > 1000) hi += sp[i]; }
        const double up = hi / all, w = corr(sh.L, sh.R, size_t(1.5 * SR), sh.L.size()), tail = db(energy(sh.L, size_t(1.5 * SR), sh.L.size())) - db(energy(sh.L, size_t(0.1 * SR), size_t(0.6 * SR)));
        std::printf("     SHIMMER: the tail's power over 1 kHz %.1f%%, L/R correlation %.2f, tail %.1f dB under the body\n", up * 100, w, -tail);
        check(up > 0.05 && std::fabs(w) < 0.3, "SHIMMER: the octave in the tail, and wide");
        check(tail < 0, "SHIMMER: the loop does not run away");
    }

    // ================================================================ 9. the DSP-88's budget
    {
        constexpr int cap = 1536;
        // 8 tracks of 3 FUZZes and three big sends under a limit: some inserts do not load, the engine says how many; free, all do
        std::string tracks;
        for (int t = 0; t < 8; ++t) tracks += std::string(t ? "," : "") + "{\"name\":\"T" + std::to_string(t) + "\",\"mode\":0,\"patch\":" + SAW +
                                             ",\"inserts\":[{\"type\":\"FUZZ\"},{\"type\":\"FUZZ\"},{\"type\":\"FUZZ\"}],\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}";
        const Json big = parsed("{\"v\":3,\"tracks\":[" + tracks + "],\"scenes\":[{\"id\":\"s1\",\"pats\":[0,0,0,0,0,0,0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":1}]," +
                                "\"fx\":[{\"type\":\"SHIMMER\"},{\"type\":\"TAPE ECHO\"},{\"type\":\"HALL\"}],\"limits\":{\"effects\":" + std::to_string(cap) + "}}");
        const Song s = songFromJson(big);
        int off = 0;
        bool fits[numTracks][maxInserts];
        const int load = dspLoad(s, fits, &off);
        const int want = (24 * INS_COST[INS_FUZZ] + FX_COST[FX_SHIMMER] + FX_COST[FX_TAPE] + FX_COST[FX_HALL] - cap + INS_COST[INS_FUZZ] - 1) / INS_COST[INS_FUZZ];
        check(off == want && load <= cap && fits[0][0] && !fits[7][2], "24 FUZZes and three big sends: " + std::to_string(off) + " inserts bypassed (the last ones), load " + std::to_string(load));
        rig.render(big, 0.1);
        check(rig.e().status().dspBypassed == off && rig.e().status().dspLoad == load, "the engine's status says the same");
        Json open = big;
        open.set("limits", Json::object());
        int none = 0;
        dspLoad(songFromJson(open), nullptr, &none);
        check(none == 0, "without a limit every one of them loads");
    }

    // ================================================================ 10. determinism
    {
        Rig lib(true);
        const std::string fx = "[{\"type\":\"SHIMMER\",\"p\":[80,60,40,90],\"ret\":60},{\"type\":\"TAPE ECHO\",\"p\":[50,55,45,60],\"ret\":40,\"sync\":1,\"div\":3,\"feed\":60},{\"type\":\"REVERSE\",\"p\":[50,70,40,80],\"ret\":40,\"feed\":0}]";
        Json s = chainSong("[50,40,30]", fx, "[1,2,0]", ",\"lanes\":[{\"dst\":\"FEED B\",\"vals\":[0,20,40,60,80,100,120,127,100,80,60,40,20,0,0,0],\"play\":\"LOOP\",\"on\":1}]");
        Json& tr = s.find("tracks")->at(0);
        tr.set("inserts", parsed("[{\"type\":\"FUZZ\",\"p\":[80,40,30,60]},{\"type\":\"DOUBLER\",\"p\":[40,60,80,60]},{\"type\":\"COMPRESSOR\"}]"));
        tr.set("width", 160);
        const uint64_t a = hashOf(lib.render(s, 4)), b = hashOf(lib.render(s, 4)), c = hashOf(lib.render(s, 4, false));
        check(a == b, "a song with every new effect renders the same twice");
        check(a == c, "and the same through the scalar voices");
    }

    // ================================================================ 11. the cost
    {
        Stereo noise { std::vector<float>(size_t(4 * SR)), {} };
        uint32_t r = 9;
        for (auto& x : noise.L) { r = r * 1664525u + 1013904223u; x = (float(r >> 8) / float(1 << 24) * 2 - 1) * 0.3f; }
        noise.R = noise.L;
        auto ns = [&](const std::function<void()>& f) { const auto t0 = std::chrono::steady_clock::now(); f(); return std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / double(noise.L.size()); };
        const float p[4] = { 60, 50, 50, 70 };
        std::printf("     cost, ns a stereo sample (native) and the price, cycles a sample:\n");
        for (int t = 1; t < FX_COUNT; ++t) {
            const double v = ns([&] { throughFx(t, p, noise); });
            std::printf("       %-12s %6.1f ns  %4d cycles\n", FX_NAMES[t], v, FX_COST[t]);
        }
        for (int t = 1; t < INS_COUNT; ++t) {
            const double v = ns([&] { throughInsert(t, p, 100, noise); });
            std::printf("       %-12s %6.1f ns  %4d cycles\n", INSERT_NAMES[t], v, INS_COST[t]);
        }
    }

    std::printf("%s\n", failures ? "FX CHAIN TEST FAILED" : "FX CHAIN TEST PASSED");
    return failures ? 1 : 0;
}

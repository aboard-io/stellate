// The buses' chain and the big-sound tools (docs/STELLATE88.md 3.1, 22.8; branch s88-fxchain).
//   1. the order: a bus after what plays into it or sends to it; a circle is cut
//   2. a bus into a bus: a send at N is N/100 of it exactly
//   3. the demo songs: their buses in another order sound the same
//   4. TRACK WIDTH: 100 untouched, 0 mono, 200 the mono sum unchanged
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
    std::vector<Stereo> returns;
    Stereo render(const Json& song, double secs, bool simd = true) {
        fresh();
        if (!st->setSong(song)) check(false, "render accepts the song");
        e().setSimd(simd);
        Stereo o;
        e().process(L.data(), R.data(), nullptr, BLOCK);
        st->setTransport(1, 0, 0, -1);
        st->command({ Command::Play });
        std::vector<float> stems;
        if (lib) {
            stems.resize(Engine::stemCount * 2 * BLOCK);
            returns.clear();
            returns.resize(song["buses"].size());
            e().setStems(stems.data(), BLOCK);
        }
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
            e().process(L.data(), R.data(), nullptr, BLOCK);
            for (size_t i = 0; i < returns.size(); ++i) {
                const float* p = stems.data() + (numTracks + i) * 2 * BLOCK;
                returns[i].L.insert(returns[i].L.end(), p, p + BLOCK);
                returns[i].R.insert(returns[i].R.end(), p + BLOCK, p + 2 * BLOCK);
            }
            o.L.insert(o.L.end(), L.begin(), L.end());
            o.R.insert(o.R.end(), R.begin(), R.end());
        }
        if (lib) e().setStems(nullptr, BLOCK);
        return o;
    }
};
uint64_t hashOf(const Stereo& s) {
    uint64_t h = 1469598103934665603ull;
    for (size_t i = 0; i < s.L.size(); ++i) for (float x : { s.L[i], s.R[i] }) { uint32_t u; std::memcpy(&u, &x, 4); h = (h ^ u) * 1099511628211ull; }
    return h;
}

const char* SAW = "{\"name\":\"SAW\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":120}}]}";
// a song of one track playing a saw on the beat, its sends, the buses; a linear master (nothing but its level)
Json chainSong(const std::string& sends, const std::string& buses) {
    std::string notes;
    for (int s = 0; s < 16; s += 4) notes += std::string(notes.empty() ? "" : ",") + "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(48 + s) + ",\"l\":1,\"v\":100}";
    return parsed(std::string("{\"v\":5,\"name\":\"C\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":1,") +
                  "\"tracks\":[{\"name\":\"T\",\"mode\":0,\"level\":80,\"pan\":0,\"follow\":\"OFF\",\"sends\":" + sends + ",\"patch\":" + SAW +
                  ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}]," +
                  "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}]," +
                  "\"buses\":" + buses +
                  ",\"machine\":{\"dac\":\"CLEAN\"},\"mix\":{\"gain\":0,\"monoBass\":0,\"comp\":0,\"glue\":0,\"tape\":0,\"limiter\":0,\"bits\":16}}");
}
} // namespace

int main() {
    // ================================================================ 1. the order
    {
        auto at = [](const std::string& buses) { const Song s = songFromJson(parsed("{\"v\":5,\"tracks\":[{}],\"buses\":" + buses + "}")); std::string o; for (int k = 0; k < s.nBuses; ++k) o += char('A' + s.busOrder[k]); return o; };
        check(at("[{},{},{}]") == "ABC", "buses that have nothing to do with each other: their own order");
        check(at("[{},{\"sends\":[50]},{\"out\":2}]") == "CBA", "C plays into B and B sends to A: C, B, A");
        check(at("[{\"out\":2},{\"out\":1}]") == "AB", "a circle is cut where its first stands");
        const Song s = songFromJson(parsed("{\"v\":5,\"tracks\":[{}],\"buses\":[{\"out\":2},{\"out\":1,\"sends\":[0,140,20]},{}]}"));
        check(s.outOfBus(0) == 2 && s.outOfBus(1) == 0, "and what would close it goes to the master");
        check(s.buses[1].sends[1] == 0 && s.buses[1].sends[2] == 20 && s.tracks[0].width == 100, "a bus sends nothing to itself; missing: width 100");
    }

    Rig rig;
    // ================================================================ 2. a bus into a bus
    {
        // HALL (A), and an ECHO (B) that sends to it
        auto buses = [](int send, int level = 50) { return "[{\"level\":60,\"inserts\":[{\"type\":\"HALL\",\"p\":[60,20,50,80],\"mix\":100}]},{\"level\":" + std::to_string(level) + ",\"sends\":[" + std::to_string(send) + "],\"sendPre\":[1],\"inserts\":[{\"type\":\"ECHO\",\"p\":[5,45,50,10],\"mix\":100}]}]"; };
        const Stereo o0 = rig.render(chainSong("[0,60]", buses(0)), 3), o100 = rig.render(chainSong("[0,60]", buses(100)), 3), o35 = rig.render(chainSong("[0,60]", buses(35)), 3);
        const Stereo dry = rig.render(chainSong("[]", buses(0)), 3);
        double err = 0, big = 0, echo = 0;
        for (size_t i = 0; i < o0.L.size(); ++i) {
            const double want = o0.L[i] + 0.35 * (double(o100.L[i]) - o0.L[i]);
            err = std::max(err, std::fabs(want - o35.L[i]));
            big = std::max(big, std::fabs(double(o100.L[i]) - o0.L[i]));
            echo = std::max(echo, std::fabs(double(o0.L[i]) - dry.L[i]));
        }
        check(big > 0.01, "a send at 100: the echo is heard through the hall (the hall's part peaks at " + f2(big) + ")");
        check(err < 2e-5 * std::max(1.0, big) + 1e-6, "a send is linear: 35 is 0.35 of 100's part, within " + std::to_string(err));
        check(echo > 0.01, "a send at 0: the echo is heard alone");
        const Stereo through = rig.render(chainSong("[0,60]", buses(100, 0)), 3);
        double hall = 0;
        for (size_t i = 0; i < through.L.size(); ++i) hall = std::max(hall, std::fabs(double(through.L[i]) - dry.L[i]));
        check(hall > 0.005, "sent before the fader, with the echo's fader down: only the hall is heard");
    }

    // ================================================================ 3. the same routing with the buses reversed, bit for bit
    {
        Rig lib(true);
        const std::string ui = S88_UI_DIR;
        std::vector<std::string> files;
        DIR* d = opendir((ui + "/songs").c_str());
        for (dirent* en; d && (en = readdir(d));) { std::string n = en->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json" && n != "index.json") files.push_back(n); }
        if (d) closedir(d);
        std::sort(files.begin(), files.end());
        int same = 0, moved = 0;
        for (const auto& f : files) {
            Json s = parsed(readFile(ui + "/songs/" + f));
            const double secs = 4 * 4 * 60 / s["bpm"].num(120);
            const Stereo a = lib.render(s, secs);
            auto original = std::move(lib.returns);
            auto& buses = s.find("buses")->items();
            const auto n = buses.size();
            std::reverse(buses.begin(), buses.end());
            auto remap = [n](Json& strip) {
                for (auto key : {"sends", "sendPre"}) if (auto* list = strip.find(key)) {
                    auto& values = list->items();
                    values.resize(n, 0);
                    std::reverse(values.begin(), values.end());
                }
                if (auto* out = strip.find("out"); out && out->num() > 0 && out->num() <= n)
                    *out = n + 1 - out->num();
            };
            for (auto& tr : s.find("tracks")->items()) {
                remap(tr);
                for (auto& pat : tr.find("patterns")->items()) if (auto* lanes = pat.find("lanes"))
                    for (auto& lane : lanes->items()) {
                        const auto& dst = lane["dst"].str();
                        const std::string letters = "ABCDEFGHIJKLMNOP";
                        if (dst.size() != 6 || dst.substr(0, 5) != "SEND ") continue;
                        const auto k = letters.find(dst.back());
                        if (k < n) lane.set("dst", std::string("SEND ") + letters[n - 1 - k]);
                    }
                if (auto* kit = tr.find("kit")) for (auto& pad : kit->items())
                    if (auto* strip = pad.find("strip")) remap(*strip);
            }
            for (auto& bus : buses) remap(bus);
            if (n > 1) {
                check(s["buses"][0].dump() != s["buses"][n-1].dump(), "distinct end buses in " + f);
                ++moved;
            }
            const Stereo b = lib.render(s, secs);
            std::reverse(lib.returns.begin(), lib.returns.end());
            bool exact = true;
            for (size_t i = 0; i < n; ++i)
                if (hashOf(original[i]) != hashOf(lib.returns[i])) exact = false;
            // Summing the same returns into the master in reverse order rounds differently.
            double peak = 0, residual = 0;
            for (size_t i = 0; i < a.L.size(); ++i) {
                const double l = a.L[i] - b.L[i], r = a.R[i] - b.R[i];
                peak = std::max({peak, std::abs(l), std::abs(r)});
                residual += l*l + r*r;
            }
            if (exact && peak < 1e-6 && residual < 1e-8) ++same;
            else std::printf("     %s exact returns %d peak %.8g residual %.8g\n", f.c_str(), exact, peak, residual);
        }
        check(moved > 0 && same == files.size(), "bit-identical bus returns and matching stereo mix: " + std::to_string(same) + " of " + std::to_string(files.size()));
    }

    // ================================================================ 4. TRACK WIDTH
    {
        check(destIndex("TRACK WIDTH") > destIndex("PAD 8 MUTE") && destIndex("FX A P1") == destIndex("TRACK WIDTH") + 1 && destIndex("INSERT 1 KEY HP") == destIndex("FX C P4") + 1, "TRACK WIDTH is a destination, then the buses' effects'");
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
        Json a = chainSong("[]", "[]"), b = a;
        b.find("tracks")->at(0).set("width", 100);
        check(hashOf(rig.render(a, 1)) == hashOf(rig.render(b, 1)), "WIDTH 100 in a song: the strip untouched, bit for bit");
    }


    // ================================================================ 10. determinism
    {
        Rig lib(true);
        const std::string buses = R"([{"level":60,"inserts":[{"type":"SHIMMER","p":[80,60,40,90]}]},
            {"level":40,"inserts":[{"type":"TAPE ECHO","p":[50,55,45,60],"sync":1,"div":3}],"sends":[0,0,42.857],"sendPre":[0,0,1]},
            {"level":40,"inserts":[{"type":"REVERSE","p":[50,70,40,80]}]}])";
        Json s = chainSong("[50,40,30]", buses);
        Json& tr = s.find("tracks")->at(0);
        tr.set("inserts", parsed("[{\"type\":\"FUZZ\",\"p\":[80,40,30,60]},{\"type\":\"DOUBLER\",\"p\":[40,60,80,60]},{\"type\":\"COMPRESSOR\"}]"));
        tr.set("width", 160);
        const uint64_t a = hashOf(lib.render(s, 4)), b = hashOf(lib.render(s, 4)), c = hashOf(lib.render(s, 4, false));
        check(a == b, "a song with every new effect renders the same twice");
        check(a == c, "and the same through the scalar voices");
    }


    std::printf("%s\n", failures ? "FX CHAIN TEST FAILED" : "FX CHAIN TEST PASSED");
    return failures ? 1 : 0;
}
